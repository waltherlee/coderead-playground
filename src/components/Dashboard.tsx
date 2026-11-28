"use client";

import type { Store } from "@/lib/storage";
import { COMPLEXITIES } from "@/lib/types";
import { ComplexityBadge } from "./Badge";

export function Dashboard({
  store,
  onRemoveReview,
  onRemoveBookmark,
}: {
  store: Store;
  onRemoveReview: (id: string) => void;
  onRemoveBookmark: (fullName: string) => void;
}) {
  const { reviews, bookmarks } = store;
  const byLanguage = new Map<string, number>();
  reviews.forEach((r) => byLanguage.set(r.language, (byLanguage.get(r.language) ?? 0) + 1));
  const max = Math.max(1, ...byLanguage.values());
  const recent = [...reviews].sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt));

  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold">Your progress</h2>

      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Files reviewed" value={reviews.length} />
        <Stat label="Languages" value={byLanguage.size} />
        {COMPLEXITIES.slice(0, 2).map((c) => (
          <Stat key={c} label={c} value={reviews.filter((r) => r.complexity === c).length} />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Advanced" value={reviews.filter((r) => r.complexity === "Advanced").length} />
        <Stat label="Bookmarked repos" value={bookmarks.length} />
        <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 sm:col-span-2">
          {byLanguage.size === 0 && <p className="text-xs text-zinc-500">Language breakdown appears here.</p>}
          {[...byLanguage.entries()].map(([lang, n]) => (
            <div key={lang} className="flex items-center gap-2 text-xs">
              <span className="w-20 text-zinc-400">{lang}</span>
              <div className="h-2 flex-1 rounded bg-zinc-800">
                <div className="h-2 rounded bg-indigo-500" style={{ width: `${(n / max) * 100}%` }} />
              </div>
              <span className="w-4 text-right text-zinc-400">{n}</span>
            </div>
          ))}
        </div>
      </div>

      {recent.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-zinc-400">Reviewed files</h3>
          <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
            {recent.map((r) => (
              <li key={r.id} className="p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <a
                      href={r.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate font-mono text-sm hover:underline"
                    >
                      {r.fullName}/{r.path}
                    </a>
                    <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                      <span>{r.language}</span>
                      <ComplexityBadge level={r.complexity} />
                      <span>{new Date(r.reviewedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => onRemoveReview(r.id)}
                    className="shrink-0 text-xs text-zinc-500 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                {r.notes && (
                  <details className="mt-2 text-sm text-zinc-400">
                    <summary className="cursor-pointer text-xs text-zinc-500">Notes</summary>
                    <p className="mt-1 whitespace-pre-wrap">{r.notes}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {bookmarks.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-zinc-400">Bookmarked repos</h3>
          <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
            {bookmarks.map((b) => (
              <li key={b.fullName} className="flex items-center justify-between p-3 text-sm">
                <a href={b.url} target="_blank" rel="noreferrer" className="hover:underline">
                  {b.fullName}{" "}
                  <span className="text-xs text-zinc-500">
                    {b.language} · ★ {b.stars.toLocaleString()}
                  </span>
                </a>
                <button onClick={() => onRemoveBookmark(b.fullName)} className="text-xs text-zinc-500 hover:text-rose-400">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-xs text-zinc-500">{label}</div>
    </div>
  );
}
