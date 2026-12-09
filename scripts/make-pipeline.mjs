// Pipeline diagrams for project pages, drawn in the site's colours and fonts (inline SVG).
//
//   npm run pipeline -- fall-detection
//
// Writes public/work/<slug>/pipeline.svg (five boxes in a row) and pipeline-narrow.svg (the same
// boxes stacked, for phones). Use them as a figure with src: 'pipeline.svg', srcNarrow:
// 'pipeline-narrow.svg'. The last box can be rose (alert: true) to mark the outcome.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PIPELINES = {
  'fall-detection': [
    { main: ['IMU'], sub: ['accelerometer +', 'gyroscope'] },
    { main: ['2.5 s windows'], sub: ['of motion, a new one', 'every 1.25 s'] },
    { main: ['Autoencoder'], sub: ['rebuilds the motion'] },
    { main: ['Reconstruction', 'error'], sub: ['how far off', 'the rebuild is'] },
    { main: ['Alert'], sub: ['two bad windows', 'in a row'], alert: true },
  ],
  'openclaw-voice': [
    { main: ['Microphone'], sub: ['Decibri,', '16 kHz audio'] },
    { main: ['Deepgram Flux'], sub: ['speech to text,', 'knows when you stop'] },
    { main: ['OpenClaw'], sub: ['Gemini, with a', 'Swiggy skill over MCP'] },
    { main: ['Murf Falcon'], sub: ['speaks each sentence', 'as it arrives'] },
    { main: ['Speaker'], sub: ['one channel for fillers,', 'one for the reply'], alert: true },
  ],
  calyx: [
    { main: ['Microphone'], sub: ['or typed text,', "when you can't speak"] },
    { main: ['Deepgram'], sub: ['speech to text'] },
    { main: ['Groq LLM'], sub: ['the reply, plus', 'mode and alert tags'] },
    { main: ['Murf Falcon'], sub: ['10 voice profiles,', 'switched on the fly'] },
    { main: ['Guardian', 'Relay'], sub: ['texts your location,', 'calls your contact'], alert: true },
  ],
  lumos: [
    { main: ['Camera'], sub: ['480p frames,', 'one at a time'] },
    { main: ['Prepare'], sub: ['rotate, then fit', 'into 320 × 320'] },
    { main: ['YOLOv8s'], sub: ['INT8, on the phone,', '15 obstacle classes'] },
    { main: ['Alert policy'], sub: ['where, how close,', 'what matters most'] },
    { main: ['Speech'], sub: ['“car ahead, left”;', 'vibrates when close'], alert: true },
  ],
  suryanetra: [
    { main: ['Coordinates'], sub: ['the claimed address,', 'as latitude, longitude'] },
    { main: ['Satellite tile'], sub: ['zoom 20,', '640 × 640'] },
    { main: ['YOLOv8n'], sub: ['finds the panels;', 'each box must hit 0.35'] },
    { main: ['Buffer check'], sub: ['inside the circle?', 'or within 20 m?'] },
    { main: ['Verdict'], sub: ['verified, not verified', 'or needs appeal'], alert: true },
  ],
  'ocular-disease-detection': [
    { main: ['Both eyes'], sub: ['left and right', 'fundus photos'] },
    { main: ['Input check'], sub: ['turns away anything', 'that isn’t a fundus'] },
    { main: ['Prepare'], sub: ['crop to 384 × 384,', 'mirror the right eye'] },
    { main: ['ConvNeXt-Small'], sub: ['one network,', 'both eyes, joined'] },
    { main: ['8 conditions'], sub: ['a threshold for each,', 'set on validation'], alert: true },
  ],
};

const slug = process.argv[2];
const steps = PIPELINES[slug];
if (!steps) {
  console.error(`Usage: npm run pipeline -- <slug>  (one of: ${Object.keys(PIPELINES).join(', ')})`);
  process.exit(1);
}
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'work', slug);

const C = { box: '#0C241A', gold: '#D6BE8A', rose: '#E3A497', roseHi: '#F2C4B8', ivory: '#F4EEE0', muted: '#9DB8AC' };
const FONT = "'Space Grotesk', 'Space Grotesk Fallback', system-ui, sans-serif";
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#8217;');

function box(x, y, w, h, s, mainSize, subSize) {
  const lines = [
    ...s.main.map((t) => ({ t, size: mainSize, w: 500, c: s.alert ? C.roseHi : C.ivory })),
    ...s.sub.map((t) => ({ t, size: subSize, w: 400, c: C.muted })),
  ];
  const gapAfterMain = subSize * 0.55;
  const lh = (l) => l.size * 1.25;
  const total = lines.reduce((a, l) => a + lh(l), 0) + gapAfterMain;
  let cy = y + (h - total) / 2;
  const text = lines
    .map((l, i) => {
      if (i === s.main.length) cy += gapAfterMain;
      cy += lh(l);
      return `<text x="${x + w / 2}" y="${(cy - l.size * 0.3).toFixed(1)}" text-anchor="middle" font-size="${l.size}" font-weight="${l.w}" fill="${l.c}">${esc(l.t)}</text>`;
    })
    .join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${C.box}" stroke="${s.alert ? C.rose : C.gold}" stroke-width="1.5"/>${text}`;
}
const arrowH = (x1, x2, y) =>
  `<line x1="${x1}" y1="${y}" x2="${x2 - 7}" y2="${y}" stroke="${C.gold}" stroke-width="1.5"/><path d="M${x2 - 9},${y - 5} L${x2},${y} L${x2 - 9},${y + 5}" fill="none" stroke="${C.gold}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const arrowV = (x, y1, y2) =>
  `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2 - 7}" stroke="${C.gold}" stroke-width="1.5"/><path d="M${x - 5},${y2 - 9} L${x},${y2} L${x + 5},${y2 - 9}" fill="none" stroke="${C.gold}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;

// Wide: five boxes of 188 with 40 px arrows.
{
  const W = 188, H = 140, G = 40, pad = 4;
  const width = steps.length * W + (steps.length - 1) * G + pad * 2;
  const parts = steps.map((s, i) => box(pad + i * (W + G), pad, W, H, s, 19, 14));
  for (let i = 0; i < steps.length - 1; i++) parts.push(arrowH(pad + i * (W + G) + W + 6, pad + (i + 1) * (W + G) - 6, pad + H / 2));
  writeFileSync(join(out, 'pipeline.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${H + pad * 2}" width="${width}" height="${H + pad * 2}" font-family="${FONT}">${parts.join('')}</svg>\n`);
}
// Narrow: boxes 300 wide, stacked, with 34 px arrows.
{
  const W = 300, H = 92, G = 34, pad = 4;
  const height = steps.length * H + (steps.length - 1) * G + pad * 2;
  const narrow = steps.map((s) => ({ ...s, main: [s.main.join(' ')], sub: [s.sub.join(' ')] }));
  const parts = narrow.map((s, i) => box(pad, pad + i * (H + G), W, H, s, 20, 15));
  for (let i = 0; i < steps.length - 1; i++) parts.push(arrowV(pad + W / 2, pad + i * (H + G) + H + 6, pad + (i + 1) * (H + G) - 6));
  writeFileSync(join(out, 'pipeline-narrow.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W + pad * 2} ${height}" width="${W + pad * 2}" height="${height}" font-family="${FONT}">${parts.join('')}</svg>\n`);
}
console.log(`Wrote ${out}/pipeline.svg and pipeline-narrow.svg`);
