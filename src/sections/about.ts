// About: scroll-linked reading flow + voice intro button.
//
// Progress p (0..1) follows how far the reader has scrolled through the paragraphs:
//   p = clamp((vh * 0.78 - text.top) / (text.height + vh * 0.15), 0, 1)
// - words up to floor(p * wordCount * 1.02) are lit (scrolling back un-lights them)
// - the photo's colour layer develops bottom-up: q = clamp((p - 0.05) / 0.75), --m = q * 118 - 18 (%)
// - the caption line fills with q
// - the "after" block fades in once p > 0.97
// Plain scroll listener + requestAnimationFrame; scrolling itself is never touched.

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Splits each paragraph into word spans. The spans are aria-hidden and a visually hidden copy
 * of the paragraph carries the text for assistive tech, so each paragraph is read exactly once.
 */
function splitWords(paragraphs: HTMLElement[]): HTMLElement[] {
  const words: HTMLElement[] = [];
  for (const p of paragraphs) {
    const text = (p.textContent ?? '').replace(/\s+/g, ' ').trim();
    const sr = document.createElement('span');
    sr.className = 'visually-hidden';
    sr.textContent = text;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach((word, i) => {
      if (i) visual.append(' ');
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = word;
      visual.append(w);
      words.push(w);
    });
    p.replaceChildren(sr, visual);
  }
  return words;
}

function initScrollFlow(section: HTMLElement): void {
  const body = section.querySelector<HTMLElement>('.about__body');
  const photo = section.querySelector<HTMLElement>('.about__photo');
  const fill = section.querySelector<HTMLElement>('.about__line-fill');
  const after = section.querySelector<HTMLElement>('.about__after');
  if (!body || !photo || !fill || !after) return;

  const words = splitWords([...body.querySelectorAll<HTMLElement>('.about__p')]);
  section.classList.add('is-live');

  let lit = 0;
  let raf = 0;
  const update = () => {
    raf = 0;
    const vh = window.innerHeight;
    const r = body.getBoundingClientRect();
    const p = clamp01((vh * 0.78 - r.top) / (r.height + vh * 0.15));

    const target = Math.min(words.length, Math.floor(p * words.length * 1.02));
    if (target > lit) for (let i = lit; i < target; i++) words[i].classList.add('is-lit');
    else for (let i = target; i < lit; i++) words[i].classList.remove('is-lit');
    lit = target;

    const q = clamp01((p - 0.05) / 0.75);
    photo.style.setProperty('--m', `${(q * 118 - 18).toFixed(2)}%`);
    fill.style.transform = `scaleX(${q.toFixed(4)})`;
    after.classList.toggle('is-in', p > 0.97);
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  update();
}

function initVoice(section: HTMLElement): void {
  const btn = section.querySelector<HTMLButtonElement>('.voice__btn');
  const label = section.querySelector<HTMLElement>('.voice__label');
  if (!btn || !label) return;

  let audio: HTMLAudioElement | null = null;
  let unavailable = false;
  const setPlaying = (on: boolean) => btn.classList.toggle('is-playing', on);
  const giveUp = () => {
    unavailable = true;
    setPlaying(false);
    label.textContent = 'Voice intro coming soon';
  };

  btn.addEventListener('click', () => {
    if (unavailable) return;
    if (!audio) {
      // The button is only rendered when the file exists (see site.config.ts); its URL is here.
      audio = new Audio(btn.dataset.src ?? '');
      audio.addEventListener('error', giveUp);
      audio.addEventListener('ended', () => setPlaying(false));
      audio.addEventListener('pause', () => setPlaying(false));
      audio.addEventListener('play', () => setPlaying(true));
    }
    if (audio.paused) audio.play().catch(giveUp);
    else audio.pause();
  });
}

export function initAbout(reduced: boolean): void {
  const section = document.querySelector<HTMLElement>('.about');
  if (!section) return;
  // Reduced motion: leave the final state (all words lit, photo in colour, after block shown).
  if (!reduced) initScrollFlow(section);
  initVoice(section);
}
