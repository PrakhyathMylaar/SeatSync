import express from "express";
import mongoose from "mongoose";
import Seat from "../models/Seat.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

function getHoldDurationMs() {
  const minutes = Number(process.env.HOLD_MINUTES || 2);
  return Math.max(1, minutes) * 60 * 1000;
}

function emitSeatUpdate(req, seat, message) {
  req.app.get("io").to(`event:${seat.eventId}`).emit("seat:updated", {
    eventId: String(seat.eventId),
    seatId: String(seat._id),
    seatNumber: seat.seatNumber,
    status: seat.status,
    message
  });
}

router.post("/:seatId/hold", async (req, res, next) => {
  try {
    const { seatId } = req.params;
    if (!mongoose.isValidObjectId(seatId)) return res.status(400).json({ message: "Invalid seat ID." });

    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + getHoldDurationMs());
    const seat = await Seat.findOneAndUpdate(
      {
        _id: seatId,
        $or: [
          { status: "available" },
          { status: "held", holdExpiresAt: { $lte: now } },
          { status: "held", heldByUser: req.user.id }
        ]
      },
      { $set: { status: "held", heldByUser: req.user.id, holdExpiresAt } },
      { new: true }
    );

    if (!seat) return res.status(409).json({ message: "This seat is no longer available. Choose another seat." });

    emitSeatUpdate(req, seat, `Seat ${seat.seatNumber} is temporarily held.`);
    res.json({
      message: `Seat ${seat.seatNumber} is held for ${process.env.HOLD_MINUTES || 2} minutes.`,
      seat: { id: String(seat._id), seatNumber: seat.seatNumber, status: seat.status, isMine: true, holdExpiresAt: seat.holdExpiresAt }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/:seatId/release", async (req, res, next) => {
  try {
    const { seatId } = req.params;
    if (!mongoose.isValidObjectId(seatId)) return res.status(400).json({ message: "Invalid seat ID." });

    const seat = await Seat.findOneAndUpdate(
      { _id: seatId, status: "held", heldByUser: req.user.id },
      { $set: { status: "available", heldByUser: null, holdExpiresAt: null } },
      { new: true }
    );
    if (!seat) return res.status(409).json({ message: "This seat is not held by your account." });

    emitSeatUpdate(req, seat, `Seat ${seat.seatNumber} was released and is available again.`);
    res.json({ message: `Seat ${seat.seatNumber} has been released.` });
  } catch (error) {
    next(error);
  }
});

export default router;
