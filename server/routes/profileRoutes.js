import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { getUserProfile, saveUserProfile } from "../data/store.js";

const router = Router();
router.use(requireAuth);

const VALID_TONES = new Set(["Simple", "Detailed", "Exam-focused"]);

router.get("/", async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user.id, req.user.name);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

router.put("/", async (req, res, next) => {
  try {
    const displayName = String(req.body?.displayName || "").trim();
    const defaultCategory = String(req.body?.defaultCategory || "").trim();
    const preferredTone = VALID_TONES.has(req.body?.preferredTone)
      ? req.body.preferredTone
      : "Simple";

    if (!displayName) {
      return res.status(400).json({ error: "Display name cannot be empty." });
    }
    if (!defaultCategory) {
      return res.status(400).json({ error: "Default category cannot be empty." });
    }

    const profile = await saveUserProfile(req.user.id, {
      displayName,
      preferredTone,
      defaultCategory,
    });
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

export default router;