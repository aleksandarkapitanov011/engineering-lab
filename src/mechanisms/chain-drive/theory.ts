/**
 * Notebook pages of the roller chain drive: how the rollers in the seats carry the drive without slip, the polygon
 * effect that makes the chain speed pulse with every tooth, choosing the chain from its rating curves, the number of
 * links with the centre distance and the sag, and how the joints wear until the chain rides up the teeth. Every
 * number comes from params.ts and the engineering library.
 */
import type { LText, TheoryPage } from '../../core/types';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { chainLinks, chainRating, polygonVariation } from '../../core/engineering';
import { BETA1_DEG, CHAIN, D0, KS, LINKS, SAG, SAG_RATIO, Z1, Z2 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const DIM = 'var(--text-dim)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const RED = '#d24a3a';
const STEEL = '#c9d3dd';
const PLATE = '#7d8792';

/** Outline of a sprocket on paper: a seat on the pitch circle per tooth, tips between them (screen y downwards). */
function sprocketPath(cx: number, cy: number, r: number, z: number, phase: number, seat: number): string {
  const ra = r + seat * 0.9;
  const psi = (70 * Math.PI) / 180;
  const f = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let d = '';
  for (let k = 0; k < z; k++) {
    const a = phase + (k / z) * 2 * Math.PI;
    const half = Math.PI / z;
    const u = [Math.cos(a), Math.sin(a)];
    const t = [-Math.sin(a), Math.cos(a)];
    const C = [cx + r * u[0], cy + r * u[1]];
    const s0 = [C[0] + seat * (-u[0] * Math.cos(psi) - t[0] * Math.sin(psi)), C[1] + seat * (-u[1] * Math.cos(psi) - t[1] * Math.sin(psi))];
    const s1 = [C[0] + seat * (-u[0] * Math.cos(psi) + t[0] * Math.sin(psi)), C[1] + seat * (-u[1] * Math.cos(psi) + t[1] * Math.sin(psi))];
    const tip0 = [cx + ra * Math.cos(a - half * 0.8), cy + ra * Math.sin(a - half * 0.8)];
    const tip1 = [cx + ra * Math.cos(a + half * 0.8), cy + ra * Math.sin(a + half * 0.8)];
    d += `${k ? 'L' : 'M'}${f(tip0[0], tip0[1])} L${f(s0[0], s0[1])} A${seat} ${seat} 0 0 0 ${f(s1[0], s1[1])} L${f(tip1[0], tip1[1])} `;
  }
  return d + 'Z';
}

/** A link of the chain on paper between two roller centres: the plate outline and the two rollers. */
function linkShape(parent: Element, color: string, h: number, rRoller: number) {
  const plate = svg('line', { stroke: color, 'stroke-width': h, 'stroke-linecap': 'round', opacity: 0.9 }, parent);
  const r0 = svg('circle', { r: rRoller, fill: STEEL, stroke: INK, 'stroke-width': 1 }, parent);
  const r1 = svg('circle', { r: rRoller, fill: STEEL, stroke: INK, 'stroke-width': 1 }, parent);
  return (a: number[], b: number[]): void => {
    plate.setAttribute('x1', String(a[0]));
    plate.setAttribute('y1', String(a[1]));
    plate.setAttribute('x2', String(b[0]));
    plate.setAttribute('y2', String(b[1]));
    r0.setAttribute('cx', String(a[0]));
    r0.setAttribute('cy', String(a[1]));
    r1.setAttribute('cx', String(b[0]));
    r1.setAttribute('cy', String(b[1]));
  };
}

// ------------------------------------------------------------------ 1. Form fit

function meshPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'mf', RED);
  arrowDefs(root, 'mr', ACC);
  const z = 12;
  const c = { x: 112, y: 150, r: 66 };
  const pitch = 2 * c.r * Math.sin(Math.PI / z);
  const seat = pitch * 0.32;
  const gear = svg('path', { d: '', fill: STEEL, stroke: INK, 'stroke-width': 1.3 }, root);
  svg('circle', { cx: c.x, cy: c.y, r: 14, fill: 'var(--paper, #fff)', stroke: INK, 'stroke-width': 1.2 }, root);
  svg('circle', { cx: c.x, cy: c.y, r: c.r, fill: 'none', stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '4 4' }, root);
  const links = svg('g', {}, root);
  // The chain comes in along the top, wraps the left half and leaves along the bottom, both runs to the right.
  const N = z / 2 + 6;
  const draws = Array.from({ length: N }, () => linkShape(links, PLATE, pitch * 0.62, seat * 0.95));
  svg('line', { x1: c.x + 20, y1: c.y - c.r - 30, x2: c.x + 120, y2: c.y - c.r - 30, stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-mf)' }, root);
  label(root, c.x + 120, c.y - c.r - 40, 'F', { size: 15, color: RED, weight: 700, anchor: 'end' });
  svg('path', { d: `M${c.x - 40} ${c.y + c.r + 24} A${c.r + 30} ${c.r + 30} 0 0 0 ${c.x + 40} ${c.y + c.r + 24}`, fill: 'none', stroke: ACC, 'stroke-width': 2.4, 'marker-end': 'url(#ah-mr)' }, root);
  const x = 312;
  label(root, x, 70, lt(L('ремък: триене', 'belt: friction')), { size: 12, color: DIM });
  label(root, x, 90, lt(L('приплъзва ~1 %', 'slips ~1 %')), { size: 14, weight: 700, color: BLUE });
  label(root, x, 140, lt(L('верига: форма', 'chain: form fit')), { size: 12, color: DIM });
  label(root, x, 162, `i = ${Z2} / ${Z1}`, { size: 15, weight: 700 });
  label(root, x, 184, lt(L('точно, без приплъзване', 'exactly, no slip')), { size: 12.5, weight: 700, color: GREEN });
  label(root, x, 230, lt(L(`обхват ${fmt(BETA1_DEG, 0)}° – стига и 120°`, `arc ${fmt(BETA1_DEG, 0)}° – 120° is enough`)), { size: 11.5, color: DIM });
  return animated(root, (t) => {
    const turn = -t * 0.5; // anticlockwise on paper
    const ph = turn - Math.PI / 2;
    gear.setAttribute('d', sprocketPath(c.x, c.y, c.r, z, ph, seat));
    // Roller s links round from the top seat: on the wrap it sits in a seat, before it and after it on the runs.
    const shift = (-turn * z) / (2 * Math.PI);
    const frac = shift - Math.floor(shift);
    const pts: number[][] = [];
    for (let k = 0; k <= N; k++) {
      const s = k - 3 + frac;
      if (s < 0) pts.push([c.x - s * pitch, c.y - c.r]);
      else if (s > z / 2) pts.push([c.x + (s - z / 2) * pitch, c.y + c.r]);
      else {
        const a = -Math.PI / 2 - (s * 2 * Math.PI) / z;
        pts.push([c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]);
      }
    }
    for (let i = 0; i < N; i++) draws[i](pts[i], pts[i + 1]);
  });
}

