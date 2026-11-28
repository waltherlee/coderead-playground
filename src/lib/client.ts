import type { ChatRecord, ServerState } from "./types";

export interface Settings {
  githubToken?: string;
  provider?: "openai" | "anthropic";
  aiKey?: string;
}

const SETTINGS_KEY = "coderead:settings";

export function getSettings(): Settings {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(sessionStorage.getItem(SETTINGS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveSettings(settings: Settings) {
  sessionStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event("coderead:settings"));
}

export function authHeaders(): Record<string, string> {
  const s = getSettings();
  const headers: Record<string, string> = {};
  if (s.githubToken) headers["x-github-token"] = s.githubToken;
  if (s.aiKey) {
    headers["x-ai-key"] = s.aiKey;
    headers["x-ai-provider"] = s.provider ?? "openai";
  }
  return headers;
}

export interface RateInfo {
  remaining: number;
  limit: number;
  reset: number | null;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public resetAt?: string) {
    super(message);
  }
}

function publishRate(res: Response) {
  const remaining = res.headers.get("x-gh-remaining");
  const limit = res.headers.get("x-gh-limit");
  if (remaining === null || limit === null) return;
  const reset = res.headers.get("x-gh-reset");
  const detail: RateInfo = {
    remaining: Number(remaining),
    limit: Number(limit),
    reset: reset ? Number(reset) : null,
  };
  window.dispatchEvent(new CustomEvent("coderead:rate", { detail }));
}

export function saveState(patch: Partial<ServerState>) {
  apiFetch("/api/state", { method: "PUT", body: JSON.stringify(patch) }).catch((e) =>
    console.warn("Failed to save state", e),
  );
}

export function saveChat(patch: Partial<ChatRecord> & { id: string }) {
  apiFetch("/api/chats", { method: "PUT", body: JSON.stringify(patch) }).catch((e) =>
    console.warn("Failed to save chat", e),
  );
}

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...authHeaders(), ...init.headers },
  });
  publishRate(res);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? res.statusText, res.status, data.resetAt);
  return data as T;
}
