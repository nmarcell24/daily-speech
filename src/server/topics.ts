import { randomInt } from "node:crypto";
import type { Database } from "better-sqlite3";
import type { Topic } from "../shared/schemas.ts";
import TOPICS from "../shared/topics.hu.json" with { type: "json" };

export type TopicStore = ReturnType<typeof createTopicStore>;

export function createTopicStore(db: Database, list: readonly string[] = TOPICS) {
  const servedOn = db.prepare<[string], { id: number; text: string }>(
    "SELECT id, topic AS text FROM topics_served WHERE day = ? ORDER BY id",
  );
  const counts = db.prepare<[], { topic: string; count: number }>(
    "SELECT topic, count(*) AS count FROM topics_served GROUP BY topic",
  );
  const insert = db.prepare("INSERT INTO topics_served (day, topic) VALUES (?, ?)");
  const text = db.prepare<[number], string>("SELECT topic FROM topics_served WHERE id = ?").pluck();

  /** Picks from the topics served the fewest times, so none repeats before the list runs out. */
  function serve(day: string) {
    const served = new Map(counts.all().map(({ topic, count }) => [topic, count]));
    const timesServed = (topic: string) => served.get(topic) ?? 0;
    const fewest = Math.min(...list.map(timesServed));
    const candidates = list.filter((topic) => timesServed(topic) === fewest);
    insert.run(day, candidates[randomInt(candidates.length)]);
  }

  function today(day: string): Topic {
    if (servedOn.all(day).length === 0) serve(day);
    const served = servedOn.all(day);
    const latest = served.at(-1);
    if (!latest) throw new Error("No topic could be served");
    return { ...latest, canSwap: served.length === 1 };
  }

  return {
    today,
    /** Null when the topic of the day was already swapped. */
    swap(day: string): Topic | null {
      const count = servedOn.all(day).length;
      if (count > 1) return null;
      if (count === 1) serve(day);
      return today(day);
    },
    textOf: (id: number): string | null => text.get(id) ?? null,
  };
}
