/**
 * Background art for the menus: an engineering drawing sheet in one ink, generated from a seed.
 * A sheet has its border with zone marks, a title block, general notes and two orthographic views of one part
 * (first-angle projection): a stepped shaft with its keyway section, a spur gear with its half section and
 * gear data, or a flange with its bolt circle. The views carry what a real drawing has – outlines, thin lines,
 * dash-dot centre lines, dashed hidden lines, hatched sections, dimension lines with arrows, diameters,
 * tolerances and surface marks.
 * Everything is drawn in `currentColor`, so the stylesheet picks the ink for the theme. One static SVG per
 * sheet, sized to the screen's proportions.
 */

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

const f = (v: number): string => (Math.round(v * 10) / 10).toString();

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The lines of a sheet, by kind (each kind is drawn as one group with its own pen). */
class Pen {
  outline: string[] = [];
  thin: string[] = [];
  centre: string[] = [];
  hidden: string[] = [];
  hatch: string[] = [];
  text: string[] = [];
  fills: string[] = [];

  line(kind: 'outline' | 'thin' | 'centre' | 'hidden', x1: number, y1: number, x2: number, y2: number): void {
    this[kind].push(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`);
  }
  path(kind: 'outline' | 'thin' | 'centre' | 'hidden', d: string): void {
    this[kind].push(d);
  }
  circle(kind: 'outline' | 'thin' | 'centre' | 'hidden', cx: number, cy: number, r: number): void {
    this[kind].push(`M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`);
  }
  /** A centre cross for a hole or a circle. */
  cross(cx: number, cy: number, r: number): void {
    this.line('centre', cx - r, cy, cx + r, cy);
    this.line('centre', cx, cy - r, cx, cy + r);
  }
  label(x: number, y: number, s: string, size = 13, anchor = 'middle', rotate = 0): void {
    const tr = rotate ? ` transform="rotate(${rotate} ${f(x)} ${f(y)})"` : '';
    this.text.push(`<text x="${f(x)}" y="${f(y)}" font-size="${size}" text-anchor="${anchor}"${tr}>${s}</text>`);
  }
  arrow(x: number, y: number, dx: number, dy: number): void {
    const n = Math.hypot(dx, dy) || 1;
    const ux = dx / n;
    const uy = dy / n;
    const L = 10;
    const W = 2.4;
    this.fills.push(
      `M${f(x)} ${f(y)}L${f(x - ux * L - uy * W)} ${f(y - uy * L + ux * W)}L${f(x - ux * L + uy * W)} ${f(y - uy * L - ux * W)}Z`,
    );
  }
  /** Horizontal dimension at height y between x1 and x2; extension lines come from y1/y2. */
  dimH(x1: number, x2: number, y: number, y1: number, y2: number, s: string): void {
    const ext = (x: number, from: number): void => {
      if (Math.abs(from - y) < 1) return;
      const dir = Math.sign(y - from);
      this.line('thin', x, from + dir * 3, x, y + dir * 4);
    };
    ext(x1, y1);
    ext(x2, y2);
    this.line('thin', x1, y, x2, y);
    this.arrow(x1, y, -1, 0);
    this.arrow(x2, y, 1, 0);
    this.label((x1 + x2) / 2, y - 5, s);
  }
  /** Vertical dimension at x between y1 and y2; extension lines come from x1/x2. */
  dimV(y1: number, y2: number, x: number, x1: number, x2: number, s: string): void {
    const ext = (yy: number, from: number): void => {
      if (Math.abs(from - x) < 1) return;
      const dir = Math.sign(x - from);
      this.line('thin', from + dir * 3, yy, x + dir * 4, yy);
    };
    ext(y1, x1);
    ext(y2, x2);
    this.line('thin', x, y1, x, y2);
    this.arrow(x, y1, 0, -1);
    this.arrow(x, y2, 0, 1);
    this.label(x - 5, (y1 + y2) / 2, s, 13, 'middle', -90);
  }
  /** A hatched (sectioned) area. */
  section(d: string): void {
    this.hatch.push(d);
    this.outline.push(d);
  }
  /** Surface roughness mark standing on a surface at (x, y), opening upwards. */
  roughness(x: number, y: number, ra: string): void {
    this.thin.push(`M${f(x - 7)} ${f(y - 8)}L${f(x)} ${f(y)}L${f(x + 14)} ${f(y - 22)}H${f(x + 40)}`);
    this.label(x + 27, y - 25, ra, 11);
  }
  svg(w: number, h: number): string {
    const g = (attrs: string, parts: string[]): string => (parts.length ? `<path ${attrs} d="${parts.join('')}"/>` : '');
    return (
      `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" fill="none" ` +
      'stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" ' +
      'font-family="ui-monospace, Menlo, Consolas, monospace" letter-spacing="0.06em">' +
      '<defs><pattern id="bp-hatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">' +
      '<path d="M0 0V7" stroke="currentColor" stroke-width="0.6" stroke-opacity="0.55"/></pattern></defs>' +
      (this.hatch.length ? `<path fill="url(#bp-hatch)" stroke="none" d="${this.hatch.join('')}"/>` : '') +
      g('stroke-width="1.5" stroke-opacity="0.9"', this.outline) +
      g('stroke-width="0.7" stroke-opacity="0.6"', this.thin) +
      g('stroke-width="0.7" stroke-opacity="0.6" stroke-dasharray="22 4 3 4"', this.centre) +
      g('stroke-width="0.9" stroke-opacity="0.7" stroke-dasharray="7 4"', this.hidden) +
      (this.fills.length ? `<path fill="currentColor" fill-opacity="0.75" stroke="none" d="${this.fills.join('')}"/>` : '') +
      `<g fill="currentColor" fill-opacity="0.8" stroke="none">${this.text.join('')}</g>` +
      '</svg>'
    );
  }
}

