import {
  ui,
  showScreen,
  animateScoreTo,
  renderLeaderboard,
  renderOpponentBoards,
} from "./ui.js";
import {
  getSocketId,
  joinRoom,
  onSocketEvent,
  sendGameOver,
  sendMove,
  sendOpponentSnapshot,
} from "./socket.js";

const GRID_SIZE = 10;
const COLORS = ["#45D4FF", "#FF50C8", "#33F8A6", "#FFC857", "#8D7CFF", "#FF7A59"];
const SHAPES = [
  [[1, 1], [1, 1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 0], [1, 0], [1, 1]],
  [[0, 1], [0, 1], [1, 1]],
  [[1, 1, 1], [0, 1, 0]],
];

const state = {
  board: makeBoard(),
  pieces: [],
  selectedPieceIndex: -1,
  score: 0,
  name: "",
  roomId: "public",
  gameOver: false,
  powerBomb: 1,
  powerClear: 1,
  cellAnimations: [],
  clearAnimations: [],
  particles: [],
  drag: {
    active: false,
    pending: false,
    pieceIndex: -1,
    pointerX: 0,
    pointerY: 0,
    hoverCell: null,
    startX: 0,
    startY: 0,
    pointerId: null,
  },
};

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
let rafId = null;
let lastTime = 0;

function makeBoard() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function randomPiece() {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return {
    id: crypto.randomUUID(),
    shape,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  };
}

function refillPieces() {
  if (state.pieces.length === 0) {
    state.pieces = [randomPiece(), randomPiece(), randomPiece()];
    state.selectedPieceIndex = 0;
    renderRack();
  }
}

function renderRack() {
  ui.rack.innerHTML = "";
  state.pieces.forEach((piece, index) => {
    const box = document.createElement("button");
    box.type = "button";
    box.className = `piece-choice ${state.selectedPieceIndex === index ? "active" : ""}`;
    const preview = drawPieceSVG(piece);
    box.innerHTML = preview;
    box.addEventListener("click", () => {
      state.selectedPieceIndex = index;
      renderRack();
    });
    box.addEventListener("pointerdown", (event) => {
      if (state.gameOver) return;
      event.preventDefault();
      state.selectedPieceIndex = index;
      state.drag.pending = true;
      state.drag.active = false;
      state.drag.pieceIndex = index;
      state.drag.pointerX = event.clientX;
      state.drag.pointerY = event.clientY;
      state.drag.startX = event.clientX;
      state.drag.startY = event.clientY;
      state.drag.pointerId = event.pointerId;
      renderRack();
    });
    ui.rack.appendChild(box);
  });
}

function drawPieceSVG(piece) {
  const cell = 16;
  const rows = piece.shape.length;
  const cols = piece.shape[0].length;
  let cells = "";
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!piece.shape[y][x]) continue;
      cells += `<rect x="${x * cell}" y="${y * cell}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${piece.color}" />`;
    }
  }
  return `<svg width="${cols * cell}" height="${rows * cell}" viewBox="0 0 ${cols * cell} ${rows * cell}">${cells}</svg>`;
}

function canPlace(piece, gridX, gridY) {
  for (let y = 0; y < piece.shape.length; y += 1) {
    for (let x = 0; x < piece.shape[0].length; x += 1) {
      if (!piece.shape[y][x]) continue;
      const tx = gridX + x;
      const ty = gridY + y;
      if (tx < 0 || tx >= GRID_SIZE || ty < 0 || ty >= GRID_SIZE) return false;
      if (state.board[ty][tx]) return false;
    }
  }
  return true;
}

