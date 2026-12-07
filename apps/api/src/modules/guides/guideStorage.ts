import crypto from "node:crypto";
import { readFile, removeFile, writeFile } from "../../lib/fileStorage.js";
import { MAX_PDF_BYTES } from "./guideTools.js";

const folder = "storage/guides";

export async function saveGuideFile(buf: Buffer): Promise<string> {
  const key = `${crypto.randomBytes(16).toString("hex")}.pdf`;
  await writeFile(folder, key, buf);
  return key;
}

export async function readGuideFile(key: string | null | undefined) {
  return key && /^[a-z0-9][a-z0-9._-]*\.pdf$/i.test(key)
    ? readFile(folder, key, MAX_PDF_BYTES)
    : null;
}

export async function deleteGuideFile(key: string | null | undefined) {
  if (key && /^[a-z0-9][a-z0-9._-]*\.pdf$/i.test(key)) await removeFile(folder, key);
}

export function downloadName(title: string): string {
  const safe = title.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${safe || "guide"}.pdf`;
}
