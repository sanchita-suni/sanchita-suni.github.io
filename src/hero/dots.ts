// Dot portrait: samples me-sample.webp onto a screen-space grid that covers exactly the same
// box as the photo, then springs scattered dots into place.
// Rendering: WebGL points when available (see dots-gl.ts for why), otherwise Canvas 2D,
// where dots are grouped by (colour, brightness level) and each group is one path + one fill().

import { DOTS } from '../config';
import { GLDots } from './dots-gl';
import { coverBox } from './frame';

export interface Sample {
  width: number;
  height: number;
  /** Luminance 0..1, row-major. */
  lum: Float32Array;
}

const LEVELS = 12; // brightness levels → dot radius/opacity
const BUCKETS = LEVELS * 2; // × two colours

export async function loadSample(url: string): Promise<Sample> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const lum = new Float32Array(c.width * c.height);
  for (let i = 0; i < lum.length; i++) lum[i] = data[i * 4] / 255; // grayscale: R = G = B
  return { width: c.width, height: c.height, lum };
}

export interface DotOptions {
  mobile: boolean;
  colors: { gold: string; rose: string };
}

export class DotField {
  private ctx: CanvasRenderingContext2D | null = null;
  private gl: GLDots | null = null;
  private dpr = 1;
  private w = 0;
  private h = 0;

  count = 0;
  private hx = new Float32Array(0);
  private hy = new Float32Array(0);
  private x = new Float32Array(0);
  private y = new Float32Array(0);
  private vx = new Float32Array(0);
  private vy = new Float32Array(0);
  private omega = new Float32Array(0);
  private delay = new Float32Array(0);
  /** Dots are stored grouped by bucket; bucket b spans [bucketStart[b], bucketStart[b+1]). */
  private bucketStart = new Uint32Array(BUCKETS + 1);

