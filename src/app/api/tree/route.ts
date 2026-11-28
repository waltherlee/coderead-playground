import type { NextRequest } from "next/server";
import { errorResponse, getSnapshot, json, makeGithub } from "@/lib/github";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const owner = p.get("owner");
  const repo = p.get("repo");
  const sha = p.get("sha");
  const { octokit, rate } = makeGithub(req);
  if (!owner || !repo || !sha) return json({ error: "Missing parameters" }, rate, 400);
  try {
    const snap = await getSnapshot(octokit, owner, repo, sha);
    return json({ paths: snap.files.map((f) => f.path) }, rate);
  } catch (e) {
    return errorResponse(e, rate);
  }
}
