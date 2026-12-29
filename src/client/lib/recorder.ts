import { TARGET_SECONDS } from "../../shared/video.ts";

/**
 * Asking for data every second is required, not an optimisation. Without it, Safari writes
 * the MP4 in one go at the end and drops the picture after about 15 seconds.
 * https://bugs.webkit.org/show_bug.cgi?id=315091
 */
const TIMESLICE_MS = 1000;
const MIME_TYPES = ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"];

export type Recording = { blob: Blob; seconds: number; interrupted: boolean };

/**
 * Records until stop() is called, two minutes pass, or the phone takes the camera away.
 * Calls onFinish exactly once, with null when nothing usable was recorded.
 */
export function record(stream: MediaStream, onFinish: (recording: Recording | null) => void) {
  const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 1_500_000,
    audioBitsPerSecond: 128_000,
  });
  const chunks: Blob[] = [];
  const listeners = new AbortController();
  const { signal } = listeners;
  let startedAt = performance.now();
  let seconds = 0;
  let interrupted = false;

  function finish(wasInterrupted: boolean) {
    if (recorder.state === "inactive") return;
    seconds = (performance.now() - startedAt) / 1000;
    interrupted = wasInterrupted;
    recorder.stop();
  }
  const interrupt = () => finish(true);

  recorder.addEventListener("start", () => {
    startedAt = performance.now();
  });
  recorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  });
  recorder.addEventListener("stop", () => {
    clearTimeout(timer);
    listeners.abort();
    // The browser stopped by itself, before finish() was called.
    if (seconds === 0) {
      seconds = (performance.now() - startedAt) / 1000;
      interrupted = true;
    }
    const type = recorder.mimeType || mimeType || "video/mp4";
    onFinish(chunks.length > 0 ? { blob: new Blob(chunks, { type }), seconds, interrupted } : null);
  });

  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "hidden") interrupt();
    },
    { signal },
  );
  for (const track of stream.getTracks()) {
    // iOS mutes the tracks during a call and ends them when another app takes the camera.
    track.addEventListener("mute", interrupt, { signal });
    track.addEventListener("ended", interrupt, { signal });
  }

  const timer = setTimeout(() => finish(false), TARGET_SECONDS * 1000);
  recorder.start(TIMESLICE_MS);

  return { stop: () => finish(false) };
}

export type CameraProblem = "denied" | "missing" | "busy" | "unknown";

export function cameraProblem(error: unknown): CameraProblem {
  switch (error instanceof Error || error instanceof DOMException ? error.name : "") {
    case "NotAllowedError":
      return "denied";
    case "NotFoundError":
      return "missing";
    case "NotReadableError":
      return "busy";
    default:
      return "unknown";
  }
}

export function openCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
  });
}
