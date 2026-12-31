import mongoose from 'mongoose';
import Message, { MESSAGE_MAX_LENGTH } from '../models/Message.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { verifyToken } from '../utils/generateToken.js';
import { createSocketRateLimiter } from '../middleware/rateLimitMiddleware.js';

/**
 * Parse a specific cookie value from a raw Cookie header string.
 */
const parseCookieValue = (cookieHeader, name) => {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const cookies = cookieHeader.split(';');
  for (const part of cookies) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
};

/**
 * Extract JWT from Socket.io handshake (auth payload, Authorization header, or cookie).
 */
const extractSocketToken = (socket) => {
  if (socket.handshake.auth?.token) {
    return socket.handshake.auth.token;
  }

  const authHeader = socket.handshake.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return parseCookieValue(socket.handshake.headers?.cookie, 'token');
};

const extractRoomId = (payload) => {
  if (typeof payload === 'string') return payload.trim();
  if (payload && typeof payload === 'object' && typeof payload.roomId === 'string') {
    return payload.roomId.trim();
  }
  return '';
};

const emitSocketError = (socket, callback, message, code = 'SOCKET_ERROR') => {
  const errorPayload = { success: false, code, message };
  socket.emit('socketError', errorPayload);
  if (typeof callback === 'function') {
    callback(errorPayload);
  }
};

/**
 * Initialize Socket.io authentication and real-time chat event handlers.
 * Supports multiple concurrent tabs/sockets per user without premature offline status.
 * @param {import('socket.io').Server} io
 */
