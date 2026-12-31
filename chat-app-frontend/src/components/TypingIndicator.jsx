const TypingIndicator = ({ typingUsers }) => {
  if (!typingUsers || typingUsers.length === 0) {
    return <div className="typing-indicator" aria-live="polite" />;
  }

  let text = '';
  if (typingUsers.length === 1) {
    text = `${typingUsers[0].username} is typing...`;
  } else if (typingUsers.length === 2) {
    text = `${typingUsers[0].username} and ${typingUsers[1].username} are typing...`;
  } else {
    text = `${typingUsers[0].username}, ${typingUsers[1].username} and ${typingUsers.length - 2} others are typing...`;
  }

  return (
    <div className="typing-indicator" aria-live="polite">
      {text}
    </div>
  );
};

export default TypingIndicator;
