// Shared cover/crop maths. The dot canvas and the <img> must cover exactly the same box,
// so this reads the photo's *computed* object-position from CSS rather than duplicating it.

export interface Box {
  /** Image box in CSS px, relative to the hero's top-left corner. */
  x: number;
  y: number;
  w: number;
  h: number;
}

function parsePos(token: string, free: number, keywords: Record<string, number>): number {
  if (token in keywords) return free * keywords[token];
  if (token.endsWith('%')) return (free * parseFloat(token)) / 100;
  if (token.endsWith('px')) return parseFloat(token);
  // calc() or anything unexpected: centre
  return free * 0.5;
}

/** Same algorithm as `object-fit: cover` + `object-position`. */
export function coverBox(img: HTMLImageElement, viewW: number, viewH: number, natW: number, natH: number): Box {
  const scale = Math.max(viewW / natW, viewH / natH);
  const w = natW * scale;
  const h = natH * scale;
  const pos = getComputedStyle(img).objectPosition.trim().split(/\s+/);
  const px = pos[0] ?? '50%';
  const py = pos[1] ?? '50%';
  const x = parsePos(px, viewW - w, { left: 0, center: 0.5, right: 1 });
  const y = parsePos(py, viewH - h, { top: 0, center: 0.5, bottom: 1 });
  return { x, y, w, h };
}