const initializeSocketHandler = (io) => {
  // roomId -> Map<userId, { user: { _id, username, avatar }, socketIds: Set<string> }>
  const roomOnlineUsers = new Map();
  // socketId -> Set<roomId>
  const socketRooms = new Map();

  const checkMessageRateLimit = createSocketRateLimiter({
    windowMs: 10 * 1000,
    maxEvents: 15,
  });

  const getOnlineUsersForRoom = (roomId) => {
    const roomMap = roomOnlineUsers.get(roomId);
    if (!roomMap) return [];
    return Array.from(roomMap.values()).map((entry) => entry.user);
  };

  const addSocketToRoomPresence = (roomId, socket) => {
    const userId = socket.user._id;
    if (!roomOnlineUsers.has(roomId)) {
      roomOnlineUsers.set(roomId, new Map());
    }
    const roomMap = roomOnlineUsers.get(roomId);

    if (!roomMap.has(userId)) {
      roomMap.set(userId, {
        user: socket.user,
        socketIds: new Set(),
      });
    }
    roomMap.get(userId).socketIds.add(socket.id);

    if (!socketRooms.has(socket.id)) {
      socketRooms.set(socket.id, new Set());
    }
    socketRooms.get(socket.id).add(roomId);
  };

  /**
   * Remove a socket from room presence.
   * Returns true if the user's last active socket in that room was removed.
   */
  const removeSocketFromRoomPresence = (roomId, socket) => {
    const userId = socket.user._id;
    const roomMap = roomOnlineUsers.get(roomId);
    let userWentOfflineInRoom = false;

    if (roomMap && roomMap.has(userId)) {
      const entry = roomMap.get(userId);
      entry.socketIds.delete(socket.id);

      if (entry.socketIds.size === 0) {
        roomMap.delete(userId);
        userWentOfflineInRoom = true;
      }

      if (roomMap.size === 0) {
        roomOnlineUsers.delete(roomId);
      }
    }

    const joinedSet = socketRooms.get(socket.id);
    if (joinedSet) {
      joinedSet.delete(roomId);
      if (joinedSet.size === 0) {
        socketRooms.delete(socket.id);
      }
    }

    return userWentOfflineInRoom;
  };

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('Authentication error: token missing'));
      }

      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id).select('_id username avatar');
      if (!user) {
        return next(new Error('Authentication error: user not found'));
      }

      socket.token = token;
      socket.user = {
        _id: user._id.toString(),
        username: user.username,
        avatar: user.avatar || '',
      };

      next();
    } catch (error) {
      const reason =
        error.name === 'TokenExpiredError'
          ? 'Authentication error: token expired'
          : 'Authentication error: invalid token';
      next(new Error(reason));
    }
  });

  io.on('connection', (socket) => {
    const ensureActiveSession = () => {
      try {
        verifyToken(socket.token);
        return true;
      } catch {
        return false;
      }
    };

    /**
     * joinRoom: verify auth, room existence & membership, join room, send history, broadcast onlineUsers.
     */
    socket.on('joinRoom', async (payload, callback) => {
      try {
        if (!ensureActiveSession()) {
          return emitSocketError(
            socket,
            callback,
            'Session expired or revoked, please reconnect with a valid token',
            'UNAUTHORIZED'
          );
        }

        const roomId = extractRoomId(payload);
        if (!mongoose.Types.ObjectId.isValid(roomId)) {
          return emitSocketError(socket, callback, 'Invalid roomId format', 'INVALID_ROOM_ID');
        }

        const room = await Room.findById(roomId).select('_id name members isPrivate');
        if (!room) {
          return emitSocketError(socket, callback, 'Room not found', 'ROOM_NOT_FOUND');
        }

        const isMember = room.members.some(
          (memberId) => memberId.toString() === socket.user._id
        );
        if (!isMember) {
          return emitSocketError(
            socket,
            callback,
            'Forbidden: you must be a member of this room to join',
            'FORBIDDEN'
          );
        }

        await socket.join(roomId);
        addSocketToRoomPresence(roomId, socket);

        const recentMessages = await Message.find({ room: roomId })
          .sort({ createdAt: -1, _id: -1 })
          .limit(50)
          .populate('sender', 'username avatar')
          .lean();

        const chronologicalHistory = recentMessages.reverse();
        const onlineUsers = getOnlineUsersForRoom(roomId);

        socket.emit('roomHistory', {
          roomId,
          messages: chronologicalHistory,
        });

        io.to(roomId).emit('onlineUsers', {
          roomId,
          users: onlineUsers,
        });

        if (typeof callback === 'function') {
          callback({
            success: true,
            roomId,
            messages: chronologicalHistory,
            onlineUsers,
          });
        }
      } catch (error) {
        console.error('Socket joinRoom error:', error.message);
        emitSocketError(socket, callback, 'Failed to join room', 'INTERNAL_ERROR');
      }
    });

    /**
     * chatMessage: validate sender membership & content, persist to MongoDB, broadcast to room.
     */
    socket.on('chatMessage', async (payload, callback) => {
      try {
        if (!ensureActiveSession()) {
          return emitSocketError(socket, callback, 'Session expired or revoked', 'UNAUTHORIZED');
        }

        if (!checkMessageRateLimit(socket.user._id)) {
          return emitSocketError(
            socket,
            callback,
            'Message rate limit exceeded, please slow down',
            'RATE_LIMITED'
          );
        }

        const roomId = extractRoomId(payload);
        const rawContent = payload && typeof payload === 'object' ? payload.content : '';

        if (!mongoose.Types.ObjectId.isValid(roomId)) {
          return emitSocketError(socket, callback, 'Invalid roomId format', 'INVALID_ROOM_ID');
        }

        if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
          return emitSocketError(socket, callback, 'Message content cannot be empty', 'INVALID_CONTENT');
        }

        const content = rawContent.trim();
        if (content.length > MESSAGE_MAX_LENGTH) {
          return emitSocketError(
            socket,
            callback,
            `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters`,
            'MESSAGE_TOO_LONG'
          );
        }

        if (!socket.rooms.has(roomId)) {
          return emitSocketError(
            socket,
            callback,
            'You must join the room socket before sending messages',
            'NOT_IN_ROOM'
          );
        }

        const room = await Room.findById(roomId).select('members');
        if (!room) {
          return emitSocketError(socket, callback, 'Room not found', 'ROOM_NOT_FOUND');
        }

        const isMember = room.members.some(
          (memberId) => memberId.toString() === socket.user._id
        );
        if (!isMember) {
          return emitSocketError(
            socket,
            callback,
            'Forbidden: you are no longer a member of this room',
            'FORBIDDEN'
          );
        }

        const savedMessage = await Message.create({
          sender: socket.user._id,
          room: roomId,
          content,
          messageType: 'text',
        });

        await savedMessage.populate('sender', 'username avatar');

        io.to(roomId).emit('chatMessage', savedMessage);

        if (typeof callback === 'function') {
          callback({
            success: true,
            data: savedMessage,
          });
        }
      } catch (error) {
        console.error('Socket chatMessage error:', error.message);
        emitSocketError(socket, callback, 'Failed to send message', 'INTERNAL_ERROR');
      }
    });

    /**
     * typing: notify other members in the room (never the sender).
     */
    socket.on('typing', (payload) => {
      const roomId = extractRoomId(payload);
      if (!mongoose.Types.ObjectId.isValid(roomId) || !socket.rooms.has(roomId)) {
        return;
      }

      io.to(roomId).except(socket.id).emit('typing', {
        roomId,
        user: socket.user,
      });
    });

    /**
     * stopTyping: notify other members in the room (never the sender).
     */
    socket.on('stopTyping', (payload) => {
      const roomId = extractRoomId(payload);
      if (!mongoose.Types.ObjectId.isValid(roomId) || !socket.rooms.has(roomId)) {
        return;
      }

      io.to(roomId).except(socket.id).emit('stopTyping', {
        roomId,
        user: socket.user,
      });
    });

    /**
     * leaveRoom: remove socket from room and update online users if no other tabs remain.
     */
    socket.on('leaveRoom', async (payload, callback) => {
      try {
        const roomId = extractRoomId(payload);
        if (!mongoose.Types.ObjectId.isValid(roomId)) {
          return emitSocketError(socket, callback, 'Invalid roomId format', 'INVALID_ROOM_ID');
        }

        await socket.leave(roomId);
        const wentOffline = removeSocketFromRoomPresence(roomId, socket);

        if (wentOffline) {
          socket.to(roomId).emit('stopTyping', {
            roomId,
            user: socket.user,
          });
        }

        const onlineUsers = getOnlineUsersForRoom(roomId);
        io.to(roomId).emit('onlineUsers', {
          roomId,
          users: onlineUsers,
        });

        if (typeof callback === 'function') {
          callback({
            success: true,
            roomId,
            onlineUsers,
          });
        }
      } catch (error) {
        console.error('Socket leaveRoom error:', error.message);
        emitSocketError(socket, callback, 'Failed to leave room', 'INTERNAL_ERROR');
      }
    });

    /**
     * disconnect: clean up presence across all rooms joined by this socket.
     */
    socket.on('disconnect', () => {
      const joinedRoomIds = socketRooms.get(socket.id);
      if (!joinedRoomIds) return;

      for (const roomId of Array.from(joinedRoomIds)) {
        const wentOffline = removeSocketFromRoomPresence(roomId, socket);
        if (wentOffline) {
          socket.to(roomId).emit('stopTyping', {
            roomId,
            user: socket.user,
          });
        }

        io.to(roomId).emit('onlineUsers', {
          roomId,
          users: getOnlineUsersForRoom(roomId),
        });
      }
    });
  });
};

export default initializeSocketHandler;
