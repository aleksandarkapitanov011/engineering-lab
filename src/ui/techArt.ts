/**
 * Background art for the menus: an exploded technical drawing in thin coloured lines (gears, shafts,
 * bearings, rings, springs and bolts, construction and dimension lines, small labels such as "23T"),
 * generated from a seed. Three layouts:
 * - `axes`: parts strung along a few slanted axes, like an exploded assembly drawing;
 * - `burst`: parts flying outwards from a hub along rays;
 * - `orbit`: parts on tilted construction rings around a centre, with dimension lines.
 * Each result is one static SVG (drawn once, no animation), so it costs nothing while scrolling.
 */

/** Muted neon inks, like coloured pencil on black. */
const INKS = ['#59c9e0', '#8f86ff', '#d77ad3', '#f0b45c', '#ff8a66', '#7fd8a6', '#c9d2dc'];
const GREY = '#c9d2dc';
const W = 1600;
const H = 1000;

export type ArtLayout = 'axes' | 'burst' | 'orbit';
export const ART_LAYOUTS: ArtLayout[] = ['axes', 'burst', 'orbit'];

/** Small deterministic random generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text: string): number {
  let seed = 7;
  for (const ch of text) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  return seed;
}

const f = (v: number): string => v.toFixed(1);

/** Gear outline (trapezoid teeth) in its own plane, centre 0,0. */
function gearPath(r: number, z: number): string {
  const tip = r;
  const root = r - Math.max(3, r * 0.13);
  const pts: string[] = [];
  for (let i = 0; i < z; i++) {
    const a0 = (i / z) * Math.PI * 2;
    const s = (Math.PI * 2) / z;
    const corners: [number, number][] = [
      [root, a0],
      [tip, a0 + s * 0.18],
      [tip, a0 + s * 0.45],
      [root, a0 + s * 0.63],
    ];
    for (const [rr, a] of corners) pts.push(`${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)}`);
  }
  return `M${pts.join('L')}Z`;
}

const circle = (r: number): string => `<circle r="${f(r)}"/>`;

/** Holes on a pitch circle (lightening holes, bolt circle, balls of a bearing). */
const holes = (n: number, pitch: number, r: number): string =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `<circle cx="${f(Math.cos(a) * pitch)}" cy="${f(Math.sin(a) * pitch)}" r="${f(r)}"/>`;
  }).join('');

/**
 * One part seen at an angle: its circular faces become ellipses squashed along the axis (local x).
 * `face` draws one face; the part is two faces `w` apart joined by its outline (top and bottom lines).
 */
function solid(face: string, r: number, w: number, ink: string, op: number): string {
  const k = 0.32; // how much the faces are turned towards the viewer
  return (
    `<g stroke="${ink}" stroke-opacity="${f(op)}">` +
    `<g transform="scale(${k} 1)">${face}</g>` +
    `<g transform="translate(${f(w)} 0) scale(${k} 1)">${face}</g>` +
    `<path d="M0 ${f(-r)}H${f(w)}M0 ${f(r)}H${f(w)}"/>` +
    '</g>'
  );
}

/** Text that stays upright even when its group is turned upside down (`flip`). */
const label = (x: number, y: number, text: string, fill: string, op: number, flip: boolean): string =>
  `<text x="${f(x)}" y="${f(y)}" fill="${fill}" fill-opacity="${f(op)}"${flip ? ` transform="rotate(180 ${f(x)} ${f(y)})" text-anchor="end"` : ''}>${text}</text>`;

/** A dimension line between two points: extension ticks, arrows at both ends and the value in the middle. */
function dimension(x1: number, y1: number, x2: number, y2: number, text: string): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    `<g stroke="${GREY}" stroke-opacity="0.35"><path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" marker-start="url(#ta-tick)" marker-end="url(#ta-tick)"/></g>` +
    `<text x="${f(mx + 6)}" y="${f(my - 6)}" fill="${GREY}" fill-opacity="0.55">${text}</text>`
  );
}

interface Part {
  svg: string;
  /** Length along the axis and radius across it. */
  w: number;
  r: number;
}

