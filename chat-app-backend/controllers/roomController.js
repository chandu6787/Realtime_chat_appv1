import Room from '../models/Room.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';

const formatRoomSummary = (room, currentUserId) => {
  const members = Array.isArray(room.members) ? room.members : [];
  const userIdStr = currentUserId ? currentUserId.toString() : null;

  return {
    _id: room._id,
    name: room.name,
    description: room.description,
    isPrivate: room.isPrivate,
    createdBy: room.createdBy,
    memberCount: members.length,
    isMember: userIdStr
      ? members.some((member) => (member._id || member).toString() === userIdStr)
      : false,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
};

const isUserRoomMember = (room, userId) => {
  const userIdStr = userId.toString();
  return room.members.some((member) => (member._id || member).toString() === userIdStr);
};

/**
 * @desc    Create a new chat room (creator is added as first member)
 * @route   POST /api/rooms
 * @access  Private
 */
export const createRoom = asyncHandler(async (req, res) => {
  const { name, description = '', isPrivate = false } = req.body;

  const room = await Room.create({
    name: name.trim(),
    description: description.trim(),
    isPrivate: Boolean(isPrivate),
    createdBy: req.user._id,
    members: [req.user._id],
  });

  await room.populate('createdBy', 'username avatar');

  res.status(201).json({
    success: true,
    room: formatRoomSummary(room, req.user._id),
  });
});

/**
 * @desc    Get all available public rooms with creator info and member count
 * @route   GET /api/rooms
 * @access  Private
 */
export const getPublicRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find({ isPrivate: false })
    .populate('createdBy', 'username avatar')
    .sort({ createdAt: -1 })
    .lean();

  const formattedRooms = rooms.map((room) => formatRoomSummary(room, req.user._id));

  res.status(200).json({
    success: true,
    count: formattedRooms.length,
    rooms: formattedRooms,
  });
});

/**
 * @desc    Get rooms the authenticated user belongs to
 * @route   GET /api/rooms/my-rooms
 * @access  Private
 */
export const getMyRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find({ members: req.user._id })
    .populate('createdBy', 'username avatar')
    .sort({ updatedAt: -1 })
    .lean();

  const formattedRooms = rooms.map((room) => formatRoomSummary(room, req.user._id));

  res.status(200).json({
    success: true,
    count: formattedRooms.length,
    rooms: formattedRooms,
  });
});

/**
 * @desc    Get room details by ID
 * @route   GET /api/rooms/:roomId
 * @access  Private
 */
export const getRoomById = asyncHandler(async (req, res, next) => {
  const { roomId } = req.params;

  const room = await Room.findById(roomId)
    .populate('createdBy', 'username avatar')
    .populate('members', 'username avatar');

  if (!room) {
    return next(new AppError('Room not found', 404));
  }

  if (room.isPrivate && !isUserRoomMember(room, req.user._id)) {
    return next(new AppError('Access denied: you are not a member of this private room', 403));
  }

  res.status(200).json({
    success: true,
    room: {
      ...room.toJSON(),
      memberCount: room.members.length,
    },
  });
});

/**
 * @desc    Join an existing room (prevents duplicate membership)
 * @route   POST /api/rooms/:roomId/join
 * @access  Private
 */
export const joinRoom = asyncHandler(async (req, res, next) => {
  const { roomId } = req.params;
  const userId = req.user._id;

  const existingRoom = await Room.findById(roomId);
  if (!existingRoom) {
    return next(new AppError('Room not found', 404));
  }

  if (isUserRoomMember(existingRoom, userId)) {
    return next(new AppError('You are already a member of this room', 409));
  }

  const updatedRoom = await Room.findOneAndUpdate(
    { _id: roomId, members: { $ne: userId } },
    { $addToSet: { members: userId } },
    { new: true }
  )
    .populate('createdBy', 'username avatar')
    .populate('members', 'username avatar');

  if (!updatedRoom) {
    return next(new AppError('You are already a member of this room', 409));
  }

  res.status(200).json({
    success: true,
    message: 'Joined room successfully',
    room: {
      ...updatedRoom.toJSON(),
      memberCount: updatedRoom.members.length,
    },
  });
});

/**
 * @desc    Leave a room
 * @route   POST /api/rooms/:roomId/leave
 * @access  Private
 */
export const leaveRoom = asyncHandler(async (req, res, next) => {
  const { roomId } = req.params;
  const userId = req.user._id;

  const existingRoom = await Room.findById(roomId);
  if (!existingRoom) {
    return next(new AppError('Room not found', 404));
  }

  if (!isUserRoomMember(existingRoom, userId)) {
    return next(new AppError('You are not a member of this room', 400));
  }

  const updatedRoom = await Room.findByIdAndUpdate(
    roomId,
    { $pull: { members: userId } },
    { new: true }
  )
    .populate('createdBy', 'username avatar')
    .populate('members', 'username avatar');

  res.status(200).json({
    success: true,
    message: 'Left room successfully',
    room: {
      ...updatedRoom.toJSON(),
      memberCount: updatedRoom.members.length,
    },
  });
});
