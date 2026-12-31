import { Link } from 'react-router-dom';
import { FiLogOut, FiMenu, FiMessageSquare, FiUsers } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const Navbar = ({
  showChatControls = false,
  onToggleRooms,
  onToggleUsers,
  onlineCount = 0,
}) => {
  const { user, logout } = useAuth();
  const { isConnected } = useSocket();

  return (
    <header className="navbar">
      <div className="navbar-left">
        {showChatControls && (
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={onToggleRooms}
            aria-label="Toggle rooms sidebar"
            title="Rooms"
          >
            <FiMenu />
          </button>
        )}

        <Link to="/dashboard" className="navbar-brand">
          <FiMessageSquare />
          <span>PulseChat</span>
        </Link>
      </div>

      <div className="navbar-right">
        <span className="connection-pill" title={isConnected ? 'Socket connected' : 'Socket disconnected'}>
          <span className={`connection-dot ${isConnected ? 'connected' : ''}`} />
          <span className="connection-text">{isConnected ? 'Live' : 'Offline'}</span>
        </span>

        {showChatControls ? (
          <>
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={onToggleUsers}
              aria-label="Toggle online users"
              title={`Online users (${onlineCount})`}
            >
              <FiUsers />
            </button>
            <Link to="/dashboard" className="navbar-link">
              Rooms
            </Link>
          </>
        ) : (
          <Link to="/chat" className="navbar-link">
            Open Chat
          </Link>
        )}

        {user && (
          <span className="navbar-user">
            <span className="navbar-user-name">{user.username}</span>
          </span>
        )}

        <button type="button" className="navbar-logout" onClick={logout}>
          <FiLogOut />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
