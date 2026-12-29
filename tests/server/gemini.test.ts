import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { createAnalyzer } from "../../src/server/analysis/gemini.ts";
import { ANALYSIS, type FakeReply, startFakeGemini } from "./fake-gemini.ts";

async function setup(reply: FakeReply = {}, fileName = "video.mp4") {
  const gemini = await startFakeGemini(reply);
  const folder = mkdtempSync(join(tmpdir(), "gemini-"));
  onTestFinished(() => {
    gemini.close();
    rmSync(folder, { recursive: true, force: true });
  });
  const path = join(folder, fileName);
  writeFileSync(path, "video bytes");

  const analyze = createAnalyzer({
    apiKey: "test-key",
    model: "gemini-helium",
    baseUrl: gemini.url,
    pollMs: 1,
  });
  const interactions = () => gemini.requests.filter(({ path }) => path.includes("/interactions"));
  const deletions = () => gemini.requests.filter(({ method }) => method === "DELETE");
  return {
    gemini,
    interactions,
    deletions,
    run: (previousFocus: string | null = null) =>
      analyze({ path, topic: "A kertem", previousFocus }),
  };
}

const broken = (change: object) => JSON.stringify({ ...ANALYSIS, ...change });
const withClarity = (clarity: object) =>
  broken({
    criteria: { ...ANALYSIS.criteria, clarity: { ...ANALYSIS.criteria.clarity, ...clarity } },
  });

describe("createAnalyzer", () => {
  it("returns the checked analysis with the token usage", async () => {
    const { run } = await setup();
    expect(await run()).toEqual({
      analysis: ANALYSIS,
      usage: { inputTokens: 30_000, outputTokens: 3_500 },
    });
  });

  it("asks Google not to store the request, and sends the video, topic and schema", async () => {
    const { run, interactions } = await setup();
    await run();

    expect(interactions()).toHaveLength(1);
    const body = JSON.parse(interactions()[0]?.body ?? "");
    expect(body.store).toBe(false);
    expect(body.model).toBe("gemini-helium");
    expect(body.system_instruction).toContain("Szemkontaktus");
    expect(body.input[0]).toMatchObject({
      type: "video",
      uri: expect.stringContaining("files/abc"),
      processing: { type: "static", fps: 1 },
    });
    expect(body.input[1].text).toContain("A kertem");
    expect(body.response_format.schema.required).toContain("transcript");
  });

  it("uploads an iPhone MOV under the type Gemini knows", async () => {
    const { run, gemini } = await setup({}, "video.mov");
    await run();
    const start = gemini.requests.find(({ path }) => path.includes("/upload/"));
    expect(start?.body).toContain("video/mov");
  });

  it.each([6, null])(
    "drops a strength whose criterion scored %s, so weak work is not praised",
    async (score) => {
      const pace = { ...ANALYSIS.criteria.pace, score };
      const { run } = await setup({ text: broken({ criteria: { ...ANALYSIS.criteria, pace } }) });
      const { strengths } = (await run()).analysis;
      expect(strengths.map(({ criterion }) => criterion)).toEqual(["openingClosing"]);
    },
  );

  describe("the previous focus", () => {
    const review = { example: "1:10", comment: "Volt zárómondatod.", verdict: "achieved" };

    it("is sent along, and its review is returned", async () => {
      const { run, interactions } = await setup({ text: broken({ focusReview: review }) });
      expect((await run("Erős zárás")).analysis.focusReview).toEqual(review);
      const body = JSON.parse(interactions()[0]?.body ?? "");
      expect(body.input[1].text).toContain("„Erős zárás”");
      expect(body.response_format.schema.required).toContain("focusReview");
    });

    it("must be reviewed when there was one", async () => {
      const { run } = await setup({ text: broken({ focusReview: null }) });
      await expect(run("Erős zárás")).rejects.toThrow("Invalid answer: focusReview");
    });

    it("is neither asked for nor accepted when there was none", async () => {
      const { run, interactions } = await setup({ text: broken({ focusReview: review }) });
      expect((await run()).analysis.focusReview).toBeNull();
      const body = JSON.parse(interactions()[0]?.body ?? "");
      expect(body.response_format.schema.properties).not.toHaveProperty("focusReview");
      expect(body.input[1].text).not.toContain("fókusz");
    });
  });

  it("accepts an analysis without any strength", async () => {
    const { run } = await setup({ text: broken({ strengths: [] }) });
    expect((await run()).analysis.strengths).toEqual([]);
  });

  it("accepts a criterion that could not be assessed", async () => {
    const { run } = await setup({ text: withClarity({ score: null, example: null }) });
    expect((await run()).analysis.criteria.clarity.score).toBeNull();
  });

  it.each([
    ["is not JSON", "Sajnos nem sikerült"],
    ["is cut off", JSON.stringify(ANALYSIS).slice(0, -40)],
    ["has no transcript", broken({ transcript: " " })],
    ["misses a criterion", broken({ criteria: { clarity: ANALYSIS.criteria.clarity } })],
    ["has a score out of range", withClarity({ score: 11 })],
    ["has a score without an example", withClarity({ example: null })],
    ["has no list of strengths", broken({ strengths: undefined })],
    ["has one improvement", broken({ improvements: ANALYSIS.improvements.slice(1) })],
    ["has no focus", broken({ focus: undefined })],
  ])("fails when the answer %s, without repeating its text", async (_name, text) => {
    const { run, deletions } = await setup({ text });
    const error = await run().then(
      () => null,
      (reason: Error) => reason,
    );
    expect(error?.message).toMatch(/^Invalid answer/);
    expect(error?.message).not.toContain("Sajnos");
    expect(error?.cause).toBeUndefined();
    expect(deletions()).toHaveLength(1);
  });

  it("fails when the answer was stopped early, even if it looks complete", async () => {
    const { run, deletions } = await setup({ status: "incomplete" });
    await expect(run()).rejects.toThrow("Analysis ended as incomplete");
    expect(deletions()).toHaveLength(1);
  });

  it("sends a failed request only once, and still deletes the file", async () => {
    const { run, interactions, deletions } = await setup({ httpStatus: 503 });
    await expect(run()).rejects.toThrow();
    expect(interactions()).toHaveLength(1);
    expect(deletions()).toHaveLength(1);
  });

  it("deletes the file when Google cannot process it", async () => {
    const { run, interactions, deletions } = await setup({ fileState: "FAILED" });
    await expect(run()).rejects.toThrow("Video processing ended as FAILED");
    expect(interactions()).toHaveLength(0);
    expect(deletions()).toHaveLength(1);
  });

  it("keeps the result when only the deletion fails, and logs it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const { run } = await setup({ deleteStatus: 403 });
    expect((await run()).analysis).toEqual(ANALYSIS);
    expect(warn).toHaveBeenCalledOnce();
  });
});
