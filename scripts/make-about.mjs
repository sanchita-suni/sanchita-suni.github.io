// Builds the About photo from public/about/portrait.jpg.
//
//   npm run about:images
//
// Outputs (in public/about/):
//   portrait-color.webp     4:5 crop, 900px wide, original colours
//   portrait-duotone.webp same crop, duotone with lifted midtones
//
// If portrait.jpg does not exist yet, a generated placeholder (not a real person) is used instead.
//
// Background softening (on by default): person segmentation keeps you sharp and blurs and
// darkens everything behind you (trees, cars, the building). It runs locally with
// @imgly/background-removal-node; the first run takes a few seconds to load the model.
// To turn it off:  set BLUR_BACKGROUND below to false, or run  ABOUT_BLUR=0 npm run about:images

import sharp from 'sharp';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { applyLut, buildLut, toneMappedGray } from './lib/duotone.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public', 'about');
const SOURCE = process.argv[2] || join(dir, 'portrait.jpg');
const OUT = process.argv[3] || dir;

// ── Crop: the 4:5 frame is placed so FOCAL (your face, as fractions of the source photo)
//    lands horizontally centred and FACE_AT down from the top (the upper third).
const FOCAL = { x: 0.48, y: 0.39 };
const FACE_AT = 0.33;
/** 1 = the largest 4:5 crop that fits the photo; higher = tighter. */
const ZOOM = 1.5;
const OUT_W = 900;
const OUT_H = Math.round((OUT_W * 5) / 4);
const QUALITY = 78;

// ── Background softening flag.
const BLUR_BACKGROUND = process.env.ABOUT_BLUR ? process.env.ABOUT_BLUR !== '0' : true;
const BG_BLUR = 12; // px (Gaussian sigma at output size)
const BG_DARKEN = 0.25; // 25% darker

// Same gradient-map approach as the hero, with lifted midtones.
const STOPS = [
  [0.0, '#0C241A'],
  [0.33, '#1F4532'],
  [0.66, '#4D755C'],
  [1.0, '#DEC79A'],
];

