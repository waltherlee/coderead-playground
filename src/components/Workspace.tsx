"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "ai";
import { apiFetch, saveChat } from "@/lib/client";
import { shikiLangForPath } from "@/lib/languages";
import type { ChatRecord, CuratedFile, Review } from "@/lib/types";
import { ComplexityBadge } from "./Badge";
import { ChatPane, type Attachment } from "./ChatPane";
import { CodeViewer, type LineRange } from "./CodeViewer";
import { PeekDrawer } from "./PeekDrawer";

export function Workspace({
  file,
  reviewed,
  bookmarked,
  initialNotes,
  onBack,
  onMarkReviewed,
  onToggleBookmark,
}: {
  file: CuratedFile;
  reviewed: boolean;
  bookmarked: boolean;
  initialNotes: string;
  onBack: () => void;
  onMarkReviewed: (review: Review) => void;
  onToggleBookmark: () => void;
}) {
  const [selection, setSelection] = useState<LineRange | null>(null);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [tab, setTab] = useState<"chat" | "notes">("chat");
  const [notes, setNotes] = useState(initialNotes);
  const [chat, setChat] = useState<ChatRecord | null | undefined>(undefined);
  const savedNotes = useRef<string | null>(null);
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [leftPct, setLeftPct] = useState(55);
  const [saved, setSaved] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const attach = useCallback((text: string) => {
    setAttachment({ id: Date.now(), text });
    setTab("chat");
  }, []);

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const move = (ev: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setLeftPct(Math.min(75, Math.max(25, ((ev.clientX - rect.left) / rect.width) * 100)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  useEffect(() => {
    let cancelled = false;
    apiFetch<ChatRecord>(`/api/chats?id=${encodeURIComponent(file.id)}`)
      .catch(() => null)
      .then((c) => {
        if (cancelled) return;
        const loadedNotes = c?.notes || initialNotes;
        savedNotes.current = loadedNotes;
        setNotes(loadedNotes);
        setChat(c);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id]);

  useEffect(() => {
    if (chat === undefined || notes === savedNotes.current) return;
    const t = setTimeout(() => {
      savedNotes.current = notes;
      saveChat({ id: file.id, file, notes });
    }, 800);
    return () => clearTimeout(t);
  }, [notes, chat, file]);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(t);
  }, [saved]);

  const markReviewed = () => {
    onMarkReviewed({
      id: file.id,
      fullName: file.fullName,
      path: file.path,
      language: file.language,
      complexity: file.complexity,
      htmlUrl: file.htmlUrl,
      notes,
      reviewedAt: new Date().toISOString(),
    });
    setSaved(true);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950 px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={onBack} className="rounded-md px-2 py-1 text-sm text-zinc-400 hover:bg-zinc-800">
            ← Back
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm">
              <a href={file.repoUrl} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                {file.fullName}
              </a>
              <span className="font-mono text-xs text-zinc-500">@{file.sha.slice(0, 7)}</span>
              <ComplexityBadge level={file.complexity} />
              <span className="text-xs text-zinc-500">
                {file.language} · {file.loc} LOC · ★ {file.stars.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center gap-2 truncate font-mono text-xs text-zinc-400">
              <span className="truncate">{file.path}</span>
              <a href={file.htmlUrl} target="_blank" rel="noreferrer" className="shrink-0 text-indigo-400 hover:underline">
                View on GitHub ↗
              </a>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={onToggleBookmark}
            className="rounded-md border border-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-900"
          >
            {bookmarked ? "★ Bookmarked" : "☆ Bookmark repo"}
          </button>
          <button
            onClick={markReviewed}
            className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium hover:bg-emerald-500"
          >
            {saved ? "Saved ✓" : reviewed ? "Update review" : "Mark as Reviewed"}
          </button>
        </div>
      </div>

      <div ref={containerRef} className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section className="flex min-h-0 flex-1 flex-col md:w-[var(--left)] md:flex-none" style={{ "--left": `${leftPct}%` } as React.CSSProperties}>
          <div className="shrink-0 border-b border-zinc-800 bg-zinc-950">
            <button
              onClick={() => setPromptsOpen(!promptsOpen)}
              className="flex w-full items-start gap-2 px-4 py-2 text-left text-sm"
            >
              <span className="mt-0.5 text-zinc-500">{promptsOpen ? "▾" : "▸"}</span>
              <span className="text-zinc-300">{file.contextClue}</span>
            </button>
            {promptsOpen && (
              <ol className="list-decimal space-y-1 px-10 pb-3 text-sm text-zinc-400">
                {file.prompts.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
            )}
          </div>
          <CodeViewer
            content={file.content}
            path={file.path}
            language={shikiLangForPath(file.path, "text")}
            onSelectionChange={setSelection}
            onAttach={attach}
          />
          <PeekDrawer file={file} onAttach={attach} />
        </section>

        <div
          onPointerDown={startDrag}
          className="hidden w-1 shrink-0 cursor-col-resize bg-zinc-800 transition hover:bg-indigo-500 md:block"
        />

        <section className="flex min-h-0 flex-1 flex-col border-t border-zinc-800 bg-zinc-950 md:border-t-0">
          <div className="flex shrink-0 gap-4 border-b border-zinc-800 px-4 text-sm">
            {(["chat", "notes"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`border-b-2 py-2 capitalize ${
                  tab === t ? "border-indigo-500 text-zinc-100" : "border-transparent text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {t === "chat" ? "Socratic Partner" : "My Notes"}
              </button>
            ))}
          </div>
          <div className={`${tab === "chat" ? "flex" : "hidden"} min-h-0 flex-1 flex-col`}>
            {chat === undefined ? (
              <p className="p-4 text-sm text-zinc-500">Loading session…</p>
            ) : (
              <ChatPane
                file={file}
                selection={selection}
                attachment={attachment}
                initialMessages={(chat?.messages ?? []) as Message[]}
                initialMode={chat?.mode ?? "comprehension"}
              />
            )}
          </div>
          {tab === "notes" && (
            <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
              <p className="text-xs text-zinc-500">
                Your comprehension notes. They&apos;re saved to this browser when you mark the file as reviewed.
              </p>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What did you learn? What was surprising?"
                className="min-h-0 flex-1 resize-none rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
