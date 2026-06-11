import type { Metadata } from "next";
import "./globals.css";
import { getSession } from "@/lib/session";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "RegDocs AI — Secure Document Intelligence Portal (demo)",
  description:
    "Demo prototype: RAG knowledge base over uploaded documents, structured AI compliance reviews, and PDF / Word / Excel report generation behind login, RBAC, and an audit trail.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <body className="min-h-screen">
        {session && <Nav user={session} />}
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
