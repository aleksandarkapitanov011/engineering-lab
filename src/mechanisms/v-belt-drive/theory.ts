/**
 * Notebook pages of the V-belt drive: why the wedge grips three times as hard as a flat belt, the tight and the slack
 * strand with Euler–Eytelwein, choosing the number of belts by the catalogue method, tensioning by the deflection
 * test with the load it puts on the shafts, and the fan law that makes a pulley change dangerous. Every number comes
 * from params.ts; the pages on creep, alignment, overload and the life of the belts take theirs from the Model-tab
 * tools (loads.ts, mounting.ts, overload.ts, fatigue.ts).
 */
import type { LText, TheoryPage } from '../../core/types';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { ladderIllustration } from '../common/studyPages';
import { BELT_LIFE, BELT_REQUIRED, fatigueOf } from './fatigue';
import { beltState } from './loads';
import { ALLOWED_DEG, mountedOf } from './mounting';
import { BREAKDOWN, failureTorques } from './overload';
import { BETA1_DEG, D0, D1, D2, KS, LD, MU, MU_EFF, POWER_KW, RPM, SLIP, SPA } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const DIM = 'var(--text-dim)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const RED = '#d24a3a';
const STEEL = '#c9d3dd';
const BELT = '#3a3f46';
const deg = Math.PI / 180;

// ------------------------------------------------------------------ 1. The wedge

function wedgePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'wq', ACC);
  arrowDefs(root, 'wn', RED);
  const cx = 130;
  const top = 70;
  const k = 9; // px per mm
  const half = (SPA.angle(D2) / 2) * deg;
  const t = Math.tan(half);
  const depth = 15;
  // Groove in the rim.
  const gw = (h: number): number => (SPA.bd / 2 + (SPA.b - h) * t) * k;
  const yAt = (h: number): number => top + h * k;
  svg('path', { d: `M${cx - 120} ${top} L${cx - gw(0)} ${top} L${cx - gw(depth)} ${yAt(depth)} L${cx + gw(depth)} ${yAt(depth)} L${cx + gw(0)} ${top} L${cx + 120} ${top} L${cx + 120} ${yAt(depth + 4)} L${cx - 120} ${yAt(depth + 4)} Z`, fill: STEEL, stroke: INK, 'stroke-width': 1.4 }, root);
  // The belt, sitting on the flanks; it moves down a little as the load presses it in.
  const belt = svg('path', { d: '', fill: BELT, stroke: INK, 'stroke-width': 1.2 }, root);
  const cord = svg('line', { x1: 0, y1: 0, x2: 0, y2: 0, stroke: '#e8d9b0', 'stroke-width': 3, 'stroke-dasharray': '3 3' }, root);
  const q = svg('line', { x1: cx, y1: top - 60, x2: cx, y2: top - 18, stroke: ACC, 'stroke-width': 3, 'marker-end': 'url(#ah-wq)' }, root);
  const nL = svg('line', { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-wn)' }, root);
  const nR = svg('line', { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-wn)' }, root);
  label(root, cx + 10, top - 46, 'Q', { size: 15, color: ACC, weight: 700, anchor: 'start' });
  const nLab = label(root, cx - 96, top + 120, '', { size: 13, color: RED, weight: 700 });
  label(root, cx, top + 190, `${SPA.angle(D2)}°`, { size: 13, color: DIM });
  // The numbers on the right.
  const x = 268;
  label(root, x, 64, lt(L('плосък ремък', 'flat belt')), { size: 12, color: DIM });
  label(root, x, 84, 'μ = ' + fmt(MU, 2), { size: 15, weight: 700 });
  label(root, x, 124, lt(L('клинов ремък', 'V-belt')), { size: 12, color: DIM });
  label(root, x, 144, `μ′ = μ / sin ${SPA.angle(D2) / 2}°`, { size: 13 });
  label(root, x, 166, '= ' + fmt(MU_EFF, 2), { size: 17, weight: 700, color: ACC });
  label(root, x, 206, lt(L(`×${fmt(1 / Math.sin(half), 1)} повече триене`, `×${fmt(1 / Math.sin(half), 1)} the friction`)), { size: 13, weight: 700, color: GREEN });
  label(root, x, 226, lt(L('при същото опъване', 'for the same tension')), { size: 11.5, color: DIM });
  return animated(root, (time) => {
    const u = 0.5 + 0.5 * Math.sin(time * 1.6);
    const sink = 0.25 * u; // mm
    const ht = -SPA.datumBelow + sink;
    const hb = ht + SPA.height;
    const w = (h: number): number => (SPA.bd / 2 + (0 - h) * t) * k;
    const y0 = top + (SPA.b + ht) * k;
    const y1 = top + (SPA.b + hb) * k;
    const wt = w(ht);
    const wb = w(hb);
    belt.setAttribute('d', `M${cx - wt} ${y0} L${cx + wt} ${y0} L${cx + wb} ${y1} L${cx - wb} ${y1} Z`);
    const yc = top + (SPA.b + sink) * k;
    cord.setAttribute('x1', String(cx - SPA.bd * k * 0.45));
    cord.setAttribute('x2', String(cx + SPA.bd * k * 0.45));
    cord.setAttribute('y1', String(yc));
    cord.setAttribute('y2', String(yc));
    q.setAttribute('y2', String(top - 18 + 4 * u));
    // Normal forces on the flanks, square to them, pointing into the belt.
    const len = 40 + 16 * u;
    const ym = (y0 + y1) / 2;
    const xm = (wt + wb) / 2;
    const nx = Math.cos(half);
    const ny = -Math.sin(half);
    nL.setAttribute('x1', String(cx - xm - nx * len));
    nL.setAttribute('y1', String(ym - ny * len));
    nL.setAttribute('x2', String(cx - xm - nx * 4));
    nL.setAttribute('y2', String(ym - ny * 4));
    nR.setAttribute('x1', String(cx + xm + nx * len));
    nR.setAttribute('y1', String(ym - ny * len));
    nR.setAttribute('x2', String(cx + xm + nx * 4));
    nR.setAttribute('y2', String(ym - ny * 4));
    nLab.textContent = `N = Q / (2·sin ${SPA.angle(D2) / 2}°)`;
  });
}

// ------------------------------------------------------------------ 2. Tight and slack side

function strandsPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'sf1', RED);
  arrowDefs(root, 'sf2', BLUE);
  arrowDefs(root, 'sr', ACC);
  const m = { x: 300, y: 190, r: 52 };
  const f = { x: 110, y: 110, r: 74 };
  const dx = f.x - m.x;
  const dy = f.y - m.y;
  const dl = Math.hypot(dx, dy);
  const ux = dx / dl;
  const uy = dy / dl;
  const s = (f.r - m.r) / dl;
  const c = Math.sqrt(1 - s * s);
  // Normals to the outer tangents (screen y downwards): the lower strand and the upper one.
  const nLow: [number, number] = [-s * ux + c * uy, -s * uy - c * ux];
  const nUp: [number, number] = [-s * ux - c * uy, -s * uy + c * ux];
  const P = (o: typeof m, n: [number, number]): [number, number] => [o.x + o.r * n[0], o.y + o.r * n[1]];
  const g = svg('g', {}, root);
  for (const o of [m, f]) {
    svg('circle', { cx: o.x, cy: o.y, r: o.r, fill: STEEL, stroke: INK, 'stroke-width': 1.4 }, g);
    svg('circle', { cx: o.x, cy: o.y, r: 8, fill: 'var(--paper, #fff)', stroke: INK, 'stroke-width': 1.2 }, g);
  }
  const lowA = P(m, nLow);
  const lowB = P(f, nLow);
  const upA = P(m, nUp);
  const upB = P(f, nUp);
  svg('line', { x1: lowA[0], y1: lowA[1], x2: lowB[0], y2: lowB[1], stroke: RED, 'stroke-width': 5 }, root);
  const sag = svg('path', { d: '', fill: 'none', stroke: BLUE, 'stroke-width': 3 }, root);
  // Spokes that turn, so the direction can be seen.
  const spokes = [m, f].map((o) => svg('line', { x1: o.x, y1: o.y, x2: o.x, y2: o.y - o.r + 6, stroke: INK, 'stroke-width': 2 }, root));
  // Forces on the motor pulley.
  svg('line', { x1: lowA[0], y1: lowA[1], x2: lowA[0] + ux * 70, y2: lowA[1] + uy * 70, stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-sf1)' }, root);
  svg('line', { x1: upA[0], y1: upA[1], x2: upA[0] + ux * 22, y2: upA[1] + uy * 22, stroke: BLUE, 'stroke-width': 3, 'marker-end': 'url(#ah-sf2)' }, root);
  label(root, lowA[0] + ux * 70 - 6, lowA[1] + uy * 70 + 20, `F₁ = ${fmt(D0.forces.F1, 0)} N`, { size: 13, color: RED, weight: 700 });
  label(root, upA[0] + 8, upA[1] - 10, `F₂ = ${fmt(D0.forces.F2, 0)} N`, { size: 13, color: BLUE, weight: 700, anchor: 'start' });
  svg('path', { d: `M${m.x + 64} ${m.y + 30} A70 70 0 0 1 ${m.x + 28} ${m.y + 64}`, fill: 'none', stroke: ACC, 'stroke-width': 2.4, 'marker-start': 'url(#ah-sr)' }, root);
  label(root, 14, 268, lt(L('опънатият клон е долу – отпуснатият провисва', 'the tight strand is below – the slack one sags')), { size: 12, anchor: 'start', color: DIM });
  label(root, 14, 288, `F₁ / F₂ ≤ e^(μ′β) = ${fmt(D0.euler, 2)}`, { size: 13, anchor: 'start', weight: 700 });
  return animated(root, (t) => {
    const a = -t * 1.2; // anticlockwise on paper
    for (const [i, o] of [m, f].entries()) {
      const ang = a * (i === 0 ? 1 : D1 / D2);
      spokes[i].setAttribute('x2', String(o.x + (o.r - 6) * Math.sin(ang)));
      spokes[i].setAttribute('y2', String(o.y - (o.r - 6) * Math.cos(ang)));
    }
    const wob = 2 * Math.sin(t * 5);
    const mx = (upA[0] + upB[0]) / 2 + nUp[0] * -(10 + wob);
    const my = (upA[1] + upB[1]) / 2 + nUp[1] * -(10 + wob);
    sag.setAttribute('d', `M${upA[0]} ${upA[1]} Q${mx} ${my} ${upB[0]} ${upB[1]}`);
  });
}

