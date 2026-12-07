import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { once } from "node:events";
import { requestLog, mountLog } from "../src/middleware/requestLog.js";
import { failure, trace } from "../src/lib/logging.js";

test("concurrent requests retain distinct identities and never log submitted secrets", async t => {
  const lines: string[] = [];
  const capture = (line: string) => { lines.push(line); };
  t.mock.method(console, "info", capture);
  t.mock.method(console, "error", capture);
  const app = express();
  app.use(requestLog);
  const router = express.Router();
  router.get("/:token", async (req, res) => {
    trace.getStore()!.actorId = req.header("test-actor");
    await new Promise(resolve => setTimeout(resolve, 10));
    failure("test.failure", new Error("private-secret"));
    res.sendStatus(403);
  });
  app.use("/api/invites", mountLog("/api/invites"), router);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const results = await Promise.all(["one", "two"].map(actor =>
    fetch(`http://127.0.0.1:${address.port}/api/invites/private-secret?q=private-secret`, {
      headers: { "test-actor": actor, cookie: "session=private-secret", "X-Request-Id": "private-secret" },
    })));
  assert.ok(!lines.join("").includes("private-secret"));
  const records = lines.map(line => JSON.parse(line));
  assert.equal(records.length, 4);
  for (const [index, response] of results.entries()) {
    const related = records.filter(row => row.requestId === response.headers.get("X-Request-Id"));
    assert.equal(related.length, 2);
    assert.ok(related.every(row => row.actorId === ["one", "two"][index]));
    const request = related.find(row => row.event === "http.request");
    assert.equal(request.route, "/api/invites/:token");
    assert.equal(request.status, 403);
    assert.equal(request.level, "warn");
    assert.equal(request.aborted, false);
  }
});
