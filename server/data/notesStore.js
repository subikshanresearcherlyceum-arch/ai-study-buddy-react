import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NOTES_FILE_PATH = path.join(__dirname, "notes.json");

async function ensureNotesFile() {
  try {
    await fs.access(NOTES_FILE_PATH);
  } catch {
    await fs.mkdir(__dirname, { recursive: true });
    await fs.writeFile(NOTES_FILE_PATH, "[]", "utf8");
  }
}

export async function readAllNotes() {
  await ensureNotesFile();
  try {
    const raw = await fs.readFile(NOTES_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeAllNotes(notes) {
  await ensureNotesFile();
  await fs.writeFile(NOTES_FILE_PATH, JSON.stringify(notes, null, 2), "utf8");
}