function placePiece(piece, gridX, gridY) {
  for (let y = 0; y < piece.shape.length; y += 1) {
    for (let x = 0; x < piece.shape[0].length; x += 1) {
      if (!piece.shape[y][x]) continue;
      const tx = gridX + x;
      const ty = gridY + y;
      state.board[ty][tx] = piece.color;
      state.cellAnimations.push({ x: tx, y: ty, t: 0 });
    }
  }
  state.score += piece.shape.flat().filter(Boolean).length * 10;
  checkAndClearLines();
  state.pieces.splice(state.selectedPieceIndex, 1);
  state.selectedPieceIndex = 0;
  refillPieces();
  animateScoreTo(state.score);
}

function checkAndClearLines() {
  const rows = [];
  const cols = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    if (state.board[y].every(Boolean)) rows.push(y);
  }
  for (let x = 0; x < GRID_SIZE; x += 1) {
    let full = true;
    for (let y = 0; y < GRID_SIZE; y += 1) {
      if (!state.board[y][x]) {
        full = false;
        break;
      }
    }
    if (full) cols.push(x);
  }

  if (!rows.length && !cols.length) return;

  rows.forEach((y) => {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      state.clearAnimations.push({ x, y, t: 0 });
      spawnParticles(x, y);
      state.board[y][x] = 0;
    }
  });

  cols.forEach((x) => {
    for (let y = 0; y < GRID_SIZE; y += 1) {
      state.clearAnimations.push({ x, y, t: 0 });
      spawnParticles(x, y);
      state.board[y][x] = 0;
    }
  });

  const lineCount = rows.length + cols.length;
  state.score += lineCount * lineCount * 100;
}

function spawnParticles(x, y) {
  for (let i = 0; i < 8; i += 1) {
    state.particles.push({
      x: x + 0.5,
      y: y + 0.5,
      vx: (Math.random() - 0.5) * 5,
      vy: (Math.random() - 0.5) * 5,
      life: 0.8 + Math.random() * 0.4,
    });
  }
}

function hasAnyMove() {
  if (!state.pieces.length) return true;
  for (const piece of state.pieces) {
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        if (canPlace(piece, x, y)) return true;
      }
    }
  }
  return false;
}

function useBomb() {
  if (state.powerBomb <= 0) return;
  state.powerBomb -= 1;
  const filled = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (state.board[y][x]) filled.push({ x, y });
    }
  }
  const target = filled[Math.floor(Math.random() * filled.length)];
  if (!target) return;
  state.board[target.y][target.x] = 0;
  spawnParticles(target.x, target.y);
}

function useClearRow() {
  if (state.powerClear <= 0) return;
  state.powerClear -= 1;
  const row = Math.floor(Math.random() * GRID_SIZE);
  for (let x = 0; x < GRID_SIZE; x += 1) {
    if (state.board[row][x]) spawnParticles(x, row);
    state.board[row][x] = 0;
  }
}

