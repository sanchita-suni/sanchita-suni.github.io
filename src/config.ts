// Tweakable constants for the hero.
// Photo framing (object-position) lives in CSS, at the top of src/styles/hero.css,
// because it must also work without JS. The dot sampler reads it back from CSS.

export const DOTS = {
  /** Grid step in CSS px between sampled dots. */
  stepDesktop: 5,
  stepMobile: 6,
  /** Hard caps. If the grid would produce more dots, the step grows until it fits. */
  maxDesktop: 14000,
  maxMobile: 8000,
  /** Viewports narrower than this, or touch devices, use the mobile step and cap. */
  mobileBreakpoint: 768,
  /** Dot radius range in CSS px (darkest kept pixel → brightest pixel). */
  radiusMin: 0.6,
  radiusMax: 2.4,
  /** Opacity range for the same brightness range. */
  alphaMin: 0.35,
  alphaMax: 1,
  /** Pixels darker than this (0..1 luminance) get no dot. */
  threshold: 0.16,
  /** Share of dots drawn in --rose-hi instead of --gold-flat. */
  roseShare: 0.1,
  /** Spring: natural frequency range (rad/s) and damping ratio (<1 overshoots a little). */
  springOmega: [6.5, 9.5] as [number, number],
  springDamping: 0.62,
  /** Random release delay per dot during the gather, in seconds. */
  releaseJitter: 0.35,
  /** Ripple: cursor push radius (CSS px) and strength. */
  rippleRadius: 90,
  rippleStrength: 2600,
  /**
   * Renderer. 'auto' = WebGL for the desktop dot count (Canvas 2D can't hold 60 fps with ~14k dots
   * at 2x pixel density) and Canvas 2D for the smaller mobile count (cheaper to start up on phones).
   */
  renderer: 'auto' as 'auto' | 'webgl' | '2d',
};

/** Intro timeline in seconds from the start of the gather. */
export const TIMELINE = {
  gatherEnd: 1.6,
  aliveEnd: 2.4,
  /** Ripple stops at aliveEnd; at restEnd the dots snap into place and the portrait stays. */
  restEnd: 3.0,
  typingStart: 1.2,
};

export const TYPING = {
  msPerChar: 55,
  /** How long the caret stays after the last character before it fades. */
  caretHoldMs: 700,
};

export const CURSOR = {
  /** Easing of the small cursor dot per frame. */
  ease: 0.32,
};

export const IMAGES = {
  sample: 'hero/me-sample.webp',
};