/** One random part at the origin, along the local x axis. */
function part(rand: () => number, ink: string, tag: string, flip: boolean): Part {
  const kind = rand();
  const op = 0.55 + rand() * 0.35;
  const out: string[] = [];
  let r = 0;
  let w = 0;
  if (kind < 0.34) {
    // Gear with a bore and lightening holes.
    r = 34 + rand() * 46;
    const z = Math.round(r / 3.2);
    w = 10 + rand() * 18;
    out.push(solid(`<path d="${gearPath(r, z)}"/>${circle(r * 0.22)}${circle(r * 0.32)}${r > 50 ? holes(5, r * 0.55, r * 0.1) : ''}`, r, w, ink, op));
    out.push(label(w / 2, -r - 12, `${z}T`, ink, 0.8, flip));
  } else if (kind < 0.52) {
    // Bearing: rings and balls.
    r = 22 + rand() * 26;
    w = 8 + rand() * 8;
    out.push(solid(`${circle(r)}${circle(r * 0.86)}${circle(r * 0.58)}${circle(r * 0.45)}${holes(9, r * 0.72, r * 0.13)}`, r, w, ink, op));
  } else if (kind < 0.68) {
    // Shaft section with a keyway line.
    r = 9 + rand() * 12;
    w = 60 + rand() * 90;
    out.push(solid(circle(r), r, w, ink, op));
    out.push(`<path d="M${f(w * 0.2)} ${f(-r * 0.45)}H${f(w * 0.7)}" stroke="${ink}" stroke-opacity="${f(op * 0.7)}"/>`);
  } else if (kind < 0.8) {
    // Thin ring (circlip, seal) or a flange with a bolt circle.
    r = 18 + rand() * 30;
    w = 3;
    out.push(solid(rand() < 0.5 ? `${circle(r)}${circle(r * 0.82)}` : `${circle(r)}${circle(r * 0.4)}${holes(6, r * 0.7, r * 0.08)}`, r, w, ink, op));
  } else if (kind < 0.9) {
    // Spring.
    r = 12 + rand() * 10;
    w = 50 + rand() * 40;
    const turns = 9;
    let d = `M0 ${f(r)}`;
    for (let i = 1; i <= turns * 2; i++) d += `L${f((i / (turns * 2)) * w)} ${f(i % 2 ? -r : r)}`;
    out.push(`<path d="${d}" stroke="${ink}" stroke-opacity="${f(op)}"/>`);
  } else {
    // Bolt standing off the axis on a dotted leader.
    const y0 = (rand() < 0.5 ? -1 : 1) * (70 + rand() * 60);
    out.push(
      `<g stroke="${ink}" stroke-opacity="${f(op)}"><path d="M0 0V${f(y0)}" stroke-dasharray="2 4"/>` +
        `<path d="M-4 ${f(y0)}h8v${f(-Math.sign(y0) * 26)}h-8z"/><path d="M-7 ${f(y0)}h14v${f(Math.sign(y0) * 6)}h-14z"/></g>`,
    );
    w = 8;
  }
  // Construction drop line and a part number on some parts.
  if (r > 0 && rand() < 0.45) {
    const len = 80 + rand() * 160;
    out.push(`<path d="M${f(w / 2)} ${f(r)}V${f(r + len)}" stroke="${GREY}" stroke-opacity="0.16"/>`);
    out.push(label(w / 2 + 4, r + len, `${tag}.${Math.floor(rand() * 9) + 1}`, GREY, 0.45, flip));
  }
  // A turning arrow now and then.
  if (r > 30 && rand() < 0.3) {
    out.push(`<path d="M${f(-r * 0.25)} ${f(-r - 22)}q${f(r * 0.4)} -16 ${f(r * 0.8)} 0" stroke="${ink}" stroke-opacity="0.6" marker-end="url(#ta-arrow)"/>`);
  }
  return { svg: out.join(''), w, r };
}