type Rand = () => number;
const between = (rand: Rand, a: number, b: number, step = 1): number => a + Math.floor(rand() * ((b - a) / step + 1)) * step;

/** What a part generator gives back: its name, material, notes and a way to draw it at a scale. */
interface Part {
  title: string;
  material: string;
  notes: string[];
  /** Sizes of the two views in mm (front, side) with room for their dimensions in px. */
  front: [number, number];
  side: [number, number];
  draw(pen: Pen, s: number, front: { x: number; y: number }, side: { x: number; y: number }): void;
  /** Optional data table (gear data). */
  table?: [string, string][];
}

/** Stepped shaft with a keyway, centre holes and the keyway section A–A. */
function shaft(rand: Rand): Part {
  const n = between(rand, 5, 6);
  const peak = between(rand, 2, n - 3);
  const d: number[] = [];
  const len: number[] = [];
  let dd = between(rand, 20, 30, 5);
  for (let i = 0; i < n; i++) {
    d.push(dd);
    len.push(i === peak ? between(rand, 8, 14, 2) : between(rand, 25, 65, 5));
    if (i < peak - 1) dd += 5;
    else if (i === peak - 1) dd += between(rand, 10, 15, 5);
    else if (i === peak) dd -= between(rand, 10, 15, 5);
    else dd = Math.max(15, dd - 5);
  }
  const L = len.reduce((a, b) => a + b, 0);
  const D = Math.max(...d);
  // Keyway on the longest step after the collar.
  let key = peak + 1;
  for (let i = peak + 1; i < n; i++) if (len[i] > len[key]) key = i;
  const b = Math.max(5, Math.round(d[key] / 4));
  const t1 = Math.round(b * 0.6 * 2) / 2;
  return {
    title: 'STEPPED SHAFT',
    material: rand() < 0.5 ? 'C45E' : '42CrMo4',
    notes: ['UNTOLERANCED DIMENSIONS ISO 2768-mK', 'BREAK SHARP EDGES 0.5×45°', 'CENTRE HOLES ISO 6411-A2.5/5.3'],
    front: [L + 30, D + 30],
    side: [d[key] * 1.6 + 20, d[key] * 1.6 + 20],
    draw(pen, s, fr, sd) {
      const x0 = fr.x - (L * s) / 2;
      const cy = fr.y;
      const xs = [x0];
      for (const l of len) xs.push(xs[xs.length - 1] + l * s);
      const c = 1.5 * s;
      const r = d.map((v) => (v / 2) * s);
      // Outline: top edge with the steps, then the bottom back.
      const top: [number, number][] = [
        [x0, -r[0] + c],
        [x0 + c, -r[0]],
      ];
      for (let i = 0; i < n; i++) {
        top.push([xs[i + 1] - (i === n - 1 ? c : 0), -r[i]]);
        if (i < n - 1) top.push([xs[i + 1], -r[i + 1]]);
      }
      top.push([xs[n], -r[n - 1] + c]);
      const pts = [...top, ...top.slice().reverse().map(([x, y]) => [x, -y] as [number, number])];
      pen.path('outline', 'M' + pts.map(([x, y]) => `${f(x)} ${f(cy + y)}`).join('L') + 'Z');
      // Edges of the shoulders and chamfers.
      for (let i = 0; i < n - 1; i++) {
        const rm = Math.min(r[i], r[i + 1]);
        pen.line('outline', xs[i + 1], cy - rm, xs[i + 1], cy + rm);
      }
      pen.line('outline', x0 + c, cy - r[0], x0 + c, cy + r[0]);
      pen.line('outline', xs[n] - c, cy - r[n - 1], xs[n] - c, cy + r[n - 1]);
      pen.line('centre', x0 - 16, cy, xs[n] + 16, cy);
      // Centre holes, hidden.
      for (const [xe, dir] of [
        [x0, 1],
        [xs[n], -1],
      ]) {
        pen.path('hidden', `M${f(xe)} ${f(cy - 2.6 * s)}L${f(xe + dir * 2.2 * s)} ${f(cy - 1.2 * s)}H${f(xe + dir * 7 * s)}`);
        pen.path('hidden', `M${f(xe)} ${f(cy + 2.6 * s)}L${f(xe + dir * 2.2 * s)} ${f(cy + 1.2 * s)}H${f(xe + dir * 7 * s)}`);
      }
      // Keyway seat, seen from the front.
      const kl = Math.round(len[key] * 0.7);
      const kx = (xs[key] + xs[key + 1]) / 2;
      const hw = (b / 2) * s;
      pen.path(
        'outline',
        `M${f(kx - (kl * s) / 2 + hw)} ${f(cy - hw)}H${f(kx + (kl * s) / 2 - hw)}a${f(hw)} ${f(hw)} 0 0 1 0 ${f(2 * hw)}` +
          `H${f(kx - (kl * s) / 2 + hw)}a${f(hw)} ${f(hw)} 0 0 1 0 ${f(-2 * hw)}Z`,
      );
      pen.dimH(kx - (kl * s) / 2, kx + (kl * s) / 2, cy - r[key] - 50, cy - hw, cy - hw, String(kl));
      // Cutting plane A–A through the keyway.
      const ay = r[key] + 18;
      pen.line('centre', kx, cy - ay, kx, cy + ay);
      for (const sy of [-1, 1]) {
        pen.line('outline', kx, cy + sy * ay, kx, cy + sy * (ay + 12));
        pen.line('thin', kx, cy + sy * (ay + 6), kx + 22, cy + sy * (ay + 6));
        pen.arrow(kx + 22, cy + sy * (ay + 6), 1, 0);
        pen.label(kx + 30, cy + sy * (ay + 6) + (sy > 0 ? 16 : -6), 'A', 15);
      }
      // Lengths: chained below, overall under them.
      const yb = cy + (D / 2) * s + 30;
      for (let i = 0; i < n; i++) pen.dimH(xs[i], xs[i + 1], yb, cy + r[i], cy + r[i], String(len[i]));
      pen.dimH(xs[0], xs[n], yb + 30, cy + r[0], cy + r[n - 1], String(L));
      // Diameters, with fits on the bearing and hub seats.
      const fit = (i: number): string => (i === 0 || i === n - 1 ? ' k6' : i === key ? ' m6' : '');
      for (let i = 0; i < n; i++) {
        if (i === peak || len[i] * s < 36) continue;
        const x = i === key ? xs[i] + 14 : (xs[i] + xs[i + 1]) / 2;
        pen.dimV(cy - r[i], cy + r[i], x, x, x, `Ø${d[i]}${fit(i)}`);
      }
      pen.roughness((xs[0] + xs[1]) / 2 + 8, cy - r[0], 'Ra 0.8');
      pen.roughness((xs[n - 1] + xs[n]) / 2 + 8, cy - r[n - 1], 'Ra 0.8');
      // Section A–A: the keyway step, hatched, drawn at the same scale.
      const R = r[key];
      const k = Math.sqrt(R * R - hw * hw);
      const depth = R - t1 * s;
      pen.section(
        `M${f(sd.x - hw)} ${f(sd.y - k)}V${f(sd.y - depth)}H${f(sd.x + hw)}V${f(sd.y - k)}` +
          `A${f(R)} ${f(R)} 0 1 1 ${f(sd.x - hw)} ${f(sd.y - k)}Z`,
      );
      pen.cross(sd.x, sd.y, R + 14);
      pen.label(sd.x, sd.y - R - 58, 'A–A', 17);
      pen.dimH(sd.x - hw, sd.x + hw, sd.y - R - 26, sd.y - depth, sd.y - depth, `${b} P9`);
      pen.dimV(sd.y - depth, sd.y + R, sd.x + R + 24, sd.x + hw, sd.x, String(d[key] - t1));
    },
  };
}

