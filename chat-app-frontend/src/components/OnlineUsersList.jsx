import { FiX } from 'react-icons/fi';

const OnlineUsersList = ({ users, currentUserId, isOpenMobile = false, onCloseMobile }) => {
  return (
    <aside className={`online-users-panel ${isOpenMobile ? 'open' : ''}`}>
      <div className="sidebar-header">
        <h2>Online Users ({users.length})</h2>
        {onCloseMobile && (
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={onCloseMobile}
            aria-label="Close online users"
          >
            <FiX />
          </button>
        )}
      </div>

      <div className="online-users-list">
        {users.length === 0 ? (
          <p className="room-list-empty">No users online in this room.</p>
        ) : (
          users.map((onlineUser) => {
            const isSelf = onlineUser._id === currentUserId;
            return (
              <div key={onlineUser._id} className="online-user-item">
                <span className="online-status-dot" aria-hidden="true" />
                <span className="online-user-name">{onlineUser.username}</span>
                {isSelf && <span className="online-you-tag">(you)</span>}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

export default OnlineUsersList;
