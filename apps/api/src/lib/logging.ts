import { AsyncLocalStorage } from "node:async_hooks";

export type Trace = { requestId: string; actorId?: string; organizationId?: string; mount?: string };
export const trace = new AsyncLocalStorage<Trace>();

export function log(event: string, fields: Record<string, unknown> = {}, level = "info") {
  const entry = JSON.stringify({ time: new Date().toISOString(), level, event, ...trace.getStore(), ...fields });
  if (level === "error") console.error(entry);
  else console.info(entry);
}

// Exceptions can contain SQL, client records, tokens and submitted credentials.
export function failure(event: string, error?: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
  log(event, { code: typeof code === "string" && /^(P\d{4}|EADDRINUSE|ECONNRESET|ETIMEDOUT)$/.test(code)
    ? code : "UNEXPECTED" }, "error");
}