/** Spur gear: front view with the bore, keyway, hub and web holes; half section; gear data. */
function gear(rand: Rand): Part {
  const m = [2, 2.5, 3, 4][between(rand, 0, 3)];
  const z = between(rand, 28, 52);
  const dp = m * z;
  const da = dp + 2 * m;
  const df = dp - 2.5 * m;
  const bw = Math.round(m * between(rand, 8, 11));
  const bore = Math.max(20, Math.round((dp * 0.22) / 5) * 5);
  const hub = Math.round((bore * 1.7) / 5) * 5;
  const hubW = bw + between(rand, 0, 2) * 5;
  const rimIn = df / 2 - 2.5 * m;
  const web = Math.max(6, Math.round(bw * 0.35));
  const holes = rimIn - hub / 2 > 18 ? [4, 6][between(rand, 0, 1)] : 0;
  const kb = Math.max(6, Math.round(bore / 4));
  const t2 = Math.round(kb * 0.45 * 2) / 2;
  return {
    title: 'SPUR GEAR',
    material: rand() < 0.5 ? '18CrNiMo7-6' : '42CrMo4',
    notes: ['CASE HARDENED 58…62 HRC, DEPTH 0.6', 'UNTOLERANCED DIMENSIONS ISO 2768-mK', 'BREAK SHARP EDGES 0.5×45°'],
    front: [da + 30, da + 30],
    side: [hubW + 40, da + 30],
    table: [
      ['MODULE  m', String(m)],
      ['TEETH  z', String(z)],
      ['PRESSURE ANGLE  α', '20°'],
      ['PITCH Ø  d', f(dp)],
      ['QUALITY', 'ISO 1328-7'],
    ],
    draw(pen, s, fr, sd) {
      const { x: cx, y: cy } = fr;
      const ra = (da / 2) * s;
      const rp = (dp / 2) * s;
      const rf = (df / 2) * s;
      // A few teeth drawn at the top, the rest of the tip circle plain.
      const pitch = (2 * Math.PI) / z;
      const nt = Math.max(4, Math.min(7, Math.round(z / 7)));
      const a0 = -Math.PI / 2 - (nt * pitch) / 2;
      const P = (rr: number, aa: number): string => `${f(cx + Math.cos(aa) * rr)} ${f(cy + Math.sin(aa) * rr)}`;
      const teeth: string[] = [P(ra, a0 - 0.52 * pitch), P(rf, a0 - 0.34 * pitch)];
      for (let i = 0; i <= nt; i++) {
        const a = a0 + i * pitch;
        teeth.push(P(rf, a + pitch * 0.12), P(ra, a + pitch * 0.3));
        if (i < nt) teeth.push(P(ra, a + pitch * 0.48), P(rf, a + pitch * 0.66));
      }
      pen.path('outline', `M${teeth.join('L')}A${f(ra)} ${f(ra)} 0 1 1 ${P(ra, a0 - 0.52 * pitch)}`);
      pen.circle('thin', cx, cy, rf);
      pen.circle('centre', cx, cy, rp);
      pen.circle('outline', cx, cy, rimIn * s);
      pen.circle('outline', cx, cy, (hub / 2) * s);
      // Bore with the keyway at the top.
      const rb = (bore / 2) * s;
      const hw = (kb / 2) * s;
      const k = Math.sqrt(rb * rb - hw * hw);
      pen.path(
        'outline',
        `M${f(cx - hw)} ${f(cy - k)}V${f(cy - rb - t2 * s)}H${f(cx + hw)}V${f(cy - k)}A${f(rb)} ${f(rb)} 0 1 1 ${f(cx - hw)} ${f(cy - k)}Z`,
      );
      if (holes) {
        const rh = ((rimIn + hub / 2) / 2) * s;
        const hr = Math.min(((rimIn - hub / 2) / 2) * 0.55, 22) * s;
        pen.circle('centre', cx, cy, rh);
        for (let i = 0; i < holes; i++) {
          const a = (i / holes) * Math.PI * 2 + Math.PI / holes;
          const hx = cx + Math.cos(a) * rh;
          const hy = cy + Math.sin(a) * rh;
          pen.circle('outline', hx, hy, hr);
          pen.cross(hx, hy, hr + 6);
        }
        const a = Math.PI / holes;
        const hx = cx + Math.cos(a) * rh + hr * 0.7;
        const hy = cy + Math.sin(a) * rh + hr * 0.7;
        pen.line('thin', hx, hy, hx + 40, hy + 40);
        pen.line('thin', hx + 40, hy + 40, hx + 150, hy + 40);
        pen.label(hx + 44, hy + 35, `${holes}× Ø${Math.round((hr / s) * 2)} EQS`, 13, 'start');
      }
      pen.cross(cx, cy, ra + 16);
      // Half section, axis horizontal: the rim, web and hub, the keyway in the upper half.
      const x = sd.x;
      const y = sd.y;
      const half = (sign: 1 | -1, rbore: number): string => {
        const P = (px: number, r: number): string => `${f(x + px * s)} ${f(y - sign * r * s)}`;
        return (
          `M${P(-hubW / 2, rbore)}L${P(-hubW / 2, hub / 2)}L${P(-web / 2, hub / 2)}L${P(-web / 2, rimIn)}` +
          `L${P(-bw / 2, rimIn)}L${P(-bw / 2, da / 2)}L${P(bw / 2, da / 2)}L${P(bw / 2, rimIn)}L${P(web / 2, rimIn)}` +
          `L${P(web / 2, hub / 2)}L${P(hubW / 2, hub / 2)}L${P(hubW / 2, rbore)}Z`
        );
      };
      pen.section(half(1, bore / 2 + t2));
      pen.section(half(-1, bore / 2));
      pen.line('outline', x - (hubW / 2) * s, y - rb, x + (hubW / 2) * s, y - rb);
      pen.line('centre', x - (hubW / 2) * s - 16, y, x + (hubW / 2) * s + 16, y);
      for (const sg of [-1, 1]) pen.line('centre', x - (bw / 2) * s - 10, y + sg * rp, x + (bw / 2) * s + 10, y + sg * rp);
      pen.dimV(y - ra, y + ra, x + (Math.max(bw, hubW) / 2) * s + 30, x + (bw / 2) * s, x + (bw / 2) * s, `Ø${f(da)} h11`);
      pen.dimV(y - rb, y + rb, x - (hubW / 2) * s - 28, x - (hubW / 2) * s, x - (hubW / 2) * s, `Ø${bore} H7`);
      pen.dimH(x - (bw / 2) * s, x + (bw / 2) * s, y + ra + 26, y + ra, y + ra, String(bw));
      if (hubW !== bw) pen.dimH(x - (hubW / 2) * s, x + (hubW / 2) * s, y + ra + 56, y + (hub / 2) * s, y + (hub / 2) * s, String(hubW));
      pen.roughness(x - 6, y - ra, 'Ra 1.6');
    },
  };
}

