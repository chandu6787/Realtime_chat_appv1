import { useEffect, useRef, useState } from 'react';
import { FiSend } from 'react-icons/fi';

const TYPING_INACTIVITY_MS = 2000;

const MessageInput = ({ onSendMessage, onTyping, onStopTyping, disabled = false }) => {
  const [text, setText] = useState('');
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  const stopTypingNow = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onStopTyping?.();
    }
  };

  useEffect(() => {
    return () => {
      stopTypingNow();
    };
  }, []);

  const handleChange = (e) => {
    const value = e.target.value;
    setText(value);

    if (disabled) return;

    if (!value.trim()) {
      stopTypingNow();
      return;
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTyping?.();
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      typingTimeoutRef.current = null;
      onStopTyping?.();
    }, TYPING_INACTIVITY_MS);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    stopTypingNow();
    onSendMessage(trimmed);
    setText('');
  };

  return (
    <form className="message-input-form" onSubmit={handleSubmit}>
      <input
        type="text"
        className="message-input-field"
        placeholder={disabled ? 'Connecting to room...' : 'Type a message...'}
        value={text}
        onChange={handleChange}
        maxLength={2000}
        disabled={disabled}
      />
      <button
        type="submit"
        className="message-send-btn"
        disabled={disabled || !text.trim()}
        aria-label="Send message"
      >
        <FiSend />
      </button>
    </form>
  );
};

export default MessageInput;
