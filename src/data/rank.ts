// Ranking for the site search: keyword matches and meaning (semantic similarity) together.
// Shared by the browser (src/sections/search.ts) and the search tests.
//
// - Keywords: how well the typed words match the name, the line under it and the hidden keys
//   (stack, categories, year...). A word found at the start of the name counts most.
// - Meaning: the cosine similarity between the query's embedding and the entry's closest
//   passage (src/data/embed.ts), so "safety app" finds Calyx without sharing a word.
// Before the word vectors have loaded, results use keywords alone.

import { cosine } from './embed.ts';
import type { SearchEntry } from './search.ts';

export interface Prepared {
  entry: SearchEntry;
  title: string;
  sub: string;
  keys: string;
  /** Embeddings of the entry's passages, once the model has loaded. */
  vecs?: Float32Array[];
}

export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const KIND_BONUS: Record<SearchEntry['kind'], number> = { Project: 0.03, Page: 0.02, Post: 0.01, Video: 0.005, Link: 0 };
/** Below this similarity a result needs a keyword match to show (or a partial one, above PARTIAL). */
const MIN_MEANING = 0.3;
const PARTIAL = { keywords: 0.05, meaning: 0.2 };

/** Words too common to match on (the meaning part still reads them). */
const STOPWORDS = new Set(
  'a an and are as at be by can did do does for from has have her hers how i in is it its me my of on or she so that the their them they this to was what where which who why with you your'.split(' '),
);

const wordStart = (s: string, i: number) => i === 0 || !/[a-z0-9]/.test(s[i - 1]);

/** 0 to 1: the share of each word's best possible keyword match. */
function keywordScore(p: Prepared, words: string[]): { score: number; all: boolean } {
  let total = 0;
  let all = true;
  for (const word of words) {
    // Plurals match their singular ("incidents" finds "incident").
    const w = word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
    const t = p.title.indexOf(w);
    if (t >= 0) total += wordStart(p.title, t) ? 1 : 0.7;
    else if (p.sub.includes(w)) total += 0.4;
    else {
      const k = p.keys.indexOf(w);
      if (k >= 0) total += wordStart(p.keys, k) ? 0.3 : 0.2;
      else all = false;
    }
  }
  return { score: total / words.length, all };
}

export function rank(items: Prepared[], query: string, queryVec: Float32Array | null, max: number): SearchEntry[] {
  const all = norm(query).split(/[\s,.?!]+/).filter(Boolean);
  if (!all.length) return [];
  const content = all.filter((w) => !STOPWORDS.has(w));
  const words = content.length ? content : all;
  const scored = items.map((p) => {
    const kw = keywordScore(p, words);
    const meaning = queryVec && p.vecs?.length ? Math.max(...p.vecs.map((v) => cosine(queryVec, v))) : 0;
    const shown = kw.all || meaning >= MIN_MEANING || (kw.score >= PARTIAL.keywords && meaning >= PARTIAL.meaning);
    const score = meaning + 0.6 * kw.score + (kw.all ? 0.3 : 0) + KIND_BONUS[p.entry.kind];
    return { p, shown, score, partial: kw.score > 0 };
  });
  // Nothing good enough: fall back to anything that matches at least one of the words.
  const good = scored.filter((r) => r.shown);
  return (good.length ? good : scored.filter((r) => r.partial))
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((r) => r.p.entry);
}
