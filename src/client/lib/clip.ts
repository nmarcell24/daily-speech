import type { VideoProblem } from "../../shared/video.ts";

/** A video on the phone, waiting to be sent. The id stays the same across retries. */
export type Clip = { id: string; blob: Blob; seconds: number; interrupted: boolean };

export const PROBLEM_TEXT: Record<VideoProblem, string> = {
  "too-short":
    "Ez a videó 30 másodpercnél rövidebb. Ennyiből még nem lehet jól értékelni a beszédet.",
  "too-long": "Ez a videó hosszabb 2 percnél. Válassz rövidebbet, vagy vedd fel itt.",
  "too-large": "Ez a videó nagyobb 200 MB-nál. Vedd fel itt, úgy sokkal kisebb lesz.",
  "unsupported-type": "Ezt a fájltípust nem tudom fogadni. MP4, MOV vagy WebM videót válassz.",
};

export function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Rejects when the browser cannot read the file as a video. */
export function readDuration(file: Blob): Promise<number> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;

  return new Promise<number>((resolve, reject) => {
    const check = () => {
      if (Number.isFinite(video.duration)) resolve(video.duration);
      // Recorded WebM files only learn their length after seeking to the end.
      else video.currentTime = Number.MAX_SAFE_INTEGER;
    };
    video.addEventListener("loadedmetadata", check);
    video.addEventListener("durationchange", () => {
      if (Number.isFinite(video.duration)) resolve(video.duration);
    });
    video.addEventListener("error", () => reject(new Error("Unreadable video")));
    setTimeout(() => reject(new Error("Timed out reading the video")), 10_000);
    video.src = url;
  }).finally(() => {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  });
}
