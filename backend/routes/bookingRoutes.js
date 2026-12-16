import express from "express";
import Booking from "../models/Booking.js";
import "../models/Event.js";
// Register models used by nested populate() on Booking -> Event.
import "../models/Movie.js";
import "../models/Theatre.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

router.get("/my", async (req, res, next) => {
  try {
    const bookings = await Booking.find({ userId: req.user.id })
      .populate({
        path: "eventId",
        select: "theatreId screenName showTime startsAt movieId",
        populate: [
          { path: "movieId", select: "title language durationMinutes" },
          { path: "theatreId", select: "name location" }
        ]
      })
      .populate("seatIds", "seatNumber category")
      .sort({ bookedAt: -1 })
      .lean();
    res.json({ bookings });
  } catch (error) {
    next(error);
  }
});

export default router;
