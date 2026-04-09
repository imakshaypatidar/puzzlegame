# Neon Block Clash - Multiplayer Block Puzzle

Production-ready block puzzle game using HTML5 Canvas + Vanilla JS on the frontend and Node.js/Express + Socket.io + MongoDB on the backend.

## Features

- 10x10 block puzzle board with modern neon dark UI.
- Piece placement gameplay with line clear logic (rows and columns).
- Real-time multiplayer rooms via Socket.io.
- Opponent mini-board view with score updates.
- REST API for session start, score save, and leaderboard.
- MongoDB persistence through Mongoose.
- Animations: bounce on placement, line flash, particles, score counting, and screen transitions.
- Bonus features included: bomb and clear-row power-ups, mobile pointer support, and socket reconnect join restore.

## Project Structure

```text
frontend/
  index.html
  style.css
  game.js
  ui.js
  socket.js
  assets/
backend/
  server.js
  routes/
    gameRoutes.js
  models/
    Player.js
    Score.js
  controllers/
    gameController.js
  sockets/
    gameSocket.js
```

## Setup Instructions

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create environment file:

   ```bash
   cp .env.example .env
   ```

3. Ensure MongoDB is running locally, or update `MONGODB_URI` in `.env`.

4. Start in development mode:

   ```bash
   npm run dev
   ```

5. Open:

   [http://localhost:4000](http://localhost:4000)

## API Endpoints

- `POST /api/start-game`
  - body: `{ "name": "Akshay", "socketId": "socket123" }`
- `POST /api/save-score`
  - body: `{ "playerName": "Akshay", "score": 1200, "socketId": "socket123", "roomId": "public" }`
- `GET /api/leaderboard?limit=10`

## Socket Events

- Client -> Server:
  - `joinRoom`
  - `playerMove`
  - `gameOver`
- Server -> Client:
  - `roomUpdate`
  - `updateBoard`
  - `roomScoreUpdate`
  - `playerDisconnected`
  - `gameOver`

## Game Flow

1. Enter player name and room.
2. Join multiplayer session.
3. Place pieces on 10x10 board.
4. Clear rows/columns for more points.
5. Opponent boards and scores sync in real-time.
6. Game ends when no valid move is left.
7. Score is saved in MongoDB.
8. Leaderboard updates.
