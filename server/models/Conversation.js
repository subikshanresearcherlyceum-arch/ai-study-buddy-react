import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    sender: { type: String, enum: ["user", "ai"], required: true },
    text: { type: String, default: "" },
    modelLabel: { type: String, default: "Gemini" },
    usedNotes: { type: Boolean, default: false },
    referencedNotes: { type: Array, default: [] },
    relatedNotes: { type: Array, default: [] },
    timestamp: { type: Number, required: true },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, default: "Study Chat" },
    subject: { type: String, default: "AI & Data Science" },
    messages: { type: [messageSchema], default: [] },
    deletedAt: { type: Number, default: null },
    createdAt: { type: Number, required: true, index: true },
    updatedAt: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

conversationSchema.index({ userId: 1, updatedAt: -1 });

export const ConversationModel =
  mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);