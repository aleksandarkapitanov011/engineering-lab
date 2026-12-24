/**
 * Notebook pages of the relief valve: the two forces on the poppet, the rate of the spring and its F–s line up to the
 * solid length, the shear stress in the wire, the setting with the adjusting screw, buckling and the seating of the
 * ends, and the p–Q characteristic of the valve. Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { plot } from '../common/plot';
import { springBucklingDeflection, springRate } from '../../core/engineering';
import { AREA, BAR, E_WIRE, G_WIRE, NU_GUIDED, RANGE_BAR, SCREW, SEAT, SPRING, V0, WIRE, cycleAt, flowPoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const DIM = 'var(--text-dim)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const RED = '#d24a3a';
const ORANGE = '#e08a2e';
const STEEL = '#c9d3dd';
const SPRING_INK = '#2f5d93';
const OIL = '#e7b84a';
const bar = (p: number): number => p / BAR;

/** A side view of a coil spring as a zigzag: n active coils between y0 (bottom) and y1 (top), half width w. */
function zigzag(cx: number, y0: number, y1: number, w: number, n = SPRING.nActive): string {
  const pts: string[] = [];
  const steps = 2 * (n + 2);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const y = y0 + (y1 - y0) * u;
    // The two closed end coils lie flat: the first and the last half step stay on the ends.
    const side = i === 0 || i === steps ? 0 : i % 2 ? -1 : 1;
    const x = cx + side * w;
    pts.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join('');
}

// ------------------------------------------------------------------ 1. Two forces on the poppet

function balancePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'rv-b', BLUE);
  arrowDefs(root, 'rv-r', RED);
  arrowDefs(root, 'rv-f', OIL);
  const cx = 110;
  const ySeat = 214;
  const rs = 16;
  // The block: the inlet under the seat and the chamber above it, the outlet to the right.
  const wall = { fill: STEEL, stroke: INK, 'stroke-width': 1.2 };
  svg('path', { d: `M30 ${ySeat} H${cx - rs} V292 H30 Z`, ...wall }, root);
  svg('path', { d: `M${cx + rs} ${ySeat} H200 V292 H${cx + rs} Z`, ...wall }, root);
  svg('path', { d: `M30 ${ySeat} V100 H${cx - 62} V${ySeat} Z`, ...wall }, root);
  svg('path', { d: `M${cx + 62} ${ySeat} V176 H200 V${ySeat} Z M${cx + 62} 100 V146 H200 V100 Z`, ...wall }, root);
  const inlet = svg('rect', { x: cx - rs, y: ySeat, width: 2 * rs, height: 78, fill: OIL, opacity: 0.4 }, root);
  label(root, cx, 286, 'P', { size: 13, weight: 700 });
  label(root, 192, 166, 'T', { size: 13, weight: 700, anchor: 'end' });
  const flow = svg('path', { d: `M${cx + 40} 190 H196`, stroke: OIL, 'stroke-width': 4, fill: 'none', 'marker-end': 'url(#ah-rv-f)' }, root);
  // The moving parts: poppet with its collar and the spring up to the plate under the screw.
  const pop = svg('g', {}, root);
  svg('path', { d: `M${cx - 8} ${ySeat + 12} L${cx + 8} ${ySeat + 12} L${cx + 30} ${ySeat - 10} L${cx - 30} ${ySeat - 10} Z`, fill: '#e3e7ec', stroke: INK, 'stroke-width': 1.4 }, pop);
  svg('rect', { x: cx - 54, y: ySeat - 22, width: 108, height: 12, rx: 2, fill: '#e3e7ec', stroke: INK, 'stroke-width': 1.4 }, pop);
  const yTop = 104;
  svg('rect', { x: cx - 54, y: yTop - 12, width: 108, height: 12, rx: 2, fill: '#e3e7ec', stroke: INK, 'stroke-width': 1.4 }, root);
  svg('rect', { x: cx - 10, y: 40, width: 20, height: yTop - 52, fill: '#7d8791', stroke: INK, 'stroke-width': 1.2 }, root);
  const spring = svg('path', { d: '', fill: 'none', stroke: SPRING_INK, 'stroke-width': 3.2, 'stroke-linejoin': 'round' }, root);
  // The two forces as bars.
  const bx = 238;
  const kF = 130 / 600;
  label(root, bx, 58, lt(L('сили на конуса', 'forces on the poppet')), { size: 12, anchor: 'start', weight: 700 });
  const pA = svg('rect', { x: bx, y: 74, width: 0, height: 18, fill: BLUE, rx: 2 }, root);
  const fS = svg('rect', { x: bx, y: 118, width: V0.F1 * kF, height: 18, fill: RED, rx: 2 }, root);
  const tPA = label(root, bx, 108, '', { size: 11.5, anchor: 'start', color: BLUE, weight: 600 });
  const tFS = label(root, bx, 152, '', { size: 11.5, anchor: 'start', color: RED, weight: 600 });
  svg('line', { x1: bx + V0.F1 * kF, y1: 66, x2: bx + V0.F1 * kF, y2: 142, stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '3 3' }, root);
  const pText = label(root, bx, 196, '', { size: 20, anchor: 'start', weight: 700 });
  const state = label(root, bx, 222, '', { size: 13, anchor: 'start', weight: 700 });
  label(root, bx, 248, `A = ${fmt(AREA, 1)} mm²`, { size: 11.5, anchor: 'start', color: DIM });
  label(root, bx, 264, `ø${SEAT.d} mm`, { size: 11.5, anchor: 'start', color: DIM });
  // Up and down arrows on the cone.
  const up = svg('line', { x1: cx, y1: 270, x2: cx, y2: 236, stroke: BLUE, 'stroke-width': 3, 'marker-end': 'url(#ah-rv-b)' }, root);
  svg('line', { x1: cx + 36, y1: yTop + 6, x2: cx + 36, y2: yTop + 38, stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-rv-r)' }, root);
  return animated(root, (t) => {
    const c = cycleAt(t / 6);
    const k = c.lift / V0.lift;
    const dy = -10 * k;
    pop.setAttribute('transform', `translate(0 ${dy.toFixed(1)})`);
    spring.setAttribute('d', zigzag(cx, ySeat - 22 + dy, yTop, 44));
    const F = V0.F1 + V0.R * c.lift;
    pA.setAttribute('width', (c.p * AREA * kF).toFixed(1));
    fS.setAttribute('width', (F * kF).toFixed(1));
    tPA.textContent = `p·A = ${fmt(c.p * AREA, 0)} N`;
    tFS.textContent = `${lt(L('пружина', 'spring'))} F = ${fmt(F, 0)} N`;
    pText.textContent = `p = ${fmt(bar(c.p), 1)} bar`;
    state.textContent = lt(k > 0.02 ? L('отворен → T', 'open → T') : L('затворен', 'shut'));
    state.setAttribute('fill', k > 0.02 ? ORANGE : GREEN);
    inlet.setAttribute('opacity', (0.2 + 0.6 * (c.p / V0.pFull)).toFixed(2));
    flow.setAttribute('opacity', k.toFixed(2));
    up.setAttribute('y1', (236 + 34 * (c.p / V0.pFull)).toFixed(1));
  });
}

