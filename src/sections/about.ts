// About: the photo develops from duotone into colour once, when it scrolls into view, and the
// voice intro button (shown only when public/intro.mp3 exists).

/** Adds .is-live straight away (photo in duotone), then .is-developed once the photo is in view. */
function initDevelop(section: HTMLElement): void {
  const photo = section.querySelector<HTMLElement>('.about__photo');
  if (!photo) return;
  section.classList.add('is-live');
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        section.classList.add('is-developed');
        io.disconnect();
      }
    },
    { threshold: 0.45 },
  );
  io.observe(photo);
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
  // Reduced motion: the photo is in colour from the start.
  if (!reduced) initDevelop(section);
  initVoice(section);
}
