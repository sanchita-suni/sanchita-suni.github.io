// Builds the hero images from public/hero/me.jpg.
//
//   npm run hero:images
//
// Outputs (all in public/hero/):
//   me-duotone.webp      luminance duotone (shown only without JS, behind the dot portrait otherwise)
//   me-duotone-1200.webp same, 1200px wide
//   me-sample.webp       ~300px wide grayscale that the dot sampler reads at runtime
//
// If me.jpg does not exist yet, a generated placeholder silhouette is used instead.
//
// A portrait photo can't fill the wide hero on its own, so it is composed onto a wide canvas
// (see FRAME below): cropped, placed so the face sits on the right, and extended to the left
// with a blurred, darkened copy of itself behind a feathered edge.
//
// Optional args (used for trying several photos): node scripts/make-duotone.mjs [source] [outDir]
// and HERO_FRAME='{"faceX":0.5,...}' to override FRAME values.
// All outputs are cropped (by at most a few pixels) so that every file has *exactly*
// the same aspect ratio. That is what keeps the dots and the photo registered.

import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { applyLut, buildLut, toneMappedGray } from './lib/duotone.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public', 'hero');
const SOURCE = process.argv[2] || join(dir, 'me.jpg');
const OUT = process.argv[3] || dir;

// ── FRAME: how the photo is placed on the wide hero canvas. Coordinates are fractions of the
//    source photo.
const FRAME = {
  aspect: 1.6,                                         // output width / height
  crop: { left: 0, top: 0.08, right: 1, bottom: 0.78 }, // part of the photo to keep
  faceX: 0.515,                                         // face centre in the source photo
  faceY: 0.345,
  placeFaceAt: 0.7,                                     // where the face lands across the output width
  feather: 0.3,                                         // soft left edge, as a fraction of the photo's width
  fillBrightness: 0.4,                                  // brightness of the blurred fill on the left
  vignette: 0.5,                                        // darkens the background away from the face (0 = off)
  ...(process.env.HERO_FRAME ? JSON.parse(process.env.HERO_FRAME) : {}),
};

const MAX_WIDTH = 2400;
const SAMPLE_WIDTH = 300;
const QUALITY = 80;

// Design tokens (keep in sync with src/styles/tokens.css)
const PHTHALO_DEEP = '#0C241A';
const PHTHALO = '#133524';
const PHTHALO_MID = '#2E5A47';
const GOLD_FLAT = '#D6BE8A';

// Gradient map, luminance (0..1) -> colour. Gold only arrives in the top of the range,
// so the image reads as a green-toned photo with gold highlights.
const STOPS = [
  [0.0, PHTHALO_DEEP],
  [0.3, PHTHALO],
  [0.62, PHTHALO_MID],
  [1.0, GOLD_FLAT],
];