// Placeholder: abstract figure in purple leaning on a tree, a car and a building behind.
function placeholderSvg(w, h) {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c9cfc4"/><stop offset="1" stop-color="#8d9486"/>
    </linearGradient>
    <radialGradient id="skin" cx="0.35" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#e8c3a2"/><stop offset="1" stop-color="#7a5238"/>
    </radialGradient>
    <linearGradient id="saree" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8a4fa8"/><stop offset="0.5" stop-color="#5a2a78"/><stop offset="1" stop-color="#2e1240"/>
    </linearGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#sky)"/>
  <rect x="${w * 0.55}" y="${h * 0.08}" width="${w * 0.5}" height="${h * 0.6}" fill="#a9ab9f"/>
  <rect x="${w * 0.6}" y="${h * 0.14}" width="${w * 0.1}" height="${h * 0.08}" fill="#6f7468"/>
  <rect x="${w * 0.78}" y="${h * 0.14}" width="${w * 0.1}" height="${h * 0.08}" fill="#6f7468"/>
  <rect x="0" y="${h * 0.68}" width="${w}" height="${h * 0.32}" fill="#55584e"/>
  <rect x="${w * 0.58}" y="${h * 0.55}" width="${w * 0.5}" height="${h * 0.16}" rx="${w * 0.05}" fill="#d9d9d4"/>
  <rect x="0" y="0" width="${w * 0.2}" height="${h}" fill="#4a3a2a"/>
  <g filter="url(#soft)">
    <path d="M ${w * 0.28} ${h} C ${w * 0.3} ${h * 0.6}, ${w * 0.34} ${h * 0.44}, ${w * 0.42} ${h * 0.41}
             L ${w * 0.6} ${h * 0.41} C ${w * 0.68} ${h * 0.45}, ${w * 0.72} ${h * 0.6}, ${w * 0.74} ${h} Z" fill="url(#saree)"/>
    <path d="M ${w * 0.46} ${h * 0.3} L ${w * 0.55} ${h * 0.3} L ${w * 0.56} ${h * 0.42} Q ${w * 0.505} ${h * 0.45} ${w * 0.45} ${h * 0.42} Z" fill="#9a6a4c"/>
    <ellipse cx="${w * 0.505}" cy="${h * 0.2}" rx="${w * 0.12}" ry="${h * 0.13}" fill="#1c1410"/>
    <ellipse cx="${w * 0.5}" cy="${h * 0.22}" rx="${w * 0.085}" ry="${h * 0.095}" fill="url(#skin)"/>
  </g>
</svg>`;
}

async function loadSource() {
  if (existsSync(SOURCE)) {
    console.log(`Using ${SOURCE}`);
    return { img: sharp(SOURCE).rotate(), real: true };
  }
  console.log('public/about/portrait.jpg not found, generating a placeholder.');
  const png = await sharp(Buffer.from(placeholderSvg(1200, 1500))).png().toBuffer();
  return { img: sharp(png), real: false };
}

// Crop to 4:5 around the focal point and resize to OUT_W x OUT_H.
async function crop(img) {
  const { data, info } = await img.removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const ch = Math.min(h, (w * 5) / 4) / ZOOM;
  const cw = (ch * 4) / 5;
  const clamp = (v, max) => Math.round(Math.min(Math.max(v, 0), max));
  const left = clamp(FOCAL.x * w - cw / 2, w - cw);
  const top = clamp(FOCAL.y * h - FACE_AT * ch, h - ch);
  return sharp(data, { raw: { width: w, height: h, channels: 3 } })
    .extract({ left, top, width: Math.floor(cw), height: Math.floor(ch) })
    .resize(OUT_W, OUT_H)
    .raw()
    .toBuffer();
}

// Three box-blur passes per axis approximate a Gaussian with the given sigma (in place, float).
function gaussianish(data, w, h, sigma) {
  const r = Math.max(1, Math.round((Math.sqrt((12 * sigma * sigma) / 3 + 1) - 1) / 2));
  const tmp = new Float32Array(Math.max(w, h));
  const pass = (len, count, stride, step) => {
    for (let line = 0; line < count; line++) {
      const base = line * stride;
      for (let i = 0; i < len; i++) tmp[i] = data[base + i * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += tmp[Math.min(len - 1, Math.max(0, i))];
      for (let i = 0; i < len; i++) {
        data[base + i * step] = sum / (2 * r + 1);
        sum += tmp[Math.min(len - 1, i + r + 1)] - tmp[Math.max(0, i - r)];
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    pass(w, h, w, 1); // rows
    pass(h, w, 1, w); // columns
  }
}

// Keep the person sharp; blur and darken the background.
async function softenBackground(rgb) {
  const raw = () => sharp(rgb, { raw: { width: OUT_W, height: OUT_H, channels: 3 } });
  const tmp = mkdtempSync(join(tmpdir(), 'about-seg-'));
  const inPng = join(tmp, 'in.png');
  const cutPng = join(tmp, 'cutout.png');
  await raw().png().toFile(inPng);
  try {
    execFileSync(process.execPath, [join(root, 'scripts', 'lib', 'segment.mjs'), inPng, cutPng], { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (err) {
    console.warn('Background softening skipped: segmentation failed.', String(err.stderr || err.message).slice(0, 300));
    rmSync(tmp, { recursive: true, force: true });
    return rgb;
  }
  // Person mask from the cutout's alpha, feathered by a pixel so the edge isn't cut-out sharp.
  const mask = await sharp(cutPng)
    .resize(OUT_W, OUT_H)
    .extractChannel('alpha')
    .blur(1)
    .raw()
    .toBuffer();
  rmSync(tmp, { recursive: true, force: true });
  // Blur the background with the person masked out (normalised/weighted blur), so the person's
  // colours don't bleed into it as a halo around the edges.
  // Float planes: r·w, g·w, b·w and w, where w = how much each pixel is background.
  const n = OUT_W * OUT_H;
  const planes = [0, 1, 2, 3].map(() => new Float32Array(n));
  for (let i = 0, p = 0; i < n; i++, p += 3) {
    const w = 1 - mask[i] / 255;
    planes[0][i] = rgb[p] * w;
    planes[1][i] = rgb[p + 1] * w;
    planes[2][i] = rgb[p + 2] * w;
    planes[3][i] = w;
  }
  for (const plane of planes) gaussianish(plane, OUT_W, OUT_H, BG_BLUR);
  const [rB, gB, bB, wB] = planes;
  const out = Buffer.alloc(rgb.length);
  for (let i = 0, p = 0; i < n; i++, p += 3) {
    const a = mask[i] / 255;
    const k = Math.max(wB[i], 1e-4); // deep inside the person k → 0, but there a ≈ 1 so bg is unseen
    const bg = [rB[i] / k, gB[i] / k, bB[i] / k];
    for (let c = 0; c < 3; c++) {
      const v = Math.min(255, bg[c]) * (1 - BG_DARKEN);
      out[p + c] = Math.round(v + (rgb[p + c] - v) * a);
    }
  }
  console.log(`Background softened (blur ${BG_BLUR}px, ${BG_DARKEN * 100}% darker).`);
  return out;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const { img, real } = await loadSource();
  let rgb = await crop(img);
  if (BLUR_BACKGROUND && real) rgb = await softenBackground(rgb);
  else if (BLUR_BACKGROUND) console.log('Placeholder: background softening skipped.');

  const raw = (buf) => sharp(buf, { raw: { width: OUT_W, height: OUT_H, channels: 3 } });
  await raw(rgb).webp({ quality: QUALITY }).toFile(join(OUT, 'portrait-color.webp'));
  const duo = applyLut(toneMappedGray(rgb, OUT_W * OUT_H), buildLut(STOPS));
  await raw(duo).webp({ quality: QUALITY }).toFile(join(OUT, 'portrait-duotone.webp'));
  console.log(`Done. ${OUT_W}x${OUT_H}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
