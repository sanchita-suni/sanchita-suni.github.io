// Single source of truth for the Selected work slideshow (home) and the All projects page.
// Both are rendered into the HTML at build time (see src/data/render.ts and vite.config.ts),
// so they work without JavaScript.
//
// Media: put files in public/work/<slug>/. By default a project uses poster.jpg (16:9, ~1600px)
// and loop.mp4 (silent, 5–10 s, H.264, < ~2 MB) when those files exist; `media` only needs
// `fit`, or a different poster file name. Projects without media use their `fallback`
// (default 'dots').
//
// Write text with straight apostrophes; they're rendered as curly ones.
// The five featured projects reuse their tagline as the list summary, and their `stack` is taken
// from the meta line and facts. TODO: confirm those stacks.

export type Category = 'Robotics' | 'Hardware' | 'Voice AI' | 'ML and vision' | 'Software';

export interface Project {
  slug: string;
  name: string;
  year: number;
  /** Shown on slides, e.g. "Nov 2026". */
  date?: string;
  category: Category;
  org?: 'Murf AI';
  /** Slideshow order (1 = first). Omit if the project isn't in the slideshow. */
  featured?: number;
  /** Small context line on the slide. */
  meta: string;
  /** One line on the slide. */
  tagline: string;
  /** One line on the All projects list. */
  summary: string;
  /** Exactly 3 for slides. */
  facts?: { value: string; label: string }[];
  stack: string;
  links: { code?: string; story?: string; live?: string };
  /** True once /projects/<slug>/ exists; every link to the project then goes there. */
  page?: boolean;
  media?: { poster?: string; loop?: string; fit?: 'cover' | 'contain' };
  fallback?: 'waveform' | 'dots';
}

export const CATEGORIES: Category[] = ['Robotics', 'Hardware', 'Voice AI', 'ML and vision', 'Software'];

// Unconfirmed dates show only the year. Once you know the month, write it in, e.g. 'Jun 2026'
// (OpenClaw was probably June), and it appears on the slide and orders the list.
export const FALL_DETECTION_DATE = '2026';
export const OPENCLAW_DATE = '2026';

const gh = (repo: string) => `https://github.com/${repo}`;

