import type { Clip } from "./clip.ts";

export type UploadResult = "ok" | "unauthorized" | "limit" | "rejected" | "failed";

/** Uses XMLHttpRequest because fetch cannot report upload progress. */
export function uploadClip(
  clip: Clip,
  topicId: number | undefined,
  onProgress: (fraction: number) => void,
): Promise<UploadResult> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("PUT", `/api/attempts/${clip.id}`);
    request.setRequestHeader("content-type", clip.blob.type);
    request.setRequestHeader("x-video-seconds", clip.seconds.toFixed(1));
    if (topicId !== undefined) request.setRequestHeader("x-topic-id", String(topicId));
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    request.addEventListener("load", () => {
      if (request.status === 200 || request.status === 201) resolve("ok");
      else if (request.status === 401) resolve("unauthorized");
      else if (request.status === 429) resolve("limit");
      else if (request.status < 500) resolve("rejected");
      else resolve("failed");
    });
    request.addEventListener("error", () => resolve("failed"));
    request.addEventListener("abort", () => resolve("failed"));
    request.send(clip.blob);
  });
}
