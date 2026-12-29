import { randomUUID } from "node:crypto";
import { createWriteStream, existsSync, rmSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { Hono } from "hono";
import { z } from "zod";
import type { AttemptDetails, AttemptSummary } from "../../shared/schemas.ts";
import { improvedCriteria } from "../../shared/scoring.ts";
import { type VideoProblem, videoExtension, videoProblem } from "../../shared/video.ts";
import { PARTIAL_SUFFIX } from "../analysis/cleanup.ts";
import { criterionScores, type Pipeline } from "../analysis/pipeline.ts";
import type { Attempt, AttemptStore } from "../db/attempts.ts";
import type { TopicStore } from "../topics.ts";

const uploadSchema = z.object({
  id: z.uuid(),
  contentType: z.string(),
  seconds: z.string().min(1).pipe(z.coerce.number()),
  bytes: z.coerce.number().int().nonnegative().default(0),
  topicId: z.coerce.number().int().optional(),
});

const PROBLEM_STATUS = {
  "unsupported-type": 415,
  "too-large": 413,
  "too-short": 422,
  "too-long": 422,
} as const satisfies Record<VideoProblem, number>;

class TooLargeError extends Error {}

/** Streams to disk so that a large video never sits in memory. Returns the number of bytes. */
async function save(body: ReadableStream, path: string, maxBytes: number): Promise<number> {
  let bytes = 0;
  const limit = new Transform({
    transform(chunk: Uint8Array, _encoding, done) {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) done(new TooLargeError());
      else done(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(body), limit, createWriteStream(path));
  return bytes;
}

type AttemptRouteOptions = {
  attempts: AttemptStore;
  pipeline: Pipeline;
  topics: TopicStore;
  videoDir: string;
  maxVideoBytes: number;
  now: () => number;
};

export function attemptRoutes({
  attempts,
  pipeline,
  topics,
  videoDir,
  maxVideoBytes,
  now,
}: AttemptRouteOptions) {
  const routes = new Hono();

  const canRetry = ({ status, videoFile }: Pick<Attempt, "status" | "videoFile">) =>
    status === "failed" && videoFile !== null && existsSync(join(videoDir, videoFile));

  routes.get("/", (c) => {
    const summaries: AttemptSummary[] = attempts.list().map((attempt) => {
      const { id, createdAt, status, topic, scale } = attempt;
      const scores = attempt.scores === null ? null : JSON.parse(attempt.scores);
      return { id, createdAt, status, topic, scores, scale, canRetry: canRetry(attempt) };
    });
    return c.json(summaries);
  });

  // The client picks the id, so resending after a lost response cannot create a second attempt.
  routes.put("/:id", async (c) => {
    const input = uploadSchema.safeParse({
      id: c.req.param("id"),
      contentType: c.req.header("content-type"),
      seconds: c.req.header("x-video-seconds"),
      bytes: c.req.header("content-length"),
      topicId: c.req.header("x-topic-id"),
    });
    const body = c.req.raw.body as ReadableStream | null;
    if (!input.success || !body) return c.json({ error: "invalid_input" }, 400);

    const { id, contentType, seconds, topicId } = input.data;
    const topic = topicId === undefined ? null : topics.textOf(topicId);
    const problem = videoProblem(input.data);
    if (problem) return c.json({ error: problem }, PROBLEM_STATUS[problem]);

    const known = attempts.get(id) !== undefined;
    if (known || pipeline.limitReached()) {
      // Read the body to the end; browsers report a network error otherwise.
      await body.pipeTo(new WritableStream());
      return known ? c.json({ id }, 200) : c.json({ error: "daily-limit" }, 429);
    }

    const partialPath = join(videoDir, `${id}.${randomUUID()}${PARTIAL_SUFFIX}`);
    try {
      const bytes = await save(body, partialPath, maxVideoBytes);
      if (bytes === 0) return c.json({ error: "invalid_input" }, 400);

      const videoFile = `${id}.${videoExtension(contentType)}`;
      await rename(partialPath, join(videoDir, videoFile));
      attempts.add({ id, createdAt: now(), seconds, topic, videoFile });
      pipeline.start(id);
      return c.json({ id }, 201);
    } catch (error) {
      if (error instanceof TooLargeError) return c.json({ error: "too-large" }, 413);
      if (c.req.raw.signal.aborted) return c.body(null, 400);
      throw error;
    } finally {
      await rm(partialPath, { force: true });
    }
  });

  routes.get("/:id", (c) => {
    const attempt = attempts.get(c.req.param("id"));
    if (!attempt) return c.json({ error: "not_found" }, 404);
    const { id, createdAt, status, seconds, topic, result } = attempt;
    const previous = attempts.previous(attempt);
    const details: AttemptDetails = {
      id,
      createdAt,
      status,
      seconds,
      topic,
      result,
      canRetry: canRetry(attempt),
      previousTotal: previous?.scores.total ?? null,
      improved:
        previous && result
          ? improvedCriteria(criterionScores(previous), criterionScores(result))
          : [],
    };
    return c.json(details);
  });

  routes.post("/:id/retry", (c) => {
    const attempt = attempts.get(c.req.param("id"));
    if (!attempt) return c.json({ error: "not_found" }, 404);
    if (attempt.status !== "failed") return c.json({ error: "not-failed" }, 409);
    if (!canRetry(attempt)) return c.json({ error: "video-expired" }, 410);
    if (pipeline.limitReached()) return c.json({ error: "daily-limit" }, 429);

    pipeline.start(attempt.id);
    return c.json({ id: attempt.id }, 202);
  });

  routes.delete("/:id", (c) => {
    const attempt = attempts.get(c.req.param("id"));
    if (!attempt) return c.json({ error: "not_found" }, 404);
    if (attempt.status !== "done" && attempt.status !== "failed") {
      return c.json({ error: "still-running" }, 409);
    }

    // The video goes first: if that fails, the attempt stays and can be deleted again.
    if (attempt.videoFile) rmSync(join(videoDir, attempt.videoFile), { force: true });
    attempts.remove(attempt.id);
    return c.body(null, 204);
  });

  return routes;
}
