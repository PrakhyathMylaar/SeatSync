import express from "express";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import Seat from "../models/Seat.js";
import Booking from "../models/Booking.js";
import User from "../models/User.js";
import Event from "../models/Event.js";
// Register models referenced by Event.populate() in the payment flow.
import "../models/Movie.js";
import "../models/Theatre.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

// Classroom-only simulation. Never use real bank credentials here.
// The user may pay for multiple seats for the same screening in one transaction.
router.post("/dummy", async (req, res, next) => {
  const body = req.body || {};
  const { seatId, accountNumber, accountPassword, amount } = body;
  const rawSeatIds = Array.isArray(body.seatIds) ? body.seatIds : (seatId ? [seatId] : []);
  const seatIds = [...new Set(rawSeatIds.map((id) => String(id)))];

  if (seatIds.length < 1 || seatIds.length > 8 || seatIds.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ message: "Select between 1 and 8 valid seats for one show." });
  }
  if (typeof accountNumber !== "string" || !/^\d{8,18}$/.test(accountNumber)) {
    return res.status(400).json({ message: "Enter a dummy account number containing 8–18 digits." });
  }
  if (typeof accountPassword !== "string" || accountPassword.length < 4 || accountPassword.length > 64) {
    return res.status(400).json({ message: "Enter a dummy payment password of at least 4 characters." });
  }
  const amountValue = Number(amount);
  if (!Number.isFinite(amountValue) || amountValue <= 0) {
    return res.status(400).json({ message: "Enter a valid payment amount." });
  }

  const mongoSession = await mongoose.startSession();
  let createdBooking;
  let bookedSeats = [];

  try {
    await mongoSession.withTransaction(async () => {
      const now = new Date();
      const heldSeats = await Seat.find({
        _id: { $in: seatIds },
        status: "held",
        heldByUser: req.user.id,
        holdExpiresAt: { $gt: now }
      }).session(mongoSession);

      if (heldSeats.length !== seatIds.length) {
        const error = new Error("One or more seat holds have expired or belong to another account. Please choose your seats again.");
        error.status = 409;
        throw error;
      }
      heldSeats.sort((left, right) => left.row.localeCompare(right.row) || left.number - right.number);

      const eventIds = new Set(heldSeats.map((seat) => String(seat.eventId)));
      if (eventIds.size !== 1) {
        const error = new Error("All selected seats must belong to the same movie show.");
        error.status = 400;
        throw error;
      }

      const expectedAmount = heldSeats.reduce((sum, seat) => sum + seat.price, 0);
      if (Math.abs(expectedAmount - amountValue) > 0.001) {
        const error = new Error(`The payment amount must match the seat total of ₹${expectedAmount}.`);
        error.status = 400;
        throw error;
      }

      const user = await User.findById(req.user.id).session(mongoSession);
      if (!user) {
        const error = new Error("User account not found. Please log in again.");
        error.status = 401;
        throw error;
      }

      const updateResult = await Seat.updateMany(
        {
          _id: { $in: seatIds },
          status: "held",
          heldByUser: req.user.id,
          holdExpiresAt: { $gt: now }
        },
        { $set: { status: "booked", heldByUser: null, holdExpiresAt: null } },
        { session: mongoSession }
      );

      if (updateResult.modifiedCount !== seatIds.length) {
        const error = new Error("The seats could not all be confirmed. Please refresh the seat map.");
        error.status = 409;
        throw error;
      }

      bookedSeats = heldSeats;
      const event = await Event.findById(heldSeats[0].eventId)
        .populate("movieId", "title")
        .populate("theatreId", "name")
        .session(mongoSession);
      const bookingReference = `SS-${randomBytes(4).toString("hex").toUpperCase()}`;
      const paymentReference = `MOCK-${randomBytes(5).toString("hex").toUpperCase()}`;
      const [booking] = await Booking.create([{
        eventId: heldSeats[0].eventId,
        seatId: heldSeats[0]._id,
        seatIds: heldSeats.map((seat) => seat._id),
        seatNumbers: heldSeats.map((seat) => seat.seatNumber),
        userId: user._id,
        customerName: user.fullName,
        email: user.email,
        bookingReference,
        amount: expectedAmount,
        paymentStatus: "simulated_success",
        paymentProvider: "SeatSync Dummy Bank",
        paymentReference,
        maskedAccountNumber: `••••${accountNumber.slice(-4)}`
      }], { session: mongoSession });

      createdBooking = {
        ...booking.toObject(),
        movieTitle: event?.movieId?.title || "Movie",
        theatreName: event?.theatreId?.name || "Theatre",
        showTime: event?.showTime || "",
        startsAt: event?.startsAt || null
      };
    });

    const io = req.app.get("io");
    for (const seat of bookedSeats) {
      io.to(`event:${seat.eventId}`).emit("seat:updated", {
        eventId: String(seat.eventId),
        seatId: String(seat._id),
        seatNumber: seat.seatNumber,
        status: "booked",
        message: `Seat ${seat.seatNumber} has just been booked.`
      });
    }

    res.status(201).json({
      message: "Dummy payment successful. Tickets confirmed.",
      booking: {
        bookingReference: createdBooking.bookingReference,
        customerName: createdBooking.customerName,
        email: createdBooking.email,
        movieTitle: createdBooking.movieTitle,
        theatreName: createdBooking.theatreName,
        showTime: createdBooking.showTime,
        startsAt: createdBooking.startsAt,
        seatNumbers: createdBooking.seatNumbers,
        amount: createdBooking.amount,
        paymentStatus: createdBooking.paymentStatus,
        paymentReference: createdBooking.paymentReference,
        paymentProvider: createdBooking.paymentProvider,
        maskedAccountNumber: createdBooking.maskedAccountNumber,
        eventId: String(createdBooking.eventId),
        bookedAt: createdBooking.bookedAt
      }
    });
  } catch (error) {
    next(error);
  } finally {
    await mongoSession.endSession();
  }
});

export default router;
