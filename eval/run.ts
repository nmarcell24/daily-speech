import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { createAnalyzer } from "../src/server/analysis/gemini.ts";
import { scoresOf } from "../src/server/analysis/pipeline.ts";
import { costOf, formatReport, type Run } from "./report.ts";

const VIDEO_DIR = "eval/videos";
const RESULT_DIR = "eval/results";
/** Estimate from the spec, in USD per analysis. */
const EXPECTED_COST = { low: 0.04, high: 0.1 };

const { values } = parseArgs({
  options: {
    runs: { type: "string", default: "5" },
    fps: { type: "string", default: "1" },
    tone: { type: "string", default: "encouraging" },
    /** Measures with a previous focus, as every video but the first has one. */
    focus: { type: "string" },
  },
});
const runs = Number(values.runs);
const fps = Number(values.fps);
const { tone } = values;
const previousFocus = values.focus ?? null;
const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-helium";

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!Number.isInteger(runs) || runs < 1 || runs > 10)
  stop("A --runs értéke 1 és 10 közötti egész.");
if (!(fps > 0 && fps <= 24)) stop("Az --fps értéke 0-nál nagyobb, legfeljebb 24.");
if (tone !== "encouraging" && tone !== "neutral") {
  stop("A --tone értéke encouraging vagy neutral.");
}
if (!apiKey) stop("Hiányzik a GEMINI_API_KEY a .env fájlból.");

const videos = existsSync(VIDEO_DIR)
  ? readdirSync(VIDEO_DIR).filter((name) => /\.(mp4|mov|webm)$/i.test(name))
  : [];
if (videos.length === 0) stop(`Tegyél legalább egy videót az ${VIDEO_DIR} mappába.`);

/** The topic of "jo.mp4" can be given in "jo.txt". */
function topicOf(video: string): string | null {
  const path = join(VIDEO_DIR, `${video.slice(0, -extname(video).length)}.txt`);
  return existsSync(path) ? readFileSync(path, "utf8").trim() || null : null;
}

const count = videos.length * runs;
const usd = (value: number) => value.toLocaleString("hu-HU", { maximumFractionDigits: 2 });
console.log(
  `Modell: ${model} · hangnem: ${tone} · ${fps} képkocka/mp · fókusz: ${previousFocus ?? "nincs"}`,
);
for (const video of videos) console.log(`- ${video} (téma: ${topicOf(video) ?? "nincs megadva"})`);
console.log(
  `${videos.length} videó × ${runs} futás = ${count} fizetős elemzés, várhatóan ${usd(count * EXPECTED_COST.low)}–${usd(count * EXPECTED_COST.high)} USD.`,
);
const prompt = createInterface({ input: process.stdin, output: process.stdout });
const answer = await prompt.question("Indulhat? Írd be, hogy igen: ");
prompt.close();
if (answer.trim().toLowerCase() !== "igen") stop("Nem indult el, nem került pénzbe.");

const analyze = createAnalyzer({ apiKey, model, tone, fps });
const details = [];
let total = 0;

for (const video of videos) {
  const topic = topicOf(video);
  // The runs of one video go at the same time, so a full measurement takes minutes, not half an hour.
  const outcomes = await Promise.allSettled(
    Array.from({ length: runs }, async () => {
      const startedAt = performance.now();
      const { analysis, usage } = await analyze({
        path: join(VIDEO_DIR, video),
        topic,
        previousFocus,
      });
      const seconds = (performance.now() - startedAt) / 1000;
      return { analysis, usage, seconds, scores: scoresOf(analysis) };
    }),
  );

  const finished: Run[] = [];
  for (const outcome of outcomes) {
    if (outcome.status === "fulfilled") {
      finished.push(outcome.value);
      details.push({ video, ...outcome.value });
      total += costOf(model, outcome.value.usage) ?? 0;
    } else {
      console.error(`Sikertelen futás: ${outcome.reason}`);
    }
  }
  console.log(`\n${formatReport(video, model, finished, runs - finished.length)}`);
}

mkdirSync(RESULT_DIR, { recursive: true });
const file = join(RESULT_DIR, `${new Date().toISOString().replace(/[:.]/g, "-")}-${tone}.json`);
writeFileSync(file, JSON.stringify({ model, tone, fps, details }, null, 2));
console.log(`\nSikeres futások összköltsége: ${total.toFixed(3)} USD`);
console.log(`A teljes szöveges értékelések: ${file}`);
