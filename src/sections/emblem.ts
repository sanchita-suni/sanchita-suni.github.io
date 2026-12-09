// The dot emblem in Selected work: a square of halftone dots, in the hero's gold and rose, that
// starts as Sanchita's portrait and re-forms into each project's icon as its card comes to the
// middle of the screen. Between states the dots scatter a little and settle again, rippling out
// from the centre. Every state is a brightness map on an N x N grid; a dot's size and opacity
// follow its cell's brightness. Under reduced motion it switches states without animating.

const N = 44; // dots per side
const DURATION = 0.95; // seconds for one dot to travel
const SPREAD = 0.35; // seconds of ripple from the centre to the corners
const SCATTER = 2.2; // how far (in cells) a dot drifts mid-transition

type Draw = (ctx: CanvasRenderingContext2D, s: number) => void;

/** Project icons, drawn white on black at size s, then sampled into the grid. Keyed by slug. */
const ICONS: Record<string, Draw> = {
  // A robot arm reaching for a thrown ball.
  'predictive-catching-arm': (c, s) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.fillRect(0.16 * s, 0.84 * s, 0.34 * s, 0.07 * s);
    c.lineWidth = 0.08 * s;
    c.beginPath();
    c.moveTo(0.33 * s, 0.84 * s);
    c.lineTo(0.38 * s, 0.52 * s);
    c.lineTo(0.64 * s, 0.38 * s);
    c.stroke();
    c.beginPath();
    c.arc(0.38 * s, 0.52 * s, 0.065 * s, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 0.045 * s;
    c.beginPath();
    c.moveTo(0.64 * s, 0.38 * s);
    c.lineTo(0.72 * s, 0.29 * s);
    c.moveTo(0.64 * s, 0.38 * s);
    c.lineTo(0.74 * s, 0.42 * s);
    c.stroke();
    c.beginPath();
    c.arc(0.82 * s, 0.2 * s, 0.06 * s, 0, Math.PI * 2);
    c.fill();
    c.setLineDash([0.035 * s, 0.05 * s]);
    c.lineWidth = 0.028 * s;
    c.beginPath();
    c.moveTo(0.97 * s, 0.74 * s);
    c.quadraticCurveTo(1.0 * s, 0.24 * s, 0.86 * s, 0.17 * s);
    c.stroke();
    c.setLineDash([]);
  },
  // Trek Buddy's phone radar: rings, crosshair, a sweep and a buddy.
  'trek-buddy': (c, s) => {
    const cx = 0.5 * s;
    const cy = 0.5 * s;
    c.lineWidth = 0.035 * s;
    for (const r of [0.42, 0.28, 0.14]) {
      c.beginPath();
      c.arc(cx, cy, r * s, 0, Math.PI * 2);
      c.stroke();
    }
    c.lineWidth = 0.02 * s;
    c.beginPath();
    c.moveTo(cx, cy - 0.42 * s);
    c.lineTo(cx, cy + 0.42 * s);
    c.moveTo(cx - 0.42 * s, cy);
    c.lineTo(cx + 0.42 * s, cy);
    c.stroke();
    c.globalAlpha = 0.55;
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, 0.42 * s, -Math.PI * 0.42, -Math.PI * 0.12);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(0.66 * s, 0.34 * s, 0.055 * s, 0, Math.PI * 2);
    c.fill();
  },
  // A fall, drawn as a signal: steady walking, one spike, then stillness.
  'fall-detection': (c, s) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 0.045 * s;
    const pts = [
      [0.05, 0.62], [0.11, 0.55], [0.16, 0.66], [0.22, 0.54], [0.28, 0.65], [0.34, 0.55], [0.4, 0.64],
      [0.46, 0.57], [0.51, 0.1], [0.56, 0.82], [0.61, 0.58], [0.67, 0.63], [0.95, 0.62],
    ];
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)));
    c.stroke();
    c.beginPath();
    c.arc(0.6 * s, 0.86 * s, 0.05 * s, 0, Math.PI * 2);
    c.fill();
  },
};

export interface EmblemState {
  key: string; // 'portrait' or a project slug
  caption: string;
}

export class Emblem {
  private ctx: CanvasRenderingContext2D;
  private masks = new Map<string, Float32Array>();
  private from: Float32Array = new Float32Array(N * N);
  private to: Float32Array = new Float32Array(N * N);
  private delay = new Float32Array(N * N); // ripple delay per dot
  private dir = new Float32Array(N * N * 2); // scatter direction per dot
  private rose = new Uint8Array(N * N); // which dots are rose instead of gold
  private t = Infinity; // seconds into the current transition
  private raf = 0;
  private last = 0;
  private current = '';

