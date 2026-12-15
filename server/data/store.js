import crypto from "crypto";
import { isMongoConnected } from "../config/db.js";
import { UserModel } from "../models/User.js";
import { NoteModel } from "../models/Note.js";
import { ConversationModel } from "../models/Conversation.js";
import { ProfileModel } from "../models/Profile.js";
import { AiActivityModel } from "../models/AiActivity.js";
import { SecurityLogModel } from "../models/SecurityLog.js";

const mem = {
  users: [],
  notes: [],
  conversations: [],
  profiles: [],
  activities: [],
  securityLogs: [],
};

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function logSecurityEvent({ userId = null, email = "", event, ip = "", details = "" }) {
  const entry = {
    id: makeId("sec"),
    userId,
    email: String(email || "").toLowerCase(),
    event,
    ip: String(ip || ""),
    details: String(details || ""),
    createdAt: Date.now(),
  };
  if (isMongoConnected()) {
    await SecurityLogModel.create(entry);
  } else {
    mem.securityLogs.unshift(entry);
    if (mem.securityLogs.length > 200) mem.securityLogs.length = 200;
  }
  return entry;
}

export async function findUserByEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return null;
  if (isMongoConnected()) {
    return UserModel.findOne({ email: clean }).lean();
  }
  return mem.users.find((u) => u.email === clean) || null;
}

export async function findUserById(id) {
  if (!id) return null;
  if (isMongoConnected()) {
    return UserModel.findOne({ id }).lean();
  }
  return mem.users.find((u) => u.id === id) || null;
}

export async function findUserByResetToken(token) {
  if (!token) return null;
  if (isMongoConnected()) {
    return UserModel.findOne({ resetToken: token }).lean();
  }
  return mem.users.find((u) => u.resetToken === token) || null;
}

export async function createUser({ name, email, passwordHash, role = "student" }) {
  const now = Date.now();
  const user = {
    id: makeId("user"),
    name: String(name || "").trim(),
    email: String(email || "").trim().toLowerCase(),
    passwordHash,
    role,
    resetToken: null,
    resetTokenExpires: null,
    failedLoginAttempts: 0,
    lastLoginAt: now,
    createdAt: now,
  };
  if (isMongoConnected()) {
    await UserModel.create(user);
  } else {
    mem.users.push(user);
  }
  return user;
}

export async function updateUser(userId, updates) {
  if (isMongoConnected()) {
    return UserModel.findOneAndUpdate({ id: userId }, { $set: updates }, { new: true }).lean();
  }
  const idx = mem.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  mem.users[idx] = { ...mem.users[idx], ...updates };
  return mem.users[idx];
}

export async function deleteUserAccount(userId) {
  if (isMongoConnected()) {
    await Promise.all([
      UserModel.deleteOne({ id: userId }),
      NoteModel.deleteMany({ userId }),
      ConversationModel.deleteMany({ userId }),
      ProfileModel.deleteOne({ userId }),
      AiActivityModel.deleteMany({ userId }),
    ]);
    return true;
  }
  mem.users = mem.users.filter((u) => u.id !== userId);
  mem.notes = mem.notes.filter((n) => n.userId !== userId);
  mem.conversations = mem.conversations.filter((c) => c.userId !== userId);
  mem.profiles = mem.profiles.filter((p) => p.userId !== userId);
  mem.activities = mem.activities.filter((a) => a.userId !== userId);
  return true;
}

export async function getUserProfile(userId) {
  if (isMongoConnected()) {
    const doc = await ProfileModel.findOne({ userId }).lean();
    if (doc) return doc;
    const user = await findUserById(userId);
    const created = await ProfileModel.create({
      userId,
      displayName: user?.name || "Student",
      preferredTone: "Simple",
      defaultCategory: "AI & Data Science",
      updatedAt: Date.now(),
    });
    return created.toObject();
  }
  let p = mem.profiles.find((item) => item.userId === userId);
  if (!p) {
    const user = await findUserById(userId);
    p = {
      userId,
      displayName: user?.name || "Student",
      preferredTone: "Simple",
      defaultCategory: "AI & Data Science",
      updatedAt: Date.now(),
    };
    mem.profiles.push(p);
  }
  return p;
}

export async function updateUserProfile(userId, updates) {
  const next = {
    displayName: String(updates?.displayName || "Student").trim() || "Student",
    preferredTone: ["Simple", "Detailed", "Exam-focused"].includes(updates?.preferredTone)
      ? updates.preferredTone
      : "Simple",
    defaultCategory: String(updates?.defaultCategory || "AI & Data Science").trim(),
    updatedAt: Date.now(),
  };
  if (isMongoConnected()) {
    return ProfileModel.findOneAndUpdate(
      { userId },
      { $set: next, $setOnInsert: { userId } },
      { new: true, upsert: true }
    ).lean();
  }
  const idx = mem.profiles.findIndex((p) => p.userId === userId);
  if (idx === -1) {
    const item = { userId, ...next };
    mem.profiles.push(item);
    return item;
  }
  mem.profiles[idx] = { ...mem.profiles[idx], ...next };
  return mem.profiles[idx];
}