// ------------------------------------------------------------------ 2. Rate and the F–s line

function ratePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const sc = SPRING.L0 - V0.Lc;
  const sn = SPRING.L0 - V0.Lc - V0.Sa;
  const pl = plot(root, { x: 62, y: 34, w: 300, h: 210, x0: 0, x1: 40, y0: 0, y1: 900 }, { xTicks: [0, 10, 20, 30, 40], yTicks: [0, 300, 600, 900], xName: 's, mm', yName: 'F, N', id: 'rv-rate' });
  svg('rect', { x: pl.X(sn), y: pl.Y(900), width: pl.X(sc) - pl.X(sn), height: pl.Y(0) - pl.Y(900), fill: RED, opacity: 0.12 }, pl.g);
  pl.line([[0, 0], [sc, V0.R * sc]], SPRING_INK, { width: 3 });
  pl.line([[sc, V0.R * sc], [sc, 900]], RED, { width: 2, dash: '5 4' });
  pl.text(sc, 860, lt(L('блок', 'solid')), { color: RED, anchor: 'end', dx: -4, size: 11.5 });
  pl.text(sn, 160, `Lc + Sa`, { color: RED, anchor: 'end', dx: -4, size: 11 });
  pl.dot(V0.s1, V0.F1, GREEN, 5);
  pl.text(V0.s1, V0.F1, `F₁ = ${fmt(V0.F1, 0)} N`, { color: GREEN, anchor: 'end', dx: -8, dy: -6, size: 11.5 });
  const dot = pl.dot(0, 0, ACC, 5);
  const t1 = label(root, 96, 58, '', { size: 12, anchor: 'start', weight: 700, color: ACC });
  label(root, 362, 30, `R = ${fmt(V0.R, 1)} N/mm`, { size: 12, anchor: 'end', weight: 700, color: SPRING_INK });
  return animated(root, (t) => {
    const u = Math.min(1, (t % 6) / 4);
    const s = sc * u;
    dot.setAttribute('cx', pl.X(s).toFixed(1));
    dot.setAttribute('cy', pl.Y(V0.R * s).toFixed(1));
    t1.textContent = `s = ${fmt(s, 1)} mm → L = ${fmt(SPRING.L0 - s, 1)} mm`;
  });
}

