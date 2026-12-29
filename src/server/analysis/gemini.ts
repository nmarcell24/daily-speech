import { extname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { STRENGTH_MIN_SCORE } from "../../shared/rubric.ts";
import { type Analysis, analysisSchema, analysisWithReviewSchema } from "../../shared/schemas.ts";
import { systemInstruction, type Tone, taskText } from "./prompt.ts";

const MIME_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  // Not "video/quicktime": Gemini lists this name instead.
  ".mov": "video/mov",
  ".webm": "video/webm",
};
const PROCESSING_LIMIT_MS = 2 * 60_000;
const ANSWER_LIMIT_MS = 4 * 60_000;
/** Includes thinking. An answer cut off here fails, so this also caps the cost. */
const MAX_OUTPUT_TOKENS = 16_000;

function toResponseSchema(schema: z.ZodType) {
  const { $schema: _, ...rest } = z.toJSONSchema(schema);
  return rest;
}

/** Messages never contain the answer, because it holds the transcript. */
export class AnalysisError extends Error {}

export type TokenUsage = { inputTokens: number; outputTokens: number };
export type Analyze = (video: {
  path: string;
  topic: string | null;
  /** Title of the focus area the speaker got after the previous video. */
  previousFocus: string | null;
}) => Promise<{ analysis: Analysis; usage: TokenUsage }>;

type AnalyzerOptions = {
  apiKey: string;
  model: string;
  tone?: Tone;
  fps?: number;
  baseUrl?: string;
  pollMs?: number;
};

function parseAnswer(answer: string | undefined, hadFocus: boolean): Analysis {
  let json: unknown;
  try {
    json = JSON.parse(answer ?? "");
  } catch {
    throw new AnalysisError("Invalid answer: not JSON");
  }
  const result = hadFocus
    ? analysisWithReviewSchema.safeParse(json)
    : analysisSchema.transform((data) => ({ ...data, focusReview: null })).safeParse(json);
  if (result.success) {
    const { criteria, strengths } = result.data;
    const isReal = (id: keyof typeof criteria) => (criteria[id].score ?? 0) >= STRENGTH_MIN_SCORE;
    return { ...result.data, strengths: strengths.filter(({ criterion }) => isReal(criterion)) };
  }
  const fields = result.error.issues.map((issue) => issue.path.join("."));
  throw new AnalysisError(`Invalid answer: ${[...new Set(fields)].join(", ")}`);
}

export function createAnalyzer({
  apiKey,
  model,
  tone = "encouraging",
  fps = 1,
  baseUrl,
  pollMs = 2000,
}: AnalyzerOptions): Analyze {
  const client = new GoogleGenAI({ apiKey, ...(baseUrl && { httpOptions: { baseUrl } }) });

  async function waitUntilProcessed(name: string): Promise<string> {
    const deadline = Date.now() + PROCESSING_LIMIT_MS;
    while (Date.now() < deadline) {
      const { state, uri } = await client.files.get({ name });
      if (state === "ACTIVE" && uri) return uri;
      if (state !== "PROCESSING") throw new AnalysisError(`Video processing ended as ${state}`);
      await sleep(pollMs);
    }
    throw new AnalysisError("Video processing took too long");
  }

  return async ({ path, topic, previousFocus }) => {
    const hadFocus = previousFocus !== null;
    const schema = toResponseSchema(hadFocus ? analysisWithReviewSchema : analysisSchema);
    const mimeType = MIME_TYPES[extname(path)] ?? "video/mp4";
    const { name } = await client.files.upload({ file: path, config: { mimeType } });
    if (!name) throw new AnalysisError("Upload returned no file name");

    try {
      const uri = await waitUntilProcessed(name);
      const interaction = await client.interactions.create(
        {
          model,
          // Google would keep the request for 55 days otherwise.
          store: false,
          system_instruction: systemInstruction(tone),
          input: [
            { type: "video", uri, mime_type: mimeType, processing: { type: "static", fps } },
            { type: "text", text: taskText(topic, previousFocus) },
          ],
          generation_config: { thinking_level: "medium", max_output_tokens: MAX_OUTPUT_TOKENS },
          response_format: { type: "text", mime_type: "application/json", schema },
        },
        // The caller decides about retries, because each one costs money.
        { timeout_ms: ANSWER_LIMIT_MS, retries: { strategy: "none" } },
      );
      if (interaction.status !== "completed") {
        throw new AnalysisError(`Analysis ended as ${interaction.status}`);
      }
      const { total_input_tokens, total_output_tokens, total_thought_tokens } =
        interaction.usage ?? {};
      return {
        analysis: parseAnswer(interaction.output_text, hadFocus),
        usage: {
          inputTokens: total_input_tokens ?? 0,
          outputTokens: (total_output_tokens ?? 0) + (total_thought_tokens ?? 0),
        },
      };
    } finally {
      // Google deletes it after 48 hours if this fails, so the result is still worth keeping.
      await client.files
        .delete({ name })
        .catch(() => console.warn("Could not delete a video from Gemini"));
    }
  };
}
