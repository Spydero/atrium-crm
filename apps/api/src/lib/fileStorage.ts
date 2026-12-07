import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "./prisma.js";

export const databaseFiles = process.env.FILE_STORAGE === "database" || process.env.VERCEL === "1";
export const hostedFileLimit = 4 * 1024 * 1024;

function identity(folder: string, name: string) {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name)) throw new Error("Invalid file name");
  return { key: `${folder}/${name}`, file: path.join(process.cwd(), folder, name) };
}

export async function writeFile(folder: string, name: string, content: Buffer) {
  const { key, file } = identity(folder, name);
  if (databaseFiles) {
    await prisma.storedFile.create({ data: { key, content: new Uint8Array(content) } });
  } else {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content, { flag: "wx" });
  }
}

export async function readFile(folder: string, name: string, maxBytes: number) {
  const { key, file } = identity(folder, name);
  if (databaseFiles) {
    const row = await prisma.storedFile.findUnique({ where: { key } });
    return row && row.content.byteLength <= maxBytes ? Buffer.from(row.content) : null;
  }
  const handle = await fs.open(file, "r").catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!handle) return null;
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > maxBytes) return null;
    const buffer = Buffer.alloc(Math.min(maxBytes + 1, stat.size + 1));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return bytesRead > maxBytes ? null : buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

export async function removeFile(folder: string, name: string) {
  const { key, file } = identity(folder, name);
  if (databaseFiles) await prisma.storedFile.deleteMany({ where: { key } });
  else await fs.rm(file, { force: true });
}
