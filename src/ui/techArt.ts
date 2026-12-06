/**
 * Background art for the menus: an exploded technical drawing in thin coloured lines (gears, shafts,
 * bearings, rings, springs and bolts strung along slanted axes, construction lines, small labels such as
 * "23T"), generated from a seed so every screen gets its own arrangement. One static SVG: no animation,
 * drawn once, so it costs nothing while scrolling. The page shows it faint, behind the content.
 */

/** Muted neon inks, like coloured pencil on black. */
const INKS = ['#59c9e0', '#8f86ff', '#d77ad3', '#f0b45c', '#ff8a66', '#7fd8a6', '#c9d2dc'];
const W = 1600;
const H = 1000;

/** Small deterministic random generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

/**
 * One part seen at an angle: its circular faces become ellipses squashed along the axis (local x).
 * `face` draws one face; the part is two faces `w` apart joined by its outline (top and bottom lines).
 */
function solid(face: string, r: number, w: number, ink: string, op: number): string {
  const k = 0.32; // how much the faces are turned towards the viewer
  return (
    `<g stroke="${ink}" stroke-opacity="${op}">` +
    `<g transform="scale(${k} 1)">${face}</g>` +
    `<g transform="translate(${f(w)} 0) scale(${k} 1)">${face}</g>` +
    `<path d="M0 ${f(-r)}H${f(w)}M0 ${f(r)}H${f(w)}"/>` +
    '</g>'
  );
}

const circle = (r: number): string => `<circle r="${f(r)}"/>`;

