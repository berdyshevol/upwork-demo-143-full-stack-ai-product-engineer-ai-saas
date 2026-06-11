"use client";

import { SEEDED_DOCS, type KbDoc } from "./corpus";

const UPLOADED_KEY = "uploadedDocs";

/**
 * Uploaded documents live in the visitor's own browser storage — per-visitor
 * data separation for the demo. Nothing a visitor uploads persists on the
 * server. (Production: per-tenant Postgres + pgvector behind RLS, files in
 * object storage under tenant-prefixed keys with signed URLs.)
 */
export function loadUploaded(): KbDoc[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(UPLOADED_KEY);
    return raw ? (JSON.parse(raw) as KbDoc[]) : [];
  } catch {
    return [];
  }
}

export function addUploaded(doc: KbDoc): void {
  const docs = loadUploaded().filter((d) => d.id !== doc.id);
  docs.push(doc);
  window.localStorage.setItem(UPLOADED_KEY, JSON.stringify(docs));
}

export function removeUploaded(id: string): void {
  const docs = loadUploaded().filter((d) => d.id !== id);
  window.localStorage.setItem(UPLOADED_KEY, JSON.stringify(docs));
}

export function allDocs(): KbDoc[] {
  return [...SEEDED_DOCS, ...loadUploaded()];
}