// ------------------------------------------------------------------ 2. Polygon effect

function polygonPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const c = { x: 100, y: 150, r: 64 };
  const zs = 7;
  const poly = svg('path', { d: '', fill: STEEL, stroke: INK, 'stroke-width': 1.4, 'fill-opacity': 0.6 }, root);
  svg('circle', { cx: c.x, cy: c.y, r: c.r, fill: 'none', stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '4 4' }, root);
  svg('circle', { cx: c.x, cy: c.y, r: 5, fill: INK }, root);
  const chain = svg('line', { x1: c.x, x2: c.x + 120, stroke: RED, 'stroke-width': 4 }, root);
  const roller = svg('circle', { r: 6, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  // The speed of the chain over time: v·cos φ, a dip with every tooth.
  const box = { l: 210, r: 385, t: 60, b: 210 };
  svg('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t, fill: 'none', stroke: 'var(--line)' }, root);
  const yv = (v: number): number => box.b - ((v - 0.85) / 0.17) * (box.b - box.t);
  svg('line', { x1: box.l, y1: yv(1), x2: box.r, y2: yv(1), stroke: DIM, 'stroke-dasharray': '3 3' }, root);
  label(root, box.l - 4, yv(1) + 4, 'v', { size: 12, anchor: 'end', weight: 700 });
  const curve = (z: number): string => {
    let d = '';
    for (let i = 0; i <= 120; i++) {
      const u = i / 120;
      const phi = ((u * 3) % 1) * (2 * Math.PI) / z - Math.PI / z;
      d += `${i ? 'L' : 'M'}${(box.l + u * (box.r - box.l)).toFixed(1)} ${yv(Math.cos(phi)).toFixed(1)} `;
    }
    return d;
  };
  svg('path', { d: curve(zs), fill: 'none', stroke: RED, 'stroke-width': 2 }, root);
  svg('path', { d: curve(Z1), fill: 'none', stroke: GREEN, 'stroke-width': 2 }, root);
  label(root, box.r, yv(Math.cos(Math.PI / zs)) + 16, `z = ${zs}: −${fmt(100 * polygonVariation(zs), 1)} %`, { size: 12, color: RED, weight: 700, anchor: 'end' });
  label(root, box.r, box.t - 8, `z = ${Z1}: −${fmt(100 * polygonVariation(Z1), 2)} %`, { size: 12, color: GREEN, weight: 700, anchor: 'end' });
  label(root, (box.l + box.r) / 2, box.b + 18, lt(L('три зъба', 'three teeth')), { size: 11.5, color: DIM });
  label(root, 14, 280, lt(L('Повече зъби – по-кръгло колело, по-равномерна верига', 'More teeth – a rounder sprocket, a smoother chain')), { size: 12, anchor: 'start', color: DIM });
  return animated(root, (t) => {
    const a = -t * 0.6;
    let d = '';
    for (let k = 0; k <= zs; k++) {
      const ang = a + (k / zs) * 2 * Math.PI;
      d += `${k ? 'L' : 'M'}${(c.x + c.r * Math.cos(ang)).toFixed(1)} ${(c.y + c.r * Math.sin(ang)).toFixed(1)} `;
    }
    poly.setAttribute('d', d + 'Z');
    // The roller on top: the corner of the polygon highest at this moment carries the chain.
    let best = 0;
    for (let k = 0; k < zs; k++) {
      const ang = a + (k / zs) * 2 * Math.PI;
      if (Math.sin(ang) < Math.sin(a + (best / zs) * 2 * Math.PI)) best = k;
    }
    const ang = a + (best / zs) * 2 * Math.PI;
    const px = c.x + c.r * Math.cos(ang);
    const py = c.y + c.r * Math.sin(ang);
    roller.setAttribute('cx', String(px));
    roller.setAttribute('cy', String(py));
    chain.setAttribute('x1', String(px));
    chain.setAttribute('y1', String(py));
    chain.setAttribute('y2', String(py));
  });
}

// ------------------------------------------------------------------ 3. Choosing the chain

function ratingPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 56, r: 380, t: 24, b: 240 };
  const nMin = 10;
  const nMax = 3000;
  const pMin = 0.5;
  const pMax = 200;
  const X = (n: number): number => box.l + (Math.log10(n / nMin) / Math.log10(nMax / nMin)) * (box.r - box.l);
  const Y = (p: number): number => box.b - (Math.log10(p / pMin) / Math.log10(pMax / pMin)) * (box.b - box.t);
  for (const n of [10, 30, 100, 300, 1000, 3000]) {
    svg('line', { x1: X(n), y1: box.t, x2: X(n), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(n), box.b + 15, String(n), { size: 10.5, color: DIM });
  }
  for (const p of [1, 3, 10, 30, 100]) {
    svg('line', { x1: box.l, y1: Y(p), x2: box.r, y2: Y(p), stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, box.l - 5, Y(p) + 4, String(p), { size: 10.5, color: DIM, anchor: 'end' });
  }
  label(root, box.r, box.b + 30, 'n₁, min⁻¹', { size: 11.5, anchor: 'end', weight: 600 });
  label(root, box.l - 4, box.t - 8, 'kW', { size: 11.5, anchor: 'end', weight: 600 });
  // One curve per pitch of the A series on 19 teeth: the lower of the link plate and the roller-bush limits.
  const pitches: [string, number, string][] = [
    ['10A', 15.875, DIM],
    ['12A', 19.05, DIM],
    [CHAIN.name, CHAIN.p, BLUE],
    ['20A', 31.75, DIM],
  ];
  for (const [name, p, col] of pitches) {
    // Only the part inside the chart; the name just left of the peak, where the two limits meet.
    let d = '';
    let peak = nMin;
    for (let i = 0; i <= 80; i++) {
      const n = nMin * (nMax / nMin) ** (i / 80);
      const P = chainRating(p, Z1, n).rated;
      if (P > chainRating(p, Z1, peak).rated) peak = n;
      if (P < pMin || P > pMax) continue;
      d += `${d ? 'L' : 'M'}${X(n).toFixed(1)} ${Y(P).toFixed(1)} `;
    }
    svg('path', { d, fill: 'none', stroke: col, 'stroke-width': col === BLUE ? 2.6 : 1.4 }, root);
    label(root, X(peak) - 8, Y(chainRating(p, Z1, peak).rated) - 2, name, { size: 11, color: col, weight: 700, anchor: 'end' });
  }
  // The working point and its rated power.
  const dot = svg('circle', { cx: X(D0.n1), cy: Y(D0.Pd), r: 5, fill: ACC, stroke: INK }, root);
  svg('line', { x1: X(D0.n1), y1: Y(D0.Pd), x2: X(D0.n1), y2: Y(D0.rating.rated), stroke: GREEN, 'stroke-width': 2, 'stroke-dasharray': '3 2' }, root);
  label(root, X(D0.n1) + 8, Y(D0.Pd) + 16, `P·Ks = ${fmt(D0.Pd, 1)} kW`, { size: 12, color: ACC, weight: 700, anchor: 'start' });
  label(root, X(D0.n1) - 6, Y(D0.rating.rated) - 8, `${fmt(D0.rating.rated, 2)} kW`, { size: 12, color: GREEN, weight: 700, anchor: 'end' });
  label(root, 14, 288, lt(L(`z₁ = ${Z1}, n₁ = ${fmt(D0.n1, 0)} min⁻¹ – отляво на върха: умора на пластините`, `z₁ = ${Z1}, n₁ = ${fmt(D0.n1, 0)} min⁻¹ – left of the peak: fatigue of the plates`)), { size: 11.5, anchor: 'start', color: DIM });
  return animated(root, (t) => {
    dot.setAttribute('r', String(5 + 1.5 * Math.sin(t * 3)));
  });
}

// ------------------------------------------------------------------ 4. Links, centre distance and sag

function lengthPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'ld', DIM);
  const s = { x: 80, y: 180, r: 34 };
  const b = { x: 300, y: 122, r: 66 };
  const d = Math.hypot(b.x - s.x, b.y - s.y);
  const ux = (b.x - s.x) / d;
  const uy = (b.y - s.y) / d;
  const sg = (s.r - b.r) / d;
  const cg = Math.sqrt(1 - sg * sg);
  const n = (side: number): [number, number] => [sg * ux - side * cg * uy, sg * uy + side * cg * ux];
  const T = (o: typeof s, nn: [number, number]): [number, number] => [o.x + o.r * nn[0], o.y + o.r * nn[1]];
  // y grows downwards in the picture, so the upper tangent is the one on the −1 side.
  const up = n(-1);
  const lo = n(1);
  for (const o of [s, b]) {
    svg('circle', { cx: o.x, cy: o.y, r: o.r, fill: STEEL, stroke: INK, 'stroke-width': 1.3 }, root);
    svg('circle', { cx: o.x, cy: o.y, r: 5, fill: INK }, root);
  }
  const [a1, b1] = [T(s, up), T(b, up)];
  const [a2, b2] = [T(s, lo), T(b, lo)];
  svg('line', { x1: a1[0], y1: a1[1], x2: b1[0], y2: b1[1], stroke: RED, 'stroke-width': 4, 'stroke-dasharray': '6 2' }, root);
  const slack = svg('path', { d: '', fill: 'none', stroke: BLUE, 'stroke-width': 4, 'stroke-dasharray': '6 2' }, root);
  const chord = svg('line', { x1: a2[0], y1: a2[1], x2: b2[0], y2: b2[1], stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '2 3' }, root);
  const fLab = label(root, (a2[0] + b2[0]) / 2 + 14, (a2[1] + b2[1]) / 2 + 42, '', { size: 13, color: BLUE, weight: 700, anchor: 'start' });
  // The centre distance.
  svg('line', { x1: s.x, y1: s.y, x2: b.x, y2: b.y, stroke: DIM, 'stroke-width': 1, 'marker-start': 'url(#ah-ld)', 'marker-end': 'url(#ah-ld)' }, root);
  label(root, (s.x + b.x) / 2 - 4, (s.y + b.y) / 2 - 8, `a = ${fmt(D0.a, 0)}`, { size: 12, color: DIM });
  label(root, 14, 32, lt(L(`X = ${LINKS} звена – четен брой`, `X = ${LINKS} links – an even number`)), { size: 13, anchor: 'start', weight: 700 });
  label(root, 14, 52, lt(L(`a₀ ≈ 30…50·p = ${fmt(30 * CHAIN.p, 0)}…${fmt(50 * CHAIN.p, 0)} mm`, `a₀ ≈ 30…50·p = ${fmt(30 * CHAIN.p, 0)}…${fmt(50 * CHAIN.p, 0)} mm`)), { size: 11.5, anchor: 'start', color: DIM });
  label(root, 14, 288, lt(L('Опънатият клон горе, отпуснатият виси отдолу', 'The tight side on top, the slack one hangs below')), { size: 12, anchor: 'start', color: DIM });
  return animated(root, (t) => {
    // The sag swings from 0.5 % to 4 % of the span; the picture draws it four times deeper so it shows.
    const pct = 0.005 + 0.035 * (0.5 + 0.5 * Math.sin(t * 0.9));
    const span = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]);
    const f = 4 * pct * span;
    const mx = (a2[0] + b2[0]) / 2;
    const my = (a2[1] + b2[1]) / 2;
    slack.setAttribute('d', `M${a2[0]} ${a2[1]} Q${mx} ${my + 2 * f} ${b2[0]} ${b2[1]}`);
    chord.setAttribute('opacity', '1');
    fLab.textContent = `f = ${fmt(100 * pct, 1)} %`;
    fLab.setAttribute('fill', pct > 0.03 || pct < 0.01 ? RED : BLUE);
  });
}

