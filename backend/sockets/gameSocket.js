const Player = require("../models/Player");

const rooms = new Map();

function getRoomState(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      players: new Map(),
    });
  }
  return rooms.get(roomId);
}

function serializeRoom(room) {
  return Array.from(room.players.values()).map((player) => ({
    id: player.id,
    name: player.name,
    score: player.score,
    board: player.board,
    gameOver: player.gameOver,
  }));
}

module.exports = function registerGameSocket(io) {
  io.on("connection", (socket) => {
    socket.on("joinRoom", async (payload = {}) => {
      const roomId = payload.roomId || "public";
      const playerName = String(payload.name || "Player").trim().slice(0, 30);

      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.data.playerName = playerName;

      const room = getRoomState(roomId);
      room.players.set(socket.id, {
        id: socket.id,
        name: playerName,
        score: 0,
        board: null,
        gameOver: false,
      });

      try {
        await Player.findOneAndUpdate(
          { socketId: socket.id },
          { name: playerName, socketId: socket.id, currentScore: 0 },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      } catch (error) {
        socket.emit("serverWarning", { message: "Player persistence failed" });
      }

      io.to(roomId).emit("roomUpdate", {
        roomId,
        players: serializeRoom(room),
      });
    });

    socket.on("playerMove", async (payload = {}) => {
      const roomId = socket.data.roomId || payload.roomId || "public";
      const room = getRoomState(roomId);
      const current = room.players.get(socket.id);
      if (!current) return;

      current.score = Math.max(0, Number(payload.score) || 0);
      current.board = payload.board || current.board;
      current.gameOver = Boolean(payload.gameOver);

      try {
        await Player.findOneAndUpdate(
          { socketId: socket.id },
          { currentScore: current.score },
          { new: true }
        );
      } catch (error) {
        socket.emit("serverWarning", { message: "Score sync failed" });
      }

      socket.to(roomId).emit("updateBoard", {
        playerId: socket.id,
        name: current.name,
        board: current.board,
        score: current.score,
        gameOver: current.gameOver,
      });

      io.to(roomId).emit("roomScoreUpdate", {
        roomId,
        players: serializeRoom(room).map((player) => ({
          id: player.id,
          name: player.name,
          score: player.score,
          gameOver: player.gameOver,
        })),
      });
    });

    socket.on("gameOver", (payload = {}) => {
      const roomId = socket.data.roomId || payload.roomId || "public";
      const room = getRoomState(roomId);
      const current = room.players.get(socket.id);
      if (!current) return;

      current.gameOver = true;
      current.score = Math.max(0, Number(payload.score) || current.score);

      io.to(roomId).emit("gameOver", {
        playerId: socket.id,
        name: current.name,
        score: current.score,
      });
    });

    socket.on("disconnect", async () => {
      const roomId = socket.data.roomId;
      if (!roomId || !rooms.has(roomId)) return;

      const room = rooms.get(roomId);
      room.players.delete(socket.id);

      io.to(roomId).emit("playerDisconnected", {
        playerId: socket.id,
      });
      io.to(roomId).emit("roomUpdate", {
        roomId,
        players: serializeRoom(room),
      });

      if (room.players.size === 0) {
        rooms.delete(roomId);
      }

      try {
        await Player.deleteOne({ socketId: socket.id });
      } catch (error) {
        // Ignore persistence cleanup errors to keep disconnect flow smooth.
      }
    });
  });
};
