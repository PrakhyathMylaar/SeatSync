import { loadEnvironment, validateEnvironment, getMongoHost, envFilePath } from "./config/environment.js";
loadEnvironment();

import http from "node:http";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { Server } from "socket.io";
import Event from "./models/Event.js";
import Movie from "./models/Movie.js";
import Theatre from "./models/Theatre.js";
import Seat from "./models/Seat.js";
import eventRoutes from "./routes/eventRoutes.js";
import seatRoutes from "./routes/seatRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";

const configurationProblems = validateEnvironment();
if (configurationProblems.length) {
  console.error("\n[SeatSync] Configuration error:");
  for (const problem of configurationProblems) console.error(`- ${problem}`);
  console.error(`\nEdit this exact file: ${envFilePath}\n`);
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
const configuredOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
const allowedOriginSet = new Set(configuredOrigins);

function isAllowedOrigin(origin) {
  if (!origin) return true; // Postman, curl and same-origin requests.
  const normalized = origin.replace(/\/$/, "");
  if (allowedOriginSet.has(normalized)) return true;

  // In development, allow Vite's localhost/127.0.0.1 address even if Vite
  // selected a different port because 5173 was already in use.
  if (process.env.NODE_ENV !== "production") {
    try {
      const parsed = new URL(normalized);
      return parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    } catch {
      return false;
    }
  }
  return false;
}

const corsOrigin = (origin, callback) => {
  if (isAllowedOrigin(origin)) return callback(null, true);
  return callback(new Error(`Origin ${origin} is not allowed. Add it to CLIENT_ORIGIN in backend/.env.`));
};

app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: "20kb" }));

const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"] }
});
app.set("io", io);

app.get("/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "starting",
    database: connected ? "connected" : "disconnected",
    authConfigured: Boolean(process.env.JWT_SECRET),
    api: "SeatSync Cinema Booking API"
  });
});

// Safe diagnostics for setup: counts only, no credentials or personal data.
app.get("/api/diagnostics", async (req, res, next) => {
  try {
    const [movies, theatres, screenings, seats] = await Promise.all([
      Movie.countDocuments(), Theatre.countDocuments(), Event.countDocuments(), Seat.countDocuments()
    ]);
    res.json({
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      counts: { movies, theatres, screenings, seats },
      expectedDemoData: { movies: 3, theatres: 3, screenings: 36, seats: 2160 },
      seedComplete: movies === 3 && theatres === 3 && screenings === 36 && seats === 2160
    });
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/seats", seatRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);

app.use((req, res) => {
  res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
});

app.use((error, req, res, next) => {
  console.error(`[SeatSync API] ${req.method} ${req.originalUrl}`, error);
  const status = error.status || (error.name === "ValidationError" ? 400 : 500);
  const response = {
    message: status === 500 ? "Server error. See the backend terminal for the exact cause." : error.message
  };
  // Include a useful diagnostic in local development, but not in production.
  if (process.env.NODE_ENV !== "production" && status >= 500) {
    response.error = error.name || "Error";
    response.details = error.message;
  }
  res.status(status).json(response);
});

io.on("connection", (socket) => {
  socket.on("join-event", async (eventId) => {
    try {
      if (!mongoose.isValidObjectId(eventId)) return;
      const exists = await Event.exists({ _id: eventId });
      if (exists) socket.join(`event:${eventId}`);
    } catch (error) {
      console.error("[SeatSync Socket] Join failed:", error.message);
    }
  });

  socket.on("leave-event", (eventId) => {
    if (mongoose.isValidObjectId(eventId)) socket.leave(`event:${eventId}`);
  });
});

async function releaseExpiredHolds() {
  const now = new Date();
  const expired = await Seat.find({ status: "held", holdExpiresAt: { $lte: now } })
    .select("_id eventId seatNumber")
    .lean();

  for (const oldSeat of expired) {
    const released = await Seat.findOneAndUpdate(
      { _id: oldSeat._id, status: "held", holdExpiresAt: { $lte: now } },
      { $set: { status: "available", heldByUser: null, holdExpiresAt: null } },
      { new: true }
    );

    if (released) {
      io.to(`event:${released.eventId}`).emit("seat:updated", {
        eventId: String(released.eventId),
        seatId: String(released._id),
        seatNumber: released.seatNumber,
        status: "available",
        message: `The hold on seat ${released.seatNumber} expired. It is available again.`
      });
    }
  }
}

const port = Number(process.env.PORT || 5000);
server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`\n[SeatSync] Port ${port} is already in use. Close the other server using this port or set PORT to a free port in backend/.env.`);
  } else {
    console.error("[SeatSync] HTTP server error:", error.message);
  }
  process.exit(1);
});
const mongoUri = process.env.MONGO_URI.trim();

try {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 12000 });
  console.log("\n[SeatSync] Connected to MongoDB.");
  console.log(`[SeatSync] MongoDB host: ${getMongoHost()}`);
  server.listen(port, () => {
    console.log(`[SeatSync] Backend ready at http://localhost:${port}`);
    console.log(`[SeatSync] Health check: http://localhost:${port}/health`);
    console.log(`[SeatSync] Data diagnostics: http://localhost:${port}/api/diagnostics`);
    console.log(`[SeatSync] Frontend origin(s): ${configuredOrigins.join(", ") || "local development origins"}\n`);
  });
  const cleanupTimer = setInterval(() => {
    releaseExpiredHolds().catch((error) => console.error("[SeatSync] Hold cleanup failed:", error.message));
  }, 5000);
  cleanupTimer.unref?.();
} catch (error) {
  console.error("\n[SeatSync] MongoDB connection failed.");
  console.error(`MongoDB hostname loaded from backend/.env: ${getMongoHost()}`);
  console.error(`Cause: ${error.message}`);
  if (error.code === "ENOTFOUND" || /querySrv ENOTFOUND|ENOTFOUND/.test(error.message)) {
    console.error("Fix: copy the complete connection string from Atlas → Database → Connect → Drivers. The hostname must include the cluster identifier, for example cluster0.abc12.mongodb.net; do not type the cluster display name yourself.");
  } else if (/Authentication failed|bad auth/i.test(error.message)) {
    console.error("Fix: reset the Database Access user's password in Atlas, URL-encode special characters, and update backend/.env.");
  } else if (/IP.*not.*whitelist|not authorized|ECONNREFUSED|ETIMEDOUT/i.test(error.message)) {
    console.error("Fix: check Atlas Network Access and allow your current public IP address.");
  }
  console.error(`Edit: ${envFilePath}\n`);
  process.exit(1);
}
