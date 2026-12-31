import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FiMessageCircle, FiPlus, FiRefreshCw, FiX } from 'react-icons/fi';
import ChatRoom from '../components/ChatRoom';
import CreateRoom from '../components/CreateRoom';
import Navbar from '../components/Navbar';
import OnlineUsersList from '../components/OnlineUsersList';
import RoomList from '../components/RoomList';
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

const Chat = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [joiningRoomId, setJoiningRoomId] = useState(null);
  const [showCreateBox, setShowCreateBox] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [sidebarError, setSidebarError] = useState('');

  const [showRoomsMobile, setShowRoomsMobile] = useState(false);
  const [showUsersMobile, setShowUsersMobile] = useState(false);

  const loadRooms = useCallback(async () => {
    setSidebarError('');
    try {
      const [myRes, pubRes] = await Promise.all([
        roomAPI.getMyRooms(),
        roomAPI.getPublicRooms(),
      ]);
      setRooms(mergeRooms(myRes.data.rooms || [], pubRes.data.rooms || []));
    } catch (err) {
      setSidebarError(getApiErrorMessage(err, 'Failed to load rooms'));
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    const handleFocus = () => {
      loadRooms();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadRooms]);

  const activeRoom = rooms.find((r) => r._id === roomId) || null;

  const handleSelectRoom = (room) => {
    setShowRoomsMobile(false);
    navigate(`/chat/${room._id}`);
  };

  const handleJoinRoom = async (targetRoomId) => {
    setSidebarError('');
    setJoiningRoomId(targetRoomId);
    try {
      await roomAPI.joinRoom(targetRoomId);
      await loadRooms();
      setShowRoomsMobile(false);
      navigate(`/chat/${targetRoomId}`);
    } catch (err) {
      if (err?.response?.status === 409) {
        await loadRooms();
        navigate(`/chat/${targetRoomId}`);
      } else {
        setSidebarError(getApiErrorMessage(err, 'Failed to join room'));
      }
    } finally {
      setJoiningRoomId(null);
    }
  };

  const handleLeaveRoom = async (targetRoomId) => {
    setSidebarError('');
    try {
      await roomAPI.leaveRoom(targetRoomId);
      await loadRooms();
      setOnlineUsers([]);
      navigate('/chat');
    } catch (err) {
      setSidebarError(getApiErrorMessage(err, 'Failed to leave room'));
    }
  };

  const handleRoomCreated = async (newRoom) => {
    setShowCreateBox(false);
    setShowRoomsMobile(false);
    await loadRooms();
    navigate(`/chat/${newRoom._id}`);
  };

  return (
    <div className="chat-shell">
      <Navbar
        showChatControls
        onlineCount={onlineUsers.length}
        onToggleRooms={() => {
          setShowUsersMobile(false);
          setShowRoomsMobile((prev) => !prev);
        }}
        onToggleUsers={() => {
          setShowRoomsMobile(false);
          setShowUsersMobile((prev) => !prev);
        }}
      />

      <div className="chat-workspace">
        {/* Left: Rooms Sidebar */}
        <aside className={`chat-sidebar ${showRoomsMobile ? 'open' : ''}`}>
          <div className="sidebar-header">
            <h2>Chat Rooms</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <button
                type="button"
                className="icon-btn"
                onClick={loadRooms}
                aria-label="Refresh rooms"
                title="Refresh rooms"
              >
                <FiRefreshCw size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowCreateBox((prev) => !prev)}
                aria-label="Toggle create room form"
                title="Create room"
              >
                {showCreateBox ? <FiX /> : <FiPlus />}
              </button>
              <button
                type="button"
                className="icon-btn mobile-only"
                onClick={() => setShowRoomsMobile(false)}
                aria-label="Close rooms sidebar"
              >
                <FiX />
              </button>
            </div>
          </div>

          {showCreateBox && (
            <div className="sidebar-create-box">
              <CreateRoom onRoomCreated={handleRoomCreated} compact />
            </div>
          )}

          {sidebarError && (
            <div className="error-banner" style={{ margin: '0.5rem' }}>
              {sidebarError}
            </div>
          )}

          {loadingRooms ? (
            <div className="room-list-empty">Loading rooms...</div>
          ) : (
            <RoomList
              rooms={rooms}
              activeRoomId={roomId}
              onSelectRoom={handleSelectRoom}
              onJoinRoom={handleJoinRoom}
              joiningRoomId={joiningRoomId}
            />
          )}
        </aside>

        {/* Center: Active Group Chat */}
        {!roomId ? (
          <main className="chat-main">
            <div className="chat-empty-state">
              <FiMessageCircle size={48} color="#008069" />
              <h2>Select a Room to Start Chatting</h2>
              <p>
                Choose a room from the sidebar or create a new group room to send real-time
                messages.
              </p>
            </div>
          </main>
        ) : loadingRooms ? (
          <main className="chat-main">
            <div className="chat-empty-state">
              <p>Loading room...</p>
            </div>
          </main>
        ) : !activeRoom ? (
          <main className="chat-main">
            <div className="chat-empty-state">
              <h2>Room Unavailable</h2>
              <p>This room does not exist or is private.</p>
            </div>
          </main>
        ) : !activeRoom.isMember ? (
          <main className="chat-main">
            <div className="chat-empty-state">
              <h2>Join # {activeRoom.name}</h2>
              <p>You need to join this room before viewing or sending live messages.</p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={joiningRoomId === activeRoom._id}
                onClick={() => handleJoinRoom(activeRoom._id)}
              >
                {joiningRoomId === activeRoom._id ? 'Joining...' : 'Join Room'}
              </button>
            </div>
          </main>
        ) : (
          <ChatRoom
            room={activeRoom}
            currentUser={user}
            onOnlineUsersChange={setOnlineUsers}
            onLeaveRoom={handleLeaveRoom}
          />
        )}

        {/* Right: Online Users */}
        <OnlineUsersList
          users={onlineUsers}
          currentUserId={user?._id}
          isOpenMobile={showUsersMobile}
          onCloseMobile={() => setShowUsersMobile(false)}
        />
      </div>
    </div>
  );
};

export default Chat;
