"use client";

import { generateText, generateObject } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import type { Finding, KbDoc } from "./corpus";
import type { Hit } from "./retrieval";
import { mockAnswer, mockFindings, type Answer } from "./mock-ai";

export interface Byok {
  provider: "anthropic" | "openai" | "google" | "mock";
  apiKey: string;
  model: string;
}

export const BYOK_KEY = "byok";

export function getByok(): Byok | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BYOK_KEY);
    return raw ? (JSON.parse(raw) as Byok) : null;
  } catch {
    return null;
  }
}

export function isLive(byok: Byok | null): boolean {
  return !!byok && byok.provider !== "mock" && !!byok.apiKey && !!byok.model;
}

/**
 * BYOK only: the visitor's key is read from their own localStorage and the
 * call goes browser -> provider directly. No key ever touches this app's
 * server or its deployer's billing.
 */
function modelFor(byok: Byok) {
  switch (byok.provider) {
    case "anthropic":
      return createAnthropic({
        apiKey: byok.apiKey,
        headers: { "anthropic-dangerous-direct-browser-access": "true" },
      })(byok.model);
    case "openai":
      return createOpenAI({ apiKey: byok.apiKey })(byok.model);
    case "google":
      return createGoogleGenerativeAI({ apiKey: byok.apiKey })(byok.model);
    default:
      throw new Error(`Unsupported provider: ${byok.provider}`);
  }
}

export async function answerQuestion(question: string, hits: Hit[]): Promise<Answer> {
  const byok = getByok();
  if (!isLive(byok)) return mockAnswer(question, hits);

  const sources = hits.slice(0, 4).map((h, i) => ({
    n: i + 1,
    docName: h.doc.name,
    ref: h.chunk.ref,
    text: h.chunk.text,
  }));
  const context = sources
    .map((s) => `[${s.n}] ${s.docName} ${s.ref}\n${s.text}`)
    .join("\n\n");
  const { text } = await generateText({
    model: modelFor(byok!),
    system:
      "You are a compliance analyst assistant. Answer ONLY from the provided sources. Cite every claim with the bracketed source number, e.g. [1]. If the sources do not cover the question, say so plainly.",
    prompt: `Sources:\n\n${context}\n\nQuestion: ${question}`,
  });
  return { text, sources };
}

const findingsSchema = z.object({
  findings: z
    .array(
      z.object({
        severity: z.enum(["High", "Medium", "Low"]),
        finding: z.string(),
        citation: z.string(),
        recommendation: z.string(),
      }),
    )
    .min(3)
    .max(8),
});

export async function runComplianceReview(doc: KbDoc): Promise<Finding[]> {
  const byok = getByok();
  if (!isLive(byok)) return mockFindings(doc);

  const context = doc.chunks.map((c) => `${c.ref}: ${c.text}`).join("\n\n");
  const { object } = await generateObject({
    model: modelFor(byok!),
    schema: findingsSchema,
    system:
      "You are a senior compliance reviewer. Produce structured findings strictly grounded in the document excerpts given. Each citation must reference the document name and the section/row reference provided.",
    prompt: `Document: ${doc.name}\n\nExcerpts:\n\n${context}\n\nReview this document for gaps, ambiguities, and missing controls. Return 3-8 findings.`,
  });
  return object.findings.map((f) => ({
    ...f,
    citation: f.citation.includes(doc.name) ? f.citation : `${doc.name} ${f.citation}`,
  }));
}
