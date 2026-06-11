import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// SESSION_SECRET comes from the environment (set per-deployment from a secret
// manager). The baked-in fallback exists only so the demo runs with zero
// config; a production build must set SESSION_SECRET — and would use opaque
// server-side session IDs so sessions can be revoked.
const SECRET = process.env.SESSION_SECRET ?? "regdocs-demo-secret-v1";

export const SESSION_COOKIE = "regdocs_session";

export type Role = "analyst" | "admin";

export interface DemoUser {
  email: string;
  name: string;
  role: Role;
  password: string;
}

export const DEMO_USERS: DemoUser[] = [
  { email: "analyst@demo.com", name: "Dana Analyst", role: "analyst", password: "demo123" },
  { email: "admin@demo.com", name: "Avery Admin", role: "admin", password: "demo123" },
];

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("hex");
}

export function makeSessionValue(email: string, role: Role): string {
  const payload = `${Buffer.from(email).toString("base64url")}.${role}`;
  return `${payload}.${sign(payload)}`;
}

export interface Session {
  email: string;
  role: Role;
  name: string;
}

export function verifySessionValue(value: string | undefined): Session | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = sign(payload);
  const given = parts[2];
  if (expected.length !== given.length) return null;
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(given))) return null;
  const email = Buffer.from(parts[0], "base64url").toString("utf8");
  const user = DEMO_USERS.find((u) => u.email === email);
  if (!user || user.role !== parts[1]) return null;
  return { email: user.email, role: user.role, name: user.name };
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySessionValue(store.get(SESSION_COOKIE)?.value);
}
