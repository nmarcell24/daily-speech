import { describe, expect, it } from "vitest";
import { MAX_BYTES, videoProblem, videoType } from "../../src/shared/video.ts";

describe("videoType", () => {
  it.each([
    ["the reported type when it is supported", "clip.bin", "video/mp4", "video/mp4"],
    ["the extension when the type is missing", "IMG_0042.MOV", "", "video/quicktime"],
    ["the extension when the type is generic", "a.webm", "application/octet-stream", "video/webm"],
    ["the reported type when neither is known", "notes.txt", "text/plain", "text/plain"],
  ])("uses %s", (_name, name, type, expected) => {
    expect(videoType({ name, type })).toBe(expected);
  });
});

describe("videoProblem", () => {
  const video = { contentType: "video/mp4", seconds: 90, bytes: 1000 };

  it.each([
    [{}, null],
    [{ seconds: 30 }, null],
    [{ seconds: 29.9 }, "too-short"],
    [{ seconds: 130 }, null],
    [{ seconds: 130.1 }, "too-long"],
    [{ bytes: MAX_BYTES }, null],
    [{ bytes: MAX_BYTES + 1 }, "too-large"],
    [{ contentType: "" }, "unsupported-type"],
  ])("%j gives %s", (change, problem) => {
    expect(videoProblem({ ...video, ...change })).toBe(problem);
  });
});
