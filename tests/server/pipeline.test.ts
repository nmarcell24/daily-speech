import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Analyze } from "../../src/server/analysis/gemini.ts";
import { createPipeline, scoresOf } from "../../src/server/analysis/pipeline.ts";
import { RUBRIC_VERSION } from "../../src/shared/rubric.ts";
import { ANALYSIS } from "./fake-gemini.ts";
import { createTestApp } from "./helpers.ts";

const USAGE = { inputTokens: 1, outputTokens: 1 };
const succeed: Analyze = async () => ({ analysis: ANALYSIS, usage: USAGE });
const failWith =
  (message: string): Analyze =>
  async () => {
    throw new Error(message);
  };

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
  return () => errors.mockRestore();
});

async function setup(first: Analyze = succeed) {
  const clock = { now: Date.parse("2026-12-28T12:00:00Z") };
  const analyze = vi.fn(first);
  const context = createTestApp({ now: () => clock.now }, analyze);
  const cookie = await context.login();
  const call = (method: string, path: string, headers = {}, body?: string) =>
    context.app.request(`/api/attempts${path && `/${path}`}`, {
      method,
      headers: { cookie, ...headers },
      body,
    });
  const upload = (id: string) =>
    call("PUT", id, { "content-type": "video/mp4", "x-video-seconds": "60" }, "video bytes");
  const settled = (id: string, status: "done" | "failed") =>
    vi.waitFor(() => expect(context.attempts.get(id)?.status).toBe(status));
  /** What the next start of the server does with the same database and folder. */
  const restart = (next: Analyze) => {
    const pipeline = createPipeline({
      attempts: context.attempts,
      videoDir: context.videoDir,
      analyze: next,
      model: "test-model",
      now: () => clock.now,
      retryDelayMs: 0,
    });
    pipeline.resume();
  };
  return { ...context, cookie, clock, analyze, call, upload, settled, restart };
}

describe("analysing an uploaded video", () => {
  it("runs by itself after the upload, stores the result and deletes the video", async () => {
    const { upload, settled, call, videoDir } = await setup();
    const id = randomUUID();

    expect((await upload(id)).status).toBe(201);
    await settled(id, "done");

    expect(readdirSync(videoDir)).toEqual([]);
    const attempt = await (await call("GET", id)).json();
    expect(attempt).toMatchObject({ id, status: "done", seconds: 60 });
    expect(attempt.result).toEqual({
      ...ANALYSIS,
      metrics: { wordsPerMinute: 6, fillers: { total: 1, words: [{ word: "hát", count: 1 }] } },
      scores: { total: 70, areas: { content: 70, delivery: 70, nonverbal: 70 } },
      model: "test-model",
      rubricVersion: RUBRIC_VERSION,
    });
  });

  it("answers the upload without waiting for the analysis", async () => {
    const { upload, call } = await setup(() => new Promise(() => {}));
    const id = randomUUID();
    expect((await upload(id)).status).toBe(201);
    expect(await (await call("GET", id)).json()).toMatchObject({
      status: "analyzing",
      result: null,
    });
  });

  it("tells the AI the topic and sends it along with the result", async () => {
    const { app, cookie, settled, analyze, call } = await setup();
    const today = await (await app.request("/api/today", { headers: { cookie } })).json();
    const id = randomUUID();
    const headers = {
      "content-type": "video/mp4",
      "x-video-seconds": "60",
      "x-topic-id": today.id,
    };

    await call("PUT", id, headers, "video bytes");
    await settled(id, "done");

    expect(analyze.mock.calls[0]?.[0].topic).toBe(today.text);
    expect((await (await call("GET", id)).json()).topic).toBe(today.text);
  });

  it("tries once more by itself after an error", async () => {
    const { upload, settled, analyze } = await setup();
    analyze.mockImplementationOnce(failWith("busy"));
    const id = randomUUID();

    await upload(id);

    await settled(id, "done");
    expect(analyze).toHaveBeenCalledTimes(2);
  });

  it("fails after the second error, shows no result and keeps the video", async () => {
    const { upload, settled, analyze, call, videoDir } = await setup(failWith("busy"));
    const id = randomUUID();

    await upload(id);

    await settled(id, "failed");
    expect(analyze).toHaveBeenCalledTimes(2);
    expect(await (await call("GET", id)).json()).toMatchObject({ status: "failed", result: null });
    expect(readdirSync(videoDir)).toEqual([`${id}.mp4`]);
  });

  it("does not log the message of an unknown error, which could quote the transcript", async () => {
    const { upload, settled } = await setup(failWith("private words"));
    const id = randomUUID();
    await upload(id);
    await settled(id, "failed");
    expect(errors).toHaveBeenCalled();
    expect(JSON.stringify(errors.mock.calls)).not.toContain("private words");
  });
});

