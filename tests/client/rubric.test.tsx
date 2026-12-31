import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Rubric } from "../../src/client/screens/Rubric.tsx";
import { AREA_IDS, AREAS, CRITERIA, CRITERION_IDS } from "../../src/shared/rubric.ts";

it("shows every area with its weight, and every criterion with its five levels", () => {
  const html = renderToStaticMarkup(<Rubric />);
  for (const area of AREA_IDS) {
    expect(html).toContain(AREAS[area].label);
    expect(html).toContain(`${AREAS[area].weight}%`);
  }
  for (const id of CRITERION_IDS) {
    const { label, levels } = CRITERIA[id];
    expect(html).toContain(`<summary>${label}</summary>`);
    for (const text of levels) expect(html).toContain(text);
  }
  expect(html.split("9–10 pont").length - 1).toBe(CRITERION_IDS.length);
});
