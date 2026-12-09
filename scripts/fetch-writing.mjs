// Latest writing and videos for the home page's "Writing and video" section.
//
//   npm run writing:fetch
//
// Reads the public feeds of Dev.to, Substack and YouTube and writes src/data/writing.json (which
// is committed, so builds never depend on these services). Re-run it after publishing something.
// A feed that fails or is empty is skipped, and its earlier items are kept.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'writing.json');
const PER_SOURCE = 3;

const SOURCES = {
  devto: { name: 'Dev.to', home: 'https://dev.to/sanchita_sunil' },
  substack: { name: 'Substack', home: 'https://waitihaveanidea.substack.com' },
  youtube: { name: 'YouTube', home: 'https://www.youtube.com/@sans_stack' },
};

const get = async (url) => {
  const res = await fetch(url, { headers: { 'user-agent': 'portfolio-site-build' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};
const unwrap = (s = '') => s.replace(/^<!\[CDATA\[|\]\]>$/g, '').trim();
const tag = (xml, name) => unwrap(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]);

const readers = {
  async devto() {
    const items = JSON.parse(await get('https://dev.to/api/articles?username=sanchita_sunil&per_page=10'));
    return items.map((a) => ({ title: a.title, url: a.url, date: a.published_at }));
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