/** Parts strung along a few slanted axes across the sheet. */
function axesLayout(rand: () => number, pick: <T>(a: T[]) => T, out: string[]): void {
  for (let ai = 0; ai < 3; ai++) {
    const angle = -14 - rand() * 14; // slanted, rising to the right
    const cy = 170 + ai * 300 + (rand() - 0.5) * 80;
    const rad = (angle * Math.PI) / 180;
    out.push(`<g transform="translate(0 ${f(cy)}) rotate(${f(angle)})">`);
    out.push(`<path d="M-200 0H${W + 400}" stroke="${pick(INKS)}" stroke-opacity="0.35"/>`);
    out.push(`<path d="M-200 0H${W + 400}" stroke="${GREY}" stroke-opacity="0.18" stroke-dasharray="26 6 3 6"/>`);
    let x = 40 + rand() * 120;
    while (x < W * 1.08) {
      const p = part(rand, pick(INKS), String(ai + 1), false);
      out.push(`<g transform="translate(${f(x)} 0)">${p.svg}</g>`);
      x += p.w + 40 + rand() * 90;
    }
    out.push('</g>');
    // Long rays crossing the axes, like the reference lines of a perspective drawing.
    const rx = rand() * W;
    out.push(`<path d="M${f(rx)} 0L${f(rx + Math.tan(rad + 1.2) * H)} ${H}" stroke="${pick(INKS)}" stroke-opacity="0.12"/>`);
  }
}

/** A hub in the middle with parts flying outwards along rays (an exploded view around a centre). */
function burstLayout(rand: () => number, pick: <T>(a: T[]) => T, out: string[]): void {
  const cx = W * (0.5 + rand() * 0.25);
  const cy = H * (0.38 + rand() * 0.2);
  const hubInk = pick(INKS);
  const hr = 70 + rand() * 30;
  // The hub: a big gear face-on, with construction circles around it.
  out.push(
    `<g transform="translate(${f(cx)} ${f(cy)})" stroke="${hubInk}">` +
      `<path d="${gearPath(hr, Math.round(hr / 3))}" stroke-opacity="0.8"/>` +
      `<g stroke-opacity="0.6">${circle(hr * 0.3)}${circle(hr * 0.42)}${holes(6, hr * 0.64, hr * 0.09)}</g>` +
      `<g stroke="${GREY}" stroke-opacity="0.22" stroke-dasharray="4 6">${circle(hr * 1.9)}${circle(hr * 3.1)}${circle(hr * 4.6)}</g>` +
      `<path d="M${f(-hr * 1.3)} 0H${f(hr * 1.3)}M0 ${f(-hr * 1.3)}V${f(hr * 1.3)}" stroke="${GREY}" stroke-opacity="0.3" stroke-dasharray="26 6 3 6"/>` +
      '</g>',
  );
  out.push(label(cx + hr + 10, cy - hr - 6, `${Math.round(hr / 3)}T`, hubInk, 0.85, false));
  const rays = 9 + Math.floor(rand() * 4);
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * 360 + rand() * 14;
    const norm = ((angle % 360) + 360) % 360;
    const flip = norm > 90 && norm < 270;
    out.push(`<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(angle)})">`);
    out.push(`<path d="M${f(hr + 14)} 0H1500" stroke="${GREY}" stroke-opacity="0.16" stroke-dasharray="3 7"/>`);
    let x = hr * 1.6 + rand() * 70;
    const n = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < n && x < 1300; k++) {
      const p = part(rand, pick(INKS), String(i + 1), flip);
      out.push(`<g transform="translate(${f(x)} 0)">${p.svg}</g>`);
      x += p.w + 70 + rand() * 140;
    }
    out.push('</g>');
  }
}

