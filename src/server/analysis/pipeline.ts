import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { budapestDay } from "../../shared/day.ts";
import { measureSpeech } from "../../shared/metrics.ts";
import { CRITERION_IDS, RUBRIC_VERSION } from "../../shared/rubric.ts";
import type { Analysis, AnalysisResult } from "../../shared/schemas.ts";
import { type CriterionScores, calculateScores } from "../../shared/scoring.ts";
import type { AttemptStore } from "../db/attempts.ts";
import { AnalysisError, type Analyze } from "./gemini.ts";

export const DAILY_LIMIT = 10;
const MAX_TRIES = 2;

/** Other errors may quote the answer or the request, so only their type is safe to log. */
function describeError(error: unknown): string {
  if (error instanceof AnalysisError) return error.message;
  if (!(error instanceof Error)) return "unknown error";
  const status = "status" in error ? ` ${error.status}` : "";
  return `${error.constructor.name}${status}`;
}

export function criterionScores({ criteria }: Pick<Analysis, "criteria">): CriterionScores {
  const scores = CRITERION_IDS.map((id) => [id, criteria[id].score]);
  return Object.fromEntries(scores) as CriterionScores;
}

export const scoresOf = (analysis: Analysis) => calculateScores(criterionScores(analysis));

type PipelineOptions = {
  attempts: AttemptStore;
  videoDir: string;
  analyze: Analyze;
  model: string;
  now: () => number;
  retryDelayMs?: number;
};

export type Pipeline = ReturnType<typeof createPipeline>;

export function createPipeline({
  attempts,
  videoDir,
  analyze,
  model,
  now,
  retryDelayMs = 5000,
}: PipelineOptions) {
  async function run(id: string) {
    for (;;) {
      const attempt = attempts.get(id);
      const path = attempt?.videoFile && join(videoDir, attempt.videoFile);
      if (!attempt || !path || !existsSync(path) || attempt.tries >= MAX_TRIES) {
        attempts.fail(id);
        return;
      }

      if (attempt.tries > 0) await sleep(retryDelayMs);
      // Counted before the call, so a crash during it cannot repeat forever.
      attempts.beginTry(id);
      let result: AnalysisResult;
      try {
        const previousFocus = attempts.latestFocus(attempt.createdAt)?.title ?? null;
        const { analysis } = await analyze({ path, topic: attempt.topic, previousFocus });
        const { focusReview } = analysis;
        result = {
          ...analysis,
          focusReview:
            focusReview && previousFocus ? { ...focusReview, title: previousFocus } : null,
          metrics: measureSpeech(analysis.transcript, attempt.seconds),
          scores: scoresOf(analysis),
          model,
          rubricVersion: RUBRIC_VERSION,
        };
      } catch (error) {
        console.error(`Analysis of ${id} failed: ${describeError(error)}`);
        continue;
      }
      // If the server stops between these two, the next start deletes the video.
      attempts.finish(id, result);
      rmSync(path, { force: true });
      return;
    }
  }

  function runInBackground(id: string) {
    run(id).catch((error) => console.error(`Analysis of ${id} stopped: ${describeError(error)}`));
  }

  return {
    limitReached: () => attempts.startsOn(budapestDay(now())) >= DAILY_LIMIT,

    /** Returns at once; the analysis goes on without the client. */
    start(id: string) {
      attempts.start(id, budapestDay(now()));
      runInBackground(id);
    },

    /** Call once when the server starts, before it accepts uploads. */
    resume() {
      const needed = new Set(attempts.videoFiles());
      for (const name of readdirSync(videoDir)) {
        if (!needed.has(name)) rmSync(join(videoDir, name), { force: true });
      }
      for (const id of attempts.unfinished()) runInBackground(id);
    },
  };
}
