import mongoose from "mongoose";

// One Event document represents one movie screening at one theatre and showtime.
const eventSchema = new mongoose.Schema(
  {
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: "Movie", required: true, index: true },
    theatreId: { type: mongoose.Schema.Types.ObjectId, ref: "Theatre", required: true, index: true },
    screenName: { type: String, required: true, default: "Screen 1" },
    showDate: { type: Date, required: true, index: true },
    showTime: { type: String, required: true },
    startsAt: { type: Date, required: true, index: true },
    totalSeats: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

eventSchema.index({ movieId: 1, theatreId: 1, startsAt: 1 }, { unique: true });

export default mongoose.model("Event", eventSchema);
