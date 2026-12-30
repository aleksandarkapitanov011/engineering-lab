/** Colours that heat leaves on the nickel alloy of the exhaust, as multipliers of the metal's own colour (rgb 0…1). */
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const step = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Slow waves over the surface, −1…1: no pipe takes the heat evenly. */
const waves = ([x, y, z]) => (Math.sin(x * 0.043 + 1.3 * Math.sin(y * 0.031)) + Math.sin(y * 0.057 + z * 0.038 + 2) + Math.sin(z * 0.049 - x * 0.021 + 4)) / 3;

const PALE = [1, 0.93, 0.8];
const STRAW = [0.98, 0.85, 0.65];
const BRONZE = [0.78, 0.63, 0.5];
const VIOLET = [0.52, 0.42, 0.52];
const BLUE = [0.4, 0.5, 0.68];
const DULL = [0.6, 0.55, 0.51];

/** The colour of a place far from any weld (engine's frame, mm): darkest at the ports and before the turbine, golden between. */
export function heat(p) {
  const [x, , z] = p;
  const w = waves(p);
  // Out of the head: scale and violet, then bronze, then straw along the way to the turbine.
  const port = step(222, 196, Math.abs(z)) * step(-190, -110, x);
  const turbine = step(-300, -380, x) * step(-500, -440, x);
  const tail = step(-470, -590, x);
  let c = mix(STRAW, PALE, 0.35 + 0.35 * w);
  c = mix(c, BRONZE, Math.min(1, 0.35 + 0.35 * w + 0.4 * turbine));
  c = mix(c, DULL, 0.65 * port);
  c = mix(c, VIOLET, 0.35 * tail * (0.6 + 0.4 * w));
  return c;
}
/** Bands beside a weld, by the distance from its middle (mm). */
const BANDS = [[0, [1, 1, 1]], [2.2, [0.95, 0.95, 0.96]], [3.6, BLUE], [6.4, VIOLET], [10.5, BRONZE], [18, null]];
export const MARKS = BANDS.slice(1).flatMap(([d]) => [-d, d]);
/** `welds`: [place, direction, radius]. */
export const painted = (welds, base = heat) => (p) => {
  const own = base(p);
  let near = 1e9;
  for (const [at, dir, r] of welds) {
    const d = p.map((v, i) => v - at[i]);
    const l = Math.abs(d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]);
    if (l < near && Math.hypot(...d) < Math.hypot(l, r + 5)) near = l;
  }
  for (let i = 0; i + 1 < BANDS.length; i++) {
    const [[a, c], [b, e]] = [BANDS[i], BANDS[i + 1]];
    if (near >= a && near < b) return mix(c ?? own, e ?? own, (near - a) / (b - a));
  }
  return own;
};
/** Cast nickel alloy of the turbine: brown scale, darker down in the valleys between the scrolls (`deep` 0…1). */
export const scale = (p, deep = 0) => {
  const w = waves(p.map((v) => v * 1.7));
  return mix(mix([1, 0.92, 0.82], [0.62, 0.55, 0.54], 0.5 + 0.75 * w), [0.26, 0.24, 0.26], deep);
};
