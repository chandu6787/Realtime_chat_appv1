import express from 'express';
import { body } from 'express-validator';
import {
  getRoomMessages,
  sendMessage,
} from '../controllers/messageController.js';
import { MESSAGE_MAX_LENGTH } from '../models/Message.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  handleValidationErrors,
  validateObjectIdParam,
} from '../middleware/validateMiddleware.js';
import { messageRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

router.use(protect);

const sendMessageValidation = [
  body('content')
    .isString()
    .withMessage('Message content must be a string')
    .trim()
    .notEmpty()
    .withMessage('Message content is required')
    .isLength({ min: 1, max: MESSAGE_MAX_LENGTH })
    .withMessage(`Message content cannot exceed ${MESSAGE_MAX_LENGTH} characters`),
  body('messageType')
    .optional()
    .equals('text')
    .withMessage('Only text messages are supported'),
];

router.get('/:roomId', validateObjectIdParam('roomId'), getRoomMessages);

router.post(
  '/:roomId',
  messageRateLimiter,
  validateObjectIdParam('roomId'),
  sendMessageValidation,
  handleValidationErrors,
  sendMessage
);

export default router;