// ------------------------------------------------------------------ 3. Stress in the wire

function stressPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  // The cut of the wire with the stress growing towards the inside of the coil (the spring axis to the left).
  const defs = svg('defs', {}, root);
  const grad = svg('linearGradient', { id: 'rv-tau', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  svg('stop', { offset: '0', 'stop-color': RED }, grad);
  svg('stop', { offset: '0.5', 'stop-color': '#f6e3a8' }, grad);
  svg('stop', { offset: '1', 'stop-color': ORANGE }, grad);
  const cx = 104;
  const cy = 140;
  const r = 66;
  svg('circle', { cx, cy, r, fill: 'url(#rv-tau)', stroke: INK, 'stroke-width': 1.6 }, root);
  svg('circle', { cx, cy, r: 3, fill: INK }, root);
  label(root, cx, cy + r + 22, lt(L(`сечение на телта ø${WIRE.d}`, `cut of the ø${WIRE.d} wire`)), { size: 12 });
  label(root, cx - r - 4, cy - r - 8, lt(L('← ос на пружината', '← spring axis')), { size: 11.5, anchor: 'start', color: DIM });
  label(root, cx - r + 8, cy + 4, lt(L('вътре', 'inside')), { size: 11, anchor: 'start', color: '#fff', weight: 700 });
  label(root, cx + r - 8, cy + 4, lt(L('вън', 'out')), { size: 11, anchor: 'end', weight: 700 });
  // The bars: static τ at the setting, at full flow, at solid, against the allowed 0.5·Rm.
  const bx = 214;
  const k = 150 / 1000;
  const rows: { name: string; v: number; c: string }[] = [
    { name: 'τ₁', v: V0.tau1, c: BLUE },
    { name: 'τ₁k', v: V0.tau1k, c: ORANGE },
    { name: 'τc', v: V0.tauC, c: RED },
  ];
  const bars = rows.map((row, i) => {
    const y = 60 + i * 52;
    label(root, bx - 6, y + 15, row.name, { size: 13, anchor: 'end', weight: 700 });
    const b = svg('rect', { x: bx, y, width: 0, height: 22, fill: row.c, rx: 2, opacity: 0.88 }, root);
    const t = label(root, bx + 4, y + 38, '', { size: 11.5, anchor: 'start', color: DIM });
    return { row, b, t };
  });
  svg('line', { x1: bx + V0.allow * k, y1: 44, x2: bx + V0.allow * k, y2: 214, stroke: GREEN, 'stroke-width': 2.4 }, root);
  label(root, bx + V0.allow * k, 38, `0,5·Rm = ${fmt(V0.allow, 0)}`, { size: 11.5, color: GREEN, weight: 700, anchor: 'end' });
  label(root, bx, 248, `k = ${fmt(V0.k, 3)}  (w = ${fmt(V0.w, 2)})`, { size: 12, anchor: 'start' });
  return animated(root, (t) => {
    const u = Math.min(1, (t % 6) / 2.5);
    for (const b of bars) {
      b.b.setAttribute('width', (b.row.v * k * u).toFixed(1));
      b.t.textContent = `${fmt(b.row.v * u, 0)} MPa`;
    }
  });
}

// ------------------------------------------------------------------ 4. Setting with the screw

function settingPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const nMax = 26;
  const pl = plot(root, { x: 58, y: 34, w: 300, h: 210, x0: 0, x1: nMax, y0: 0, y1: 180 }, { xTicks: [0, 5, 10, 15, 20, 25], yTicks: [0, 60, 120, 180], xName: lt(L('обороти', 'turns')), yName: 'p, bar', id: 'rv-set' });
  const nSolid = (SPRING.L0 - V0.Lc) / SCREW.pitch;
  svg('rect', { x: pl.X(0), y: pl.Y(RANGE_BAR[1]), width: pl.X(nMax) - pl.X(0), height: pl.Y(RANGE_BAR[0]) - pl.Y(RANGE_BAR[1]), fill: GREEN, opacity: 0.09 }, pl.g);
  pl.text(0.4, RANGE_BAR[0] + 6, lt(L(`обхват ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar`, `range ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar`)), { color: GREEN, size: 11 });
  pl.line([[0, 0], [nSolid, bar(V0.pSolid)]], SPRING_INK, { width: 3 });
  pl.line([[0, V0.pGapLimit], [nMax, V0.pGapLimit]], ORANGE, { width: 1.8, dash: '5 4' });
  pl.text(nMax, V0.pGapLimit, lt(L('хлабини < Sa', 'gaps < Sa')), { color: ORANGE, anchor: 'end', dy: -5, size: 11 });
  pl.line([[0, bar(V0.pSolid)], [nMax, bar(V0.pSolid)]], RED, { width: 1.8, dash: '5 4' });
  pl.text(nMax, bar(V0.pSolid), lt(L('блок', 'solid')), { color: RED, anchor: 'end', dy: -5, size: 11 });
  pl.dot(V0.turns, V0.cfg.setBar, GREEN, 5);
  const dot = pl.dot(0, 0, ACC, 5);
  const t1 = label(root, 350, 206, '', { size: 12, anchor: 'end', weight: 700, color: ACC });
  label(root, 350, 226, lt(L(`${fmt(V0.barPerTurn, 1)} bar на оборот`, `${fmt(V0.barPerTurn, 1)} bar a turn`)), { size: 11.5, anchor: 'end', color: SPRING_INK, weight: 700 });
  return animated(root, (t) => {
    const n = Math.min(V0.turns, ((t % 7) / 4.5) * V0.turns);
    dot.setAttribute('cx', pl.X(n).toFixed(1));
    dot.setAttribute('cy', pl.Y(n * V0.barPerTurn).toFixed(1));
    t1.textContent = `${fmt(n, 1)} × ${fmt(SCREW.pitch, 1)} mm → ${fmt(n * V0.barPerTurn, 0)} bar`;
  });
}

