"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client";
import { LANGUAGES, TOPIC_SUGGESTIONS } from "@/lib/languages";
import type { Store } from "@/lib/storage";
import {
  COMPLEXITIES,
  type ChatSummary,
  type CuratedFile,
  type DiscoverResponse,
  type Filters,
} from "@/lib/types";
import { ComplexityBadge } from "./Badge";
import { Dashboard } from "./Dashboard";

const inputCls = "rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500";

export function Home({
  store,
  filters,
  onFiltersChange,
  result,
  onResult,
  chats,
  onResume,
  onDeleteChat,
  onOpen,
  onToggleBookmark,
  onRemoveReview,
  onRemoveBookmark,
}: {
  store: Store;
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  result: DiscoverResponse | null;
  onResult: (r: DiscoverResponse | null) => void;
  chats: ChatSummary[];
  onResume: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onOpen: (file: CuratedFile) => void;
  onToggleBookmark: (file: CuratedFile) => void;
  onRemoveReview: (id: string) => void;
  onRemoveBookmark: (fullName: string) => void;
}) {
  const { language, complexity, topic } = filters;
  const setLanguage = (v: string) => onFiltersChange({ ...filters, language: v });
  const setComplexity = (v: Filters["complexity"]) => onFiltersChange({ ...filters, complexity: v });
  const setTopic = (v: string) => onFiltersChange({ ...filters, topic: v });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const find = async () => {
    setLoading(true);
    setError(null);
    try {
      onResult(
        await apiFetch<DiscoverResponse>("/api/discover", {
          method: "POST",
          body: JSON.stringify({ language, complexity, topic }),
        }),
      );
    } catch (e) {
      onResult(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-8">
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Read real code. Get questioned, not told.</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pick a language and difficulty. CodeRead finds a real open-source file and pairs you with a Socratic reviewer.
          </p>
        </div>

        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
            <label className="space-y-1 text-xs text-zinc-400">
              Language
              <select className={`${inputCls} block w-full text-zinc-100`} value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l.name}>{l.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-zinc-400">
              Topic / keyword (optional)
              <input
                className={`${inputCls} block w-full text-zinc-100`}
                placeholder="cli, parser, http…"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !loading && find()}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TOPIC_SUGGESTIONS.map((t) => (
              <button
                key={t}
                onClick={() => setTopic(topic === t ? "" : t)}
                className={`rounded-full border px-2.5 py-0.5 text-xs ${
                  topic === t ? "border-indigo-500 text-indigo-300" : "border-zinc-800 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-lg bg-zinc-950 p-1 ring-1 ring-zinc-800">
              {COMPLEXITIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setComplexity(c)}
                  className={`rounded-md px-3 py-1.5 text-sm ${
                    complexity === c ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              onClick={find}
              disabled={loading}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-60"
            >
              {loading ? "Searching GitHub…" : "Find code"}
            </button>
          </div>
        </div>

        {loading && (
          <p className="text-sm text-zinc-400">Discovering repositories, scoring files and curating — this takes 10–30 seconds.</p>
        )}
        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>
        )}
        {result?.warning && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">{result.warning}</p>
        )}

        {result && (
          <div className="space-y-3">
            <p className="text-xs text-zinc-500">
              Scanned {result.filesScanned} files across {result.reposScanned} repos.
            </p>
            {result.items.map((f) => {
              const reviewed = store.reviews.some((r) => r.id === f.id);
              const bookmarked = store.bookmarks.some((b) => b.fullName === f.fullName);
              return (
                <article key={f.id} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{f.fullName}</span>
                    <span className="text-xs text-zinc-500">★ {f.stars.toLocaleString()}</span>
                    <ComplexityBadge level={f.complexity} />
                    <span className="text-xs text-zinc-500">{f.loc} LOC</span>
                    {reviewed && <span className="text-xs text-emerald-400">✓ reviewed</span>}
                  </div>
                  <p className="truncate font-mono text-xs text-zinc-400">{f.path}</p>
                  <p className="text-sm text-zinc-200">{f.contextClue}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onOpen(f)}
                      className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium hover:bg-indigo-500"
                    >
                      Start reading
                    </button>
                    <button
                      onClick={() => onToggleBookmark(f)}
                      className="rounded-md border border-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-800"
                    >
                      {bookmarked ? "★ Bookmarked" : "☆ Bookmark repo"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {chats.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Continue where you left off</h2>
          <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
            {chats.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm">
                    {c.fullName}/{c.path}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                    <span>{c.language}</span>
                    <ComplexityBadge level={c.complexity} />
                    <span>{c.messageCount} messages</span>
                    {c.hasNotes && <span>· notes</span>}
                    <span>· {new Date(c.updatedAt).toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    onClick={() => onResume(c.id)}
                    className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium hover:bg-indigo-500"
                  >
                    Resume
                  </button>
                  <button onClick={() => onDeleteChat(c.id)} className="text-xs text-zinc-500 hover:text-rose-400">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dashboard store={store} onRemoveReview={onRemoveReview} onRemoveBookmark={onRemoveBookmark} />
    </div>
  );
}
