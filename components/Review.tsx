"use client";

import { useEffect, useState } from "react";
import type { Session } from "@/lib/session";
import type { Finding, KbDoc } from "@/lib/corpus";
import { allDocs } from "@/lib/kb";
import { runComplianceReview, getByok, isLive } from "@/lib/llm";
import { recordAudit } from "@/lib/audit";

const SEVERITY_BADGE: Record<string, string> = {
  High: "bg-red-100 text-red-700",
  Medium: "bg-amber-100 text-amber-800",
  Low: "bg-slate-200 text-slate-700",
};

export default function Review({ user }: { user: Session }) {
  const [docs, setDocs] = useState<KbDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [running, setRunning] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const d = allDocs();
    setDocs(d);
    if (d.length > 0) setSelectedId(d[0].id);
    setLive(isLive(getByok()));
  }, []);

  const selected = docs.find((d) => d.id === selectedId) ?? null;

  async function run() {
    if (!selected) return;
    setRunning(true);
    setError(null);
    setFindings(null);
    try {
      const result = await runComplianceReview(selected);
      setFindings(result);
      recordAudit(user.email, "workflow.run", selected.name);
    } catch (err) {
      setError(
        `Live AI call failed: ${err instanceof Error ? err.message : "unknown error"}. Check your API key in Settings, or clear it to use mock mode.`,
      );
    } finally {
      setRunning(false);
    }
  }

  async function exportReport(format: "pdf" | "docx" | "xlsx") {
    if (!selected || !findings) return;
    setExporting(format);
    setError(null);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          title: `Compliance review — ${selected.name}`,
          documentName: selected.name,
          generatedBy: user.email,
          findings,
        }),
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `compliance-report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      recordAudit(user.email, `report.export.${format}`, selected.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Compliance review workflow</h1>
        <p className="mt-1 text-sm text-slate-500">
          Structured AI workflow: the selected document is reviewed for gaps and missing
          controls, producing schema-validated findings you can export as PDF, Word, or Excel.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        {!live && (
          <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Mock mode: findings are deterministic demo output. Choose a provider and paste your
            API key in Settings to enable live AI.
          </p>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <div className="grow">
            <label className="block text-sm font-medium text-slate-700">Document</label>
            <select
              value={selectedId}
              onChange={(e) => { setSelectedId(e.target.value); setFindings(null); }}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
              data-testid="doc-select"
            >
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={run}
            disabled={running || !selected}
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
          >
            {running ? "Reviewing…" : "Run compliance review"}
          </button>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {findings && (
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">
                Findings <span className="text-slate-400">({findings.length})</span>
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => exportReport("pdf")}
                  disabled={exporting !== null}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  data-testid="export-pdf"
                >
                  {exporting === "pdf" ? "Exporting…" : "Export PDF"}
                </button>
                <button
                  onClick={() => exportReport("docx")}
                  disabled={exporting !== null}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  data-testid="export-docx"
                >
                  {exporting === "docx" ? "Exporting…" : "Export Word"}
                </button>
                <button
                  onClick={() => exportReport("xlsx")}
                  disabled={exporting !== null}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  data-testid="export-xlsx"
                >
                  {exporting === "xlsx" ? "Exporting…" : "Export Excel"}
                </button>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm" data-testid="findings-table">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Finding</th>
                    <th className="py-2 pr-3">Citation</th>
                    <th className="py-2">Recommendation</th>
                  </tr>
                </thead>
                <tbody>
                  {findings.map((f, i) => (
                    <tr key={i} className="border-b border-slate-100 align-top">
                      <td className="py-3 pr-3 text-slate-400">{i + 1}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${SEVERITY_BADGE[f.severity] ?? SEVERITY_BADGE.Low}`}
                        >
                          {f.severity}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-slate-800">{f.finding}</td>
                      <td className="py-3 pr-3 text-xs text-slate-500">{f.citation}</td>
                      <td className="py-3 text-slate-700">{f.recommendation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
