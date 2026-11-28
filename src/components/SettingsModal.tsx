"use client";

import { useState } from "react";
import { getSettings, saveSettings, type Settings } from "@/lib/client";

const inputCls =
  "w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500";

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState<Settings>(() => getSettings());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-semibold">Settings</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Optional overrides for the keys in <code>.env.local</code>. Stored in <code>sessionStorage</code> only and
            sent to this app&apos;s API routes via request headers.
          </p>
        </div>

        <label className="block space-y-1 text-sm">
          <span className="text-zinc-300">GitHub token</span>
          <input
            type="password"
            className={inputCls}
            placeholder="ghp_… (public_repo / read-only)"
            value={s.githubToken ?? ""}
            onChange={(e) => setS({ ...s, githubToken: e.target.value })}
          />
        </label>

        <label className="block space-y-1 text-sm">
          <span className="text-zinc-300">AI provider</span>
          <select
            className={inputCls}
            value={s.provider ?? "openai"}
            onChange={(e) => setS({ ...s, provider: e.target.value as Settings["provider"] })}
          >
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic</option>
          </select>
        </label>

        <label className="block space-y-1 text-sm">
          <span className="text-zinc-300">AI API key</span>
          <input
            type="password"
            className={inputCls}
            placeholder="sk-…"
            value={s.aiKey ?? ""}
            onChange={(e) => setS({ ...s, aiKey: e.target.value })}
          />
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button className="rounded-md px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800" onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium hover:bg-indigo-500"
            onClick={() => {
              saveSettings({
                githubToken: s.githubToken?.trim() || undefined,
                provider: s.provider,
                aiKey: s.aiKey?.trim() || undefined,
              });
              onClose();
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
