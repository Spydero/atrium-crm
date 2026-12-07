import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import "dotenv/config";
import { prisma } from "../src/lib/prisma.js";

test("database storage round-trips binary data and enforces read limits", async () => {
  process.env.FILE_STORAGE = "database";
  const files = await import("../src/lib/fileStorage.js");
  assert.equal(files.databaseFiles, true);
  const name = randomUUID();
  const bytes = Buffer.from([0, 255, 128, 42]);
  try {
    await files.writeFile("uploads", name, bytes);
    assert.deepEqual(await files.readFile("uploads", name, bytes.length), bytes);
    assert.equal(await files.readFile("uploads", name, bytes.length - 1), null);
    await assert.rejects(files.readFile("uploads", "../secret", 100), /Invalid file name/);
  } finally {
    await files.removeFile("uploads", name);
    await prisma.$disconnect();
  }
});
