// Shared duotone maths for the image scripts (hero and about).

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// sRGB <-> linear, so blends between stops don't go muddy.
const toLin = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (c) => {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
};

/** Gradient map lookup table: [[t (0..1), '#rrggbb'], ...] -> 256 RGB entries. */
export function buildLut(stopsHex) {
  const stops = stopsHex.map(([t, c]) => [t, hex(c).map(toLin)]);
  const lut = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k];
    const [t1, c1] = stops[k + 1];
    let f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    f = f * f * (3 - 2 * f); // smoothstep between stops
    for (let ch = 0; ch < 3; ch++) lut[i * 3 + ch] = toSrgb(c0[ch] + (c1[ch] - c0[ch]) * f);
  }
  return lut;
}

// Percentile stretch + gentle S-curve so the duotone uses the full tonal range.
export function toneCurve(gray) {
  const hist = new Uint32Array(256);
  for (const v of gray) hist[v]++;
  const pct = (p) => {
    const target = gray.length * p;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= target) return i;
    }
    return 255;
  };
  const lo = pct(0.01);
  const hi = Math.max(lo + 1, pct(0.995));
  const curve = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let t = Math.min(1, Math.max(0, (i - lo) / (hi - lo)));
    t = t + 0.25 * (t * t * (3 - 2 * t) - t); // mild contrast
    curve[i] = Math.round(t * 255);
  }
  return curve;
}

/** Rec. 709 luminance of packed RGB, with the tone curve applied. */
export function toneMappedGray(rgb, pixels) {
  const gray = new Uint8Array(pixels);
  for (let i = 0, p = 0; i < pixels; i++, p += 3) {
    gray[i] = Math.round(0.2126 * rgb[p] + 0.7152 * rgb[p + 1] + 0.0722 * rgb[p + 2]);
  }
  const curve = toneCurve(gray);
  for (let i = 0; i < pixels; i++) gray[i] = curve[gray[i]];
  return gray;
}

/** Map tone-mapped gray through a LUT into packed RGB. */
export function applyLut(gray, lut) {
  const out = Buffer.alloc(gray.length * 3);
  for (let i = 0, p = 0; i < gray.length; i++, p += 3) {
    const o = gray[i] * 3;
    out[p] = lut[o];
    out[p + 1] = lut[o + 1];
    out[p + 2] = lut[o + 2];
  }
  return out;
}
