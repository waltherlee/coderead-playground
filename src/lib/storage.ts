import type { Bookmark, Review } from "./types";

export interface Store {
  reviews: Review[];
  bookmarks: Bookmark[];
}

export const emptyStore = (): Store => ({ reviews: [], bookmarks: [] });

const LEGACY_KEY = "coderead:v1";

/** Data written by the earlier localStorage-only version; migrated to the server once. */
export function readLegacyStore(): Store | null {
  try {
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null");
    if (!raw) return null;
    return { reviews: raw.reviews ?? [], bookmarks: raw.bookmarks ?? [] };
  } catch {
    return null;
  }
}

export function clearLegacyStore() {
  localStorage.removeItem(LEGACY_KEY);
}
