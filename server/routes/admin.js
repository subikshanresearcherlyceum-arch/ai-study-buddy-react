import { Router } from "express";
import { getSystemAdminStats } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();

router.use(requireAuth);

router.get("/stats", async (req, res) => {
  try {
    const email = String(req.userEmail || "").trim().toLowerCase();
    const isAdmin = req.userRole === "admin" || (ADMIN_EMAIL && email === ADMIN_EMAIL);
    if (!isAdmin) {
      return res.status(403).json({ error: "Admin access is restricted to authorized administrators." });
    }
    const stats = await getSystemAdminStats();
    return res.json(stats);
  } catch (err) {
    console.error("Admin stats error:", err);
    return res.status(500).json({ error: "Failed to fetch admin statistics." });
  }
});

export default router;