  constructor(
    private canvas: HTMLCanvasElement,
    private caption: HTMLElement | null,
    private reduced: boolean,
    private colors: { gold: string; rose: string },
  ) {
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < N * N; i++) {
      const x = (i % N) / (N - 1) - 0.5;
      const y = Math.floor(i / N) / (N - 1) - 0.5;
      this.delay[i] = Math.hypot(x, y) * 2 * SPREAD * (0.8 + Math.random() * 0.4);
      const a = Math.random() * Math.PI * 2;
      this.dir[i * 2] = Math.cos(a);
      this.dir[i * 2 + 1] = Math.sin(a);
      this.rose[i] = Math.random() < 0.1 ? 1 : 0;
    }
    for (const [key, draw] of Object.entries(ICONS)) this.masks.set(key, this.sampleDrawing(draw));
    this.resize();
  }

  /** The portrait from the hero's grayscale sample, cropped square around the face. */
  async loadPortrait(url: string): Promise<void> {
    const img = new Image();
    img.src = url;
    await img.decode();
    // The face sits at about 70% across and 38% down the sample.
    const side = img.naturalHeight * 0.72;
    const sx = img.naturalWidth * 0.703 - side / 2;
    const sy = img.naturalHeight * 0.45 - side / 2;
    this.masks.set(
      'portrait',
      this.sampleDrawing((c, s) => {
        c.drawImage(img, sx, sy, side, side, 0, 0, s, s);
        // Soften the bright foliage behind: fade towards the edges.
        const g = c.createRadialGradient(s * 0.5, s * 0.46, s * 0.18, s * 0.5, s * 0.5, s * 0.62);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.9)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
      }, true),
    );
  }

  /** Average brightness per grid cell of something drawn on a small offscreen canvas. */
  private sampleDrawing(draw: Draw, photo = false): Float32Array {
    const S = N * 5;
    const off = document.createElement('canvas');
    off.width = off.height = S;
    const c = off.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = '#000';
    c.fillRect(0, 0, S, S);
    c.fillStyle = '#fff';
    c.strokeStyle = '#fff';
    draw(c, S);
    const { data } = c.getImageData(0, 0, S, S);
    const out = new Float32Array(N * N);
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        let sum = 0;
        for (let y = gy * 5; y < gy * 5 + 5; y++) for (let x = gx * 5; x < gx * 5 + 5; x++) sum += data[(y * S + x) * 4];
        let v = sum / 25 / 255;
        // Photos: drop the darkest tones and stretch the rest, like the hero's dot portrait.
        if (photo) v = v < 0.16 ? 0 : Math.min(1, (v - 0.16) / 0.7);
        out[gy * N + gx] = v;
      }
    }
    return out;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth;
    if (!w) return;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(w * dpr);
    this.draw();
  }

  show(state: EmblemState): void {
    if (state.key === this.current || !this.masks.has(state.key)) return;
    const target = this.masks.get(state.key)!;
    // Start from wherever the dots are now (even mid-transition).
    this.from = this.values();
    this.to = target;
    this.current = state.key;
    if (this.caption) this.caption.textContent = state.caption;
    if (this.reduced) {
      this.t = Infinity;
      this.draw();
      return;
    }
    this.t = 0;
    this.last = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private progress(i: number): number {
    if (!Number.isFinite(this.t)) return 1;
    const p = Math.min(1, Math.max(0, (this.t - this.delay[i]) / DURATION));
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // ease in-out cubic
  }

  private values(): Float32Array {
    const v = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const p = this.progress(i);
      v[i] = this.from[i] + (this.to[i] - this.from[i]) * p;
    }
    return v;
  }

  private tick = (now: number) => {
    this.raf = 0;
    this.t += Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.draw();
    if (this.t < DURATION + SPREAD * 1.3) this.raf = requestAnimationFrame(this.tick);
    else this.t = Infinity;
  };

  private draw(): void {
    const { ctx, canvas } = this;
    const W = canvas.width;
    const cell = W / N;
    ctx.clearRect(0, 0, W, W);
    for (const pass of [0, 1]) {
      ctx.fillStyle = pass ? this.colors.rose : this.colors.gold;
      for (let i = 0; i < N * N; i++) {
        if (this.rose[i] !== pass) continue;
        const p = this.progress(i);
        const v = this.from[i] + (this.to[i] - this.from[i]) * p;
        if (v < 0.04) continue;
        const drift = Math.sin(Math.PI * p) * SCATTER * cell;
        const x = ((i % N) + 0.5) * cell + this.dir[i * 2] * drift;
        const y = (Math.floor(i / N) + 0.5) * cell + this.dir[i * 2 + 1] * drift;
        ctx.globalAlpha = 0.35 + 0.65 * v;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.6, v * cell * 0.48), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
