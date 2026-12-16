import express from "express";
import mongoose from "mongoose";
import Event from "../models/Event.js";
import Seat from "../models/Seat.js";
// Register referenced models before Mongoose populate() is used.
import "../models/Movie.js";
import "../models/Theatre.js";
import { optionalAuth } from "../middleware/auth.js";

const router = express.Router();

// Each event is one screening: movie + theatre + date + showtime.
router.get("/", async (req, res, next) => {
  try {
    const events = await Event.find()
      .populate("movieId", "title synopsis genre language certificate durationMinutes posterTheme")
      .populate("theatreId", "key name location screenCount")
      .sort({ startsAt: 1 })
      .lean();
    res.json({ events });
  } catch (error) {
    next(error);
  }
});

router.get("/:eventId", optionalAuth, async (req, res, next) => {
  try {
    const { eventId } = req.params;
    if (!mongoose.isValidObjectId(eventId)) {
      return res.status(400).json({ message: "Invalid show ID." });
    }

    const event = await Event.findById(eventId)
      .populate("movieId", "title synopsis genre language certificate durationMinutes posterTheme")
      .populate("theatreId", "key name location screenCount")
      .lean();
    if (!event) return res.status(404).json({ message: "Show not found." });

    const now = new Date();
    const seats = await Seat.find({ eventId }).sort({ row: 1, number: 1 }).lean();
    const publicSeats = seats.map((seat) => {
      const holdIsActive = seat.status === "held" && seat.holdExpiresAt && seat.holdExpiresAt > now;
      const displayedStatus = seat.status === "held" && !holdIsActive ? "available" : seat.status;
      return {
        id: String(seat._id), seatNumber: seat.seatNumber, row: seat.row, number: seat.number,
        category: seat.category, price: seat.price, status: displayedStatus,
        isMine: Boolean(holdIsActive && req.user && String(seat.heldByUser) === req.user.id),
        holdExpiresAt: holdIsActive ? seat.holdExpiresAt : null
      };
    });

    const summary = publicSeats.reduce((counts, seat) => {
      counts[seat.status] += 1;
      return counts;
    }, { available: 0, held: 0, booked: 0 });

    res.json({ event, seats: publicSeats, summary });
  } catch (error) {
    next(error);
  }
});

export default router;
