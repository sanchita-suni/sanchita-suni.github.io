// Site header: a backdrop once the page is scrolled, out of the way while scrolling down, back on
// scrolling up, and the current section marked in the nav. Shared by every page.
// Nothing here reads layout: scroll position comes from scrollY, and the current section from an
// IntersectionObserver watching a line 35% of the way down the screen.

export function initHeader(): void {
  const header = document.querySelector<HTMLElement>('.site-header');
  if (!header) return;

  // Read the scroll position for the first time in the next frame, not while the page is still
  // loading: reading it forces a layout of the whole page.
  let lastY = 0;
  let raf = 0;
  const update = () => {
    raf = 0;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 24);
    // Hide while scrolling down past the top of the page; show on any scroll up.
    if (y > lastY + 4 && y > 320 && !header.contains(document.activeElement)) header.classList.add('is-hidden');
    else if (y < lastY - 4 || y <= 320) header.classList.remove('is-hidden');
    lastY = y;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!raf) raf = requestAnimationFrame(update);
    },
    { passive: true },
  );
  // Tabbing into the nav always brings it back.
  header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
  raf = requestAnimationFrame(update);

  initSearchButton(header);

  // The name on the left goes home; on the home page itself, glide back to the top instead.
  header.querySelector<HTMLAnchorElement>('.site-home')?.addEventListener('click', (e) => {
    if (e.currentTarget instanceof HTMLAnchorElement && e.currentTarget.pathname === location.pathname) {
      e.preventDefault();
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
      history.replaceState(null, '', location.pathname);
    }
  });

  // The section crossing the 35% line is the current one.
  const links = new Map<Element, HTMLAnchorElement>();
  for (const a of header.querySelectorAll<HTMLAnchorElement>('a[data-section]')) {
    const el = document.getElementById(a.dataset.section ?? '');
    if (el) links.set(el, a);
  }
  if (!links.size) return;
  const crossing = new Set<Element>();
  let current: HTMLAnchorElement | null = null;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) crossing.add(e.target);
        else crossing.delete(e.target);
      }
      // If two sections touch the line at once, the later one in the page wins.
      let next: HTMLAnchorElement | null = null;
      for (const [el, a] of links) if (crossing.has(el)) next = a;
      if (next === current) return;
      current?.removeAttribute('aria-current');
      next?.setAttribute('aria-current', 'true');
      current = next;
    },
    { rootMargin: '-35% 0px -65% 0px' },
  );
  for (const el of links.keys()) io.observe(el);
}

/**
 * The Search button (hidden without JavaScript, since it needs it), plus / and Ctrl/Cmd+K from
 * anywhere. The search itself (src/sections/search.ts) is loaded on first use.
 */
function initSearchButton(header: HTMLElement): void {
  const button = header.querySelector<HTMLButtonElement>('.site-search');
  if (!button) return;
  button.hidden = false;
  const open = () => void import('./search').then((m) => m.openSearch(button));
  button.addEventListener('click', open);
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const slash = e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
    const cmdK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
    if (!slash && !cmdK) return;
    if (document.querySelector('dialog.search[open]')) return;
    e.preventDefault();
    open();
  });
}
