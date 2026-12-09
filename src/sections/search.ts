// Site search: a dialog that looks through search-index.json (built by vite.config.ts from the
// project data, posts and links). Loaded on first use by the header's Search button, / or Ctrl+K.
//
// It's a semantic search: results are ranked by what the query means as well as the words in it
// (src/data/rank.ts), so "robot that catches things" finds the Predictive Catching Arm. The word
// vectors (public/search/, ~2 MB, see scripts/make-search-model.mjs) load in the background the
// first time the dialog opens; until then, and if they fail, results use keywords alone.
// Arrow keys move between the box and the results.

import { embed, embedQuery, loadModel, type StaticModel } from '../data/embed';
import { norm, rank, type Prepared } from '../data/rank';
import type { SearchEntry } from '../data/search';

/** Shown before anything is typed: one click each, and each finds something. */
const SUGGESTIONS = ['Robotics', 'Voice AI', 'Computer vision', 'Hardware', 'Python', 'Murf AI', 'Hackathon'];
const MAX_RESULTS = 10;
const BASE = import.meta.env.BASE_URL;

let dialog: HTMLDialogElement | null = null;
let input: HTMLInputElement;
let list: HTMLUListElement;
let status: HTMLParagraphElement;
let tryRow: HTMLDivElement;
let index: Promise<Prepared[]> | null = null;
let model: StaticModel | null = null;
let modelLoading = false;
let opener: HTMLElement | null = null;

function loadIndex(): Promise<Prepared[]> {
  index ??= fetch(`${BASE}search-index.json`)
    .then((r) => (r.ok ? (r.json() as Promise<SearchEntry[]>) : []))
    .then((entries) => entries.map((entry) => ({ entry, title: norm(entry.title), sub: norm(entry.sub), keys: norm(entry.keys) })))
    .catch(() => {
      index = null; // try again next time
      return [];
    });
  return index;
}

/** Loads the word vectors and embeds every entry's passages, then re-runs the search. */
async function loadMeaning(): Promise<void> {
  if (model || modelLoading) return;
  modelLoading = true;
  try {
    const [meta, vocab, vectors] = await Promise.all([
      fetch(`${BASE}search/model.json`).then((r) => r.json() as Promise<{ dim: number }>),
      fetch(`${BASE}search/vocab.txt`).then((r) => r.text()),
      fetch(`${BASE}search/vectors.bin`).then((r) => r.arrayBuffer()),
    ]);
    const m = loadModel(vocab, vectors, meta.dim);
    for (const p of await loadIndex()) {
      const texts = p.entry.passages?.length ? p.entry.passages : [`${p.entry.title}. ${p.entry.sub}`];
      p.vecs = texts.map((t) => embed(m, t)).filter((v): v is Float32Array => !!v);
    }
    model = m;
    if (dialog?.open) void update();
  } catch {
    // Keywords still work; try again next time the dialog opens.
  } finally {
    modelLoading = false;
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function hit(e: SearchEntry): string {
  const ext = e.external && !e.url.startsWith('mailto:') ? ' target="_blank" rel="noopener"' : '';
  const arrow = e.external ? '&nearr;' : '&rarr;';
  return `<li><a class="search__hit" href="${esc(e.url)}"${ext}>
      <span class="search__kind">${e.kind}</span>
      <span class="search__text"><span class="search__title">${esc(e.title)}</span><span class="search__sub">${esc(e.sub)}</span></span>
      <span class="search__go" aria-hidden="true">${arrow}</span>
    </a></li>`;
}

async function update(): Promise<void> {
  const raw = input.value.trim();
  tryRow.hidden = raw.length > 0;
  if (!raw) {
    list.innerHTML = '';
    status.textContent = '';
    return;
  }
  const all = await loadIndex();
  if (input.value.trim() !== raw) return; // the text changed while the index loaded
  const found = rank(all, raw, model ? embedQuery(model, raw) : null, MAX_RESULTS);
  list.innerHTML = found.map(hit).join('');
  status.textContent = found.length
    ? `${found.length === MAX_RESULTS ? 'Top ' : ''}${found.length} result${found.length === 1 ? '' : 's'}`
    : `Nothing for “${raw}”. Try describing it another way, or a skill or tool.`;
}

function build(): HTMLDialogElement {
  const d = document.createElement('dialog');
  d.className = 'search';
  d.setAttribute('aria-labelledby', 'search-label');
  d.innerHTML = `
    <form class="search__bar" role="search">
      <svg class="search__icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
      <label class="visually-hidden" id="search-label" for="search-input">Search the site</label>
      <input class="search__input" id="search-input" type="search" placeholder="Search projects, skills, or describe what you’re looking for" autocomplete="off" spellcheck="false" enterkeyhint="go" aria-describedby="search-status" />
      <button class="search__close" type="button">Esc<span class="visually-hidden"> (close search)</span></button>
    </form>
    <div class="search__try">
      <p class="search__try-label">Try</p>
      <ul class="search__chips">${SUGGESTIONS.map((s) => `<li><button type="button" class="search__chip">${s}</button></li>`).join('')}</ul>
    </div>
    <p class="search__status" id="search-status" aria-live="polite"></p>
    <ul class="search__results"></ul>`;
  document.body.append(d);

  input = d.querySelector('.search__input')!;
  list = d.querySelector('.search__results')!;
  status = d.querySelector('.search__status')!;
  tryRow = d.querySelector('.search__try')!;

  input.addEventListener('input', () => void update());
  // Enter opens the first result.
  d.querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    // Wait for the results first (the index may still be loading).
    void update().then(() => list.querySelector<HTMLAnchorElement>('.search__hit')?.click());
  });
  d.querySelector('.search__close')!.addEventListener('click', () => d.close());
  for (const chip of d.querySelectorAll<HTMLButtonElement>('.search__chip')) {
    chip.addEventListener('click', () => {
      input.value = chip.textContent ?? '';
      input.focus();
      void update();
    });
  }
  // A click on the backdrop (outside the panel) closes it.
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
  // Following a result closes the dialog (so a link to this page's own sections just scrolls).
  list.addEventListener('click', (e) => {
    if ((e.target as Element).closest('.search__hit')) d.close();
  });
  // Arrow keys: down from the box into the results, up and down between them, up back to the box.
  d.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const hits = [...list.querySelectorAll<HTMLAnchorElement>('.search__hit')];
    if (!hits.length) return;
    const i = hits.indexOf(document.activeElement as HTMLAnchorElement);
    const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : Math.min(i + 1, hits.length - 1)) : i - 1;
    e.preventDefault();
    (next < 0 ? input : hits[next]).focus();
  });
  d.addEventListener('close', () => {
    document.documentElement.classList.remove('search-open');
    opener?.focus({ preventScroll: true });
  });
  return d;
}

export function openSearch(from: HTMLElement): void {
  opener = from;
  dialog ??= build();
  if (dialog.open) return;
  void loadIndex(); // start fetching while the dialog opens
  void loadMeaning();
  document.documentElement.classList.add('search-open');
  dialog.showModal();
  input.focus();
  input.select();
  void update();
}
