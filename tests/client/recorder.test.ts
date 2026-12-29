import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cameraProblem, type Recording, record } from "../../src/client/lib/recorder.ts";

class FakeTrack extends EventTarget {}

class FakeRecorder extends EventTarget {
  static supported = ["video/mp4", "video/webm"];
  static isTypeSupported = (type: string) =>
    FakeRecorder.supported.includes(type.split(";")[0] ?? "");
  static last: FakeRecorder;
  state = "inactive";
  data = "x";
  mimeType: string;
  private frames = 0;
  private clock: ReturnType<typeof setInterval> | undefined;

  constructor(_stream: unknown, options: { mimeType?: string }) {
    super();
    this.mimeType = options.mimeType ?? "";
    FakeRecorder.last = this;
  }
  /** One piece of data per second. Like Safari, loses the picture after 14 seconds if unsliced. */
  start(timeslice?: number) {
    this.state = "recording";
    this.dispatchEvent(new Event("start"));
    this.clock = setInterval(() => {
      if (timeslice || this.frames < 14) this.frames++;
      if (timeslice) this.flush();
    }, 1000);
  }
  private flush() {
    const data = new Blob([this.data.repeat(this.frames)]);
    this.frames = 0;
    this.dispatchEvent(Object.assign(new Event("dataavailable"), { data }));
  }
  stop() {
    if (this.state === "inactive") throw new Error("InvalidStateError");
    this.state = "inactive";
    clearInterval(this.clock);
    this.flush();
    this.dispatchEvent(new Event("stop"));
  }
}

let page: EventTarget & { visibilityState: string };
let track: FakeTrack;
let finished: (Recording | null)[];

function start() {
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  return record(stream, (recording) => finished.push(recording));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("document", page);
  FakeRecorder.supported = ["video/mp4", "video/webm"];
  track = new FakeTrack();
  finished = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("record", () => {
  it("returns the recording with its length when stopped", () => {
    const recording = start();
    vi.advanceTimersByTime(75_000);
    recording.stop();

    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({ seconds: 75, interrupted: false });
    expect(finished[0]?.blob.type).toContain("video/mp4");
  });

  it("keeps the picture to the end of a long recording", () => {
    const recording = start();
    vi.advanceTimersByTime(64_000);
    recording.stop();
    expect(finished[0]?.blob.size).toBe(64);
  });

  it("stops by itself after two minutes", () => {
    start();
    vi.advanceTimersByTime(119_000);
    expect(finished).toHaveLength(0);
    vi.advanceTimersByTime(1_000);
    expect(finished[0]).toMatchObject({ seconds: 120, interrupted: false });
  });

  it("uses WebM where MP4 is not available", () => {
    FakeRecorder.supported = ["video/webm"];
    const recording = start();
    vi.advanceTimersByTime(5_000);
    recording.stop();
    expect(finished[0]?.blob.type).toContain("video/webm");
  });

  it.each([
    [
      "the page goes to the background",
      () => {
        page.visibilityState = "hidden";
        page.dispatchEvent(new Event("visibilitychange"));
      },
    ],
    ["a call takes the microphone", () => track.dispatchEvent(new Event("mute"))],
    ["the camera is taken away", () => track.dispatchEvent(new Event("ended"))],
  ])("keeps the part recorded so far when %s", (_name, interrupt) => {
    start();
    vi.advanceTimersByTime(40_000);
    interrupt();
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({ seconds: 40, interrupted: true });
  });

  it("finishes once even when several events arrive", () => {
    const recording = start();
    vi.advanceTimersByTime(5_000);
    track.dispatchEvent(new Event("mute"));
    track.dispatchEvent(new Event("ended"));
    recording.stop();
    vi.advanceTimersByTime(200_000);
    expect(finished).toHaveLength(1);
  });

  it("reports when nothing was recorded", () => {
    const recording = start();
    FakeRecorder.last.data = "";
    recording.stop();
    expect(finished).toEqual([null]);
  });
});

describe("cameraProblem", () => {
  it.each([
    ["NotAllowedError", "denied"],
    ["NotFoundError", "missing"],
    ["NotReadableError", "busy"],
    ["SomethingElse", "unknown"],
  ])("maps %s to %s", (name, problem) => {
    expect(cameraProblem(new DOMException("", name))).toBe(problem);
  });
});
