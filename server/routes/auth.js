import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserByResetToken,
  updateUser,
  deleteUserAccount,
  logSecurityEvent,
} from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();

function signToken(user) {
  const role = ADMIN_EMAIL && user.email.toLowerCase() === ADMIN_EMAIL ? "admin" : user.role || "student";
  return jwt.sign({ userId: user.id, email: user.email, role }, JWT_SECRET, { expiresIn: "7d" });
}

function sanitizeUser(user) {
  const role = ADMIN_EMAIL && user.email.toLowerCase() === ADMIN_EMAIL ? "admin" : user.role || "student";
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    createdAt: user.createdAt,
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function validatePasswordStrength(password) {
  const pwd = String(password || "");
  if (pwd.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
    return "Password must include both letters and numbers.";
  }
  return null;
}

router.post("/register", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (name.length < 2) {
      return res.status(400).json({ error: "Name must be at least 2 characters." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }
    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const role = ADMIN_EMAIL && email === ADMIN_EMAIL ? "admin" : "student";
    const user = await createUser({ name, email, passwordHash, role });
    const token = signToken(user);

    await logSecurityEvent({
      userId: user.id,
      email: user.email,
      event: "register",
      ip: req.ip,
      details: "Account registered",
    });

    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ error: "Failed to register user." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: "Please enter a valid email and password." });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      await logSecurityEvent({
        email,
        event: "login_failed",
        ip: req.ip,
        details: "Unknown email",
      });
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      await updateUser(user.id, {
        failedLoginAttempts: (Number(user.failedLoginAttempts) || 0) + 1,
      });
      await logSecurityEvent({
        userId: user.id,
        email: user.email,
        event: "login_failed",
        ip: req.ip,
        details: "Invalid password",
      });
      return res.status(401).json({ error: "Invalid email or password." });
    }

    await updateUser(user.id, {
      failedLoginAttempts: 0,
      lastLoginAt: Date.now(),
    });
    await logSecurityEvent({
      userId: user.id,
      email: user.email,
      event: "login_success",
      ip: req.ip,
      details: "Successful sign-in",
    });

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Failed to sign in." });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.json({
        message: "If an account exists for that email, a reset token has been generated.",
      });
    }

    const resetToken = crypto.randomBytes(20).toString("hex");
    const resetTokenExpires = Date.now() + 60 * 60 * 1000;
    await updateUser(user.id, { resetToken, resetTokenExpires });
    await logSecurityEvent({
      userId: user.id,
      email: user.email,
      event: "password_reset_requested",
      ip: req.ip,
      details: "Password reset token issued",
    });

    return res.json({
      message: "Reset token generated (valid for 1 hour).",
      resetToken,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return res.status(500).json({ error: "Could not process forgot password request." });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const token = String(req.body?.token || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!token) {
      return res.status(400).json({ error: "Reset token is required." });
    }
    const pwdError = validatePasswordStrength(newPassword);
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const user = await findUserByResetToken(token);
    if (!user || !user.resetTokenExpires || Date.now() > user.resetTokenExpires) {
      return res.status(400).json({ error: "Invalid or expired reset token." });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await updateUser(user.id, {
      passwordHash,
      resetToken: null,
      resetTokenExpires: null,
      failedLoginAttempts: 0,
    });
    await logSecurityEvent({
      userId: user.id,
      email: user.email,
      event: "password_reset_completed",
      ip: req.ip,
      details: "Password updated via reset token",
    });

    return res.json({ message: "Password updated successfully. You can now sign in." });
  } catch (err) {
    console.error("Reset password error:", err);
    return res.status(500).json({ error: "Could not reset password." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error("Auth me error:", err);
    return res.status(500).json({ error: "Failed to fetch current user." });
  }
});

router.delete("/account", requireAuth, async (req, res) => {
  try {
    const user = await findUserById(req.userId);
    await logSecurityEvent({
      userId: req.userId,
      email: user?.email || "",
      event: "account_deleted",
      ip: req.ip,
      details: "User deleted account and associated data",
    });
    await deleteUserAccount(req.userId);
    return res.json({ ok: true, message: "Account and associated data deleted." });
  } catch (err) {
    console.error("Account delete error:", err);
    return res.status(500).json({ error: "Failed to delete account." });
  }
});

export default router;