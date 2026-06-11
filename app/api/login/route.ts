import { NextRequest, NextResponse } from "next/server";
import { DEMO_USERS, SESSION_COOKIE, makeSessionValue } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { email, password } = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const user = DEMO_USERS.find(
    (u) => u.email === (email ?? "").trim().toLowerCase() && u.password === password,
  );
  if (!user) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }
  const res = NextResponse.json({ email: user.email, name: user.name, role: user.role });
  res.cookies.set(SESSION_COOKIE, makeSessionValue(user.email, user.role), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}
