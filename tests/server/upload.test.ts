import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { deleteExpiredVideos } from "../../src/server/analysis/cleanup.ts";
import { createTestApp } from "./helpers.ts";

const HOUR = 60 * 60_000;

async function setup(options = {}) {
  const context = createTestApp(options);
  const cookie = await context.login();
  const upload = (
    id: string,
    { type = "video/mp4", seconds = "90", body = "video bytes" as BodyInit, headers = {} } = {},
  ) =>
    context.app.request(`/api/attempts/${id}`, {
      method: "PUT",
      headers: { cookie, "content-type": type, "x-video-seconds": seconds, ...headers },
      body,
      duplex: "half",
    } as RequestInit);
  return { ...context, cookie, upload };
}

describe("uploading a video", () => {
  it.each([
    ["video/mp4", "mp4"],
    ["video/quicktime", "mov"],
    ["video/webm;codecs=vp8,opus", "webm"],
  ])("stores %s and records the attempt", async (type, extension) => {
    const { upload, attempts, videoDir } = await setup();
    const id = randomUUID();

    const response = await upload(id, { type, seconds: "92.4" });

    expect(response.status).toBe(201);
    expect(readFileSync(join(videoDir, `${id}.${extension}`), "utf8")).toBe("video bytes");
    expect(attempts.get(id)).toMatchObject({ id, status: "analyzing", seconds: 92.4 });
  });

  it.each([
    ["too short", { seconds: "29.9" }, 422, "too-short"],
    ["too long", { seconds: "130.1" }, 422, "too-long"],
    ["without a length", { seconds: "" }, 400, "invalid_input"],
    ["of another type", { type: "text/html" }, 415, "unsupported-type"],
    ["announced as too large", { headers: { "content-length": "209715201" } }, 413, "too-large"],
  ])("rejects a video that is %s", async (_name, options, status, error) => {
    const { upload, attempts, videoDir } = await setup();
    const id = randomUUID();

    const response = await upload(id, options);

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(readdirSync(videoDir)).toEqual([]);
    expect(attempts.get(id)).toBeUndefined();
  });

  it("stops a video that turns out to be too large and leaves nothing behind", async () => {
    const { upload, attempts, videoDir } = await setup({ maxVideoBytes: 10 });
    const id = randomUUID();

    const response = await upload(id, { body: "more than ten bytes" });

    expect(response.status).toBe(413);
    expect(readdirSync(videoDir)).toEqual([]);
    expect(attempts.get(id)).toBeUndefined();
  });

  it("remembers the topic the video was made for", async () => {
    const { app, upload, attempts, cookie } = await setup();
    const today = await (await app.request("/api/today", { headers: { cookie } })).json();
    const [withTopic, without, unknown] = [randomUUID(), randomUUID(), randomUUID()];

    await upload(withTopic, { headers: { "x-topic-id": String(today.id) } });
    await upload(without);
    expect((await upload(unknown, { headers: { "x-topic-id": "999" } })).status).toBe(201);

    expect(attempts.get(withTopic)?.topic).toBe(today.text);
    expect(attempts.get(without)?.topic).toBeNull();
    expect(attempts.get(unknown)?.topic).toBeNull();
  });

  it("rejects an empty video", async () => {
    const { upload, videoDir } = await setup();
    expect((await upload(randomUUID(), { body: "" })).status).toBe(400);
    expect(readdirSync(videoDir)).toEqual([]);
  });

  it("only accepts UUIDs, so the id cannot point outside the folder", async () => {
    const { upload } = await setup();
    expect((await upload("..%2F..%2Fapp")).status).toBe(400);
  });

  it("accepts a resend of the same recording without creating a second attempt", async () => {
    const { upload, attempts, videoDir } = await setup();
    const id = randomUUID();
    await upload(id);

    expect((await upload(id)).status).toBe(200);
    expect(attempts.count()).toBe(1);
    expect(readdirSync(videoDir)).toHaveLength(1);
  });

  it("leaves nothing behind when the connection drops, and accepts the retry", async () => {
    const { app, upload, attempts, videoDir, cookie } = await setup();
    const server = serve({ fetch: app.fetch, port: 0 });
    onTestFinished(() => void server.close());
    await vi.waitFor(() => expect(server.address()).not.toBeNull());
    const id = randomUUID();

    const connection = request({
      port: (server.address() as AddressInfo).port,
      path: `/api/attempts/${id}`,
      method: "PUT",
      headers: {
        cookie,
        "content-type": "video/mp4",
        "x-video-seconds": "90",
        "content-length": 1_000_000,
      },
    });
    connection.on("error", () => {});
    connection.write("first part");
    await vi.waitFor(() => expect(readdirSync(videoDir)).toHaveLength(1));
    connection.destroy();

    await vi.waitFor(() => expect(readdirSync(videoDir)).toEqual([]));
    expect(attempts.get(id)).toBeUndefined();
    expect((await upload(id)).status).toBe(201);
  });
});

describe("deleteExpiredVideos", () => {
  it("deletes videos early enough that an hourly run never keeps one for over 24 hours", () => {
    const { videoDir } = createTestApp();
    const now = Date.now();
    for (const [name, age] of [
      ["old.mp4", 23 * HOUR + 1000],
      ["new.mp4", 22 * HOUR],
    ] as const) {
      writeFileSync(join(videoDir, name), "x");
      utimesSync(join(videoDir, name), new Date(now - age), new Date(now - age));
    }

    deleteExpiredVideos(videoDir, now);

    expect(readdirSync(videoDir)).toEqual(["new.mp4"]);
  });
});