export function techArt(seed: number): string {
  const rand = rng(seed);
  const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
  const out: string[] = [];

  // Faint grid of construction lines.
  for (let x = 0; x <= W; x += 80) out.push(`<path d="M${x} 0V${H}" stroke="#c9d2dc" stroke-opacity="0.05"/>`);
  for (let y = 0; y <= H; y += 80) out.push(`<path d="M0 ${y}H${W}" stroke="#c9d2dc" stroke-opacity="0.05"/>`);

  const axes = 3;
  for (let ai = 0; ai < axes; ai++) {
    const angle = -14 - rand() * 14; // slanted, rising to the right
    const cy = 170 + ai * 300 + (rand() - 0.5) * 80;
    const axisInk = pick(INKS);
    const rad = (angle * Math.PI) / 180;
    // The axis: a long thin line across the sheet, a dash-dot centre line along it.
    out.push(`<g transform="translate(0 ${f(cy)}) rotate(${f(angle)})">`);
    out.push(`<path d="M-200 0H${W + 400}" stroke="${axisInk}" stroke-opacity="0.35"/>`);
    out.push(`<path d="M-200 0H${W + 400}" stroke="#c9d2dc" stroke-opacity="0.18" stroke-dasharray="26 6 3 6"/>`);
    let x = 40 + rand() * 120;
    while (x < W * 1.08) {
      const kind = rand();
      const ink = pick(INKS);
      const op = 0.55 + rand() * 0.35;
      out.push(`<g transform="translate(${f(x)} 0)">`);
      let r = 0;
      let w = 0;
      if (kind < 0.34) {
        // Gear with a bore and a few lightening holes.
        r = 34 + rand() * 46;
        const z = Math.round(r / 3.2);
        w = 10 + rand() * 18;
        const holes = r > 50 ? Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2;
          return `<circle cx="${f(Math.cos(a) * r * 0.55)}" cy="${f(Math.sin(a) * r * 0.55)}" r="${f(r * 0.1)}"/>`;
        }).join('') : '';
        out.push(solid(`<path d="${gearPath(r, z)}"/>${circle(r * 0.22)}${circle(r * 0.32)}${holes}`, r, w, ink, op));
        out.push(`<text x="${f(w / 2)}" y="${f(-r - 12)}" fill="${ink}" fill-opacity="0.8">${z}T</text>`);
      } else if (kind < 0.52) {
        // Bearing: rings and balls.
        r = 22 + rand() * 26;
        w = 8 + rand() * 8;
        const balls = Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2;
          return `<circle cx="${f(Math.cos(a) * r * 0.72)}" cy="${f(Math.sin(a) * r * 0.72)}" r="${f(r * 0.13)}"/>`;
        }).join('');
        out.push(solid(`${circle(r)}${circle(r * 0.86)}${circle(r * 0.58)}${circle(r * 0.45)}${balls}`, r, w, ink, op));
      } else if (kind < 0.68) {
        // Shaft section with a keyway line.
        r = 9 + rand() * 12;
        w = 60 + rand() * 90;
        out.push(solid(circle(r), r, w, ink, op));
        out.push(`<path d="M${f(w * 0.2)} ${f(-r * 0.45)}H${f(w * 0.7)}" stroke="${ink}" stroke-opacity="${op * 0.7}"/>`);
      } else if (kind < 0.8) {
        // Thin ring (circlip, seal).
        r = 18 + rand() * 30;
        w = 3;
        out.push(solid(`${circle(r)}${circle(r * 0.82)}`, r, w, ink, op));
      } else if (kind < 0.9) {
        // Spring.
        r = 12 + rand() * 10;
        w = 50 + rand() * 40;
        const turns = 9;
        let d = `M0 ${f(r)}`;
        for (let i = 1; i <= turns * 2; i++) d += `L${f((i / (turns * 2)) * w)} ${f(i % 2 ? -r : r)}`;
        out.push(`<path d="${d}" stroke="${ink}" stroke-opacity="${op}"/>`);
      } else {
        // Bolt standing off the axis on a leader.
        const y0 = (rand() < 0.5 ? -1 : 1) * (70 + rand() * 60);
        out.push(
          `<g stroke="${ink}" stroke-opacity="${op}"><path d="M0 0V${f(y0)}" stroke-dasharray="2 4"/>` +
            `<path d="M-4 ${f(y0)}h8v${f(-Math.sign(y0) * 26)}h-8z"/><path d="M-7 ${f(y0)}h14v${f(Math.sign(y0) * 6)}h-14z"/></g>`,
        );
        w = 8;
      }
      // Construction drop line and a part number on some parts.
      if (r > 0 && rand() < 0.45) {
        const len = 80 + rand() * 160;
        out.push(`<path d="M${f(w / 2)} ${f(r)}V${f(r + len)}" stroke="#c9d2dc" stroke-opacity="0.16"/>`);
        out.push(`<text x="${f(w / 2 + 4)}" y="${f(r + len)}" fill="#c9d2dc" fill-opacity="0.45">${ai + 1}.${Math.floor(rand() * 9) + 1}</text>`);
      }
      // A turning arrow now and then.
      if (r > 30 && rand() < 0.3) {
        out.push(`<path d="M${f(-r * 0.25)} ${f(-r - 22)}q${f(r * 0.4)} -16 ${f(r * 0.8)} 0" stroke="${ink}" stroke-opacity="0.6" marker-end="url(#ta-arrow)"/>`);
      }
      out.push('</g>');
      x += w + 40 + rand() * 90;
    }
    out.push('</g>');
    // Long rays crossing the axes, like the reference lines of a perspective drawing.
    const rx = rand() * W;
    out.push(`<path d="M${f(rx)} 0L${f(rx + Math.tan(rad + 1.2) * H)} ${H}" stroke="${pick(INKS)}" stroke-opacity="0.12"/>`);
  }

  return (
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" ` +
    'fill="none" stroke-width="1" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="11">' +
    '<defs><marker id="ta-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">' +
    '<path d="M0 0L8 4L0 8" fill="none" stroke="#c9d2dc"/></marker></defs>' +
    `<g vector-effect="non-scaling-stroke">${out.join('')}</g></svg>`
  );
}

const cache = new Map<string, string>();

/** The art for a screen, by name (the same screen always gets the same drawing). */
export function techArtFor(name: string): string {
  let s = cache.get(name);
  if (!s) {
    let seed = 7;
    for (const ch of name) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
    s = techArt(seed);
    cache.set(name, s);
  }
  return s;
}
