import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiHash, FiLock, FiPlusCircle, FiUsers } from 'react-icons/fi';
import CreateRoom from '../components/CreateRoom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage, roomAPI } from '../services/api';

const mergeRooms = (myRooms, publicRooms) => {
  const byId = new Map();
  for (const room of myRooms) {
    byId.set(room._id, { ...room, isMember: true });
  }
  for (const room of publicRooms) {
    if (!byId.has(room._id)) {
      byId.set(room._id, room);
    }
  }
  return Array.from(byId.values());
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState(null);
  const [error, setError] = useState('');

  const fetchRooms = useCallback(async () => {
    setError('');
    try {
      const [myRes, pubRes] = await Promise.all([
        roomAPI.getMyRooms(),
        roomAPI.getPublicRooms(),
      ]);
      setRooms(mergeRooms(myRes.data.rooms || [], pubRes.data.rooms || []));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load chat rooms'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleRoomCreated = (newRoom) => {
    navigate(`/chat/${newRoom._id}`);
  };

  const handleJoinAndOpen = async (roomId) => {
    setError('');
    setJoiningId(roomId);
    try {
      await roomAPI.joinRoom(roomId);
      navigate(`/chat/${roomId}`);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to join room');
      if (err?.response?.status === 409) {
        navigate(`/chat/${roomId}`);
        return;
      }
      setError(msg);
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="dashboard-container">
        <section className="dashboard-hero">
          <div>
            <h1>Welcome, {user?.username}</h1>
            <p>Browse available group rooms, join conversations, or create your own room.</p>
          </div>
          <Link to="/chat" className="btn btn-primary">
            Go to Chat Workspace
          </Link>
        </section>

        {error && <div className="error-banner">{error}</div>}

        <div className="dashboard-grid">
          <section className="panel-card">
            <h2>
              <FiPlusCircle />
              <span>Create a Room</span>
            </h2>
            <CreateRoom onRoomCreated={handleRoomCreated} />
          </section>

          <section className="panel-card">
            <h2>
              <FiUsers />
              <span>Available Rooms ({rooms.length})</span>
            </h2>

            {loading ? (
              <p className="room-list-empty">Loading rooms...</p>
            ) : rooms.length === 0 ? (
              <p className="room-list-empty">
                No rooms exist yet. Create the first room on the left!
              </p>
            ) : (
              <div className="dashboard-rooms-grid">
                {rooms.map((room) => (
                  <article key={room._id} className="room-card">
                    <div>
                      <div className="room-card-header">
                        <h3 className="room-card-title">
                          {room.isPrivate ? (
                            <FiLock size={14} style={{ marginRight: 5 }} />
                          ) : (
                            <FiHash size={14} style={{ marginRight: 4 }} />
                          )}
                          {room.name}
                        </h3>
                        <span className="room-badge">
                          {room.isPrivate ? 'Private' : 'Public'}
                        </span>
                      </div>
                      {room.description && (
                        <p className="room-card-desc">{room.description}</p>
                      )}
                    </div>

                    <div className="room-card-meta">
                      <span>
                        {room.memberCount ?? 0}{' '}
                        {room.memberCount === 1 ? 'member' : 'members'}
                      </span>

                      {room.isMember ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => navigate(`/chat/${room._id}`)}
                        >
                          Open Chat
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={joiningId === room._id}
                          onClick={() => handleJoinAndOpen(room._id)}
                        >
                          {joiningId === room._id ? 'Joining...' : 'Join & Open'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
