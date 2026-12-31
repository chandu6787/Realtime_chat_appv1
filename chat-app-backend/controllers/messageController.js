import mongoose from 'mongoose';
import Message from '../models/Message.js';
import Room from '../models/Room.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';

const DEFAULT_MESSAGE_LIMIT = 50;
const MAX_MESSAGE_LIMIT = 100;

const isUserRoomMember = (room, userId) => {
  const userIdStr = userId.toString();
  return room.members.some((memberId) => memberId.toString() === userIdStr);
};

/**
 * @desc    Get paginated chronological messages for a room
 * @route   GET /api/messages/:roomId
 * @access  Private
 */
export const getRoomMessages = asyncHandler(async (req, res, next) => {
  const { roomId } = req.params;
  const { before, limit: limitQuery } = req.query;

  const room = await Room.findById(roomId).select('isPrivate members');
  if (!room) {
    return next(new AppError('Room not found', 404));
  }

  if (room.isPrivate && !isUserRoomMember(room, req.user._id)) {
    return next(
      new AppError('Access denied: you are not a member of this private room', 403)
    );
  }

  let limit = DEFAULT_MESSAGE_LIMIT;
  if (limitQuery !== undefined) {
    const parsedLimit = Number.parseInt(limitQuery, 10);
    if (Number.isNaN(parsedLimit) || parsedLimit < 1) {
      return next(new AppError('limit query parameter must be a positive integer', 400));
    }
    limit = Math.min(parsedLimit, MAX_MESSAGE_LIMIT);
  }

  const filter = { room: roomId };

  if (before !== undefined && before !== '') {
    if (mongoose.Types.ObjectId.isValid(before)) {
      const cursorMessage = await Message.findOne({ _id: before, room: roomId }).select(
        'createdAt'
      );
      if (!cursorMessage) {
        return next(new AppError('Invalid before message cursor for this room', 400));
      }
      filter.$or = [
        { createdAt: { $lt: cursorMessage.createdAt } },
        {
          createdAt: cursorMessage.createdAt,
          _id: { $lt: cursorMessage._id },
        },
      ];
    } else {
      const parsedDate = new Date(before);
      if (Number.isNaN(parsedDate.getTime())) {
        return next(
          new AppError(
            'Invalid before parameter: provide an ISO timestamp or message ID',
            400
          )
        );
      }
      filter.createdAt = { $lt: parsedDate };
    }
  }

  const fetchedMessages = await Message.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .populate('sender', 'username avatar')
    .lean();

  const hasMore = fetchedMessages.length > limit;
  const trimmedMessages = hasMore ? fetchedMessages.slice(0, limit) : fetchedMessages;
  const chronologicalMessages = trimmedMessages.reverse();

  const nextCursor =
    chronologicalMessages.length > 0 ? chronologicalMessages[0]._id : null;

  res.status(200).json({
    success: true,
    count: chronologicalMessages.length,
    hasMore,
    nextCursor,
    messages: chronologicalMessages,
  });
});

/**
 * @desc    Send a message to a room as an authenticated room member
 * @route   POST /api/messages/:roomId
 * @access  Private
 */
export const sendMessage = asyncHandler(async (req, res, next) => {
  const { roomId } = req.params;
  const { content, messageType = 'text' } = req.body;

  const room = await Room.findById(roomId).select('members');
  if (!room) {
    return next(new AppError('Room not found', 404));
  }

  if (!isUserRoomMember(room, req.user._id)) {
    return next(
      new AppError('You must be a member of this room to send messages', 403)
    );
  }

  const message = await Message.create({
    sender: req.user._id,
    room: roomId,
    content: content.trim(),
    messageType,
  });

  await message.populate('sender', 'username avatar');

  const io = req.app.get('io');
  if (io) {
    io.to(roomId.toString()).emit('chatMessage', message);
  }

  res.status(201).json({
    success: true,
    data: message,
  });
});
