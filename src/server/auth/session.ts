import type { Context } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";

const COOKIE = "session";
const LIFETIME_SECONDS = 30 * 24 * 60 * 60;

type SessionOptions = { passwordHash: string; sessionSecret: string; now: () => number };

/** The cookie holds only a signed expiry time. There is a single user, so nothing else is needed. */
export function createSessions({ passwordHash, sessionSecret, now }: SessionOptions) {
  // Including the password hash ends every session when the password changes.
  const key = `${sessionSecret}.${passwordHash}`;

  return {
    async start(c: Context) {
      const expiresAt = now() + LIFETIME_SECONDS * 1000;
      await setSignedCookie(c, COOKIE, String(expiresAt), key, {
        prefix: "host",
        path: "/",
        httpOnly: true,
        secure: true,
        sameSite: "Strict",
        maxAge: LIFETIME_SECONDS,
      });
    },
    end(c: Context) {
      deleteCookie(c, COOKIE, { prefix: "host", path: "/", secure: true });
    },
    required: createMiddleware(async (c, next) => {
      const expiresAt = await getSignedCookie(c, key, COOKIE, "host");
      if (!expiresAt || Number(expiresAt) <= now()) return c.json({ error: "unauthorized" }, 401);
      await next();
    }),
  };
}
