const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const rooms = {};

const app = express();

app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

io.on("connection", (socket) => {
  console.log("user connected");
  let currentRoomId = null;

  socket.on("join", (roomId) => {
    if (typeof roomId !== "string" || roomId.trim() === "") {
      return;
    }

    socket.join(roomId);
    currentRoomId = roomId;
    if (!rooms[roomId]) {
      rooms[roomId] = 0;
    }
    rooms[roomId]++;
    console.log(`join ${roomId}`);
    io.to(roomId).emit("roomInfo", { roomId, count: rooms[roomId] });
  });

  socket.on("sync", (data) => {
    if (!data || typeof data.roomId !== "string") {
      return;
    }

    console.log("sync", data);
    socket.to(data.roomId).emit("sync", data);
  });

  socket.on("disconnect", () => {
    if (currentRoomId && rooms[currentRoomId]) {
      rooms[currentRoomId]--;

      if (rooms[currentRoomId] < 0) {
        rooms[currentRoomId] = 0;
      }

      io.to(currentRoomId).emit("roomInfo", {
        roomId: currentRoomId,
        count: rooms[currentRoomId],
      });
    }
  });
});

const PORT = process.env.PORT || 4000;

server.listen(PORT, () => {
  console.log("Server running on port", PORT);
});
