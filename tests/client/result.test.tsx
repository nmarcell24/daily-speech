import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Result } from "../../src/client/screens/Result.tsx";
import type { AnalysisResult } from "../../src/shared/schemas.ts";
import type { Improvement } from "../../src/shared/scoring.ts";
import { ANALYSIS } from "../server/fake-gemini.ts";

const RESULT: AnalysisResult = {
  ...ANALYSIS,
  focusReview: null,
  metrics: { wordsPerMinute: 104, fillers: { total: 2, words: [{ word: "hát", count: 2 }] } },
  scores: { total: 71, areas: { content: 40, delivery: 100, nonverbal: 60 } },
  model: "test-model",
  rubricVersion: 1,
};

const show = (
  change: Partial<AnalysisResult> = {},
  previousTotal: number | null = null,
  improved: Improvement[] = [],
) =>
  renderToStaticMarkup(
    <Result
      topic="A kertem"
      result={{ ...RESULT, ...change }}
      previousTotal={previousTotal}
      improved={improved}
      onDone={() => {}}
    />,
  );

describe("Result", () => {
  it("fills the bar of each area to its score, with its criteria inside", () => {
    const [, content = "", delivery = "", nonverbal = ""] = show().split("<details");
    expect(content).toMatch(/Tartalom.*40%.*width:40%.*Világosság/s);
    expect(delivery).toMatch(/Előadásmód.*100%.*width:100%.*Beszédtempó/s);
    expect(nonverbal).toMatch(/Nonverbális.*60%.*width:60%.*Szemkontaktus.*Testtartás/s);
    expect(nonverbal).toContain("7/10");
    expect(nonverbal).not.toContain("Beszédtempó");
  });

  it("shows everything the analysis found", () => {
    const html = show();
    for (const text of [
      "A kertem",
      "Erős nyitás",
      "Hiányzó zárás",
      "Foglald össze egy mondatban.",
      "Mondj három zárómondatot.",
      "104 szó percenként",
      "hát (2)",
      ANALYSIS.transcript,
      ANALYSIS.encouragement,
    ]) {
      expect(html).toContain(text);
    }
  });

  it("says plainly when nothing was good enough to be a strength", () => {
    expect(show({ strengths: [] })).toContain("egyik szempont sem érte el a 7 pontot");
  });

  it("marks what could not be assessed and gives no total for it", () => {
    const hidden = { example: null, reason: "Nem látszik a kezed.", score: null };
    const html = show({
      criteria: { ...ANALYSIS.criteria, gestures: hidden },
      scores: { total: null, areas: { content: 40, delivery: 100, nonverbal: null } },
    });
    expect(html).toMatch(/nem volt értékelhető:\s*Nonverbális/);
    expect(html).toContain("Nem látszik a kezed.");
    expect(html).not.toContain("/ 100");
    expect(html).not.toMatch(/null|NaN/);
  });

  it.each([
    [60, "11 ponttal több, mint legutóbb."],
    [80, "9 ponttal kevesebb, mint legutóbb."],
    [71, "Ugyanannyi, mint legutóbb."],
  ])("compares with a previous total of %i", (previous, text) => {
    const html = show({}, previous);
    expect(html).toContain(text);
    expect(html).not.toContain("ingadozása");
  });

  it("warns that a small change may be chance", () => {
    expect(show({}, 67)).toContain("4 ponttal több, mint legutóbb. Ekkora különbség még lehet");
  });

  it("compares nothing on the first attempt", () => {
    // Results from before the review existed have no such field.
    for (const html of [show(), show({ focusReview: undefined })]) {
      expect(html).not.toContain("legutóbb");
      expect(html).not.toContain("Amire most figyeltél");
      expect(html).not.toContain("Ahol sokat javultál");
    }
  });

  it.each([
    ["achieved", "Sikerült"],
    ["partly", "Részben sikerült"],
    ["not_yet", "Még nem sikerült"],
    ["not_assessable", "Most nem lehetett megítélni"],
  ] as const)("says how the previous focus went: %s", (verdict, text) => {
    const review = { title: "Lassabb tempó", comment: "Végig siettél.", example: "0:20", verdict };
    const html = show({ focusReview: review });
    expect(html).toContain(`Lassabb tempó: ${text}`);
    expect(html).toContain("Végig siettél.");
    expect(html).toContain("0:20");
  });

  it("names the criteria that clearly improved", () => {
    const html = show({}, 60, [{ criterion: "pace", from: 5, to: 8 }]);
    expect(html).toContain("Beszédtempó: 5 helyett 8 pont");
  });
});
