// Smaller WebP copies of the site's photos, so phones don't download desktop-sized images.
// Runs automatically before every build (`prebuild` in package.json); also `npm run web:images`.
//
//   public/work/<slug>/<name>.jpg|png  ->  <name>-800.webp, <name>-1600.webp
//   public/about/portrait-*.webp       ->  portrait-*-600.webp
//
// The originals stay as the fallback. Outputs are skipped when newer than their source, and are
// git-ignored (CI makes its own). The HTML picks them up automatically (src/data/render.ts).

import sharp from 'sharp';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

sharp.cache(false);
const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const fresh = (src, out) => existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;

const jobs = [];
const workDir = join(pub, 'work');
for (const slug of existsSync(workDir) ? readdirSync(workDir) : []) {
  const dir = join(workDir, slug);
  if (!statSync(dir).isDirectory()) continue;
  for (const f of readdirSync(dir)) {
    if (!/\.(jpe?g|png)$/i.test(f)) continue;
    if (/^og\./.test(f)) continue; // link-preview cards are used as they are
    const name = f.replace(/\.[^.]+$/, '');
    for (const w of [800, 1600]) jobs.push({ src: join(dir, f), out: join(dir, `${name}-${w}.webp`), w, q: 78 });
  }
}
for (const name of ['portrait-color', 'portrait-duotone']) {
  const src = join(pub, 'about', `${name}.webp`);
  if (existsSync(src)) jobs.push({ src, out: join(pub, 'about', `${name}-600.webp`), w: 600, q: 80 });
}

let made = 0;
for (const { src, out, w, q } of jobs) {
  if (fresh(src, out)) continue;
  await sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: q }).toFile(out);
  made++;
}
console.log(`web images: ${made} made, ${jobs.length - made} up to date`);