// ------------------------------------------------------------------ 5. Wear

function wearPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  // A rack of seats on the large sprocket's pitch line (unrolled) and the chain on it: as the joints wear the pitch
  // grows and each roller sits higher on its tooth, the last ones climbing to the tips.
  const y0 = 170;
  const p = 40;
  const seat = 12;
  const n = 7;
  const x0 = 40;
  let rack = `M${x0 - 20} ${y0 + 50} L${x0 - 20} ${y0}`;
  for (let k = 0; k < n; k++) {
    const x = x0 + k * p;
    rack += ` L${x - seat} ${y0} A${seat} ${seat} 0 0 0 ${x + seat} ${y0} L${x + p / 2 - 4} ${y0 - 22} L${x + p / 2 + 4} ${y0 - 22} L${x + p - seat} ${y0}`;
  }
  rack += ` L${x0 + n * p} ${y0 + 50} Z`;
  svg('path', { d: rack, fill: STEEL, stroke: INK, 'stroke-width': 1.3 }, root);
  const g = svg('g', {}, root);
  const rollers = Array.from({ length: n }, () => svg('circle', { r: seat - 1, fill: '#e3e8ee', stroke: INK, 'stroke-width': 1.2 }, g));
  const plates = Array.from({ length: n - 1 }, () => svg('line', { stroke: PLATE, 'stroke-width': 10, 'stroke-linecap': 'round', opacity: 0.7 }, g));
  const pct = label(root, 380, 50, '', { size: 18, weight: 700, anchor: 'end' });
  label(root, 380, 72, lt(L('удължение', 'elongation')), { size: 11.5, color: DIM, anchor: 'end' });
  label(root, 14, 32, lt(L(`граница ${fmt(100 * Math.min(0.03, 2 / Z2), 0)} % – при z₂ = ${Z2}: 200/z₂ %`, `limit ${fmt(100 * Math.min(0.03, 2 / Z2), 0)} % – for z₂ = ${Z2}: 200/z₂ %`)), { size: 12, anchor: 'start', weight: 700 });
  label(root, 14, 268, lt(L(`${LINKS} звена: ${fmt(D0.length, 0)} → +${fmt(D0.wearLimit, 0)} mm`, `${LINKS} links: ${fmt(D0.length, 0)} → +${fmt(D0.wearLimit, 0)} mm`)), { size: 12, anchor: 'start', color: DIM });
  label(root, 14, 288, lt(L('Мери се по 8 стъпки: 203,2 → 209,3 mm', 'Measured over 8 pitches: 203.2 → 209.3 mm')), { size: 12, anchor: 'start', color: DIM });
  return animated(root, (t) => {
    const e = 0.06 * (0.5 - 0.5 * Math.cos(t * 0.5)); // 0…6 %
    const pts: number[][] = [];
    for (let k = 0; k < n; k++) {
      // The roller k pitches along: its seat is k·p away but the chain puts it at k·p·(1 + e); it climbs the flank.
      const off = Math.min(p * 0.42, k * p * e * 2.2);
      const climb = off < seat ? Math.sqrt(seat * seat - (seat - off) ** 2) * 0 + (off / (p * 0.42)) * 22 : (off / (p * 0.42)) * 22;
      pts.push([x0 + k * p + off, y0 - climb]);
      rollers[k].setAttribute('cx', String(pts[k][0]));
      rollers[k].setAttribute('cy', String(pts[k][1]));
    }
    for (let k = 0; k < n - 1; k++) {
      plates[k].setAttribute('x1', String(pts[k][0]));
      plates[k].setAttribute('y1', String(pts[k][1]));
      plates[k].setAttribute('x2', String(pts[k + 1][0]));
      plates[k].setAttribute('y2', String(pts[k + 1][1]));
    }
    pct.textContent = `${fmt(100 * e, 1)} %`;
    pct.setAttribute('fill', e > Math.min(0.03, 2 / Z2) ? RED : GREEN);
  });
}

