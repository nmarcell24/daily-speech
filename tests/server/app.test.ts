import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../../src/server/config.ts";
import { createTestApp } from "./helpers.ts";

let clientDir: string;

beforeAll(async () => {
  clientDir = await mkdtemp(join(tmpdir(), "client-"));
  await writeFile(join(clientDir, "index.html"), "<title>client</title>");
  await writeFile(join(clientDir, "app.js"), "// script");
});

afterAll(() => rm(clientDir, { recursive: true }));

const build = () => createTestApp({ clientDir: relative(process.cwd(), clientDir) }).app;

describe("app", () => {
  it("reports that it is running", async () => {
    const response = await build().request("/healthz");
    expect(response.status).toBe(200);
  });

  it("serves client files", async () => {
    const response = await build().request("/app.js");
    expect(await response.text()).toBe("// script");
  });

  it("serves the client on unknown paths so that reloading a screen works", async () => {
    const response = await build().request("/elozmenyek");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("<title>client</title>");
  });

  it("only allows resources from its own origin", async () => {
    const response = await build().request("/healthz");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'self'");
  });
});

describe("loadConfig", () => {
  it("names the bad variables without leaking their values", () => {
    const load = () => loadConfig({ APP_PASSWORD_HASH: "plain-password", SESSION_SECRET: "short" });
    expect(load).toThrow("APP_PASSWORD_HASH, SESSION_SECRET");
    expect(load).not.toThrow(/plain-password|short/);
  });

  it("falls back to port 8080 and the model from the spec", () => {
    const config = loadConfig({
      APP_PASSWORD_HASH: "scrypt:a:b",
      SESSION_SECRET: "s".repeat(32),
      GEMINI_API_KEY: "key",
    });
    expect(config).toMatchObject({ port: 8080, gemini: { model: "gemini-helium" } });
  });
});
