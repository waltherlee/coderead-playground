export type Complexity = "Beginner" | "Intermediate" | "Advanced";
export const COMPLEXITIES: Complexity[] = ["Beginner", "Intermediate", "Advanced"];

export interface DiscoverRequest {
  language: string;
  complexity: Complexity;
  topic?: string;
}

export interface CuratedFile {
  id: string;
  owner: string;
  repo: string;
  fullName: string;
  stars: number;
  path: string;
  sha: string;
  language: string;
  loc: number;
  complexity: Complexity;
  htmlUrl: string;
  repoUrl: string;
  contextClue: string;
  prompts: string[];
  content: string;
  aiCurated: boolean;
}

export interface DiscoverResponse {
  items: CuratedFile[];
  reposScanned: number;
  filesScanned: number;
  warning?: string;
}

export interface Review {
  id: string;
  fullName: string;
  path: string;
  language: string;
  complexity: Complexity;
  htmlUrl: string;
  notes: string;
  reviewedAt: string;
}

export interface Bookmark {
  fullName: string;
  url: string;
  language: string;
  stars: number;
  addedAt: string;
}

export type ChatMode = "comprehension" | "review";

export interface Filters {
  language: string;
  complexity: Complexity;
  topic: string;
}

export interface PersistedSession {
  results: DiscoverResponse | null;
  filters: Filters | null;
  activeFile: CuratedFile | null;
}

export interface ServerState {
  reviews: Review[];
  bookmarks: Bookmark[];
  session: PersistedSession;
}

export interface ChatRecord {
  id: string;
  file: CuratedFile;
  mode: ChatMode;
  messages: unknown[];
  notes: string;
  updatedAt: string;
}

export interface ChatSummary {
  id: string;
  fullName: string;
  path: string;
  language: string;
  complexity: Complexity;
  messageCount: number;
  hasNotes: boolean;
  updatedAt: string;
}
