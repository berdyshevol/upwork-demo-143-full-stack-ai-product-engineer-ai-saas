"use client";

export interface AuditEvent {
  ts: string;
  user: string;
  action: string;
  resource: string;
}

const AUDIT_KEY = "audit";

// A few fixed example events so the admin view demonstrates the trail before
// the visitor has done anything. Live events from this browser session are
// appended below them.
export const SEEDED_EVENTS: AuditEvent[] = [
  { ts: "2026-06-10T14:02:11Z", user: "admin@demo.com", action: "login", resource: "portal" },
  { ts: "2026-06-10T14:03:42Z", user: "admin@demo.com", action: "workflow.run", resource: "Global AML & KYC Policy (excerpt).pdf" },
  { ts: "2026-06-10T14:05:09Z", user: "admin@demo.com", action: "report.export.pdf", resource: "Compliance review — Global AML & KYC Policy" },
  { ts: "2026-06-09T09:21:55Z", user: "analyst@demo.com", action: "kb.query", resource: "\"vendor incident notification deadline\"" },
];

export function recordAudit(user: string, action: string, resource: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(AUDIT_KEY);
    const events: AuditEvent[] = raw ? JSON.parse(raw) : [];
    events.push({ ts: new Date().toISOString(), user, action, resource });
    window.localStorage.setItem(AUDIT_KEY, JSON.stringify(events));
  } catch {
    // audit is best-effort in the demo
  }
}

export function listAudit(): AuditEvent[] {
  let session: AuditEvent[] = [];
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(AUDIT_KEY);
      session = raw ? JSON.parse(raw) : [];
    } catch {
      session = [];
    }
  }
  return [...session, ...SEEDED_EVENTS].sort((a, b) => (a.ts < b.ts ? 1 : -1));
}
