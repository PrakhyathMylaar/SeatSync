import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    // Keep seatId as the first seat for compatibility with earlier SeatSync database indexes.
    seatId: { type: mongoose.Schema.Types.ObjectId, ref: "Seat", required: true, unique: true },
    // A single booking may contain multiple seats for one show.
    seatIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Seat", required: true }],
    seatNumbers: [{ type: String, required: true }],
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    bookingReference: { type: String, required: true, unique: true },
    amount: { type: Number, required: true, min: 0 },
    paymentStatus: { type: String, enum: ["simulated_success"], default: "simulated_success" },
    paymentProvider: { type: String, default: "SeatSync Dummy Bank" },
    paymentReference: { type: String, required: true, unique: true },
    maskedAccountNumber: { type: String, required: true },
    bookedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export default mongoose.model("Booking", bookingSchema);