describe("comparing with earlier attempts", () => {
  const scored = (score: number): Awaited<ReturnType<Analyze>> => {
    const criteria = Object.entries(ANALYSIS.criteria).map(([id, value]) => [
      id,
      { ...value, score },
    ]);
    return { analysis: { ...ANALYSIS, criteria: Object.fromEntries(criteria) }, usage: USAGE };
  };

  it("gives the total of the last comparable attempt before it", async () => {
    const { upload, settled, analyze, call, clock } = await setup();
    const ids = [randomUUID(), randomUUID(), randomUUID()] as const;
    const scores = [5, null, 8] as const;
    for (const [i, id] of ids.entries()) {
      clock.now += 1000;
      const score = scores[i];
      if (score) analyze.mockResolvedValueOnce(scored(score));
      else analyze.mockImplementationOnce(failWith("a")).mockImplementationOnce(failWith("b"));
      await upload(id);
      await settled(id, score ? "done" : "failed");
    }

    expect(await (await call("GET", ids[0])).json()).toMatchObject({
      previousTotal: null,
      improved: [],
    });
    expect(await (await call("GET", ids[2])).json()).toMatchObject({
      previousTotal: 50,
      improved: expect.arrayContaining([{ criterion: "pace", from: 5, to: 8 }]),
    });
  });

  it("ignores attempts scored by another model", async () => {
    const { upload, settled, attempts, call, clock } = await setup();
    const [first, second] = [randomUUID(), randomUUID()];
    await upload(first);
    await settled(first, "done");
    const result = attempts.get(first)?.result;
    if (result) attempts.finish(first, { ...result, model: "older-model" });
    clock.now += 1000;
    await upload(second);
    await settled(second, "done");
    expect(await (await call("GET", second)).json()).toMatchObject({ previousTotal: null });
  });
});

describe("carrying the focus over", () => {
  const review = { example: "1:10", comment: "Volt zárómondatod.", verdict: "partly" } as const;

  it("shows the latest focus, and has the next video reviewed against it", async () => {
    const { app, cookie, upload, settled, analyze, call, clock } = await setup();
    const focus = async () => (await app.request("/api/focus", { headers: { cookie } })).json();
    expect(await focus()).toBeNull();

    const [first, second] = [randomUUID(), randomUUID()];
    await upload(first);
    await settled(first, "done");
    expect(await focus()).toEqual(ANALYSIS.focus);
    expect(analyze.mock.calls[0]?.[0].previousFocus).toBeNull();
    expect((await (await call("GET", first)).json()).result.focusReview).toBeNull();

    clock.now += 1000;
    const next = { ...ANALYSIS, focusReview: review, focus: { ...ANALYSIS.focus, title: "Tempó" } };
    analyze.mockResolvedValueOnce({ analysis: next, usage: USAGE });
    await upload(second);
    await settled(second, "done");

    expect(analyze.mock.calls[1]?.[0].previousFocus).toBe(ANALYSIS.focus.title);
    expect((await (await call("GET", second)).json()).result.focusReview).toEqual({
      ...review,
      title: ANALYSIS.focus.title,
    });
    expect((await focus()).title).toBe("Tempó");
  });

  it("skips a failed attempt in between", async () => {
    const { upload, settled, analyze, clock } = await setup();
    const ids = [randomUUID(), randomUUID(), randomUUID()] as const;
    await upload(ids[0]);
    await settled(ids[0], "done");
    clock.now += 1000;
    analyze.mockImplementationOnce(failWith("a")).mockImplementationOnce(failWith("b"));
    await upload(ids[1]);
    await settled(ids[1], "failed");
    clock.now += 1000;
    await upload(ids[2]);
    await settled(ids[2], "done");
    expect(analyze.mock.lastCall?.[0].previousFocus).toBe(ANALYSIS.focus.title);
  });
});

