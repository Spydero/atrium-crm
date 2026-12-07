import { app } from "./app.js";
const port = Number(process.env.PORT || 4000);
const server = app.listen(port);
server.on("listening", () => {
  console.log(`Atrium API on http://localhost:${port}`);
});
server.on("error", (error) => {
  console.error("API failed to start:", error);
  process.exit(1);
});
