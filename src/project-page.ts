// Entry for project pages (/projects/<slug>/): the cover developing into colour, the video
// players, the custom cursor and the shared Contact section.

import { Cursor } from './hero/cursor';
import { Ticker } from './hero/ticker';
import { initContact } from './sections/contact';
import { initHeader } from './sections/header';
import { initWaveforms } from './sections/waveform';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// ── Cover: the duotone still develops into colour once, on load (the page's one moment) ──
function initCover(): void {
  const cover = document.querySelector<HTMLElement>('.pp-cover');
  if (!cover) return;
  const still = cover.querySelector<HTMLImageElement>('.pp-cover__layer--duo img');
  const video = cover.querySelector<HTMLVideoElement>('.pp-cover__layer--color video');

  if (reduced) {
    // Colour straight away (CSS), and the loop stays on its poster frame.
    cover.classList.add('is-developed');
    return;
  }

  // Develop once the still is decoded (so it's the duotone that's seen first), or after 3 s.
  const ready = still ? still.decode().catch(() => undefined) : Promise.resolve();
  const timeout = new Promise((r) => window.setTimeout(r, 3000));
  Promise.race([ready, timeout]).then(() =>
    requestAnimationFrame(() => requestAnimationFrame(() => cover.classList.add('is-developed'))),
  );

  // The muted loop plays while the cover is on screen. Portrait (handheld) footage waits until the
  // develop has finished: its poster is the loop's first frame, so the two layers line up meanwhile.
  if (video?.dataset.src) {
    const observe = () =>
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          if (!video.getAttribute('src')) video.src = video.dataset.src!;
          video.play().catch(() => {});
        } else video.pause();
      }).observe(cover);
    if (!cover.classList.contains('pp-cover--portrait')) observe();
    else {
      const color = cover.querySelector('.pp-cover__layer--color');
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        observe();
      };
      color?.addEventListener('transitionend', start, { once: true });
      window.setTimeout(start, 6000); // in case the transition never runs (e.g. a background tab)
    }
  }
}

// ── Videos: a rose play button over the poster; nothing loads until it's pressed ──
function initVideos(): void {
  for (const frame of document.querySelectorAll<HTMLElement>('.pp-video__frame')) {
    const video = frame.querySelector<HTMLVideoElement>('video.pp-video__el');
    const button = frame.querySelector<HTMLButtonElement>('button.pp-video__play');
    if (video && button) {
      video.controls = false; // native controls come back once it's playing
      button.addEventListener('click', () => {
        frame.classList.add('is-playing');
        video.controls = true;
        video.play().catch(() => {});
        video.focus();
      });
    }

    // YouTube: swap the thumbnail link for the player only when asked.
    const yt = frame.querySelector<HTMLAnchorElement>('a[data-youtube]');
    yt?.addEventListener('click', (e) => {
      e.preventDefault();
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${yt.dataset.youtube}?autoplay=1&rel=0`;
      iframe.title = yt.getAttribute('aria-label') ?? 'YouTube video';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.className = 'pp-video__iframe';
      yt.replaceWith(iframe);
      iframe.focus();
    });
  }
}

// ── Silent loops in figures (GIF stand-ins): play only while on screen, never under reduced motion ──
function initLoops(): void {
  if (reduced) return; // they stay on their poster still
  const io = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const v = target as HTMLVideoElement;
      if (isIntersecting) {
        if (!v.getAttribute('src') && v.dataset.src) v.src = v.dataset.src;
        v.play().catch(() => {});
      } else v.pause();
    }
  });
  for (const v of document.querySelectorAll<HTMLVideoElement>('video.pp-loop')) io.observe(v);
}

for (const init of [
  initHeader,
  () => initWaveforms(reduced),
  () => finePointer && new Cursor(document.querySelector<HTMLElement>('.cursor')!, new Ticker(), reduced),
  () => initContact(finePointer),
  initCover,
  initVideos,
  initLoops,
]) {
  try {
    init();
  } catch (err) {
    console.warn('Project page init failed:', err);
  }
}
