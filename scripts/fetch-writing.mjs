// Latest writing and videos for the home page's "Writing and video" section.
//
//   npm run writing:fetch
//
// Reads the public feeds of Dev.to, Substack and YouTube and writes src/data/writing.json (which
// is committed, so builds never depend on these services). Re-run it after publishing something.
// A feed that fails or is empty is skipped, and its earlier items are kept.
//
// A Dev.to post that embeds a YouTube video gets that video too (`video`), with its thumbnail
// saved as public/writing/<video id>.webp, so the post and its video show as one item.

import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'data', 'writing.json');
const THUMBS = join(ROOT, 'public', 'writing');
const PER_SOURCE = 3;

const SOURCES = {
  devto: { name: 'Dev.to', home: 'https://dev.to/sanchita_sunil' },
  substack: { name: 'Substack', home: 'https://waitihaveanidea.substack.com' },
  youtube: { name: 'YouTube', home: 'https://www.youtube.com/@sans_stack' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (url, tries = 4) => {
  const res = await fetch(url, { headers: { 'user-agent': 'portfolio-site-build' } });
  // Dev.to rate-limits quick runs of requests: wait and try again.
  if (res.status === 429 && tries > 1) return sleep(2000).then(() => get(url, tries - 1));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};
const YT_ID = /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/|\{% (?:youtube|embed) )([\w-]{11})/;

/** The first paragraphs of a Markdown post (no headings, links lists, embeds or code), up to ~400 characters. */
function opening(md) {
  const paras = md
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^(#|\{%|!\[|\||>|[-*] |\d+\. |<)/.test(p) && !/^\*\*?quick links/i.test(p) && p.split(' ').length > 8)
    .map((p) => p.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' '));
  let out = '';
  for (const p of paras) {
    if (out.length > 250) break;
    out += (out ? ' ' : '') + p;
  }
  return out.length > 400 ? out.slice(0, out.lastIndexOf(' ', 400)) + '…' : out;
}

/** Saves a 640px WebP of the video's thumbnail; returns its public path, or undefined. */
async function thumbnail(id) {
  const out = join(THUMBS, `${id}.webp`);
  if (!existsSync(out)) {
    let img;
    for (const size of ['maxresdefault', 'sddefault', 'hqdefault']) {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`);
      if (res.ok) { img = Buffer.from(await res.arrayBuffer()); break; }
    }
    if (!img) return undefined;
    mkdirSync(THUMBS, { recursive: true });
    // 16:9 (the smaller sizes are letterboxed to 4:3).
    await sharp(img).resize({ width: 640, height: 360, fit: 'cover' }).webp({ quality: 78 }).toFile(out);
  }
  return `/writing/${id}.webp`;
}
const unwrap = (s = '') => s.replace(/^<!\[CDATA\[|\]\]>$/g, '').trim();
const tag = (xml, name) => unwrap(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]);

const readers = {
  async devto() {
    const items = JSON.parse(await get('https://dev.to/api/articles?username=sanchita_sunil&per_page=10'));
    const out = [];
    for (const a of items.slice(0, PER_SOURCE)) {
      await sleep(600);
      const body = JSON.parse(await get(`https://dev.to/api/articles/${a.id}`)).body_markdown ?? '';
      // What the post is about, for the site search: its description, or its opening prose when
      // the description is just links.
      const description = /^quick links/i.test(a.description ?? '') || !a.description ? opening(body) : a.description;
      const item = { title: a.title, url: a.url, date: a.published_at, description };
      const id = body.match(YT_ID)?.[1];
      if (id) item.video = { url: `https://www.youtube.com/watch?v=${id}`, thumb: await thumbnail(id) };
      out.push(item);
    }
    return out;
  },
  async substack() {
    const xml = await get('https://waitihaveanidea.substack.com/feed');
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, i]) => ({
      title: tag(i, 'title'),
      url: tag(i, 'link'),
      date: new Date(tag(i, 'pubDate')).toISOString(),
    }));
  },
  async youtube() {
    const xml = await get('https://www.youtube.com/feeds/videos.xml?channel_id=UCZ6j-NS4CrtPZ83vL-fPLnA');
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
      title: tag(e, 'title'),
      url: e.match(/<link rel="alternate" href="([^"]+)"/)?.[1],
      date: tag(e, 'published'),
    }));
  },
};

const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { items: [] };
const items = [];
for (const [key, read] of Object.entries(readers)) {
  try {
    const got = (await read()).filter((i) => i.title && i.url && i.date).slice(0, PER_SOURCE);
    console.log(`${SOURCES[key].name}: ${got.length} item(s)`);
    items.push(...got.map((i) => ({ source: key, ...i })));
  } catch (err) {
    const kept = previous.items.filter((i) => i.source === key);
    console.warn(`${SOURCES[key].name}: skipped (${err.message}); keeping ${kept.length} earlier item(s)`);
    items.push(...kept);
  }
}
items.sort((a, b) => b.date.localeCompare(a.date));
writeFileSync(OUT, JSON.stringify({ sources: SOURCES, items }, null, 2) + '\n');
console.log(`Wrote ${items.length} item(s) to ${OUT}`);
