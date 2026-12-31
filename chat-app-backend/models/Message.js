import mongoose from 'mongoose';

const MESSAGE_MAX_LENGTH = 2000;

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Message sender is required'],
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      minlength: [1, 'Message content cannot be empty'],
      maxlength: [MESSAGE_MAX_LENGTH, `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters`],
    },
    messageType: {
      type: String,
      enum: ['text'],
      default: 'text',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

messageSchema.pre('validate', function ensureTarget() {
  if (!this.room && !this.receiver) {
    this.invalidate('room', 'Either room or receiver must be specified');
  }
});

messageSchema.index({ room: 1, createdAt: -1, _id: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, createdAt: -1 });

export { MESSAGE_MAX_LENGTH };
const Message = mongoose.model('Message', messageSchema);

export default Message;
