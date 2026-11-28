export interface LanguageConfig {
  name: string;
  extensions: string[];
  shiki: string;
}

export const LANGUAGES: LanguageConfig[] = [
  { name: "Rust", extensions: [".rs"], shiki: "rust" },
  { name: "Go", extensions: [".go"], shiki: "go" },
  { name: "TypeScript", extensions: [".ts", ".tsx"], shiki: "typescript" },
  { name: "Python", extensions: [".py"], shiki: "python" },
  { name: "C++", extensions: [".cpp", ".cc", ".cxx", ".hpp", ".hh"], shiki: "cpp" },
  { name: "Zig", extensions: [".zig"], shiki: "zig" },
  { name: "Java", extensions: [".java"], shiki: "java" },
];

export const TOPIC_SUGGESTIONS = ["cli", "parser", "http", "database", "compiler", "cache", "logging"];

const EXT_TO_SHIKI: Record<string, string> = {
  rs: "rust", go: "go", ts: "typescript", tsx: "tsx", js: "javascript", jsx: "jsx", py: "python",
  cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp", hh: "cpp", h: "cpp", c: "c", zig: "zig",
  java: "java", json: "json", md: "markdown", toml: "toml", yaml: "yaml", yml: "yaml", sh: "bash",
};

export function shikiLangForPath(path: string, fallback = "text"): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TO_SHIKI[ext] ?? fallback;
}
