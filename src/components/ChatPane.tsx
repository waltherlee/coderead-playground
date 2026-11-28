"use client";

import { useChat } from "@ai-sdk/react";
import { useEffect, useRef, useState } from "react";
import type { Message } from "ai";
import { authHeaders, saveChat } from "@/lib/client";
import type { ChatMode, CuratedFile } from "@/lib/types";
import type { LineRange } from "./CodeViewer";
import { Markdown } from "./Markdown";

export interface Attachment {
  id: number;
  text: string;
}

function errorText(message: string): string {
  try {
    return JSON.parse(message).error ?? message;
  } catch {
    return message;
  }
}

const MODES: { id: ChatMode; label: string; hint: string }[] = [
  { id: "comprehension", label: "Comprehension", hint: "Explain-Back" },
  { id: "review", label: "PR Review", hint: "Bug & Design Hunt" },
];

export function ChatPane({
  file,
  selection,
  attachment,
  initialMessages,
  initialMode,
}: {
  file: CuratedFile;
  selection: LineRange | null;
  attachment: Attachment | null;
  initialMessages: Message[];
  initialMode: ChatMode;
}) {
  const [mode, setMode] = useState<ChatMode>(initialMode);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const { messages, append, status, error, stop } = useChat({
    api: "/api/chat",
    initialMessages,
  });
  const busy = status === "submitted" || status === "streaming";
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const prevStatus = useRef(status);

  useEffect(() => {
    const wasBusy = prevStatus.current === "submitted" || prevStatus.current === "streaming";
    prevStatus.current = status;
    if (wasBusy && status === "ready") {
      saveChat({ id: file.id, file, messages: messagesRef.current, mode: modeRef.current });
    }
  }, [status, file]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (attachment) setInput((prev) => (prev ? `${prev}\n\n` : "") + attachment.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachment?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  const send = (text: string) => {
    if (!text.trim() || busy) return;
    setNotice(null);
    append(
      { role: "user", content: text },
      {
        headers: authHeaders(),
        body: {
          mode,
          language: file.language,
          file: { fullName: file.fullName, path: file.path, sha: file.sha, content: file.content },
        },
      },
    );
    setInput("");
  };

  const isReview = mode === "review";
  const selectionSnippet = () => {
    if (!selection) return null;
    const code = file.content.split("\n").slice(selection.start - 1, selection.end).join("\n");
    return `lines ${selection.start}–${selection.end}:\n\`\`\`${file.language.toLowerCase()}\n${code}\n\`\`\``;
  };

  const chips: { label: string; run: () => void }[] = [
    {
      label: "Check my summary",
      run: () => {
        if (input.trim()) send(`Please check my ${isReview ? "review" : "summary"}:\n\n${input}`);
        else {
          setInput(isReview ? "My review notes:\n- " : "My summary of this file:\n");
          inputRef.current?.focus();
          setNotice("Write your summary or review notes first, then press the chip again (or Send).");
        }
      },
    },
    {
      label: "Give me a hint on selected lines",
      run: () => {
        const snippet = selectionSnippet();
        if (!snippet) return setNotice("Select some lines in the code viewer first.");
        send(`Give me a hint (not the answer) about ${snippet}`);
      },
    },
    {
      label: "Quiz me on an edge case",
      run: () =>
        send(
          isReview
            ? "Quiz me: pose one edge case or failure scenario for this code and ask me what happens."
            : "Quiz me: pose one edge case for this code and ask me what happens.",
        ),
    },
    {
      label: "Reveal full walkthrough",
      run: () =>
        send(
          isReview
            ? "I'm giving up for now. Please reveal the full list of bugs and design issues, with line references."
            : "I'm giving up for now. Please reveal the full walkthrough of this file.",
        ),
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 gap-1 border-b border-zinc-800 p-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`flex-1 rounded-md px-3 py-1.5 text-left text-sm transition ${
              mode === m.id ? "bg-indigo-600/20 text-indigo-200 ring-1 ring-indigo-500/40" : "text-zinc-400 hover:bg-zinc-900"
            }`}
          >
            <div className="font-medium">{m.label}</div>
            <div className="text-[11px] opacity-70">{m.hint}</div>
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="space-y-3 text-sm text-zinc-400">
            <p>
              {isReview
                ? "Read the code like a reviewer. Write up edge cases, error-handling gaps, performance and readability concerns, and I'll push back."
                : `Read the file, then explain in your own words what it does, how data flows, and which ${file.language} features it uses.`}
            </p>
            <p className="text-xs uppercase tracking-wide text-zinc-500">Suggested prompts</p>
            <ul className="space-y-2">
              {file.prompts.map((p) => (
                <li key={p}>
                  <button
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-left text-zinc-300 hover:border-zinc-700"
                    onClick={() => {
                      setInput((prev) => (prev ? `${prev}\n` : "") + p + "\n");
                      inputRef.current?.focus();
                    }}
                  >
                    {p}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 ${
                m.role === "user" ? "bg-indigo-600/20 ring-1 ring-indigo-500/30" : "border border-zinc-800 bg-zinc-900/60"
              }`}
            >
              <Markdown text={m.content} />
            </div>
          </div>
        ))}

        {status === "submitted" && <p className="text-xs text-zinc-500">Thinking…</p>}
        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {errorText(error.message)}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <div className="shrink-0 space-y-2 border-t border-zinc-800 p-3">
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.label}
              disabled={busy}
              onClick={c.run}
              className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-zinc-300 hover:border-indigo-500/50 hover:text-indigo-200 disabled:opacity-50"
            >
              {c.label}
            </button>
          ))}
        </div>
        {notice && <p className="text-xs text-amber-300">{notice}</p>}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={Math.min(8, Math.max(2, input.split("\n").length))}
            placeholder={isReview ? "Write your review notes…" : "Explain what this code does…"}
            className="min-h-[3rem] flex-1 resize-none rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500"
          />
          {busy ? (
            <button onClick={stop} className="rounded-lg bg-zinc-800 px-3 py-2 text-sm hover:bg-zinc-700">
              Stop
            </button>
          ) : (
            <button
              onClick={() => send(input)}
              disabled={!input.trim()}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-40"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
