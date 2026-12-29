import { describe, expect, it } from "vitest";
import { budapestDay } from "../../src/shared/day.ts";

describe("budapestDay", () => {
  it.each([
    ["just before midnight in winter", "2026-12-28T22:59:59Z", "2026-12-28"],
    ["at midnight in winter", "2026-12-28T23:00:00Z", "2026-12-29"],
    ["just before midnight in summer", "2026-07-01T21:59:59Z", "2026-07-01"],
    ["at midnight in summer", "2026-07-01T22:00:00Z", "2026-07-02"],
    ["on the day the clocks go forward", "2026-03-29T21:59:59Z", "2026-03-29"],
    ["on the day the clocks go back", "2026-10-25T22:59:59Z", "2026-10-25"],
  ])("changes the day correctly %s", (_name, time, day) => {
    expect(budapestDay(Date.parse(time))).toBe(day);
  });
});
