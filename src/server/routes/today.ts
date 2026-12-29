import { Hono } from "hono";
import { budapestDay } from "../../shared/day.ts";
import type { TopicStore } from "../topics.ts";

export function todayRoutes({ topics, now }: { topics: TopicStore; now: () => number }) {
  const routes = new Hono();

  routes.get("/", (c) => c.json(topics.today(budapestDay(now()))));

  routes.post("/swap", (c) => {
    const topic = topics.swap(budapestDay(now()));
    return topic ? c.json(topic) : c.json({ error: "already-swapped" }, 409);
  });

  return routes;
}
