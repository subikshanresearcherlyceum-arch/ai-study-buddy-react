// server/models/Profile.js
import mongoose from "mongoose";

const profileSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true, trim: true, default: "Student" },
    preferredTone: {
      type: String,
      enum: ["Simple", "Detailed", "Exam-focused"],
      default: "Simple",
    },
    defaultCategory: {
      type: String,
      required: true,
      trim: true,
      default: "AI & Data Science",
    },
    updatedAt: { type: Number, default: Date.now },
  },
  { versionKey: false }
);

export const ProfileModel =
  mongoose.models.Profile || mongoose.model("Profile", profileSchema);