// ------------------------------------------------------------------ 5. Buckling and the ends

function bucklePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const yBase = 250;
  const kS = 2.6; // px per mm
  const cases = [
    { nu: NU_GUIDED, x: 70, name: L('водени, успоредни', 'guided, square') },
    { nu: 1, x: 200, name: L('на сфери', 'on balls') },
    { nu: 2, x: 330, name: L('единият свободен', 'one end free') },
  ].map((c) => ({ ...c, sK: springBucklingDeflection(SPRING, E_WIRE, c.nu) }));
  const items = cases.map((c) => {
    svg('rect', { x: c.x - 42, y: yBase, width: 84, height: 8, fill: STEEL, stroke: INK, 'stroke-width': 1 }, root);
    if (c.nu === NU_GUIDED) svg('rect', { x: c.x - 9, y: yBase - 10, width: 18, height: 10, fill: STEEL, stroke: INK, 'stroke-width': 1 }, root);
    if (c.nu === 1) svg('circle', { cx: c.x, cy: yBase - 4, r: 5, fill: INK }, root);
    const top = svg('g', {}, root);
    svg('rect', { x: -36, y: -8, width: 72, height: 8, fill: STEEL, stroke: INK, 'stroke-width': 1 }, top);
    if (c.nu === NU_GUIDED) svg('rect', { x: -9, y: 0, width: 18, height: 10, fill: STEEL, stroke: INK, 'stroke-width': 1 }, top);
    if (c.nu === 1) svg('circle', { cx: 0, cy: -4, r: 5, fill: INK }, top);
    const path = svg('path', { d: '', fill: 'none', stroke: SPRING_INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, root);
    label(root, c.x, 284, `ν = ${fmt(c.nu, 1)}`, { size: 12.5, weight: 700 });
    label(root, c.x, 40, lt(c.name), { size: 11.5, color: DIM });
    const sKText = Number.isFinite(c.sK) ? `s_K = ${fmt(c.sK, 1)} mm` : lt(L('не се изкълчва', 'never buckles'));
    label(root, c.x, 56, sKText, { size: 11.5, weight: 700, color: Number.isFinite(c.sK) && c.sK < V0.s1 ? RED : GREEN });
    return { c, top, path };
  });
  const sText = label(root, 200, 20, '', { size: 12.5, weight: 700, color: ACC });
  return animated(root, (t) => {
    const s = Math.min(V0.s1, ((t % 7) / 4.5) * V0.s1);
    const Lnow = SPRING.L0 - s;
    sText.textContent = `s = ${fmt(s, 1)} mm`;
    for (const it of items) {
      const over = Number.isFinite(it.c.sK) ? Math.max(0, s - it.c.sK) : 0;
      const bow = Math.min(26, over * 3);
      const yTop = yBase - 10 - Lnow * kS;
      // A free top end swings out with the bow; a guided one stays on the axis.
      const dx = it.c.nu === 2 ? bow * 0.8 : 0;
      it.top.setAttribute('transform', `translate(${(it.c.x + dx).toFixed(1)} ${yTop.toFixed(1)})${it.c.nu === 2 ? ` rotate(${(bow * 0.5).toFixed(1)})` : ''}`);
      const w = 22;
      const y0 = yBase - (it.c.nu === NU_GUIDED ? 10 : 0);
      const pts: string[] = [];
      const steps = 2 * (SPRING.nActive + 2);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const y = y0 + (yTop - y0) * u;
        const side = i === 0 || i === steps ? 0 : i % 2 ? -1 : 1;
        const shift = it.c.nu === 2 ? dx * u * u : bow * Math.sin(Math.PI * u);
        pts.push(`${i ? 'L' : 'M'}${(it.c.x + side * w + shift).toFixed(1)} ${y.toFixed(1)}`);
      }
      it.path.setAttribute('d', pts.join(''));
      it.path.setAttribute('stroke', over > 0 ? RED : SPRING_INK);
    }
  });
}

