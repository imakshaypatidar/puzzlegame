import { renderOpponentBoards } from "./ui.js";

const socket = io({
  transports: ["websocket"],
  reconnection: true,
  reconnectionAttempts: 10,
});

let cachedJoinPayload = null;
const listeners = new Set();

socket.on("connect", () => {
  if (cachedJoinPayload) {
    socket.emit("joinRoom", cachedJoinPayload);
  }
});

socket.on("updateBoard", (payload) => {
  listeners.forEach((handler) => handler("updateBoard", payload));
});

socket.on("roomUpdate", (payload) => {
  listeners.forEach((handler) => handler("roomUpdate", payload));
});

socket.on("roomScoreUpdate", (payload) => {
  listeners.forEach((handler) => handler("roomScoreUpdate", payload));
});

socket.on("gameOver", (payload) => {
  listeners.forEach((handler) => handler("gameOver", payload));
});

socket.on("playerDisconnected", (payload) => {
  listeners.forEach((handler) => handler("playerDisconnected", payload));
});

export function getSocketId() {
  return socket.id;
}

export function onSocketEvent(handler) {
  listeners.add(handler);
  return () => listeners.delete(handler);
}

export function joinRoom(name, roomId) {
  cachedJoinPayload = { name, roomId };
  socket.emit("joinRoom", cachedJoinPayload);
}

export function sendMove(payload) {
  socket.emit("playerMove", payload);
}

export function sendGameOver(payload) {
  socket.emit("gameOver", payload);
}

export function sendOpponentSnapshot(players, selfId) {
  const opponents = players.filter((player) => player.id !== selfId);
  renderOpponentBoards(opponents);
}
