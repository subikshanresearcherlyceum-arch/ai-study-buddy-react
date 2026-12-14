import mongoose from "mongoose";

const aiActivitySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: [
        "chat",
        "improve-note",
        "quiz",
        "eli5",
        "compare",
        "study-session",
        "flashcards",
        "summarize-category",
      ],
      required: true,
    },
    title: { type: String, default: "" },
    category: { type: String, default: "General", index: true },
    tone: { type: String, default: "Simple" },
    source: { type: String, default: "Gemini API" },
    preview: { type: String, default: "" },
    quizQuestions: { type: Array, default: [] },
    tokensUsed: { type: Number, default: null },
    responseTimeMs: { type: Number, default: null },
    createdAt: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

aiActivitySchema.index({ userId: 1, createdAt: -1 });

export const AiActivityModel =
  mongoose.models.AiActivity || mongoose.model("AiActivity", aiActivitySchema);