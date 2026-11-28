import { Octokit } from "@octokit/rest";
import { NextResponse } from "next/server";

const TTL_MS = 15 * 60 * 1000;

interface Entry {
  exp: number;
  val: unknown;
}
const g = globalThis as unknown as { __crCache?: Map<string, Entry> };
const cache = (g.__crCache ??= new Map<string, Entry>());

export async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.val as T;
  const val = await fn();
  cache.set(key, { exp: Date.now() + TTL_MS, val });
  if (cache.size > 500) {
    const now = Date.now();
    for (const [k, v] of cache) if (v.exp < now) cache.delete(k);
  }
  return val;
}

export interface RateState {
  remaining: number | null;
  limit: number | null;
  reset: number | null;
}

export function makeGithub(req: Request) {
  const token = req.headers.get("x-github-token") || process.env.GITHUB_TOKEN || undefined;
  const rate: RateState = { remaining: null, limit: null, reset: null };
  const octokit = new Octokit({ auth: token, userAgent: "coderead" });
  octokit.hook.after("request", (response, options) => {
    if (String(options.url).includes("/search/")) return;
    const h = response.headers;
    if (h["x-ratelimit-remaining"] !== undefined) {
      rate.remaining = Number(h["x-ratelimit-remaining"]);
      rate.limit = Number(h["x-ratelimit-limit"]);
      rate.reset = Number(h["x-ratelimit-reset"]);
    }
  });
  return { octokit, rate };
}

export function rateHeaders(rate: RateState): Record<string, string> {
  if (rate.remaining === null) return {};
  return {
    "x-gh-remaining": String(rate.remaining),
    "x-gh-limit": String(rate.limit ?? ""),
    "x-gh-reset": String(rate.reset ?? ""),
  };
}

export function json(data: unknown, rate: RateState, status = 200) {
  return NextResponse.json(data, { status, headers: rateHeaders(rate) });
}

interface HttpError {
  status?: number;
  message?: string;
  response?: { headers?: Record<string, string | undefined> };
}

export function isRateLimited(e: unknown): boolean {
  const err = e as HttpError;
  return (
    (err?.status === 403 || err?.status === 429) &&
    (err.response?.headers?.["x-ratelimit-remaining"] === "0" || /rate limit/i.test(err.message ?? ""))
  );
}

export function errorResponse(e: unknown, rate: RateState) {
  const err = e as HttpError;
  if (isRateLimited(e)) {
    const reset = Number(err.response?.headers?.["x-ratelimit-reset"]);
    const resetAt = reset ? new Date(reset * 1000).toISOString() : undefined;
    const when = resetAt ? ` Resets at ${new Date(resetAt).toLocaleTimeString("en-US", { timeZone: "UTC" })} UTC.` : "";
    const limited = { ...rate, remaining: 0 };
    return NextResponse.json(
      { error: `GitHub API rate limit reached.${when} Add a token in Settings for a higher limit.`, rateLimited: true, resetAt },
      { status: 429, headers: rateHeaders(limited) },
    );
  }
  if (err?.status === 401) {
    return json({ error: "GitHub rejected the token. Check GITHUB_TOKEN or the token in Settings." }, rate, 401);
  }
  if (err?.status === 404) return json({ error: "Not found on GitHub." }, rate, 404);
  console.error(e);
  return json({ error: err?.message ?? "Unexpected server error" }, rate, err?.status && err.status >= 400 ? err.status : 500);
}

export interface TreeSnapshot {
  sha: string;
  files: { path: string; size: number }[];
}

const isSha = (s: string) => /^[0-9a-f]{40}$/i.test(s);

export function getSnapshot(octokit: Octokit, owner: string, repo: string, ref: string): Promise<TreeSnapshot> {
  return cached(`tree:${owner}/${repo}@${ref}`, async () => {
    const sha = isSha(ref) ? ref : (await octokit.rest.repos.getBranch({ owner, repo, branch: ref })).data.commit.sha;
    const tree = await octokit.rest.git.getTree({ owner, repo, tree_sha: sha, recursive: "1" });
    const files = tree.data.tree
      .filter((n) => n.type === "blob" && n.path)
      .map((n) => ({ path: n.path as string, size: n.size ?? 0 }));
    return { sha, files };
  });
}

export function getFileContent(octokit: Octokit, owner: string, repo: string, path: string, ref: string): Promise<string> {
  return cached(`file:${owner}/${repo}@${ref}:${path}`, async () => {
    const res = await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", {
      owner,
      repo,
      path,
      ref,
      mediaType: { format: "raw" },
    });
    return typeof res.data === "string" ? res.data : "";
  });
}
