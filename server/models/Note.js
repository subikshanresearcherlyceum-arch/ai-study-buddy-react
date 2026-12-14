import mongoose from "mongoose";

const noteVersionSchema = new mongoose.Schema(
  {
    title: { type: String, default: "" },
    category: { type: String, default: "General" },
    content: { type: String, default: "" },
    savedAt: { type: Number, required: true },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
    category: { type: String, default: "General", trim: true, index: true },
    important: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    revised: { type: Boolean, default: false },
    linkedChatMessageId: { type: String, default: null },
    shareId: { type: String, default: null, index: true },
    deletedAt: { type: Number, default: null },
    nextReviewAt: { type: Number, default: null, index: true },
    reviewIntervalDays: { type: Number, default: 1 },
    versionHistory: { type: [noteVersionSchema], default: [] },
    createdAt: { type: Number, required: true, index: true },
    updatedAt: { type: Number, required: true },
  },
  { versionKey: false }
);

noteSchema.index({ userId: 1, createdAt: -1 });
noteSchema.index({ userId: 1, category: 1, createdAt: -1 });

export const NoteModel = mongoose.models.Note || mongoose.model("Note", noteSchema);