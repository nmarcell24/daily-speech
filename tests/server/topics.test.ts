import { describe, expect, it, onTestFinished } from "vitest";
import { openDatabase } from "../../src/server/db/schema.ts";
import { createTopicStore } from "../../src/server/topics.ts";
import TOPICS from "../../src/shared/topics.hu.json" with { type: "json" };
import { createTestApp } from "./helpers.ts";

function createStore(list?: string[]) {
  const db = openDatabase(":memory:");
  onTestFinished(() => void db.close());
  return createTopicStore(db, list);
}

describe("the topic list", () => {
  it("has at least 120 different topics", () => {
    const different = new Set(TOPICS.map((topic) => topic.trim().toLocaleLowerCase("hu")));
    expect(different.size).toBe(TOPICS.length);
    expect(different.size).toBeGreaterThanOrEqual(120);
  });
});

describe("createTopicStore", () => {
  it("keeps the topic for the whole day", () => {
    const topics = createStore();
    const first = topics.today("2026-12-28");
    expect(TOPICS).toContain(first.text);
    for (let i = 0; i < 20; i++) expect(topics.today("2026-12-28")).toEqual(first);
  });

  it("swaps once a day, to another topic that then stays", () => {
    const topics = createStore(["a", "b", "c"]);
    const first = topics.today("2026-12-28");
    expect(first.canSwap).toBe(true);

    const second = topics.swap("2026-12-28");
    expect(second?.text).not.toBe(first.text);
    expect(second?.canSwap).toBe(false);
    expect(topics.swap("2026-12-28")).toBeNull();
    expect(topics.today("2026-12-28")).toEqual(second);
    expect(topics.today("2026-12-29").canSwap).toBe(true);
  });

  it("repeats nothing until the list runs out, swapped topics included", () => {
    const list = ["a", "b", "c", "d", "e", "f"];
    const topics = createStore(list);
    const round = (month: string) =>
      ["01", "02", "03"].flatMap((day) => [
        topics.today(`2026-${month}-${day}`).text,
        topics.swap(`2026-${month}-${day}`)?.text,
      ]);
    expect(round("01").toSorted()).toEqual(list);
    expect(round("02").toSorted()).toEqual(list);
  });

  it("does not use up the swap when midnight passed since the topic was shown", () => {
    const topics = createStore(["a", "b", "c"]);
    topics.today("2026-12-28");
    expect(topics.swap("2026-12-29")).toMatchObject({ canSwap: true });
  });

  it("finds the text of an earlier topic by its id", () => {
    const topics = createStore();
    const { id, text } = topics.today("2026-12-28");
    topics.today("2026-12-29");
    expect(topics.textOf(id)).toBe(text);
    expect(topics.textOf(999)).toBeNull();
  });
});

describe("/api/today", () => {
  it("changes at midnight in Budapest and allows one swap", async () => {
    const clock = { now: Date.parse("2026-12-28T22:59:59Z") };
    const { app, login } = createTestApp({ now: () => clock.now });
    const cookie = await login();
    const get = async () => (await app.request("/api/today", { headers: { cookie } })).json();
    const swap = () => app.request("/api/today/swap", { method: "POST", headers: { cookie } });

    const first = await get();
    const swapped = await (await swap()).json();
    expect(swapped).not.toEqual(first);
    expect((await swap()).status).toBe(409);
    expect(await get()).toEqual(swapped);

    clock.now += 1000;
    const next = await get();
    expect(next.id).not.toBe(swapped.id);
    expect(next.canSwap).toBe(true);
  });
});
