const dirname = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");

function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

const join = (dir: string, rel: string) => normalize(dir ? `${dir}/${rel}` : rel);

export function resolveImports(language: string, filePath: string, content: string, paths: string[]): string[] {
  const set = new Set(paths);
  const dir = dirname(filePath);
  const found = new Set<string>();
  const exact = (...cands: string[]) => {
    for (const c of cands) if (set.has(c)) found.add(c);
  };
  const suffix = (...sufs: string[]) => {
    for (const s of sufs) {
      const hit = paths.find((p) => p === s || p.endsWith("/" + s));
      if (hit) found.add(hit);
    }
  };
  const each = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    for (const m of content.matchAll(re)) fn(m as RegExpExecArray);
  };

  switch (language) {
    case "TypeScript":
      each(/(?:from|import|require\()\s*['"](\.[^'"]*)['"]/g, (m) => {
        const base = join(dir, m[1].replace(/\.(js|jsx|ts|tsx)$/, ""));
        exact(`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`);
      });
      break;
    case "Python":
      each(/^\s*from\s+(\.*)([\w.]*)\s+import/gm, (m) => {
        const mod = m[2].replace(/\./g, "/");
        if (m[1]) {
          let base = dir;
          for (let i = 1; i < m[1].length; i++) base = dirname(base);
          exact(join(base, `${mod}.py`), join(base, `${mod}/__init__.py`));
        } else if (mod) suffix(`${mod}.py`, `${mod}/__init__.py`);
      });
      each(/^\s*import\s+([\w.]+)/gm, (m) => {
        const mod = m[1].replace(/\./g, "/");
        suffix(`${mod}.py`, `${mod}/__init__.py`);
      });
      break;
    case "Rust": {
      const stem = filePath.split("/").pop()!.replace(/\.rs$/, "");
      const modDir = ["mod", "lib", "main"].includes(stem) ? dir : join(dir, stem);
      each(/^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+(\w+)\s*;/gm, (m) =>
        exact(join(modDir, `${m[1]}.rs`), join(modDir, `${m[1]}/mod.rs`)),
      );
      each(/\buse\s+(?:crate|super|self)::(\w+)/g, (m) => suffix(`${m[1]}.rs`, `${m[1]}/mod.rs`));
      break;
    }
    case "Go":
      each(/"([^"\s]+\.[^"\s]+\/[^"\s]+)"/g, (m) => {
        const segs = m[1].split("/");
        for (let k = segs.length - 1; k >= 1; k--) {
          const sub = segs.slice(-k).join("/");
          const files = paths.filter(
            (p) => dirname(p) === sub || dirname(p).endsWith("/" + sub),
          ).filter((p) => p.endsWith(".go") && !p.endsWith("_test.go"));
          if (files.length) {
            files.slice(0, 5).forEach((f) => found.add(f));
            break;
          }
        }
      });
      break;
    case "Java":
      each(/^\s*import\s+(?:static\s+)?([\w.]+);/gm, (m) => {
        const parts = m[1].split(".");
        suffix(`${parts.join("/")}.java`, `${parts.slice(0, -1).join("/")}.java`);
      });
      break;
    case "C++":
      each(/#include\s+"([^"]+)"/g, (m) => {
        const rel = join(dir, m[1]);
        if (set.has(rel)) found.add(rel);
        else suffix(normalize(m[1]));
      });
      break;
    case "Zig":
      each(/@import\("([^"]+\.zig)"\)/g, (m) => exact(join(dir, m[1])));
      break;
  }

  found.delete(filePath);
  return [...found];
}
