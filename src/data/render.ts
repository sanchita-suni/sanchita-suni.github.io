// Renders project data into HTML at build time (used by the site plugin in vite.config.ts).
// Pure string functions: no DOM, no import.meta.env.

import { CATEGORIES, categories, categorySlug, featuredProjects, projectHref, sortedProjects, type Project } from './projects.ts';

export interface RenderEnv {
  /** Site base, e.g. "/" or "/my-repo/". */
  base: string;
  /** Whether a file exists under public/ (path relative to public/). */
  exists: (publicPath: string) => boolean;
}

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Escaped text with typographic quotes and apostrophes (straight in the data, curly on the page).
 * A quote at the start or after a space or bracket opens; any other closes (or is an apostrophe).
 */
export const txt = (s: string) =>
  esc(s)
    .replace(/(^|[\s([])&quot;/g, '$1“')
    .replace(/&quot;/g, '”')
    .replace(/(^|[\s([])'(?=\w)/g, '$1‘')
    .replace(/'/g, '’');

/**
 * The WebP copies (800w, 1600w) that scripts/make-web-images.mjs makes of a public image, as a
 * srcset, plus the smallest and largest copy. Empty when there are none (e.g. in a fresh clone).
 */
export function webpCopies(publicPath: string, env: RenderEnv): { srcset: string; small?: string; large?: string } {
  const copies = [800, 1600]
    .map((w) => ({ w, path: publicPath.replace(/\.[^.]+$/, `-${w}.webp`) }))
    .filter((c) => env.exists(c.path));
  const url = (path: string) => env.base + path;
  return {
    srcset: copies.map((c) => `${url(c.path)} ${c.w}w`).join(', '),
    small: copies.length ? url(copies[0].path) : undefined,
    large: copies.length ? url(copies[copies.length - 1].path) : undefined,
  };
}

/** Attributes for a project's link (see projectHref), or null when it has none. */
function linkAttrs(p: Project, env: RenderEnv): string | null {
  const link = projectHref(p, env.base);
  if (!link) return null;
  return link.external ? `href="${esc(link.href)}" target="_blank" rel="noopener"` : `href="${esc(link.href)}"`;
}

interface Media {
  poster?: string;
  /** WebP copies made by scripts/make-web-images.mjs, as a srcset (empty if none). */
  webp: string;
  /** The smallest WebP copy, else the poster (for the hover preview). */
  small?: string;
  /** The largest WebP copy, else the poster (for a video's poster frame). */
  large?: string;
  loop?: string;
  fit: 'cover' | 'contain' | 'portrait';
}

/** Rendered widths of card media (see work.css): the wide column of Selected work, or a third. */
const CARD_SIZES = '(max-width: 859px) 92vw, 60vw';
const MINI_SIZES = '(max-width: 859px) 92vw, 30vw';

/** The project's media files (poster, loop) in public/work/<slug>/. */
export function resolveMedia(p: Project, env: RenderEnv): Media {
  const file = (name: string) => `work/${p.slug}/${name}`;
  const poster = file(p.media?.poster ?? 'poster.jpg');
  const loop = file(p.media?.loop ?? 'loop.mp4');
  const hasPoster = env.exists(poster);
  const copies = hasPoster ? webpCopies(poster, env) : { srcset: '' };
  const url = (path: string) => env.base + path;
  return {
    poster: hasPoster ? url(poster) : undefined,
    webp: copies.srcset,
    small: copies.small ?? (hasPoster ? url(poster) : undefined),
    large: copies.large ?? (hasPoster ? url(poster) : undefined),
    loop: env.exists(loop) ? url(loop) : undefined,
    fit: p.media?.fit ?? 'cover',
  };
}

export const orgPill = (p: Project) => (p.org ? `<span class="org-pill">${esc(p.org)}</span>` : '');

/**
 * A card's media: the still in duotone with the colour layer (the loop, or the still) on top,
 * which develops when the card scrolls into view (src/sections/work.ts). Projects without media
 * get their fallback (a dot field, or a live waveform).
 */
function cardMedia(p: Project, env: RenderEnv, sizes: string): string {
  const m = resolveMedia(p, env);
  if (!m.poster && !m.loop) {
    const inner = p.fallback === 'waveform' ? '<canvas class="card__wave"></canvas>' : '<div class="card__dots"></div>';
    return `<div class="card__media card__media--fallback" aria-hidden="true">${inner}</div>`;
  }
  const plain = `<img src="${m.poster}" alt="" width="1600" height="900" loading="lazy" decoding="async" />`;
  const img = !m.poster
    ? ''
    : m.webp
      ? `<picture><source type="image/webp" srcset="${m.webp}" sizes="${sizes}" />${plain}</picture>`
      : plain;
  // The colour layer is the video when there is one; the duotone layer is always the still.
  const color = m.loop
    ? `<video muted playsinline loop preload="none"${m.large ? ` poster="${m.large}"` : ''} data-src="${m.loop}"></video>`
    : img;
  const fit =
    (m.fit === 'cover' ? '' : ` card__media--${m.fit}`) + (p.media?.develop === false ? ' card__media--nodevelop' : '');
  // Portrait media: a blurred, darkened copy of the still fills the sides of the 16:9 frame.
  const backdrop =
    m.fit === 'portrait' && m.small
      ? `<div class="card__backdrop"><img src="${m.small}" alt="" loading="lazy" decoding="async" /></div>`
      : '';
  return `<div class="card__media${fit}" aria-hidden="true">
              ${backdrop}
              ${m.poster ? `<div class="card__layer card__layer--duo">${img}</div>` : ''}
              <div class="card__layer card__layer--color">${color}</div>
            </div>`;
}

const storyLink = (p: Project, env: RenderEnv, cls: string) => {
  const link = linkAttrs(p, env);
  return link
    ? `<a class="${cls}" ${link} data-cursor="open">Read the story<span class="visually-hidden">: ${txt(p.name)}</span> <span aria-hidden="true">&rarr;</span></a>`
    : '';
};

/** A big card: the first three featured projects. The first fact is the headline number. */
function card(p: Project, i: number, env: RenderEnv): string {
  const facts = (p.facts ?? [])
    .map(
      (f, j) =>
        `<li class="fact${j === 0 ? ' fact--lead' : ''}"><span class="fact__value">${txt(f.value)}</span><span class="fact__label">${txt(f.label)}</span></li>`,
    )
    .join('');
  return `
          <li class="card" data-card="${i}" data-emblem="${p.slug}">
            ${cardMedia(p, env, CARD_SIZES)}
            <div class="card__body">
              <p class="card__meta">${orgPill(p)}${txt(p.meta)}</p>
              <h3 class="card__name">${txt(p.name)}</h3>
              <p class="card__tagline">${txt(p.tagline)}</p>
              <ul class="card__facts">${facts}</ul>
              ${storyLink(p, env, 'card__link')}
            </div>
          </li>`;
}

/** A small card: the rest of the featured projects, as a compact row (picture, then text). */
function mini(p: Project, env: RenderEnv): string {
  return `
          <li class="mini">
            ${cardMedia(p, env, MINI_SIZES)}
            <div class="mini__body">
              <p class="card__meta">${orgPill(p)}${txt(p.meta)}</p>
              <h3 class="mini__name">${txt(p.name)}</h3>
              <p class="mini__tagline">${txt(p.tagline)}</p>
              ${storyLink(p, env, 'card__link')}
            </div>
          </li>`;
}

/** How many featured projects get a big card; the rest are small cards. */
export const BIG_CARDS = 3;

export const renderFeatured = (env: RenderEnv) =>
  featuredProjects()
    .slice(0, BIG_CARDS)
    .map((p, i) => card(p, i, env))
    .join('');

export const renderMore = (env: RenderEnv) =>
  featuredProjects()
    .slice(BIG_CARDS)
    .map((p) => mini(p, env))
    .join('');


export function renderChips(): string {
  const chip = (label: string, value: string, pressed: boolean) =>
    `<button class="chip" type="button" data-filter="${value}" aria-pressed="${pressed}">${esc(label)}</button>`;
  return [chip('All', 'all', true), ...CATEGORIES.map((c) => chip(c, categorySlug(c), false))].join('\n          ');
}

export function renderRows(env: RenderEnv): string {
  return sortedProjects()
    .map((p) => {
      const link = linkAttrs(p, env);
      const m = resolveMedia(p, env);
      const poster = m.small ? ` data-poster="${m.small}"${m.fit === 'cover' ? '' : ` data-fit="${m.fit}"`}` : '';
      // A row without any link stays in the list but doesn't look clickable.
      const open = link
        ? `<a class="prow__open" ${link} data-cursor="open">Open<span class="visually-hidden">: ${txt(p.name)}</span></a>`
        : '';
      return `
          <li class="prow${link ? '' : ' prow--static'}" data-category="${categories(p).map(categorySlug).join(" ")}"${poster}>
            <span class="prow__year">${p.year}</span>
            <div class="prow__main">
              <div class="prow__title">
                <span class="prow__name">${txt(p.name)}</span>
                <span class="prow__cat">${orgPill(p)}${esc(categories(p).join(" / "))}</span>
              </div>
              <p class="prow__summary">${txt(p.summary)}</p>
              <p class="prow__stack">${txt(p.stack)}</p>
              ${open}
            </div>
          </li>`;
    })
    .join('');
}

export const projectCount = () => sortedProjects().length;

// ── Writing and video (home page) ──

export interface Writing {
  sources: Record<string, { name: string; home: string }>;
  /** `video`: the YouTube video a post embeds, shown with it as one item. */
  items: { source: string; title: string; url: string; date: string; description?: string; video?: { url: string; thumb?: string } }[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The latest posts and videos (src/data/writing.json, from npm run writing:fetch), or nothing at
 * all when there are none. "More on" names only the places that have something in them.
 */
export function renderWriting(w: Writing): string {
  const items = w.items.slice(0, 3);
  if (!items.length) return '';
  const list = items
    .map((i) => {
      const d = new Date(i.date);
      const when = `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      const v = i.video;
      // The thumbnail repeats the Watch link for the mouse, so it's skipped by keyboard and screen readers.
      const thumb = v?.thumb
        ? `<a class="post__thumb" href="${esc(v.url)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true" data-cursor="play">
                <img src="${esc(v.thumb)}" alt="" width="640" height="360" loading="lazy" decoding="async" />
                <span class="post__play"><svg viewBox="0 0 16 16" width="14" height="14" focusable="false"><path d="M5 3.2v9.6L12.6 8z" fill="currentColor" /></svg></span>
              </a>`
        : '';
      const watch = v
        ? `<a class="post__watch" href="${esc(v.url)}" target="_blank" rel="noopener" data-cursor="play">Watch the video<span class="visually-hidden">: ${txt(i.title)}</span> <span aria-hidden="true">&rarr;</span></a>`
        : '';
      return `
            <li class="post">
              ${thumb}
              <a class="post__link" href="${esc(i.url)}" target="_blank" rel="noopener" data-cursor="open">
                <span class="post__meta">${esc(w.sources[i.source]?.name ?? i.source)} &middot; ${when}</span>
                <span class="post__title">${txt(i.title)}</span>
              </a>
              ${watch}
            </li>`;
    })
    .join('');
  const homes = [...new Set(w.items.map((i) => i.source))]
    .filter((s) => w.sources[s])
    .map((s) => `<a href="${esc(w.sources[s].home)}" target="_blank" rel="noopener" data-cursor="open">${esc(w.sources[s].name)}</a>`);
  const more = homes.length
    ? `<p class="writing__more">More on ${homes.length > 1 ? `${homes.slice(0, -1).join(', ')} and ${homes[homes.length - 1]}` : homes[0]}.</p>`
    : '';
  return `<section class="writing" id="writing" aria-labelledby="writing-title">
        <div class="writing__inner">
          <h2 class="writing__title" id="writing-title">Writing and video</h2>
          <ul class="writing__list">${list}
          </ul>
          ${more}
        </div>
      </section>`;
}
