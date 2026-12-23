/**
 * Notebook pages of the roller chain drive: how the rollers in the seats carry the drive without slip, the polygon
 * effect that makes the chain speed pulse with every tooth, choosing the chain from its rating curves, the number of
 * links with the centre distance and the sag, and how the joints wear until the chain rides up the teeth. Every
 * number comes from params.ts and the engineering library; the pages on the teeth sharing the pull, the alignment,
 * overload and the two lives of a chain take theirs from the Model-tab tools (loads.ts, closeup.ts, mounting.ts,
 * overload.ts, fatigue.ts).
 */
import type { LText, TheoryPage } from '../../core/types';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { chainLinks, chainRating, polygonVariation } from '../../core/engineering';
import { ladderIllustration } from '../common/studyPages';
import { teethCarrying } from './closeup';
import { CHAIN_REQUIRED, LUBES, PLATE_K, RATED_HOURS, fatigueOf } from './fatigue';
import { chainState, toothShare } from './loads';
import { ANGLE_ALLOWED, OFFSET_ALLOWED, mountedOf } from './mounting';
import { BREAKDOWN, CHAIN_YIELD, failureTorques } from './overload';
import { BETA1_DEG, CHAIN, D0, KS, LINKS, POWER_KW, SAG, SAG_RATIO, Z1, Z2 } from './params';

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

// ------------------------------------------------------------------ 6. The teeth share the pull

const RUN = chainState(D0, POWER_KW);
const Q1 = toothShare(Z1);
const CARRY1 = teethCarrying(Z1);
/** Teeth in the wrap of the small sprocket. */
const WRAP_TEETH = (D0.beta1 * Z1) / (2 * Math.PI);

