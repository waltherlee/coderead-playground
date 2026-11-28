import { promises as fs } from "fs";
import path from "path";
import type { ChatRecord, ServerState } from "./types";

export interface DB extends ServerState {
  chats: Record<string, ChatRecord>;
}

const DATA_FILE = process.env.DATA_FILE || path.join(process.cwd(), "data", "coderead.json");

const emptyDb = (): DB => ({
  reviews: [],
  bookmarks: [],
  session: { results: null, filters: null, activeFile: null },
  chats: {},
});

async function load(): Promise<DB> {
  try {
    const raw = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    return { ...emptyDb(), ...raw };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return emptyDb();
    throw e;
  }
}

const g = globalThis as unknown as { __crDb?: Promise<DB>; __crQueue?: Promise<unknown> };

export function getDb(): Promise<DB> {
  return (g.__crDb ??= load().catch((e) => {
    g.__crDb = undefined;
    throw e;
  }));
}

async function persist(db: DB) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db));
  await fs.rename(tmp, DATA_FILE);
}

export function mutate<T>(fn: (db: DB) => T): Promise<T> {
  const run = async () => {
    const db = await getDb();
    const result = fn(db);
    await persist(db);
    return result;
  };
  const next = (g.__crQueue ?? Promise.resolve()).then(run, run);
  g.__crQueue = next.catch(() => {});
  return next;
}
