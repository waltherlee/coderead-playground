"use client";

import { memo, useEffect, useRef, useState } from "react";
import { codeToTokens } from "shiki";

interface Token {
  content: string;
  color?: string;
  fontStyle?: number;
}

export interface LineRange {
  start: number;
  end: number;
}

const range = (a: number, b: number): LineRange => ({ start: Math.min(a, b), end: Math.max(a, b) });

const Line = memo(function Line({
  n,
  tokens,
  text,
  selected,
  onDown,
  onEnter,
}: {
  n: number;
  tokens?: Token[];
  text: string;
  selected: boolean;
  onDown: (n: number, e: React.MouseEvent) => void;
  onEnter: (n: number) => void;
}) {
  return (
    <div
      className={`flex cursor-pointer select-none ${selected ? "bg-indigo-500/20" : "hover:bg-zinc-800/40"}`}
      onMouseDown={(e) => onDown(n, e)}
      onMouseEnter={() => onEnter(n)}
    >
      <span
        className={`sticky left-0 w-12 shrink-0 pr-3 text-right ${
          selected ? "bg-indigo-950 text-indigo-300" : "bg-[#0d1117] text-zinc-600"
        }`}
      >
        {n}
      </span>
      <span className="whitespace-pre pr-6">
        {tokens
          ? tokens.map((t, i) => (
              <span key={i} style={{ color: t.color, fontStyle: t.fontStyle && t.fontStyle & 1 ? "italic" : undefined }}>
                {t.content}
              </span>
            ))
          : text || " "}
        {tokens && tokens.length === 0 ? " " : null}
      </span>
    </div>
  );
});

export function CodeViewer({
  content,
  path,
  language,
  onSelectionChange,
  onAttach,
}: {
  content: string;
  path: string;
  language: string;
  onSelectionChange?: (sel: LineRange | null) => void;
  onAttach?: (text: string) => void;
}) {
  const [tokens, setTokens] = useState<Token[][] | null>(null);
  const [sel, setSel] = useState<LineRange | null>(null);
  const anchor = useRef<number | null>(null);
  const dragging = useRef(false);
  const lines = content.split("\n");

  useEffect(() => {
    let cancelled = false;
    setTokens(null);
    codeToTokens(content, { lang: language as never, theme: "github-dark-default" })
      .then((r) => !cancelled && setTokens(r.tokens as Token[][]))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [content, language]);

  const update = (r: LineRange | null) => {
    setSel(r);
    onSelectionChange?.(r);
  };

  useEffect(() => {
    anchor.current = null;
    update(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, path]);

  useEffect(() => {
    const up = () => (dragging.current = false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && update(null);
    window.addEventListener("mouseup", up);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mouseup", up);
      window.removeEventListener("keydown", esc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDown = (n: number, e: React.MouseEvent) => {
    dragging.current = true;
    if (e.shiftKey && anchor.current !== null) update(range(anchor.current, n));
    else {
      anchor.current = n;
      update({ start: n, end: n });
    }
  };
  const onEnter = (n: number) => {
    if (dragging.current && anchor.current !== null) update(range(anchor.current, n));
  };

  const label = sel ? (sel.start === sel.end ? `Line ${sel.start}` : `Lines ${sel.start}–${sel.end}`) : "";

  const attach = () => {
    if (!sel || !onAttach) return;
    const snippet = lines.slice(sel.start - 1, sel.end).join("\n");
    onAttach(`\`${path}\` ${label.toLowerCase()}:\n\`\`\`${language}\n${snippet}\n\`\`\`\n`);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0d1117]">
      <div className="min-h-0 flex-1 overflow-auto py-2 font-mono text-[13px] leading-6">
        <div className="w-max min-w-full">
          {lines.map((text, i) => (
            <Line
              key={i}
              n={i + 1}
              text={text}
              tokens={tokens?.[i]}
              selected={!!sel && i + 1 >= sel.start && i + 1 <= sel.end}
              onDown={onDown}
              onEnter={onEnter}
            />
          ))}
        </div>
      </div>
      <div className="flex h-9 shrink-0 items-center justify-between border-t border-zinc-800 bg-zinc-950 px-3 text-xs">
        {sel ? (
          <>
            <span className="font-mono text-indigo-300">{label}</span>
            <span className="flex gap-2">
              {onAttach && (
                <button className="rounded bg-indigo-600 px-2 py-1 font-medium hover:bg-indigo-500" onClick={attach}>
                  Attach to chat
                </button>
              )}
              <button className="rounded px-2 py-1 text-zinc-400 hover:bg-zinc-800" onClick={() => update(null)}>
                Clear
              </button>
            </span>
          </>
        ) : (
          <span className="text-zinc-500">Click or drag lines to select · Shift-click extends · Esc clears</span>
        )}
      </div>
    </div>
  );
}
