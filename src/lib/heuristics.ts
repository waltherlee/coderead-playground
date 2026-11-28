import type { Complexity } from "./types";

export interface Metrics {
  loc: number;
  pathDepth: number;
  nesting: number;
  imports: number;
  functions: number;
  types: number;
  cyclomatic: number;
  errorHandling: number;
  signals: number;
}

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

const COMMENT_LINE = /^(\/\/|#(?!include|\[|!|define|if|endif|pragma)|\/\*|\*|""")/;
const CONTROL = /^\s*(?:\}\s*)?(if|else if|elif|for|while|loop|match|switch|try|catch|except|with|select)\b/;
const IMPORT = /^\s*(import|use|#include|from|using|const .* = require|pub use)\b|@import\(/;
const FUNCTION = /\b(fn|func|function|def)\b|^\s*(public|private|protected|static)[^=;()]*\(/;
const TYPE = /\b(struct|class|interface|trait|impl|enum|type)\b/;
const BRANCH = /\b(if|for|while|case|catch|except|match|when)\b|&&|\|\|/g;
const ERRORS = /\b(Result|Err|err != nil|try|catch|except|throw|raise|panic|unwrap|expect|error)\b|\?;/g;
const CONCURRENCY = /\b(async|await|goroutine|go func|chan|mutex|Mutex|RwLock|Arc|thread|spawn|atomic|sync|Promise|tokio|asyncio|lock|Future)\b/g;
const GENERICS = /<\s*'?[A-Z]\w*\s*(?::|,|>)|\btemplate\s*<|\bcomptime\b|macro_rules!|\bwhere\b|<'a|&'a\b|\bgeneric/g;
const LOWLEVEL = /\b(unsafe|malloc|free|mmap|memcpy|ioctl|syscall|ptrCast|allocator|reinterpret_cast|volatile|uintptr|ptr)\b|\*mut\b|\*const\b/g;

export function isGenerated(content: string): boolean {
  return /(code generated|do not edit|@generated|auto-?generated|automatically generated)/i.test(
    content.split("\n").slice(0, 8).join("\n"),
  );
}

export function analyze(content: string, path: string): Metrics {
  const code = content.split("\n").filter((l) => {
    const t = l.trim();
    return t && !COMMENT_LINE.test(t);
  });

  const usesTabs = code.some((l) => l.startsWith("\t"));
  const spaceIndents = code.map((l) => l.match(/^ */)![0].length).filter((n) => n >= 2);
  const unit = usesTabs ? 1 : Math.min(8, Math.max(2, spaceIndents.length ? Math.min(...spaceIndents) : 4));
  const level = (l: string) => (usesTabs ? l.match(/^\t*/)![0].length : Math.floor(l.match(/^ */)![0].length / unit));

  const stack: number[] = [];
  let nesting = 0;
  let imports = 0;
  let functions = 0;
  let types = 0;
  for (const line of code) {
    if (CONTROL.test(line)) {
      const lvl = level(line);
      while (stack.length && stack[stack.length - 1] >= lvl) stack.pop();
      stack.push(lvl);
      nesting = Math.max(nesting, stack.length);
    }
    if (IMPORT.test(line)) imports++;
    if (FUNCTION.test(line)) functions++;
    if (TYPE.test(line)) types++;
  }

  const text = code.join("\n");
  const signals = [CONCURRENCY, GENERICS, LOWLEVEL].filter((re) => count(text, re) >= 2).length;

  return {
    loc: code.length,
    pathDepth: path.split("/").length - 1,
    nesting,
    imports,
    functions,
    types,
    cyclomatic: count(text, BRANCH),
    errorHandling: count(text, ERRORS),
    signals,
  };
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function fitScore(level: Complexity, m: Metrics): number {
  switch (level) {
    case "Beginner": {
      if (m.loc < 40 || m.loc > 120 || m.nesting > 4) return 0;
      return mean([
        m.pathDepth <= 3 ? 1 : m.pathDepth <= 5 ? 0.5 : 0.2,
        m.nesting <= 2 ? 1 : m.nesting === 3 ? 0.6 : 0.2,
        m.imports <= 8 ? 1 : 0.4,
        clamp01(1 - m.cyclomatic / 30),
      ]);
    }
    case "Intermediate": {
      if (m.loc < 120 || m.loc > 300) return 0;
      return mean([
        clamp01(m.functions / 3),
        clamp01(m.errorHandling / 2),
        clamp01((m.types + m.imports) / 4),
        m.nesting <= 5 ? 1 : 0.5,
      ]);
    }
    case "Advanced": {
      if (m.loc < 250 || m.loc > 600) return 0;
      if (m.cyclomatic < 25 && m.signals < 1) return 0;
      return mean([clamp01(m.cyclomatic / 40), clamp01(m.signals / 2), clamp01(m.nesting / 4)]);
    }
  }
}

export function classify(m: Metrics): Complexity {
  const levels: Complexity[] = ["Beginner", "Intermediate", "Advanced"];
  const scored = levels.map((l) => ({ l, s: fitScore(l, m) }));
  const best = scored.reduce((a, b) => (b.s > a.s ? b : a));
  if (best.s > 0) return best.l;
  return m.loc < 120 ? "Beginner" : m.loc < 300 ? "Intermediate" : "Advanced";
}
