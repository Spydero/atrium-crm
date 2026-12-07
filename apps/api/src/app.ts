import { failure } from "./lib/logging.js";
import { requestLog, mountLog } from "./middleware/requestLog.js";
import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { mediaUrl, localUploadName, readUpload, presentMedia } from "./lib/media.js";
import { checkImage } from "./modules/guides/guideTools.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import { listingsRouter } from "./modules/listings/routes.js";
import { leadsRouter } from "./modules/leads/routes.js";
import { calendarRouter } from "./modules/calendar/routes.js";
import { moneyRouter } from "./modules/money/routes.js";
import { shortlistsRouter } from "./modules/shortlists/routes.js";
import { dashboardRouter } from "./modules/dashboard/routes.js";
import { bootstrapRouter } from "./modules/bootstrap/routes.js";
import { testingRouter } from "./modules/testing/routes.js";
import { placesRouter } from "./modules/places/routes.js";
import { settingsRouter } from "./modules/settings/routes.js";
import { reportsRouter } from "./modules/reports/routes.js";
import { guidesRouter } from "./modules/guides/routes.js";
import { publicGuidesRouter } from "./modules/guides/public.js";
import { platformRouter } from "./modules/platform/routes.js";
import { invitesRouter } from "./modules/invites/routes.js";

import { clientChatRouter, messagesRouter } from "./modules/messages/routes.js";

export const app = express();
app.use(requestLog);

const allowedOrigins = [
  process.env.CLIENT_ORIGIN || "http://localhost:3000",
  process.env.ADMIN_ORIGIN || "http://localhost:3001",
].filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`Origin ${origin} not allowed`));
    },
    credentials: true,
    exposedHeaders: ["Content-Disposition", "X-Request-Id"],
  }),
);

app.all("/api/auth/{*path}", toNodeHandler(auth));

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
// Only validated raster images are served, including files uploaded before validation existed.
app.get("/uploads/:filename", async (req, res) => {
  const name = localUploadName(mediaUrl(req.params.filename));
  if (!name) return res.status(404).end();
  try {
    const buffer = await readUpload(name, 5 * 1024 * 1024);
    if (!buffer) return res.status(404).end();
    const image = checkImage(buffer);
    if (!image.ok) return res.status(404).end();
    res.setHeader("Content-Type", image.ext === "jpg" ? "image/jpeg" : `image/${image.ext}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    res.send(buffer);
  } catch {
    res.status(404).end();
  }
});
app.use((_req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => json(presentMedia(body));
  next();
});

app.get("/health", (_req, res) => res.json({ ok: true, service: "atrium-api" }));

app.use("/api/listings", mountLog("/api/listings"), listingsRouter);
app.use("/api/leads", mountLog("/api/leads"), leadsRouter);
app.use("/api/calendar", mountLog("/api/calendar"), calendarRouter);
app.use("/api/money", mountLog("/api/money"), moneyRouter);
app.use("/api/shortlists", mountLog("/api/shortlists"), shortlistsRouter);
app.use("/api/dashboard", mountLog("/api/dashboard"), dashboardRouter);
app.use("/api/bootstrap", mountLog("/api/bootstrap"), bootstrapRouter);
app.use("/api/platform", mountLog("/api/platform"), platformRouter);
app.use("/api/invites", mountLog("/api/invites"), invitesRouter);
app.use("/api/messages", mountLog("/api/messages"), messagesRouter);
app.use("/api/client-chat", mountLog("/api/client-chat"), clientChatRouter);
app.use("/api/testing", mountLog("/api/testing"), testingRouter);
app.use("/api/places", mountLog("/api/places"), placesRouter);
app.use("/api/settings", mountLog("/api/settings"), settingsRouter);
app.use("/api/reports", mountLog("/api/reports"), reportsRouter);
app.use("/api/guides", mountLog("/api/guides"), guidesRouter);
app.use("/api/public", mountLog("/api/public"), publicGuidesRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(error);
  if (error && typeof error === "object" && "name" in error && error.name === "MulterError") {
    return res.status(400).json({ error: "Upload rejected: check the file size and form field" });
  }
  failure("http.exception", error);
  res.status(500).json({ error: "Request failed" });
});
