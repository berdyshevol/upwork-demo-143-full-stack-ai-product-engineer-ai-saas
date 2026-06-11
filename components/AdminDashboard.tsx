"use client";

import { useEffect, useState } from "react";
import type { Session } from "@/lib/session";
import { allDocs } from "@/lib/kb";
import { listAudit, type AuditEvent } from "@/lib/audit";

const USERS = [
  { email: "admin@demo.com", name: "Avery Admin", role: "admin", status: "Active" },
  { email: "analyst@demo.com", name: "Dana Analyst", role: "analyst", status: "Active" },
];

export default function AdminDashboard({ user }: { user: Session }) {
  const [stats, setStats] = useState({ docs: 0, chunks: 0 });
  const [events, setEvents] = useState<AuditEvent[]>([]);

  useEffect(() => {
    const docs = allDocs();
    setStats({ docs: docs.length, chunks: docs.reduce((s, d) => s + d.chunks.length, 0) });
    setEvents(listAudit());
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Admin dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Signed in as {user.email}. User management, knowledge-base stats, and the audit trail.
        </p>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Users</p>
          <p className="mt-1 text-3xl font-semibold">{USERS.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Documents indexed
          </p>
          <p className="mt-1 text-3xl font-semibold">{stats.docs}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Knowledge-base chunks
          </p>
          <p className="mt-1 text-3xl font-semibold">{stats.chunks}</p>
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Users</h2>
        <table className="mt-3 w-full text-left text-sm" data-testid="users-table">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Role</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {USERS.map((u) => (
              <tr key={u.email} className="border-b border-slate-100">
                <td className="py-2.5 pr-3 font-medium text-slate-800">{u.email}</td>
                <td className="py-2.5 pr-3">{u.name}</td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${
                      u.role === "admin" ? "bg-brand-700 text-white" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="py-2.5 text-emerald-700">{u.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Audit trail</h2>
        <p className="mt-1 text-xs text-slate-500">
          Login, upload, query, workflow, and export events. Demo events are recorded in this
          browser session; production writes an append-only Postgres audit table.
        </p>
        <table className="mt-3 w-full text-left text-sm" data-testid="audit-table">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Timestamp (UTC)</th>
              <th className="py-2 pr-3">User</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2">Resource</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="py-2 pr-3 font-mono text-xs text-slate-500">
                  {e.ts.replace("T", " ").replace(/\.\d+Z$/, "Z")}
                </td>
                <td className="py-2 pr-3">{e.user}</td>
                <td className="py-2 pr-3 font-medium text-slate-800">{e.action}</td>
                <td className="py-2 text-slate-600">{e.resource}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
