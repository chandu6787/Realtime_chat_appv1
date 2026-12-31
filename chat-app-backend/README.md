# Real-Time Chat Application Backend

A scalable, production-structured backend for a Real-Time Chat Application built with **Node.js**, **Express.js**, **MongoDB (Mongoose)**, and **Socket.io**, following a clean **MVC architecture** with ES modules.

---

## Features

- **User Authentication & Session Management**:
  - Registration and login with `bcryptjs` password hashing.
  - JWT authentication delivered via both `httpOnly` cookies and JSON `token` (supports `Authorization: Bearer <token>` and cookie auth).
  - Token revocation on logout so logged-out tokens are rejected immediately.
- **Room Management**:
  - Create public or private chat rooms (creator automatically joins).
  - List public rooms with creator info and member count.
  - View user's joined rooms (`/api/rooms/my-rooms`).
  - Join and leave rooms with atomic duplicate-membership prevention.
  - Access control blocking non-members from private room details and history.
- **Message Persistence & Pagination**:
  - Chronological message retrieval (`GET /api/messages/:roomId`) with sender `username` and `avatar` population.
  - Cursor-based pagination via `before` (message ID or ISO timestamp) and `limit` (default `50`, max `100`).
- **Real-Time Communication (Socket.io)**:
  - JWT-authenticated Socket.io handshake middleware.
  - `joinRoom`, `chatMessage`, `typing`, `stopTyping`, `leaveRoom`, `onlineUsers`, and `roomHistory` events.
  - Multi-tab presence tracking using user IDs and socket IDs so closing one browser tab does not mark the user offline while another tab remains connected.
  - Server-derived sender identity (ignores spoofed client usernames/IDs).
- **Security & Reliability**:
  - `helmet` security headers, strict `cors` configuration, `express-validator` input validation, `morgan` logging.
  - Rate limiting on authentication endpoints, room mutations, REST message posting, and Socket.io `chatMessage` events.
  - Centralized error handling (no stack traces leaked in production).
  - Health check endpoint (`GET /api/health`) and graceful shutdown (`SIGINT` / `SIGTERM`).

---

## Technologies

- **Runtime**: Node.js (ES Modules)
- **Web Framework**: Express.js
- **Database & ODM**: MongoDB & Mongoose
- **Real-Time Engine**: Socket.io
- **Authentication & Security**: `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `helmet`, `cors`, `express-validator`
- **Logging & Config**: `morgan`, `dotenv`
- **Development**: `nodemon`

---

## Project Structure

```text
chat-app-backend/
├── config/
│   └── db.js
├── controllers/
│   ├── authController.js
│   ├── messageController.js
│   └── roomController.js
├── middleware/
│   ├── authMiddleware.js
│   ├── errorMiddleware.js
│   ├── rateLimitMiddleware.js
│   └── validateMiddleware.js
├── models/
│   ├── Message.js
│   ├── Room.js
│   └── User.js
├── routes/
│   ├── authRoutes.js
│   ├── messageRoutes.js
│   └── roomRoutes.js
├── sockets/
│   └── socketHandler.js
├── utils/
│   ├── AppError.js
│   ├── asyncHandler.js
│   └── generateToken.js
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js
```

---

## Installation & Local Setup

1. **Navigate to the project directory**:
   ```bash
   cd chat-app-backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Create a `.env` file in `chat-app-backend/` based on `.env.example`:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/chat_app
   JWT_SECRET=your_super_secret_jwt_key_here
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:3000
   ```

4. **Start MongoDB**:
   Ensure your local MongoDB instance (or MongoDB Atlas cluster in `MONGODB_URI`) is running.

5. **Run the server**:
   - Development (auto-reload with `nodemon`):
     ```bash
     npm run dev
     ```
   - Production:
     ```bash
     npm start
     ```

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | Port for the HTTP and Socket.io server |
| `MONGODB_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | Secret key used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration duration |
| `CLIENT_URL` | No | `http://localhost:3000` | Allowed frontend origin(s), comma-separated |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |

---

## REST API Endpoints

### Health Check
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server and MongoDB connection health status |

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register user (`username`, `email`, `password`, optional `avatar`) |
| `POST` | `/api/auth/login` | Public | Log in (`email`, `password`), returns JWT + sets `httpOnly` cookie |
| `GET` | `/api/auth/me` | Private | Get current authenticated user profile |
| `POST` | `/api/auth/logout` | Public/Auth | Clear auth cookie and revoke current token |

### Rooms (`/api/rooms`)
All room routes require authentication (`Authorization: Bearer <token>` or `token` cookie).

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/rooms` | Private | Create a room (`name`, optional `description`, `isPrivate`) |
| `GET` | `/api/rooms` | Private | List available public rooms with creator and `memberCount` |
| `GET` | `/api/rooms/my-rooms` | Private | List rooms the authenticated user belongs to |
| `GET` | `/api/rooms/:roomId` | Private | Get room details (members only if `isPrivate: true`) |
| `POST` | `/api/rooms/:roomId/join` | Private | Join an existing room (prevents duplicate membership) |
| `POST` | `/api/rooms/:roomId/leave` | Private | Leave a room |

### Messages (`/api/messages`)
All message routes require authentication.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/messages/:roomId` | Private | Get latest messages (default `50`, max `100`) sorted chronologically. Supports `?before=<messageId|ISOString>&limit=<number>`. Non-members are blocked from private rooms (`403`). |
| `POST` | `/api/messages/:roomId` | Private | Send a message (`content`, max 2000 chars) as a room member; persists to MongoDB and broadcasts via Socket.io. |

---

## Socket.io Events

### Connection Authentication
Clients must authenticate during the Socket.io handshake using one of:
- `auth: { token: "<jwt>" }`
- `extraHeaders: { Authorization: "Bearer <jwt>" }`
- `token` cookie

### Client → Server Events
| Event | Payload | Description |
| --- | --- | --- |
| `joinRoom` | `{ roomId }` (or `roomId`) | Verifies room existence & membership, joins Socket.io room, emits `roomHistory` to caller, broadcasts `onlineUsers` |
| `chatMessage` | `{ roomId, content }` | Validates membership & content length, saves to MongoDB, broadcasts `chatMessage` to all room members |
| `typing` | `{ roomId }` | Broadcasts `typing` to other sockets in the room (excluding sender) |
| `stopTyping` | `{ roomId }` | Broadcasts `stopTyping` to other sockets in the room (excluding sender) |
| `leaveRoom` | `{ roomId }` | Leaves the Socket.io room and broadcasts updated `onlineUsers` |

### Server → Client Events
| Event | Payload | Description |
| --- | --- | --- |
| `roomHistory` | `{ roomId, messages }` | Latest 50 chronological messages sent to the joining socket |
| `chatMessage` | `<MessageDocument>` | Saved message with populated `sender` (`username`, `avatar`) |
| `onlineUsers` | `{ roomId, users }` | Deduplicated list of online users (`_id`, `username`, `avatar`) in the room |
| `typing` | `{ roomId, user }` | Sent to other room members when a user is typing |
| `stopTyping` | `{ roomId, user }` | Sent to other room members when a user stops typing |
| `socketError` | `{ success: false, code, message }` | Validation, authorization, or rate-limit error notification |