const rated = D0.rating;
/** The wanted centre distance of the design and the exact number of links it gives before rounding. */
const A_WANTED = 750;
const xExact = (2 * A_WANTED) / CHAIN.p + (Z1 + Z2) / 2 + ((Z2 - Z1) / (2 * Math.PI)) ** 2 * (CHAIN.p / A_WANTED);

export const theory: TheoryPage[] = [
  {
    id: 'mesh',
    title: L('Как веригата предава', 'How a chain transmits'),
    sentences: [
      L('Ролките на веригата ==сядат в гнездата== между зъбите – колелото ги бута, без да разчита на триене.', 'The rollers of the chain ==sit in the seats== between the teeth – the sprocket pushes them without relying on friction.'),
      L(`Затова веригата не приплъзва: на всеки зъб минава едно звено и отношението е **точно ${Z2}/${Z1} = ${fmt(D0.i, 0)}**.`, `That is why the chain cannot slip: one link passes per tooth and the ratio is **exactly ${Z2}/${Z1} = ${fmt(D0.i, 0)}**.`),
      L(`Няма нужда от опъване: ремъкът трябва да притиска, за да държи – веригата не. Обхват от 120° стига; тук е ${fmt(BETA1_DEG, 0)}°.`, `No pretension is needed: a belt has to press to grip – a chain does not. An arc of 120° is enough; here it is ${fmt(BETA1_DEG, 0)}°.`),
      L('Цената: метал по метал – веригата иска __смазване__ и шуми повече от ремък.', 'The price: metal on metal – the chain needs __lubrication__ and is noisier than a belt.'),
    ],
    annotations: {
      caption: L('фиг. 1 – ролките в гнездата на колелото', 'fig. 1 – the rollers in the seats of the sprocket'),
      formulaNote: L('z₁, z₂ – брой зъби на малкото и голямото колело', 'z₁, z₂ – teeth of the small and the large sprocket'),
      sticky: L('Отношението е цяло число зъби – не може да се донастрои, както при ремък с друга шайба на милиметър.', 'The ratio is whole teeth – it cannot be fine-tuned the way a belt pulley can, by the millimetre.'),
    },
    formula: 'i = n<sub>1</sub> / n<sub>2</sub> = z<sub>2</sub> / z<sub>1</sub>',
    illustration: meshPage,
  },
  {
    id: 'polygon',
    title: L('Полигонен ефект', 'The polygon effect'),
    sentences: [
      L('Веригата не обвива колелото като кръг, а като ==многоъгълник== със страна една стъпка.', 'The chain does not wrap the sprocket as a circle but as a ==polygon== with a side of one pitch.'),
      L(`Докато колелото се върти, звеното на върха се вдига и сваля, а скоростта на веригата пулсира с всеки зъб – с 1 − cos(180°/z): при ${Z1} зъба **${fmt(100 * D0.polygon, 2)} %**.`, `As the sprocket turns, the link at the top rises and falls and the chain speed pulses with every tooth – by 1 − cos(180°/z): with ${Z1} teeth **${fmt(100 * D0.polygon, 2)} %**.`),
      L(`При 7 зъба пулсацията е ${fmt(100 * polygonVariation(7), 1)} % – удари, шум, вибрации. Затова малкото колело има поне 17–19 зъба при средни обороти.`, `With 7 teeth the pulse is ${fmt(100 * polygonVariation(7), 1)} % – impacts, noise, vibration. That is why the small sprocket has at least 17–19 teeth at moderate speeds.`),
      L(`Хордата се вдига с ${fmt(D0.rise, 2)} mm – клонът трепти. Нечетен брой зъби на малкото колело разпределя износването по всички зъби.`, `The chord rises by ${fmt(D0.rise, 2)} mm – the span vibrates. An odd number of teeth on the small sprocket spreads the wear over all the teeth.`),
    ],
    annotations: {
      caption: L('фиг. 2 – скоростта на веригата за три зъба', 'fig. 2 – the chain speed over three teeth'),
      formulaNote: L('z – брой зъби на колелото', 'z – teeth of the sprocket'),
      warning: L('При високи обороти и малко зъби ударите на ролките **разрушават втулките** – ограничението на каталога вдясно на кривата.', 'At high speed with few teeth the roller impacts **break up the bushes** – the limit on the right of the rating curve.'),
    },
    formula: 'Δv / v = 1 − cos(180° / z)',
    illustration: polygonPage,
  },
  {
    id: 'rating',
    title: L('Избор на веригата', 'Choosing the chain'),
    sentences: [
      L(`Предавката се смята за ==P·Ks==: конвейер с равномерен товар, Ks = ${fmt(KS, 1)} – **${fmt(D0.Pd, 1)} kW** на малкото колело при ${fmt(D0.n1, 0)} min⁻¹.`, `The drive is designed for ==P·Ks==: a conveyor with an even load, Ks = ${fmt(KS, 1)} – **${fmt(D0.Pd, 1)} kW** on the small sprocket at ${fmt(D0.n1, 0)} min⁻¹.`),
      L('Всяка стъпка има крива на мощността: отляво я ограничава умората на пластините, отдясно – ударите по ролките и втулките.', 'Each pitch has a rating curve: on the left it is limited by fatigue of the plates, on the right by the impacts on the rollers and bushes.'),
      L(`${CHAIN.name} при ${Z1} зъба носи **${fmt(rated.rated, 2)} kW** – запас ${fmt(D0.ratingSafety, 2)}. По-малката 12A не стига, 20A е излишно тежка.`, `${CHAIN.name} on ${Z1} teeth carries **${fmt(rated.rated, 2)} kW** – a reserve of ${fmt(D0.ratingSafety, 2)}. The smaller 12A is not enough, 20A is needlessly heavy.`),
      L(`Проверка на якостта: F_u / F₁ = ${fmt(CHAIN.Fu / 1000, 1)} kN / ${fmt(D0.forces.F1, 0)} N = **${fmt(D0.staticSafety, 1)}** – веригата не се къса, а се __износва__.`, `Strength check: F_u / F₁ = ${fmt(CHAIN.Fu / 1000, 1)} kN / ${fmt(D0.forces.F1, 0)} N = **${fmt(D0.staticSafety, 1)}** – a chain is not broken, it __wears out__.`),
    ],
    annotations: {
      caption: L('фиг. 3 – мощност на веригите от серия A на 19 зъба', 'fig. 3 – rated power of A-series chains on 19 teeth'),
      formulaNote: L('кривите – по уравненията на ACA, основата на ISO 10823', 'the curves – by the ACA equations, the basis of ISO 10823'),
      sticky: L('Кривите важат при правилно смазване. Без смазка веригата носи няколко пъти по-малко.', 'The curves hold with proper lubrication. Without it a chain carries several times less.'),
    },
    formula: 'P · K<sub>s</sub> ≤ P<sub>rated</sub>(p, z<sub>1</sub>, n<sub>1</sub>)',
    illustration: ratingPage,
  },
  {
    id: 'length',
    title: L('Звена, междуосие, провисване', 'Links, centre distance, sag'),
    sentences: [
      L(`Дължината се брои в ==звена==: от желаното междуосие ${A_WANTED} mm излизат ${fmt(xExact, 2)} → **${chainLinks(CHAIN.p, Z1, Z2, A_WANTED)}** звена, четен брой – без прехвърлено звено.`, `The length is counted in ==links==: the wanted centre distance of ${A_WANTED} mm gives ${fmt(xExact, 2)} → **${chainLinks(CHAIN.p, Z1, Z2, A_WANTED)}** links, an even number – no offset link.`),
      L(`От цялото число звена се смята обратно точното междуосие: **${fmt(D0.aTaut, 1)} mm**. Веригата не може да е с половин звено.`, `From the whole number of links the exact centre distance is worked back: **${fmt(D0.aTaut, 1)} mm**. A chain cannot have half a link.`),
      L(`Междуосието се скъсява малко, докато отпуснатият клон провисне с **${fmt(100 * SAG_RATIO, 0)} %** – тук ~${fmt(SAG, 0)} mm. Опъната веригата се износва и товари лагерите.`, `The centre distance is shortened a little until the slack side sags by **${fmt(100 * SAG_RATIO, 0)} %** – here ~${fmt(SAG, 0)} mm. Pulled tight, a chain wears and loads the bearings.`),
      L('Опънатият клон е __горе__: провисналият долен клон се отделя от зъбите сам. Обърнато, провисналото горе се навива на колелата и може да прескочи.', 'The tight side is __on top__: the sagging lower side leaves the teeth by itself. The other way round, the sag on top folds into the sprockets and may jump the teeth.'),
    ],
    annotations: {
      caption: L('фиг. 4 – провисване на отпуснатия клон', 'fig. 4 – sag of the slack side'),
      formulaNote: L('X – брой звена, p – стъпка, a – междуосие', 'X – number of links, p – pitch, a – centre distance'),
      sticky: L('Ако не може да се мести нито един вал, провисването се настройва с обтегач на отпуснатия клон.', 'If neither shaft can move, the sag is set with a tensioner idler on the slack side.'),
    },
    formula: 'X = 2a/p + (z<sub>1</sub> + z<sub>2</sub>)/2 + p·((z<sub>2</sub> − z<sub>1</sub>)/2π)² / a',
    illustration: lengthPage,
  },
  {
    id: 'wear',
    title: L('Износване и смазване', 'Wear and lubrication'),
    sentences: [
      L('Под товар щифтът се върти във втулката при всяко навиване на колелото. Износва ли се шарнирът, ==стъпката расте== – веригата се удължава.', 'Under load the pin turns in the bush every time the link wraps a sprocket. As the joint wears ==the pitch grows== – the chain lengthens.'),
      L('Удължената верига вече не пасва на гнездата: ролките се качват по зъбите, на голямото колело – най-високо.', 'A lengthened chain no longer fits the seats: the rollers ride up the teeth, highest on the large sprocket.'),
      L(`Границата е **${fmt(100 * Math.min(0.03, 2 / Z2), 0)} %** (200/z₂ % при големи колела). Тук ${LINKS} звена растат с ${fmt(D0.wearLimit, 0)} mm, преди веригата да се смени.`, `The limit is **${fmt(100 * Math.min(0.03, 2 / Z2), 0)} %** (200/z₂ % for large sprockets). Here ${LINKS} links grow by ${fmt(D0.wearLimit, 0)} mm before the chain is replaced.`),
      L(`Натискът в шарнира е ${fmt(D0.jointP, 0)} MPa – маслото го носи. При ${fmt(D0.v, 1)} m/s стига капково или ръчно смазване; над ~4 m/s – маслена баня.`, `The pressure in the joint is ${fmt(D0.jointP, 0)} MPa – the oil carries it. At ${fmt(D0.v, 1)} m/s drip or manual lubrication is enough; above ~4 m/s – an oil bath.`),
    ],
    annotations: {
      caption: L('фиг. 5 – удължена верига на зъбите', 'fig. 5 – a lengthened chain on the teeth'),
      formulaNote: L('z₂ – зъби на голямото колело', 'z₂ – teeth of the large sprocket'),
      warning: L('Суха верига се износва за **седмици** вместо години. Ръждиви петна по пластините = шарнирите са сухи.', 'A dry chain wears out in **weeks** instead of years. Rust stains on the plates = the joints are dry.'),
    },
    formula: 'Δp / p ≤ min(3 %, 200 / z<sub>2</sub> %)',
    illustration: wearPage,
  },
];
