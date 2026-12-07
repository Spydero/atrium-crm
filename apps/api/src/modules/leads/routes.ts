import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import * as changes from "./changes.js";
import * as pipeline from "./pipeline.js";
import * as queries from "./queries.js";

export const leadsRouter = Router();
leadsRouter.use(requireAuth);
// Register fixed paths before /:id.
leadsRouter.post(["/enquiries", "/demo-enquiries"], changes.recordEnquiry);
leadsRouter.get("/agents", pipeline.agents);
leadsRouter.get("/duplicates", pipeline.duplicates);
leadsRouter.get("/compare", pipeline.compare);
leadsRouter.post("/bulk", pipeline.bulk);
leadsRouter.post("/merge", pipeline.merge);
leadsRouter.get("/export.csv", queries.exportCsv);
leadsRouter.get("/", queries.list);
leadsRouter.delete("/:id/enquiries/:sourceId", changes.removeEnquiry);
leadsRouter.get("/:id", queries.detail);
leadsRouter.post("/", changes.create);
leadsRouter.patch("/:id", changes.update);
leadsRouter.post("/:id/notes", changes.addNote);
leadsRouter.get("/:id/match", queries.match);