// ------------------------------------------------------------------ 3. How many belts

function beltsPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 150, r: 370, t: 40, b: 250 };
  const pMax = 12;
  const X = (v: number): number => box.l + (v / pMax) * (box.r - box.l);
  for (let v = 0; v <= pMax; v += 2) {
    svg('line', { x1: X(v), y1: box.t - 6, x2: X(v), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(v), box.b + 16, String(v), { size: 11, color: DIM });
  }
  label(root, box.r, box.b + 32, 'kW', { size: 12, anchor: 'end', weight: 600 });
  const rows: { name: LText; v: number; c: string }[] = [
    { name: L('двигател P', 'motor P'), v: POWER_KW, c: BLUE },
    { name: L(`× Ks ${fmt(KS, 1)} = P_d`, `× Ks ${fmt(KS, 1)} = P_d`), v: D0.Pd, c: ACC },
    { name: L(`ремък ø${D1}, таблица`, `belt ø${D1}, table`), v: D0.Pbasic + D0.Padd, c: STEEL },
    { name: L(`× c₁ ${fmt(D0.c1, 2)} × c₃ ${fmt(D0.c3, 2)}`, `× c₁ ${fmt(D0.c1, 2)} × c₃ ${fmt(D0.c3, 2)}`), v: D0.Pbelt, c: GREEN },
    { name: L(`${D0.z} ремъка`, `${D0.z} belts`), v: D0.z * D0.Pbelt, c: GREEN },
  ];
  const bars = rows.map((row, i) => {
    const y = box.t + 4 + i * 42;
    label(root, box.l - 8, y + 15, lt(row.name), { size: 11.5, anchor: 'end' });
    const bar = svg('rect', { x: box.l, y, width: 0, height: 22, fill: row.c, opacity: 0.85, rx: 2, stroke: INK, 'stroke-width': 0.6 }, root);
    const val = label(root, 0, y + 16, '', { size: 11.5, anchor: 'start', weight: 700 });
    return { row, bar, val };
  });
  svg('line', { x1: X(D0.Pd), y1: box.t - 10, x2: X(D0.Pd), y2: box.b, stroke: ACC, 'stroke-width': 2, 'stroke-dasharray': '5 3' }, root);
  label(root, X(D0.Pd) + 4, box.t - 14, `P_d = ${fmt(D0.Pd, 1)}`, { size: 11, color: ACC, weight: 700, anchor: 'start' });
  label(root, 16, 290, `z = ${fmt(D0.Pd, 1)} / ${fmt(D0.Pbelt, 2)} = ${fmt(D0.zExact, 2)} → ${D0.z}`, { size: 13, anchor: 'start', weight: 700 });
  return animated(root, (t) => {
    const u = Math.min(1, (t % 7) / 3);
    for (const b of bars) {
      const v = b.row.v * u;
      b.bar.setAttribute('width', String(X(v) - box.l));
      b.val.setAttribute('x', String(X(v) + 5));
      b.val.textContent = fmt(v, 2);
    }
  });
}

