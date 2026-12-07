import { PrismaClient } from "@prisma/client";
import { log } from "./logging.js";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const client = new PrismaClient({
    log: [{ emit: "event", level: "error" }, { emit: "event", level: "warn" }],
  });
  // Prisma diagnostics can contain full query arguments. Keep only severity.
  client.$on("error", () => log("database.diagnostic", {}, "error"));
  client.$on("warn", () => log("database.diagnostic", {}, "warn"));
  return client;
}

export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
