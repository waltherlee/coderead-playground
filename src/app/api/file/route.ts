import type { NextRequest } from "next/server";
import { errorResponse, getFileContent, json, makeGithub } from "@/lib/github";

export const dynamic = "force-dynamic";

const MAX_CHARS = 300_000;

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const owner = p.get("owner");
  const repo = p.get("repo");
  const path = p.get("path");
  const ref = p.get("ref");
  const { octokit, rate } = makeGithub(req);
  if (!owner || !repo || !path || !ref) return json({ error: "Missing parameters" }, rate, 400);
  try {
    const content = await getFileContent(octokit, owner, repo, path, ref);
    if (content.length > MAX_CHARS) return json({ error: "File is too large to preview." }, rate, 413);
    return json({ content }, rate);
  } catch (e) {
    return errorResponse(e, rate);
  }
}
