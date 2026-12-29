import { AREA_IDS, AREAS } from "../src/shared/rubric.ts";
import type { Scores } from "../src/shared/scoring.ts";

/** USD per million tokens. Source: https://aistudio.google.com/docs/pricing (2026-12-27) */
const PRICES: Record<string, { input: number; output: number }> = {
  "gemini-helium": { input: 1.5, output: 7.5 },
};

export type Run = {
  scores: Scores;
  seconds: number;
  usage: { inputTokens: number; outputTokens: number };
};

/** Returns null when the price of the model is not known. */
export function costOf(model: string, { inputTokens, outputTokens }: Run["usage"]): number | null {
  const price = PRICES[model];
  return price ? (inputTokens * price.input + outputTokens * price.output) / 1_000_000 : null;
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** `gap` is the difference between the highest and the lowest value. */
export function spread(values: number[]) {
  if (values.length === 0) return null;
  const average = mean(values);
  return {
    average,
    gap: Math.max(...values) - Math.min(...values),
    deviation: Math.sqrt(mean(values.map((value) => (value - average) ** 2))),
  };
}

const hu = (value: number, digits = 1) =>
  value.toLocaleString("hu-HU", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function scoreLine(label: string, scores: (number | null)[]): string {
  const known = scores.filter((score) => score !== null);
  const result = spread(known);
  const missing = scores.length - known.length;
  const note = missing > 0 ? ` (${missing} futásban nem értékelhető)` : "";
  if (!result) return `  ${label}: nem értékelhető`;
  const { average, gap, deviation } = result;
  return `  ${label}: átlag ${hu(average)}, legnagyobb eltérés ${hu(gap, 0)}, szórás ${hu(deviation)} [${known.join(", ")}]${note}`;
}

export function formatReport(name: string, model: string, runs: Run[], failures: number): string {
  const lines = [`${name}: ${runs.length} sikeres, ${failures} sikertelen futás`];
  if (runs.length > 0) {
    lines.push(
      scoreLine(
        "Összpontszám",
        runs.map(({ scores }) => scores.total),
      ),
    );
    for (const area of AREA_IDS) {
      const scores = runs.map((run) => run.scores.areas[area]);
      lines.push(scoreLine(AREAS[area].label, scores));
    }
    const seconds = runs.map((run) => run.seconds);
    lines.push(
      `  Idő: átlag ${hu(mean(seconds), 0)} mp, leghosszabb ${hu(Math.max(...seconds), 0)} mp`,
    );
    const costs = runs.map(({ usage }) => costOf(model, usage)).filter((cost) => cost !== null);
    lines.push(
      costs.length > 0
        ? `  Költség: átlag ${hu(mean(costs), 3)} USD, legdrágább ${hu(Math.max(...costs), 3)} USD`
        : `  Költség: a(z) ${model} ára nem ismert`,
    );
  }
  return lines.join("\n");
}
