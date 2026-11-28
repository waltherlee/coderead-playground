"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, saveState } from "@/lib/client";
import { LANGUAGES } from "@/lib/languages";
import { clearLegacyStore, emptyStore, readLegacyStore, type Store } from "@/lib/storage";
import type {
  ChatRecord,
  ChatSummary,
  CuratedFile,
  DiscoverResponse,
  Filters,
  Review,
  ServerState,
} from "@/lib/types";
import { Header } from "./Header";
import { Home } from "./Home";
import { SettingsModal } from "./SettingsModal";
import { Workspace } from "./Workspace";

const DEFAULT_FILTERS: Filters = { language: LANGUAGES[0].name, complexity: "Beginner", topic: "" };

export function App() {
  const [store, setStore] = useState<Store>(emptyStore);
  const storeRef = useRef(store);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [result, setResult] = useState<DiscoverResponse | null>(null);
  const [active, setActive] = useState<CuratedFile | null>(null);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refreshChats = useCallback(() => {
    apiFetch<ChatSummary[]>("/api/chats").then(setChats).catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      const s = await apiFetch<ServerState>("/api/state");
      let { reviews, bookmarks } = s;

      const legacy = readLegacyStore();
      if (legacy && (legacy.reviews.length || legacy.bookmarks.length)) {
        reviews = [...reviews, ...legacy.reviews.filter((r) => !reviews.some((x) => x.id === r.id))];
        bookmarks = [...bookmarks, ...legacy.bookmarks.filter((b) => !bookmarks.some((x) => x.fullName === b.fullName))];
        saveState({ reviews, bookmarks });
        clearLegacyStore();
      }

      const next = { reviews, bookmarks };
      storeRef.current = next;
      setStore(next);
      setFilters(s.session.filters ?? DEFAULT_FILTERS);
      setResult(s.session.results);
      setActive(s.session.activeFile);
      setReady(true);
    })().catch((e) => setLoadError((e as Error).message));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => saveState({ session: { results: result, filters, activeFile: active } }), 400);
    return () => clearTimeout(t);
  }, [ready, result, filters, active]);

  useEffect(() => {
    if (ready && !active) refreshChats();
  }, [ready, active, refreshChats]);

  const update = (fn: (s: Store) => Store) => {
    const next = fn(storeRef.current);
    storeRef.current = next;
    setStore(next);
    saveState({ reviews: next.reviews, bookmarks: next.bookmarks });
  };

  const toggleBookmark = (f: CuratedFile) =>
    update((s) => ({
      ...s,
      bookmarks: s.bookmarks.some((b) => b.fullName === f.fullName)
        ? s.bookmarks.filter((b) => b.fullName !== f.fullName)
        : [
            { fullName: f.fullName, url: f.repoUrl, language: f.language, stars: f.stars, addedAt: new Date().toISOString() },
            ...s.bookmarks,
          ],
    }));

  const markReviewed = (review: Review) =>
    update((s) => ({ ...s, reviews: [review, ...s.reviews.filter((r) => r.id !== review.id)] }));

  const resume = async (id: string) => {
    try {
      const chat = await apiFetch<ChatRecord>(`/api/chats?id=${encodeURIComponent(id)}`);
      setActive(chat.file);
    } catch {
      refreshChats();
    }
  };

  const deleteChat = async (id: string) => {
    await apiFetch(`/api/chats?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    refreshChats();
  };

  return (
    <div className="flex h-screen flex-col">
      <Header onHome={() => setActive(null)} onSettings={() => setSettingsOpen(true)} />
      {loadError && (
        <p className="border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-300">
          Couldn&apos;t load saved data, so nothing will be saved this session: {loadError}
        </p>
      )}
      <main className="min-h-0 flex-1">
        <div className={`h-full overflow-y-auto ${active ? "hidden" : ""}`}>
          <Home
            store={store}
            filters={filters}
            onFiltersChange={setFilters}
            result={result}
            onResult={setResult}
            chats={chats}
            onResume={resume}
            onDeleteChat={deleteChat}
            onOpen={setActive}
            onToggleBookmark={toggleBookmark}
            onRemoveReview={(id) => update((s) => ({ ...s, reviews: s.reviews.filter((r) => r.id !== id) }))}
            onRemoveBookmark={(name) =>
              update((s) => ({ ...s, bookmarks: s.bookmarks.filter((b) => b.fullName !== name) }))
            }
          />
        </div>
        {active && (
          <Workspace
            key={active.id}
            file={active}
            reviewed={store.reviews.some((r) => r.id === active.id)}
            bookmarked={store.bookmarks.some((b) => b.fullName === active.fullName)}
            initialNotes={store.reviews.find((r) => r.id === active.id)?.notes ?? ""}
            onBack={() => setActive(null)}
            onMarkReviewed={markReviewed}
            onToggleBookmark={() => toggleBookmark(active)}
          />
        )}
      </main>
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
