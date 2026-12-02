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

/** Escaped text with typographic apostrophes (straight in the data, curly on the page). */
export const txt = (s: string) => esc(s).replace(/(\w)'(\w)/g, '$1’$2');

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

/** Rendered widths of the slide media (see --slide-w in work.css). */
const SLIDE_SIZES = '(max-width: 859px) 84vw, min(960px, 70vw)';

/** The project's media files; `forSlide` prefers the slide's own files (media.slide) if set. */
export function resolveMedia(p: Project, env: RenderEnv, forSlide = false): Media {
  const file = (name: string) => `work/${p.slug}/${name}`;
  const s = forSlide ? p.media?.slide : undefined;
  const poster = file(s?.poster ?? p.media?.poster ?? 'poster.jpg');
  const loop = file(s?.loop ?? p.media?.loop ?? 'loop.mp4');
  const hasPoster = env.exists(poster);
  const copies = hasPoster ? webpCopies(poster, env) : { srcset: '' };
  const url = (path: string) => env.base + path;
  return {
    poster: hasPoster ? url(poster) : undefined,
    webp: copies.srcset,
    small: copies.small ?? (hasPoster ? url(poster) : undefined),
    large: copies.large ?? (hasPoster ? url(poster) : undefined),
    loop: env.exists(loop) ? url(loop) : undefined,    fit: p.media?.fit ?? 'cover',
  };
}

export const orgPill = (p: Project) => (p.org ? `<span class="org-pill">${esc(p.org)}</span>` : '');

function slideMedia(p: Project, env: RenderEnv): string {
  const m = resolveMedia(p, env, true);
  if (!m.poster && !m.loop) {
    const kind = p.fallback ?? 'dots';
    const inner =
      kind === 'waveform'
        ? '<canvas class="slide__wave"></canvas>'
        : '<div class="slide__dots"></div>';
    return `<div class="slide__media slide__media--fallback" aria-hidden="true">${inner}<div class="slide__shade"></div></div>`;
  }
  const plain = `<img src="${m.poster}" alt="" width="1600" height="900" loading="lazy" decoding="async" />`;
  const img = !m.poster
    ? ''
    : m.webp
      ? `<picture><source type="image/webp" srcset="${m.webp}" sizes="${SLIDE_SIZES}" />${plain}</picture>`
      : plain;
  // The colour layer is the video when there is one (one decoder per slide); the duotone layer
  // is always the still poster.
  const color = m.loop
    ? `<video muted playsinline loop preload="none"${m.large ? ` poster="${m.large}"` : ''} data-src="${m.loop}"></video>`
    : img;
  const fit =
    (m.fit === 'cover' ? '' : ` slide__media--${m.fit}`) + (p.media?.develop === false ? ' slide__media--nodevelop' : '');
  // Portrait media: a blurred, darkened copy of the still fills the sides of the 16:9 frame.
  const backdrop =
    m.fit === 'portrait' && m.small
      ? `<div class="slide__backdrop"><img src="${m.small}" alt="" loading="lazy" decoding="async" /></div>`
      : '';
  return `<div class="slide__media${fit}" aria-hidden="true">
              ${backdrop}
              ${m.poster ? `<div class="slide__layer slide__layer--duo">${img}</div>` : ''}
              <div class="slide__layer slide__layer--color">${color}</div>
              <div class="slide__shade"></div>
            </div>`;
}

function slide(p: Project, i: number, env: RenderEnv): string {
  const facts = (p.facts ?? [])
    .map(
      (f) =>
        `<li class="fact"><span class="fact__value">${txt(f.value)}</span><span class="fact__label">${txt(f.label)}</span></li>`,
    )
    .join('');
  const link = linkAttrs(p, env);
  return `
          <li class="slide" data-slide="${i}">
            ${slideMedia(p, env)}
            <div class="slide__copy">
              <p class="slide__meta">${orgPill(p)}${txt(p.meta)}</p>
              <h3 class="slide__name">${txt(p.name)}</h3>
              <p class="slide__tagline">${txt(p.tagline)}</p>
              <ul class="slide__facts">${facts}</ul>
              ${
                link
                  ? `<a class="slide__link" ${link} data-cursor="open">Read the story<span class="visually-hidden">: ${txt(p.name)}</span></a>`
                  : ''
              }
            </div>
          </li>`;
}

export function renderSlides(env: RenderEnv): string {
  const slides = featuredProjects().map((p, i) => slide(p, i, env)).join('');
  return `${slides}
          <li class="slide slide--end">
            <p class="end__title">And ${projectCount() - featuredCount()} more.</p>
            <p class="end__text">Hackathon builds, voice agents, computer vision, games, and a few things I made just to see if I could.</p>
            <a class="pill-btn" href="projects/" data-cursor="open">See all projects</a>
          </li>`;
}

export const featuredCount = () => featuredProjects().length;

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
