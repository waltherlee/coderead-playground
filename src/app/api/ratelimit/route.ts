import type { NextRequest } from "next/server";
import { errorResponse, json, makeGithub } from "@/lib/github";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { octokit, rate } = makeGithub(req);
  try {
    const { data } = await octokit.rest.rateLimit.get();
    const core = data.resources.core;
    rate.remaining = core.remaining;
    rate.limit = core.limit;
    rate.reset = core.reset;
    return json({ remaining: core.remaining, limit: core.limit, reset: core.reset }, rate);
  } catch (e) {
    return errorResponse(e, rate);
  }
}
