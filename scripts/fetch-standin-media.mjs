// Temporary stand-in posters for the Selected work slides, until real footage exists.
//
//   npm run work:standins             (all of them)
//   npm run work:standins -- calyx    (just these slugs)
//
// Writes public/work/<slug>/poster.jpg (16:9, 1600x900) from files in the project repos.
// A failed download (or missing ffmpeg) skips that project with a message; it never throws.
// Real media: drop poster.jpg (and optionally loop.mp4) into public/work/<slug>/ yourself;
// this script overwrites only the posters it creates.

import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1600;
const H = 900;
const raw = (repo, path) => `https://raw.githubusercontent.com/${repo}/main/${path.split('/').map(encodeURIComponent).join('/')}`;

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function save(slug, image) {
  const dir = join(root, 'public', 'work', slug);
  mkdirSync(dir, { recursive: true });
  await image.jpeg({ quality: 82, mozjpeg: true }).toFile(join(dir, 'poster.jpg'));
  console.log(`  ✓ public/work/${slug}/poster.jpg`);
}

// Bounding box of "dark" pixels (luminance below `max`).
async function darkBox(buf, max = 60) {
  const { data, info } = await sharp(buf).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[y * info.width + x] < max) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

const jobs = {
  // MATLAB figure: a dark 3D plot on a white page. Crop to the dark plot, then fill 16:9.
  async 'predictive-catching-arm'() {
    const png = await download(raw('sanchita-suni/Predictive-Catching-Arm', 'fig_run_drag0.png'));
    const box = await darkBox(png);
    return sharp(png).extract(box).resize(W, H, { fit: 'cover', position: 'centre' });
  },
  // Three CAD views on white. Use the first ("Assembled") view, trimmed, padded onto white
  // (the slide shows it with fit: 'contain').
  async 'trek-buddy'() {
    const png = await download(raw('sanchita-suni/trek-buddy', 'prints/v2.1/trek_pendant_v2/trek_v2_preview.png'));
    const meta = await sharp(png).metadata();
    const third = await sharp(png)
      .flatten({ background: '#ffffff' })
      .extract({ left: 0, top: 60, width: Math.floor(meta.width / 3), height: meta.height - 60 })
      .toBuffer();
    const trimmed = await sharp(third).trim({ background: '#ffffff', threshold: 10 }).toBuffer();
    return sharp(trimmed)
      .resize(Math.round(W * 0.8), Math.round(H * 0.8), { fit: 'inside' })
      .extend({ top: 90, bottom: 90, left: 160, right: 160, background: '#ffffff' })
      .resize(W, H, { fit: 'contain', background: '#ffffff' });
  },
  // Matplotlib chart, saved as a screenshot: trim its dark top/left edge, pad onto white
  // (the slide shows it with fit: 'contain').
  async 'fall-detection'() {
    const png = await download(raw('sanchita-suni/Fall-Detection', 'error_distribution.png'));
    const meta = await sharp(png).metadata();
    const chart = await sharp(png)
      .flatten({ background: '#ffffff' })
      .extract({ left: 8, top: 10, width: meta.width - 8, height: meta.height - 10 })
      .toBuffer();
    return sharp(chart)
      .resize(Math.round(W * 0.9), Math.round(H * 0.9), { fit: 'inside' })
      .resize(W, H, { fit: 'contain', background: '#ffffff' });
  },
  // Demo video: frame at 45 s, cropped 16:9 around the app card in the centre.
  async calyx() {
    const tmp = mkdtempSync(join(tmpdir(), 'calyx-'));
    try {
      const mp4 = join(tmp, 'demo.mp4');
      const frame = join(tmp, 'frame.png');
      writeFileSync(mp4, await download(raw('sanchita-suni/Calyx', 'Final Demo Video.mp4')));
      execFileSync('ffmpeg', ['-v', 'error', '-ss', '45', '-i', mp4, '-frames:v', '1', '-y', frame]);
      const meta = await sharp(frame).metadata();
      // The card spans roughly 26%–72% of the frame height, centred horizontally.
      const h = Math.round(meta.height * 0.79);
      const w = Math.round((h * 16) / 9);
      const box = { left: Math.round((meta.width - w) / 2), top: Math.round(meta.height * 0.18), width: w, height: h };
      return sharp(await sharp(frame).extract(box).toBuffer()).resize(W, H);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  },
};

console.log('Fetching stand-in posters…');
const skipped = [];
const only = process.argv.slice(2);
for (const [slug, job] of Object.entries(jobs)) {
  if (only.length && !only.includes(slug)) continue;
  try {
    await save(slug, await job());
  } catch (err) {
    skipped.push(slug);
    console.warn(`  ✗ ${slug} skipped: ${err.message.split('\n')[0]}`);
  }
}
if (skipped.length) console.log(`\nSkipped: ${skipped.join(', ')}. Those slides use their fallback until media exists.`);
