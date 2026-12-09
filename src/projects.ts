// Entry for the All projects page: filters, hover preview, cursor and the shared Contact section.

import { CURSOR } from './config';
import { Cursor } from './hero/cursor';
import { damp, Ticker } from './hero/ticker';
import { initContact } from './sections/contact';
import { initHeader } from './sections/header';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const ticker = new Ticker();

// ── Filter chips (state kept in ?filter=…) ──
function initFilters(): void {
  const chips = [...document.querySelectorAll<HTMLButtonElement>('.chip')];
  const rows = [...document.querySelectorAll<HTMLElement>('.prow')];
  const status = document.getElementById('allp-status');
  const valid = new Set(chips.map((c) => c.dataset.filter));

  const apply = (value: string, animate: boolean) => {
    for (const c of chips) c.setAttribute('aria-pressed', String(c.dataset.filter === value));
    let shown = 0;
    for (const row of rows) {
      const show = value === 'all' || (row.dataset.category ?? '').split(' ').includes(value);
      if (show) {
        shown++;
        if (row.hidden || row.classList.contains('is-hiding')) {
          row.hidden = false;
          row.classList.add('is-hiding');
          // Two frames so the fade-in transition starts from opacity 0.
          requestAnimationFrame(() => requestAnimationFrame(() => row.classList.remove('is-hiding')));
        }
      } else if (!row.hidden) {
        if (!animate || reduced) {
          row.hidden = true;
          row.classList.remove('is-hiding');
          continue;
        }
        row.classList.add('is-hiding');
        window.setTimeout(() => {
          if (row.classList.contains('is-hiding')) row.hidden = true;
        }, 200);
      }
    }
    if (status) status.textContent = `Showing ${shown} project${shown === 1 ? '' : 's'}`;
    const url = new URL(window.location.href);
    if (value === 'all') url.searchParams.delete('filter');
    else url.searchParams.set('filter', value);
    history.replaceState(null, '', url);
  };

  for (const c of chips) c.addEventListener('click', () => apply(c.dataset.filter ?? 'all', true));
  const initial = new URL(window.location.href).searchParams.get('filter');
  if (initial && valid.has(initial) && initial !== 'all') apply(initial, false);
}

// ── Hover preview: follows the cursor, eased like the custom cursor ──
function initPreview(): void {
  const preview = document.querySelector<HTMLElement>('.preview');
  const img = preview?.querySelector('img');
  if (!preview || !img) return;
  const W = 300;
  const H = (W * 10) / 16;
  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let on = false;
  let placed = false;

  const target = (cx: number, cy: number) => {
    // 24px to the right of the cursor; flip to the left near the right edge.
    tx = cx + 24 + W > window.innerWidth - 12 ? cx - 24 - W : cx + 24;
    ty = Math.min(Math.max(cy - H / 2, 12), window.innerHeight - H - 12);
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      target(e.clientX, e.clientY);
      if (!placed) {
        x = tx;
        y = ty;
        placed = true;
      }
      ticker.wake();
    },
    { passive: true },
  );

  for (const row of document.querySelectorAll<HTMLElement>('.prow[data-poster]')) {
    row.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      if (img.getAttribute('src') !== row.dataset.poster) img.src = row.dataset.poster ?? '';
      preview.classList.toggle('is-contain', row.dataset.fit === 'contain');
      preview.classList.toggle('is-portrait', row.dataset.fit === 'portrait');
      if (!on) {
        // Appear at the cursor rather than sliding in from the last row.
        target(e.clientX, e.clientY);
        x = tx;
        y = ty;
      }
      on = true;
      preview.classList.add('is-on');
      ticker.wake();
    });
    row.addEventListener('pointerleave', () => {
      on = false;
      preview.classList.remove('is-on');
    });
  }

  ticker.add((dt) => {
    const k = reduced ? 1 : damp(CURSOR.ease, dt);
    x += (tx - x) * k;
    y += (ty - y) * k;
    preview.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    return Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1;
  });
}

for (const init of [
  initHeader,
  () => finePointer && new Cursor(document.querySelector<HTMLElement>('.cursor')!, ticker, reduced),
  () => initContact(finePointer),
  initFilters,
  () => finePointer && initPreview(),
]) {
  try {
    init();
  } catch (err) {
    console.warn('Projects page init failed:', err);
  }
}