  private pointer: { x: number; y: number } | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private hero: HTMLElement,
    private photo: HTMLImageElement,
    private sample: Sample,
    private opts: DotOptions,
  ) {
    // A canvas can only ever have one context type, so pick once.
    const wantGL = DOTS.renderer === 'webgl' || (DOTS.renderer === 'auto' && !opts.mobile);
    this.gl = wantGL ? GLDots.create(canvas, opts.colors.gold, opts.colors.rose) : null;
    if (!this.gl) {
      this.ctx = canvas.getContext('2d', { alpha: true });
      if (!this.ctx) throw new Error('No canvas context available');
    }
  }

  get renderer(): 'webgl' | '2d' {
    return this.gl ? 'webgl' : '2d';
  }

  private radiusOf(level: number, scale = 1): number {
    const t = (level + 0.5) / LEVELS;
    return (DOTS.radiusMin + (DOTS.radiusMax - DOTS.radiusMin) * t) * scale;
  }

  private alphaOf(level: number): number {
    const t = (level + 0.5) / LEVELS;
    return DOTS.alphaMin + (DOTS.alphaMax - DOTS.alphaMin) * t;
  }

  /** (Re)build the grid for the current hero size. `scatter` = start from random positions. */
  build(scatter: boolean): void {
    const W = this.hero.clientWidth;
    const H = this.hero.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resized = W !== this.w || H !== this.h || dpr !== this.dpr;
    this.w = W;
    this.h = H;
    this.dpr = dpr;
    if (resized) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
    }

    const { width: sw, height: sh, lum } = this.sample;
    const box = coverBox(this.photo, W, H, sw, sh);
    const mobile = this.opts.mobile;
    let step = mobile ? DOTS.stepMobile : DOTS.stepDesktop;
    const cap = mobile ? DOTS.maxMobile : DOTS.maxDesktop;
    const th = DOTS.threshold;

    // Bilinear luminance lookup at a hero-space point; -1 if outside the image.
    const lumAt = (px: number, py: number): number => {
      const u = ((px - box.x) / box.w) * sw - 0.5;
      const v = ((py - box.y) / box.h) * sh - 0.5;
      if (u < -0.5 || v < -0.5 || u > sw - 0.5 || v > sh - 0.5) return -1;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(u)));
      const y0 = Math.max(0, Math.min(sh - 1, Math.floor(v)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, u - x0));
      const fy = Math.max(0, Math.min(1, v - y0));
      const a = lum[y0 * sw + x0], b = lum[y0 * sw + x1];
      const c = lum[y1 * sw + x0], d = lum[y1 * sw + x1];
      return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    };

    // Collect candidates; grow the step until we're under the cap.
    let pts: number[] = [];
    for (let attempt = 0; attempt < 8; attempt++) {
      pts = [];
      const ox = (W % step) / 2 + step / 2;
      const oy = (H % step) / 2 + step / 2;
      for (let gy = oy; gy < H; gy += step) {
        for (let gx = ox; gx < W; gx += step) {
          const l = lumAt(gx, gy);
          if (l > th) pts.push(gx, gy, (l - th) / (1 - th));
        }
      }
      const n = pts.length / 3;
      if (n <= cap) break;
      step *= Math.sqrt(n / cap) * 1.01;
    }

    // Sort dots into buckets by (colour, brightness level) so each bucket is one path + one fill.
    const total = pts.length / 3;
    const bucketOf = new Uint8Array(total);
    const counts = new Uint32Array(BUCKETS);
    for (let i = 0; i < total; i++) {
      const level = Math.min(LEVELS - 1, Math.floor(pts[i * 3 + 2] * LEVELS));
      const row = Math.random() < DOTS.roseShare ? 1 : 0;
      const b = row * LEVELS + level;
      bucketOf[i] = b;
      counts[b]++;
    }
    this.bucketStart = new Uint32Array(BUCKETS + 1);
    for (let b = 0; b < BUCKETS; b++) this.bucketStart[b + 1] = this.bucketStart[b] + counts[b];
    const cursor = this.bucketStart.slice(0, BUCKETS);

    const n = total;
    this.count = n;
    this.hx = new Float32Array(n);
    this.hy = new Float32Array(n);
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.omega = new Float32Array(n);
    this.delay = new Float32Array(n);
    const [oMin, oMax] = DOTS.springOmega;

    for (let k = 0; k < n; k++) {
      const i = cursor[bucketOf[k]]++;
      const hx = pts[k * 3], hy = pts[k * 3 + 1];
      this.hx[i] = hx;
      this.hy[i] = hy;
      this.x[i] = scatter ? Math.random() * W : hx;
      this.y[i] = scatter ? Math.random() * H : hy;
      this.omega[i] = oMin + Math.random() * (oMax - oMin);
      this.delay[i] = scatter ? Math.random() * DOTS.releaseJitter : 0;
    }

    if (this.gl) {
      const styles = new Float32Array(n * 3);
      for (let b = 0; b < BUCKETS; b++) {
        const level = b % LEVELS;
        const r = this.radiusOf(level);
        const a = this.alphaOf(level);
        const rose = b < LEVELS ? 0 : 1;
        for (let i = this.bucketStart[b]; i < this.bucketStart[b + 1]; i++) {
          styles[i * 3] = r;
          styles[i * 3 + 1] = a;
          styles[i * 3 + 2] = rose;
        }
      }
      this.gl.setStyles(styles, n);
    }
  }

  /** Put every dot exactly on its home position (end of the intro). */
  rest(): void {
    this.x.set(this.hx);
    this.y.set(this.hy);
    this.vx.fill(0);
    this.vy.fill(0);
  }

  setPointer(p: { x: number; y: number } | null): void {
    this.pointer = p;
  }

  /** Advance the springs. `t` is seconds since the gather started (for release delays). */
  step(dt: number, t: number): void {
    const n = this.count;
    const z = DOTS.springDamping;
    const R = DOTS.rippleRadius;
    const R2 = R * R;
    const S = DOTS.rippleStrength;
    const p = this.pointer;
    const px = p ? p.x : -1e9;
    const py = p ? p.y : -1e9;
    const { x, y, vx, vy, hx, hy, omega, delay } = this;

    // Two half-steps keep the stiffer springs stable at low frame rates.
    const sub = dt > 1 / 50 ? 2 : 1;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < n; i++) {
        if (t < delay[i]) continue;
        const w = omega[i];
        let ax = w * w * (hx[i] - x[i]) - 2 * z * w * vx[i];
        let ay = w * w * (hy[i] - y[i]) - 2 * z * w * vy[i];
        const dx = x[i] - px;
        const dy = y[i] - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = 1 - d / R;
          const push = (S * f * f) / d; // accel magnitude S·f², pointing away from the cursor
          ax += dx * push;
          ay += dy * push;
        }
        vx[i] += ax * h;
        vy[i] += ay * h;
        x[i] += vx[i] * h;
        y[i] += vy[i] * h;
      }
    }
  }

  draw(alpha: number, scale: number): void {
    if (this.gl) {
      this.gl.draw(this.x, this.y, this.w, this.h, this.dpr, alpha, scale);
      return;
    }
    const ctx = this.ctx!;
    const { dpr, x, y, bucketStart } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (alpha <= 0.001) return;
    const colors = [this.opts.colors.gold, this.opts.colors.rose];
    const TAU = Math.PI * 2;
    for (let b = 0; b < BUCKETS; b++) {
      const from = bucketStart[b];
      const to = bucketStart[b + 1];
      if (from === to) continue;
      const level = b % LEVELS;
      const r = this.radiusOf(level, dpr * scale);
      ctx.globalAlpha = this.alphaOf(level) * alpha;
      ctx.fillStyle = colors[b < LEVELS ? 0 : 1];
      ctx.beginPath();
      if (r < 1.1) {
        // sub-pixel dots: a square is indistinguishable and much cheaper
        const d = r * 2;
        for (let i = from; i < to; i++) ctx.rect(x[i] * dpr - r, y[i] * dpr - r, d, d);
      } else {
        for (let i = from; i < to; i++) {
          const X = x[i] * dpr, Y = y[i] * dpr;
          ctx.moveTo(X + r, Y);
          ctx.arc(X, Y, r, 0, TAU);
        }
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Clear and release resources; called once the dots have faded out. */
  dispose(): void {
    if (this.gl) {
      this.gl.clear();
      this.gl.dispose();
    } else if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}
