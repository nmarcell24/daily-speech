import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { MAX_BYTES } from "../shared/video.ts";
import type { Pipeline } from "./analysis/pipeline.ts";
import { createSessions } from "./auth/session.ts";
import type { AttemptStore } from "./db/attempts.ts";
import { attemptRoutes } from "./routes/attempts.ts";
import { sessionRoutes } from "./routes/session.ts";
import { todayRoutes } from "./routes/today.ts";
import type { TopicStore } from "./topics.ts";

export type AppOptions = {
  passwordHash: string;
  sessionSecret: string;
  attempts: AttemptStore;
  pipeline: Pipeline;
  topics: TopicStore;
  videoDir: string;
  maxVideoBytes?: number;
  /** Folder of the built client, relative to the working directory. */
  clientDir?: string;
  now?: () => number;
};

export function createApp({
  passwordHash,
  sessionSecret,
  attempts,
  pipeline,
  topics,
  videoDir,
  maxVideoBytes = MAX_BYTES,
  clientDir = "dist",
  now = Date.now,
}: AppOptions) {
  const sessions = createSessions({ passwordHash, sessionSecret, now });
  const app = new Hono();

  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        mediaSrc: ["'self'", "blob:"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
      },
    }),
  );

  app.get("/healthz", (c) => c.json({ status: "ok" }));

  app.route("/api/session", sessionRoutes({ passwordHash, sessions, now }));
  // Everything registered below this line needs a session.
  app.use("/api/*", sessions.required);
  app.route("/api/today", todayRoutes({ topics, now }));
  app.route(
    "/api/attempts",
    attemptRoutes({ attempts, pipeline, topics, videoDir, maxVideoBytes, now }),
  );
  app.get("/api/focus", (c) => c.json(attempts.latestFocus()));
  app.all("/api/*", (c) => c.json({ error: "not_found" }, 404));

  app.use("*", serveStatic({ root: clientDir }));
  // Unknown paths get the client, which does its own routing.
  app.get("*", async (c) => c.html(await readFile(join(clientDir, "index.html"), "utf8")));

  return app;
}
