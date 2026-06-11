"use client";

import { useEffect, useRef, useState } from "react";
import type { Session } from "@/lib/session";
import type { KbDoc } from "@/lib/corpus";
import { allDocs, addUploaded, removeUploaded } from "@/lib/kb";
import { retrieve } from "@/lib/retrieval";
import { answerQuestion, getByok, isLive } from "@/lib/llm";
import type { Answer } from "@/lib/mock-ai";
import { recordAudit } from "@/lib/audit";

const KIND_BADGE: Record<string, string> = {
  pdf: "bg-red-100 text-red-700",
  docx: "bg-blue-100 text-blue-700",
  xlsx: "bg-emerald-100 text-emerald-700",
  txt: "bg-slate-200 text-slate-700",
};

export default function Workspace({ user }: { user: Session }) {
  const [docs, setDocs] = useState<KbDoc[]>([]);
  const [live, setLive] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [asking, setAsking] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDocs(allDocs());
    setLive(isLive(getByok()));
  }, []);

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/parse", { method: "POST", body: form });
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setUploadError(body.error ?? "Upload failed");
      return;
    }
    const doc = (await res.json()) as KbDoc;
    addUploaded(doc);
    recordAudit(user.email, "kb.upload", doc.name);
    setDocs(allDocs());
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAnswer(null);
    try {
      const hits = retrieve(question, docs);
      const a = await answerQuestion(question, hits);
      setAnswer(a);
      recordAudit(user.email, "kb.query", question.trim());
    } catch (err) {
      setAnswer({
        text: `Live AI call failed: ${err instanceof Error ? err.message : "unknown error"}. Check your API key in Settings, or clear it to use mock mode.`,
        sources: [],
      });
    } finally {
      setAsking(false);
    }
  }

  function remove(id: string, name: string) {
    removeUploaded(id);
    recordAudit(user.email, "kb.remove", name);
    setDocs(allDocs());
  }

  const totalChunks = docs.reduce((s, d) => s + d.chunks.length, 0);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge base</h1>
        <p className="mt-1 text-sm text-slate-500">
          {docs.length} documents · {totalChunks} indexed chunks · retrieval: lexical TF-IDF
          (demo) — pgvector + embeddings in production
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Documents</h2>
              <label className="cursor-pointer rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-900">
                {uploading ? "Parsing…" : "Upload"}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.xlsx,.xls,.txt,.md"
                  className="hidden"
                  onChange={onUpload}
                  data-testid="file-input"
                />
              </label>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              PDF, Word, Excel, or TXT. Parsed server-side into citable chunks; uploads stay in
              your browser only (per-visitor data separation).
            </p>
            {uploadError && <p className="mt-2 text-sm text-red-600">{uploadError}</p>}
            <ul className="mt-4 divide-y divide-slate-100">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{d.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span
                        className={`mr-2 inline-block rounded px-1.5 py-0.5 font-semibold uppercase ${KIND_BADGE[d.kind] ?? KIND_BADGE.txt}`}
                      >
                        {d.kind}
                      </span>
                      {d.chunks.length} chunks · {d.source}
                    </p>
                  </div>
                  {d.source === "uploaded" && (
                    <button
                      onClick={() => remove(d.id, d.name)}
                      className="shrink-0 text-xs text-slate-400 hover:text-red-600"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lg:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Ask the knowledge base</h2>
            {!live && (
              <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Mock mode: answers are deterministic and assembled from retrieved passages.
                Choose a provider and paste your API key in Settings to enable live AI.
              </p>
            )}
            <form onSubmit={ask} className="mt-3 flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. What are the customer due diligence requirements?"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                data-testid="question-input"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="shrink-0 rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
              >
                {asking ? "Thinking…" : "Ask"}
              </button>
            </form>

            {answer && (
              <div className="mt-5">
                <p
                  className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-800"
                  data-testid="answer-text"
                >
                  {answer.text}
                </p>
                {answer.sources.length > 0 && (
                  <div className="mt-4" data-testid="answer-sources">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Sources
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {answer.sources.map((s) => (
                        <li key={s.n} className="rounded-md border border-slate-200 p-3 text-xs">
                          <p className="font-semibold text-slate-700">
                            [{s.n}] {s.docName} — {s.ref}
                          </p>
                          <p className="mt-1 text-slate-500">{s.text}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
