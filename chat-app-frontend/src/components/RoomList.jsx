import { FiHash, FiLock, FiUsers } from 'react-icons/fi';

const RoomList = ({
  rooms,
  activeRoomId,
  onSelectRoom,
  onJoinRoom,
  joiningRoomId,
}) => {
  if (!rooms || rooms.length === 0) {
    return (
      <div className="room-list">
        <p className="room-list-empty">No rooms available yet. Create one to start chatting.</p>
      </div>
    );
  }

  return (
    <div className="room-list" role="list">
      {rooms.map((room) => {
        const isActive = room._id === activeRoomId;
        const isJoining = joiningRoomId === room._id;

        return (
          <div
            key={room._id}
            role="listitem"
            className={`room-item ${isActive ? 'active' : ''}`}
            onClick={() => {
              if (room.isMember) {
                onSelectRoom(room);
              }
            }}
            style={{ cursor: room.isMember ? 'pointer' : 'default' }}
          >
            <div className="room-item-info">
              <div className="room-item-name">
                {room.isPrivate ? <FiLock size={13} style={{ marginRight: 5 }} /> : <FiHash size={13} style={{ marginRight: 4 }} />}
                {room.name}
              </div>
              <div className="room-item-sub">
                <FiUsers size={12} />
                <span>
                  {room.memberCount ?? 0} {room.memberCount === 1 ? 'member' : 'members'}
                </span>
              </div>
            </div>

            <div className="room-item-action">
              {room.isMember ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRoom(room);
                  }}
                >
                  {isActive ? 'Active' : 'Open'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={isJoining}
                  onClick={(e) => {
                    e.stopPropagation();
                    onJoinRoom(room._id);
                  }}
                >
                  {isJoining ? 'Joining...' : 'Join'}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default RoomList;