/** The small sprocket with the seated rollers: the pull falls tooth by tooth; the bars give each tooth's share. */
function teethPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const c = { x: 132, y: 176 };
  const beta = D0.beta1;
  const a0 = Math.PI + beta / 2; // where the tight side comes on (screen angles, y down: up and a little left)
  const aEnd = Math.PI - beta / 2; // where the wrap ends
  const gear = svg('path', { d: '', fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  svg('circle', { cx: c.x, cy: c.y, r: 9, fill: 'var(--paper, #fff)', stroke: INK, 'stroke-width': 1.2 }, root);
  const tight = svg('line', { stroke: RED, 'stroke-linecap': 'round' }, root);
  const slack = svg('line', { stroke: BLUE, 'stroke-width': 2, 'stroke-linecap': 'round' }, root);
  const links = Array.from({ length: 16 }, () => svg('line', { stroke: RED, 'stroke-linecap': 'round' }, root));
  const rollers = Array.from({ length: 16 }, () => svg('circle', { r: 4.5, fill: '#e3e8ee', stroke: INK, 'stroke-width': 1 }, root));
  const f1 = label(root, 236, 0, 'F₁', { size: 14, color: RED, weight: 700, anchor: 'end' });
  const f2 = label(root, 236, 0, 'F₂', { size: 14, color: BLUE, weight: 700, anchor: 'end' });
  // The share of every tooth in the wrap, tooth 1 where the tight side comes on.
  const box = { l: 266, r: 392, t: 78, b: 238 };
  svg('line', { x1: box.l, y1: box.b, x2: box.r, y2: box.b, stroke: INK, 'stroke-width': 1.2 }, root);
  label(root, box.l, box.t - 12, lt(L('дял на зъба', 'share of a tooth')), { size: 11.5, anchor: 'start', weight: 600 });
  label(root, box.r, box.b + 16, lt(L('зъб 1, 2, 3…', 'tooth 1, 2, 3…')), { size: 11, anchor: 'end', color: DIM });
  const bars = Array.from({ length: 14 }, () => svg('rect', { y: box.b, width: 0, height: 0, rx: 1.5 }, root));
  const head = label(root, 14, 26, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  const sub = label(root, 14, 46, '', { size: 12, anchor: 'start', color: DIM });
  const Z = [11, 15, 19, 23, 27, 23, 19, 15];
  return animated(root, (t) => {
    const z = Z[Math.floor(t / 2.4) % Z.length];
    const q = toothShare(z);
    const r = (64 * Math.sin(Math.PI / Z1)) / Math.sin(Math.PI / z);
    const seat = 0.32 * 2 * r * Math.sin(Math.PI / z); // as on the first page: a roller fills its seat
    gear.setAttribute('d', sprocketPath(c.x, c.y, r, z, a0, seat));
    const P = (a: number): [number, number] => [c.x + r * Math.cos(a), c.y + r * Math.sin(a)];
    // Rollers in the seats from a0 round the wrap.
    const n = Math.floor((a0 - aEnd) / ((2 * Math.PI) / z) + 1e-9) + 1;
    const pts = Array.from({ length: n }, (_, k) => P(a0 - (k * 2 * Math.PI) / z));
    const tension = (k: number): number => RUN.F2 + (RUN.F1 - RUN.F2) * q ** k;
    const w = (F: number): number => 1.5 + 6 * (F / RUN.F1);
    tight.setAttribute('x1', String(pts[0][0]));
    tight.setAttribute('y1', String(pts[0][1]));
    tight.setAttribute('x2', '240');
    tight.setAttribute('y2', String(pts[0][1]));
    tight.setAttribute('stroke-width', String(w(RUN.F1)));
    f1.setAttribute('y', String(pts[0][1] - 10));
    // The slack side leaves from the last seated roller, about where the wrap ends.
    const [ex, ey] = pts[n - 1];
    slack.setAttribute('x1', String(ex));
    slack.setAttribute('y1', String(ey));
    slack.setAttribute('x2', '240');
    slack.setAttribute('y2', String(ey));
    f2.setAttribute('y', String(ey + 20));
    links.forEach((ln, k) => {
      const on = k + 1 < n;
      ln.setAttribute('opacity', on ? '1' : '0');
      if (!on) return;
      ln.setAttribute('x1', String(pts[k][0]));
      ln.setAttribute('y1', String(pts[k][1]));
      ln.setAttribute('x2', String(pts[k + 1][0]));
      ln.setAttribute('y2', String(pts[k + 1][1]));
      ln.setAttribute('stroke-width', String(w(tension(k + 1))));
    });
    rollers.forEach((ro, k) => {
      ro.setAttribute('opacity', k < n ? '1' : '0');
      if (k >= n) return;
      ro.setAttribute('cx', String(pts[k][0]));
      ro.setAttribute('cy', String(pts[k][1]));
      ro.setAttribute('r', String(0.95 * seat));
    });
    const carry = teethCarrying(z);
    const bw = (box.r - box.l) / bars.length;
    bars.forEach((b, k) => {
      const on = k < n;
      const share = on ? q ** k * (1 - q) : 0;
      const hgt = share * (box.b - box.t) * 2.6;
      b.setAttribute('x', String(box.l + k * bw + 1));
      b.setAttribute('width', String(Math.max(0, bw - 2)));
      b.setAttribute('y', String(box.b - hgt));
      b.setAttribute('height', String(hgt));
      b.setAttribute('fill', k < carry ? ACC : DIM);
      b.setAttribute('opacity', on ? '1' : '0');
    });
    head.textContent = lt(L(`z = ${z}: q = ${fmt(q, 2)}`, `z = ${z}: q = ${fmt(q, 2)}`));
    sub.textContent = lt(
      L(`първите ${carry} от ${n} зъба в обхвата носят 90 %`, `the first ${carry} of the ${n} teeth in the wrap carry 90 %`),
    );
  });
}

// ------------------------------------------------------------------ 7. The sprockets in one plane

const MIXED = mountedOf(D0, 0.75, 0.1, 2, 1, 1);
const TIGHT = mountedOf(D0, 0, 0, 0.2, 1, 1);

/** Top view of the two sprockets: an offset grows, then an angle; the bar adds their shares of the allowed. */
function alignPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const y0 = 112;
  const x1 = 80;
  const x2 = 300;
  const W = 22; // a sprocket's width on the page
  const ex = 14; // the offset (mm) and the angle drawn this many times larger
  svg('rect', { x: x1 - 40, y: y0 - W / 2, width: 80, height: W, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  const big = svg('rect', { x: x2 - 76, y: y0 - W / 2, width: 152, height: W, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  const chain = svg('line', { x1, y1: y0, x2, y2: y0, stroke: PLATE, 'stroke-width': 6 }, root);
  svg('line', { x1: 16, y1: y0 - W / 2, x2: 388, y2: y0 - W / 2, stroke: '#d9a400', 'stroke-width': 2 }, root);
  label(root, 18, y0 - W / 2 - 8, lt(L('линия по челото', 'straight edge')), { size: 11, color: '#b08600', anchor: 'start' });
  label(root, x1, y0 + 46, `z₁ = ${Z1}`, { size: 12, color: DIM });
  label(root, x2, y0 + 46, `z₂ = ${Z2}`, { size: 12, color: DIM });
  // The bar of the allowed: the offset's share, then the angle's.
  const bar = { x: 40, y: 214, w: 320, h: 18 };
  const scale = 1.4;
  svg('rect', { x: bar.x, y: bar.y, width: bar.w, height: bar.h, fill: 'var(--line)' }, root);
  const offBar = svg('rect', { x: bar.x, y: bar.y, width: 0, height: bar.h, fill: GREEN }, root);
  const angBar = svg('rect', { x: bar.x, y: bar.y, width: 0, height: bar.h, fill: '#7fd8a6' }, root);
  const limX = bar.x + bar.w / scale;
  svg('line', { x1: limX, y1: bar.y - 6, x2: limX, y2: bar.y + bar.h + 6, stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '4 3' }, root);
  label(root, limX, bar.y + bar.h + 20, '100 %', { size: 12, color: RED, weight: 700 });
  label(root, bar.x, bar.y - 8, lt(L(`Δ / ${fmt(OFFSET_ALLOWED, 0)} mm + α / ${fmt(ANGLE_ALLOWED, 2)}°`, `Δ / ${fmt(OFFSET_ALLOWED, 0)} mm + α / ${fmt(ANGLE_ALLOWED, 2)}°`)), { size: 11.5, anchor: 'start', color: DIM });
  const head = label(root, 16, 26, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const u = (t % 8) / 8;
    const off = 0.75 * Math.min(1, u / 0.4);
    const ang = 0.1 * Math.min(1, Math.max(0, (u - 0.45) / 0.35));
    const m = mountedOf(D0, off, ang, 2, 1, 1);
    const dy = off * ex;
    big.setAttribute('transform', `translate(0 ${dy.toFixed(1)}) rotate(${(-ang * ex).toFixed(2)} ${x2} ${y0})`);
    chain.setAttribute('y2', String(y0 + dy));
    const wOff = (off / OFFSET_ALLOWED / scale) * bar.w;
    offBar.setAttribute('width', String(wOff));
    angBar.setAttribute('x', String(bar.x + wOff));
    angBar.setAttribute('width', String((ang / ANGLE_ALLOWED / scale) * bar.w));
    const bad = m.use > 1;
    offBar.setAttribute('fill', bad ? RED : GREEN);
    angBar.setAttribute('fill', bad ? '#ff8a6a' : '#7fd8a6');
    head.textContent = lt(
      L(
        `Δ = ${fmt(off, 2)} mm + α = ${fmt(ang, 2)}° → ${fmt(100 * m.use, 0)} % от допустимото`,
        `Δ = ${fmt(off, 2)} mm + α = ${fmt(ang, 2)}° → ${fmt(100 * m.use, 0)} % of the allowed`,
      ),
    );
    head.setAttribute('fill', bad ? RED : ACC);
  });
}

// ------------------------------------------------------------------ 8. Overload

const FT = failureTorques(D0);
const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Мотор-редукторът спира', 'The gearmotor stalls'), at: FT.motor, kind: 'function' },
    { label: L('Каналите в главините', 'The keyways in the hubs'), at: Math.min(FT.hub1, FT.hub2), kind: 'yield' },
    { label: L('Шпонките', 'The keys'), at: Math.min(FT.key1, FT.key2), kind: 'yield' },
    { label: L('Каналите във валовете', 'The keyways in the shafts'), at: Math.min(FT.drumKeyway, FT.outKeyway), kind: 'yield' },
    { label: L('Веригата се удължава трайно', 'The chain stretches for good'), at: FT.chainYield, kind: 'yield' },
    { label: L('Валовете се усукват', 'The shafts twist'), at: Math.min(FT.drumShaft, FT.outShaft), kind: 'yield' },
    { label: L('Веригата се къса', 'The chain breaks'), at: FT.chainBreak, kind: 'fracture' },
  ],
  nominal: D0.T1,
  max: Math.ceil((1.08 * FT.chainBreak) / 500) * 500,
  unit: 'N·m',
  caption: L('моментът на малкото колело расте – лентите светват една след друга', 'the torque at the small sprocket grows – the bars light up one by one'),
});

// ------------------------------------------------------------------ 9. The two lives of a chain

const LIFE = fatigueOf(D0, POWER_KW, 1);
const round100 = (x: number): number => Math.round(x / 100) * 100;

/** Plate life and wear life against the power (log hours), the wear for the three ways of lubricating. */
function livesPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 56, r: 380, t: 56, b: 236 };
  const p0 = 2;
  const p1 = 14;
  const X = (p: number): number => box.l + ((p - p0) / (p1 - p0)) * (box.r - box.l);
  const Y = (H: number): number => box.b - ((Math.log10(Math.min(1e6, Math.max(100, H))) - 2) / 4) * (box.b - box.t);
  for (let e = 2; e <= 6; e++) {
    svg('line', { x1: box.l, y1: Y(10 ** e), x2: box.r, y2: Y(10 ** e), stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, box.l - 6, Y(10 ** e) + 4, `10${'⁰¹²³⁴⁵⁶'[e]}`, { size: 11, anchor: 'end', color: DIM });
  }
  for (let p = 2; p <= 14; p += 4) {
    svg('line', { x1: X(p), y1: box.t, x2: X(p), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(p), box.b + 16, fmt(p, 0), { size: 11, color: DIM });
  }
  label(root, box.r, box.b + 32, 'P, kW', { size: 12, anchor: 'end', weight: 600 });
  label(root, box.l, box.t - 8, lt(L('живот на веригата, h', 'life of the chain, h')), { size: 12, anchor: 'start', weight: 600 });
  svg('line', { x1: box.l, y1: Y(CHAIN_REQUIRED), x2: box.r, y2: Y(CHAIN_REQUIRED), stroke: RED, 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }, root);
  label(root, box.r - 2, Y(CHAIN_REQUIRED) + 14, `${fmt(CHAIN_REQUIRED, 0)} h`, { size: 11, anchor: 'end', color: RED });
  const curve = (life: (p: number) => number): string => {
    let d = '';
    for (let i = 0; i <= 96; i++) {
      const p = p0 + ((p1 - p0) * i) / 96;
      d += `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(life(p)).toFixed(1)} `;
    }
    return d;
  };
  svg('path', { d: curve((p) => fatigueOf(D0, p, 1).chain.plateHours), fill: 'none', stroke: RED, 'stroke-width': 2.2 }, root);
  label(root, X(6.6), Y(fatigueOf(D0, 6.6, 1).chain.plateHours) - 4, lt(L('пластини', 'plates')), { size: 11, anchor: 'start', color: RED, weight: 700 });
  const wearColors = [ACC, '#b08600', DIM];
  const wearNames = [L('капково', 'drip'), L('с четка', 'by brush'), L('сухо', 'dry')];
  LUBES.forEach((lub, i) => {
    svg('path', { d: curve((p) => fatigueOf(D0, p, lub.id).chain.wearHours), fill: 'none', stroke: wearColors[i], 'stroke-width': i ? 1.4 : 2.4, 'stroke-dasharray': i ? '5 4' : '' }, root);
    label(root, X(2.2), Y(fatigueOf(D0, 2.2, lub.id).chain.wearHours) - (i ? 5 : 12), lt(wearNames[i]), { size: 10.5, anchor: 'start', color: wearColors[i], weight: i ? 400 : 700 });
  });
  svg('line', { x1: X(POWER_KW), y1: box.t, x2: X(POWER_KW), y2: box.b, stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '3 3' }, root);
  const dot = svg('circle', { cx: 0, cy: 0, r: 5.5, fill: GREEN }, root);
  const head = label(root, 14, 24, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const u = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI);
    const p = 3 + 9 * u;
    const f = fatigueOf(D0, p, 1).chain;
    dot.setAttribute('cx', String(X(p)));
    dot.setAttribute('cy', String(Y(f.hours)));
    const bad = f.hours < CHAIN_REQUIRED;
    dot.setAttribute('fill', bad ? RED : GREEN);
    head.textContent = lt(
      f.wears
        ? L(`${fmt(p, 1)} kW: износва се за ${fmt(f.hours, 0)} h`, `${fmt(p, 1)} kW: it wears out in ${fmt(f.hours, 0)} h`)
        : L(`${fmt(p, 1)} kW: пластините се уморяват за ${fmt(f.hours, 0)} h`, `${fmt(p, 1)} kW: the plates tire in ${fmt(f.hours, 0)} h`),
    );
    head.setAttribute('fill', bad ? RED : ACC);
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
  {
    id: 'teeth',
    title: L('Зъбите си делят силата', 'The teeth share the pull'),
    sentences: [
      L(`Опънатият клон идва на малкото колело с F₁ = ${fmt(RUN.F1, 0)} N, отпуснатият го напуска с F₂ = ${fmt(RUN.F2, 0)} N. Разликата ==предават зъбите в обхвата==.`, `The tight side comes onto the small sprocket with F₁ = ${fmt(RUN.F1, 0)} N and the slack side leaves it with F₂ = ${fmt(RUN.F2, 0)} N. The difference ==is passed on by the teeth in the wrap==.`),
      L(`Не поравно: всяка ролка, седнала в гнездото си, подава на следващото звено само дял q от силата си – при ${Z1} зъба **q = ${fmt(Q1, 2)}**.`, `Not evenly: each roller seated in its seat hands on to the next link only a share q of its pull – with ${Z1} teeth **q = ${fmt(Q1, 2)}**.`),
      L(`Затова първите **${CARRY1} от ${fmt(WRAP_TEETH, 0)}** зъба в обхвата носят 90 % от товара, а първият – ${fmt(100 * (1 - Q1), 0)} %. Обхват над 120° почти не помага.`, `So the first **${CARRY1} of the ${fmt(WRAP_TEETH, 0)}** teeth in the wrap carry 90 % of the load, and the first one ${fmt(100 * (1 - Q1), 0)} %. A wrap beyond 120° hardly helps.`),
      L('Повече зъби – по-голям q: товарът се разпределя по __повече зъби__ и всеки от тях се износва по-бавно.', 'More teeth – a larger q: the load spreads over __more teeth__ and each of them wears more slowly.'),
    ],
    annotations: {
      caption: L('фиг. 6 – силата пада зъб по зъб; лентите са дяловете на зъбите', 'fig. 6 – the pull falls tooth by tooth; the bars are the shares of the teeth'),
      formulaNote: L('α – ъгъл на гнездото (тук 35°), k – номер на зъба от опънатия клон', 'α – seat angle (here 35°), k – number of the tooth from the tight side'),
      sticky: L('Инструментът **Зацепване** в Модел показва силата във всяко звено по целия контур.', 'The **Mesh** tool in Model shows the pull in every link round the whole loop.'),
    },
    formula: 'F<sub>k</sub> = (F<sub>1</sub> − F<sub>2</sub>) · q<sup>k−1</sup> · (1 − q),  q = sin α / sin(α + 360°/z)',
    illustration: teethPage,
  },
  {
    id: 'align',
    title: L('Колелата в една равнина', 'The sprockets in one plane'),
    sentences: [
      L('Линия, опряна на челото на малкото колело, трябва да допре ==челото на голямото в две точки==.', 'A straight edge laid on the face of the small sprocket must touch ==the face of the large one at two points==.'),
      L(`Веригата е корава встрани: допуска се до **${fmt(OFFSET_ALLOWED, 0)} mm** отместване при междуосие до 1 m и валове, успоредни до **1/300** (${fmt(ANGLE_ALLOWED, 2)}°) – много по-строго от ремък.`, `A chain is stiff sideways: up to **${fmt(OFFSET_ALLOWED, 0)} mm** of offset at a centre distance up to 1 m and shafts parallel to **1/300** (${fmt(ANGLE_ALLOWED, 2)}°) are allowed – much stricter than for a belt.`),
      L(`Двете грешки ==се събират==: 0,75 mm и 0,1° поотделно минават, заедно са **${fmt(100 * MIXED.use, 0)} %** – веригата стъпва ${fmt(MIXED.sideways, 1)} mm встрани.`, `The two errors ==add up==: 0.75 mm and 0.1° each pass alone, together they are **${fmt(100 * MIXED.use, 0)} %** – the chain comes on ${fmt(MIXED.sideways, 1)} mm to one side.`),
      L(`Вътрешните пластини трият зъбите отстрани и ги изострят. А опъната като струна (0,2 %) веригата дърпа валовете с ${fmt(TIGHT.s.shaftLoad, 0)} N вместо ${fmt(TIGHT.usual.shaftLoad, 0)} N – __провисването се нагласява__, не се маха.`, `The inner plates rub the teeth sideways and sharpen them. And pulled tight as a string (0.2 %) the chain pulls the shafts with ${fmt(TIGHT.s.shaftLoad, 0)} N instead of ${fmt(TIGHT.usual.shaftLoad, 0)} N – __the sag is set__, not taken out.`),
    ],
    annotations: {
      caption: L('фиг. 7 – колелата отгоре; отместването и ъгълът са преувеличени', 'fig. 7 – the sprockets from above; the offset and the angle exaggerated'),
      formulaNote: L('Δ – отместване на челата, α – ъгъл между валовете', 'Δ – offset of the faces, α – angle between the shafts'),
      warning: L('Клипсът на съединителното звено се слага със **затворения край напред** – иначе го закача и сваля.', 'The spring clip of the connecting link goes on with its **closed end leading** – otherwise something catches it and pulls it off.'),
    },
    formula: 'Δ / 1 mm + α / (1/300) ≤ 1',
    illustration: alignPage,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Веригата ==не може да приплъзне==: целият момент минава през нея. Номиналният е ${fmt(D0.T1, 0)} N·m на малкото колело.`, `A chain ==cannot slip==: the whole torque goes through it. The nominal is ${fmt(D0.T1, 0)} N·m at the small sprocket.`),
      L(`Мотор-редукторът спира при ${fmt(BREAKDOWN, 1)}·T = ${fmt(FT.motor, 0)} N·m. Но при рязко заклинване инерцията на ротора минава през него – и първи се смачкват **каналите в главините** (${fmt(Math.min(FT.hub1, FT.hub2) / D0.T1, 1)}·T), после шпонките.`, `The gearmotor stalls at ${fmt(BREAKDOWN, 1)}·T = ${fmt(FT.motor, 0)} N·m. But in a sudden jam the inertia of the rotor goes through it – and first **the keyways in the hubs** crush (${fmt(Math.min(FT.hub1, FT.hub2) / D0.T1, 1)}·T), then the keys.`),
      L(`Веригата се удължава трайно при ${fmt(FT.chainYield / D0.T1, 1)}·T (около ${fmt(100 * CHAIN_YIELD, 0)} % от якостта ѝ) и се къса чак при ${fmt(FT.chainBreak / D0.T1, 1)}·T. Удължена, тя се сменя, дори да не е скъсана.`, `The chain stretches for good at ${fmt(FT.chainYield / D0.T1, 1)}·T (about ${fmt(100 * CHAIN_YIELD, 0)} % of its strength) and breaks only at ${fmt(FT.chainBreak / D0.T1, 1)}·T. Once stretched, it is replaced even if it has not broken.`),
      L('Затова верижната предавка на транспортьор получава __срязващ щифт или фрикционен ограничител__ на момента, настроен на 1,5–2·T.', 'That is why the chain drive of a conveyor gets __a shear pin or a friction torque limiter__ set to 1.5–2·T.'),
    ],
    annotations: {
      caption: L('фиг. 8 – синьо: спира да работи, оранжево: провлачва се, червено: къса се', 'fig. 8 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('всички моменти са на малкото колело; на барабана са 1,96 пъти по-големи', 'all torques at the small sprocket; at the drum they are 1.96 times as large'),
      warning: L('Ремъкът е сам на себе си предпазител – веригата **не е**.', 'A belt is its own fuse – a chain **is not**.'),
    },
    formula: 'T<sub>break</sub> = (F<sub>u</sub> − F<sub>2</sub>) · d<sub>1</sub> / 2',
    illustration: overloadPage,
  },
  {
    id: 'lives',
    title: L('Двата живота на веригата', 'The two lives of a chain'),
    sentences: [
      L(`Пластините ==се уморяват==: всяко звено се опъва до F₁ и се отпуска ${fmt(LIFE.chain.rounds, 0)} пъти в час. Мощността на веригата е тази, при която издържат ${fmt(RATED_HOURS, 0)} h; под нея животът расте като ${PLATE_K}-та степен.`, `The plates ==tire==: every link is pulled to F₁ and let go ${fmt(LIFE.chain.rounds, 0)} times an hour. The rating of a chain is where they last ${fmt(RATED_HOURS, 0)} h; below it the life grows as the ${PLATE_K}th power.`),
      L(`Шарнирите ==се износват==: при всяко влизане в колело щифтът се завърта във втулката под товар. Този живот зависи от натиска (${fmt(RUN.jointP, 0)} MPa) и най-вече **от смазването**.`, `The joints ==wear==: each time a link enters a sprocket the pin turns in the bush under load. This life depends on the pressure (${fmt(RUN.jointP, 0)} MPa) and above all **on the lubrication**.`),
      L(`В модела смазваната верига се износва за около **${fmt(round100(LIFE.chain.wearHours), 0)} h**, преди пластините да се уморят (${fmt(round100(LIFE.chain.plateHours), 0)} h). Суха и прашна – за около ${fmt(round100(fatigueOf(D0, POWER_KW, 3).chain.hours), 0)} h.`, `In the model the oiled chain wears out in about **${fmt(round100(LIFE.chain.wearHours), 0)} h**, before the plates tire (${fmt(round100(LIFE.chain.plateHours), 0)} h). Dry and dusty – in about ${fmt(round100(fatigueOf(D0, POWER_KW, 3).chain.hours), 0)} h.`),
      L('Претоварена или опъната като струна, веригата сменя причината: тогава __пластините се пукат__ от отворите – а пукнатата пластина къса веригата без предупреждение.', 'Overloaded or pulled tight as a string, the chain changes its cause: then __the plates crack__ from the holes – and a cracked plate breaks the chain without warning.'),
    ],
    annotations: {
      caption: L('фиг. 9 – животът според мощността: пластините и износването при три вида смазване', 'fig. 9 – the life against the power: the plates and the wear with three ways of lubricating'),
      formulaNote: L('оценка за тенденцията, не каталог; k_l – коефициент на смазването', 'an estimate of the trend, not a catalogue; k_l – lubrication factor'),
      sticky: L('Веригата е **консуматив**: удължението се мери по план и тя се сменя, преди да прескочи.', 'A chain is a **consumable**: its elongation is measured on schedule and it is replaced before it jumps the teeth.'),
    },
    formula: 'H<sub>plates</sub> = 15 000 · (σ<sub>R</sub> / σ)<sup>6</sup>,  H<sub>wear</sub> = 15 000 · (p<sub>a</sub> / p) · k<sub>l</sub>',
    illustration: livesPage,
  },
];
