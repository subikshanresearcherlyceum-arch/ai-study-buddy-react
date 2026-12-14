import mongoose from "mongoose";

const securityLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: null, index: true },
    email: { type: String, default: "" },
    event: {
      type: String,
      enum: [
        "register",
        "login_success",
        "login_failed",
        "password_reset_requested",
        "password_reset_completed",
        "account_deleted",
      ],
      required: true,
    },
    ip: { type: String, default: "" },
    details: { type: String, default: "" },
    createdAt: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

export const SecurityLogModel =
  mongoose.models.SecurityLog || mongoose.model("SecurityLog", securityLogSchema);