import { spawn } from "node:child_process";
import { createServer } from "vite";

// Vite serves the client with hot reload and proxies /api to the Node server.
const api = spawn(process.execPath, ["--watch", "src/server/index.ts"], { stdio: "inherit" });

const client = await createServer();
await client.listen();
client.printUrls();

process.on("exit", () => api.kill());
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => process.exit());
}
