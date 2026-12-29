import { AREA_IDS, AREAS, type AreaId, CRITERION_IDS, type CriterionId } from "./rubric.ts";

/** 1–10 per criterion, or null when it could not be assessed. */
export type CriterionScores = Record<CriterionId, number | null>;

export type Scores = { total: number | null; areas: Record<AreaId, number | null> };

/** Returns 10–100, or null when the area has no assessable criterion. */
export function areaScore(scores: CriterionScores, area: AreaId): number | null {
  const assessed = AREAS[area].criteria
    .map((criterion) => scores[criterion])
    .filter((score) => score !== null);

  if (assessed.length === 0) return null;

  const sum = assessed.reduce((total, score) => total + score, 0);
  return (sum / assessed.length) * 10;
}

/** The total uses unrounded area scores. It is null when any area is missing. */
export function calculateScores(scores: CriterionScores): Scores {
  let total: number | null = 0;
  const areas = {} as Scores["areas"];

  for (const area of AREA_IDS) {
    const score = areaScore(scores, area);
    areas[area] = score === null ? null : Math.round(score);
    total = score === null || total === null ? null : total + (score * AREAS[area].weight) / 100;
  }

  // Clears floating point noise first, so that an exact half always rounds up.
  return { total: total === null ? null : Math.round(Number(total.toFixed(6))), areas };
}

/** One criterion of the same video differed by up to 2 points in the measurement of 2026-12-28. */
const REAL_IMPROVEMENT = 3;

export type Improvement = { criterion: CriterionId; from: number; to: number };

export function improvedCriteria(before: CriterionScores, after: CriterionScores): Improvement[] {
  return CRITERION_IDS.flatMap((criterion) => {
    const [from, to] = [before[criterion], after[criterion]];
    const isReal = from !== null && to !== null && to - from >= REAL_IMPROVEMENT;
    return isReal ? [{ criterion, from, to }] : [];
  }).sort((a, b) => b.to - b.from - (a.to - a.from));
}
