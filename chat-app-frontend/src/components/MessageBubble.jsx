const formatTimestamp = (isoDate) => {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getSenderName = (message) => {
  return (
    message.sender?.username ||
    message.sender?.name ||
    message.senderId?.username ||
    message.senderId?.name ||
    message.user?.username ||
    message.user?.name ||
    message.username ||
    message.name ||
    'Unknown'
  );
};

const MessageBubble = ({ message, isOwn }) => {
  const senderName = getSenderName(message);

  return (
    <div className={`message-row ${isOwn ? 'own' : 'other'}`}>
      <div className="message-bubble">
        <div className="message-sender">
          {isOwn ? 'You' : senderName}
        </div>
        <div className="message-content">{message.content}</div>
        <div className="message-time">{formatTimestamp(message.createdAt)}</div>
      </div>
    </div>
  );
};

export default MessageBubble;
