import { DOTS, IMAGES } from './config';
import { Cursor } from './hero/cursor';
import { loadSample } from './hero/dots';
import { Ticker } from './hero/ticker';
import { runIntro } from './hero/timeline';

declare global {
  interface Window {
    __heroBooted?: boolean;
  }
}

window.__heroBooted = true;

const root = document.documentElement;
const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T;

const hero = $<HTMLElement>('.hero');
const duotone = $<HTMLImageElement>('.hero__photo--duotone');
const canvas = $<HTMLCanvasElement>('.hero__dots');
const cursorEl = $<HTMLElement>('.cursor');

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const mobile = !finePointer || window.innerWidth < DOTS.mobileBreakpoint;

const ticker = new Ticker();

// ── Pause the intro when the hero is off screen or the tab is hidden ──
let heroOnScreen = true;
const isActive = () => heroOnScreen && document.visibilityState === 'visible';
new IntersectionObserver((entries) => {
  heroOnScreen = entries[entries.length - 1].isIntersecting;
  if (heroOnScreen) ticker.wake();
}).observe(hero);
document.addEventListener('visibilitychange', () => {
  if (isActive()) ticker.wake();
});

const cursor = finePointer ? new Cursor(cursorEl, ticker, reduced) : null;

// The dot portrait is the final state. If the GPU drops the WebGL context (rare: driver reset),
// the dots are gone, so fall back to the photo rather than an empty hero.
canvas.addEventListener('webglcontextlost', () => root.classList.remove('dots'));

/**
 * Rejects after `ms` of the page being visible. Browsers defer image decoding in background tabs,
 * so a plain timer would give up on a tab opened in the background before it was ever seen.
 */
function visibleTimeout(ms: number): { promise: Promise<never>; cancel: () => void } {
  let left = ms;
  let start = 0;
  let timer = 0;
  let reject: (err: Error) => void = () => {};
  const promise = new Promise<never>((_, r) => (reject = r));
  const run = () => {
    start = performance.now();
    timer = window.setTimeout(() => {
      cancel();
      reject(new Error('sample load timed out'));
    }, left);
  };
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      if (!timer) run();
    } else if (timer) {
      clearTimeout(timer);
      timer = 0;
      left -= performance.now() - start;
    }
  };
  const cancel = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
  };
  document.addEventListener('visibilitychange', onVisibility);
  if (document.visibilityState === 'visible') run();
  return { promise, cancel };
}

async function boot(): Promise<void> {
  // 'intro' is off under reduced motion (or if the failsafe gave up): draw the finished portrait.
  const intro = root.classList.contains('intro');
  // Phones skip the gather (thousands of dots redrawn every frame is heavy there) and fade the
  // finished portrait in instead.
  const animate = intro && !mobile;
  try {
    // If the sample is very slow (bad network), fall back rather than hold the veil up.
    const timeout = visibleTimeout(2500);
    const sample = await Promise.race([loadSample(import.meta.env.BASE_URL + IMAGES.sample), timeout.promise]);
    timeout.cancel();
    root.classList.add('dots');
    const done = runIntro({
      hero,
      photo: duotone,
      canvas,
      sample,
      ticker,
      mobile,
      animate,
      isActive,
      pointer: (rect) => (cursor ? cursor.heroPointer(rect) : null),
    });
    if (intro && mobile) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
    await done;
  } catch (err) {
    // Fallback: no dots, show the duotone photo and the full text.
    console.warn('Hero dots skipped:', err);
    canvas.hidden = true;
    root.classList.remove('dots');
  }
  root.classList.remove('intro');
}

boot();
