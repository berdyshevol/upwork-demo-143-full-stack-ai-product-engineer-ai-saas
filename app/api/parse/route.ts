import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionValue } from "@/lib/session";
import type { Chunk, DocKind } from "@/lib/corpus";

export const runtime = "nodejs";

// Caps on *decompressed* content — the 10 MB upload limit alone doesn't stop
// zip bombs (DOCX/XLSX are zip containers). Production additionally parses in
// an isolated worker with a hard memory limit.
const MAX_TEXT_CHARS = 2_000_000;
const MAX_SHEETS = 20;
const MAX_ROWS_PER_SHEET = 5_000;
const MAX_CELL_CHARS = 500;

/**
 * Parses an uploaded PDF / DOCX / XLSX / TXT into citable chunks and returns
 * them to the browser. The file is processed in memory and never persisted —
 * the visitor's knowledge base lives in their own browser storage (demo-grade
 * customer data separation; production uses per-tenant object storage + RLS).
 */
export async function POST(req: NextRequest) {
  const session = verifySessionValue(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large (10 MB demo limit)" }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name;
  const lower = name.toLowerCase();

  let kind: DocKind;
  let chunks: Chunk[];
  try {
    if (lower.endsWith(".pdf")) {
      kind = "pdf";
      const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
      const parsed = await pdfParse(buffer);
      chunks = chunkText(parsed.text.slice(0, MAX_TEXT_CHARS), "part");
    } else if (lower.endsWith(".docx")) {
      kind = "docx";
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      chunks = chunkText(result.value.slice(0, MAX_TEXT_CHARS), "part");
    } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      kind = "xlsx";
      const XLSX = await import("xlsx");
      const wb = XLSX.read(buffer, { type: "buffer" });
      chunks = [];
      for (const sheetName of wb.SheetNames.slice(0, MAX_SHEETS)) {
        const rows: string[][] = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {
          header: 1,
          raw: false,
          defval: "",
        });
        const text = rows
          .slice(0, MAX_ROWS_PER_SHEET)
          .filter((r) => r.some((c) => String(c).trim() !== ""))
          .map((r) => r.map((c) => String(c).trim().slice(0, MAX_CELL_CHARS)).join(" | "))
          .join("\n")
          .slice(0, MAX_TEXT_CHARS);
        for (const c of chunkText(text, `Sheet ${sheetName}, part`)) chunks.push(c);
      }
    } else if (lower.endsWith(".txt") || lower.endsWith(".md")) {
      kind = "txt";
      chunks = chunkText(buffer.toString("utf8").slice(0, MAX_TEXT_CHARS), "part");
    } else {
      return NextResponse.json(
        { error: "Unsupported file type. Upload PDF, DOCX, XLSX, or TXT." },
        { status: 415 },
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: `Could not parse "${name}": ${err instanceof Error ? err.message : "unknown error"}` },
      { status: 422 },
    );
  }

  if (chunks.length === 0) {
    return NextResponse.json({ error: "No readable text found in the file" }, { status: 422 });
  }

  const id = `up-${Date.now()}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
  return NextResponse.json({ id, name, kind, source: "uploaded", chunks });
}

/** Group paragraphs into ~700-character chunks with stable, citable refs. */
function chunkText(text: string, refPrefix: string): Chunk[] {
  const paragraphs = text
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);

  const chunks: Chunk[] = [];
  let current = "";
  const flush = () => {
    if (current.trim().length > 0) {
      const n = chunks.length + 1;
      chunks.push({ id: `c-${n}`, ref: `${refPrefix} ${n}`, text: current.trim() });
      current = "";
    }
  };
  for (const p of paragraphs) {
    if (chunks.length >= 500) break; // hard cap per document
    if (current.length + p.length > 700 && current.length > 0) flush();
    current = current ? `${current}\n${p}` : p;
    if (current.length > 1400) flush();
  }
  flush();
  return chunks.slice(0, 500);
}
