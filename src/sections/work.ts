// Selected work: plain vertical scrolling.
// - Each card's media develops from duotone into colour once, when it comes into view, and its
//   loop plays only while it's on screen. Vertical (handheld) footage waits for the develop to
//   finish, because its still is the loop's first frame.
// - Wide screens: the dot emblem (sticky, on the left) shows the portrait until the first card
//   reaches the middle of the screen, then re-forms into each card's project in turn.

import { IMAGES } from '../config';
import { Emblem } from './emblem';

const pad2 = (n: number) => String(n).padStart(2, '0');

function initCards(section: HTMLElement, reduced: boolean): void {
  const cards = [...section.querySelectorAll<HTMLElement>('.card, .mini')];
  const visible = new Set<HTMLElement>();

  const play = (card: HTMLElement) => {
    const video = card.querySelector<HTMLVideoElement>('.card__layer--color video');
    if (!video || reduced || !visible.has(card)) return;
    if (!video.getAttribute('src') && video.dataset.src) video.src = video.dataset.src;
    video.play().catch(() => {});
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const card = target as HTMLElement;
        const video = card.querySelector<HTMLVideoElement>('.card__layer--color video');
        if (!isIntersecting) {
          visible.delete(card);
          video?.pause();
          continue;
        }
        visible.add(card);
        if (card.classList.contains('is-developed')) {
          play(card);
          continue;
        }
        card.classList.add('is-developed');
        const media = card.querySelector('.card__media');
        const waitForDevelop =
          !reduced && media?.classList.contains('card__media--portrait') && !media.classList.contains('card__media--nodevelop');
        if (!waitForDevelop) {
          play(card);
          continue;
        }
        let started = false;
        const start = () => {
          if (started) return;
          started = true;
          play(card);
        };
        card.querySelector('.card__layer--color')?.addEventListener('transitionend', start, { once: true });
        window.setTimeout(start, 2800);
      }
    },
    { threshold: 0.35 },
  );
  for (const c of cards) io.observe(c);
}

/**
 * The emblem is only built on wide screens (it's hidden on phones), and only once Selected work
 * comes near the screen, so it never competes with the hero's intro.
 */
function initEmblem(section: HTMLElement, reduced: boolean): void {
  const wide = matchMedia('(min-width: 860px)');
  let near = false;
  let built = false;
  const maybeBuild = () => {
    if (built || !near || !wide.matches) return;
    built = true;
    buildEmblem(section, reduced, wide);
  };
  new IntersectionObserver(
    (entries) => {
      near = entries.some((e) => e.isIntersecting);
      maybeBuild();
    },
    { rootMargin: '100% 0px' },
  ).observe(section);
  wide.addEventListener('change', maybeBuild);
}

function buildEmblem(section: HTMLElement, reduced: boolean, wide: MediaQueryList): void {
  const canvas = section.querySelector<HTMLCanvasElement>('.emblem__canvas');
  const cards = [...section.querySelectorAll<HTMLElement>('.card')];
  if (!canvas || !cards.length) return;

  const css = getComputedStyle(document.documentElement);
  const emblem = new Emblem(canvas, section.querySelector('.emblem__caption'), reduced, {
    gold: css.getPropertyValue('--gold-flat').trim() || '#D6BE8A',
    rose: css.getPropertyValue('--rose-hi').trim() || '#F2C4B8',
  });
  const names = cards.map((c) => c.querySelector('.card__name')?.textContent?.trim() ?? '');
  const states = cards.map((c, i) => ({
    key: c.dataset.emblem ?? '',
    caption: `${pad2(i + 1)} / ${pad2(cards.length)}  ${names[i]}`,
  }));

  let raf = 0;
  const update = () => {
    raf = 0;
    if (!wide.matches) return;
    // The card whose box crosses the middle of the screen; before the first one, the portrait.
    const mid = window.innerHeight / 2;
    let active = -1;
    cards.forEach((c, i) => {
      if (c.getBoundingClientRect().top < mid) active = i;
    });
    emblem.show(active < 0 ? { key: 'portrait', caption: '' } : states[active]);
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };

  emblem
    .loadPortrait(import.meta.env.BASE_URL + IMAGES.sample)
    .catch(() => {}) // without the portrait the emblem simply starts at the first project
    .finally(() => {
      update();
      window.addEventListener('scroll', schedule, { passive: true });
    });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      emblem.resize();
      schedule();
    }, 150);
  });
  wide.addEventListener('change', () => {
    emblem.resize();
    schedule();
  });
}

export function initWork(reduced: boolean): void {
  const section = document.querySelector<HTMLElement>('.work');
  if (!section) return;
  initCards(section, reduced);
  initEmblem(section, reduced);
}
