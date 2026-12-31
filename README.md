# Real-Time Chat Application

A full-stack MERN real-time group chat application built with React, Vite, Node.js, Express, MongoDB Atlas, Mongoose, Socket.IO, and JWT authentication.

The project is organized as two applications inside one Git repository:

```text
realtime_chat_website/
├── chat-app-backend/
└── chat-app-frontend/
```

## Overview

The application supports account registration/login, public/private room management, room membership, real-time group messaging, message history, typing indicators, online-user presence, authentication cookies, logout token revocation, pagination, validation, rate limiting, and centralized error handling.

The frontend is deployed on Vercel and the backend is intended for Render. The frontend and backend are separate domains, so production authentication uses cross-origin HTTPS cookies.

## Main Features

- JWT registration and login
- HTTP-only authentication cookie
- Authorization Bearer header support
- Logout token revocation
- Public and private chat rooms
- Room creation, joining, leaving, and membership checks
- Real-time chat messages with Socket.IO
- MongoDB message persistence
- Chronological message history with pagination
- Sender usernames populated from the authenticated user
- Own messages on the right and other-user messages on the left
- Typing and stop-typing indicators
- Online-user presence
- Multi-tab presence tracking
- REST and Socket.IO validation
- Rate limiting
- Health check endpoint
- Graceful shutdown

## Technologies

### Frontend

- React 18
- Vite
- React Router
- Axios
- Socket.IO Client
- React Icons
- CSS

### Backend

- Node.js ES modules
- Express 5
- MongoDB Atlas
- Mongoose
- Socket.IO
- JSON Web Tokens
- bcryptjs
- cookie-parser
- cors
- helmet
- express-validator
- morgan
- dotenv
- nodemon

## Project Structure

```text
realtime_chat_website/
├── README.md
├── .gitignore
├── chat-app-backend/
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── sockets/
│   ├── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── chat-app-frontend/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   ├── services/
    │   └── styles/
    ├── .env.example
    ├── package.json
    ├── vercel.json
    └── vite.config.js
```

## Architecture

The React frontend communicates with the Express REST API through Axios and with the real-time server through Socket.IO Client.

The Express backend owns:

- REST routes and controllers
- JWT/cookie authentication
- MongoDB/Mongoose models
- Room membership checks
- Message persistence
- Socket.IO authentication and event handlers
- Validation, rate limiting, security headers, CORS, and errors

The Express HTTP server and Socket.IO server share the same HTTP server instance.

## Real-Time Messaging

1. The frontend creates a Socket.IO connection using `VITE_SOCKET_URL`.
2. The backend authenticates the Socket.IO handshake using the HTTP-only `token` cookie or supported Authorization/auth payload.
3. The client emits `joinRoom` with a room ID.
4. The backend verifies room existence and membership.
5. The backend joins the socket to the room and emits `roomHistory`.
6. The client emits `chatMessage`.
7. The backend verifies membership and content.
8. The backend saves the message to MongoDB.
9. The backend populates the sender's `username` and `avatar`.
10. The backend broadcasts `chatMessage` to the room.
11. The frontend receives the event and appends it without duplicating existing message IDs.

## MongoDB Message Storage

The `Message` model stores:

- `sender`: User ObjectId reference
- `room`: Room ObjectId reference or `null`
- `receiver`: User ObjectId reference or `null`
- `content`
- `messageType`
- timestamps

Room messages are stored with `room` set to the room ObjectId and `sender` set to the authenticated user's ObjectId.

The REST history query and Socket.IO `joinRoom` history query populate `sender` with `username` and `avatar`.

The frontend uses the populated sender object for username display and compares the sender ID with the authenticated user's `_id` for own-message alignment.

## Authentication

The backend issues a JWT after registration/login.

The JWT is:

- Stored in an HTTP-only `token` cookie
- Returned in the JSON response as `token`
- Accepted through the `token` cookie or `Authorization: Bearer <token>`
- Revoked in memory on logout until natural expiration

Production cookie settings:

- `httpOnly: true`
- `secure: true`
- `sameSite: "none"`
- `path: "/"`

Because Vercel frontend and Render backend are separate domains, the browser must accept third-party cookies for cross-origin HTTPS authentication. Some browsers or privacy modes may block third-party cookies. If that happens, the application may need a shared parent domain or a different authentication-cookie architecture.

## Prerequisites

- Node.js 20 or newer recommended
- npm
- MongoDB Atlas cluster or local MongoDB
- Git
- Render account for backend deployment
- Vercel account for frontend deployment

## Local Installation

From the root directory:

```powershell
cd chat-app-backend
npm install

cd ..\chat-app-frontend
npm install
```

## Backend Setup

Create:

```text
chat-app-backend/.env
```

using:

```text
chat-app-backend/.env.example
```

