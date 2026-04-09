const express = require("express");
const {
  startGame,
  saveScore,
  getLeaderboard,
} = require("../controllers/gameController");

const router = express.Router();

router.post("/start-game", startGame);
router.post("/save-score", saveScore);
router.get("/leaderboard", getLeaderboard);

module.exports = router;
