// Text embeddings for the semantic site search, with a Model2Vec static model
// (minishlab/potion-base, MIT licence): each word piece has a fixed vector, and a text's
// embedding is the mean of its pieces' vectors, normalised. No neural network runs, so it's
// fast and small enough to use in the browser. Shared by the browser search
// (src/sections/search.ts) and scripts/make-search-model.mjs.
//
// The tokenizer is BERT's uncased WordPiece (what the model was distilled with): lowercase,
// strip accents, split on spaces and punctuation, then split each word into the longest
// pieces found in the vocabulary ("##" marks a piece that continues a word).

export interface StaticModel {
  vocab: Map<string, number>;
  dim: number;
  /** One row of `dim` int8 values per vocabulary entry. */
  rows: Int8Array;
  /** Each row's scale: value = int8 * scale. */
  scales: Float32Array;
}

/** Builds a model from vocab.txt (one piece per line) and the packed vectors file. */
export function loadModel(vocabText: string, packed: ArrayBuffer, dim: number): StaticModel {
  const words = vocabText.split('\n');
  if (words[words.length - 1] === '') words.pop();
  const vocab = new Map<string, number>();
  words.forEach((w, i) => vocab.set(w, i));
  const n = words.length;
  // Layout: n float32 scales, then n * dim int8 values.
  const scales = new Float32Array(packed, 0, n);
  const rows = new Int8Array(packed, n * 4, n * dim);
  return { vocab, dim, rows, scales };
}

const isPunct = (c: string) => /\p{P}/u.test(c) || /[!-/:-@[-`{-~]/.test(c);
const isCjk = (cp: number) =>
  (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x20000 && cp <= 0x2fa1f);

/** BERT basic tokenisation: normalise, then split into words and punctuation marks. */
function basicTokens(text: string): string[] {
  const clean = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u0000�\p{Cc}]/gu, ' ');
  const out: string[] = [];
  let word = '';
  const flush = () => {
    if (word) out.push(word);
    word = '';
  };
  for (const c of clean) {
    if (/\s/.test(c)) flush();
    else if (isPunct(c) || isCjk(c.codePointAt(0)!)) {
      flush();
      out.push(c);
    } else word += c;
  }
  flush();
  return out;
}

/** Vocabulary ids of a text's word pieces (unknown words are skipped). */
export function tokenize(text: string, vocab: Map<string, number>): number[] {
  const ids: number[] = [];
  for (const word of basicTokens(text)) {
    if (word.length > 100) continue;
    const pieces: number[] = [];
    let start = 0;
    let ok = true;
    while (start < word.length) {
      let end = word.length;
      let id: number | undefined;
      while (start < end) {
        const piece = (start > 0 ? '##' : '') + word.slice(start, end);
        id = vocab.get(piece);
        if (id !== undefined) break;
        end--;
      }
      if (id === undefined) {
        ok = false;
        break;
      }
      pieces.push(id);
      start = end;
    }
    if (ok) ids.push(...pieces);
  }
  return ids;
}

/** The normalised embedding of a text, or null if none of its words are known. */
export function embed(model: StaticModel, text: string): Float32Array | null {
  const ids = tokenize(text, model.vocab);
  if (!ids.length) return null;
  const { dim, rows, scales } = model;
  const v = new Float32Array(dim);
  for (const id of ids) {
    const s = scales[id];
    const o = id * dim;
    for (let j = 0; j < dim; j++) v[j] += rows[o + j] * s;
  }
  let norm = 0;
  for (let j = 0; j < dim; j++) norm += v[j] * v[j];
  norm = Math.sqrt(norm) || 1;
  for (let j = 0; j < dim; j++) v[j] /= norm;
  return v;
}

/**
 * The embedding of a search query, or null when none of its words is a whole word the model knows
 * (then its pieces would match at random: "xyzzy" is x + yz + zy).
 */
export function embedQuery(model: StaticModel, text: string): Float32Array | null {
  const known = basicTokens(text).some((w) => w.length > 1 && model.vocab.has(w));
  return known ? embed(model, text) : null;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += a[j] * b[j];
  return s;
}