function drawBoard(deltaTime) {
  const cell = canvas.width / GRID_SIZE;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#090f21";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      ctx.fillStyle = "rgba(40,57,104,0.35)";
      ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
      const value = state.board[y][x];
      if (!value) continue;
      const anim = state.cellAnimations.find((a) => a.x === x && a.y === y);
      const scale = anim ? 1 + Math.sin(anim.t * 14) * 0.18 * (1 - anim.t) : 1;
      const size = (cell - 6) * scale;
      const offset = (cell - size) / 2;
      ctx.shadowBlur = 14;
      ctx.shadowColor = value;
      ctx.fillStyle = value;
      roundRect(ctx, x * cell + offset, y * cell + offset, size, size, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  state.cellAnimations = state.cellAnimations
    .map((anim) => ({ ...anim, t: anim.t + deltaTime }))
    .filter((anim) => anim.t < 1);

  state.clearAnimations = state.clearAnimations
    .map((anim) => ({ ...anim, t: anim.t + deltaTime * 2.2 }))
    .filter((anim) => anim.t < 1)
    .map((anim) => {
      const alpha = 1 - anim.t;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fillRect(anim.x * cell, anim.y * cell, cell - 1, cell - 1);
      return anim;
    });

  state.particles = state.particles
    .map((particle) => ({
      ...particle,
      life: particle.life - deltaTime,
      x: particle.x + particle.vx * deltaTime,
      y: particle.y + particle.vy * deltaTime,
      vy: particle.vy + 3.8 * deltaTime,
    }))
    .filter((particle) => particle.life > 0)
    .map((particle) => {
      const alpha = Math.max(0, particle.life);
      ctx.fillStyle = `rgba(105,237,255,${alpha})`;
      ctx.fillRect(particle.x * cell, particle.y * cell, 4, 4);
      return particle;
    });

  drawDragPreview(cell);
}

function drawDragPreview(cellSize) {
  if (!state.drag.active || state.drag.pieceIndex < 0) return;
  const piece = state.pieces[state.drag.pieceIndex];
  if (!piece) return;

  const hoverCell = state.drag.hoverCell;
  if (hoverCell) {
    const valid = canPlace(piece, hoverCell.x, hoverCell.y);
    for (let y = 0; y < piece.shape.length; y += 1) {
      for (let x = 0; x < piece.shape[0].length; x += 1) {
        if (!piece.shape[y][x]) continue;
        const tx = hoverCell.x + x;
        const ty = hoverCell.y + y;
        if (tx < 0 || tx >= GRID_SIZE || ty < 0 || ty >= GRID_SIZE) continue;
        ctx.fillStyle = valid ? "rgba(69,212,255,0.32)" : "rgba(255,80,200,0.32)";
        ctx.fillRect(tx * cellSize, ty * cellSize, cellSize - 1, cellSize - 1);
      }
    }
  }

  const rect = canvas.getBoundingClientRect();
  const px = ((state.drag.pointerX - rect.left) / rect.width) * canvas.width;
  const py = ((state.drag.pointerY - rect.top) / rect.height) * canvas.height;
  const previewCell = cellSize * 0.55;

  for (let y = 0; y < piece.shape.length; y += 1) {
    for (let x = 0; x < piece.shape[0].length; x += 1) {
      if (!piece.shape[y][x]) continue;
      const drawX = px + x * previewCell;
      const drawY = py + y * previewCell;
      ctx.fillStyle = `${piece.color}bb`;
      roundRect(ctx, drawX, drawY, previewCell - 2, previewCell - 2, 4);
      ctx.fill();
    }
  }
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function loop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.033);
  lastTime = timestamp;
  drawBoard(deltaTime);
  if (!state.gameOver) rafId = requestAnimationFrame(loop);
}

function boardFromPointer(event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  const cell = canvas.width / GRID_SIZE;
  return { x: Math.floor(x / cell), y: Math.floor(y / cell) };
}

function tryPlaceAt(x, y, pieceIndex = state.selectedPieceIndex) {
  const piece = state.pieces[pieceIndex];
  if (!piece || !canPlace(piece, x, y)) return;
  state.selectedPieceIndex = pieceIndex;
  placePiece(piece, x, y);
  syncMove();
  if (!hasAnyMove()) triggerGameOver();
  renderRack();
  resetDragState();
}

function resetDragState() {
  state.drag.pending = false;
  state.drag.active = false;
  state.drag.pieceIndex = -1;
  state.drag.hoverCell = null;
  state.drag.pointerId = null;
}

function updateHoverCellFromClient(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  ) {
    state.drag.hoverCell = null;
    return;
  }
  const x = ((clientX - rect.left) / rect.width) * canvas.width;
  const y = ((clientY - rect.top) / rect.height) * canvas.height;
  const cell = canvas.width / GRID_SIZE;
  state.drag.hoverCell = {
    x: Math.floor(x / cell),
    y: Math.floor(y / cell),
  };
}

function syncMove() {
  sendMove({
    roomId: state.roomId,
    board: state.board,
    score: state.score,
    gameOver: state.gameOver,
  });
}

function triggerGameOver() {
  state.gameOver = true;
  sendGameOver({ roomId: state.roomId, score: state.score });
  saveScore();
  ui.finalScore.textContent = String(state.score);
  showScreen("over");
}

