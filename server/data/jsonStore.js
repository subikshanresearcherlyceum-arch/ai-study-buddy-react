import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataFile(fileName) {
  return path.join(__dirname, fileName);
}

export async function readJsonFile(fileName, defaultValue) {
  const filePath = resolveDataFile(fileName);
  try {
    await fs.access(filePath);
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return parsed ?? defaultValue;
  } catch {
    await fs.mkdir(__dirname, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(defaultValue, null, 2), "utf8");
    return defaultValue;
  }
}

export async function writeJsonFile(fileName, data) {
  const filePath = resolveDataFile(fileName);
  await fs.mkdir(__dirname, { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}