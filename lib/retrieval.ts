import type { Chunk, KbDoc } from "./corpus";

export interface Hit {
  doc: KbDoc;
  chunk: Chunk;
  score: number;
}

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "is", "are",
  "what", "which", "who", "how", "when", "do", "does", "be", "with", "by",
  "at", "as", "it", "this", "that", "from", "we", "our", "their", "its",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/**
 * Transparent lexical TF-IDF scorer — deliberately simple and inspectable for
 * the demo. The production build swaps this module for embedding retrieval
 * over pgvector (same Hit interface, so nothing upstream changes).
 */
export function retrieve(question: string, docs: KbDoc[], k = 4): Hit[] {
  const queryTerms = Array.from(new Set(tokenize(question)));
  if (queryTerms.length === 0) return [];

  const all: { doc: KbDoc; chunk: Chunk; terms: Map<string, number> }[] = [];
  for (const doc of docs) {
    for (const chunk of doc.chunks) {
      const terms = new Map<string, number>();
      for (const t of tokenize(chunk.text)) terms.set(t, (terms.get(t) ?? 0) + 1);
      all.push({ doc, chunk, terms });
    }
  }
  const n = all.length || 1;
  const df = new Map<string, number>();
  for (const q of queryTerms) {
    df.set(q, all.filter((c) => c.terms.has(q)).length);
  }

  const hits: Hit[] = [];
  for (const c of all) {
    let score = 0;
    for (const q of queryTerms) {
      const tf = c.terms.get(q);
      if (!tf) continue;
      const idf = Math.log(1 + n / (1 + (df.get(q) ?? 0)));
      score += (1 + Math.log(tf)) * idf;
    }
    if (score > 0) {
      // normalize long chunks slightly so verbosity doesn't dominate
      score = score / Math.sqrt(Math.max(c.terms.size, 1));
      hits.push({ doc: c.doc, chunk: c.chunk, score });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, k);
}
