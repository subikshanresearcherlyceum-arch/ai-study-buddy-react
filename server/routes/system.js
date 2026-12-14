import { Router } from "express";
import { isMongoConnected } from "../config/db.js";
import { isGeminiConfigured } from "../services/aiService.js";

const router = Router();

router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    mongoConnected: isMongoConnected(),
    geminiConfigured: isGeminiConfigured(),
  });
});

export default router;