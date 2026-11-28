# CodeRead

Practice reading and reviewing real open-source code with an AI Socratic tutor.

With AI agents writing more and more code around me, almost most of it at this point, I fall frequently into a position where
I wish I was better and faster at grasping patterns and pointing out the general ideas and intentions in code changes.

This became more obvious to me a few weeks ago when I started learning a new language. The usual challenges of knowing the right library
or built-in packages to do something isn't really a blocker anymore, but it takes time to get familiar with the standard and common
approaches, dependencies and project structures that are automatically selected and built by an agent.

I asked an AI to build this app for me, to practice and improve. Funny enough, it's built in a language
I don't know well enough, javascript; and with a framework I never learned much about: node.

Needless to say, everything in this repo other than these few paragraphs is pure slop, but the tool has been
working great for me, so I hope it works great for you as well.

![CodeRead workspace](docs/coderead-webapp-screenshot.png)

## Setup

```bash
npm install
cp .env.example .env.local   # add GITHUB_TOKEN and OPENAI_API_KEY or ANTHROPIC_API_KEY
npm run dev
```

Keys can also be entered in the in-app **Settings** modal (kept in `sessionStorage`, sent to the API routes as
`x-github-token`, `x-ai-provider` and `x-ai-key` headers, and taking precedence over `.env.local`).

## How it works

- `POST /api/discover` — searches repos, filters source files, scores them with static heuristics
  (`src/lib/heuristics.ts`), then asks the LLM (`generateObject`) to vet the top 3 and write a context clue and 3 prompts.
- `GET /api/file`, `GET /api/tree` — on-demand sibling files and repo tree for the Peek drawer.
- `POST /api/chat` — streaming Socratic tutor (Vercel AI SDK).
- `GET /api/ratelimit` — remaining GitHub quota; every route also returns it in `x-gh-*` headers.
- Repo trees and file contents are cached in server memory for 15 minutes.
- All app data (reviews, bookmarks, notes, last search results and filters, the open file, and chat history) is stored
  server-side in a single JSON file, `data/coderead.json` (override with `DATA_FILE`). Existing `localStorage` data from
  earlier versions is migrated automatically on first load. API keys entered in Settings are never written to disk.
- The app has no authentication, so the data file is shared by everyone who can reach the server. Run it locally.
