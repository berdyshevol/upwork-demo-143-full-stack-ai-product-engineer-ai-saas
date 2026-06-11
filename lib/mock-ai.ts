import type { Finding, KbDoc } from "./corpus";
import type { Hit } from "./retrieval";

export interface AnswerSource {
  n: number;
  docName: string;
  ref: string;
  text: string;
}

export interface Answer {
  text: string;
  sources: AnswerSource[];
}

/**
 * Deterministic mock answer used when no BYOK key is configured. It is still
 * grounded: the text is assembled strictly from the retrieved chunks, with
 * numbered citations — the same contract the live LLM path follows.
 */
export function mockAnswer(question: string, hits: Hit[]): Answer {
  if (hits.length === 0) {
    return {
      text: "No relevant passages were found in the knowledge base for this question. Try rephrasing, or upload a document that covers this topic.",
      sources: [],
    };
  }
  const top = hits.slice(0, 3);
  const sources: AnswerSource[] = top.map((h, i) => ({
    n: i + 1,
    docName: h.doc.name,
    ref: h.chunk.ref,
    text: h.chunk.text,
  }));
  const body = top
    .map((h, i) => {
      const sentence = h.chunk.text.split(/(?<=\.)\s+/)[0] ?? h.chunk.text;
      return `${sentence.trim()} [${i + 1}]`;
    })
    .join(" ");
  return {
    text: `Here is what the indexed documents say about "${question.trim()}": ${body}`,
    sources,
  };
}

const RECOMMENDATIONS = [
  "Assign a named control owner and capture evidence of operation in the audit trail.",
  "Define a measurable SLA and add it to the quarterly compliance report.",
  "Document the procedure and verify it during the next internal review cycle.",
  "Add automated monitoring so exceptions surface without manual review.",
  "Reconcile this clause with the firm's master policy set to remove ambiguity.",
];

/**
 * Deterministic mock findings: seeded documents carry hand-authored findings;
 * uploaded documents get findings derived from obligation-bearing sentences.
 */
export function mockFindings(doc: KbDoc): Finding[] {
  if (doc.mockFindings && doc.mockFindings.length > 0) return doc.mockFindings;

  const severities: Finding["severity"][] = ["High", "Medium", "Medium", "Low", "Low"];
  const obligated = doc.chunks.filter((c) =>
    /(must|shall|required|prohibited|within \d+|no later than)/i.test(c.text),
  );
  const pool = obligated.length > 0 ? obligated : doc.chunks;
  return pool.slice(0, 5).map((chunk, i) => ({
    severity: severities[i % severities.length],
    finding: `The document imposes an obligation that needs an owner, an SLA, and evidence of operation: "${chunk.text.slice(0, 140).trim()}…"`,
    citation: `${doc.name} ${chunk.ref}`,
    recommendation: RECOMMENDATIONS[i % RECOMMENDATIONS.length],
  }));
}