describe("listing attempts", () => {
  it("gives a summary of each, the newest first, without the transcript", async () => {
    const { upload, settled, analyze, call, clock, videoDir } = await setup();
    const [done, failed] = [randomUUID(), randomUUID()];
    await upload(done);
    await settled(done, "done");
    analyze.mockImplementation(failWith("busy"));
    clock.now += 1000;
    await upload(failed);
    await settled(failed, "failed");

    const list = async () => (await call("GET", "")).json();
    expect(await list()).toEqual([
      {
        id: failed,
        createdAt: clock.now,
        status: "failed",
        topic: null,
        canRetry: true,
        scores: null,
        scale: null,
      },
      {
        id: done,
        createdAt: clock.now - 1000,
        status: "done",
        topic: null,
        canRetry: false,
        scores: scoresOf(ANALYSIS),
        scale: "test-model/1",
      },
    ]);

    rmSync(join(videoDir, `${failed}.mp4`));
    expect((await list())[0]).toMatchObject({ canRetry: false });
  });
});

describe("retrying a failed analysis", () => {
  it("analyses the kept video again", async () => {
    const { upload, settled, analyze, call, videoDir } = await setup(failWith("busy"));
    const id = randomUUID();
    await upload(id);
    await settled(id, "failed");

    analyze.mockImplementation(succeed);
    expect((await call("POST", `${id}/retry`)).status).toBe(202);

    await settled(id, "done");
    expect(readdirSync(videoDir)).toEqual([]);
  });

  it("is refused once the video has expired", async () => {
    const { upload, settled, call, videoDir } = await setup(failWith("busy"));
    const id = randomUUID();
    await upload(id);
    await settled(id, "failed");
    rmSync(join(videoDir, `${id}.mp4`));

    const response = await call("POST", `${id}/retry`);
    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: "video-expired" });
  });

  it("is refused for a finished or an unknown attempt", async () => {
    const { upload, settled, call } = await setup();
    const id = randomUUID();
    await upload(id);
    await settled(id, "done");
    expect((await call("POST", `${id}/retry`)).status).toBe(409);
    expect((await call("POST", `${randomUUID()}/retry`)).status).toBe(404);
    expect((await call("GET", randomUUID())).status).toBe(404);
  });
});

describe("deleting an attempt", () => {
  it("removes it from the list, the focus and the comparison with later ones", async () => {
    const { app, cookie, upload, settled, call, clock } = await setup();
    const [first, second] = [randomUUID(), randomUUID()];
    await upload(first);
    await settled(first, "done");
    clock.now += 1000;
    await upload(second);
    await settled(second, "done");
    expect(await (await call("GET", second)).json()).toMatchObject({ previousTotal: 70 });

    expect((await call("DELETE", first)).status).toBe(204);

    const list = await (await call("GET", "")).json();
    expect(list.map(({ id }: { id: string }) => id)).toEqual([second]);
    expect((await call("GET", first)).status).toBe(404);
    expect(await (await call("GET", second)).json()).toMatchObject({ previousTotal: null });

    await call("DELETE", second);
    expect(await (await app.request("/api/focus", { headers: { cookie } })).json()).toBeNull();
  });

  it("deletes the kept video of a failed one too", async () => {
    const { upload, settled, call, videoDir } = await setup(failWith("busy"));
    const id = randomUUID();
    await upload(id);
    await settled(id, "failed");
    expect(readdirSync(videoDir)).toHaveLength(1);

    expect((await call("DELETE", id)).status).toBe(204);
    expect(readdirSync(videoDir)).toEqual([]);
  });

  it("is refused while the analysis runs, for an unknown one, and without login", async () => {
    const { app, upload, call, attempts } = await setup(() => new Promise(() => {}));
    const id = randomUUID();
    await upload(id);

    expect((await call("DELETE", id)).status).toBe(409);
    expect((await call("DELETE", randomUUID())).status).toBe(404);
    expect((await app.request(`/api/attempts/${id}`, { method: "DELETE" })).status).toBe(401);
    expect(attempts.get(id)).toBeDefined();
  });

  it("does not give back an analysis from the daily limit", async () => {
    const { upload, settled, call } = await setup();
    const ids = Array.from({ length: 10 }, () => randomUUID());
    for (const id of ids) await upload(id);
    for (const id of ids) {
      await settled(id, "done");
      await call("DELETE", id);
    }
    expect((await upload(randomUUID())).status).toBe(429);
  });
});

