import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

export const requestLog: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  const start = performance.now();
  res.setHeader("X-Request-Id", requestId);
  // Route templates keep public tokens, search terms and uploaded names out of logs.
  res.once("finish", () => console.info(JSON.stringify({
    requestId, method: req.method, route: req.route?.path ?? "unmatched",
    status: res.statusCode, durationMs: Math.round(performance.now() - start),
  })));
  next();
};
