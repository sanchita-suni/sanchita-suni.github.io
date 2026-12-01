// Selected work: a horizontal slideshow driven by normal vertical scrolling.
//
// Pinned mode (≥860px, no reduced motion): the section is 100vh + the track's travel distance
// tall, its inner wrapper is sticky, and scroll progress through the section maps to
// translateX on the track. Nothing intercepts the wheel; it's native scrolling.
// Per slide, a = closeness of its centre to the viewport centre (0..1) drives scale, opacity,
// the colour layer (it develops out of the duotone) and the copy.
// Phones: a native swipe scroller; an IntersectionObserver keeps the counter/progress in sync.
// Reduced motion: a vertical stack (CSS only).

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const pad2 = (n: number) => String(n).padStart(2, '0');
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface SlideState {
  el: HTMLElement;
  color: HTMLElement | null;
  copy: HTMLElement | null;
  video: HTMLVideoElement | null;
  isProject: boolean;
  left: number;
  width: number;
}

export function initWork(reduced: boolean): void {
  const section = document.querySelector<HTMLElement>('.work');
  const track = section?.querySelector<HTMLElement>('.work__track');
  const current = section?.querySelector<HTMLElement>('.work__current');
  const fill = section?.querySelector<HTMLElement>('.work__progress-fill');
  if (!section || !track || !current || !fill) return;

  const slides: SlideState[] = [...track.querySelectorAll<HTMLElement>('.slide')].map((el) => ({
    el,
    color: el.querySelector('.slide__layer--color'),
    copy: el.querySelector('.slide__copy'),
    video: el.querySelector('video'),
    isProject: !el.classList.contains('slide--end'),
    left: 0,
    width: 0,
  }));
  const projectCount = slides.filter((s) => s.isProject).length;

  let shownIndex = -1;
  const showIndex = (i: number) => {
    if (i === shownIndex) return;
    shownIndex = i;
    current.textContent = pad2(i + 1);
  };

  // Videos: load lazily and play only while their slide is the active one.
  let activeVideo: HTMLVideoElement | null = null;
  const setActiveSlide = (i: number) => {
    const v = slides[i]?.video ?? null;
    if (v === activeVideo) return;
    activeVideo?.pause();
    // Portrait (handheld) footage: back to the first frame, which is the duotone still, so the
    // fade back to duotone lines up.
    if (activeVideo?.closest('.slide__media--portrait')) activeVideo.currentTime = 0;
    activeVideo = v;
    if (v && !reduced) {
      if (!v.src && v.dataset.src) v.src = v.dataset.src;
      v.play().catch(() => {});
    }
  };

  // ── Pinned mode ──
  const wide = matchMedia('(min-width: 860px)');
  let pinned = false;
  let distance = 0;
  let vw = 0;
  let inView = false;
  let raf = 0;
  let lastY = NaN;
  let bestAll = 0; // index of the most centred slide, including the end card

  const layout = () => {
    if (!pinned) return;
    vw = document.documentElement.clientWidth;
    const side = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    for (const s of slides) {
      s.left = s.el.offsetLeft;
      s.width = s.el.offsetWidth;
    }
    const last = slides[slides.length - 1];
    distance = Math.max(0, last.left + last.width + side - vw);
    section.style.height = `${window.innerHeight + distance}px`;
    lastY = NaN; // force a redraw
  };

  const frame = () => {
    raf = 0;
    if (!pinned || !inView) return;
    raf = requestAnimationFrame(frame);
    const top = section.getBoundingClientRect().top;
    if (top === lastY) return; // nothing moved
    lastY = top;

    const progress = distance > 0 ? clamp01(-top / distance) : 0;
    const tx = progress * distance;
    track.style.transform = `translate3d(${(-tx).toFixed(2)}px, 0, 0)`;
    fill.style.transform = `scaleX(${progress.toFixed(4)})`;

    const centre = vw / 2;
    let bestA = -1;
    let bestProject = 0;
    let bestProjectA = -1;
    // The first slide starts at the content edge and the end card stops at the right margin, so
    // neither ever reaches the centre. Ease them to fully "active" at the two ends of the scroll.
    const atStart = 1 - smoothstep(0, 0.12, progress);
    const atEnd = smoothstep(0.88, 1, progress);
    const last = slides.length - 1;
    slides.forEach((s, i) => {
      const c = s.left + s.width / 2 - tx;
      let a = clamp01(1 - Math.abs(c - centre) / (vw * 0.62));
      if (i === 0) a = Math.max(a, atStart);
      if (i === last) a = Math.max(a, atEnd);
      s.el.style.transform = `scale(${(0.9 + 0.1 * a).toFixed(4)})`;
      s.el.style.opacity = (0.45 + 0.55 * a).toFixed(3);
      if (s.color) s.color.style.opacity = Math.pow(a, 1.6).toFixed(3);
      if (s.copy) {
        s.copy.style.opacity = (a * a).toFixed(3);
        s.copy.style.transform = `translateY(${((1 - a) * 16).toFixed(2)}px)`;
      }
      if (a > bestA) {
        bestA = a;
        bestAll = i;
      }
      if (s.isProject && a > bestProjectA) {
        bestProjectA = a;
        bestProject = i;
      }
    });
    showIndex(bestProject);
    setActiveSlide(bestA > 0.5 ? bestAll : -1);
  };

  const start = () => {
    if (!raf && pinned && inView) raf = requestAnimationFrame(frame);
  };

  new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting;
    if (inView) start();
    else setActiveSlide(-1);
  }).observe(section);

  // Scroll the page so slide i sits in the middle (pinned mode).
  const scrollToSlide = (i: number) => {
    const s = slides[i];
    const p = distance > 0 ? clamp01((s.left + s.width / 2 - vw / 2) / distance) : 0;
    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: sectionTop + p * distance, behavior: 'smooth' });
  };

  // Left/right arrows move to the previous/next slide while the section is pinned on screen.
  window.addEventListener('keydown', (e) => {
    if (!pinned || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const r = section.getBoundingClientRect();
    if (r.top > 1 || r.bottom < window.innerHeight - 1) return;
    e.preventDefault();
    scrollToSlide(Math.min(slides.length - 1, Math.max(0, bestAll + (e.key === 'ArrowRight' ? 1 : -1))));
  });

  // Tabbing to a link on a slide: the browser reveals it by scrolling the clipped sticky wrapper
  // sideways, which fights the transform. Undo that and bring the slide to the middle instead.
  const sticky = section.querySelector<HTMLElement>('.work__sticky');
  track.addEventListener('focusin', (e) => {
    if (!pinned) return;
    if (sticky) sticky.scrollLeft = 0;
    track.scrollLeft = 0;
    const i = slides.findIndex((s) => s.el.contains(e.target as Node));
    if (i >= 0) scrollToSlide(i);
  });
  sticky?.addEventListener('scroll', () => {
    if (pinned && (sticky.scrollLeft || sticky.scrollTop)) sticky.scrollTo(0, 0);
  });

  const resetInline = () => {
    section.style.height = '';
    track.style.transform = '';
    fill.style.transform = '';
    for (const s of slides) {
      s.el.style.transform = '';
      s.el.style.opacity = '';
      if (s.color) s.color.style.opacity = '';
      if (s.copy) {
        s.copy.style.opacity = '';
        s.copy.style.transform = '';
      }
    }
  };

  // ── Swipe mode (phones): counter + progress follow the most visible slide ──
  let swipeObserver: IntersectionObserver | null = null;
  const startSwipe = () => {
    swipeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.6) continue;
          const i = slides.findIndex((s) => s.el === entry.target);
          if (i < 0) continue;
          showIndex(Math.min(i, projectCount - 1));
          fill.style.transform = `scaleX(${(slides.length > 1 ? i / (slides.length - 1) : 1).toFixed(4)})`;
          setActiveSlide(i);
        }
      },
      { root: track, threshold: [0.6] },
    );
    for (const s of slides) swipeObserver.observe(s.el);
  };

  const applyMode = () => {
    const shouldPin = wide.matches && !reduced;
    swipeObserver?.disconnect();
    swipeObserver = null;
    if (shouldPin) {
      pinned = true;
      section.classList.add('is-pinned');
      track.dataset.cursor = 'scroll';
      layout();
      start();
    } else {
      pinned = false;
      section.classList.remove('is-pinned');
      delete track.dataset.cursor;
      resetInline();
      if (!reduced) startSwipe();
    }
  };

  applyMode();
  wide.addEventListener('change', applyMode);

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layout();
      start();
    }, 120);
  });
  // Recompute once images and fonts have settled (sizes are fixed by CSS, but be safe).
  for (const img of track.querySelectorAll('img')) img.addEventListener('load', layout, { once: true });
  document.fonts?.ready.then(layout);
}