describe("the daily limit", () => {
  it("refuses the 11th analysis until midnight in Budapest, retries included", async () => {
    const { upload, settled, analyze, call, clock, videoDir } = await setup(failWith("busy"));
    const failed = randomUUID();
    await upload(failed);
    await settled(failed, "failed");
    analyze.mockImplementation(succeed);
    for (let i = 0; i < 9; i++) expect((await upload(randomUUID())).status).toBe(201);

    const refused = randomUUID();
    const response = await upload(refused);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "daily-limit" });
    expect((await call("GET", refused)).status).toBe(404);
    expect(existsSync(join(videoDir, `${refused}.mp4`))).toBe(false);
    expect((await call("POST", `${failed}/retry`)).status).toBe(429);

    clock.now = Date.parse("2026-12-28T22:59:59Z");
    expect((await upload(refused)).status).toBe(429);
    clock.now = Date.parse("2026-12-28T23:00:00Z");
    expect((await upload(refused)).status).toBe(201);
  });

  it("still confirms a video that had already arrived", async () => {
    const { upload } = await setup();
    const ids = Array.from({ length: 10 }, () => randomUUID());
    for (const id of ids) await upload(id);
    expect((await upload(ids[0] ?? "")).status).toBe(200);
  });
});

describe("restarting the server", () => {
  const interrupted: Analyze = () => new Promise(() => {});

  it("continues an interrupted analysis", async () => {
    const { upload, settled, restart, videoDir } = await setup(interrupted);
    const id = randomUUID();
    await upload(id);

    restart(succeed);

    await settled(id, "done");
    expect(readdirSync(videoDir)).toEqual([]);
  });

  it("gives up when the analysis was interrupted twice, so that a crash cannot repeat", async () => {
    const { upload, settled, restart, attempts } = await setup(interrupted);
    const id = randomUUID();
    await upload(id);
    restart(interrupted);
    await vi.waitFor(() => expect(attempts.get(id)?.tries).toBe(2));
    const third = vi.fn(succeed);

    restart(third);

    await settled(id, "failed");
    expect(third).not.toHaveBeenCalled();
  });

  it("fails an interrupted analysis whose video is gone", async () => {
    const { upload, settled, restart, videoDir } = await setup(interrupted);
    const id = randomUUID();
    await upload(id);
    rmSync(join(videoDir, `${id}.mp4`));
    const analyze = vi.fn(succeed);

    restart(analyze);

    await settled(id, "failed");
    expect(analyze).not.toHaveBeenCalled();
  });

  it("deletes files that no attempt needs, and keeps those of failed ones", async () => {
    const { upload, settled, restart, videoDir } = await setup(failWith("busy"));
    const id = randomUUID();
    await upload(id);
    await settled(id, "failed");
    writeFileSync(join(videoDir, "finished.mp4"), "x");
    writeFileSync(join(videoDir, "cut-off.part"), "x");

    restart(succeed);

    expect(readdirSync(videoDir)).toEqual([`${id}.mp4`]);
  });
});