export const PROJECTS: Project[] = [
  {
    slug: 'predictive-catching-arm',
    page: false,
    name: 'Predictive Catching Arm',
    year: 2026,
    date: 'Nov 2026',
    category: 'Robotics',
    featured: 1,
    meta: 'Nov 2026. Simulation, UR5e, MATLAB.',
    tagline: "Predicting the throw turned out easy. Getting there in time didn't.",
    summary: "Predicting the throw turned out easy. Getting there in time didn't.",
    facts: [
      { value: '203 → 5 mm', label: 'prediction error' },
      { value: '3,000', label: 'Monte Carlo trials' },
      { value: 'Every miss', label: 'classified' },
    ],
    stack: 'Simulation, UR5e, MATLAB',
    links: { code: gh('sanchita-suni/Predictive-Catching-Arm') },
  },
  {
    slug: 'trek-buddy',
    page: false,
    name: 'Trek Buddy',
    year: 2026,
    date: 'Nov 2026',
    category: 'Hardware',
    featured: 2,
    meta: 'Nov 2026. LoRa, nRF52840, Web Bluetooth.',
    tagline: 'Find your group in the mountains, with zero signal.',
    summary: 'Find your group in the mountains, with zero signal.',
    facts: [
      { value: '3 hops', label: 'mesh relay' },
      { value: '1 to 3 km', label: 'trail range' },
      { value: '0 bars', label: 'needed' },
    ],
    stack: 'LoRa, nRF52840, Web Bluetooth',
    links: { code: gh('sanchita-suni/trek-buddy'), live: 'https://sanchita-suni.github.io/trek-buddy/radar/' },
    media: { fit: 'contain' },
  },
  {
    slug: 'fall-detection',
    page: false,
    name: 'Fall Detection',
    year: 2026,
    date: FALL_DETECTION_DATE,
    category: 'Hardware',
    featured: 3,
    meta: `${FALL_DETECTION_DATE}. TinyML wearable, team project.`,
    tagline: 'A wearable that learns what normal looks like, and flags everything else.',
    summary: 'A wearable that learns what normal looks like, and flags everything else.',
    facts: [
      { value: '2,939', label: 'parameters' },
      { value: '11 KB', label: 'on the device' },
      { value: '0', label: 'falls in training data' },
    ],
    stack: 'TinyML wearable',
    links: { code: gh('sanchita-suni/Fall-Detection') },
    media: { fit: 'contain' },
  },
  {
    slug: 'openclaw-voice',
    page: false,
    name: 'OpenClaw, with a voice',
    year: 2026,
    date: OPENCLAW_DATE,
    category: 'Voice AI',
    org: 'Murf AI',
    featured: 4,
    meta: `${OPENCLAW_DATE}. Featured by OpenClaw.`,
    tagline: 'I gave OpenClaw a voice, and it ordered me dinner.',
    summary: 'I gave OpenClaw a voice, and it ordered me dinner.',
    facts: [
      { value: 'Real orders', label: 'on Swiggy, by voice' },
      { value: '~800 lines', label: 'of TypeScript' },
      { value: 'Murf Falcon', label: 'for the voice' },
    ],
    stack: 'TypeScript, Murf Falcon',
    links: { story: 'https://dev.to/sanchita_sunil/i-gave-openclaw-a-voice-and-it-ordered-me-dinner-40og' },
    fallback: 'waveform',
  },
  {
    slug: 'calyx',
    page: false,
    name: 'Calyx',
    year: 2025,
    date: 'Dec 2025',
    category: 'Voice AI',
    featured: 5,
    meta: "Dec 2025. 2nd place, Techfest IIT Bombay. Solo build.",
    tagline: "A voice companion for the moment you can't speak freely.",
    summary: "A voice companion for the moment you can't speak freely.",
    facts: [
      { value: '<300 ms', label: 'voice persona switch' },
      { value: 'Whisper mode', label: "when you're hiding" },
      { value: 'Auto-call', label: 'to family if you go silent' },
    ],
    stack: 'Murf Falcon',
    links: { code: gh('sanchita-suni/Calyx') },
  },
  {
    slug: 'passpulse',
    page: false,
    name: 'PassPulse',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'Event discovery, ticketing and QR check-in. Led a team of four.',
    stack: 'MERN, Agile',
    links: { code: gh('sanchita-suni/PassPulse') },
  },
  {
    slug: 'scholarly',
    page: false,
    name: 'Scholarly',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'Conflict-aware peer review system. I built the review, conflict-of-interest and decisions pipeline.',
    stack: 'PostgreSQL, Next.js',
    links: { code: gh('riddhi2106/Scholarly') },
  },
  {
    slug: 'rewynd',
    page: false,
    name: 'Rewynd',
    year: 2026,
    category: 'Voice AI',
    meta: '',
    tagline: '',
    summary:
      "Slack agent that finds how your team fixed an incident before, then checks if the fix still matches today's code.",
    stack: 'TypeScript, Slack, GitHub MCP, Murf',
    links: { code: gh('sanchita-suni/Rewynd') },
  },
  {
    slug: 'whispers-of-the-manor',
    page: false,
    name: 'Whispers of the Manor',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'A murder mystery inside a Reddit post where you can lie, and every lie is published at the end.',
    stack: 'Devvit, Phaser, Redis',
    links: { code: gh('sanchita-suni/Whispers-Of-The-Manor') },
  },
  {
    slug: 'astra',
    page: false,
    name: 'astra',
    year: 2026,
    category: 'ML and vision',
    meta: '',
    tagline: '',
    summary: 'Hackathon co-pilot that finds events, closes skill gaps, scaffolds your repo and mock-judges your pitch.',
    stack: 'FastAPI, CrewAI, FAISS, Next.js',
    links: { code: gh('sanchita-suni/astra') },
  },
  {
    slug: 'forge',
    page: false,
    name: 'Forge',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'One document in, a blog, LinkedIn post, newsletter and Hindi version out, with a compliance check loop.',
    stack: 'LangGraph, FastAPI, React',
    links: { code: gh('sanchita-suni/Forge') },
  },
  {
    slug: 'k-map-minimizer',
    page: false,
    name: 'K-Map Minimizer',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'Minimises boolean functions up to 15 variables and writes the Verilog for you.',
    stack: 'React, FastAPI',
    links: { code: gh('sanchita-suni/K-Map-Minimizer') },
  },
  {
    slug: 'doc-gen',
    page: false,
    name: 'Doc-Gen',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: "Turns a codebase into searchable docs and diagrams. Built at IBM's BobCraft 2026.",
    stack: 'Python, AST parsing',
    links: { code: gh('sanchita-suni/Doc-Gen') },
  },
  {
    slug: 'suryanetra',
    page: false,
    name: 'SūryaNetra',
    year: 2025,
    category: 'ML and vision',
    meta: '',
    tagline: '',
    summary: 'Verifies rooftop solar from satellite images for a national subsidy scheme.',
    stack: 'YOLOv8, Streamlit',
    links: { code: gh('sanchita-suni/SuryaNetra') },
  },
  {
    slug: 'ocular-disease-detection',
    page: false,
    name: 'Ocular disease detection',
    year: 2025,
    category: 'ML and vision',
    meta: '',
    tagline: '',
    summary: 'Classifies retinal disease from both eyes at once. 0.72 F1-macro on ODIR-5K.',
    stack: 'PyTorch, ConvNeXt',
    links: { code: gh('sanchita-suni/PAML---Ocular-Disease-Detection') },
  },
  {
    slug: 'lumos',
    page: false,
    name: 'Lumos',
    year: 2025,
    category: 'ML and vision',
    meta: '',
    tagline: '',
    summary: 'Describes surroundings aloud for blind users, online and on-device. Top 15, Hackoween.',
    stack: 'React Native, TFLite, Gemini',
    links: { code: gh('sanchita-suni/Lumos') },
  },
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthOf = (date?: string) => (date ? MONTHS.indexOf(date.slice(0, 3).toLowerCase()) + 1 : 0);

/** All projects: year descending, then date (month) when present. Stable otherwise. */
export const sortedProjects = (): Project[] =>
  PROJECTS.map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.year - a.p.year || monthOf(b.p.date) - monthOf(a.p.date) || a.i - b.i)
    .map(({ p }) => p);

/** Slideshow projects in `featured` order. */
export const featuredProjects = (): Project[] =>
  PROJECTS.filter((p) => p.featured).sort((a, b) => (a.featured ?? 0) - (b.featured ?? 0));

export const categorySlug = (c: Category) => c.toLowerCase().replace(/\s+/g, '-');

/**
 * Where every link to a project points (slides, the All projects rows): its own page once it
 * has one, otherwise the story, then the code, then the live site. External links open in a new
 * tab. Null when the project has no link at all.
 */
export function projectHref(p: Project, base: string): { href: string; external: boolean } | null {
  if (p.page) return { href: `${base}projects/${p.slug}/`, external: false };
  const url = p.links.story ?? p.links.code ?? p.links.live;
  return url ? { href: url, external: true } : null;
}
