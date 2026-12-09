// Link-preview card (1200x630) for a project page, in the site's style: phthalo background, the
// project's poster on the right, its name and tagline on the left in the site fonts.
//
//   npm run og:image -- trek-buddy
//   npm run og:image -- openclaw-voice video-poster.jpg   (another image in the folder as the picture)
//
// Writes public/work/<slug>/og.jpg (set `og: 'og.jpg'` on the project to use it). Run it again
// after changing the name, tagline or poster. Uses Playwright's Chromium; the first time, run
// `npx playwright install chromium`. (Needs Node 22.18+, which can import projects.ts directly.)

import { chromium } from 'playwright';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { categories, PROJECTS } from '../src/data/projects.ts';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const slug = process.argv[2];
const p = PROJECTS.find((x) => x.slug === slug);
if (!p) {
  console.error(`Usage: npm run og:image -- <slug>  (one of: ${PROJECTS.map((x) => x.slug).join(', ')})`);
  process.exit(1);
}

const dir = join(root, 'public', 'work', p.slug);
const poster = join(dir, process.argv[3] ?? p.media?.poster ?? 'poster.jpg');
if (!existsSync(poster)) {
  console.error(`No poster at ${poster}`);
  process.exit(1);
}
const font = (pkg, file) => pathToFileURL(join(root, 'node_modules', pkg, 'files', file)).href;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '’');
const portrait = p.media?.fit === 'portrait';

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Fraunces; src: url(${font('@fontsource-variable/fraunces', 'fraunces-latin-wght-normal.woff2')}); font-weight: 100 900; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: Fraunces; src: url(${font('@fontsource-variable/fraunces', 'fraunces-latin-ext-wght-normal.woff2')}); font-weight: 100 900; unicode-range: U+0100-02AF, U+0304, U+0308, U+0329, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: Grotesk; src: url(${font('@fontsource/space-grotesk', 'space-grotesk-latin-400-normal.woff2')}); font-weight: 400; }
@font-face { font-family: Grotesk; src: url(${font('@fontsource/space-grotesk', 'space-grotesk-latin-500-normal.woff2')}); font-weight: 500; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; display: flex; align-items: center; gap: 56px;
  padding: 0 64px 0 80px; background: linear-gradient(160deg, #133524 0%, #0C241A 100%); font-family: Grotesk; }
.text { flex: 1; min-width: 0; }
.meta { font-size: 22px; color: #F2C4B8; margin-bottom: 22px; }
h1 { font-family: Fraunces; font-weight: 500; font-size: 104px; line-height: 1.02; padding-bottom: .08em; letter-spacing: -0.035em;
  background: linear-gradient(100deg, #CDB27D, #E6D3A5 45%, #C9AD76); -webkit-background-clip: text; color: transparent; }
h1.long { font-size: 84px; }
.tagline { margin-top: 28px; font-size: 34px; line-height: 1.3; color: #F4EEE0; max-width: 21ch; text-wrap: balance; }
.by { margin-top: 44px; font-size: 20px; color: #9DB8AC; }
.media { flex: none; height: 534px; border-radius: 20px; overflow: hidden; background: #0C241A;
  ${portrait ? 'width: 300px;' : 'width: 520px; height: 292px;'} box-shadow: 0 24px 60px rgba(12,36,26,.55); }
.media img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style></head><body>
<div class="text">
  <p class="meta">${esc([p.date ?? String(p.year), categories(p).join(' / ')].join(' · '))}</p>
  <h1${p.name.length > 12 || Math.max(...p.name.split(/\s+/).map((w) => w.length)) > 9 ? ' class="long"' : ''}>${esc(p.name)}</h1>
  <p class="tagline">${esc(p.tagline)}</p>
  <p class="by">Sanchita Sunil</p>
</div>
<div class="media"><img src="${pathToFileURL(poster).href}"></div>
</body></html>`;

const tmp = mkdtempSync(join(tmpdir(), 'og-'));
try {
  const page_ = join(tmp, 'card.html');
  writeFileSync(page_, html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(pathToFileURL(page_).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const out = join(dir, 'og.jpg');
  await page.screenshot({ path: out, type: 'jpeg', quality: 90 });
  await browser.close();
  console.log(`Wrote ${out}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
