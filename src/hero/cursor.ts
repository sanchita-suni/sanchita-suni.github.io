// Custom cursor for (hover: hover) and (pointer: fine) devices.
//  default → 12px rose-gold dot (eased)
//  link    → 36px translucent rose fill
//  label   → any element with data-cursor="...": 70px rose ring with that text inside

import { CURSOR } from '../config';
import { damp, type Ticker } from './ticker';

type State = 'default' | 'link' | 'label';

const INTERACTIVE = 'a, button, [role="button"], input, select, textarea, label, summary';

export class Cursor {
  private x = -100;
  private y = -100;
  private tx = -100;
  private ty = -100;
  private visible = false;
  private state: State = 'default';
  private labelEl: HTMLElement | null;
  /** Raw pointer in client coords, null when outside the window. */
  pointer: { x: number; y: number } | null = null;

  constructor(
    private el: HTMLElement,
    private ticker: Ticker,
    private reduced: boolean,
  ) {
    document.documentElement.classList.add('has-cursor');
    this.labelEl = el.querySelector('.cursor__label');

    window.addEventListener('pointermove', this.onMove, { passive: true });
    window.addEventListener('pointerdown', this.onMove, { passive: true });
    document.addEventListener('pointerleave', this.onLeave);
    document.documentElement.addEventListener('mouseleave', this.onLeave);
    window.addEventListener('blur', this.onLeave);
    window.addEventListener('scroll', this.onScroll, { passive: true });
    ticker.add(this.tick);
  }

  /** Pointer position relative to the hero (for the dot ripple). */
  heroPointer(rect: DOMRect): { x: number; y: number } | null {
    if (!this.pointer) return null;
    return { x: this.pointer.x - rect.left, y: this.pointer.y - rect.top };
  }

  private onMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    this.tx = e.clientX;
    this.ty = e.clientY;
    this.pointer = { x: e.clientX, y: e.clientY };
    if (!this.visible) {
      this.visible = true;
      this.x = this.tx;
      this.y = this.ty;
      this.el.classList.add('is-visible');
    }
    this.refresh(e.target as Element | null);
    this.ticker.wake();
  };

  private onLeave = (): void => {
    this.visible = false;
    this.pointer = null;
    this.el.classList.remove('is-visible');
    this.ticker.wake();
  };

  private onScroll = (): void => {
    if (!this.visible) return;
    this.refresh(document.elementFromPoint(this.tx, this.ty));
    this.ticker.wake();
  };

  private refresh(target: Element | null): void {
    const labelled = target?.closest<HTMLElement>('[data-cursor]:not(a:not([href]))'); // skip links with no URL yet
    const state: State = labelled ? 'label' : target?.closest(INTERACTIVE) ? 'link' : 'default';
    if (labelled && this.labelEl) this.labelEl.textContent = labelled.dataset.cursor ?? '';
    if (state !== this.state) {
      this.state = state;
      this.el.dataset.state = state;
    }
  }

  private tick = (dt: number): boolean => {
    const k = this.reduced ? 1 : damp(CURSOR.ease, dt);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0)`;
    return Math.abs(this.tx - this.x) > 0.1 || Math.abs(this.ty - this.y) > 0.1;
  };
}
