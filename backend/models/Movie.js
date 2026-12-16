import mongoose from "mongoose";

const movieSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    synopsis: { type: String, required: true, trim: true },
    genre: { type: String, required: true, trim: true },
    language: { type: String, default: "Kannada", trim: true },
    certificate: { type: String, default: "U/A" },
    durationMinutes: { type: Number, required: true, min: 1 },
    posterTheme: { type: String, enum: ["orion", "echo", "chase"], required: true }
  },
  { timestamps: true }
);

export default mongoose.model("Movie", movieSchema);
