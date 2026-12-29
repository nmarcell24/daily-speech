import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { expect, it, onTestFinished } from "vitest";
import { createAttemptStore } from "../../src/server/db/attempts.ts";
import { openDatabase } from "../../src/server/db/schema.ts";

it("keeps attempts from before the analysis existed, and does not analyse them unasked", () => {
  const folder = mkdtempSync(join(tmpdir(), "db-"));
  const path = join(folder, "app.db");
  const old = new Database(path);
  old.exec(`CREATE TABLE attempts (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('uploaded', 'analyzing', 'done', 'failed')),
    seconds REAL NOT NULL,
    video_file TEXT
  ) STRICT;
  INSERT INTO attempts VALUES ('a', 1, 'uploaded', 60, 'a.mp4');
  PRAGMA user_version = 1;`);
  old.close();

  const db = openDatabase(path);
  onTestFinished(() => {
    db.close();
    rmSync(folder, { recursive: true, force: true });
  });

  const attempts = createAttemptStore(db);
  expect(attempts.get("a")).toMatchObject({ status: "failed", videoFile: "a.mp4", result: null });
  expect(attempts.unfinished()).toEqual([]);
});
