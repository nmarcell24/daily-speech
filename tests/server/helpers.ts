import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onTestFinished } from "vitest";
import type { Analyze } from "../../src/server/analysis/gemini.ts";
import { createPipeline } from "../../src/server/analysis/pipeline.ts";
import { type AppOptions, createApp } from "../../src/server/app.ts";
import { hashPassword } from "../../src/server/auth/password.ts";
import { createAttemptStore } from "../../src/server/db/attempts.ts";
import { openDatabase } from "../../src/server/db/schema.ts";
import { createTopicStore } from "../../src/server/topics.ts";

export const PASSWORD = "helyes jelszó";
const passwordHash = await hashPassword(PASSWORD);

/**
 * An app with a real in-memory database and a temporary video folder.
 * Analyses never end by default, so uploaded videos stay in place.
 */
export function createTestApp(
  overrides: Partial<AppOptions> = {},
  analyze: Analyze = () => new Promise(() => {}),
) {
  const db = openDatabase(":memory:");
  const videoDir = mkdtempSync(join(tmpdir(), "videos-"));
  onTestFinished(() => {
    db.close();
    rmSync(videoDir, { recursive: true, force: true });
  });

  const attempts = createAttemptStore(db);
  const pipeline = createPipeline({
    attempts,
    videoDir,
    analyze,
    model: "test-model",
    now: overrides.now ?? Date.now,
    retryDelayMs: 0,
  });
  const app = createApp({
    passwordHash,
    sessionSecret: "s".repeat(32),
    attempts,
    pipeline,
    topics: createTopicStore(db),
    videoDir,
    ...overrides,
  });

  async function login(): Promise<string> {
    const response = await app.request("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: PASSWORD }),
    });
    return response.headers.get("set-cookie")?.split(";")[0] ?? "";
  }

  return { app, attempts, videoDir, login };
}
