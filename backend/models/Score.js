const mongoose = require("mongoose");

const scoreSchema = new mongoose.Schema(
  {
    playerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    roomId: {
      type: String,
      default: "public",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Score", scoreSchema);
