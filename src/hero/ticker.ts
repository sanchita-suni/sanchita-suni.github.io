// One shared requestAnimationFrame loop. Each subscriber returns true while it still needs
// frames; when nobody does, the loop stops until something calls wake().

export type TickFn = (dt: number, now: number) => boolean;

export class Ticker {
  private subs = new Set<TickFn>();
  private raf = 0;
  private last = 0;

  add(fn: TickFn): () => void {
    this.subs.add(fn);
    this.wake();
    return () => this.subs.delete(fn);
  }

  wake(): void {
    if (this.raf) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.raf = 0;
    // Clamp dt so a resumed tab or a long frame doesn't make the physics jump.
    const dt = this.last ? Math.min((now - this.last) / 1000, 1 / 20) : 1 / 60;
    this.last = now;
    let more = false;
    for (const fn of this.subs) {
      if (fn(dt, now)) more = true;
    }
    if (more) this.raf = requestAnimationFrame(this.frame);
  };
}

/** Frame-rate independent version of `a += (b - a) * ease` (ease is tuned for 60 fps). */
export function damp(ease: number, dt: number): number {
  if (ease >= 1) return 1;
  return 1 - Math.pow(1 - ease, dt * 60);
}
