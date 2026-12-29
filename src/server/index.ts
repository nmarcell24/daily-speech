import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { deleteExpiredVideos } from "./analysis/cleanup.ts";
import { createAnalyzer } from "./analysis/gemini.ts";
import { createPipeline } from "./analysis/pipeline.ts";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createAttemptStore } from "./db/attempts.ts";
import { openDatabase } from "./db/schema.ts";
import { createTopicStore } from "./topics.ts";

const HOUR_MS = 60 * 60_000;

const { port, dataDir, gemini, ...options } = loadConfig(process.env);

const videoDir = join(dataDir, "videos");
mkdirSync(videoDir, { recursive: true });
const db = openDatabase(join(dataDir, "app.db"));
const attempts = createAttemptStore(db);

const cleanUp = () => deleteExpiredVideos(videoDir, Date.now());
cleanUp();
setInterval(cleanUp, HOUR_MS);

const pipeline = createPipeline({
  attempts,
  videoDir,
  analyze: createAnalyzer(gemini),
  model: gemini.model,
  now: Date.now,
});
pipeline.resume();

const app = createApp({ ...options, attempts, pipeline, topics: createTopicStore(db), videoDir });

serve(
  // Node allows 5 minutes per request by default, too little for a large video on mobile data.
  { fetch: app.fetch, port, serverOptions: { requestTimeout: HOUR_MS / 2 } },
  (info) => console.log(`Listening on http://localhost:${info.port}`),
);