/** Weld-neck style flange: bolt circle in front, half section through two bolt holes. */
function flange(rand: Rand): Part {
  const D = between(rand, 140, 240, 10);
  const n = [4, 6, 8][between(rand, 0, 2)];
  const hd = between(rand, 14, 22, 2);
  const pcd = Math.round((D - Math.max(2.6 * hd, 30)) / 5) * 5;
  const hubMax = Math.floor((pcd - hd - 24) / 5) * 5;
  const bore = Math.max(15, Math.min(Math.round((D * between(rand, 28, 38)) / 100 / 5) * 5, hubMax - 20));
  const hubD = Math.min(Math.round((bore + D * 0.18) / 5) * 5, hubMax);
  const rf = Math.round((hubD + pcd - hd) / 2 / 2) * 2;
  const t = between(rand, 16, 26, 2);
  const lh = between(rand, 30, 55, 5);
  const total = 2 + t + lh;
  return {
    title: 'FLANGE',
    material: rand() < 0.5 ? 'S355J2' : 'P250GH',
    notes: ['UNTOLERANCED DIMENSIONS ISO 2768-mK', 'SEALING FACE Ra 3.2, NO RADIAL MARKS', 'HOLES EQUALLY SPACED'],
    front: [D + 30, D + 30],
    side: [total + 50, D + 30],
    draw(pen, s, fr, sd) {
      const { x: cx, y: cy } = fr;
      pen.circle('outline', cx, cy, (D / 2) * s);
      pen.circle('outline', cx, cy, (rf / 2) * s);
      pen.circle('hidden', cx, cy, (hubD / 2) * s);
      pen.circle('outline', cx, cy, (bore / 2) * s);
      pen.circle('centre', cx, cy, (pcd / 2) * s);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / n;
        const hx = cx + Math.cos(a) * (pcd / 2) * s;
        const hy = cy + Math.sin(a) * (pcd / 2) * s;
        pen.circle('outline', hx, hy, (hd / 2) * s);
        pen.cross(hx, hy, (hd / 2) * s + 6);
      }
      pen.cross(cx, cy, (D / 2) * s + 16);
      const lx = cx + Math.cos(Math.PI / n - Math.PI / 2) * (pcd / 2) * s;
      const ly = cy + Math.sin(Math.PI / n - Math.PI / 2) * (pcd / 2) * s;
      pen.line('thin', lx + 6, ly - 6, lx + 50, ly - 50);
      pen.line('thin', lx + 50, ly - 50, lx + 190, ly - 50);
      pen.label(lx + 54, ly - 56, `${n}× Ø${hd} ON Ø${pcd}`, 13, 'start');
      // Half sections (cut through a hole top and bottom); the hub on the right.
      const x0 = sd.x - (total / 2) * s;
      const y = sd.y;
      const ph = pcd / 2;
      const hr = hd / 2;
      for (const sg of [1, -1]) {
        const P = (px: number, r: number): string => `${f(x0 + px * s)} ${f(y - sg * r * s)}`;
        pen.section(
          `M${P(0, bore / 2)}L${P(0, rf / 2)}L${P(2, rf / 2)}L${P(2, ph - hr)}L${P(2 + t, ph - hr)}L${P(2 + t, hubD / 2)}` +
            `L${P(total, hubD / 2)}L${P(total, bore / 2)}Z`,
        );
        pen.section(`M${P(2, ph + hr)}L${P(2, D / 2)}L${P(2 + t, D / 2)}L${P(2 + t, ph + hr)}Z`);
        pen.line('centre', x0 - 8, y - sg * ph * s, x0 + (2 + t) * s + 8, y - sg * ph * s);
      }
      pen.line('centre', x0 - 16, y, x0 + total * s + 16, y);
      pen.dimV(y - (D / 2) * s, y + (D / 2) * s, x0 - 30, x0 + 2 * s, x0 + 2 * s, `Ø${D}`);
      pen.dimV(y - (hubD / 2) * s, y + (hubD / 2) * s, x0 + total * s + 28, x0 + total * s, x0 + total * s, `Ø${hubD}`);
      const bx = x0 + (2 + t + lh * 0.6) * s;
      pen.dimV(y - (bore / 2) * s, y + (bore / 2) * s, bx, bx, bx, `Ø${bore} H8`);
      const yb = y + (D / 2) * s + 28;
      pen.dimH(x0 + 2 * s, x0 + (2 + t) * s, yb, y + (D / 2) * s, y + (D / 2) * s, String(t));
      pen.dimH(x0, x0 + total * s, yb + 30, y + (rf / 2) * s, y + (hubD / 2) * s, String(total));
      pen.roughness(x0 + (2 + t / 2) * s - 4, y - (D / 2) * s, 'Ra 3.2');
    },
  };
}

