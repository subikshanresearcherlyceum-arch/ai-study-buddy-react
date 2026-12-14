import { Router } from "express";
import { getUserProfile, updateUserProfile, getUserDashboardStats, resetUserData } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/profile", async (req, res) => {
  try {
    const profile = await getUserProfile(req.userId);
    return res.json({ profile });
  } catch (err) {
    console.error("Get profile error:", err);
    return res.status(500).json({ error: "Failed to load profile." });
  }
});

router.put("/profile", async (req, res) => {
  try {
    const profile = await updateUserProfile(req.userId, req.body || {});
    return res.json({ profile });
  } catch (err) {
    console.error("Update profile error:", err);
    return res.status(500).json({ error: "Failed to update profile." });
  }
});

router.get("/dashboard/stats", async (req, res) => {
  try {
    const stats = await getUserDashboardStats(req.userId);
    return res.json(stats);
  } catch (err) {
    console.error("Dashboard stats error:", err);
    return res.status(500).json({ error: "Failed to load dashboard stats." });
  }
});

router.post("/data/reset", async (req, res) => {
  try {
    await resetUserData(req.userId);
    return res.json({ ok: true, message: "Your notes, chats, and AI history were reset." });
  } catch (err) {
    console.error("Reset data error:", err);
    return res.status(500).json({ error: "Failed to reset user data." });
  }
});

export default router;