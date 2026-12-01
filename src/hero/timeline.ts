// Sequences the intro, which ends on the dot portrait (the dots stay as the hero's final state):
//   0.0–1.6  gather  dots spring from random positions into the portrait
//   1.6–2.4  alive   dots hold; the cursor pushes them away (ripple)
//   2.4–3.0  rest    the ripple stops, springs settle, then dots snap exactly into place
//   1.2→     typing  the quoted phrase types itself out
// The clock only advances while the hero is on screen and the tab is visible.
// With `animate: false` (reduced motion) the finished portrait is drawn straight away.

import { TIMELINE } from '../config';
import { DotField, type Sample } from './dots';
import type { Ticker } from './ticker';
import type { Typing } from './typing';

export interface IntroDeps {
  hero: HTMLElement;
  photo: HTMLImageElement;
  canvas: HTMLCanvasElement;
  sample: Sample;
  typing: Typing | null;
  ticker: Ticker;
  mobile: boolean;
  animate: boolean;
  isActive: () => boolean;
  pointer: (rect: DOMRect) => { x: number; y: number } | null;
}

export function runIntro(d: IntroDeps): Promise<void> {
  const css = getComputedStyle(document.documentElement);
  const dots = new DotField(d.canvas, d.hero, d.photo, d.sample, {
    mobile: d.mobile,
    colors: {
      gold: css.getPropertyValue('--gold-flat').trim() || '#D6BE8A',
      rose: css.getPropertyValue('--rose-hi').trim() || '#F2C4B8',
    },
  });

  let t = 0;
  let done = !d.animate;
  dots.build(!done);
  if (done) dots.draw(1, 1);

  // The portrait stays on screen for good, so it is rebuilt (unscattered) on every resize.
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      dots.build(!done && t < TIMELINE.gatherEnd);
      if (done) dots.draw(1, 1);
      else d.ticker.wake();
    }, 150);
  });

  if (done) return Promise.resolve();

  return new Promise((resolve) => {
    const remove = d.ticker.add((dt) => {
      if (!d.isActive()) return false; // paused: off screen or tab hidden
      t += dt;

      const rect = d.hero.getBoundingClientRect();
      dots.setPointer(t < TIMELINE.aliveEnd ? d.pointer(rect) : null);
      dots.step(dt, t);
      d.typing?.update((t - TIMELINE.typingStart) * 1000);

      if (t >= TIMELINE.restEnd) {
        dots.rest(); // exact final positions, then the loop stops
        dots.draw(1, 1);
        done = true;
        remove();
        resolve();
        return false;
      }
      dots.draw(1, 1);
      return true;
    });
  });
}