const PARTS = [shaft, gear, flange];

/** Sheet border with zone marks and centring marks. */
function border(pen: Pen, w: number, h: number): Rect {
  const o = 14;
  const i = 34;
  pen.path('thin', `M${o} ${o}H${w - o}V${h - o}H${o}Z`);
  pen.path('outline', `M${i} ${i}H${w - i}V${h - i}H${i}Z`);
  const cols = Math.max(4, Math.round(w / 200));
  const rows = Math.max(3, Math.round(h / 200));
  for (let k = 0; k < cols; k++) {
    const x = i + ((w - 2 * i) * k) / cols;
    if (k) {
      pen.line('thin', x, o, x, i);
      pen.line('thin', x, h - i, x, h - o);
    }
    const mx = x + (w - 2 * i) / cols / 2;
    pen.label(mx, o + 15, String(k + 1), 11);
    pen.label(mx, h - o - 6, String(k + 1), 11);
  }
  for (let k = 0; k < rows; k++) {
    const y = i + ((h - 2 * i) * k) / rows;
    if (k) {
      pen.line('thin', o, y, i, y);
      pen.line('thin', w - i, y, w - o, y);
    }
    const my = y + (h - 2 * i) / rows / 2 + 4;
    const letter = String.fromCharCode(65 + k);
    pen.label((o + i) / 2, my, letter, 11);
    pen.label(w - (o + i) / 2, my, letter, 11);
  }
  // Centring marks.
  pen.line('outline', w / 2, o - 6, w / 2, i + 10);
  pen.line('outline', w / 2, h - i - 10, w / 2, h - o + 6);
  pen.line('outline', o - 6, h / 2, i + 10, h / 2);
  pen.line('outline', w - i - 10, h / 2, w - o + 6, h / 2);
  return { x: i, y: i, w: w - 2 * i, h: h - 2 * i };
}