export async function listNotes(userId, { trash = false, page = 1, limit = 50, dueOnly = false } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const now = Date.now();

  if (isMongoConnected()) {
    const query = {
      userId,
      deletedAt: trash ? { $ne: null } : null,
      ...(dueOnly ? { nextReviewAt: { $ne: null, $lte: now }, archived: false } : {}),
    };
    const [total, notes] = await Promise.all([
      NoteModel.countDocuments(query),
      NoteModel.find(query)
        .sort({ pinned: -1, createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
    ]);
    return {
      notes,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  const filtered = mem.notes
    .filter((n) => {
      if (n.userId !== userId) return false;
      if (trash ? !n.deletedAt : Boolean(n.deletedAt)) return false;
      if (dueOnly && (!n.nextReviewAt || n.nextReviewAt > now || n.archived)) return false;
      return true;
    })
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt);

  const total = filtered.length;
  const notes = filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit);
  return {
    notes,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

function buildNoteFilter(userId, noteId) {
  const idStr = String(noteId || "").trim();
  const orClauses = [{ id: idStr }];
  if (/^[a-fA-F0-9]{24}$/.test(idStr)) {
    orClauses.push({ _id: idStr });
  }
  return { userId, $or: orClauses };
}

export async function getNoteById(userId, noteId) {
  if (isMongoConnected()) {
    return NoteModel.findOne(buildNoteFilter(userId, noteId)).lean();
  }
  return mem.notes.find((n) => n.id === noteId && n.userId === userId) || null;
}

export async function getNoteByShareId(shareId) {
  if (!shareId) return null;
  if (isMongoConnected()) {
    return NoteModel.findOne({ shareId, deletedAt: null }).lean();
  }
  return mem.notes.find((n) => n.shareId === shareId && !n.deletedAt) || null;
}

export async function createNote(userId, payload) {
  const now = Date.now();
  const note = {
    id: makeId("note"),
    userId,
    title: String(payload.title || "").trim(),
    content: String(payload.content || "").trim(),
    category: String(payload.category || "General").trim() || "General",
    important: Boolean(payload.important),
    pinned: Boolean(payload.pinned),
    archived: Boolean(payload.archived),
    revised: Boolean(payload.revised),
    linkedChatMessageId: payload.linkedChatMessageId || null,
    shareId: null,
    deletedAt: null,
    nextReviewAt: payload.nextReviewAt || null,
    reviewIntervalDays: Number(payload.reviewIntervalDays) || 1,
    versionHistory: [],
    createdAt: now,
    updatedAt: now,
  };
  if (isMongoConnected()) {
    await NoteModel.create(note);
  } else {
    mem.notes.unshift(note);
  }
  return note;
}

export async function updateNote(userId, noteId, updates) {
  const existing = await getNoteById(userId, noteId);
  if (!existing) return null;

  const contentChanged =
    (typeof updates.title === "string" && updates.title.trim() !== existing.title) ||
    (typeof updates.content === "string" && updates.content.trim() !== existing.content);

  let nextHistory = Array.isArray(existing.versionHistory) ? [...existing.versionHistory] : [];
  if (contentChanged) {
    nextHistory.unshift({
      title: existing.title,
      category: existing.category,
      content: existing.content,
      savedAt: existing.updatedAt || existing.createdAt || Date.now(),
    });
    nextHistory = nextHistory.slice(0, 3);
  }

  const nextFields = {
    ...(typeof updates.title === "string" ? { title: updates.title.trim() } : {}),
    ...(typeof updates.content === "string" ? { content: updates.content.trim() } : {}),
    ...(typeof updates.category === "string" ? { category: updates.category.trim() || "General" } : {}),
    ...(typeof updates.important === "boolean" ? { important: updates.important } : {}),
    ...(typeof updates.pinned === "boolean" ? { pinned: updates.pinned } : {}),
    ...(typeof updates.archived === "boolean" ? { archived: updates.archived } : {}),
    ...(typeof updates.revised === "boolean" ? { revised: updates.revised } : {}),
    ...(updates.shareId !== undefined ? { shareId: updates.shareId } : {}),
    ...(updates.deletedAt !== undefined ? { deletedAt: updates.deletedAt } : {}),
    ...(updates.nextReviewAt !== undefined ? { nextReviewAt: updates.nextReviewAt } : {}),
    ...(updates.reviewIntervalDays !== undefined
      ? { reviewIntervalDays: Number(updates.reviewIntervalDays) || 1 }
      : {}),
    versionHistory: nextHistory,
    updatedAt: Date.now(),
  };

  if (isMongoConnected()) {
    return NoteModel.findOneAndUpdate(buildNoteFilter(userId, noteId),
      { $set: nextFields },
      { new: true }
    ).lean();
  }

  const idx = mem.notes.findIndex((n) => n.id === noteId && n.userId === userId);
  if (idx === -1) return null;
  mem.notes[idx] = { ...mem.notes[idx], ...nextFields };
  return mem.notes[idx];
}

export async function deleteNote(userId, noteId) {
  if (isMongoConnected()) {
    const res = await NoteModel.deleteOne(buildNoteFilter(userId, noteId));
    return res.deletedCount > 0;
  }
  const before = mem.notes.length;
  mem.notes = mem.notes.filter((n) => !(n.id === noteId && n.userId === userId));
  return mem.notes.length < before;
}

export async function listConversations(userId, { trash = false, page = 1, limit = 20 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));

  if (isMongoConnected()) {
    const query = { userId, deletedAt: trash ? { $ne: null } : null };
    const [total, conversations] = await Promise.all([
      ConversationModel.countDocuments(query),
      ConversationModel.find(query)
        .sort({ updatedAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
    ]);
    return {
      conversations,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  const filtered = mem.conversations
    .filter((c) => c.userId === userId && (trash ? Boolean(c.deletedAt) : !c.deletedAt))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const total = filtered.length;
  const conversations = filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit);
  return {
    conversations,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function createConversation(userId, { title, subject } = {}) {
  const now = Date.now();
  const cleanSubject = String(subject || "AI & Data Science").trim() || "AI & Data Science";
  const conv = {
    id: makeId("conv"),
    userId,
    title: String(title || "Study Chat").trim() || "Study Chat",
    subject: cleanSubject,
    messages: [
      {
        id: makeId("msg"),
        sender: "ai",
        text: `Hi! Ask a question about ${cleanSubject}. Attach up to 3 notes or keep "Use my notes for better answers" active for grounded answers.`,
        modelLabel: "Gemini",
        usedNotes: false,
        referencedNotes: [],
        relatedNotes: [],
        timestamp: now,
      },
    ],
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  if (isMongoConnected()) {
    await ConversationModel.create(conv);
  } else {
    mem.conversations.unshift(conv);
  }
  return conv;
}

export async function updateConversation(userId, convId, updates) {
  const nextFields = {
    ...(typeof updates.title === "string" ? { title: updates.title.trim() } : {}),
    ...(Array.isArray(updates.messages) ? { messages: updates.messages } : {}),
    ...(updates.deletedAt !== undefined ? { deletedAt: updates.deletedAt } : {}),
    updatedAt: Date.now(),
  };
  if (isMongoConnected()) {
    return ConversationModel.findOneAndUpdate(
      { id: convId, userId },
      { $set: nextFields },
      { new: true }
    ).lean();
  }
  const idx = mem.conversations.findIndex((c) => c.id === convId && c.userId === userId);
  if (idx === -1) return null;
  mem.conversations[idx] = { ...mem.conversations[idx], ...nextFields };
  return mem.conversations[idx];
}

export async function logAiActivity(userId, entry) {
  const doc = {
    id: makeId("act"),
    userId,
    type: entry.type || "chat",
    title: String(entry.title || "").slice(0, 140),
    category: String(entry.category || "General"),
    tone: String(entry.tone || "Simple"),
    source: String(entry.source || "Gemini API"),
    preview: String(entry.preview || "").slice(0, 260),
    quizQuestions: Array.isArray(entry.quizQuestions) ? entry.quizQuestions : [],
    tokensUsed: typeof entry.tokensUsed === "number" ? entry.tokensUsed : null,
    responseTimeMs: typeof entry.responseTimeMs === "number" ? entry.responseTimeMs : null,
    createdAt: Date.now(),
  };
  if (isMongoConnected()) {
    await AiActivityModel.create(doc);
  } else {
    mem.activities.unshift(doc);
  }
  return doc;
}

export async function getUserDashboardStats(userId) {
  const [notesRes, convsRes] = await Promise.all([
    listNotes(userId, { trash: false, page: 1, limit: 100 }),
    listConversations(userId, { trash: false, page: 1, limit: 100 }),
  ]);
  const notes = notesRes.notes;
  const conversations = convsRes.conversations;

  const activities = isMongoConnected()
    ? await AiActivityModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean()
    : mem.activities.filter((a) => a.userId === userId);

  const questionsAsked = conversations.reduce(
    (acc, c) => acc + (c.messages || []).filter((m) => m.sender === "user").length,
    0
  );
  const quizzesGeneratedCount = activities.filter((a) => a.type === "quiz" || a.type === "study-session").length;
  const notesImprovedCount = activities.filter((a) => a.type === "improve-note").length;

  const timed = activities.filter((a) => typeof a.responseTimeMs === "number");
  const avgResponseTimeMs =
    timed.length > 0
      ? Math.round(timed.reduce((s, a) => s + a.responseTimeMs, 0) / timed.length)
      : null;
  const totalTokensUsed = activities.reduce((s, a) => s + (Number(a.tokensUsed) || 0), 0);

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const last7Days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const start = d.getTime();
    const end = start + 24 * 60 * 60 * 1000;
    const noteCount = notes.filter((n) => n.createdAt >= start && n.createdAt < end).length;
    const actCount = activities.filter((a) => a.createdAt >= start && a.createdAt < end).length;
    last7Days.push({
      label: dayNames[d.getDay()],
      total: noteCount + actCount,
    });
  }

  const catCounts = {};
  notes.forEach((n) => {
    const cat = n.category || "General";
    catCounts[cat] = (catCounts[cat] || 0) + 1;
  });
  const mostUsedCategories = Object.entries(catCounts)
    .map(([category, count]) => ({
      category,
      count,
      percent: notes.length > 0 ? Math.round((count / notes.length) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalNotes: notesRes.pagination.total,
    totalConversations: convsRes.pagination.total,
    questionsAsked,
    quizzesGeneratedCount,
    notesImprovedCount,
    avgResponseTimeMs,
    totalTokensUsed,
    last7Days,
    mostUsedCategories,
    recentInteractions: activities.slice(0, 8),
  };
}

export async function resetUserData(userId) {
  if (isMongoConnected()) {
    await Promise.all([
      NoteModel.deleteMany({ userId }),
      ConversationModel.deleteMany({ userId }),
      AiActivityModel.deleteMany({ userId }),
    ]);
    return true;
  }
  mem.notes = mem.notes.filter((n) => n.userId !== userId);
  mem.conversations = mem.conversations.filter((c) => c.userId !== userId);
  mem.activities = mem.activities.filter((a) => a.userId !== userId);
  return true;
}

export async function getSystemAdminStats() {
  if (isMongoConnected()) {
    const [totalUsers, totalNotes, totalConversations, recentUsers, allActivities, recentLogs] =
      await Promise.all([
        UserModel.countDocuments({}),
        NoteModel.countDocuments({ deletedAt: null }),
        ConversationModel.countDocuments({ deletedAt: null }),
        UserModel.find({}, { passwordHash: 0, resetToken: 0 })
          .sort({ createdAt: -1 })
          .limit(10)
          .lean(),
        AiActivityModel.find({}, { tokensUsed: 1, type: 1 }).lean(),
        SecurityLogModel.find({}).sort({ createdAt: -1 }).limit(15).lean(),
      ]);

    const totalTokens = allActivities.reduce((sum, a) => sum + (Number(a.tokensUsed) || 0), 0);
    return {
      totalUsers,
      totalNotes,
      totalConversations,
      totalAiRequests: allActivities.length,
      estimatedTokensUsed: totalTokens,
      recentRegistrations: recentUsers,
      recentSecurityEvents: recentLogs,
    };
  }

  const totalTokens = mem.activities.reduce((sum, a) => sum + (Number(a.tokensUsed) || 0), 0);
  return {
    totalUsers: mem.users.length,
    totalNotes: mem.notes.filter((n) => !n.deletedAt).length,
    totalConversations: mem.conversations.filter((c) => !c.deletedAt).length,
    totalAiRequests: mem.activities.length,
    estimatedTokensUsed: totalTokens,
    recentRegistrations: [...mem.users]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 10)
      .map(({ passwordHash: _p, resetToken: _r, ...safe }) => safe),
    recentSecurityEvents: mem.securityLogs.slice(0, 15),
  };
}
export async function getUserNotes(userId, { includeTrash = false } = {}) {
  const res = await listNotes(userId, { trash: includeTrash, page: 1, limit: 200 });
  return Array.isArray(res?.notes) ? res.notes : [];
}

export async function getNoteByIdForUser(userId, noteId) {
  return getNoteById(userId, noteId);
}

export async function getSharedNoteByShareId(shareId) {
  return getNoteByShareId(shareId);
}

export async function createNoteRecord(noteObj) {
  return createNote(noteObj?.userId, noteObj || {});
}

export async function updateNoteRecord(userId, noteId, updates) {
  return updateNote(userId, noteId, updates);
}

export async function permanentDeleteNoteRecord(userId, noteId) {
  return deleteNote(userId, noteId);
}
