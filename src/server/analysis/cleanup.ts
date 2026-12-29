import { readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const HOUR_MS = 60 * 60_000;
export const PARTIAL_SUFFIX = ".part";

/**
 * Runs hourly. Videos expire after 23 hours, so none outlives the promised 24.
 * Remains of uploads cut off by a restart expire after 1 hour.
 */
export function deleteExpiredVideos(videoDir: string, now: number) {
  for (const name of readdirSync(videoDir)) {
    const path = join(videoDir, name);
    const lifetime = name.endsWith(PARTIAL_SUFFIX) ? HOUR_MS : 23 * HOUR_MS;
    const modifiedAt = statSync(path, { throwIfNoEntry: false })?.mtimeMs;
    if (modifiedAt !== undefined && now - modifiedAt >= lifetime) rmSync(path, { force: true });
  }
}
