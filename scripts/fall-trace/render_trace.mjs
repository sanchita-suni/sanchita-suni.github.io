// Renders the Fall Detection cover loop from trace.json: frames on a canvas (Chromium), then
// ffmpeg. Usage: node render_trace.mjs <trace.json> <out_dir> <site_root> [cover|slide]
// 'cover' centres the trace; 'slide' keeps it in the top of the frame, clear of the slide's text.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const [tracePath, outDir, site, layout = 'cover'] = process.argv.slice(2);
const L = layout === 'slide'
  ? { aBase: 268, aTop: 52, laneTop: 290, thrY: 320, laneBot: 342, guideTop: 44, suffix: '_slide' }
  : { aBase: 600, aTop: 150, laneTop: 690, thrY: 760, laneBot: 812, guideTop: 130, suffix: '' };
const data = JSON.parse(readFileSync(tracePath, 'utf8'));
const FPS = 30;
const DRAW_S = 5.8; // the trace draws left to right
const HOLD_S = 1.2; // the finished frame stays before the loop restarts
const N = Math.round((DRAW_S + HOLD_S) * FPS);
const BEFORE = 6.5; // seconds of signal shown before the impact
const AFTER = 3.5; // and after
const font = pathToFileURL(join(site, 'node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2')).href;

const html = `<!doctype html><html><head><style>
@font-face { font-family: G; src: url(${font}); font-weight: 500; }
html, body { margin: 0; background: #133524; }
</style></head><body><canvas id="c" width="1600" height="900"></canvas><script>
const D = ${JSON.stringify(data)};
const L = ${JSON.stringify(L)};
const W = 1600, H = 900, X0 = 120, X1 = 1480;
const t0 = Math.max(0, D.impact_s - ${BEFORE}), t1 = Math.min(D.amag.length / D.fs, D.impact_s + ${AFTER});
const pts = [];
for (let i = 0; i < D.amag.length; i++) { const t = i / D.fs; if (t >= t0 && t <= t1) pts.push([t, D.amag[i]]); }
const maxA = Math.max(...pts.map((p) => p[1]));
const xOf = (t) => X0 + ((t - t0) / (t1 - t0)) * (X1 - X0);
// Acceleration lane: 0 g at L.aBase, the peak at L.aTop.
const yA = (a) => L.aBase - (a / maxA) * (L.aBase - L.aTop);
// Score lane, below: the threshold sits at L.thrY; scores clamp at 3x the threshold.
const LANE_TOP = L.laneTop, THR_Y = L.thrY, LANE_BOT = L.laneBot;
const yS = (s) => { const r = Math.min(s / D.threshold, 3); return r <= 1 ? LANE_BOT - r * (LANE_BOT - THR_Y) : THR_Y - ((r - 1) / 2) * (THR_Y - LANE_TOP); };
// The score is only known when a window ends, so it's drawn as steps that change at each
// window's end; it crosses the threshold exactly when the first window above it ends.
const wins = D.windows.filter((w) => w.end_s >= t0 && w.end_s <= t1);
const sPts = [];
wins.forEach((w, i) => { if (i > 0) sPts.push([w.end_s, wins[i - 1].score]); sPts.push([w.end_s, w.score]); });
sPts.push([t1, wins[wins.length - 1].score]);
const cross = D.first_cross_s != null ? [D.first_cross_s, D.threshold] : null;
const ctx = document.getElementById('c').getContext('2d');
function pathUpTo(points, yfn, tEnd) {
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < points.length; i++) {
    const [t, v] = points[i];
    if (t > tEnd) {
      if (i > 0) { const [tp, vp] = points[i - 1]; const f = t === tp ? 0 : (tEnd - tp) / (t - tp); ctx.lineTo(xOf(tEnd), yfn(vp + f * (v - vp))); }
      break;
    }
    started ? ctx.lineTo(xOf(t), yfn(v)) : ctx.moveTo(xOf(t), yfn(v));
    started = true;
  }
}
window.draw = (frame) => {
  const time = frame / ${FPS};
  const p = Math.min(1, time / ${DRAW_S});
  const ease = p < 1 ? p : 1;
  const tHead = t0 + ease * (t1 - t0);
  ctx.fillStyle = '#133524'; ctx.fillRect(0, 0, W, H);
  // threshold: faint dotted line across the score lane
  ctx.save(); ctx.setLineDash([2, 9]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(220,230,224,0.32)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(X0, THR_Y); ctx.lineTo(X1, THR_Y); ctx.stroke(); ctx.restore();
  // score: thin, quiet gold
  ctx.save(); ctx.strokeStyle = 'rgba(214,190,138,0.55)'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
  pathUpTo(sPts, yS, tHead); ctx.stroke(); ctx.restore();
  // acceleration: the brushed gold trace with a slight glow
  ctx.save(); ctx.strokeStyle = '#D6BE8A'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(214,190,138,0.55)'; ctx.shadowBlur = 14;
  pathUpTo(pts, yA, tHead); ctx.stroke(); ctx.restore();
  // the drawing head
  if (p < 1) {
    let a = pts[0][1];
    for (let i = 1; i < pts.length; i++) if (pts[i][0] >= tHead) { const [tp, vp] = pts[i - 1], [tn, vn] = pts[i]; a = vp + ((tHead - tp) / (tn - tp)) * (vn - vp); break; }
    ctx.save(); ctx.fillStyle = '#F4EEE0'; ctx.shadowColor = 'rgba(244,238,224,0.8)'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(xOf(tHead), yA(a), 4.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  // flagged: a rose-gold marker where the score crosses the threshold
  if (cross && tHead >= cross[0]) {
    const x = xOf(cross[0]), y = yS(cross[1]);
    const since = (tHead - cross[0]) / (t1 - t0) * ${DRAW_S}; // seconds since it was reached
    // faint guide up to the motion
    ctx.save(); ctx.strokeStyle = 'rgba(227,164,151,0.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 6]);
    ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x, L.guideTop); ctx.stroke(); ctx.restore();
    // pulse rings while drawing; still once finished
    if (p < 1) for (const k of [0, 0.7]) {
      const ph = ((since - k) % 1.4) / 1.4;
      if (since - k < 0 || ph < 0) continue;
      ctx.save(); ctx.strokeStyle = 'rgba(227,164,151,' + (0.9 * (1 - ph)).toFixed(3) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 8 + ph * 30, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.fillStyle = '#E3A497'; ctx.shadowColor = 'rgba(227,164,151,0.8)'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.font = '500 24px G'; ctx.fillStyle = '#F2C4B8'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = Math.min(1, since / 0.35);
    ctx.fillText('flagged', x + 22, y - 26); ctx.restore();
  }
  return document.getElementById('c').toDataURL('image/png');
};
window.info = { t0, t1, maxA, cross, crossX: cross ? xOf(cross[0]) : null };
</script></body></html>`;

const tmp = join(outDir, 'frames' + L.suffix);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const page_ = join(outDir, 'trace' + L.suffix + '.html');
writeFileSync(page_, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(pathToFileURL(page_).href);
await page.evaluate(() => document.fonts.load('500 24px G'));
console.log('info', JSON.stringify(await page.evaluate(() => window.info)));
for (let f = 0; f < N; f++) {
  const url = await page.evaluate((f) => window.draw(f), f);
  writeFileSync(join(tmp, `f${String(f).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
ff(['-framerate', String(FPS), '-i', join(tmp, 'f%04d.png'), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(outDir, `fall_trace${L.suffix}.mp4`)]);
// (A VP9 WebM came out larger than this MP4, so there's only the MP4.)
ff(['-i', join(tmp, `f${String(N - 1).padStart(4, '0')}.png`), '-q:v', '2', join(outDir, `fall_trace${L.suffix}_poster.jpg`)]);
rmSync(tmp, { recursive: true, force: true });
rmSync(page_, { force: true });
console.log('frames', N);