// ------------------------------------------------------------------ 6. The p–Q characteristic

function characteristicPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const qMax = 35;
  const p0 = V0.cfg.setBar;
  const pl = plot(root, { x: 62, y: 34, w: 296, h: 206, x0: 0, x1: qMax, y0: p0 - 1, y1: p0 + 3 }, { xTicks: [0, 10, 20, 30], yTicks: [p0 - 1, p0, p0 + 1, p0 + 2, p0 + 3], xName: 'Q, l/min', yName: 'p, bar', id: 'rv-pq' });
  const stiff = springRate({ ...SPRING, d: 4.5 });
  const curve = (rate: number): [number, number][] =>
    Array.from({ length: 36 }, (_, i) => (i / 35) * qMax).map((q) => [q, bar(flowPoint(q, V0.F1, rate).p)] as [number, number]);
  pl.line(curve(stiff), ORANGE, { width: 2, dash: '6 4' });
  pl.text(qMax, bar(flowPoint(qMax, V0.F1, stiff).p), lt(L(`d = 4,5: R = ${fmt(stiff, 1)}`, `d = 4.5: R = ${fmt(stiff, 1)}`)), { color: ORANGE, anchor: 'end', dy: -8, size: 11 });
  pl.line(curve(V0.R), SPRING_INK, { width: 3 });
  pl.line([[V0.cfg.flow, p0 - 1], [V0.cfg.flow, p0 + 3]], DIM, { width: 1, dash: '3 3' });
  pl.dot(V0.cfg.flow, bar(V0.pFull), SPRING_INK, 5);
  pl.text(V0.cfg.flow, bar(V0.pFull), `${fmt(bar(V0.pFull), 2)} bar`, { color: SPRING_INK, anchor: 'start', dx: 6, dy: 20, size: 11.5 });
  const dot = pl.dot(0, p0, ACC, 5);
  const t1 = label(root, 96, 58, '', { size: 12, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const q = Math.min(V0.cfg.flow, ((t % 7) / 4.5) * V0.cfg.flow);
    const fp = flowPoint(q, V0.F1, V0.R);
    dot.setAttribute('cx', pl.X(q).toFixed(1));
    dot.setAttribute('cy', pl.Y(bar(fp.p)).toFixed(1));
    t1.textContent = `Q = ${fmt(q, 0)} l/min → h = ${fmt(fp.lift, 3)} mm`;
  });
}

const pct = (x: number): string => fmt(100 * x, 1);