/** Title block in the bottom right corner, with the first-angle projection symbol. */
function titleBlock(pen: Pen, frame: Rect, part: Part, rand: Rand, scale: string): Rect {
  const W = Math.min(440, frame.w * 0.62);
  const H = 120;
  const x = frame.x + frame.w - W;
  const y = frame.y + frame.h - H;
  pen.path('outline', `M${f(x)} ${f(y)}H${f(x + W)}M${f(x)} ${f(y)}V${f(y + H)}`);
  const c1 = x + W * 0.5;
  const c2 = x + W * 0.75;
  for (const yy of [y + 30, y + 60, y + 90]) pen.line('thin', x, yy, x + W, yy);
  pen.line('thin', c1, y, c1, y + 90);
  pen.line('thin', c2, y + 30, c2, y + 90);
  pen.label(x + 8, y + 20, 'MECHANICAL DESIGN', 15, 'start');
  pen.label(c1 + 8, y + 20, part.title, 14, 'start');
  pen.label(x + 8, y + 50, `MATERIAL  ${part.material}`, 12, 'start');
  pen.label(c1 + 8, y + 50, `SCALE ${scale}`, 12, 'start');
  pen.label(c2 + 8, y + 50, 'A3', 12, 'start');
  pen.label(x + 8, y + 80, 'DRAWN   CHECKED   APPR.', 11, 'start');
  pen.label(c1 + 8, y + 80, 'SHEET 1/1', 12, 'start');
  // First-angle symbol: the cone's end view to the right of its side view.
  const sx = c2 + 16;
  const sy = y + 75;
  pen.path('outline', `M${f(sx)} ${f(sy - 7)}L${f(sx + 22)} ${f(sy - 11)}V${f(sy + 11)}L${f(sx)} ${f(sy + 7)}Z`);
  pen.circle('outline', sx + 44, sy, 11);
  pen.circle('outline', sx + 44, sy, 7);
  pen.line('centre', sx - 4, sy, sx + 60, sy);
  pen.label(x + W - 8, y + H - 10, `EL-${String(between(rand, 1000, 9899))}-0${between(rand, 1, 9)}`, 15, 'end');
  return { x, y, w: W, h: H };
}

