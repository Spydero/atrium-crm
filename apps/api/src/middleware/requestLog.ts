import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { log, trace, type Trace } from "../lib/logging.js";

// Pass only a literal router mount. Express can clear baseUrl before finish.
export function mountLog(mount: string): RequestHandler {
  return (_req, _res, next) => {
    const context = trace.getStore();
    if (context) context.mount = mount;
    next();
  };
}

const authActions = new Set(["sign-in/email", "sign-out", "get-session", "change-password", "revoke-session"]);

export const requestLog: RequestHandler = (req, res, next) => {
  const context: Trace = { requestId: randomUUID() };
  const start = performance.now();
  res.setHeader("X-Request-Id", context.requestId);
  let recorded = false;
  const complete = () => {
    if (recorded) return;
    recorded = true;
    const aborted = !res.writableFinished;
    const template = req.route?.path;
    let route = typeof template === "string" ? (context.mount ?? "") + template : context.mount ?? "unmatched";
    if (Array.isArray(template)) route = template.map(path => (context.mount ?? "") + path).join("|");
    if (template === "/api/auth/{*path}") {
      const action = req.path.slice("/api/auth/".length);
      route = authActions.has(action) ? "/api/auth/" + action : "/api/auth/*";
    }
    const status = aborted ? null : res.statusCode;
    const level = status && status >= 500 ? "error" : aborted || (status && status >= 400) ? "warn" : "info";
    trace.run(context, () => log("http.request", {
      method: req.method, route, status, aborted, durationMs: Math.round(performance.now() - start),
    }, level));
  };
  res.once("finish", complete);
  res.once("close", complete);
  trace.run(context, next);
};