// Placeholder: an abstract head-and-shoulders silhouette on the right, key light from the left.
// Not a real person, just enough tonal structure to test the whole effect.
function placeholderSvg(w, h) {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="bg" cx="0.62" cy="0.38" r="0.75">
      <stop offset="0" stop-color="#4a4640"/>
      <stop offset="0.55" stop-color="#26241f"/>
      <stop offset="1" stop-color="#121110"/>
    </radialGradient>
    <radialGradient id="skin" cx="0.32" cy="0.32" r="0.85">
      <stop offset="0" stop-color="#f1d2b6"/>
      <stop offset="0.45" stop-color="#c99674"/>
      <stop offset="1" stop-color="#6e4a35"/>
    </radialGradient>
    <radialGradient id="neck" cx="0.3" cy="0.2" r="0.9">
      <stop offset="0" stop-color="#c08c6b"/>
      <stop offset="1" stop-color="#5a3b2a"/>
    </radialGradient>
    <radialGradient id="top" cx="0.28" cy="0.15" r="0.95">
      <stop offset="0" stop-color="#d98c7c"/>
      <stop offset="0.5" stop-color="#9a4a40"/>
      <stop offset="1" stop-color="#3d1d1a"/>
    </radialGradient>
    <radialGradient id="hair" cx="0.35" cy="0.25" r="0.8">
      <stop offset="0" stop-color="#5a4232"/>
      <stop offset="1" stop-color="#1c1410"/>
    </radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <g filter="url(#soft)">
    <!-- shoulders / torso -->
    <path d="M ${w * 0.46} ${h} C ${w * 0.47} ${h * 0.78}, ${w * 0.55} ${h * 0.7}, ${w * 0.64} ${h * 0.67}
             L ${w * 0.78} ${h * 0.67} C ${w * 0.87} ${h * 0.7}, ${w * 0.94} ${h * 0.78}, ${w * 0.95} ${h} Z" fill="url(#top)"/>
    <!-- neck -->
    <path d="M ${w * 0.665} ${h * 0.5} L ${w * 0.755} ${h * 0.5} L ${w * 0.765} ${h * 0.69}
             Q ${w * 0.71} ${h * 0.74} ${w * 0.655} ${h * 0.69} Z" fill="url(#neck)"/>
    <!-- hair (back) -->
    <ellipse cx="${w * 0.712}" cy="${h * 0.355}" rx="${w * 0.098}" ry="${h * 0.215}" fill="url(#hair)"/>
    <!-- face -->
    <ellipse cx="${w * 0.705}" cy="${h * 0.37}" rx="${w * 0.07}" ry="${h * 0.155}" fill="url(#skin)"/>
    <!-- hair (fringe) -->
    <path d="M ${w * 0.63} ${h * 0.33} Q ${w * 0.66} ${h * 0.16} ${w * 0.73} ${h * 0.17}
             Q ${w * 0.8} ${h * 0.19} ${w * 0.79} ${h * 0.32} Q ${w * 0.74} ${h * 0.23} ${w * 0.63} ${h * 0.33} Z" fill="url(#hair)"/>
  </g>
</svg>`;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Crop the photo, put it on the right of a wide canvas, fill the left with a blurred dark copy.
async function compose(file) {
  const F = FRAME;
  const { data: src, info: si } = await sharp(file).rotate().removeAlpha().toColourspace('srgb')
    .raw().toBuffer({ resolveWithObject: true });
  const cx = Math.round(F.crop.left * si.width), cy = Math.round(F.crop.top * si.height);
  const cw = Math.round((F.crop.right - F.crop.left) * si.width), ch = Math.round((F.crop.bottom - F.crop.top) * si.height);
  const H = Math.min(ch, Math.round(MAX_WIDTH / F.aspect));
  const W = Math.round(H * F.aspect);
  const s = H / ch;
  const pw = Math.round(cw * s);
  const cropped = sharp(src, { raw: { width: si.width, height: si.height, channels: 3 } })
    .extract({ left: cx, top: cy, width: cw, height: ch });
  const photo = await cropped.clone().resize(pw, H).raw().toBuffer();

  // Where the photo's left edge goes so the face lands at placeFaceAt (photo always reaches the right edge).
  let x0 = Math.round(F.placeFaceAt * W - (F.faceX * si.width - cx) * s);
  x0 = Math.max(x0, W - pw);
  const faceOut = { x: (x0 + (F.faceX * si.width - cx) * s) / W, y: ((F.faceY * si.height - cy) * s) / H };

  // Background fill: the same crop, stretched to cover, heavily blurred and darkened.
  const fill = await sharp(await cropped.clone().resize(W, H, { fit: 'cover' }).raw().toBuffer(),
    { raw: { width: W, height: H, channels: 3 } })
    .blur(Math.max(8, W / 60)).linear(F.fillBrightness, 0).raw().toBuffer();

  const out = Buffer.from(fill);
  const featherPx = Math.max(1, F.feather * pw);
  for (let y = 0; y < H; y++) {
    for (let x = Math.max(0, x0); x < Math.min(W, x0 + pw); x++) {
      const px = x - x0;
      const a = x0 > 0 ? smooth(0, featherPx, px) : 1;
      const o = (y * W + x) * 3, p = (y * pw + px) * 3;
      for (let c = 0; c < 3; c++) out[o + c] = Math.round(fill[o + c] + (photo[p + c] - fill[o + c]) * a);
    }
  }
  // Vignette around the face, so the subject separates from a bright background.
  if (F.vignette > 0) {
    const fx = faceOut.x * W, fy = faceOut.y * H;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = Math.hypot((x - fx) / H, (y - fy) / H);
        const k = 1 - F.vignette * smooth(0.3, 1.0, d);
        const o = (y * W + x) * 3;
        out[o] *= k; out[o + 1] *= k; out[o + 2] *= k;
      }
    }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } });
}

async function loadSource() {
  if (existsSync(SOURCE)) {
    console.log(`Using ${SOURCE}`);
    return compose(SOURCE);
  }
  console.log('public/hero/me.jpg not found, generating the placeholder silhouette.');
  const w = 2400, h = 1600;
  const png = await sharp(Buffer.from(placeholderSvg(w, h))).png().toBuffer();
  return sharp(png);
}

async function main() {
  mkdirSync(OUT, { recursive: true });

  // 1. Normalise the source to max 2400px wide, sRGB, no alpha.
  const src = await loadSource();
  const { data: rgb, info } = await src
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  // 2. Crop so width and height are exact multiples of the sample factor (and of 2 for
  //    the half-size variants). Every output then has exactly the same aspect ratio.
  const factor = Math.max(1, Math.round(info.width / SAMPLE_WIDTH));
  const unit = factor % 2 === 0 ? factor : factor * 2;
  const W = info.width - (info.width % unit);
  const H = info.height - (info.height % unit);
  const cropX = Math.floor((info.width - W) / 2);
  const cropY = Math.floor((info.height - H) / 2);
  const base = sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } })
    .extract({ left: cropX, top: cropY, width: W, height: H });
  const colorRaw = await base.raw().toBuffer();
  const raw = (buf, ch = 3) => sharp(buf, { raw: { width: W, height: H, channels: ch } });

  // 4. Luminance (Rec. 709) + tone curve, then the gradient map.
  const gray = toneMappedGray(colorRaw, W * H);
  const duo = applyLut(gray, buildLut(STOPS));
  await raw(duo).webp({ quality: QUALITY }).toFile(join(OUT, 'me-duotone.webp'));
  await raw(duo).resize({ width: W / 2 }).webp({ quality: QUALITY }).toFile(join(OUT, 'me-duotone-1200.webp'));

  // 6. Small grayscale sample for the dot sampler (same tone curve as the duotone,
  //    so bright dots land on gold highlights).
  const sw = W / factor, sh = H / factor;
  await sharp(Buffer.from(gray), { raw: { width: W, height: H, channels: 1 } })
    .resize({ width: sw, height: sh, kernel: 'lanczos3' })
    .webp({ lossless: true, effort: 6 }) // lossless: the dots read exact pixel values
    .toFile(join(OUT, 'me-sample.webp'));

  console.log(`Done. ${W}x${H} (cropped from ${info.width}x${info.height}), sample ${sw}x${sh}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
