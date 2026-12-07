import { failure, log } from "./lib/logging.js";
import { app } from "./app.js";
const port = Number(process.env.PORT || 4000);
const server = app.listen(port);
server.on("listening", () => {
  log("server.listening", { port });
});
server.on("error", (error) => {
  failure("server.start_failed", error);
  process.exit(1);
});
