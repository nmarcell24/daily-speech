import { describe, expect, it } from "vitest";
import { AREA_IDS, AREAS, CRITERION_IDS } from "../../src/shared/rubric.ts";
import {
  areaScore,
  type CriterionScores,
  calculateScores,
  improvedCriteria,
} from "../../src/shared/scoring.ts";

const all = (score: number | null) =>
  Object.fromEntries(CRITERION_IDS.map((id) => [id, score])) as CriterionScores;

describe("rubric", () => {
  it("has weights that add up to 100", () => {
    expect(AREA_IDS.reduce((sum, id) => sum + AREAS[id].weight, 0)).toBe(100);
  });

  it("puts each of the 12 criteria in exactly one area", () => {
    const used = AREA_IDS.flatMap((id) => [...AREAS[id].criteria]);
    expect(used).toHaveLength(12);
    expect(used.toSorted()).toEqual(CRITERION_IDS.toSorted());
  });
});

describe("areaScore", () => {
  it("averages the criteria on a 100 point scale", () => {
    const scores = { ...all(1), pace: 5, tone: 6, articulation: 7, fluency: 8 };
    expect(areaScore(scores, "delivery")).toBe(65);
  });

  it("leaves out what could not be assessed", () => {
    const scores = { ...all(1), eyeContact: 8, facialExpression: 6, gestures: null, posture: 7 };
    expect(areaScore(scores, "nonverbal")).toBe(70);
  });

  it("is null when nothing could be assessed", () => {
    expect(areaScore(all(null), "content")).toBeNull();
  });
});

describe("calculateScores", () => {
  it.each([
    [1, 10],
    [10, 100],
  ])("gives %i everywhere a total of %i", (score, total) => {
    expect(calculateScores(all(score)).total).toBe(total);
  });

  it("weighs content 25, delivery 40 and nonverbal 35", () => {
    const scores: CriterionScores = {
      ...all(4),
      pace: 10,
      tone: 10,
      articulation: 10,
      fluency: 10,
      eyeContact: 6,
      facialExpression: 6,
      gestures: 6,
      posture: 6,
    };
    // 40 * 0.25 + 100 * 0.4 + 60 * 0.35
    expect(calculateScores(scores)).toEqual({
      total: 71,
      areas: { content: 40, delivery: 100, nonverbal: 60 },
    });
  });

  it("does not round areas before weighing them", () => {
    // Areas are 52.5, 52.5 and 50: the total is 51.625, while rounded areas would give 51.95.
    const scores = { ...all(5), clarity: 6, pace: 6 };
    expect(calculateScores(scores)).toEqual({
      total: 52,
      areas: { content: 53, delivery: 53, nonverbal: 50 },
    });
  });

  it("gives no total when a whole area is missing, but keeps the others", () => {
    const hidden = { eyeContact: null, facialExpression: null, gestures: null, posture: null };
    expect(calculateScores({ ...all(7), ...hidden })).toEqual({
      total: null,
      areas: { content: 70, delivery: 70, nonverbal: null },
    });
  });
});

describe("improvedCriteria", () => {
  it("names only changes too large to be chance, the largest first", () => {
    const before = { ...all(5), gestures: null };
    const after = { ...all(5), pace: 7, tone: 8, eyeContact: 9, clarity: 2, gestures: 10 };
    expect(improvedCriteria(before, after)).toEqual([
      { criterion: "eyeContact", from: 5, to: 9 },
      { criterion: "tone", from: 5, to: 8 },
    ]);
  });

  it("ignores what can no longer be assessed", () => {
    expect(improvedCriteria(all(5), all(null))).toEqual([]);
  });
});
