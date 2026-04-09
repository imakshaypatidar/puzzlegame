require("dotenv").config();
const path = require("path");
const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const gameRoutes = require("./routes/gameRoutes");
const registerGameSocket = require("./sockets/gameSocket");

const PORT = Number(process.env.PORT) || 4000;
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/block_puzzle";
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

async function bootstrap() {
  await mongoose.connect(MONGODB_URI);
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: CORS_ORIGIN === "*" ? true : CORS_ORIGIN.split(","),
      methods: ["GET", "POST"],
    },
  });

  app.use(
    cors({
      origin: CORS_ORIGIN === "*" ? true : CORS_ORIGIN.split(","),
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => {
    res.json({ success: true, status: "ok" });
  });

  app.use("/api", gameRoutes);

  app.use(express.static(path.join(__dirname, "..", "frontend")));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(__dirname, "..", "frontend", "index.html"));
  });

  registerGameSocket(io);

  app.use((err, _req, res, _next) => {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  });

  server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server:", error);
  process.exit(1);
});
