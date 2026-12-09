import { defineConfig, type Plugin } from 'vite';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as site from './src/site.config.ts';
import { PROJECTS } from './src/data/projects.ts';
import { renderPageBody, renderPageHead, type PageEnv } from './src/data/page.ts';
import { buildSearchIndex } from './src/data/search.ts';
import { projectCount, renderChips, renderFeatured, renderMore, renderRows, renderWriting, type RenderEnv, type Writing } from './src/data/render.ts';

// The site is served from the root of https://sanchita-suni.github.io/. To build for a sub-path
// instead (e.g. a project site), override it: BASE_PATH=/my-repo/ npm run build
const base = process.env.BASE_PATH ?? '/';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicFile = (p: string) => existsSync(resolve(root, 'public', p.replace(/^\//, '')));

// The source photos are only inputs for `npm run hero:images` / `npm run about:images`.
// Don't publish the full-size originals along with the site.
function dropSourcePhotos(): Plugin {
  let outDir = 'dist';
  return {
    name: 'drop-source-photos',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      for (const f of ['hero/me.jpg', 'about/portrait.jpg']) rmSync(resolve(outDir, f), { force: true });
    },
  };
}

// Fills the HTML pages at build time (and on every dev request):
//   {{include:NAME}}    the partial src/partials/NAME.html (e.g. the shared Contact section)
//   {{#if KEY}}A{{else}}B{{/if}}   A when the site.config.ts value KEY is set: true for a flag,
//                       non-empty for text, and for a site file such as "/resume.pdf", when it
//                       exists in public/. Otherwise B (optional)
//   {{work:featured}}   Selected work's big cards; {{work:more}} its small cards
//   {{writing:section}} the Writing and video section (src/data/writing.json), or nothing
//   {{projects:chips}}, {{projects:rows}}, {{projects:count}}   the All projects page
//   {{KEY}}             a value from src/site.config.ts, or BUILD_DATE (e.g. "Dec 2026")
//   {{link:KEY}}        link attributes (href, plus target/rel for external links)
//   {{url:KEY}}         a site file's URL with the base prefixed
const renderEnv: RenderEnv = { base, exists: publicFile };

// ── Project pages ──
// Every project with page: true gets projects/<slug>/index.html: a copy of the shared template
// (src/templates/project.html), written here when Vite starts and registered as a build input,
// so each page is real HTML with its own title, description, canonical URL and link preview.
// The copies are git-ignored; the plugin below always renders from the template itself.
const TEMPLATE = resolve(root, 'src/templates/project.html');
const GENERATED = '<!-- Generated from src/templates/project.html by vite.config.ts. Do not edit. -->';
const pageProjects = PROJECTS.filter((p) => p.page);
/** Pixel size of a PNG, JPEG or WebP in public/ (read from its header), for width/height attributes. */
function imageSize(publicPath: string): { width: number; height: number } | undefined {
  const file = resolve(root, 'public', publicPath);
  if (!existsSync(file)) return undefined;
  const b = readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  // WebP: RIFF....WEBP, then a VP8X (extended), VP8L (lossless) or VP8 (lossy) chunk.
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    return undefined;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    // Walk the JPEG markers to the first start-of-frame (SOF0–SOF15, except DHT/JPG/DAC).
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return undefined;
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return undefined;
}
const pageEnv: PageEnv = {
  base,
  exists: publicFile,
  siteUrl: site.SITE_URL,
  size: imageSize,
  read: (p) => (publicFile(p) ? readFileSync(resolve(root, 'public', p), 'utf8') : undefined),
};

function writeProjectPages(): Record<string, string> {
  const dir = resolve(root, 'projects');
  // Remove generated pages of projects that no longer have one.
  for (const name of readdirSync(dir)) {
    const file = resolve(dir, name, 'index.html');
    if (pageProjects.some((p) => p.slug === name) || !existsSync(file)) continue;
    if (!readFileSync(file, 'utf8').includes(GENERATED)) continue;
    rmSync(file);
    if (!readdirSync(resolve(dir, name)).length) rmdirSync(resolve(dir, name));
  }
  const template = readFileSync(TEMPLATE, 'utf8').replace('<html lang="en">', `<html lang="en">\n  ${GENERATED}`);
  const inputs: Record<string, string> = {};
  for (const p of pageProjects) {
    const file = resolve(dir, p.slug, 'index.html');
    mkdirSync(resolve(dir, p.slug), { recursive: true });
    if (!existsSync(file) || readFileSync(file, 'utf8') !== template) writeFileSync(file, template);
    inputs[`project-${p.slug}`] = file;
  }
  return inputs;
}
const projectPageInputs = writeProjectPages();

/** The project a generated page belongs to, from its file path. */
const pageProject = (filename: string) => {
  const slug = filename.replace(/\\/g, '/').match(/\/projects\/([^/]+)\/index\.html$/)?.[1];
  return slug ? pageProjects.find((p) => p.slug === slug) : undefined;
};

// Month and year of this build, in India time (CI runs in UTC), e.g. "Dec 2026".
const BUILD_DATE = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function siteConstants(): Plugin {
  const values: Record<string, string | boolean> = { ...site, BUILD_DATE };
  const getAny = (key: string) => {
    if (!(key in values)) throw new Error(`The HTML uses ${key}, which src/site.config.ts doesn't define`);
    return values[key];
  };
  const get = (key: string) => {
    const v = getAny(key);
    if (typeof v !== 'string') throw new Error(`${key} is a flag; use it as {{#if ${key}}}`);
    return v;
  };
  const isSet = (key: string) => {
    const v = getAny(key);
    if (typeof v === 'boolean') return v;
    return v.startsWith('/') ? publicFile(v) : v !== '';
  };
  const siteUrl = (v: string) => base + v.replace(/^\//, '');
  const linkAttrs = (key: string) => {
    const url = get(key);
    if (!url) throw new Error(`{{link:${key}}} is empty; wrap it in {{#if ${key}}}…{{/if}}`);
    if (/^https?:\/\//.test(url)) return `href="${url}" target="_blank" rel="noopener"`;
    // Site file (e.g. /resume.pdf): prefix the base; open in a new tab too.
    return `href="${siteUrl(url)}" target="_blank" rel="noopener"`;
  };
  return {
    name: 'site-constants',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => {
        // Project pages always render from the template, so editing it shows up in dev too.
        const project = pageProject(ctx.filename);
        if (project)
          html = readFileSync(TEMPLATE, 'utf8')
            .replaceAll('{{page:head}}', () => renderPageHead(project, pageEnv))
            .replaceAll('{{page:body}}', () => renderPageBody(project, pageEnv));
        return html
          .replace(/\{\{include:([a-z-]+)\}\}/g, (_, name: string) =>
            readFileSync(resolve(root, 'src/partials', `${name}.html`), 'utf8'),
          )
          .replace(
            /\{\{#if ([A-Z_]+)\}\}([\s\S]*?)(?:\{\{else\}\}([\s\S]*?))?\{\{\/if\}\}/g,
            (_, key: string, yes: string, no = '') => (isSet(key) ? yes : no),
          )
          .replace(/\{\{(work|projects|writing):([a-z]+)\}\}/g, (_, group: string, what: string) => {
            const render: Record<string, () => string> = {
              'work:featured': () => renderFeatured(renderEnv),
              'work:more': () => renderMore(renderEnv),
              'projects:chips': () => renderChips(),
              'projects:rows': () => renderRows(renderEnv),
              'projects:count': () => String(projectCount()),
              'writing:section': () =>
                renderWriting(JSON.parse(readFileSync(resolve(root, 'src/data/writing.json'), 'utf8')) as Writing),
            };
            const f = render[`${group}:${what}`];
            if (!f) throw new Error(`Unknown token {{${group}:${what}}}`);
            return f();
          })
          .replace(/\{\{(link:|url:)?([A-Z_]+)\}\}/g, (_, kind: string | undefined, key: string) =>
            kind === 'link:' ? linkAttrs(key) : kind === 'url:' ? siteUrl(get(key)) : get(key),
          );
      },
    },
  };
}

// Preload the two above-the-fold font files (Fraunces, Space Grotesk 400; latin subset), so they
// download alongside the CSS instead of after it.
function preloadFonts(): Plugin {
  const wanted = [/fraunces-latin-wght-normal-.*\.woff2$/, /space-grotesk-latin-400-normal-.*\.woff2$/];
  return {
    name: 'preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) =>
        Object.keys(ctx.bundle ?? {})
          .filter((f) => wanted.some((re) => re.test(f)))
          .map((f) => ({
            tag: 'link',
            attrs: { rel: 'preload', href: base + f, as: 'font', type: 'font/woff2', crossorigin: '' },
            injectTo: 'head' as const,
          })),
    },
  };
}

// search-index.json: what the site search (src/sections/search.ts) looks through. Built from the
// project data, writing.json and the site links; served from memory by the dev server.
function searchIndex(): Plugin {
  const json = () => {
    const writing = JSON.parse(readFileSync(resolve(root, 'src/data/writing.json'), 'utf8')) as Writing;
    const links = [
      { title: 'LinkedIn', url: site.LINKEDIN_URL, keys: 'linkedin profile' },
      { title: 'GitHub', url: site.GITHUB_URL, keys: 'github code repositories repos' },
      { title: 'YouTube', url: site.YOUTUBE_URL, keys: 'youtube videos channel' },
      { title: 'Instagram', url: site.INSTAGRAM_URL, keys: 'instagram' },
      { title: 'Substack', url: site.SUBSTACK_URL, keys: 'substack newsletter writing' },
      { title: 'Dev.to', url: site.DEVTO_URL, keys: 'dev.to devto blog writing' },
      { title: 'Email', url: `mailto:${site.EMAIL}`, keys: `email mail contact ${site.EMAIL}` },
    ];
    const resumeUrl = publicFile(site.RESUME_URL) ? base + site.RESUME_URL.replace(/^\//, '') : undefined;
    return JSON.stringify(buildSearchIndex({ base, writing, links, resumeUrl }));
  };
  return {
    name: 'search-index',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== `${base}search-index.json`) return next();
        res.setHeader('content-type', 'application/json');
        res.end(json());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'search-index.json', source: json() });
    },
  };
}

// sitemap.xml: the home page, All projects, and every project page that exists (page: true).
function sitemap(): Plugin {
  return {
    name: 'sitemap',
    apply: 'build',
    generateBundle() {
      const paths = ['', 'projects/', ...PROJECTS.filter((p) => p.page).map((p) => `projects/${p.slug}/`)];
      const urls = paths.map((p) => `  <url>\n    <loc>${site.SITE_URL}${p}</loc>\n  </url>`).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
    },
  };
}

export default defineConfig({
  base,
  plugins: [siteConstants(), preloadFonts(), sitemap(), searchIndex(), dropSourcePhotos()],
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        projects: resolve(root, 'projects/index.html'),
        notFound: resolve(root, '404.html'),
        ...projectPageInputs,
      },
    },
  },
});
