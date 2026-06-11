import { NextRequest, NextResponse } from "next/server";

// Edge middleware does a cheap shape check on the session cookie and redirects
// anonymous visitors to /login. Cryptographic verification of the signature
// happens server-side (lib/session.ts) in pages and API routes.
export function middleware(req: NextRequest) {
  const cookie = req.cookies.get("regdocs_session")?.value;
  const looksValid = !!cookie && cookie.split(".").length === 3;
  if (!looksValid) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/review", "/admin", "/settings"],
};
