export const ui = {
  screens: {
    start: document.getElementById("start-screen"),
    game: document.getElementById("game-screen"),
    over: document.getElementById("game-over-screen"),
  },
  startForm: document.getElementById("start-form"),
  nameInput: document.getElementById("player-name"),
  roomInput: document.getElementById("room-id"),
  playerLabel: document.getElementById("player-label"),
  roomLabel: document.getElementById("room-label"),
  scoreLabel: document.getElementById("score-label"),
  finalScore: document.getElementById("final-score"),
  restartBtn: document.getElementById("restart-btn"),
  leaderboard: document.getElementById("leaderboard"),
  opponents: document.getElementById("opponents"),
  rack: document.getElementById("piece-rack"),
  bombBtn: document.getElementById("power-bomb"),
  clearBtn: document.getElementById("power-clear"),
};

let shownScore = 0;
let scoreTarget = 0;

export function showScreen(key) {
  Object.values(ui.screens).forEach((screen) => screen.classList.remove("active"));
  ui.screens[key].classList.add("active");
}

export function animateScoreTo(nextScore) {
  scoreTarget = nextScore;
}

function scoreTick() {
  shownScore += (scoreTarget - shownScore) * 0.2;
  if (Math.abs(scoreTarget - shownScore) < 0.5) shownScore = scoreTarget;
  ui.scoreLabel.textContent = Math.round(shownScore);
  requestAnimationFrame(scoreTick);
}
requestAnimationFrame(scoreTick);

export function renderLeaderboard(entries = []) {
  ui.leaderboard.innerHTML = "";
  if (!entries.length) {
    ui.leaderboard.innerHTML = "<li>No scores yet</li>";
    return;
  }
  entries.forEach((entry) => {
    const item = document.createElement("li");
    item.textContent = `${entry.playerName}: ${entry.score}`;
    ui.leaderboard.appendChild(item);
  });
}

export function renderOpponentBoards(opponents = []) {
  ui.opponents.innerHTML = "";
  if (!opponents.length) {
    const empty = document.createElement("p");
    empty.className = "label";
    empty.textContent = "No opponents yet";
    ui.opponents.appendChild(empty);
    return;
  }

  opponents.forEach((opponent) => {
    const wrapper = document.createElement("article");
    wrapper.className = "opponent";
    const title = document.createElement("h4");
    title.textContent = `${opponent.name} (${opponent.score})`;
    const canvas = document.createElement("canvas");
    canvas.width = 140;
    canvas.height = 140;
    const ctx = canvas.getContext("2d");
    drawMiniBoard(ctx, opponent.board || []);
    wrapper.appendChild(title);
    wrapper.appendChild(canvas);
    ui.opponents.appendChild(wrapper);
  });
}

function drawMiniBoard(ctx, board) {
  const size = 10;
  const cell = 14;
  ctx.clearRect(0, 0, 140, 140);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value = board[y]?.[x] || 0;
      ctx.fillStyle = value ? "#66ebff" : "#161f3f";
      ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
    }
  }
}
