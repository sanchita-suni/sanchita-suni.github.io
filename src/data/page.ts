// Renders a project page (/projects/<slug>/) at build time. The HTML shell is
// src/templates/project.html; vite.config.ts writes one copy per project with `page: true` and
// fills its {{page:head}} and {{page:body}} tokens with the functions below.
//
// Layouts: a project with `sections` gets the flagship story; one with only `about` gets the
// short "What it is" layout. Anything missing is simply left out.

import { categories, sortedProjects, type LinkKey, type Media, type Project } from './projects.ts';
import { esc, orgPill, resolveMedia, txt, webpCopies, type RenderEnv } from './render.ts';

export interface PageEnv extends RenderEnv {
  /** The live site's absolute URL, ending in "/" (canonical and Open Graph URLs). */
  siteUrl: string;
  /** Pixel size of an image under public/, if it can be read (for width/height attributes). */
  size?: (publicPath: string) => { width: number; height: number } | undefined;
  /** Text of a file under public/ (for inline SVG figures). */
  read?: (publicPath: string) => string | undefined;
}

const SITE_NAME = 'Sanchita Sunil';

/** A file in public/work/<slug>/ (or a full URL, used as is). */
const workPath = (p: Project, file: string) => (/^https?:\/\//.test(file) ? file : `work/${p.slug}/${file}`);
const workUrl = (p: Project, file: string, env: PageEnv) =>
  /^https?:\/\//.test(file) ? file : env.base + workPath(p, file);

const paragraphs = (body: string[] = []) => body.map((b) => `<p>${txt(b)}</p>`).join('\n');

/** "Team of 2", "Solo", or '' when the team is unknown. */
const teamSize = (p: Project) => (!p.team ? '' : p.team.size > 1 ? `Team of ${p.team.size}` : 'Solo');

// ── <head> ──

export function renderPageHead(p: Project, env: PageEnv): string {
  const url = `${env.siteUrl}projects/${p.slug}/`;
  const title = `${txt(p.name)} · ${SITE_NAME}`;
  // "A robotics project", "An ML and hardware project", ...
  const kind = categories(p)
    .map((c) => (c === 'ML and vision' ? 'ML' : c.toLowerCase()))
    .join(' and ');
  const article = /^(ML|[aeiou])/i.test(kind) ? 'An' : 'A';
  const description = txt(`${p.tagline} ${article} ${kind} project by ${SITE_NAME}.`);
  // Link preview (absolute URL): the project's own card if it has one, else its poster, else the
  // site's card.
  const og = p.og && env.exists(workPath(p, p.og)) ? workPath(p, p.og) : undefined;
  const poster = resolveMedia(p, env).poster ? workPath(p, p.media?.poster ?? 'poster.jpg') : undefined;
  const imagePath = og ?? poster;
  const image = imagePath ? `${env.siteUrl}${imagePath}` : `${env.siteUrl}og-image.png`;
  const dims = imagePath ? env.size?.(imagePath) : { width: 1200, height: 630 };
  const imageSize = dims
    ? `\n    <meta property="og:image:width" content="${dims.width}" />\n    <meta property="og:image:height" content="${dims.height}" />`
    : '';
  return `<title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />${imageSize}
    <meta property="og:image:alt" content="${txt(p.name)}" />
    <meta name="twitter:image" content="${image}" />`;
}

// ── Pieces ──

/** <picture> with the WebP copies when they exist, the original as the fallback. */
function picture(
  p: Project,
  file: string,
  env: PageEnv,
  opts: { alt: string; sizes: string; eager?: boolean; width?: number; height?: number },
): string {
  const path = workPath(p, file);
  const local = !/^https?:/.test(path);
  const webp = local ? webpCopies(path, env) : { srcset: '' };
  const dims = opts.width && opts.height ? { width: opts.width, height: opts.height } : local ? env.size?.(path) : undefined;
  const size = dims ? ` width="${dims.width}" height="${dims.height}"` : '';
  const loading = opts.eager ? ' fetchpriority="high"' : ' loading="lazy"';
  const img = `<img src="${workUrl(p, file, env)}" alt="${txt(opts.alt)}"${size}${loading} decoding="async" />`;
  return webp.srcset
    ? `<picture><source type="image/webp" srcset="${webp.srcset}" sizes="${opts.sizes}" />${img}</picture>`
    : img;
}

const GITHUB_ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';

/** Link buttons in this order, with their default labels (override per project: linkLabels). */
const LINKS: [LinkKey, string][] = [
  ['code', 'Code'],
  ['video', 'Watch'],
  ['story', 'Read the blog'],
  ['live', 'Try it'],
  ['demo', 'Try the demo'],
  ['results', 'See the benchmark'],
  ['post', 'Featured post'],
  ['manual', 'Build manual'],
  ['docs', 'Deployment notes'],
  ['paper', 'Paper'],
];

function linkButtons(p: Project): string {
  // One rose-gold button, first in the row: being featured (a post about the project) beats the code.
  const lead: LinkKey = p.links.post ? 'post' : 'code';
  const ordered = [...LINKS.filter(([key]) => key === lead), ...LINKS.filter(([key]) => key !== lead)];
  const items = ordered.map(([key, label]) => {
    const href = p.links[key];
    const github = key === 'code' && !!href && /github\.com/.test(href);
    return {
      href,
      label: p.linkLabels?.[key] ?? (github ? 'Code on GitHub' : label),
      primary: key === lead,
      icon: github ? GITHUB_ICON : '',
    };
  });
  const pills = items
    .filter((i) => i.href)
    .map((i) => {
      const external = /^https?:\/\//.test(i.href!);
      const attrs = external ? ' target="_blank" rel="noopener"' : '';
      const cls = i.primary ? 'pp-btn pp-btn--primary' : 'pp-btn';
      return `<li><a class="${cls}" href="${esc(i.href!)}"${attrs} data-cursor="open">${i.icon ?? ''}<span>${esc(i.label)}</span></a></li>`;
    });
  return pills.length ? `<ul class="pp-links">${pills.join('')}</ul>` : '';
}

/** The cover: the poster in duotone, with the colour layer (the loop, or the poster) on top. */
function cover(p: Project, env: PageEnv): string {
  const m = resolveMedia(p, env);
  if (!m.poster && !m.loop) {
    // No media yet: the same fallback as the project's card (a live waveform, or a dot field).
    const inner = p.fallback === 'waveform' ? '<canvas class="card__wave"></canvas>' : '<div class="card__dots"></div>';
    return `<div class="pp-cover pp-cover--fallback wide" aria-hidden="true">${inner}</div>`;
  }
  const file = p.media?.poster ?? 'poster.jpg';
  const sizes = '(max-width: 1260px) 92vw, 1180px';
  const still = (eager: boolean) =>
    m.poster ? picture(p, file, env, { alt: '', sizes, eager }) : '';
  const color = m.loop
    ? `<video muted loop playsinline preload="none"${m.large ? ` poster="${m.large}"` : ''} data-src="${m.loop}"></video>`
    : still(false);
  const fit =
    (m.fit === 'cover' ? '' : ` pp-cover--${m.fit}`) + (p.media?.develop === false ? ' pp-cover--nodevelop' : '');
  // Portrait media: a blurred, darkened copy of the still fills the sides of the 16:9 frame.
  const backdrop =
    m.fit === 'portrait' && m.small
      ? `<div class="pp-cover__backdrop"><img src="${m.small}" alt="" decoding="async" /></div>`
      : '';
  const credit = p.media?.credit ? `\n      <p class="pp-credit wide">${txt(p.media.credit)}</p>` : '';
  return `<div class="pp-cover${fit} wide" aria-hidden="true">
        ${backdrop}
        ${m.poster ? `<div class="pp-cover__layer pp-cover__layer--duo">${still(true)}</div>` : ''}
        <div class="pp-cover__layer pp-cover__layer--color">${color}</div>
      </div>${credit}`;
}

/** Members with their parts read better one per line; plain names stay on one line. */
const m_sep = (withParts: boolean) => (withParts ? ',<br />' : ', ');

function factsStrip(p: Project): string {
  const team = p.team
    ? [
        [teamSize(p), p.team.context].filter(Boolean).map((s) => txt(s!)).join(', '),
        p.team.members?.length
          ? `<span class="pp-strip__members">With ${p.team.members
              .map((m) => {
                const name = m.url
                  ? `<a href="${esc(m.url)}" target="_blank" rel="noopener" data-cursor="open">${txt(m.name)}</a>`
                  : txt(m.name);
                return m.part ? `${name} (${txt(m.part)})` : name;
              })
              .join(m_sep(p.team.members.some((m) => m.part)))}</span>`
          : '',
      ].join('')
    : '';
  const cells = [
    ['Role', p.role ? txt(p.role) : ''],
    ['Team', team],
    ['Stack', p.stack ? txt(p.stack) : ''],
    ['Status', p.status ? txt(p.status) : ''],
  ].filter(([, v]) => v);
  if (!cells.length) return '';
  return `<dl class="pp-strip wide" style="--cols: ${cells.length}">${cells
    .map(([k, v]) => `<div class="pp-strip__cell"><dt>${k}</dt><dd>${v}</dd></div>`)
    .join('')}</dl>`;
}

/** 'tall' (phone screenshots), 'wide' (diagrams), or '' (roughly square or unknown). */
function shape(p: Project, m: Media, env: PageEnv): 'tall' | 'wide' | '' {
  const file = /\.mp4$/i.test(m.src) ? m.poster : m.src;
  const size = file ? env.size?.(workPath(p, file)) : undefined;
  if (!size) return '';
  const ratio = size.width / size.height;
  return ratio < 0.85 ? 'tall' : ratio > 1.2 ? 'wide' : '';
}

/** An SVG file's markup for inlining (without any XML prolog), hidden from assistive tech. */
function inlineSvg(p: Project, file: string, env: PageEnv): string {
  const svg = env.read?.(workPath(p, file));
  if (!svg) throw new Error(`Inline SVG figure not found: public/${workPath(p, file)}`);
  return svg
    .replace(/<\?xml[^>]*>\s*/, '')
    .replace(/<svg\b/, '<svg aria-hidden="true" focusable="false"');
}

function figure(p: Project, m: Media, env: PageEnv): string {
  const classes = ['pp-fig'];
  if (m.fit === 'contain') classes.push('pp-fig--contain');
  const s = shape(p, m, env);
  if (s) classes.push(`pp-fig--${s}`);
  if (m.scroll) classes.push('pp-fig--scroll');
  const caption = m.caption ? `<figcaption>${txt(m.caption)}</figcaption>` : '';

  if (/\.svg$/i.test(m.src)) {
    // Drawn inline in the site's fonts and colours; an optional narrow version for phones.
    classes.push('pp-fig--svg');
    const narrow = m.srcNarrow
      ? `<div class="pp-svg pp-svg--narrow">${inlineSvg(p, m.srcNarrow, env)}</div>`
      : '';
    return `<figure class="${classes.join(' ')}">
          <div class="pp-fig__frame" role="img" aria-label="${txt(m.alt)}">
            <div class="pp-svg${narrow ? ' pp-svg--wide' : ''}">${inlineSvg(p, m.src, env)}</div>${narrow}
          </div>
          ${caption}
        </figure>`;
  }

  if (/\.mp4$/i.test(m.src)) {
    // A silent loop standing in for a GIF: starts when on screen (not under reduced motion).
    const poster = m.poster ? (webpCopies(workPath(p, m.poster), env).large ?? workUrl(p, m.poster, env)) : '';
    return `<figure class="${classes.join(' ')}">
          <div class="pp-fig__frame"><video class="pp-loop" muted loop playsinline preload="none"${poster ? ` poster="${poster}"` : ''} data-src="${workUrl(p, m.src, env)}" aria-label="${txt(m.alt)}"></video></div>
          ${caption}
        </figure>`;
  }
  // The frame links to the full-size file, so charts can be opened and zoomed on a phone.
  const link = `<a class="pp-fig__frame" href="${workUrl(p, m.src, env)}" target="_blank" rel="noopener" data-cursor="open">${picture(p, m.src, env, { alt: m.alt, sizes: m.scroll ? '(max-width: 759px) 900px, (max-width: 1260px) 100vw, 1180px' : '(max-width: 1260px) 100vw, 1180px' })}<span class="visually-hidden"> (opens full size)</span></a>`;
  // Wide charts: on phones, a readable width that scrolls sideways (with a hint) instead of shrinking.
  const frame = m.scroll
    ? `<p class="pp-scroll__hint" aria-hidden="true">Scroll &rarr;</p>
          <div class="pp-scroll" tabindex="0" role="region" aria-label="${txt(m.alt)} (scrolls sideways)">${link}</div>`
    : link;
  return `<figure class="${classes.join(' ')}">
          ${frame}
          ${caption}
        </figure>`;
}

/** A YouTube video ID from an ID or any youtube.com / youtu.be URL. */
const youtubeId = (v: string) =>
  v.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? (/^[\w-]{11}$/.test(v) ? v : '');

const PLAY_ICON =
  '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';

function video(p: Project, v: NonNullable<NonNullable<Project['sections']>['video']>, env: PageEnv): string {
  const label = `Play video${v.caption ? `: ${v.caption}` : ''}`;
  const poster = v.poster ? (webpCopies(workPath(p, v.poster), env).large ?? workUrl(p, v.poster, env)) : '';
  let frame = '';
  if (v.src) {
    // preload="none": nothing is downloaded until it's played. Without JS: native controls.
    frame = `<video class="pp-video__el" controls preload="none" playsinline${poster ? ` poster="${poster}"` : ''} src="${workUrl(p, v.src, env)}"></video>
            <button class="pp-video__play" type="button" data-cursor="play" aria-label="${txt(label)}">${PLAY_ICON}</button>`;
  } else if (v.youtube) {
    const id = youtubeId(v.youtube);
    if (!id) return '';
    // Click to load: no YouTube iframe (or its scripts and cookies) until it's asked for.
    const thumb = poster || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    frame = `<a class="pp-video__yt" href="https://www.youtube.com/watch?v=${id}" data-youtube="${id}" target="_blank" rel="noopener" data-cursor="play" aria-label="${txt(label)} (YouTube)">
              <img src="${thumb}" alt="" loading="lazy" decoding="async" />
              <span class="pp-video__play" aria-hidden="true">${PLAY_ICON}</span>
            </a>`;
  } else return '';
  const portrait = v.aspect === '9:16' ? ' pp-video--portrait' : '';
  return `<figure class="pp-video${portrait}">
          <div class="pp-video__frame">${frame}</div>
          ${v.caption ? `<figcaption>${txt(v.caption)}</figcaption>` : ''}
        </figure>`;
}

function table(t: NonNullable<NonNullable<NonNullable<Project['sections']>['broke']>['table']>): string {
  const last = t.head.length - 1;
  const cls = (i: number) => (i === 0 ? 'is-label' : i === last ? 'is-after' : 'is-before');
  const label = t.caption ?? t.head.join(', ');
  return `<div class="pp-table" role="region" aria-label="${txt(label)}" tabindex="0">
          <table>
            ${t.caption ? `<caption>${txt(t.caption)}</caption>` : ''}
            <thead><tr>${t.head.map((h, i) => `<th scope="col" class="${cls(i)}">${txt(h)}</th>`).join('')}</tr></thead>
            <tbody>${t.rows
              .map(
                (r) =>
                  `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row" class="is-label">${txt(c)}</th>` : `<td class="${cls(i)}">${txt(c)}</td>`)).join('')}</tr>`,
              )
              .join('')}</tbody>
          </table>
        </div>`;
}

/** One story section: a small rose label, an optional big heading, then the content. */
function section(id: string, label: string, heading: string | undefined, content: string, extra = ''): string {
  return `
      <section class="pp-sec${extra}" aria-labelledby="pp-${id}">
        <h2 class="pp-sec__head" id="pp-${id}"><span class="pp-sec__label">${label}</span>${
          heading ? `<span class="pp-sec__title">${txt(heading)}</span>` : ''
        }</h2>
        ${content}
      </section>`;
}

/** *phrase* in the question becomes brushed gold. */
const question = (q: string) => txt(q).replace(/\*([^*]+)\*/g, '<span class="pp-gold">$1</span>');

function story(p: Project, env: PageEnv): string {
  const s = p.sections;
  const out: string[] = [];
  if (p.question) out.push(section('idea', 'The idea', undefined, `<p class="pp-question">${question(p.question)}</p>`));
  if (s) {
    if (s.why) out.push(section('why', 'Why', s.why.heading, `<div class="pp-body">${paragraphs(s.why.body)}</div>`));
    if (s.how)
      out.push(
        section(
          'how',
          'How it works',
          s.how.heading,
          `<div class="pp-body">${paragraphs(s.how.body)}</div>${s.how.figure ? figure(p, s.how.figure, env) : ''}`,
        ),
      );
    if (s.video) {
      const v = video(p, s.video, env);
      if (v) out.push(section('video', 'See it working', undefined, v));
    }
    if (s.broke)
      out.push(
        section(
          'broke',
          s.broke.label ? txt(s.broke.label) : 'What broke',
          s.broke.heading,
          `<div class="pp-body">${paragraphs(s.broke.body)}</div>${s.broke.table ? table(s.broke.table) : ''}${s.broke.figure ? figure(p, s.broke.figure, env) : ''}`,
          ' pp-sec--broke',
        ),
      );
    if (s.gallery?.length)
      out.push(
        section(
          'gallery',
          'Gallery',
          undefined,
          `<div class="pp-gallery${s.gallery.length > 1 ? ' pp-gallery--grid' : ''}">${s.gallery.map((m) => figure(p, m, env)).join('')}</div>`,
        ),
      );
    if (s.next?.body.length) out.push(section('next', 'What&rsquo;s next', undefined, `<div class="pp-body">${paragraphs(s.next.body)}</div>`));
  } else if (p.about?.length) {
    out.push(section('about', 'What it is', undefined, `<div class="pp-body">${paragraphs(p.about)}</div>`));
  }
  if (p.caveats?.length)
    out.push(`
      <aside class="pp-fine" aria-labelledby="pp-fine">
        <h2 class="pp-fine__title" id="pp-fine">Fine print</h2>
        <ul>${p.caveats.map((c) => `<li>${txt(c)}</li>`).join('')}</ul>
      </aside>`);
  return out.length ? `<div class="pp-story read">${out.join('')}\n    </div>` : '';
}

/** Newer / older neighbours with their own pages, in the same latest-first order as the lists. */
function pager(p: Project, env: PageEnv): string {
  const withPages = sortedProjects().filter((q) => q.page || q.slug === p.slug);
  const i = withPages.findIndex((q) => q.slug === p.slug);
  const newer = withPages[i - 1];
  const older = withPages[i + 1];
  if (!newer && !older) return '';
  const cell = (q: Project | undefined, dir: 'newer' | 'older') =>
    q
      ? `<a class="pp-pager__link pp-pager__link--${dir}" href="${env.base}projects/${q.slug}/" data-cursor="open">
          <span class="pp-pager__dir">${dir === 'newer' ? '&larr; Newer' : 'Older &rarr;'}</span>
          <span class="pp-pager__name">${txt(q.name)}</span>
        </a>`
      : '<span></span>';
  return `<nav class="pp-pager wide" aria-label="More projects">${cell(newer, 'newer')}${cell(older, 'older')}</nav>`;
}

// ── <main> content ──

export function renderPageBody(p: Project, env: PageEnv): string {
  const meta = [p.date ?? String(p.year), categories(p).join(' / '), teamSize(p)].filter(Boolean).map((s) => txt(s)).join(' &middot; ');
  const facts = (p.facts ?? [])
    .map((f) => `<li class="pp-fact"><span class="pp-fact__value">${txt(f.value)}</span><span class="pp-fact__label">${txt(f.label)}</span></li>`)
    .join('');
  return `
      <div class="pp-hero wide">
        <p class="pp-crumb"><a href="/projects/">&larr; All projects</a></p>
        <p class="pp-meta">${orgPill(p)}<span>${meta}</span></p>
        <h1 class="pp-name">${txt(p.name)}</h1>
        <p class="pp-tagline">${txt(p.tagline)}</p>
        ${facts ? `<ul class="pp-facts">${facts}</ul>` : ''}
        ${linkButtons(p)}
      </div>
      ${cover(p, env)}
      ${factsStrip(p)}
      ${story(p, env)}
      ${pager(p, env)}`;
}
