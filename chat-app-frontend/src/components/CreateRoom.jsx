import { useState } from 'react';
import { FiPlusCircle } from 'react-icons/fi';
import { getApiErrorMessage, roomAPI } from '../services/api';

const CreateRoom = ({ onRoomCreated, compact = false }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Room name must be at least 2 characters');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const { data } = await roomAPI.createRoom({
        name: trimmedName,
        description: description.trim(),
        isPrivate,
      });

      setName('');
      setDescription('');
      setIsPrivate(false);

      if (onRoomCreated && data.room) {
        onRoomCreated(data.room);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create room'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="create-room-form" onSubmit={handleSubmit}>
      {error && <div className="error-banner">{error}</div>}

      <div className="form-group">
        {!compact && <label htmlFor="room-name">Room Name</label>}
        <input
          id="room-name"
          type="text"
          placeholder="e.g. Engineering Team"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
        />
      </div>

      {!compact && (
        <div className="form-group">
          <label htmlFor="room-desc">Description (optional)</label>
          <input
            id="room-desc"
            type="text"
            placeholder="What is this group about?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
          />
        </div>
      )}

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={isPrivate}
          onChange={(e) => setIsPrivate(e.target.checked)}
        />
        <span>Private room</span>
      </label>

      <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
        <FiPlusCircle />
        <span>{submitting ? 'Creating...' : 'Create Room'}</span>
      </button>
    </form>
  );
};

export default CreateRoom;
