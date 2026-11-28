"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, type RateInfo } from "@/lib/client";

export function Header({ onHome, onSettings }: { onHome: () => void; onSettings: () => void }) {
  const [rate, setRate] = useState<RateInfo | null>(null);

  const refresh = useCallback(() => {
    apiFetch<RateInfo>("/api/ratelimit").catch(() => {});
  }, []);

  useEffect(() => {
    const onRate = (e: Event) => setRate((e as CustomEvent<RateInfo>).detail);
    window.addEventListener("coderead:rate", onRate);
    window.addEventListener("coderead:settings", refresh);
    refresh();
    return () => {
      window.removeEventListener("coderead:rate", onRate);
      window.removeEventListener("coderead:settings", refresh);
    };
  }, [refresh]);

  const low = rate !== null && rate.remaining < rate.limit * 0.1;
  const resetTime = rate?.reset ? new Date(rate.reset * 1000).toLocaleTimeString() : null;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4">
      <button onClick={onHome} className="flex items-center gap-2 font-semibold tracking-tight">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-indigo-600 font-mono text-xs">{"</>"}</span>
        CodeRead
      </button>
      <div className="flex items-center gap-3 text-xs">
        {rate && (
          <span
            title={resetTime ? `Resets at ${resetTime}` : undefined}
            className={`rounded-full px-2.5 py-1 font-mono ring-1 ring-inset ${
              low ? "bg-rose-500/10 text-rose-300 ring-rose-500/30" : "bg-zinc-900 text-zinc-400 ring-zinc-800"
            }`}
          >
            GitHub API {rate.remaining.toLocaleString()}/{rate.limit.toLocaleString()}
          </span>
        )}
        <button onClick={onSettings} className="rounded-md px-2.5 py-1.5 text-zinc-300 hover:bg-zinc-800">
          Settings
        </button>
      </div>
    </header>
  );
}
