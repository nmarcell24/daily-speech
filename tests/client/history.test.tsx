import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HistoryList } from "../../src/client/screens/History.tsx";
import type { AttemptSummary } from "../../src/shared/schemas.ts";

const DAY = 24 * 60 * 60 * 1000;

function attempt(day: number, change: Partial<AttemptSummary> = {}): AttemptSummary {
  return {
    id: `attempt-${day}`,
    createdAt: Date.parse("2026-12-01T10:00:00Z") + day * DAY,
    status: "done",
    topic: `Téma ${day}`,
    canRetry: false,
    scores: { total: 50 + (day % 50), areas: { content: 40, delivery: 55, nonverbal: 60 } },
    scale: "model/1",
    ...change,
  };
}

const show = (oldestFirst: AttemptSummary[]) =>
  renderToStaticMarkup(<HistoryList attempts={oldestFirst.toReversed()} onOpen={() => {}} />);

const count = (html: string, part: string) => html.split(part).length - 1;

describe("HistoryList", () => {
  it("explains what will be here before the first result", () => {
    const html = show([]);
    expect(html).toContain("Az első értékelésed után");
    expect(html).not.toContain("<svg");
  });

  it("shows a single result as a dot instead of a line", () => {
    const html = show([attempt(1)]);
    expect(html).toContain("Összpontszám: 51 pont");
    expect(html).not.toContain("<polyline");
    expect(html).not.toMatch(/NaN|Infinity/);
  });

  it("draws the total and the three areas of 60 results as unbroken lines", () => {
    const html = show(Array.from({ length: 60 }, (_, day) => attempt(day)));
    expect(count(html, "<svg")).toBe(4);
    expect(count(html, "<polyline")).toBe(4);
    expect(html).not.toContain("megváltozott a pontozás");
  });

  it("starts with the latest result and offers every number in a table", () => {
    const html = show([attempt(1), attempt(2)]);
    expect(html).toContain("Összpontszám: 52 pont");
    expect(html).toMatch(/dec\. 3\.<\/th><td>52<\/td><td>40<\/td><td>55<\/td><td>60<\/td>/);
    expect(html).toMatch(/dec\. 2\.<\/th><td>51<\/td>/);
  });

  it("breaks the lines and says so where the scoring changed", () => {
    const next = { scale: "model/2" };
    const html = show([attempt(1), attempt(2), attempt(3, next), attempt(4, next)]);
    expect(count(html, "<polyline")).toBe(8);
    expect(html).toContain("megváltozott a pontozás");
    expect(count(html, "Innentől új pontozás.")).toBe(1);
    expect(html).toMatch(/Téma 3<.*Innentől új pontozás\..*Téma 2</s);
  });

  it("leaves a gap where an area could not be assessed", () => {
    const scores = { total: null, areas: { content: 40, delivery: 55, nonverbal: null } };
    const html = show([attempt(1), attempt(2), attempt(3, { scores }), attempt(4), attempt(5)]);
    expect(count(html, "<polyline")).toBe(6);
    expect(html).toContain("nincs pont");
  });

  it("lists what is running or can be retried, but not what is lost", () => {
    const none = { scores: null, scale: null };
    const html = show([
      attempt(1, { ...none, status: "failed", topic: "Elveszett" }),
      attempt(2, { ...none, status: "failed", canRetry: true, topic: "Megvan" }),
      attempt(3, { ...none, status: "analyzing", topic: null }),
    ]);
    expect(html).not.toContain("Elveszett");
    expect(html).toMatch(/Megvan.*Nem sikerült, újra elemezheted/s);
    expect(html).toMatch(/Szabadon választott téma.*Készül az elemzés/s);
    expect(html).not.toContain("<svg");
  });
});
