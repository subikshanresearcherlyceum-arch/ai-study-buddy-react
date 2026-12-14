import { Router } from "express";
import bcrypt from "bcryptjs";
import { UserModel } from "../models/User.js";
import { ProfileModel } from "../models/Profile.js";
import { signAuthToken, requireAuth } from "../middleware/authMiddleware.js";
import { getDatabaseStatus } from "../config/db.js";

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/register", async (req, res, next) => {
  try {
    if (!getDatabaseStatus().connected) {
      return res.status(503).json({ error: "Database unavailable. Please try again shortly." });
    }

    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (name.length < 2) {
      return res.status(400).json({ error: "Name must be at least 2 characters." });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const existing = await UserModel.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const now = Date.now();
    const userId = `usr-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await UserModel.create({
      id: userId,
      name,
      email,
      passwordHash,
      createdAt: now,
    });

    await ProfileModel.create({
      userId,
      displayName: name,
      preferredTone: "Simple",
      defaultCategory: "AI & Data Science",
      updatedAt: now,
    });

    const safeUser = { id: user.id, name: user.name, email: user.email };
    const token = signAuthToken(safeUser);
    res.status(201).json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    if (!getDatabaseStatus().connected) {
      return res.status(503).json({ error: "Database unavailable. Please try again shortly." });
    }

    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await UserModel.findOne({ email }).lean();
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const safeUser = { id: user.id, name: user.name, email: user.email };
    const token = signAuthToken(safeUser);
    res.json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

export default router;