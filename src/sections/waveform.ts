// Waveform fallback for projects without media: ~90 vertical bars in rose gold (every 7th in
// gold), heights from layered sine waves, gently animated. Paused off screen and drawn once
// (still) under reduced motion.

import { Ticker } from '../hero/ticker';

const BARS = 90;

export function initWaveforms(reduced: boolean): void {
  const canvases = [...document.querySelectorAll<HTMLCanvasElement>('.slide__wave')];
  if (!canvases.length) return;

  const css = getComputedStyle(document.documentElement);
  const rose = css.getPropertyValue('--rose').trim() || '#E3A497';
  const roseHi = css.getPropertyValue('--rose-hi').trim() || '#F2C4B8';
  const gold = css.getPropertyValue('--gold-flat').trim() || '#D6BE8A';

  const visible = new Set<HTMLCanvasElement>();
  const ticker = new Ticker();
  let t = 0;

  const draw = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const left = w * 0.1;
    const span = w * 0.8;
    const step = span / BARS;
    const barW = Math.max(1.5, step * 0.45);
    const mid = h * 0.4; // sits above the copy block
    const maxH = h * 0.42;
    const grad = ctx.createLinearGradient(0, mid - maxH / 2, 0, mid + maxH / 2);
    grad.addColorStop(0, roseHi);
    grad.addColorStop(1, rose);

    for (let i = 0; i < BARS; i++) {
      const x = i / (BARS - 1);
      const envelope = Math.sin(Math.PI * x) ** 0.8; // quieter at the ends
      const v =
        0.55 * Math.abs(Math.sin(i * 0.19 + t * 1.1)) +
        0.3 * Math.abs(Math.sin(i * 0.53 - t * 1.7)) +
        0.15 * Math.abs(Math.sin(i * 1.31 + t * 2.6));
      const bh = Math.max(3, maxH * envelope * v);
      ctx.fillStyle = i % 7 === 6 ? gold : grad;
      const bx = left + i * step;
      ctx.beginPath();
      ctx.roundRect(bx, mid - bh / 2, barW, bh, barW / 2);
      ctx.fill();
    }
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const c = e.target as HTMLCanvasElement;
      if (e.isIntersecting) {
        visible.add(c);
        draw(c);
      } else visible.delete(c);
    }
    if (!reduced && visible.size) ticker.wake();
  });
  for (const c of canvases) io.observe(c);

  window.addEventListener('resize', () => canvases.forEach(draw));
  if (reduced) return;

  ticker.add((dt) => {
    if (!visible.size || document.visibilityState !== 'visible') return false;
    t += dt;
    visible.forEach(draw);
    return true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && visible.size) ticker.wake();
  });
}
