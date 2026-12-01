// Visual-only typing for the tagline's quoted phrase. The element is aria-hidden; screen
// readers get the complete phrase from a visually hidden sibling straight away.
// Every character is in the DOM from the start (hidden with `visibility`), so the
// line never reflows while typing.

import { TYPING } from '../config';

export class Typing {
  private chars: HTMLElement[] = [];
  private caret: HTMLElement;
  private shown = 0;
  private done = false;

  constructor(private el: HTMLElement) {
    const text = el.textContent ?? '';
    const frag = document.createDocumentFragment();
    for (const ch of Array.from(text)) {
      const span = document.createElement('span');
      span.className = 'ch';
      span.textContent = ch;
      this.chars.push(span);
      frag.appendChild(span);
    }
    this.caret = document.createElement('span');
    this.caret.className = 'idea__caret';
    this.caret.hidden = true;
    el.replaceChildren(frag);
  }

  /** `ms` = time since typing started (negative = not yet). Returns false once fully finished. */
  update(ms: number): boolean {
    if (this.done) return false;
    if (ms < 0) return true;
    if (this.caret.hidden) {
      this.caret.hidden = false;
      this.el.prepend(this.caret);
    }
    const target = Math.min(this.chars.length, Math.floor(ms / TYPING.msPerChar) + 1);
    if (target !== this.shown) {
      for (let i = this.shown; i < target; i++) this.chars[i].classList.add('is-on');
      this.shown = target;
      this.chars[target - 1].after(this.caret);
    }
    const endMs = this.chars.length * TYPING.msPerChar;
    if (ms >= endMs + TYPING.caretHoldMs) {
      this.caret.classList.add('is-done');
      this.done = true;
    }
    return !this.done;
  }

  /** Show everything immediately (used when the intro is skipped or cut short). */
  finish(): void {
    for (const c of this.chars) c.classList.add('is-on');
    this.caret.remove();
    this.done = true;
  }

  /** Remove the caret once its fade-out has finished. */
  cleanup(): void {
    this.caret.remove();
  }
}