// ------------------------------------------------------------------ 4. Tension and the deflection test

function tensionPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'tf', ACC);
  arrowDefs(root, 'ts', RED);
  const x0 = 40;
  const x1 = 360;
  const y = 110;
  svg('circle', { cx: x0, cy: y + 30, r: 30, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  svg('circle', { cx: x1, cy: y + 38, r: 38, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  svg('line', { x1: x0, y1: y, x2: x1, y2: y, stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '4 4' }, root);
  const belt = svg('path', { d: '', fill: 'none', stroke: BELT, 'stroke-width': 5 }, root);
  const push = svg('line', { stroke: ACC, 'stroke-width': 3, 'marker-end': 'url(#ah-tf)' }, root);
  const fLab = label(root, (x0 + x1) / 2 + 10, y - 50, '', { size: 14, color: ACC, weight: 700, anchor: 'start' });
  const dLab = label(root, (x0 + x1) / 2 + 10, y + 40, '', { size: 13, anchor: 'start' });
  label(root, (x0 + x1) / 2, y - 80, lt(L(`клон ${fmt(D0.span, 0)} mm`, `span ${fmt(D0.span, 0)} mm`)), { size: 12, color: DIM });
  // Shaft load at the bottom.
  svg('line', { x1: 80, y1: 240, x2: 80 + 0.06 * D0.forces.shaftMin, y2: 240, stroke: GREEN, 'stroke-width': 10 }, root);
  svg('line', { x1: 80 + 0.06 * D0.forces.shaftMin, y1: 240, x2: 80 + 0.06 * D0.forces.shaftMax, y2: 240, stroke: RED, 'stroke-width': 10, opacity: 0.6 }, root);
  label(root, 80, 226, lt(L('сила върху вала, N', 'load on the shaft, N')), { size: 11.5, anchor: 'start', color: DIM });
  label(root, 80 + 0.06 * D0.forces.shaftMin, 266, fmt(D0.forces.shaftMin, 0), { size: 12, color: GREEN, weight: 700 });
  label(root, 80 + 0.06 * D0.forces.shaftMax, 266, fmt(D0.forces.shaftMax, 0), { size: 12, color: RED, weight: 700 });
  label(root, 80 + 0.06 * (D0.forces.shaftMin + D0.forces.shaftMax) / 2, 286, lt(L('T₀ … 1,5·T₀ (нови)', 'T₀ … 1.5·T₀ (new)')), { size: 11, color: DIM });
  return animated(root, (t) => {
    const u = 0.5 - 0.5 * Math.cos((t % 4) * (Math.PI / 2));
    const d = D0.deflection * 3 * u; // px, 3× for the eye
    const xm = (x0 + x1) / 2;
    belt.setAttribute('d', `M${x0} ${y} L${xm} ${y + d} L${x1} ${y}`);
    push.setAttribute('x1', String(xm));
    push.setAttribute('y1', String(y - 50 + d));
    push.setAttribute('x2', String(xm));
    push.setAttribute('y2', String(y + d - 4));
    const F = D0.testMin + (D0.testMax - D0.testMin) * 0.5;
    fLab.textContent = `F = ${fmt(F * u, 1)} N`;
    dLab.textContent = `${fmt(D0.deflection * u, 1)} mm`;
  });
}

// ------------------------------------------------------------------ 5. The fan law

function fanPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 60, r: 370, t: 30, b: 240 };
  const nMin = 0.8;
  const nMax = 1.2;
  const pMax = 1.8;
  const X = (r: number): number => box.l + ((r - nMin) / (nMax - nMin)) * (box.r - box.l);
  const Y = (p: number): number => box.b - (p / pMax) * (box.b - box.t);
  for (let r = 0.8; r <= 1.2001; r += 0.1) {
    svg('line', { x1: X(r), y1: box.t, x2: X(r), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(r), box.b + 16, fmt(r * D0.n2, 0), { size: 11, color: DIM });
  }
  for (let p = 0; p <= pMax + 1e-9; p += 0.5) {
    svg('line', { x1: box.l, y1: Y(p), x2: box.r, y2: Y(p), stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, box.l - 6, Y(p) + 4, fmt(p * POWER_KW, 1), { size: 11, color: DIM, anchor: 'end' });
  }
  label(root, box.r, box.b + 32, 'n₂, min⁻¹', { size: 12, anchor: 'end', weight: 600 });
  label(root, box.l - 6, box.t - 10, 'P, kW', { size: 12, anchor: 'end', weight: 600 });
  let d = '';
  for (let j = 0; j <= 40; j++) {
    const r = nMin + ((nMax - nMin) * j) / 40;
    d += `${j ? 'L' : 'M'}${X(r).toFixed(1)} ${Y(r ** 3).toFixed(1)}`;
  }
  svg('path', { d, fill: 'none', stroke: ACC, 'stroke-width': 2.6 }, root);
  svg('line', { x1: box.l, y1: Y(1), x2: box.r, y2: Y(1), stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, root);
  label(root, box.r - 4, Y(1) - 6, lt(L(`двигател ${fmt(POWER_KW, 1)} kW`, `motor ${fmt(POWER_KW, 1)} kW`)), { size: 11.5, color: RED, anchor: 'end', weight: 700 });
  const dot = svg('circle', { r: 6, fill: ACC, stroke: INK, 'stroke-width': 1.2 }, root);
  const lab = label(root, 0, 0, '', { size: 12.5, weight: 700, anchor: 'start' });
  return animated(root, (t) => {
    const r = 1 + 0.15 * Math.sin(t * 0.8);
    const p = r ** 3;
    dot.setAttribute('cx', String(X(r)));
    dot.setAttribute('cy', String(Y(p)));
    lab.setAttribute('x', String(Math.min(X(r) + 10, box.r - 110)));
    lab.setAttribute('y', String(Y(p) - 10));
    lab.textContent = `${fmt(D2 / r, 0)} mm → ${fmt(p * POWER_KW, 1)} kW`;
    lab.setAttribute('fill', p > 1 ? RED : GREEN);
  });
}

// ------------------------------------------------------------------ 6. Creep and the active arc

const RUN = beltState(D0, POWER_KW, 1);
/** The power the grip passes at T₀, kW. */
const PEAK_P = (RUN.FuMax * RUN.z * RUN.v) / 1000;

/** The small pulley: the idle arc and the active arc at the exit growing with the power until the belt slips. */
function creepPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const c = { x: 260, y: 160, r: 82 };
  const beta = D0.beta1;
  const delta = (beta - Math.PI) / 2;
  // Screen angles (y down): the belt comes in at the bottom, wraps the right side and leaves at the top.
  const aIn = Math.PI / 2 + delta;
  const aOut = -Math.PI / 2 - delta;
  const P = (a: number, r = c.r): [number, number] => [c.x + r * Math.cos(a), c.y + r * Math.sin(a)];
  const arcPath = (a0: number, a1: number, r: number): string => {
    let d = '';
    for (let k = 0; k <= 40; k++) {
      const [x, y] = P(a0 + ((a1 - a0) * k) / 40, r);
      d += `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    return d;
  };
  svg('circle', { cx: c.x, cy: c.y, r: c.r - 6, fill: STEEL, stroke: INK, 'stroke-width': 1.4 }, root);
  svg('circle', { cx: c.x, cy: c.y, r: 10, fill: 'var(--paper, #fff)', stroke: INK, 'stroke-width': 1.2 }, root);
  const [bx, by] = P(aIn);
  const [tx, ty] = P(aOut);
  const tight = svg('line', { x1: 20, y1: by, x2: bx, y2: by, stroke: RED, 'stroke-width': 6 }, root);
  const slack = svg('line', { x1: tx, y1: ty, x2: 20, y2: ty, stroke: BLUE, 'stroke-width': 3 }, root);
  svg('path', { d: arcPath(aIn, aOut, c.r), fill: 'none', stroke: BELT, 'stroke-width': 6 }, root);
  const active = svg('path', { d: '', fill: 'none', stroke: ACC, 'stroke-width': 7 }, root);
  label(root, 30, by - 10, 'F₁', { size: 14, color: RED, weight: 700, anchor: 'start' });
  label(root, 30, ty - 10, 'F₂', { size: 14, color: BLUE, weight: 700, anchor: 'start' });
  label(root, c.x + c.r + 6, c.y + 50, lt(L('покойна', 'idle')), { size: 12, color: DIM, anchor: 'start' });
  const actLab = label(root, 0, 0, lt(L('работна φ', 'active φ')), { size: 12, color: ACC, weight: 700, anchor: 'start' });
  const head = label(root, 20, 26, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  const top = Math.min(1.08 * PEAK_P, 15);
  return animated(root, (t) => {
    const u = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI);
    const power = 0.3 + (top - 0.3) * u;
    const s = beltState(D0, power, 1);
    const phi = Math.min(beta, s.active);
    const slips = s.slipSafety < 1;
    active.setAttribute('d', arcPath(aOut + phi, aOut, c.r));
    active.setAttribute('stroke', slips ? RED : ACC);
    const [lx, ly] = P(aOut + phi / 2, c.r + 12);
    actLab.setAttribute('x', String(lx));
    actLab.setAttribute('y', String(ly));
    tight.setAttribute('stroke-width', String(3 + 5 * Math.min(1, s.F1 / 700)));
    slack.setAttribute('stroke-width', String(3 + 5 * Math.min(1, s.F2 / 700)));
    head.textContent = lt(
      slips
        ? L(`${fmt(power, 1)} kW: φ запълва ${fmt(BETA1_DEG, 0)}° – приплъзва`, `${fmt(power, 1)} kW: φ fills ${fmt(BETA1_DEG, 0)}° – it slips`)
        : L(`${fmt(power, 1)} kW: φ = ${fmt((phi * 180) / Math.PI, 0)}° от ${fmt(BETA1_DEG, 0)}°`, `${fmt(power, 1)} kW: φ = ${fmt((phi * 180) / Math.PI, 0)}° of ${fmt(BETA1_DEG, 0)}°`),
    );
    head.setAttribute('fill', slips ? RED : ACC);
  });
}

// ------------------------------------------------------------------ 7. Alignment

const OFF3 = mountedOf(D0, 3, 0, 0, 1);
const MIX = mountedOf(D0, 2, 0.3, 0, 1);

/** Top view of the two pulleys: an offset grows, then an angle; the bar adds them up against 0.5°. */
function alignPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const y0 = 110;
  const xm = 90;
  const xf = 300;
  const W = 34; // pulley width on the page
  const ex = 6; // the offset and the angle drawn this many times larger (on top of the page scale)
  svg('rect', { x: xm - 44, y: y0 - W / 2, width: 88, height: W, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  const fan = svg('rect', { x: xf - 62, y: y0 - W / 2, width: 124, height: W, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  const belt = svg('line', { x1: xm, y1: y0, x2: xf, y2: y0, stroke: BELT, 'stroke-width': 5 }, root);
  svg('line', { x1: 20, y1: y0 - W / 2, x2: 385, y2: y0 - W / 2, stroke: '#d9a400', 'stroke-width': 2 }, root);
  label(root, 22, y0 - W / 2 - 8, lt(L('линия по челото', 'straight edge')), { size: 11, color: '#b08600', anchor: 'start' });
  label(root, xm, y0 + W / 2 + 18, `ø${D1}`, { size: 12, color: DIM });
  label(root, xf, y0 + W / 2 + 18, `ø${D2}`, { size: 12, color: DIM });
  // The bar of the allowed misalignment.
  const bar = { x: 40, y: 220, w: 320, h: 18 };
  const scale = 1.4 * ALLOWED_DEG;
  svg('rect', { x: bar.x, y: bar.y, width: bar.w, height: bar.h, fill: 'var(--line)' }, root);
  const offBar = svg('rect', { x: bar.x, y: bar.y, width: 0, height: bar.h, fill: GREEN }, root);
  const angBar = svg('rect', { x: bar.x, y: bar.y, width: 0, height: bar.h, fill: '#7fd8a6' }, root);
  const limX = bar.x + (ALLOWED_DEG / scale) * bar.w;
  svg('line', { x1: limX, y1: bar.y - 6, x2: limX, y2: bar.y + bar.h + 6, stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '4 3' }, root);
  label(root, limX, bar.y + bar.h + 20, `${fmt(ALLOWED_DEG, 1)}°`, { size: 12, color: RED, weight: 700 });
  const head = label(root, 20, 26, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const u = (t % 8) / 8;
    const off = 2 * Math.min(1, u / 0.4);
    const ang = 0.3 * Math.min(1, Math.max(0, (u - 0.45) / 0.35));
    const m = mountedOf(D0, off, ang, 0, 1);
    const dy = off * ex * 1.2;
    fan.setAttribute('transform', `translate(0 ${dy.toFixed(1)}) rotate(${(-ang * ex * 4).toFixed(2)} ${xf} ${y0})`);
    belt.setAttribute('y2', String(y0 + dy));
    offBar.setAttribute('width', String((m.offsetDeg / scale) * bar.w));
    angBar.setAttribute('x', String(bar.x + (m.offsetDeg / scale) * bar.w));
    angBar.setAttribute('width', String((m.angularDeg / scale) * bar.w));
    const bad = m.use > 1;
    offBar.setAttribute('fill', bad ? RED : GREEN);
    angBar.setAttribute('fill', bad ? '#ff8a6a' : '#7fd8a6');
    head.textContent = lt(
      L(
        `Δ = ${fmt(off, 1)} mm (${fmt(m.offsetDeg, 2)}°) + α = ${fmt(ang, 2)}° = ${fmt(m.totalDeg, 2)}°`,
        `Δ = ${fmt(off, 1)} mm (${fmt(m.offsetDeg, 2)}°) + α = ${fmt(ang, 2)}° = ${fmt(m.totalDeg, 2)}°`,
      ),
    );
    head.setAttribute('fill', bad ? RED : ACC);
  });
}

// ------------------------------------------------------------------ 8. Overload

const FT = failureTorques(D0);
const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Ремъците приплъзват', 'The belts slip'), at: FT.belts, kind: 'function' },
    { label: L('Двигателят спира', 'The motor stalls'), at: FT.motor, kind: 'function' },
    { label: L('Втулката на вентилатора', 'The fan bush slips'), at: FT.bush2, kind: 'function' },
    { label: L('Втулката на двигателя', 'The motor bush slips'), at: FT.bush1, kind: 'function' },
    { label: L('Каналът във вала на вентилатора', 'The keyway in the fan shaft'), at: FT.fanKeyway, kind: 'yield' },
    { label: L('Каналът във вала на двигателя', 'The keyway in the motor shaft'), at: FT.motorKeyway, kind: 'yield' },
    { label: L('Шпонките', 'The keys'), at: Math.min(FT.fanKey, FT.motorKey), kind: 'yield' },
    { label: L('Валовете се усукват', 'The shafts twist'), at: Math.min(FT.fanShaft, FT.motorShaft), kind: 'yield' },
  ],
  nominal: D0.T1,
  max: Math.ceil((1.08 * Math.max(FT.fanShaft, FT.motorShaft)) / 100) * 100,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

// ------------------------------------------------------------------ 9. The life of the belts

const LIFE = (k: number, temp = BELT_LIFE.refTemp): number => fatigueOf(D0, POWER_KW, k, temp).belt.hours;
const K_SLIP = (() => {
  let k = 0.75;
  while (k < 1.5 && beltState(D0, POWER_KW, k).slipSafety < 1) k += 0.005;
  return k;
})();

/** Belt life against the tension (log hours) at 30 and 50 °C, with a point running along it. */
function lifePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 56, r: 380, t: 50, b: 236 };
  const k0 = 0.75;
  const k1 = 2;
  const X = (k: number): number => box.l + ((k - k0) / (k1 - k0)) * (box.r - box.l);
  const Y = (H: number): number => box.b - ((Math.log10(Math.min(1e6, Math.max(10, H))) - 1) / 5) * (box.b - box.t);
  for (let e = 1; e <= 6; e++) {
    svg('line', { x1: box.l, y1: Y(10 ** e), x2: box.r, y2: Y(10 ** e), stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, box.l - 6, Y(10 ** e) + 4, `10${'⁰¹²³⁴⁵⁶'[e]}`, { size: 11, anchor: 'end', color: DIM });
  }
  for (let k = 1; k <= 2.001; k += 0.5) {
    svg('line', { x1: X(k), y1: box.t, x2: X(k), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(k), box.b + 16, fmt(k, 1), { size: 11, color: DIM });
  }
  label(root, box.r, box.b + 32, 'T / T₀', { size: 12, anchor: 'end', weight: 600 });
  label(root, box.l, box.t - 8, lt(L('живот на ремъците, h', 'belt life, h')), { size: 12, anchor: 'start', weight: 600 });
  svg('line', { x1: box.l, y1: Y(BELT_REQUIRED), x2: box.r, y2: Y(BELT_REQUIRED), stroke: RED, 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }, root);
  label(root, box.r - 2, Y(BELT_REQUIRED) - 5, `${fmt(BELT_REQUIRED, 0)} h`, { size: 11, anchor: 'end', color: RED });
  const curve = (temp: number): string => {
    let d = '';
    for (let i = 0; i <= 120; i++) {
      const k = k0 + ((k1 - k0) * i) / 120;
      d += `${i ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(LIFE(k, temp)).toFixed(1)} `;
    }
    return d;
  };
  svg('path', { d: curve(50), fill: 'none', stroke: DIM, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, root);
  label(root, X(1.9), Y(LIFE(1.9, 50)) + 16, '50 °C', { size: 11, anchor: 'middle', color: DIM });
  svg('path', { d: curve(BELT_LIFE.refTemp), fill: 'none', stroke: ACC, 'stroke-width': 2.4 }, root);
  const dot = svg('circle', { cx: 0, cy: 0, r: 5.5, fill: GREEN }, root);
  const head = label(root, box.l, 24, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const u = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI);
    const k = 0.77 + 1.13 * u;
    const H = LIFE(k);
    dot.setAttribute('cx', String(X(k)));
    dot.setAttribute('cy', String(Y(H)));
    const bad = H < BELT_REQUIRED;
    dot.setAttribute('fill', bad ? RED : GREEN);
    head.textContent = lt(
      k < K_SLIP
        ? L(`${fmt(k, 2)}·T₀: приплъзва – ${fmt(H, 0)} h`, `${fmt(k, 2)}·T₀: slips – ${fmt(H, 0)} h`)
        : L(`${fmt(k, 2)}·T₀: ${fmt(H, 0)} h`, `${fmt(k, 2)}·T₀: ${fmt(H, 0)} h`),
    );
    head.setAttribute('fill', bad ? RED : ACC);
  });
}

export const theory: TheoryPage[] = [
  {
    id: 'wedge',
    title: L('Защо клинът държи', 'Why the wedge grips'),
    sentences: [
      L('Ремъкът не носи по дъното на канала, а ==по двете му страни==. Ъгълът на канала е 34–38°.', 'The belt does not bear on the bottom of the groove but ==on its two flanks==. The groove angle is 34–38°.'),
      L(`Силата Q, която натиска ремъка навътре, става по страните N = Q / (2·sin ${SPA.angle(D2) / 2}°) – около **${fmt(1 / (2 * Math.sin((SPA.angle(D2) / 2) * deg)), 1)}·Q** на всяка страна.`, `The force Q pressing the belt in becomes N = Q / (2·sin ${SPA.angle(D2) / 2}°) on the flanks – about **${fmt(1 / (2 * Math.sin((SPA.angle(D2) / 2) * deg)), 1)}·Q** on each side.`),
      L(`Триенето расте със силата: при същото опъване клиновият ремък държи като плосък с μ′ = **${fmt(MU_EFF, 2)}** вместо μ = ${fmt(MU, 2)}.`, `The friction grows with the force: with the same tension a V-belt grips like a flat one with μ′ = **${fmt(MU_EFF, 2)}** instead of μ = ${fmt(MU, 2)}.`),
      L('Кордът стои на неутралния слой – по него е __изчислителната ширина bd__ и изчислителният диаметър на шайбата.', 'The cord lies on the neutral layer – the __datum width bd__ and the datum diameter of the pulley are taken there.'),
    ],
    annotations: {
      caption: L('фиг. 1 – ремък SPA в канала, напречно', 'fig. 1 – an SPA belt in the groove, in section'),
      formulaNote: L('α – ъгъл на канала, μ – триене гума–чугун', 'α – groove angle, μ – rubber on cast iron'),
      sticky: L('Ремъкът не трябва да стига дъното: стигне ли го, клинът престава да работи.', 'The belt must not reach the bottom: once it does, the wedge stops working.'),
    },
    formula: 'μ′ = μ / sin(α/2)',
    illustration: wedgePage,
  },
  {
    id: 'strands',
    title: L('Опънат и отпуснат клон', 'Tight and slack side'),
    sentences: [
      L(`Двигателят навива ==долния клон== на шайбата си и той се опъва до F₁ = ${fmt(D0.forces.F1, 0)} N; горният се отпуска до F₂ = ${fmt(D0.forces.F2, 0)} N.`, `The motor winds ==the lower strand== onto its pulley and it tightens to F₁ = ${fmt(D0.forces.F1, 0)} N; the upper one slackens to F₂ = ${fmt(D0.forces.F2, 0)} N.`),
      L(`Разликата F_u = F₁ − F₂ = **${fmt(D0.forces.Fu, 0)} N** по радиуса ${D1 / 2} mm е моментът на двигателя, разделен между ${D0.z}-та ремъка.`, `The difference F_u = F₁ − F₂ = **${fmt(D0.forces.Fu, 0)} N** times the radius of ${D1 / 2} mm is the motor torque, shared between the ${D0.z} belts.`),
      L(`Колко голяма може да е разликата, казва Ойлер: (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β) = **${fmt(D0.euler, 2)}** на малката шайба с β = ${fmt(BETA1_DEG, 0)}°.`, `How large the difference may be is set by Euler: (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β) = **${fmt(D0.euler, 2)}** on the small pulley with β = ${fmt(BETA1_DEG, 0)}°.`),
      L('Затова отпуснатият клон е горе: като провисне, той __увеличава обхвата__ – а с него и границата.', 'That is why the slack strand is on top: as it sags it __adds to the arc__ – and with it to the limit.'),
    ],
    annotations: {
      caption: L('фиг. 2 – силите в двата клона', 'fig. 2 – the forces in the two strands'),
      formulaNote: L(`F_c = m′·v² = ${fmt(D0.forces.Fc, 1)} N – опъва и двата клона, без да притиска`, `F_c = m′·v² = ${fmt(D0.forces.Fc, 1)} N – pulls both strands without pressing`),
      warning: L('Над границата ремъкът **приплъзва** по цялата шайба: свири, нагрява се и се изглажда.', 'Past the limit the belt **slips** round the whole pulley: it squeals, heats and glazes.'),
    },
    formula: '(F<sub>1</sub> − F<sub>c</sub>) / (F<sub>2</sub> − F<sub>c</sub>) ≤ e<sup>μ′β</sup>',
    illustration: strandsPage,
  },
  {
    id: 'belts',
    title: L('Колко ремъка', 'How many belts'),
    sentences: [
      L(`Предавката се смята за ==изчислителната мощност== P_d = P·Ks = ${fmt(POWER_KW, 1)}·${fmt(KS, 1)} = **${fmt(D0.Pd, 1)} kW**: вентилатор, 16–24 часа на ден.`, `The drive is designed for ==the design power== P_d = P·Ks = ${fmt(POWER_KW, 1)}·${fmt(KS, 1)} = **${fmt(D0.Pd, 1)} kW**: a fan, 16–24 hours a day.`),
      L(`Каталогът дава мощността на един ремък SPA на шайба ø${D1} при ${RPM} min⁻¹: ${fmt(D0.Pbasic, 2)} + ${fmt(D0.Padd, 2)} kW за отношението.`, `The catalogue gives the power of one SPA belt on a ø${D1} pulley at ${RPM} min⁻¹: ${fmt(D0.Pbasic, 2)} + ${fmt(D0.Padd, 2)} kW for the ratio.`),
      L(`Тя се намалява с c₁ = ${fmt(D0.c1, 3)} за обхвата и c₃ = ${fmt(D0.c3, 2)} за късия ремък ${LD} mm: **${fmt(D0.Pbelt, 2)} kW** на ремък.`, `It is reduced by c₁ = ${fmt(D0.c1, 3)} for the arc and c₃ = ${fmt(D0.c3, 2)} for the short ${LD} mm belt: **${fmt(D0.Pbelt, 2)} kW** a belt.`),
      L(`z = ${fmt(D0.zExact, 2)} → __${D0.z} ремъка__. Винаги нагоре – половин ремък не съществува.`, `z = ${fmt(D0.zExact, 2)} → __${D0.z} belts__. Always up – there is no half belt.`),
    ],
    annotations: {
      caption: L('фиг. 3 – от мощността на двигателя до броя ремъци', 'fig. 3 – from the motor power to the number of belts'),
      formulaNote: L('c₁ – обхват, c₃ – дължина на ремъка, Ks – режим', 'c₁ – arc of contact, c₃ – belt length, Ks – duty'),
      sticky: L('По-голяма малка шайба огъва ремъка по-малко – той носи повече и трябват по-малко ремъци.', 'A larger small pulley bends the belt less – it carries more and fewer belts are needed.'),
    },
    formula: 'z = P · K<sub>s</sub> / (P<sub>N</sub> · c<sub>1</sub> · c<sub>3</sub>)',
    illustration: beltsPage,
  },
  {
    id: 'tension',
    title: L('Опъване и проверка', 'Tension and the test'),
    sentences: [
      L(`Всеки ремък се опъва в покой с ==T₀ = ${fmt(D0.forces.T0, 0)} N== – толкова, че при пълен товар опънатият клон да не надхвърли границата на Ойлер.`, `Each belt is tensioned at rest with ==T₀ = ${fmt(D0.forces.T0, 0)} N== – so that at full load the tight strand stays within Euler’s limit.`),
      L(`T₀ не се мери пряко. По средата на клона (${fmt(D0.span, 0)} mm) се натиска с динамометър, докато ремъкът се огъне с **${fmt(D0.deflection, 1)} mm**.`, `T₀ is not measured directly. The middle of the span (${fmt(D0.span, 0)} mm) is pushed with a spring scale until the belt deflects by **${fmt(D0.deflection, 1)} mm**.`),
      L(`Силата трябва да е ${fmt(D0.testMin, 1)}–${fmt(D0.testMax, 1)} N. Новите ремъци се опъват към горната граница: през първия ден __сядат в каналите__.`, `The force must be ${fmt(D0.testMin, 1)}–${fmt(D0.testMax, 1)} N. New belts are tensioned towards the upper limit: during the first day they __seat in the grooves__.`),
      L(`Опъването дърпа двата вала един към друг с **${fmt(D0.forces.shaftMin, 0)}–${fmt(D0.forces.shaftMax, 0)} N** – по тази сила се проверяват лагерите.`, `The tension pulls the two shafts together with **${fmt(D0.forces.shaftMin, 0)}–${fmt(D0.forces.shaftMax, 0)} N** – the bearings are checked against it.`),
    ],
    annotations: {
      caption: L('фиг. 4 – проверка с провисване', 'fig. 4 – the deflection test'),
      formulaNote: L(`Y = ${fmt(SPA.Y, 1)} N за SPA – поправка за коравината на ремъка`, `Y = ${fmt(SPA.Y, 1)} N for SPA – a correction for the belt’s stiffness`),
      warning: L('Прекомерно опъване **не помага** – то товари лагерите и огъва вала на двигателя.', 'Overtensioning **does not help** – it loads the bearings and bends the motor shaft.'),
    },
    formula: 'F = (T<sub>0</sub> + Y) / 16 … (1,5·T<sub>0</sub> + Y) / 16',
    illustration: tensionPage,
  },
  {
    id: 'fan',
    title: L('Шайбата и вентилаторът', 'The pulley and the fan'),
    sentences: [
      L(`Вентилаторът върти с n₂ = ${RPM}·${D1}/${D2}·0,99 = **${fmt(D0.n2, 0)} min⁻¹**. Смяната на шайба е най-евтиният начин да се промени въздухът.`, `The fan turns at n₂ = ${RPM}·${D1}/${D2}·0.99 = **${fmt(D0.n2, 0)} min⁻¹**. Changing a pulley is the cheapest way to change the air.`),
      L('Но вентилаторът е ==кубичен товар==: дебитът расте с n, налягането с n², мощността с **n³**.', 'But a fan is ==a cubic load==: the flow grows with n, the pressure with n², the power with **n³**.'),
      L(`Шайба ø180 вместо ø${D2} – 11 % повече обороти – иска 37 % повече мощност: двигателят от ${fmt(POWER_KW, 1)} kW __прегрява__.`, `A ø180 pulley instead of ø${D2} – 11 % more speed – needs 37 % more power: the ${fmt(POWER_KW, 1)} kW motor __overheats__.`),
      L('След всяка смяна на шайба се проверяват токът на двигателя и броят ремъци.', 'After every pulley change the motor current and the number of belts are checked.'),
    ],
    annotations: {
      caption: L('фиг. 5 – мощност на вентилатора срещу оборотите', 'fig. 5 – fan power against speed'),
      formulaNote: L('законите на подобието за вентилатори и центробежни помпи', 'the affinity laws for fans and centrifugal pumps'),
      sticky: L('По-бавен вентилатор пести енергия по същия закон: 20 % по-малко обороти – почти половината мощност.', 'A slower fan saves energy by the same law: 20 % less speed – almost half the power.'),
    },
    formula: 'P<sub>2</sub> / P<sub>1</sub> = (n<sub>2</sub> / n<sub>1</sub>)<sup>3</sup>',
    illustration: fanPage,
  },
  {
    id: 'creep',
    title: L('Пълзене и работна дъга', 'Creep and the active arc'),
    sentences: [
      L(`Ремъкът е еластичен: на малката шайба влиза с F₁ = ${fmt(RUN.F1, 0)} N, излиза с F₂ = ${fmt(RUN.F2, 0)} N – по пътя ==се скъсява== и пълзи назад по венеца.`, `A belt is elastic: it comes onto the small pulley with F₁ = ${fmt(RUN.F1, 0)} N and leaves with F₂ = ${fmt(RUN.F2, 0)} N – on the way it ==shortens== and creeps back over the rim.`),
      L(`Не по цялата дъга: в **покойната дъга** седи неподвижно, а пълзи и сменя опъването си само в **работната дъга** φ – тук ${fmt((RUN.active * 180) / Math.PI, 0)}° от ${fmt(BETA1_DEG, 0)}°.`, `Not over the whole arc: over the **idle arc** it sits still, and it creeps and changes its tension only over the **active arc** φ – here ${fmt((RUN.active * 180) / Math.PI, 0)}° of ${fmt(BETA1_DEG, 0)}°.`),
      L(`Пълзенето струва около ${fmt(100 * SLIP, 0)} % от оборотите: затова ремъчната предавка няма точно отношение.`, `The creep costs about ${fmt(100 * SLIP, 0)} % of the speed: that is why a belt drive has no exact ratio.`),
      L('С товара работната дъга расте. Когато __запълни цялата дъга__ на малката шайба, пълзенето става приплъзване.', 'The active arc grows with the load. When it __fills the whole arc__ of the small pulley, creep becomes slip.'),
    ],
    annotations: {
      caption: L('фиг. 6 – мощността расте, работната дъга също', 'fig. 6 – the power grows, and so does the active arc'),
      formulaNote: L('същата формула на Ойлер, решена за ъгъла', 'the same Euler formula, solved for the angle'),
      sticky: L('Инструментът **Дъга** в Модел показва опъването на всяко парче ремък.', 'The **Arc** tool in Model shows the tension of every piece of the belt.'),
    },
    formula: 'φ = ln((F<sub>1</sub> − F<sub>c</sub>) / (F<sub>2</sub> − F<sub>c</sub>)) / μ′ ≤ β<sub>1</sub>',
    illustration: creepPage,
  },
  {
    id: 'align',
    title: L('Шайбите в една равнина', 'The pulleys in one plane'),
    sentences: [
      L('Линия, опряна на челото на малката шайба, трябва да допре ==челото на голямата в две точки==.', 'A straight edge laid on the face of the small pulley must touch ==the face of the large one at two points==.'),
      L(`Клиновият ремък понася около **${fmt(ALLOWED_DEG, 1)}°** общо. Отместване Δ се превръща в ъгъл atan(Δ/a): ${fmt(3, 0)} mm на ${fmt(D0.a, 0)} mm са ${fmt(OFF3.offsetDeg, 2)}°.`, `A V-belt takes about **${fmt(ALLOWED_DEG, 1)}°** in all. An offset Δ becomes an angle atan(Δ/a): ${fmt(3, 0)} mm over ${fmt(D0.a, 0)} mm is ${fmt(OFF3.offsetDeg, 2)}°.`),
      L(`Отместването и ъгълът на вала ==се събират==: 2 mm и 0,3° поотделно минават, заедно са ${fmt(MIX.totalDeg, 2)}° – ${fmt(100 * MIX.use, 0)} %.`, `The offset and the angle of the shaft ==add up==: 2 mm and 0.3° pass each alone, together they are ${fmt(MIX.totalDeg, 2)}° – ${fmt(100 * MIX.use, 0)} %.`),
      L('Разминатият ремък влиза в канала встрани, __трие едната си страна__, обръща се и изскача.', 'A misaligned belt enters the groove to one side, __rubs one of its flanks__, turns over and jumps off.'),
    ],
    annotations: {
      caption: L('фиг. 7 – шайбите отгоре; отместването и ъгълът са преувеличени', 'fig. 7 – the pulleys from above; the offset and the angle exaggerated'),
      formulaNote: L('a – междуосие; α – ъгъл между валовете', 'a – centre distance; α – angle between the shafts'),
      warning: L('Сменя се **целият комплект** ремъци: нов до стар носи повечето товар и се износва бързо.', 'The **whole set** of belts is changed: a new one next to old ones carries most of the load and wears fast.'),
    },
    formula: 'atan(Δ / a) + α ≤ 0,5°',
    illustration: alignPage,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(D0.T1, 1)} N·m. Първи поддават ==ремъците== – приплъзват при ${fmt(FT.belts, 0)} N·m, едва ${fmt(FT.belts / D0.T1, 1)} пъти повече.`, `The nominal torque is ${fmt(D0.T1, 1)} N·m. The ==belts== give way first – they slip at ${fmt(FT.belts, 0)} N·m, only ${fmt(FT.belts / D0.T1, 1)} times as much.`),
      L(`Двигателят не дава повече от ${fmt(BREAKDOWN, 1)}·T_N = ${fmt(FT.motor, 0)} N·m. Конусните втулки държат с триене до ${fmt(FT.bush2, 0)} и ${fmt(FT.bush1, 0)} N·m.`, `The motor gives no more than ${fmt(BREAKDOWN, 1)}·T_N = ${fmt(FT.motor, 0)} N·m. The taper bushes grip by friction up to ${fmt(FT.bush2, 0)} and ${fmt(FT.bush1, 0)} N·m.`),
      L('Шпонката във втулката е **резерв**: носи момента едва след като втулката се превърти.', 'The key in a bush is a **reserve**: it carries the torque only after the bush has slipped.'),
      L(`Валовете се усукват чак при около ${fmt(Math.min(FT.fanShaft, FT.motorShaft), 0)} N·m. Предавката е __сама на себе си предпазител__ – докато ремъците не са пренапънати.`, `The shafts twist only at about ${fmt(Math.min(FT.fanShaft, FT.motorShaft), 0)} N·m. The drive is __its own fuse__ – as long as the belts are not over-tensioned.`),
    ],
    annotations: {
      caption: L('фиг. 8 – синьо: спира да работи, оранжево: провлачва се', 'fig. 8 – blue: stops working, orange: yields'),
      formulaNote: L('всички моменти са на вала на двигателя', 'all torques at the motor shaft'),
      warning: L('Пренапънатите ремъци **не приплъзват** – тогава ударът отива в лагерите и валовете.', 'Over-tensioned belts **do not slip** – then the shock goes into the bearings and the shafts.'),
    },
    formula: 'T<sub>grip</sub> = z · F<sub>u,max</sub> · d<sub>1</sub> / 2,  F<sub>u,max</sub> = 2·(T − F<sub>c</sub>)·(e − 1)/(e + 1)',
    illustration: overloadPage,
  },
  {
    id: 'life',
    title: L('Колко живее ремъкът', 'How long a belt lives'),
    sentences: [
      L(`При всяка обиколка ремъкът ==се огъва два пъти==. Най-тежко е там, където опънатият клон завива по малката шайба: F₁ плюс огъването.`, `On every round a belt ==bends twice==. It is hardest where the tight strand turns over the small pulley: F₁ plus the bending.`),
      L(`Животът пада стръмно с тази сила – тук като на ${BELT_LIFE.m}-та степен. Отпуснат ремък **приплъзва и изгаря**, пренапънат **се уморява**.`, `The life falls steeply with that force – here as its ${BELT_LIFE.m}th power. A slack belt **slips and burns**, an over-tight one **tires**.`),
      L(`При T₀ ремъците живеят около ${fmt(LIFE(1), 0)} h, при 1,5·T₀ – ${fmt(LIFE(1.5), 0)} h. Затова опъването на нов комплект се __проверява отново__ след разработването.`, `At T₀ the belts live about ${fmt(LIFE(1), 0)} h, at 1.5·T₀ ${fmt(LIFE(1.5), 0)} h. So the tension of a new set is __checked again__ after the run-in.`),
      L(`Топлината старее гумата: всеки ${BELT_LIFE.halving} °C над ${BELT_LIFE.refTemp} °C разполовяват живота. Предпазителят на ремъците трябва да диша.`, `Heat ages the rubber: every ${BELT_LIFE.halving} °C above ${BELT_LIFE.refTemp} °C halves the life. The belt guard must breathe.`),
    ],
    annotations: {
      caption: L('фиг. 9 – животът според опъването при 30 и 50 °C', 'fig. 9 – the life against the tension at 30 and 50 °C'),
      formulaNote: L('оценка за тенденцията, не каталог', 'an estimate of the trend, not a catalogue'),
      sticky: L('Ремъците са **консуматив**: сменят се по план, а валовете и лагерите остават.', 'Belts are a **consumable**: they are changed on schedule, while the shafts and the bearings stay.'),
    },
    formula: 'H ∝ (F<sub>1</sub> + F<sub>b</sub>)<sup>−11</sup> · 2<sup>−(ϑ − 30)/10</sup>',
    illustration: lifePage,
  },
];
