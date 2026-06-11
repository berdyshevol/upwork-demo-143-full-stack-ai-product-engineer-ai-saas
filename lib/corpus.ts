export type DocKind = "pdf" | "docx" | "xlsx" | "txt";

export interface Chunk {
  id: string;
  ref: string; // human-readable citation anchor, e.g. "§3.1" or "Sheet: Controls, rows 4-9"
  text: string;
}

export interface Finding {
  severity: "High" | "Medium" | "Low";
  finding: string;
  citation: string;
  recommendation: string;
}

export interface KbDoc {
  id: string;
  name: string;
  kind: DocKind;
  source: "seeded" | "uploaded";
  chunks: Chunk[];
  mockFindings?: Finding[];
}

import seeded from "@/data/seed-docs.json";

export const SEEDED_DOCS: KbDoc[] = seeded as KbDoc[];
