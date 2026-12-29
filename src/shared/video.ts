export const MIN_SECONDS = 30;
/** Recording stops here. */
export const TARGET_SECONDS = 120;
/** Existing videos may run slightly over. */
export const MAX_SECONDS = 130;
export const MAX_BYTES = 200 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

/** Returns null for unsupported types. Accepts codec parameters, such as "video/webm;codecs=vp8". */
export function videoExtension(contentType: string): string | null {
  const type = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  return EXTENSIONS[type] ?? null;
}

/** Some browsers leave the type of a picked file empty, so its extension is the fallback. */
export function videoType(file: { name: string; type: string }): string {
  if (videoExtension(file.type)) return file.type;
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  const match = Object.entries(EXTENSIONS).find(([, known]) => known === extension);
  return match?.[0] ?? file.type;
}

export type VideoProblem = "too-short" | "too-long" | "too-large" | "unsupported-type";

export function videoProblem(video: {
  contentType: string;
  seconds: number;
  bytes: number;
}): VideoProblem | null {
  if (!videoExtension(video.contentType)) return "unsupported-type";
  if (video.bytes > MAX_BYTES) return "too-large";
  if (video.seconds < MIN_SECONDS) return "too-short";
  if (video.seconds > MAX_SECONDS) return "too-long";
  return null;
}