/** One drawing sheet, w × h (the screen's proportions), for a seed. */
export function blueprint(seed: number, w = 1600, h = 1000): string {
  const rand = rng(seed);
  const pen = new Pen();
  const frame = border(pen, w, h);
  const part = PARTS[seed % PARTS.length](rand);
  const wide = w >= h;
  const pad = 70;
  // Where the two views go (the title block keeps the bottom right corner).
  const fr: Rect = wide
    ? { x: frame.x + pad, y: frame.y + pad + 20, w: frame.w * 0.56 - pad, h: frame.h - 2 * pad - 140 }
    : { x: frame.x + pad, y: frame.y + pad + 70, w: frame.w - 2 * pad, h: frame.h * 0.42 - pad };
  const sr: Rect = wide
    ? { x: frame.x + frame.w * 0.6, y: frame.y + pad + 20, w: frame.w * 0.4 - pad, h: frame.h - 2 * pad - 140 }
    : { x: frame.x + pad, y: frame.y + frame.h * 0.48, w: frame.w - 2 * pad, h: frame.h * 0.52 - 2 * pad - 150 };
  const s = Math.min(fr.w / part.front[0], fr.h / part.front[1], sr.w / part.side[0], sr.h / part.side[1], 4);
  const scale = s >= 1.5 ? '2:1' : s >= 0.75 ? '1:1' : '1:2';
  part.draw(pen, s, { x: fr.x + fr.w / 2, y: fr.y + fr.h / 2 }, { x: sr.x + sr.w / 2, y: sr.y + sr.h / 2 });
  titleBlock(pen, frame, part, rand, scale);
  // General notes, top left.
  part.notes.forEach((n, i) => pen.label(frame.x + 18, frame.y + 28 + i * 19, `${i + 1}. ${n}`, 12, 'start'));
  // Gear data table, top right.
  if (part.table) {
    const tw = 250;
    const tx = frame.x + frame.w - tw - 18;
    const ty = frame.y + 18;
    pen.path('thin', `M${tx} ${ty}H${tx + tw}V${ty + part.table.length * 22}H${tx}Z`);
    part.table.forEach(([k, v], i) => {
      if (i) pen.line('thin', tx, ty + i * 22, tx + tw, ty + i * 22);
      pen.label(tx + 8, ty + i * 22 + 15, k, 11, 'start');
      pen.label(tx + tw - 8, ty + i * 22 + 15, v, 11, 'end');
    });
    pen.line('thin', tx + tw * 0.68, ty, tx + tw * 0.68, ty + part.table.length * 22);
  }
  return pen.svg(w, h);
}

const cache = new Map<string, string>();

/** The sheet for a screen and a variation number, sized to the screen's proportions. */
export function blueprintFor(name: string, variation = 0, w = 1600, h = 1000): string {
  const key = `${name}#${variation}@${w}x${h}`;
  let s = cache.get(key);
  if (!s) {
    // Consecutive variations go through the three parts in turn.
    const seed = hashSeed(`${name}#${variation}`);
    s = blueprint(seed - (seed % 3) + ((hashSeed(name) + variation) % 3), w, h);
    if (cache.size > 12) cache.clear();
    cache.set(key, s);
  }
  return s;
}
