import "dotenv/config";
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { connectToMongo } from "./config/db.js";
import systemRoutes from "./routes/system.js";
import authRoutes from "./routes/auth.js";
import notesAiRoutes from "./routes/notes.js";
import notesCrudRoutes from "./routes/notesRoutes.js";
import chatRoutes from "./routes/chat.js";
import profileRoutes from "./routes/profile.js";
import adminRoutes from "./routes/admin.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("CORS policy blocked this origin."));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI requests. Please wait a moment and try again." },
});
app.use((req, res, next) => {
  if (req.method === "OPTIONS") {
    res.header("Access-Control-Allow-Origin", req.headers.origin || "*");
    res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.header("Access-Control-Allow-Credentials", "true");
    return res.sendStatus(204);
  }
  next();
});
app.use("/api", systemRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/notes", notesCrudRoutes);
app.use("/api/notes", notesAiRoutes);
app.use("/api/chat", aiLimiter);
app.use("/api/ai", aiLimiter);
app.use("/api", chatRoutes);
app.use("/api", profileRoutes);
app.use("/api/admin", adminRoutes);

app.use((err, _req, res, _next) => {
  console.error("Unhandled server error:", err);
  res.status(500).json({ error: err?.message || "Internal server error." });
});

await connectToMongo();

app.listen(PORT, () => {
  console.log(`AI Study Buddy backend running at http://localhost:${PORT}`);
});