"use client";

import { useEffect, useState } from "react";
import type { Session } from "@/lib/session";
import { BYOK_KEY, getByok, type Byok } from "@/lib/llm";
import { recordAudit } from "@/lib/audit";

const MODELS: Record<string, string[]> = {
  anthropic: ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"],
  openai: ["gpt-4o-mini", "gpt-4o", "o1-mini"],
  google: ["gemini-2.0-flash", "gemini-2.5-pro"],
};

const KEY_LABEL: Record<string, string> = {
  anthropic: "Anthropic API key",
  openai: "OpenAI API key",
  google: "Google API key",
};

export default function Settings({ user }: { user: Session }) {
  const [provider, setProvider] = useState<"anthropic" | "openai" | "google">("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(MODELS.anthropic[0]);
  const [saved, setSaved] = useState<Byok | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    const existing = getByok();
    if (existing && existing.provider !== "mock") {
      setProvider(existing.provider);
      setApiKey(existing.apiKey);
      setModel(existing.model);
    }
    setSaved(existing);
  }, []);

  function changeProvider(p: "anthropic" | "openai" | "google") {
    setProvider(p);
    setModel(MODELS[p][0]);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const blob: Byok = { provider, apiKey: apiKey.trim(), model };
    window.localStorage.setItem(BYOK_KEY, JSON.stringify(blob));
    setSaved(blob);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2500);
    recordAudit(user.email, "settings.byok.save", `${provider}/${model}`);
  }

  function clear() {
    window.localStorage.removeItem(BYOK_KEY);
    setSaved(null);
    setApiKey("");
    recordAudit(user.email, "settings.byok.clear", "byok");
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Bring your own key (BYOK). Your key is stored only in this browser&apos;s
          localStorage and AI calls go directly from your browser to the provider — it never
          touches this app&apos;s server and never bills anyone but you.
        </p>
      </div>

      <form onSubmit={save} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700">Provider</label>
        <select
          value={provider}
          onChange={(e) => changeProvider(e.target.value as "anthropic" | "openai" | "google")}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
          data-testid="provider-select"
        >
          <option value="anthropic">Anthropic</option>
          <option value="openai">OpenAI</option>
          <option value="google">Google</option>
        </select>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          {KEY_LABEL[provider]}
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="Paste your API key"
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
          data-testid="apikey-input"
        />

        <label className="mt-4 block text-sm font-medium text-slate-700">Model</label>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
          data-testid="model-select"
        >
          {MODELS[provider].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="submit"
            disabled={!apiKey.trim()}
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
            data-testid="byok-save"
          >
            Save
          </button>
          <button
            type="button"
            onClick={clear}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            data-testid="byok-clear"
          >
            Clear
          </button>
          {savedFlash && <span className="text-sm font-medium text-emerald-700">Saved</span>}
        </div>

        <p className="mt-4 text-xs text-slate-500">
          {saved && saved.provider !== "mock" && saved.apiKey
            ? `Live AI enabled: ${saved.provider} / ${saved.model}`
            : "No key saved — the demo runs in mock mode (deterministic answers, no external calls)."}
        </p>
      </form>
    </div>
  );
}
