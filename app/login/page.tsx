"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordAudit } from "@/lib/audit";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("analyst@demo.com");
  const [password, setPassword] = useState("demo123");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Login failed");
      return;
    }
    recordAudit(email, "login", "portal");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto mt-16 max-w-md">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-2xl font-bold text-white">
          R
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">RegDocs AI</h1>
        <p className="mt-1 text-sm text-slate-500">
          Secure document-intelligence portal — demo prototype
        </p>
      </div>

      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
          required
        />
        <label htmlFor="password" className="mt-4 block text-sm font-medium text-slate-700">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
          required
        />
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-5 w-full rounded-md bg-brand-700 py-2 text-sm font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>

        <div className="mt-5 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-700">Demo accounts (password: demo123)</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => { setEmail("analyst@demo.com"); setPassword("demo123"); }}
              className="rounded border border-slate-300 bg-white px-2 py-1 font-medium hover:bg-slate-100"
            >
              analyst@demo.com
            </button>
            <button
              type="button"
              onClick={() => { setEmail("admin@demo.com"); setPassword("demo123"); }}
              className="rounded border border-slate-300 bg-white px-2 py-1 font-medium hover:bg-slate-100"
            >
              admin@demo.com
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
