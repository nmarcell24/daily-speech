import { expect, it } from "vitest";
import { lampAt } from "../../src/client/lib/signal.ts";

it.each([
  [0, undefined],
  [59.9, undefined],
  [60, "green"],
  [89.9, "green"],
  [90, "amber"],
  [110, "red"],
  [120, "red"],
])("at %f seconds the lamp is %s", (seconds, colour) => {
  expect(lampAt(seconds)?.colour).toBe(colour);
});
