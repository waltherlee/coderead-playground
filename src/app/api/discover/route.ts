import type { NextRequest } from "next/server";
import { resolveModel } from "@/lib/ai";
import { curate, fallbackCuration, type Candidate } from "@/lib/curate";
import { errorResponse, getFileContent, getSnapshot, isRateLimited, json, makeGithub } from "@/lib/github";
import { analyze, classify, fitScore, isGenerated } from "@/lib/heuristics";
import { LANGUAGES } from "@/lib/languages";
import { COMPLEXITIES, type CuratedFile, type DiscoverRequest, type DiscoverResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const EXCLUDED_DIRS =
  /(^|\/)(tests?|__tests__|specs?|mocks?|__mocks__|examples?|vendor|vendored|third_party|node_modules|dist|build|target|generated|fixtures|testdata|benches|bench|docs?|e2e)(\/|$)/i;
const EXCLUDED_FILES = /(test|spec|mock|\.generated\.|\.pb\.|_pb2|\.d\.ts$|\.min\.|_gen\.|generated)/i;

const SIZE_BAND = {
  Beginner: [600, 7000],
  Intermediate: [3000, 15000],
  Advanced: [8000, 45000],
} as const;

const MAX_REPOS = 5;
const MAX_FILES = 12;
const FILES_PER_REPO = 4;

const shuffle = <T,>(xs: T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

interface Scored extends Candidate {
  owner: string;
  repo: string;
  stars: number;
  sha: string;
  loc: number;
  fit: number;
}

export async function POST(req: NextRequest) {
  const { language, complexity, topic } = (await req.json()) as DiscoverRequest;
  const lang = LANGUAGES.find((l) => l.name === language);
  if (!lang || !COMPLEXITIES.includes(complexity)) {
    return Response.json({ error: "Invalid language or complexity" }, { status: 400 });
  }

  const { octokit, rate } = makeGithub(req);
  try {
    const q = [
      "stars:>500",
      `language:"${lang.name}"`,
      "fork:false",
      "archived:false",
      "pushed:>2025-01-01",
      topic?.trim() ? `${topic.trim()} in:name,description,topics` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const sorts = ["stars", "updated", undefined] as const;
    const sort = sorts[Math.floor(Math.random() * sorts.length)];
    const page = 1 + Math.floor(Math.random() * 3);
    const search = async (p: number) =>
      (await octokit.rest.search.repos({ q, sort, order: "desc", per_page: 30, page: p })).data.items;
    let repos = await search(page);
    if (!repos.length && page > 1) repos = await search(1);
    repos = shuffle(repos.filter((r) => !r.fork && !r.archived));

    if (!repos.length) {
      return json({ error: "No repositories matched those filters. Try a different topic." }, rate, 404);
    }

    const [minSize, maxSize] = SIZE_BAND[complexity];
    const scored: Scored[] = [];
    let filesScanned = 0;
    let reposScanned = 0;

    for (const r of repos) {
      const enough = filesScanned >= MAX_FILES && scored.filter((s) => s.fit > 0).length >= 3;
      if (enough || reposScanned >= MAX_REPOS) break;
      const [owner, repo] = r.full_name.split("/");
      try {
        const snap = await getSnapshot(octokit, owner, repo, r.default_branch);
        reposScanned++;
        const candidates = snap.files.filter(
          (f) =>
            lang.extensions.some((e) => f.path.toLowerCase().endsWith(e)) &&
            !EXCLUDED_DIRS.test(f.path) &&
            !EXCLUDED_FILES.test(f.path.split("/").pop()!) &&
            f.size >= minSize &&
            f.size <= maxSize,
        );
        const picks = shuffle(candidates).slice(0, Math.min(FILES_PER_REPO, MAX_FILES - filesScanned));
        const contents = await Promise.all(
          picks.map((p) => getFileContent(octokit, owner, repo, p.path, snap.sha).catch(() => null)),
        );
        picks.forEach((p, i) => {
          const content = contents[i];
          if (!content) return;
          filesScanned++;
          if (isGenerated(content)) return;
          const m = analyze(content, p.path);
          scored.push({
            owner,
            repo,
            stars: r.stargazers_count,
            sha: snap.sha,
            path: p.path,
            fullName: r.full_name,
            language: lang.name,
            complexity: classify(m),
            content,
            loc: m.loc,
            fit: fitScore(complexity, m),
          });
        });
      } catch (e) {
        if (isRateLimited(e) && !scored.length) throw e;
        if (isRateLimited(e)) break;
      }
    }

    const top = scored
      .filter((s) => s.fit > 0)
      .sort((a, b) => b.fit + Math.random() * 0.1 - (a.fit + Math.random() * 0.1))
      .slice(0, 3);

    if (!top.length) {
      return json(
        { error: `Scanned ${filesScanned} files but none looked like a ${complexity} fit. Try again for a fresh sample.` },
        rate,
        404,
      );
    }

    let curations = new Map<string, ReturnType<typeof fallbackCuration>>();
    let warning: string | undefined;
    const model = resolveModel(req);
    if (model) {
      try {
        curations = await curate(model, top);
      } catch (e) {
        warning = `AI curation failed (${e instanceof Error ? e.message : "unknown error"}); showing heuristic results.`;
      }
    } else {
      warning = "No AI key configured, so files were not AI-curated. Set an API key in .env.local or Settings.";
    }

    const curated = top.map((t) => ({ t, c: curations.get(t.path) }));
    const vetted = curated.filter((x) => x.c?.keep);
    const chosen = vetted.length ? vetted : curated;

    const items: CuratedFile[] = chosen.map(({ t, c }) => {
      const cur = c ?? fallbackCuration(t);
      return {
        id: `${t.fullName}:${t.path}`,
        owner: t.owner,
        repo: t.repo,
        fullName: t.fullName,
        stars: t.stars,
        path: t.path,
        sha: t.sha,
        language: t.language,
        loc: t.loc,
        complexity: t.complexity,
        htmlUrl: `https://github.com/${t.fullName}/blob/${t.sha}/${t.path}`,
        repoUrl: `https://github.com/${t.fullName}`,
        contextClue: cur.contextClue,
        prompts: cur.prompts,
        content: t.content,
        aiCurated: !!c,
      };
    });

    const body: DiscoverResponse = { items, reposScanned, filesScanned, warning };
    return json(body, rate);
  } catch (e) {
    return errorResponse(e, rate);
  }
}
