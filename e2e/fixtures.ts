import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test as base } from "@playwright/test";
import { hashPassword } from "../src/server/auth/password.ts";
import {
  type FakeReply,
  type RecordedRequest,
  startFakeGemini,
} from "../tests/server/fake-gemini.ts";

import { startCookieProxy } from "./cookie-proxy.ts";

export const PASSWORD = "helyes jelszó";

type Server = {
  url: string;
  /** Change it during a test to decide what the fake Gemini answers next. */
  reply: FakeReply;
  /** What the server sent to the fake Gemini. */
  requests: RecordedRequest[];
};

async function freePort(): Promise<number> {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  probe.close();
  await once(probe, "close");
  if (!address || typeof address === "string") throw new Error("No free port");
  return address.port;
}

async function untilListening(server: ChildProcess) {
  let output = "";
  await new Promise<void>((resolve, reject) => {
    const read = (chunk: Buffer) => {
      output += chunk;
      if (output.includes("Listening on")) resolve();
    };
    server.stdout?.on("data", read);
    server.stderr?.on("data", read);
    server.once("exit", () => reject(new Error(`The server did not start: ${output}`)));
  });
}

/** Playwright's WebKit cannot open any video on Windows, so the length comes from here. */
function replaceMissingVideoSupport() {
  Object.defineProperties(HTMLMediaElement.prototype, {
    duration: { get: () => 40 },
    src: {
      set(this: HTMLMediaElement) {
        setTimeout(() => this.dispatchEvent(new Event("loadedmetadata")));
      },
    },
  });
}

/** The real server with an empty database, talking to a fake Gemini. Never reads .env. */
export const test = base.extend<{ server: Server }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured argument
  server: async ({}, use) => {
    const dataDir = await mkdtemp(join(tmpdir(), "e2e-"));
    const reply: FakeReply = {};
    const gemini = await startFakeGemini(reply);
    const port = await freePort();
    const server = spawn(process.execPath, ["src/server/index.ts"], {
      env: {
        ...process.env,
        APP_PASSWORD_HASH: await hashPassword(PASSWORD),
        SESSION_SECRET: "s".repeat(32),
        GEMINI_API_KEY: "fake",
        GEMINI_MODEL: "test-model",
        GOOGLE_GEMINI_BASE_URL: gemini.url,
        DATA_DIR: dataDir,
        PORT: String(port),
      },
    });
    try {
      await untilListening(server);
      await use({ url: `http://localhost:${port}`, reply, requests: gemini.requests });
    } finally {
      if (server.exitCode === null) {
        server.kill();
        await once(server, "exit");
      }
      gemini.close();
      await rm(dataDir, { recursive: true, force: true, maxRetries: 5 });
    }
  },
  page: async ({ page, browserName }, use) => {
    if (browserName === "webkit") await page.addInitScript(replaceMissingVideoSupport);
    await use(page);
  },
  baseURL: async ({ server, browserName }, use) => {
    if (browserName !== "webkit") return use(server.url);
    const proxy = await startCookieProxy(server.url);
    await use(proxy.url);
    proxy.close();
  },
});

export { expect } from "@playwright/test";
