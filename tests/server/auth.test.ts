import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/server/auth/password.ts";
import { createTestApp, PASSWORD } from "./helpers.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

function setup() {
  const clock = { now: Date.UTC(2027, 0, 1) };
  const { app } = createTestApp({ passwordHash, now: () => clock.now });

  const login = (password: unknown, address = "203.0.113.1") =>
    app.request("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json", "fly-client-ip": address },
      body: JSON.stringify({ password }),
    });

  const session = (cookie?: string) =>
    app.request("/api/session", { headers: cookie ? { cookie } : {} });

  return { app, clock, login, session };
}

const cookieOf = (response: Response) =>
  (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

describe("password hash", () => {
  it("accepts the right password and rejects a wrong one", async () => {
    expect(await verifyPassword(PASSWORD, passwordHash)).toBe(true);
    expect(await verifyPassword("rossz jelszó", passwordHash)).toBe(false);
  });

  it("is salted and does not contain the password", async () => {
    expect(await hashPassword(PASSWORD)).not.toBe(passwordHash);
    expect(passwordHash).not.toContain(PASSWORD);
  });

  it("accepts the same accented password typed on another keyboard", async () => {
    expect(await verifyPassword(PASSWORD.normalize("NFD"), passwordHash)).toBe(true);
  });
});

describe("login", () => {
  it("starts a session that only the server can read", async () => {
    const { login, session } = setup();
    const response = await login(PASSWORD);

    expect(response.status).toBe(204);
    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain("SameSite=Strict");
    expect((await session(cookieOf(response))).status).toBe(204);
  });

  it("rejects a wrong password without a cookie", async () => {
    const response = await setup().login("rossz jelszó");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "invalid_password" });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([undefined, "", 42, "x".repeat(201)])("rejects malformed input: %s", async (password) => {
    expect((await setup().login(password)).status).toBe(400);
  });

  it("rejects an oversized body", async () => {
    expect((await setup().login("x".repeat(10_000))).status).toBe(413);
  });
});

describe("login attempt limit", () => {
  it("blocks even the right password for 15 minutes after 5 failures", async () => {
    const { clock, login } = setup();
    for (let i = 0; i < 5; i++) expect((await login("rossz")).status).toBe(401);

    const blocked = await login(PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("900");

    clock.now += 15 * MINUTE;
    expect((await login(PASSWORD)).status).toBe(204);
  });

  it("cannot be bypassed with simultaneous attempts", async () => {
    const { login } = setup();
    const responses = await Promise.all(Array.from({ length: 12 }, () => login("rossz")));
    expect(responses.filter((response) => response.status === 401)).toHaveLength(5);
  });

  it("does not lock out the owner when someone else fails", async () => {
    const { login } = setup();
    for (let i = 0; i < 6; i++) await login("rossz", "198.51.100.9");
    expect((await login(PASSWORD, "203.0.113.1")).status).toBe(204);
  });

  it("starts counting again after a successful login", async () => {
    const { login } = setup();
    for (let i = 0; i < 4; i++) await login("rossz");
    await login(PASSWORD);
    expect((await login("rossz")).status).toBe(401);
    expect((await login(PASSWORD)).status).toBe(204);
  });
});

describe("session", () => {
  it("protects every API route except login", async () => {
    const { app } = setup();
    const routes = app.routes.filter(
      ({ method, path }) =>
        path.startsWith("/api/") &&
        method !== "ALL" &&
        !(method === "POST" && path === "/api/session"),
    );
    expect(routes.length).toBeGreaterThan(0);

    for (const { method, path } of [...routes, { method: "GET", path: "/api/unknown" }]) {
      const response = await app.request(path, { method });
      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });

  it("rejects a tampered cookie", async () => {
    const { login, session } = setup();
    const cookie = cookieOf(await login(PASSWORD));
    const [name, value = ""] = cookie.split("=");
    const extended = `${name}=${value.replace(/^\d/, "9")}`;
    expect(extended).not.toBe(cookie);
    expect((await session(extended)).status).toBe(401);
  });

  it("expires after 30 days on the server too", async () => {
    const { clock, login, session } = setup();
    const cookie = cookieOf(await login(PASSWORD));

    clock.now += 30 * DAY - MINUTE;
    expect((await session(cookie)).status).toBe(204);
    clock.now += 2 * MINUTE;
    expect((await session(cookie)).status).toBe(401);
  });

  it("ends when the password changes", async () => {
    const { login } = setup();
    const cookie = cookieOf(await login(PASSWORD));
    const { app: changed } = createTestApp({
      passwordHash: await hashPassword("új jelszó"),
      now: () => Date.UTC(2027, 0, 1),
    });
    const response = await changed.request("/api/session", { headers: { cookie } });
    expect(response.status).toBe(401);
  });

  it("clears the cookie on logout", async () => {
    const { app, login } = setup();
    const cookie = cookieOf(await login(PASSWORD));
    const response = await app.request("/api/session", { method: "DELETE", headers: { cookie } });
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
