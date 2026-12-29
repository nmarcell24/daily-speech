import { z } from "zod";
import type { Metrics } from "./metrics.ts";
import { CRITERION_IDS, type CriterionId } from "./rubric.ts";
import type { Improvement, Scores } from "./scoring.ts";

const text = z.string().trim().min(1);

// The model writes fields in this order, so it has to find evidence before it scores.
const criterionSchema = z
  .object({ example: text.nullable(), reason: text, score: z.int().min(1).max(10).nullable() })
  .refine(({ example, score }) => score === null || example !== null, "A score needs an example");

const focusReviewSchema = z.object({
  example: text.nullable(),
  comment: text,
  verdict: z.enum(["achieved", "partly", "not_yet", "not_assessable"]),
});

export type FocusReview = z.infer<typeof focusReviewSchema>;

/** What the AI must return. Anything else counts as a failed analysis. */
export const analysisSchema = z.object({
  transcript: text,
  criteria: z.object(
    Object.fromEntries(CRITERION_IDS.map((id) => [id, criterionSchema])) as Record<
      CriterionId,
      typeof criterionSchema
    >,
  ),
  /** Empty when nothing was good enough. */
  strengths: z.array(z.object({ criterion: z.enum(CRITERION_IDS), title: text, detail: text })),
  improvements: z.array(z.object({ title: text, detail: text, tip: text })).min(2),
  focus: z.object({ title: text, why: text, exercise: text }),
  encouragement: text,
});

const { focus, encouragement, ...findings } = analysisSchema.shape;

/** Used when the speaker had a focus from the video before. */
export const analysisWithReviewSchema = z.object({
  ...findings,
  focusReview: focusReviewSchema,
  focus,
  encouragement,
});

/** The review is null when there was no earlier focus. */
export type Analysis = z.infer<typeof analysisSchema> & { focusReview: FocusReview | null };

export type Focus = Analysis["focus"];

/** A finished attempt, as stored and as sent to the client. */
export type AnalysisResult = Omit<Analysis, "focusReview"> & {
  /** With the title of the focus it is about. Missing from results before it existed. */
  focusReview?: (FocusReview & { title: string }) | null;
  metrics: Metrics;
  scores: Scores;
  /** Scores are only comparable when both of these match. */
  model: string;
  rubricVersion: number;
};

/** The topic of the day. The id belongs to the serving, not to the text. */
export type Topic = { id: number; text: string; canSwap: boolean };

export type AttemptStatus = "uploaded" | "analyzing" | "done" | "failed";

/** What the server sends about one attempt. */
export type AttemptDetails = {
  id: string;
  createdAt: number;
  status: AttemptStatus;
  seconds: number;
  /** Null for videos from before the topics existed. */
  topic: string | null;
  /** Only true while the video of a failed analysis is still kept. */
  canRetry: boolean;
  result: AnalysisResult | null;
  /** Total of the last earlier attempt with the same model and rubric. */
  previousTotal: number | null;
  /** Criteria that clearly improved since that same attempt. */
  improved: Improvement[];
};

export type AttemptSummary = Pick<
  AttemptDetails,
  "id" | "createdAt" | "status" | "topic" | "canRetry"
> & {
  scores: Scores | null;
  /** Names the model and rubric version. Scores are only comparable when it is the same. */
  scale: string | null;
};