Backend variables:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>
JWT_SECRET=<long-random-secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
```

`MONGODB_URI` and `JWT_SECRET` are required by the backend.

`PORT` defaults to `5000`.

`CLIENT_URL` supports comma-separated frontend origins.

## Frontend Setup

Create:

```text
chat-app-frontend/.env
```

using:

```text
chat-app-frontend/.env.example
```

Local values:

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

For production:

```env
VITE_API_URL=https://<your-render-backend>.onrender.com
VITE_SOCKET_URL=https://<your-render-backend>.onrender.com
```

Do not commit real credentials or production secrets.

## Run Locally

Terminal 1:

```powershell
cd chat-app-backend
npm run dev
```

Terminal 2:

```powershell
cd chat-app-frontend
npm run dev
```

Frontend:

```text
http://localhost:3000
```

Backend:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

## REST API Overview

### Health

| Method | Endpoint |
| --- | --- |
| GET | `/api/health` |

### Authentication

| Method | Endpoint |
| --- | --- |
| POST | `/api/auth/register` |
| POST | `/api/auth/login` |
| GET | `/api/auth/me` |
| POST | `/api/auth/logout` |

### Rooms

| Method | Endpoint |
| --- | --- |
| POST | `/api/rooms` |
| GET | `/api/rooms` |
| GET | `/api/rooms/my-rooms` |
| GET | `/api/rooms/:roomId` |
| POST | `/api/rooms/:roomId/join` |
| POST | `/api/rooms/:roomId/leave` |

### Messages

| Method | Endpoint |
| --- | --- |
| GET | `/api/messages/:roomId` |
| POST | `/api/messages/:roomId` |

Room routes and message routes require authentication.

## Socket.IO Events

### Client to Server

| Event | Payload |
| --- | --- |
| `joinRoom` | `{ roomId }` |
| `chatMessage` | `{ roomId, content }` |
| `typing` | `{ roomId }` |
| `stopTyping` | `{ roomId }` |
| `leaveRoom` | `{ roomId }` |

### Server to Client

| Event | Payload |
| --- | --- |
| `roomHistory` | `{ roomId, messages }` |
| `chatMessage` | Message document with populated `sender` |
| `onlineUsers` | `{ roomId, users }` |
| `typing` | `{ roomId, user }` |
| `stopTyping` | `{ roomId, user }` |
| `socketError` | `{ success, code, message }` |

## Render Backend Deployment

Recommended Render Web Service settings:

- Root Directory: `chat-app-backend`
- Build Command: `npm install`
- Start Command: `npm start`
- Runtime: Node

Configure these Render environment variables:

```text
MONGODB_URI=<MongoDB Atlas connection string>
JWT_SECRET=<long random secret>
NODE_ENV=production
CLIENT_URL=https://<your-vercel-project>.vercel.app
```

Render supplies `PORT`; a manual `PORT` variable is normally unnecessary.

For multiple frontend origins:

```text
CLIENT_URL=https://<project>.vercel.app,https://<custom-domain>
```

MongoDB Atlas Network Access must allow Render's outbound network. Render may use changing IP addresses, so Atlas network access configuration must account for that.

## Vercel Frontend Deployment

Recommended Vercel settings:

- Root Directory: `chat-app-frontend`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

Configure:

```text
VITE_API_URL=https://<your-render-backend>.onrender.com
VITE_SOCKET_URL=https://<your-render-backend>.onrender.com
```

The `chat-app-frontend/vercel.json` rewrites all frontend routes to `index.html` so React Router refresh/navigation works.

Do not use placeholder deployment URLs in the live Vercel project.

## Production Authentication Warning

The frontend and backend use different domains in the recommended deployment.

The backend sets:

```text
Secure
SameSite=None
HttpOnly
```

This is appropriate for cross-origin HTTPS cookies, but browsers may block third-party cookies.

Before declaring deployment successful:

1. Log in from the deployed Vercel frontend.
2. Refresh the browser.
3. Confirm `/api/auth/me` remains authenticated.
4. Confirm Socket.IO connects with the cookie.
5. Confirm logout clears the cookie.
6. Test in the actual browser and privacy mode the user will use.

If third-party cookies are blocked, use a shared parent domain or a different authentication architecture.

## Production Testing Checklist

Backend:

- `npm start`
- `/api/health`
- MongoDB connection
- CORS from deployed Vercel origin
- Socket.IO connection
- Login/register/logout
- Refresh authentication
- Protected REST routes

Frontend:

- `npm run build`
- Login/register
- Room creation/joining
- Real-time messages
- Message history refresh
- Own-message right alignment
- Other-user message left alignment
- Typing indicators
- Online users
- Room switching
- React Router refresh
- Mobile layout

## Git and Secret Safety

The root Git repository is:

```text
chandu6787/Realtime_chat_appv1
```

The repository currently has:

- One root `.git`
- Both application folders tracked
- No nested Git repositories
- No tracked backend `.env`
- No tracked frontend `.env`
- A tracked frontend `.env.example`

The root `.gitignore` ignores:

- `node_modules`
- `.env` and `.env.*`
- build/dist output
- coverage
- logs
- OS/editor files
- temporary files

`.env.example` files are allowed.

If a real `.env` or secret was ever committed, do not expose it in reports. Remove it from the working tree, rotate the credential, and use Git history cleanup/rewrite only with a deliberate plan.

## Manual Deployment Steps

1. Create the Render Web Service.
2. Set Root Directory to `chat-app-backend`.
3. Set Build Command to `npm install`.
4. Set Start Command to `npm start`.
5. Configure Render environment variables.
6. Configure MongoDB Atlas Network Access.
7. Deploy and verify `/api/health`.
8. Create the Vercel project.
9. Set Root Directory to `chat-app-frontend`.
10. Set Framework Preset to Vite.
11. Set Build Command to `npm run build`.
12. Set Output Directory to `dist`.
13. Configure Vercel environment variables with the deployed Render HTTPS URL.
14. Deploy and test React Router refresh.
15. Test login, refresh authentication, Socket.IO, messages, typing, and logout.
16. Test browser third-party-cookie behavior.

Do not commit actual MongoDB credentials, JWT secrets, or deployment tokens.
