"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/client";
import { resolveImports } from "@/lib/imports";
import { shikiLangForPath } from "@/lib/languages";
import type { CuratedFile } from "@/lib/types";
import { CodeViewer } from "./CodeViewer";

export function PeekDrawer({ file, onAttach }: { file: CuratedFile; onAttach: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [paths, setPaths] = useState<string[] | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [peeked, setPeeked] = useState<{ path: string; content: string } | null>(null);
  const [loadingPath, setLoadingPath] = useState<string | null>(null);

  useEffect(() => {
    setPaths(null);
    setPeeked(null);
    setError(null);
  }, [file.id]);

  useEffect(() => {
    if (!open || paths) return;
    const q = new URLSearchParams({ owner: file.owner, repo: file.repo, sha: file.sha });
    apiFetch<{ paths: string[] }>(`/api/tree?${q}`)
      .then((r) => setPaths(r.paths))
      .catch((e) => setError(e.message));
  }, [open, paths, file]);

  const imports = useMemo(
    () => (paths ? resolveImports(file.language, file.path, file.content, paths) : []),
    [paths, file],
  );

  const filtered = useMemo(() => {
    if (!paths) return [];
    const f = filter.toLowerCase();
    return paths.filter((p) => p.toLowerCase().includes(f)).slice(0, 200);
  }, [paths, filter]);

  const peek = async (path: string) => {
    setLoadingPath(path);
    setError(null);
    try {
      const q = new URLSearchParams({ owner: file.owner, repo: file.repo, path, ref: file.sha });
      const r = await apiFetch<{ content: string }>(`/api/file?${q}`);
      setPeeked({ path, content: r.content });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingPath(null);
    }
  };

  const item = (p: string) => (
    <button
      key={p}
      onClick={() => peek(p)}
      className={`block w-full truncate rounded px-2 py-1 text-left font-mono text-xs hover:bg-zinc-800 ${
        peeked?.path === p ? "bg-zinc-800 text-indigo-300" : "text-zinc-300"
      }`}
      title={p}
    >
      {loadingPath === p ? "… " : ""}
      {p}
    </button>
  );

  return (
    <div className={`flex shrink-0 flex-col border-t border-zinc-800 bg-zinc-950 ${open ? "h-[45%]" : ""}`}>
      <button
        onClick={() => setOpen(!open)}
        className="flex h-9 shrink-0 items-center justify-between px-3 text-xs text-zinc-400 hover:text-zinc-200"
      >
        <span>{open ? "▾" : "▸"} Peek Imports / Repo Tree</span>
        {paths && <span className="text-zinc-600">{imports.length} imports resolved</span>}
      </button>
      {open && (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(160px,35%)_1fr] border-t border-zinc-800">
          <div className="min-h-0 space-y-2 overflow-y-auto p-2">
            {error && <p className="px-2 text-xs text-rose-400">{error}</p>}
            {!paths && !error && <p className="px-2 text-xs text-zinc-500">Loading tree…</p>}
            {paths && (
              <>
                <div>
                  <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Imports</p>
                  {imports.length ? (
                    imports.map(item)
                  ) : (
                    <p className="px-2 text-xs text-zinc-600">No in-repo imports resolved.</p>
                  )}
                </div>
                <div>
                  <input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filter repo files…"
                    className="mb-1 w-full rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs outline-none focus:border-indigo-500"
                  />
                  {filtered.map(item)}
                </div>
              </>
            )}
          </div>
          <div className="flex min-h-0 flex-col border-l border-zinc-800">
            {peeked ? (
              <>
                <div className="truncate border-b border-zinc-800 px-3 py-1.5 font-mono text-xs text-zinc-400">
                  {peeked.path}
                </div>
                <CodeViewer
                  content={peeked.content}
                  path={peeked.path}
                  language={shikiLangForPath(peeked.path, "text")}
                  onAttach={onAttach}
                />
              </>
            ) : (
              <p className="p-4 text-xs text-zinc-600">Select a file to preview it here.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
