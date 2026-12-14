import crypto from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { PDFParse } from "pdf-parse";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  getUserNotes,
  getNoteByIdForUser,
  getSharedNoteByShareId,
  createNoteRecord,
  updateNoteRecord,
  permanentDeleteNoteRecord,
} from "../data/store.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
});

function handleMulterUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File size exceeds the 5 MB limit." });
    }
    return res.status(400).json({ error: err.message || "Invalid file upload." });
  });
}

// Public read-only shared note route (must come before requireAuth)
router.get("/shared/:shareId", async (req, res, next) => {
  try {
    const sharedNote = await getSharedNoteByShareId(req.params.shareId);
    if (!sharedNote) {
      return res.status(404).json({ error: "Shared note not found or no longer available." });
    }
    res.json({ note: sharedNote });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const includeTrash = req.query.trash === "true";
    const notes = await getUserNotes(req.user.id, { includeTrash });
    res.json({ notes });
  } catch (err) {
    next(err);
  }
});

router.post("/upload", handleMulterUpload, async (req, res, next) => {
  let parser = null;
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Please select a .txt or .pdf file." });
    }

    const fileName = req.file.originalname || "Uploaded Note";
    const lowerName = fileName.toLowerCase();
    let extractedText = "";

    if (lowerName.endsWith(".txt") || req.file.mimetype === "text/plain") {
      extractedText = req.file.buffer.toString("utf8").trim();
    } else if (lowerName.endsWith(".pdf") || req.file.mimetype === "application/pdf") {
      parser = new PDFParse({ data: req.file.buffer });
      const parsed = await parser.getText();
      extractedText = String(parsed?.text || "").trim();
    } else {
      return res.status(400).json({ error: "Unsupported file type. Please upload a .txt or .pdf file." });
    }

    if (!extractedText) {
      return res.status(400).json({ error: "Could not extract readable text from the file." });
    }

    const suggestedTitle =
      fileName.replace(/\.(txt|pdf)$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 80) ||
      "Uploaded Study Note";

    res.json({
      title: suggestedTitle,
      content: extractedText.slice(0, 20000),
      charCount: extractedText.length,
    });
  } catch (err) {
    next(err);
  } finally {
    if (parser) {
      try {
        await parser.destroy();
      } catch {
        // Ignore cleanup error
      }
    }
  }
});

router.post("/", async (req, res, next) => {
  try {
    const {
      title,
      content,
      category = "General",
      pinned = false,
      important = false,
      revised = false,
      archived = false,
      linkedChatMessageId = null,
    } = req.body || {};

    const cleanTitle = String(title || "").trim();
    const cleanContent = String(content || "").trim();
    if (!cleanTitle || !cleanContent) {
      return res.status(400).json({ error: "Title and content cannot be empty." });
    }

    const now = Date.now();
    const newNote = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      userId: req.user.id,
      title: cleanTitle,
      content: cleanContent,
      category: String(category || "General").trim() || "General",
      pinned: Boolean(pinned),
      important: Boolean(important),
      revised: Boolean(revised),
      archived: Boolean(archived),
      deletedAt: null,
      shareId: null,
      linkedChatMessageId: linkedChatMessageId || null,
      createdAt: now,
      updatedAt: now,
    };

    await createNoteRecord(newNote);
    const notes = await getUserNotes(req.user.id);
    res.status(201).json({ note: newNote, notes });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/share", async (req, res, next) => {
  try {
    const existing = await getNoteByIdForUser(req.user.id, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Note not found." });
    }

    const shareId = existing.shareId || crypto.randomBytes(6).toString("hex");
    await updateNoteRecord(req.user.id, req.params.id, {
      shareId,
      updatedAt: Date.now(),
    });

    const origin = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
      .split(",")[0]
      .trim();
    res.json({
      shareId,
      shareUrl: `${origin}/shared/${shareId}`,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/trash", async (req, res, next) => {
  try {
    const updated = await updateNoteRecord(req.user.id, req.params.id, {
      deletedAt: Date.now(),
      pinned: false,
      updatedAt: Date.now(),
    });
    if (!updated) {
      return res.status(404).json({ error: "Note not found." });
    }
    const notes = await getUserNotes(req.user.id);
    res.json({ note: updated, notes });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/restore", async (req, res, next) => {
  try {
    const updated = await updateNoteRecord(req.user.id, req.params.id, {
      deletedAt: null,
      updatedAt: Date.now(),
    });
    if (!updated) {
      return res.status(404).json({ error: "Note not found." });
    }
    const [notes, trashNotes] = await Promise.all([
      getUserNotes(req.user.id),
      getUserNotes(req.user.id, { includeTrash: true }),
    ]);
    res.json({ note: updated, notes, trashNotes });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const existing = await getNoteByIdForUser(req.user.id, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Note not found." });
    }

    const updates = req.body || {};
    const nextTitle =
      updates.title !== undefined ? String(updates.title).trim() : existing.title;
    const nextContent =
      updates.content !== undefined ? String(updates.content).trim() : existing.content;
    if (!nextTitle || !nextContent) {
      return res.status(400).json({ error: "Title and content cannot be empty." });
    }

    const patch = {
      ...updates,
      title: nextTitle,
      content: nextContent,
      category:
        updates.category !== undefined
          ? String(updates.category).trim() || "General"
          : existing.category,
      updatedAt: Date.now(),
    };

    const updatedNote = await updateNoteRecord(req.user.id, req.params.id, patch);
    const notes = await getUserNotes(req.user.id);
    res.json({ note: updatedNote, notes });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await permanentDeleteNoteRecord(req.user.id, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Note not found." });
    }
    const [notes, trashNotes] = await Promise.all([
      getUserNotes(req.user.id),
      getUserNotes(req.user.id, { includeTrash: true }),
    ]);
    res.json({ deletedId: req.params.id, notes, trashNotes });
  } catch (err) {
    next(err);
  }
});

export default router;