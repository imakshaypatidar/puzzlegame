const { v4: uuidv4 } = require("uuid");
const Player = require("../models/Player");
const Score = require("../models/Score");

const startGame = async (req, res, next) => {
  try {
    const { name, socketId } = req.body;

    if (!name || !socketId) {
      return res.status(400).json({
        success: false,
        message: "name and socketId are required",
      });
    }

    await Player.findOneAndUpdate(
      { socketId },
      { name, socketId, currentScore: 0 },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(201).json({
      success: true,
      sessionId: uuidv4(),
      player: { name, socketId, currentScore: 0 },
    });
  } catch (error) {
    return next(error);
  }
};

const saveScore = async (req, res, next) => {
  try {
    const { playerName, score, socketId, roomId } = req.body;

    if (!playerName || typeof score !== "number") {
      return res.status(400).json({
        success: false,
        message: "playerName and numeric score are required",
      });
    }

    const created = await Score.create({
      playerName,
      score,
      roomId: roomId || "public",
    });

    if (socketId) {
      await Player.findOneAndUpdate(
        { socketId },
        { currentScore: score },
        { new: true }
      );
    }

    return res.status(201).json({
      success: true,
      score: created,
    });
  } catch (error) {
    return next(error);
  }
};

const getLeaderboard = async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50);

    const leaderboard = await Score.aggregate([
      {
        $group: {
          _id: "$playerName",
          bestScore: { $max: "$score" },
          lastPlayedAt: { $max: "$createdAt" },
        },
      },
      { $sort: { bestScore: -1, lastPlayedAt: 1 } },
      { $limit: limit },
      {
        $project: {
          _id: 0,
          playerName: "$_id",
          score: "$bestScore",
          lastPlayedAt: 1,
        },
      },
    ]);

    return res.json({
      success: true,
      leaderboard,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  startGame,
  saveScore,
  getLeaderboard,
};
