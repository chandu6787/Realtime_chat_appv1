import express from 'express';
import { body } from 'express-validator';
import {
  createRoom,
  getPublicRooms,
  getMyRooms,
  getRoomById,
  joinRoom,
  leaveRoom,
} from '../controllers/roomController.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  handleValidationErrors,
  validateObjectIdParam,
} from '../middleware/validateMiddleware.js';
import { roomMutationRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

router.use(protect);

const createRoomValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Room name is required')
    .isLength({ min: 2, max: 60 })
    .withMessage('Room name must be between 2 and 60 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Room description cannot exceed 300 characters'),
  body('isPrivate')
    .optional()
    .isBoolean()
    .withMessage('isPrivate must be a boolean value'),
];

router.post(
  '/',
  roomMutationRateLimiter,
  createRoomValidation,
  handleValidationErrors,
  createRoom
);

router.get('/', getPublicRooms);
router.get('/my-rooms', getMyRooms);

router.get('/:roomId', validateObjectIdParam('roomId'), getRoomById);

router.post(
  '/:roomId/join',
  roomMutationRateLimiter,
  validateObjectIdParam('roomId'),
  joinRoom
);

router.post(
  '/:roomId/leave',
  roomMutationRateLimiter,
  validateObjectIdParam('roomId'),
  leaveRoom
);

export default router;
