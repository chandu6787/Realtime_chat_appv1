import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { getApiErrorMessage, messageAPI } from '../services/api';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';

const getMessageSenderId = (message) => {
  const senderId =
    message?.sender?._id ||
    message?.senderId?._id ||
    message?.senderId ||
    message?.sender ||
    message?.user?._id;

  return senderId == null ? '' : String(senderId);
};

const ChatRoom = ({ room, currentUser, onOnlineUsersChange, onLeaveRoom }) => {
  const { socket, isConnected, socketError, clearSocketError } = useSocket();
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [roomError, setRoomError] = useState('');

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const shouldScrollToBottomRef = useRef(true);
  const hasLoadedHistoryRef = useRef(false);
  const typingTimersRef = useRef(new Map());

  const clearTypingTimers = useCallback(() => {
    for (const timer of typingTimersRef.current.values()) {
      clearTimeout(timer);
    }
    typingTimersRef.current.clear();
  }, []);

  const scrollToBottom = useCallback((behavior = 'auto') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => {
    if (shouldScrollToBottomRef.current) {
      scrollToBottom('auto');
    }
  }, [messages, scrollToBottom]);

  // Reset state when switching rooms
  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    setLoadingHistory(true);
    hasLoadedHistoryRef.current = false;
    setTypingUsers([]);
    setRoomError('');
    clearSocketError();
    onOnlineUsersChange([]);
    shouldScrollToBottomRef.current = true;
    clearTypingTimers();
  }, [room._id, clearSocketError, onOnlineUsersChange, clearTypingTimers]);

  // Register room socket event listeners and handle leaveRoom on switch/unmount
  useEffect(() => {
    if (!socket || !room?._id) return;

    const roomId = room._id;

    const handleRoomHistory = (payload) => {
      if (payload?.roomId !== roomId) return;
      const history = Array.isArray(payload.messages) ? payload.messages : [];
      shouldScrollToBottomRef.current = true;
      hasLoadedHistoryRef.current = true;
      setMessages(history);
      setHasMore(history.length >= 50);
      setLoadingHistory(false);
    };

    const handleChatMessage = (newMessage) => {
      const msgRoomId = newMessage?.room?._id || newMessage?.room;
      if (msgRoomId !== roomId) return;

      shouldScrollToBottomRef.current = true;
      setMessages((prev) => {
        if (prev.some((m) => m._id === newMessage._id)) {
          return prev;
        }
        return [...prev, newMessage];
      });
    };

    const handleOnlineUsers = (payload) => {
      if (payload?.roomId !== roomId) return;
      onOnlineUsersChange(Array.isArray(payload.users) ? payload.users : []);
    };

    const handleTyping = (payload) => {
      if (payload?.roomId !== roomId || !payload?.user?._id) return;
      if (String(payload.user._id) === String(currentUser?._id)) return;

      const typingUser = payload.user;
      setTypingUsers((prev) => {
        if (prev.some((u) => u._id === typingUser._id)) return prev;
        return [...prev, typingUser];
      });

      const existingTimer = typingTimersRef.current.get(typingUser._id);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      const fallbackTimer = setTimeout(() => {
        setTypingUsers((prev) => prev.filter((u) => u._id !== typingUser._id));
        typingTimersRef.current.delete(typingUser._id);
      }, 4000);
      typingTimersRef.current.set(typingUser._id, fallbackTimer);
    };

    const handleStopTyping = (payload) => {
      if (payload?.roomId !== roomId || !payload?.user?._id) return;
      const userId = String(payload.user._id);

      const existingTimer = typingTimersRef.current.get(userId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        typingTimersRef.current.delete(userId);
      }

      setTypingUsers((prev) =>
        prev.filter((u) => String(u._id) !== userId)
      );
    };

    socket.on('roomHistory', handleRoomHistory);
    socket.on('chatMessage', handleChatMessage);
    socket.on('onlineUsers', handleOnlineUsers);
    socket.on('typing', handleTyping);
    socket.on('stopTyping', handleStopTyping);

    return () => {
      socket.emit('stopTyping', { roomId });
      socket.emit('leaveRoom', { roomId });
      socket.off('roomHistory', handleRoomHistory);
      socket.off('chatMessage', handleChatMessage);
      socket.off('onlineUsers', handleOnlineUsers);
      socket.off('typing', handleTyping);
      socket.off('stopTyping', handleStopTyping);
      clearTypingTimers();
    };
  }, [socket, room._id, currentUser._id, onOnlineUsersChange, clearTypingTimers]);

  // Join (or re-join after reconnect) whenever socket connects
  useEffect(() => {
    if (!socket || !isConnected || !room?._id) return;

    let cancelled = false;
    if (!hasLoadedHistoryRef.current) {
      setLoadingHistory(true);
    }
    setRoomError('');

    socket.emit('joinRoom', { roomId: room._id }, (ack) => {
      if (cancelled) return;
      hasLoadedHistoryRef.current = true;
      setLoadingHistory(false);
      if (ack && !ack.success) {
        setRoomError(ack.message || 'Unable to join room');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [socket, isConnected, room._id]);

  const handleLoadOlderMessages = async () => {
    if (loadingOlder || !hasMore || messages.length === 0) return;

    const container = messagesContainerRef.current;
    const prevScrollHeight = container ? container.scrollHeight : 0;

    setLoadingOlder(true);
    shouldScrollToBottomRef.current = false;

    try {
      const oldestMessageId = messages[0]._id;
      const { data } = await messageAPI.getRoomMessages(room._id, {
        before: oldestMessageId,
        limit: 50,
      });

      const olderMessages = Array.isArray(data.messages) ? data.messages : [];
      setHasMore(Boolean(data.hasMore));

      if (olderMessages.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m._id));
          const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m._id));
          return [...uniqueOlder, ...prev];
        });

        requestAnimationFrame(() => {
          if (container) {
            container.scrollTop = container.scrollHeight - prevScrollHeight;
          }
        });
      }
    } catch (err) {
      setRoomError(getApiErrorMessage(err, 'Failed to load older messages'));
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSendMessage = (content) => {
    if (!socket || !isConnected) {
      setRoomError('Cannot send message while disconnected');
      return;
    }

    setRoomError('');
    socket.emit('chatMessage', { roomId: room._id, content }, (ack) => {
      if (ack && !ack.success) {
        setRoomError(ack.message || 'Failed to send message');
      }
    });
  };

  const handleTyping = () => {
    if (socket && isConnected) {
      socket.emit('typing', { roomId: room._id });
    }
  };

  const handleStopTyping = () => {
    if (socket && isConnected) {
      socket.emit('stopTyping', { roomId: room._id });
    }
  };

  const displayError = roomError || socketError;

  return (
    <section className="chat-main">
      <div className="chat-room-header">
        <div className="chat-room-title">
          <h2># {room.name}</h2>
          <div className="chat-room-meta">
            {room.memberCount ?? 0} {room.memberCount === 1 ? 'member' : 'members'}
            {room.description ? ` · ${room.description}` : ''}
          </div>
        </div>

        {onLeaveRoom && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onLeaveRoom(room._id)}
          >
            Leave Room
          </button>
        )}
      </div>

      {displayError && (
        <div className="error-banner chat-inline-error">{displayError}</div>
      )}

      <div className="chat-messages-area" ref={messagesContainerRef}>
        {hasMore && (
          <div className="load-older-wrapper">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLoadOlderMessages}
              disabled={loadingOlder}
            >
              {loadingOlder ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}

        {loadingHistory ? (
          <div className="messages-empty">Loading chat history...</div>
        ) : messages.length === 0 ? (
          <div className="messages-empty">
            No messages yet. Say hello to start the conversation!
          </div>
        ) : (
          messages.map((message) => {
            const senderId = getMessageSenderId(message);
            return (
              <MessageBubble
                key={message._id}
                message={message}
                isOwn={Boolean(senderId) && senderId === String(currentUser?._id)}
              />
            );
          })
        )}

        <div ref={messagesEndRef} />
      </div>

      <TypingIndicator typingUsers={typingUsers} />

      <MessageInput
        key={room._id}
        onSendMessage={handleSendMessage}
        onTyping={handleTyping}
        onStopTyping={handleStopTyping}
        disabled={!isConnected}
      />
    </section>
  );
};

export default ChatRoom;