export const theory: TheoryPage[] = [
  {
    id: 'balance',
    title: L('Две сили на конуса', 'Two forces on the poppet'),
    sentences: [
      L(`Отдолу маслото натиска площта на седлото: F = p·A. При седло ø${SEAT.d} площта е A = ${fmt(AREA, 1)} mm².`, `From below the oil pushes on the area of the seat: F = p·A. With a ø${SEAT.d} seat the area is A = ${fmt(AREA, 1)} mm².`),
      L(`Отгоре натиска пружината с F₁ = ${fmt(V0.F1, 0)} N. Докато p·A < F₁, конусът стои на седлото – клапанът е ==затворен==.`, `From above the spring pushes with F₁ = ${fmt(V0.F1, 0)} N. While p·A < F₁ the poppet stays on its seat – the valve is ==shut==.`),
      L(`При p = F₁ / A = ${V0.cfg.setBar} bar двете сили се изравняват – това е **настройката**. Над нея конусът се вдига и маслото минава към резервоара.`, `At p = F₁ / A = ${V0.cfg.setBar} bar the two forces are equal – that is the **setting**. Above it the poppet lifts and the oil goes to the tank.`),
      L(`За да мине целият дебит ${V0.cfg.flow} l/min, конусът се вдига само с __${fmt(V0.lift, 2)} mm__.`, `To pass the whole flow of ${V0.cfg.flow} L/min the poppet lifts only __${fmt(V0.lift, 2)} mm__.`),
    ],
    annotations: {
      caption: L('фиг. 1 – налягането расте, клапанът отваря (ходът е преувеличен)', 'fig. 1 – the pressure builds, the valve opens (the lift is exaggerated)'),
      formulaNote: L('1 bar = 0,1 MPa = 0,1 N/mm²', '1 bar = 0.1 MPa = 0.1 N/mm²'),
      sticky: L('Предпазният клапан пази помпата, маркучите и цилиндрите от налягане над настройката.', 'The relief valve guards the pump, the hoses and the cylinders from any pressure above the setting.'),
    },
    formula: 'p<sub>set</sub> = F<sub>1</sub> / A,  A = π·d<sub>s</sub>² / 4',
    illustration: balancePage,
  },
  {
    id: 'rate',
    title: L('Коравина на пружината', 'Rate of the spring'),
    sentences: [
      L(`Пружината е навита тел: при натиск телта се ==усуква==. Затова в коравината влиза модулът на хлъзгане G = ${fmt(G_WIRE, 0)} MPa.`, `A spring is coiled wire: under load the wire is ==twisted==. That is why the shear modulus G = ${fmt(G_WIRE, 0)} MPa is in the rate.`),
      L(`R = G·d⁴ / (8·D³·n) = ${fmt(V0.R, 1)} N/mm: всеки милиметър сгъстяване добавя ${fmt(V0.R, 1)} N.`, `R = G·d⁴ / (8·D³·n) = ${fmt(V0.R, 1)} N/mm: every millimetre of squeeze adds ${fmt(V0.R, 1)} N.`),
      L('**d** е на четвърта степен: тел ø4,5 вместо ø4 дава 1,6 пъти по-корава пружина. **D** е на трета: по-широката пружина е по-мека.', '**d** is to the fourth power: ø4.5 wire instead of ø4 gives a spring 1.6 times stiffer. **D** is cubed: a wider spring is softer.'),
      L(`За F₁ пружината се сгъстява с s₁ = F₁ / R = ${fmt(V0.s1, 1)} mm: от L₀ = ${SPRING.L0} до L₁ = ${fmt(V0.L1, 1)} mm.`, `For F₁ the spring is squeezed s₁ = F₁ / R = ${fmt(V0.s1, 1)} mm: from L₀ = ${SPRING.L0} to L₁ = ${fmt(V0.L1, 1)} mm.`),
    ],
    annotations: {
      caption: L('фиг. 2 – правата F(s) до блоковата дължина', 'fig. 2 – the F(s) line up to the solid length'),
      formulaNote: L(`n = ${SPRING.nActive} – само работните навивки, без двете крайни`, `n = ${SPRING.nActive} – the active coils only, not the two end coils`),
      warning: L(`Между навивките трябва да остане сума от хлабини Sa ≥ ${fmt(V0.Sa, 2)} mm: под L = Lc + Sa коравината **расте**.`, `A sum of gaps Sa ≥ ${fmt(V0.Sa, 2)} mm must stay between the coils: below L = Lc + Sa the rate **climbs**.`),
    },
    formula: 'R = G·d<sup>4</sup> / (8·D<sup>3</sup>·n),  F = R·s',
    illustration: ratePage,
  },
  {
    id: 'stress',
    title: L('Напрежение в телта', 'Stress in the wire'),
    sentences: [
      L('Силата F на рамо D/2 усуква телта с момент T = F·D/2. Тангенциалното напрежение на повърхността е τ = 8·F·D / (π·d³).', 'The force F on a lever of D/2 twists the wire with a torque T = F·D/2. The shear stress at its surface is τ = 8·F·D / (π·d³).'),
      L(`Отвътре на навивката телта е по-къса и огъната – там напрежението е ==най-голямо==. Коефициентът на Бергщрасер k = (w + 0,5) / (w − 0,75) = ${fmt(V0.k, 3)} го отчита.`, `On the inside of the coil the wire is shorter and curved – the stress is ==highest== there. The Bergsträsser factor k = (w + 0.5) / (w − 0.75) = ${fmt(V0.k, 3)} accounts for it.`),
      L(`При настройката τ₁ = ${fmt(V0.tau1, 0)} MPa, а върхът τ₁k = ${fmt(V0.tau1k, 0)} MPa. Тел ${WIRE.grade} ø${WIRE.d} има Rm ≥ ${WIRE.Rm} MPa и статично допуска 0,5·Rm = ${fmt(V0.allow, 0)} MPa.`, `At the setting τ₁ = ${fmt(V0.tau1, 0)} MPa, with the peak τ₁k = ${fmt(V0.tau1k, 0)} MPa. ${WIRE.grade} wire ø${WIRE.d} has Rm ≥ ${WIRE.Rm} MPa and takes 0.5·Rm = ${fmt(V0.allow, 0)} MPa static.`),
      L(`Дори на блок τc = ${fmt(V0.tauC, 0)} MPa < ${fmt(V0.allow, 0)} MPa: пружината е **блокоустойчива** – не „сяда“, ако винтът се завие докрай.`, `Even solid τc = ${fmt(V0.tauC, 0)} MPa < ${fmt(V0.allow, 0)} MPa: the spring is **solid-safe** – it does not set if the screw is turned all the way in.`),
    ],
    annotations: {
      caption: L('фиг. 3 – напрежението расте към вътрешността на навивката', 'fig. 3 – the stress grows towards the inside of the coil'),
      formulaNote: L('статично – τ без k; при умора – τk с k (EN 13906-1)', 'static – τ without k; for fatigue – τk with k (EN 13906-1)'),
      sticky: L(`Rm пада с дебелината на телта: ø3,6 – ${1770} MPa, ø5 – ${1660} MPa (EN 10270-1, DH).`, `Rm falls with the size of the wire: ø3.6 – ${1770} MPa, ø5 – ${1660} MPa (EN 10270-1, DH).`),
    },
    formula: 'τ = 8·F·D / (π·d<sup>3</sup>),  τ<sub>k</sub> = k·τ,  k = (w + 0,5) / (w − 0,75)',
    illustration: stressPage,
  },
  {
    id: 'setting',
    title: L('Настройка с винта', 'Setting with the screw'),
    sentences: [
      L(`Винтът M${SCREW.d}×${fmt(SCREW.pitch, 1)} влиза с ${fmt(SCREW.pitch, 1)} mm на оборот. Пружината се сгъстява толкова, а силата ѝ расте с R·${fmt(SCREW.pitch, 1)} = ${fmt(V0.R * SCREW.pitch, 0)} N.`, `The M${SCREW.d}×${fmt(SCREW.pitch, 1)} screw goes in ${fmt(SCREW.pitch, 1)} mm a turn. The spring is squeezed as much and its force grows by R·${fmt(SCREW.pitch, 1)} = ${fmt(V0.R * SCREW.pitch, 0)} N.`),
      L(`Разделено на площта на седлото, всеки оборот вдига настройката с ==${fmt(V0.barPerTurn, 1)} bar==. От свободна пружина до ${V0.cfg.setBar} bar са ${fmt(V0.turns, 1)} оборота.`, `Divided by the area of the seat, every turn raises the setting by ==${fmt(V0.barPerTurn, 1)} bar==. From a free spring to ${V0.cfg.setBar} bar it takes ${fmt(V0.turns, 1)} turns.`),
      L(`Обхватът на капака е ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar. Над ${fmt(V0.pGapLimit, 0)} bar хлабините стават по-малки от Sa, а при ${fmt(bar(V0.pSolid), 0)} bar пружината е на блок.`, `The bonnet covers ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar. Above ${fmt(V0.pGapLimit, 0)} bar the gaps get smaller than Sa, and at ${fmt(bar(V0.pSolid), 0)} bar the spring is solid.`),
      L('Настройва се **по манометър**, после контрагайката заключва винта.', 'The setting is made **by a gauge**, then the lock nut locks the screw.'),
    ],
    annotations: {
      caption: L('фиг. 4 – настройката расте с оборотите на винта', 'fig. 4 – the setting grows with the turns of the screw'),
      formulaNote: L('P_h – стъпка на резбата, N – обороти', 'P_h – pitch of the thread, N – turns'),
      warning: L('Винт, завит докрай, слага пружината на блок: клапанът **не може да отвори** напълно и вече не пази.', 'A screw turned all the way in puts the spring solid: the valve **cannot open** fully and no longer protects.'),
    },
    formula: 'Δp = R · P<sub>h</sub> · N / A',
    illustration: settingPage,
  },
  {
    id: 'buckling',
    title: L('Изкълчване', 'Buckling'),
    sentences: [
      L('Дълга тънка пружина под натиск може да се ==изкълчи== встрани като прът. Решава стройността L₀ / D и как са водени краищата.', 'A long slender spring under load can ==buckle== sideways like a strut. What decides is the slenderness L₀ / D and how the ends are held.'),
      L('EN 13906-1 дава коефициент ν: 0,5 – двата края водени и успоредни; 1 – двата края на сфера; 2 – единият край свободен.', 'EN 13906-1 gives a seating coefficient ν: 0.5 – both ends guided and square; 1 – both ends on balls; 2 – one end free.'),
      L(`Тук L₀ / D = ${fmt(SPRING.L0 / SPRING.D, 1)}. При ν = 0,5 пружината не се изкълчва изобщо; при ν = 1 – след s = ${fmt(V0.buckleBalls, 1)} mm; при ν = 2 – още при __${fmt(V0.buckleFree, 1)} mm__.`, `Here L₀ / D = ${fmt(SPRING.L0 / SPRING.D, 1)}. At ν = 0.5 the spring never buckles; at ν = 1 – after s = ${fmt(V0.buckleBalls, 1)} mm; at ν = 2 – already at __${fmt(V0.buckleFree, 1)} mm__.`),
      L('В клапана двата края стоят на шийки, а шайбата се води в отвора на капака: ν = 0,5 и пружината остава права.', 'In the valve both ends sit on spigots and the plate is guided in the bore of the bonnet: ν = 0.5 and the spring stays straight.'),
    ],
    annotations: {
      caption: L(`фиг. 5 – трите пружини се сгъстяват до s₁ = ${fmt(V0.s1, 1)} mm`, `fig. 5 – the three springs are squeezed to s₁ = ${fmt(V0.s1, 1)} mm`),
      formulaNote: L(`G / E = ${fmt(G_WIRE / E_WIRE, 3)} за пружинна стомана`, `G / E = ${fmt(G_WIRE / E_WIRE, 3)} for spring steel`),
      sticky: L('Пружина, която може да се изкълчи, се слага на дорник или в гилза – и се смазва, защото се търка.', 'A spring that could buckle is put on a mandrel or in a sleeve – and greased, because it rubs.'),
    },
    formula: 's<sub>K</sub> = L<sub>0</sub>·0,5/(1 − G/E)·[1 − √(1 − (1 − G/E)/(0,5 + G/E)·(π·D/(ν·L<sub>0</sub>))²)]',
    illustration: bucklePage,
  },
  {
    id: 'characteristic',
    title: L('Характеристика p–Q', 'The p–Q characteristic'),
    sentences: [
      L('Колкото повече масло минава, толкова повече се вдига конусът – и толкова повече се сгъстява пружината. Затова налягането леко ==расте== с дебита.', 'The more oil passes, the more the poppet lifts – and the more the spring is squeezed. So the pressure ==rises== a little with the flow.'),
      L(`Тук от ${V0.cfg.setBar} bar при отваряне до ${fmt(bar(V0.pFull), 2)} bar при ${V0.cfg.flow} l/min – само ${pct(V0.override)} %. По-корава пружина дава по-стръмна линия.`, `Here from ${V0.cfg.setBar} bar at opening to ${fmt(bar(V0.pFull), 2)} bar at ${V0.cfg.flow} L/min – only ${pct(V0.override)} %. A stiffer spring gives a steeper line.`),
      L(`Мощността на дебита през клапана става на топлина: P = p·Q = ${fmt(V0.heatKw, 1)} kW – маслото се грее, ако клапанът прелива дълго.`, `The power of the flow over the valve becomes heat: P = p·Q = ${fmt(V0.heatKw, 1)} kW – the oil warms up if the valve spills for long.`),
      L('Струята в процепа също дърпа конуса (сила на потока). Тук тя е пренебрегната: в истинския клапан наклонът е **по-голям**.', 'The jet in the gap pulls on the poppet too (the flow force). It is left out here: in a real valve the slope is **larger**.'),
    ],
    annotations: {
      caption: L('фиг. 6 – налягане пред клапана според дебита', 'fig. 6 – pressure before the valve against the flow'),
      formulaNote: L(`C_d = 0,7, ρ = 870 kg/m³, конус ${2 * SEAT.halfAngle}°`, `C_d = 0.7, ρ = 870 kg/m³, ${2 * SEAT.halfAngle}° cone`),
      sticky: L(`Собствена честота на пружината ≈ ${fmt(V0.surge, 0)} Hz: пулсациите на помпата трябва да са далеч от нея.`, `Natural frequency of the spring ≈ ${fmt(V0.surge, 0)} Hz: the pump’s pulsation must stay well away from it.`),
    },
    formula: 'Q = C<sub>d</sub>·π·d<sub>s</sub>·h·sin α·√(2Δp / ρ)',
    illustration: characteristicPage,
  },
];
