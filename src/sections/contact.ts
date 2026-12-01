// Contact: click-to-copy email (fine pointers) with a toast, and links that aren't filled in yet.

import { EMAIL } from '../site.config';

let toastEl: HTMLElement | null = null;
let toastTimer = 0;

function toast(message: string): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    document.body.append(toastEl);
  }
  toastEl.textContent = message;
  // Next frame, so the entry transition runs even on the first show.
  requestAnimationFrame(() => toastEl?.classList.add('is-on'));
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl?.classList.remove('is-on'), 1600);
}

export function initContact(finePointer: boolean): void {
  const email = document.querySelector<HTMLAnchorElement>('.contact__email');
  // Touch devices: the mailto link just opens the mail app.
  if (email && finePointer) {
    email.addEventListener('click', (e) => {
      if (!navigator.clipboard?.writeText) return; // no clipboard: let mailto open
      e.preventDefault();
      navigator.clipboard.writeText(EMAIL).then(
        () => toast('Email copied'),
        () => {
          window.location.href = `mailto:${EMAIL}`;
        },
      );
    });
  }
}
