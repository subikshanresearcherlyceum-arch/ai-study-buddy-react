import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["student", "admin"], default: "student" },
    resetToken: { type: String, default: null },
    resetTokenExpires: { type: Number, default: null },
    failedLoginAttempts: { type: Number, default: 0 },
    lastLoginAt: { type: Number, default: null },
    createdAt: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);