/** Parts sitting on tilted construction rings around a centre, with dimension lines. */
function orbitLayout(rand: () => number, pick: <T>(a: T[]) => T, out: string[]): void {
  const cx = W * (0.45 + rand() * 0.3);
  const cy = H * (0.45 + rand() * 0.15);
  const tilt = -12 - rand() * 14;
  const rings = [260, 430, 620].map((r) => r * (0.9 + rand() * 0.2));
  out.push(`<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(tilt)})">`);
  for (const [i, rx] of rings.entries()) {
    const ry = rx * 0.36;
    out.push(`<ellipse rx="${f(rx)}" ry="${f(ry)}" stroke="${pick(INKS)}" stroke-opacity="${i === 0 ? 0.4 : 0.25}"/>`);
    out.push(`<ellipse rx="${f(rx)}" ry="${f(ry)}" stroke="${GREY}" stroke-opacity="0.14" stroke-dasharray="26 6 3 6" transform="scale(1.02)"/>`);
    const n = 3 + i * 2;
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2 + rand() * 0.5;
      const x = Math.cos(t) * rx;
      const y = Math.sin(t) * ry;
      // Each part along the tangent of its ring, the way it would roll on it.
      const tangent = (Math.atan2(Math.cos(t) * ry, -Math.sin(t) * rx) * 180) / Math.PI;
      const norm = ((tangent + tilt) % 360 + 360) % 360;
      const p = part(rand, pick(INKS), `${i + 1}${k + 1}`, norm > 90 && norm < 270);
      out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(tangent)}) translate(${f(-p.w / 2)} 0)">${p.svg}</g>`);
    }
  }
  // The shaft through the centre and the central part.
  out.push(`<path d="M0 -560V560" stroke="${GREY}" stroke-opacity="0.3" stroke-dasharray="26 6 3 6"/>`);
  out.push('</g>');
  const ink = pick(INKS);
  const r0 = 60 + rand() * 30;
  out.push(`<g transform="translate(${f(cx)} ${f(cy)}) rotate(-90)">${solid(`<path d="${gearPath(r0, Math.round(r0 / 3))}"/>${circle(r0 * 0.3)}${holes(5, r0 * 0.6, r0 * 0.1)}`, r0, 30, ink, 0.85)}</g>`);
  // Dimension lines: the ring diameters, measured across.
  const rad = (tilt * Math.PI) / 180;
  for (const [i, rx] of rings.slice(0, 2).entries()) {
    const off = 60 + i * 40;
    const dx = Math.cos(rad) * rx;
    const dy = Math.sin(rad) * rx;
    out.push(dimension(cx - dx, cy - dy - rx * 0.36 - off, cx + dx, cy + dy - rx * 0.36 - off, `Ø${Math.round(rx * 2)}`));
  }
}

export function techArt(seed: number, layout: ArtLayout = 'axes'): string {
  const rand = rng(seed);
  const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
  const out: string[] = [];

  // Faint grid of construction lines.
  for (let x = 0; x <= W; x += 80) out.push(`<path d="M${x} 0V${H}" stroke="${GREY}" stroke-opacity="0.05"/>`);
  for (let y = 0; y <= H; y += 80) out.push(`<path d="M0 ${y}H${W}" stroke="${GREY}" stroke-opacity="0.05"/>`);

  if (layout === 'burst') burstLayout(rand, pick, out);
  else if (layout === 'orbit') orbitLayout(rand, pick, out);
  else axesLayout(rand, pick, out);

  return (
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" ` +
    'fill="none" stroke-width="1" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="11">' +
    '<defs><marker id="ta-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">' +
    `<path d="M0 0L8 4L0 8" fill="none" stroke="${GREY}"/></marker>` +
    '<marker id="ta-tick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto">' +
    `<path d="M5 0V10M2 8L8 2" fill="none" stroke="${GREY}"/></marker></defs>` +
    `<g>${out.join('')}</g></svg>`
  );
}

const cache = new Map<string, string>();

/** The art for a screen and a variation number (the same pair always gives the same drawing). */
export function techArtFor(name: string, variation = 0): string {
  const key = `${name}#${variation}`;
  let s = cache.get(key);
  if (!s) {
    const seed = hashSeed(key);
    s = techArt(seed, ART_LAYOUTS[(hashSeed(name) + variation) % ART_LAYOUTS.length]);
    if (cache.size > 24) cache.clear();
    cache.set(key, s);
  }
  return s;
}
