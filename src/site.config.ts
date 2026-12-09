// Site-wide constants: contact details, links and optional files.
// These are written into the HTML at build time (see vite.config.ts), so the links work without
// JavaScript. In the HTML, {{EMAIL}} is replaced by the value and {{link:KEY}} by the link's
// attributes (href, plus target/rel for external links).
//
// Optional things appear automatically once they exist, and stay hidden until then:
//   {{#if KEY}}…{{else}}…{{/if}} renders the first part when KEY is set. For a site file
//   (a value starting with "/"), "set" means the file exists in public/.

/** The Build log section and every link to it (nav, skip link, All projects intro). */
export const SHOW_BUILD_LOG = false;

/** The live site, used for canonical URLs, Open Graph tags and the sitemap. */
export const SITE_URL = 'https://sanchita-suni.github.io/';

export const EMAIL = 'sanchitasunilj@gmail.com';

export const LINKEDIN_URL = 'https://www.linkedin.com/in/sanchita-sunil';
export const GITHUB_URL = 'https://github.com/sanchita-suni';
export const YOUTUBE_URL = 'https://www.youtube.com/@sans_stack';
export const INSTAGRAM_URL = 'https://www.instagram.com/sans.stack/';
export const SUBSTACK_URL = 'https://waitihaveanidea.substack.com';
export const DEVTO_URL = 'https://dev.to/sanchita_sunil';

/** Résumé button: shown only once public/resume.pdf exists. */
export const RESUME_URL = '/resume.pdf';
/** "Hear it from me" button: shown only once public/intro.mp3 exists. */
export const INTRO_AUDIO_URL = '/intro.mp3';
/** Link on the "Featured by OpenClaw" recognition. Empty: the text shows without a link. */
export const OPENCLAW_POST_URL = 'https://www.instagram.com/p/DbJcoClDtU7/';
