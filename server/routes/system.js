import { Router } from "express";
import { isMongoConnected } from "../config/db.js";
import { isGeminiConfigured } from "../services/aiService.js";

const router = Router();

router.get("/health", (_req, res) => {
  const mem = process.memoryUsage();
  const mongoOk = Boolean(isMongoConnected());
  const aiOk = Boolean(isGeminiConfigured());

  res.json({
    status: mongoOk ? "ok" : "degraded",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    services: {
      database: mongoOk ? "connected" : "disconnected",
      ai: aiOk ? "configured" : "fallback_or_unconfigured"
    },
    mongoConnected: mongoOk,
    geminiConfigured: aiOk,
    memory: {
      rssMB: Number((mem.rss / (1024 * 1024)).toFixed(2)),
      heapUsedMB: Number((mem.heapUsed / (1024 * 1024)).toFixed(2))
    }
  });
});

export default router;