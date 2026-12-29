import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { createLoginLimiter } from "../auth/login-limiter.ts";
import { verifyPassword } from "../auth/password.ts";
import type { createSessions } from "../auth/session.ts";

const loginSchema = z.object({ password: z.string().min(1).max(200) });

type SessionRouteOptions = {
  passwordHash: string;
  sessions: ReturnType<typeof createSessions>;
  now: () => number;
};

export function sessionRoutes({ passwordHash, sessions, now }: SessionRouteOptions) {
  const limiter = createLoginLimiter(now);
  const routes = new Hono();

  routes.post("/", bodyLimit({ maxSize: 4096 }), async (c) => {
    const body = loginSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: "invalid_input" }, 400);

    // Set by the Fly.io proxy; everyone shares one counter when it is absent.
    const address = c.req.header("fly-client-ip") ?? "unknown";
    const retryAfter = limiter.begin(address);
    if (retryAfter > 0) {
      c.header("Retry-After", String(retryAfter));
      return c.json({ error: "too_many_attempts" }, 429);
    }

    if (!(await verifyPassword(body.data.password, passwordHash))) {
      return c.json({ error: "invalid_password" }, 401);
    }

    limiter.succeed(address);
    await sessions.start(c);
    return c.body(null, 204);
  });

  routes.use(sessions.required);
  routes.get("/", (c) => c.body(null, 204));
  routes.delete("/", (c) => {
    sessions.end(c);
    return c.body(null, 204);
  });

  return routes;
}
