import mongoose from "mongoose";

const seatSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    seatNumber: { type: String, required: true },
    row: { type: String, required: true },
    number: { type: Number, required: true },
    category: { type: String, enum: ["Silver", "Gold", "Platinum"], required: true },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["available", "held", "booked"], default: "available", index: true },
    heldByUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    holdExpiresAt: { type: Date, default: null }
  },
  { timestamps: true }
);

seatSchema.index({ eventId: 1, seatNumber: 1 }, { unique: true });
seatSchema.index({ status: 1, holdExpiresAt: 1 });

export default mongoose.model("Seat", seatSchema);
