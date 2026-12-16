import mongoose from "mongoose";

const theatreSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    screenCount: { type: Number, default: 1, min: 1 }
  },
  { timestamps: true }
);

export default mongoose.model("Theatre", theatreSchema);
