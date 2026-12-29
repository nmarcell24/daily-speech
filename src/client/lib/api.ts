import type { AttemptDetails, AttemptSummary, Focus, Topic } from "../../shared/schemas.ts";

export type LoginResult =
  { status: "ok" | "wrong-password" | "failed" } | { status: "blocked"; minutes: number };

export async function hasSession(): Promise<boolean> {
  const response = await fetch("/api/session");
  if (response.ok) return true;
  if (response.status === 401) return false;
  throw new Error(`Unexpected status: ${response.status}`);
}

export async function login(password: string): Promise<LoginResult> {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
  }).catch(() => null);

  if (response?.ok) return { status: "ok" };
  if (response?.status === 401) return { status: "wrong-password" };
  if (response?.status === 429) {
    const seconds = Number(response.headers.get("retry-after"));
    return { status: "blocked", minutes: Math.max(1, Math.ceil(seconds / 60)) };
  }
  return { status: "failed" };
}

export async function logout(): Promise<void> {
  const response = await fetch("/api/session", { method: "DELETE" });
  // An expired session is as good as a logout.
  if (!response.ok && response.status !== 401) {
    throw new Error(`Unexpected status: ${response.status}`);
  }
}

/** Thrown when the session has expired. */
export class LoginNeededError extends Error {}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (response.status === 401) throw new LoginNeededError();
  if (!response.ok) throw new Error(`Unexpected status: ${response.status}`);
  return response.json();
}

/** From the latest finished analysis, or null before the first one. */
export const getFocus = () => getJson<Focus | null>("/api/focus");

export const getToday = () => getJson<Topic>("/api/today");

export async function swapTopic(): Promise<Topic> {
  const response = await fetch("/api/today/swap", { method: "POST" });
  if (response.status === 401) throw new LoginNeededError();
  // Already swapped, for example in another tab, so show the topic that is valid now.
  if (response.status === 409) return getToday();
  if (!response.ok) throw new Error(`Unexpected status: ${response.status}`);
  return response.json();
}

/** The newest first. */
export const listAttempts = () => getJson<AttemptSummary[]>("/api/attempts");

export const getAttempt = (id: string) => getJson<AttemptDetails>(`/api/attempts/${id}`);

export type RetryResult = "ok" | "unauthorized" | "limit" | "expired" | "failed";

export async function retryAttempt(id: string): Promise<RetryResult> {
  const response = await fetch(`/api/attempts/${id}/retry`, { method: "POST" }).catch(() => null);
  // 409 means that it is already running again, for example from another tab.
  if (response?.ok || response?.status === 409) return "ok";
  if (response?.status === 401) return "unauthorized";
  if (response?.status === 429) return "limit";
  if (response?.status === 410) return "expired";
  return "failed";
}

export async function deleteAttempt(id: string): Promise<void> {
  const response = await fetch(`/api/attempts/${id}`, { method: "DELETE" });
  if (response.status === 401) throw new LoginNeededError();
  // 404 means that it is already gone, for example from another tab.
  if (!response.ok && response.status !== 404) {
    throw new Error(`Unexpected status: ${response.status}`);
  }
}
