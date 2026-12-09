// The site search index (search-index.json), built from the same data as the pages: every
// project, the latest posts and their videos, the home page's sections and the contact links.
// Written at build time by vite.config.ts; searched in the browser by src/sections/search.ts.

import { categories, PROJECTS, projectHref } from './projects.ts';
import type { Writing } from './render.ts';

export interface SearchEntry {
  /** Shown as a small label on the result. */
  kind: 'Project' | 'Post' | 'Video' | 'Page' | 'Link';
  title: string;
  /** One line under the title. */
  sub: string;
  url: string;
  external: boolean;
  /** Extra words it should be found by (stack, categories, year...), not shown. */
  keys: string;
  /**
   * Short passages the semantic search compares a query with (the best match counts). Empty:
   * title, sub and keys together.
   */
  passages?: string[];
}

/** Other words people use for each category. */
const CATEGORY_WORDS: Record<string, string> = {
  Robotics: 'robot robots robotic arm',
  Hardware: 'electronics embedded iot microcontroller sensors',
  'Voice AI': 'voice speech audio tts stt agent agents conversational',
  'ML and vision': 'machine learning ml ai deep learning computer vision cv image images model',
  Software: 'web app apps full stack fullstack',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildSearchIndex(opts: {
  base: string;
  writing: Writing;
  /** Site links (name, url, extra words), e.g. LinkedIn. */
  links: { title: string; url: string; keys: string }[];
  resumeUrl?: string;
}): SearchEntry[] {
  const { base } = opts;
  const out: SearchEntry[] = [];

  for (const p of PROJECTS) {
    const link = projectHref(p, base);
    if (!link) continue;
    out.push({
      kind: 'Project',
      title: p.name,
      sub: p.tagline || p.summary,
      url: link.href,
      external: link.external,
      keys: [
        p.summary,
        p.stack,
        categories(p).map((c) => `${c} ${CATEGORY_WORDS[c] ?? ''}`).join(' '),
        String(p.year),
        p.date,
        p.meta,
        p.org,
        p.question,
        p.search,
        ...(p.facts ?? []).map((f) => `${f.value} ${f.label}`),
      ]
        .filter(Boolean)
        .join(' '),
      passages: [
        `${p.name}. ${p.tagline}`,
        p.summary,
        p.question?.replace(/\*/g, ''),
        p.sections?.why ? `${p.sections.why.heading} ${p.sections.why.body.join(' ')}` : undefined,
        p.sections?.how?.heading,
        ...(p.sections?.how?.body ?? []),
        p.search,
        p.about?.join(' '),
        `${categories(p).join(', ')}. ${p.stack}`,
      ].filter((t): t is string => !!t && t.trim().length > 0),
    });
  }

  for (const i of opts.writing.items) {
    const d = new Date(i.date);
    const when = `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    const source = opts.writing.sources[i.source]?.name ?? i.source;
    const passages = [i.description ? `${i.title}. ${i.description}` : i.title];
    out.push({ kind: 'Post', title: i.title, sub: `${source}, ${when}`, url: i.url, external: true, keys: 'blog writing article post', passages });
    if (i.video) {
      out.push({ kind: 'Video', title: i.title, sub: `YouTube, ${when}`, url: i.video.url, external: true, keys: 'video youtube watch murf', passages });
    }
  }

  // `about`: a plain sentence for the semantic search (keyword lists make vague embeddings).
  const page = (title: string, sub: string, hash: string, keys: string, about: string): SearchEntry => ({
    kind: 'Page',
    title,
    sub,
    url: `${base}${hash}`,
    external: false,
    keys,
    passages: [about],
  });
  out.push(
    page('All projects', 'Everything I’ve built, by category', 'projects/', 'list filter robotics hardware voice ml vision software', 'A list of every project Sanchita has built, which you can filter by category.'),
    page(
      'Experience and recognition',
      'Murf AI, PES University, awards',
      '#experience',
      'work internship job developer advocate murf ai education pes university leadership aikya passpulse recognition award awards hackathon techfest iit bombay hackoween distinction hire hiring',
      'Where Sanchita has worked and studied: her internship as a Developer Advocate at Murf AI, her computer science degree at PES University, leadership roles, and the awards and hackathons she has won.',
    ),
    page('About me', 'How it started, and what I do besides building', '#about', 'about story bio bharatanatyam dance sanskrithi painting running aikya family physical ai', 'About Sanchita: how she got into building things as a kid, and her hobbies and interests outside of coding: Bharatanatyam dance, painting, running and social service.'),
    page('Writing and video', 'Posts and videos', '#writing', 'blog writing posts videos dev.to substack youtube', 'Blog posts, articles and videos that Sanchita has written and made.'),
    page('Contact', 'Email and links', '#contact', 'contact email mail reach hire hiring message', 'How to contact Sanchita or get in touch with her: her email address and social links.'),
  );
  if (opts.resumeUrl) {
    out.push({ kind: 'Page', title: 'Résumé', sub: 'PDF', url: opts.resumeUrl, external: true, keys: 'resume cv pdf', passages: ['Sanchita\'s résumé or CV, as a PDF.'] });
  }
  for (const l of opts.links) {
    out.push({
      kind: 'Link',
      title: l.title,
      sub: l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      url: l.url,
      external: true,
      keys: l.keys,
      passages: [`Sanchita on ${l.title}`],
    });
  }
  return out;
}