async function saveScore() {
  await fetch("/api/save-score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      playerName: state.name,
      score: state.score,
      socketId: getSocketId(),
      roomId: state.roomId,
    }),
  });
  await loadLeaderboard();
}

async function loadLeaderboard() {
  const response = await fetch("/api/leaderboard?limit=10");
  const data = await response.json();
  renderLeaderboard(data.leaderboard || []);
}

async function startSession() {
  await fetch("/api/start-game", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: state.name,
      socketId: getSocketId(),
    }),
  });
}

function initSockets() {
  onSocketEvent((type, payload) => {
    if (type === "roomUpdate") sendOpponentSnapshot(payload.players || [], getSocketId());
    if (type === "roomScoreUpdate") renderOpponentBoards(
      (payload.players || []).filter((player) => player.id !== getSocketId())
    );
    if (type === "updateBoard") {
      renderOpponentBoards([payload]);
    }
  });
}

function resetGame() {
  state.board = makeBoard();
  state.pieces = [];
  state.selectedPieceIndex = 0;
  state.score = 0;
  state.gameOver = false;
  state.powerBomb = 1;
  state.powerClear = 1;
  state.cellAnimations = [];
  state.clearAnimations = [];
  state.particles = [];
  animateScoreTo(0);
  refillPieces();
  syncMove();
  if (rafId) cancelAnimationFrame(rafId);
  lastTime = 0;
  rafId = requestAnimationFrame(loop);
}

function attachEvents() {
  ui.startForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    state.name = ui.nameInput.value.trim() || "Player";
    state.roomId = ui.roomInput.value.trim() || "public";
    ui.playerLabel.textContent = state.name;
    ui.roomLabel.textContent = state.roomId;
    joinRoom(state.name, state.roomId);
    await startSession();
    resetGame();
    showScreen("game");
    await loadLeaderboard();
  });

  ui.restartBtn.addEventListener("click", () => {
    resetGame();
    showScreen("game");
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (state.gameOver) return;
    if (state.drag.active || state.drag.pending) return;
    const pos = boardFromPointer(event);
    tryPlaceAt(pos.x, pos.y);
  });

  window.addEventListener("pointermove", (event) => {
    if (state.drag.pointerId !== null && event.pointerId !== state.drag.pointerId) return;

    if (state.drag.pending && !state.drag.active) {
      const dx = event.clientX - state.drag.startX;
      const dy = event.clientY - state.drag.startY;
      if (Math.hypot(dx, dy) >= 6) {
        state.drag.active = true;
        state.drag.pending = false;
      }
    }

    if (!state.drag.active) return;
    state.drag.pointerX = event.clientX;
    state.drag.pointerY = event.clientY;
    updateHoverCellFromClient(event.clientX, event.clientY);
  });

  window.addEventListener("pointerup", (event) => {
    if (state.drag.pointerId !== null && event.pointerId !== state.drag.pointerId) return;
    if (state.gameOver) {
      resetDragState();
      return;
    }

    if (state.drag.active) {
      updateHoverCellFromClient(event.clientX, event.clientY);
      const drop = state.drag.hoverCell;
      if (drop) {
        tryPlaceAt(drop.x, drop.y, state.drag.pieceIndex);
      } else {
        resetDragState();
      }
      return;
    }

    if (state.drag.pending) {
      state.selectedPieceIndex = state.drag.pieceIndex;
      renderRack();
      resetDragState();
    }
  });

  window.addEventListener("pointercancel", () => {
    resetDragState();
  });

  ui.bombBtn.addEventListener("click", () => {
    useBomb();
    syncMove();
  });

  ui.clearBtn.addEventListener("click", () => {
    useClearRow();
    syncMove();
  });
}

function init() {
  attachEvents();
  initSockets();
  refillPieces();
  loadLeaderboard().catch(() => {});
}

init();
