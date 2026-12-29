import { describe, expect, it } from "vitest";
import { costOf, formatReport, type Run, spread } from "../../eval/report.ts";

const run = (total: number | null, seconds = 40): Run => ({
  scores: { total, areas: { content: 60, delivery: 70, nonverbal: total === null ? null : 80 } },
  seconds,
  usage: { inputTokens: 30_000, outputTokens: 4_000 },
});

describe("spread", () => {
  it("gives the average, the largest gap and the deviation", () => {
    expect(spread([68, 70, 72])).toEqual({
      average: 70,
      gap: 4,
      deviation: expect.closeTo(1.633, 3),
    });
  });

  it("is null without values", () => {
    expect(spread([])).toBeNull();
  });
});

describe("costOf", () => {
  it("uses the price of input and output tokens", () => {
    // 30 000 * 1.5 / 1M + 4 000 * 7.5 / 1M
    expect(costOf("gemini-helium", run(70).usage)).toBeCloseTo(0.075);
  });

  it("does not guess the price of another model", () => {
    expect(costOf("other-model", run(70).usage)).toBeNull();
  });
});

describe("formatReport", () => {
  it("shows the scores, the time and the cost of a video", () => {
    const report = formatReport("jo.mp4", "gemini-helium", [run(68), run(72, 60)], 1);
    expect(report).toContain("jo.mp4: 2 sikeres, 1 sikertelen futás");
    expect(report).toContain("Összpontszám: átlag 70,0, legnagyobb eltérés 4, szórás 2,0 [68, 72]");
    expect(report).toContain("Előadásmód: átlag 70,0");
    expect(report).toContain("Idő: átlag 50 mp, leghosszabb 60 mp");
    expect(report).toContain("Költség: átlag 0,075 USD, legdrágább 0,075 USD");
  });

  it("says how many runs had no total score", () => {
    const report = formatReport("jo.mp4", "gemini-helium", [run(68), run(null)], 0);
    expect(report).toContain("[68] (1 futásban nem értékelhető)");
  });

  it("copes with a video that failed every time", () => {
    expect(formatReport("jo.mp4", "gemini-helium", [], 5)).toBe(
      "jo.mp4: 0 sikeres, 5 sikertelen futás",
    );
  });
});
