/**
 * Notebook pages of the bearing arrangement: the loads of the overhung pinion on the two bearings, the equivalent
 * load of the ball bearing as the axial force grows, the life of the two bearings against the load, and the
 * locating and the floating bearing when the shaft warms up. Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { bearingL10h, deepGrooveLoad, reliabilityFactor } from '../../core/engineering';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { plot, setLine } from '../common/plot';
import { cyclesText } from '../common/study';
import { ladderIllustration, wohlerIllustration } from '../common/studyPages';
import { BETA_SHOULDER, C45, SHAFT_K, SHAFT_ND, fatigueOf } from './fatigue';
import { failureTorques } from './overload';
import { BEARING_A, BEARING_B, DELTA_T, J0, LIFE_TARGET, OVERHANG, PINION, RPM, SPAN, analyse, DEFAULT_CONFIG } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const DIM = 'var(--text-dim)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const RED = '#d24a3a';
const SHAFT = '#c9d3dd';
const GEAR = '#d8a85c';
const HOUSE = '#8aa0b6';

/** Bearing B as a second ball bearing 6208 instead of the roller bearing: the case the lesson warns about. */
const BALL_B = analyse({ ...DEFAULT_CONFIG, bearingB: 'ball' });

/** A support triangle under a bearing, its tip on the shaft axis. */
const support = (root: Element, x: number, y: number): void => {
  svg('path', { d: `M${x} ${y} L${x - 10} ${y + 16} L${x + 10} ${y + 16} Z`, fill: 'none', stroke: INK, 'stroke-width': 1.5 }, root);
  for (let i = -10; i < 10; i += 5) svg('line', { x1: x + i, y1: y + 22, x2: x + i + 5, y2: y + 16, stroke: INK, 'stroke-width': 1 }, root);
};

// ------------------------------------------------------------------ 1. Loads on the bearings

function loadsPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'bl', ACC);
  arrowDefs(root, 'bb', BLUE);
  arrowDefs(root, 'bg', GREEN);
  const k = 1.75; // px per mm
  const xA = 60;
  const xB = xA + SPAN * k;
  const xG = xB + OVERHANG * k;
  const y = 140;
  svg('rect', { x: 26, y: y - 7, width: xG + 30 - 26, height: 14, rx: 3, fill: SHAFT, stroke: INK, 'stroke-width': 1.4 }, root);
  svg('rect', { x: xG - 14, y: y - 38, width: 28, height: 76, rx: 2, fill: GEAR, stroke: INK, 'stroke-width': 1.4 }, root);
  for (let i = -2; i <= 2; i++) svg('line', { x1: xG - 12, y1: y - 22 + i * 12 + 6, x2: xG + 12, y2: y - 22 + i * 12 - 4, stroke: INK, 'stroke-width': 0.8 }, root);
  svg('line', { x1: 18, y1: y, x2: xG + 40, y2: y, stroke: INK, 'stroke-width': 0.8, 'stroke-dasharray': '10 3 2 3' }, root);
  support(root, xA, y + 8);
  support(root, xB, y + 8);
  label(root, xA, y + 44, 'A', { size: 14, weight: 700 });
  label(root, xB - 16, y + 44, 'B', { size: 14, weight: 700 });
  // The tooth force down on the pinion, R_B up, R_A down (pulled the other way), F_a along the axis into A.
  const fF = svg('line', { stroke: ACC, 'stroke-width': 3.2, 'marker-end': 'url(#ah-bl)' }, root);
  const fA = svg('line', { stroke: BLUE, 'stroke-width': 3, 'marker-end': 'url(#ah-bb)' }, root);
  const fB = svg('line', { stroke: BLUE, 'stroke-width': 3, 'marker-end': 'url(#ah-bb)' }, root);
  const fX = svg('line', { stroke: GREEN, 'stroke-width': 3, 'marker-end': 'url(#ah-bg)' }, root);
  label(root, xG - 18, 52, `F = ${fmt(J0.F / 1000, 2)} kN`, { size: 13, color: ACC, anchor: 'end', weight: 700 });
  label(root, xB + 10, 276, `RB = ${fmt(J0.RB / 1000, 2)} kN`, { size: 12, color: BLUE, anchor: 'start', weight: 700 });
  label(root, xA + 10, y - 46, `RA = ${fmt(J0.RA / 1000, 2)} kN`, { size: 12, color: BLUE, anchor: 'start', weight: 700 });
  label(root, xA + 34, y - 16, `Fa = ${fmt(J0.Fa, 0)} N`, { size: 12, color: GREEN, anchor: 'start', weight: 700 });
  label(root, (xA + xB) / 2, y + 66, `L = ${SPAN}`, { size: 11, color: DIM });
  label(root, (xB + xG) / 2, y + 66, `c = ${OVERHANG}`, { size: 11, color: DIM });
  return animated(root, (t) => {
    const s = 0.75 + 0.25 * Math.sin(t * 2.4);
    const len = (v: number): number => (64 * s * v) / J0.RB;
    setLine(fF, xG, y - 40 - len(J0.F), xG, y - 40);
    setLine(fB, xB, y + 30 + len(J0.RB), xB, y + 30);
    setLine(fA, xA, y - 30 - len(J0.RA), xA, y - 10);
    setLine(fX, xA + 30 + len(J0.Fa) * 1.6, y - 4, xA + 14, y - 4);
  });
}

// ------------------------------------------------------------------ 2. Equivalent load of the ball bearing

function equivalentPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const Fr = J0.RA;
  const p = plot(root, { x: 56, y: 30, w: 300, h: 210, x0: 0, x1: 2000, y0: 0, y1: 5 }, {
    xTicks: [0, 500, 1000, 1500, 2000],
    yTicks: [0, 1, 2, 3, 4, 5],
    xName: lt(L('Fa, N', 'Fa, N')),
    yName: lt(L('P, kN', 'P, kN')),
    id: 'be',
  });
  const P = (Fa: number): number => deepGrooveLoad(Fr, Fa, BEARING_A.C0).P / 1000;
  const pts: [number, number][] = [];
  for (let Fa = 0; Fa <= 2000; Fa += 10) pts.push([Fa, P(Fa)]);
  p.line(pts, INK, { width: 2.2 });
  p.line([[0, Fr / 1000], [2000, Fr / 1000]], BLUE, { width: 1.2, dash: '5 4' });
  p.text(2000, Fr / 1000, lt(L(`само Fr = ${fmt(Fr / 1000, 2)} kN`, `Fr alone = ${fmt(Fr / 1000, 2)} kN`)), { color: BLUE, anchor: 'end', dy: 16, size: 12 });
  // The knee: up to Fa = e·Fr the axial force costs nothing.
  const knee = J0.A.e * Fr;
  p.dot(knee, Fr / 1000, GREEN, 4.5);
  p.text(knee, Fr / 1000, lt(L(`Fa/Fr = e = ${fmt(J0.A.e, 2)}`, `Fa/Fr = e = ${fmt(J0.A.e, 2)}`)), { color: GREEN, dx: 4, dy: 22, size: 12, anchor: 'start' });
  p.dot(J0.Fa, J0.A.P / 1000, ACC, 5);
  p.text(J0.Fa, J0.A.P / 1000, lt(L(`модел: P = ${fmt(J0.A.P / 1000, 2)} kN`, `model: P = ${fmt(J0.A.P / 1000, 2)} kN`)), { color: ACC, dx: 10, dy: -8, size: 12 });
  const run = p.dot(0, Fr / 1000, ACC, 4);
  const val = label(root, 0, 0, '', { size: 11, color: ACC, weight: 700 });
  return animated(root, (t) => {
    const Fa = (Math.sin(t * 0.5) * 0.5 + 0.5) * 1900;
    const v = P(Fa);
    run.setAttribute('cx', p.X(Fa).toFixed(1));
    run.setAttribute('cy', p.Y(v).toFixed(1));
    val.setAttribute('x', p.X(Fa).toFixed(1));
    val.setAttribute('y', (p.Y(v) + 18).toFixed(1));
    val.textContent = `${fmt(v, 2)} kN`;
  });
}

// ------------------------------------------------------------------ 3. Life against load

function lifePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const p = plot(root, { x: 56, y: 30, w: 300, h: 210, x0: 0, x1: 8, y0: 0, y1: 100 }, {
    xTicks: [0, 2, 4, 6, 8],
    yTicks: [0, 20, 40, 60, 80, 100],
    xName: lt(L('P, kN', 'P, kN')),
    yName: lt(L('L10h, хиляди h', 'L10h, thousand h')),
    id: 'bt',
  });
  const life = (C: number, kind: 'ball' | 'roller', P: number): number => Math.min(100, bearingL10h(C, P * 1000, kind, RPM) / 1000);
  // The load at which the life is 100 000 h, the top of the plot: the curve starts there.
  const top = (C: number, kind: 'ball' | 'roller'): number => C / 1000 / Math.pow((100000 * 60 * RPM) / 1e6, kind === 'ball' ? 1 / 3 : 3 / 10);
  const curve = (C: number, kind: 'ball' | 'roller'): [number, number][] => {
    const pts: [number, number][] = [];
    for (let P = top(C, kind); P <= 8; P += 0.05) pts.push([P, life(C, kind, P)]);
    return pts;
  };
  p.line(curve(BEARING_A.C, 'ball'), INK, { width: 2.2 });
  p.line(curve(BEARING_B.C, 'roller'), BLUE, { width: 2.2 });
  p.text(2.2, 92, lt(L(`${BEARING_A.designation}, сачми`, `${BEARING_A.designation}, balls`)), { color: INK, size: 12 });
  p.text(6.4, 48, lt(L(`${BEARING_B.designation}, ролки`, `${BEARING_B.designation}, rollers`)), { color: BLUE, size: 12 });
  p.line([[0, LIFE_TARGET / 1000], [8, LIFE_TARGET / 1000]], GREEN, { width: 1.2, dash: '6 4' });
  p.text(8, LIFE_TARGET / 1000, lt(L(`цел ${fmt(LIFE_TARGET)} h`, `target ${fmt(LIFE_TARGET)} h`)), { color: GREEN, anchor: 'end', dy: -6, size: 11 });
  p.dot(J0.A.P / 1000, J0.A.L10h / 1000, ACC, 5);
  p.text(J0.A.P / 1000, J0.A.L10h / 1000, 'A', { color: ACC, dx: 8, dy: -6, size: 13 });
  p.dot(J0.RB / 1000, J0.B.L10h / 1000, BLUE, 5);
  p.text(J0.RB / 1000, J0.B.L10h / 1000, 'B', { color: BLUE, dx: 8, dy: -6, size: 13 });
  p.dot(J0.RB / 1000, BALL_B.B.L10h / 1000, RED, 5);
  p.text(J0.RB / 1000, BALL_B.B.L10h / 1000, lt(L(`B със 6208: ${fmt(Math.round(BALL_B.B.L10h / 100) * 100)} h`, `B with a 6208: ${fmt(Math.round(BALL_B.B.L10h / 100) * 100)} h`)), { color: RED, dx: -6, dy: -10, size: 11, anchor: 'end' });
  const run = p.dot(1, life(BEARING_A.C, 'ball', 1), ACC, 4);
  return animated(root, (t) => {
    const P = 1.9 + (Math.sin(t * 0.55) * 0.5 + 0.5) * 5.6;
    run.setAttribute('cx', p.X(P).toFixed(1));
    run.setAttribute('cy', p.Y(life(BEARING_A.C, 'ball', P)).toFixed(1));
  });
}

// ------------------------------------------------------------------ 4. Locating and floating bearing

function floatPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'br', RED);
  // Two rows: the model (locating + floating) on top, two locating bearings below.
  const rows = [
    { y: 92, ok: true, title: L('неподвижна A + плаваща B', 'locating A + floating B') },
    { y: 222, ok: false, title: L('две неподвижни опори', 'two locating bearings') },
  ];
  const xA = 90;
  const xB = 290;
  const parts: { shaft: SVGRectElement; ringB: SVGRectElement; push?: [SVGLineElement, SVGLineElement] }[] = [];
  for (const r of rows) {
    label(root, 200, r.y - 52, lt(r.title), { size: 13, weight: 700, color: r.ok ? GREEN : RED });
    // Housing bores (fixed) with the outer rings, the shaft and the rolling elements.
    for (const x of [xA, xB]) {
      svg('rect', { x: x - 16, y: r.y - 40, width: 32, height: 12, fill: HOUSE, stroke: INK, 'stroke-width': 1 }, root);
      svg('rect', { x: x - 16, y: r.y + 28, width: 32, height: 12, fill: HOUSE, stroke: INK, 'stroke-width': 1 }, root);
      svg('rect', { x: x - 10, y: r.y - 28, width: 20, height: 6, fill: '#d2d6da', stroke: INK, 'stroke-width': 0.8 }, root);
      svg('rect', { x: x - 10, y: r.y + 22, width: 20, height: 6, fill: '#d2d6da', stroke: INK, 'stroke-width': 0.8 }, root);
      const ball = x === xB && r.ok;
      for (const sy of [-1, 1]) {
        if (ball) svg('rect', { x: x - 6, y: r.y + sy * 16 - 5, width: 12, height: 10, rx: 1, fill: '#eef1f4', stroke: INK, 'stroke-width': 0.8 }, root);
        else svg('circle', { cx: x, cy: r.y + sy * 16, r: 5.5, fill: '#eef1f4', stroke: INK, 'stroke-width': 0.8 }, root);
      }
    }
    const shaft = svg('rect', { x: xA - 40, y: r.y - 10, height: 20, rx: 3, fill: SHAFT, stroke: INK, 'stroke-width': 1.2 }, root);
    const ringB = svg('rect', { y: r.y - 11, width: 20, height: 22, fill: 'rgba(60, 120, 200, 0.25)', stroke: BLUE, 'stroke-width': 1 }, root);
    const part: (typeof parts)[number] = { shaft, ringB };
    if (!r.ok) {
      const a = svg('line', { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-br)' }, root);
      const b = svg('line', { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-br)' }, root);
      part.push = [a, b];
    }
    parts.push(part);
  }
  const temp = label(root, 200, 284, '', { size: 12, color: ACC, weight: 700 });
  label(root, 200, 152, lt(L(`ролките на B пускат вала да се плъзга ±${fmt(BEARING_B.axialPlay, 1)} mm`, `the rollers of B let the shaft slide ±${fmt(BEARING_B.axialPlay, 1)} mm`)), { size: 11, color: DIM });
  const growth = J0.growth;
  return animated(root, (t) => {
    const u = Math.sin(t * 0.7) * 0.5 + 0.5; // 0 cold … 1 at ΔT
    const grow = u * 14; // exaggerated on the page
    for (const [i, part] of parts.entries()) {
      const r = rows[i];
      const w = xB - xA + 80 + (r.ok ? grow : 0);
      part.shaft.setAttribute('width', w.toFixed(1));
      // The inner ring of B rides on the shaft: it moves under the rollers in the model, it cannot in the bottom row.
      part.ringB.setAttribute('x', (xB - 10 + (r.ok ? grow * ((xB - xA) / (xB - xA + 80)) : 0)).toFixed(1));
      if (part.push) {
        const s = 10 + u * 22;
        setLine(part.push[0], xA - 24 - s, r.y, xA - 24, r.y);
        setLine(part.push[1], xB + 24 + s, r.y, xB + 24, r.y);
      }
    }
    temp.textContent = lt(L(`ΔT = ${fmt(u * DELTA_T, 0)} K → ΔL = ${fmt(u * growth * 1000, 0)} µm`, `ΔT = ${fmt(u * DELTA_T, 0)} K → ΔL = ${fmt(u * growth * 1000, 0)} µm`));
  });
}

// ------------------------------------------------------------------ 5. Overload, reliability and fatigue

const FT = failureTorques(J0);
const LADDER_MAX = Math.ceil((FT.tooth * 1.12) / 50) * 50;
const MODEL = fatigueOf(J0, J0.cfg.power, 90);
const SURE = fatigueOf(J0, J0.cfg.power, 99);
const HARD = fatigueOf(J0, 5 * J0.cfg.power, 90);
const HARD_HOURS = HARD.step.N / RPM / 60;
/** Lives to the hundred, thousands grouped. */
const h100 = (h: number): string => fmt(Math.round(h / 100) * 100);

const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Шпонките се смачкват', 'The keys crush'), at: FT.keys, kind: 'yield' },
    { label: L('Каналите се смачкват', 'The keyways crush'), at: FT.keyways, kind: 'yield' },
    { label: L('Стъпалото зад B се провлачва', 'The step behind B yields'), at: FT.stepYield, kind: 'yield' },
    { label: L('Лагер A се вдлъбва (C0)', 'Bearing A dents (C0)'), at: FT.bearingA, kind: 'function' },
    { label: L('Лагер B се вдлъбва (C0)', 'Bearing B dents (C0)'), at: FT.bearingB, kind: 'function' },
    { label: L('Краят ø30 се усуква', 'The ø30 end twists'), at: FT.endYield, kind: 'yield' },
    { label: L('Зъбът се чупи', 'A tooth breaks'), at: FT.tooth, kind: 'fracture' },
  ],
  nominal: J0.T,
  max: LADDER_MAX,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

/** The life that R per cent of the bearings reach, as R sweeps from 90 to 99 % and back. */
function reliabilityPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 70, r: 380, t: 66, b: 236 };
  const hMax = 70000;
  const X = (hh: number): number => box.l + (Math.min(hh, hMax) / hMax) * (box.r - box.l);
  for (let v = 0; v <= hMax; v += 10000) {
    svg('line', { x1: X(v), y1: box.t - 6, x2: X(v), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(v), box.b + 16, fmt(v / 1000), { size: 11, color: DIM });
  }
  label(root, box.r, box.b + 32, lt(L('живот, 1000 h', 'life, 1000 h')), { size: 12, anchor: 'end', weight: 600 });
  const xT = X(LIFE_TARGET);
  svg('line', { x1: xT, y1: box.t - 12, x2: xT, y2: box.b, stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '6 4' }, root);
  label(root, xT + 4, box.t - 8, lt(L(`цел ${fmt(LIFE_TARGET)} h`, `target ${fmt(LIFE_TARGET)} h`)), { size: 11, anchor: 'start', color: RED });
  const rows = MODEL.bearings.map((b, i) => {
    const y = box.t + 8 + i * 84;
    label(root, box.l - 8, y + 14, `${b.name}`, { size: 16, anchor: 'end', weight: 700 });
    label(root, box.l - 8, y + 30, b.kind === 'ball' ? '6208' : 'NU 208', { size: 10.5, anchor: 'end', color: DIM });
    // The L10 life as a frame, the life with the reliability as the filled bar.
    svg('rect', { x: box.l, y, width: X(b.L10h) - box.l, height: 34, fill: 'none', stroke: DIM, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }, root);
    const bar = svg('rect', { x: box.l, y, width: 0, height: 34, fill: BLUE, opacity: 0.85 }, root);
    const text = label(root, 0, y + 22, '', { size: 12, anchor: 'start', weight: 700 });
    return { b, bar, text };
  });
  const head = label(root, box.l, 24, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const u = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI);
    const R = 90 + 9 * u;
    const a1 = reliabilityFactor(R);
    head.textContent = lt(L(`надеждност ${fmt(R, 1)} % → a1 = ${fmt(a1, 2)}`, `reliability ${fmt(R, 1)} % → a1 = ${fmt(a1, 2)}`));
    for (const r of rows) {
      const life = a1 * r.b.L10h;
      const w = X(life) - box.l;
      r.bar.setAttribute('width', String(w));
      r.bar.setAttribute('fill', life >= LIFE_TARGET ? GREEN : RED);
      r.text.setAttribute('x', String(Math.max(X(life), X(r.b.L10h)) + 6));
      r.text.textContent = `${h100(life)} h`;
    }
  });
}

const fatiguePage = wohlerIllustration({
  curves: [
    { label: L('гладък образец', 'smooth specimen'), sigmaD: C45.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#8a96a3', dashed: true },
    { label: L('стъпалото зад B', 'the step behind B'), sigmaD: MODEL.step.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: BLUE },
  ],
  spots: [
    { label: L(`${fmt(J0.cfg.power)} kW`, `${fmt(J0.cfg.power)} kW`), sigmaA: MODEL.step.sigmaA, color: GREEN, curve: 1 },
    { label: L(`${fmt(5 * J0.cfg.power)} kW`, `${fmt(5 * J0.cfg.power)} kW`), sigmaA: HARD.step.sigmaA, color: RED, curve: 1 },
  ],
  caption: L('рамото, размерът и струговането свалят кривата', 'the shoulder, the size and the turning lower the curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'loads',
    title: L('Какво носят лагерите', 'What the bearings carry'),
    sentences: [
      L(`Косите зъби на колелото дават три сили: Ft = ${fmt(J0.Ft, 0)} N, Fr = ${fmt(J0.Fr, 0)} N и ==осова== Fa = Ft·tan ${PINION.beta}° = ${fmt(J0.Fa, 0)} N.`, `The helical teeth give three forces: Ft = ${fmt(J0.Ft, 0)} N, Fr = ${fmt(J0.Fr, 0)} N and an ==axial== Fa = Ft·tan ${PINION.beta}° = ${fmt(J0.Fa, 0)} N.`),
      L(`Колелото е на конзола, ${OVERHANG} mm зад лагер B. Затова B носи **${fmt(J0.RB, 0)} N** – повече от цялата сила на зъбите ${fmt(J0.F, 0)} N.`, `The pinion is overhung, ${OVERHANG} mm beyond bearing B. That is why B carries **${fmt(J0.RB, 0)} N** – more than the whole tooth force of ${fmt(J0.F, 0)} N.`),
      L(`Лагер A е ==дърпан на обратно== с ${fmt(J0.RA, 0)} N: валът е лост, който се върти около B.`, `Bearing A is ==pulled the other way== with ${fmt(J0.RA, 0)} N: the shaft is a lever turning about B.`),
      L('Осовата сила отива __само в неподвижния лагер A__ – плаващият B не може да я поеме.', 'The axial force goes __only into the locating bearing A__ – the floating B cannot take it.'),
    ],
    annotations: {
      caption: L('фиг. 1 – вал с колело на конзола', 'fig. 1 – a shaft with an overhung pinion'),
      formulaNote: L('RB − RA = F', 'RB − RA = F'),
      sticky: L('Конзолата е **лост**: колкото е по-дълга, толкова повече товари лагерите.', 'An overhang is a **lever**: the longer it is, the more it loads the bearings.'),
    },
    formula: 'R<sub>B</sub> = F · (L + c) / L,  R<sub>A</sub> = F · c / L',
    illustration: loadsPage,
  },
  {
    id: 'equivalent',
    title: L('Еквивалентен товар', 'Equivalent load'),
    sentences: [
      L('Животът на лагера е изчислен за чисто радиален товар. Радиалната и осовата сила се сливат в един ==еквивалентен товар== P.', 'Bearing life is rated for a purely radial load. The radial and the axial force are merged into one ==equivalent load== P.'),
      L(`Докато Fa/Fr ≤ e (тук e = ${fmt(J0.A.e, 2)}), осовата сила не се брои: P = Fr.`, `While Fa/Fr ≤ e (here e = ${fmt(J0.A.e, 2)}), the axial force does not count: P = Fr.`),
      L(`Над това P = 0,56·Fr + Y·Fa. При лагер A Fa/Fr = ${fmt(J0.Fa / J0.RA, 2)} и **P = ${fmt(J0.A.P, 0)} N** – с ${fmt((J0.A.P / J0.RA - 1) * 100, 0)} % повече от Fr.`, `Above it P = 0.56·Fr + Y·Fa. At bearing A Fa/Fr = ${fmt(J0.Fa / J0.RA, 2)} and **P = ${fmt(J0.A.P, 0)} N** – ${fmt((J0.A.P / J0.RA - 1) * 100, 0)} % more than Fr.`),
      L('Y и e идват от таблицата на ISO 281 според Fa/C0: колкото по-малък е лагерът, толкова по-силно му действа осовата сила.', 'Y and e come from the ISO 281 table by Fa/C0: the smaller the bearing, the harder the axial force hits it.'),
    ],
    annotations: {
      caption: L('фиг. 2 – P на лагер A, докато осовата сила расте', 'fig. 2 – P of bearing A as the axial force grows'),
      formulaNote: L('X = 1, Y = 0 при Fa/Fr ≤ e; иначе X = 0,56', 'X = 1, Y = 0 for Fa/Fr ≤ e; else X = 0.56'),
    },
    formula: 'P = X · F<sub>r</sub> + Y · F<sub>a</sub>',
    illustration: equivalentPage,
  },
  {
    id: 'life',
    title: L('Живот на лагера', 'Bearing life'),
    sentences: [
      L('Лагерът не се чупи изведнъж: пътеките му се ==изронват от умора==. L10 е животът, който 90 % от еднаквите лагери надживяват.', 'A bearing does not break at once: its raceways ==flake from fatigue==. L10 is the life that 90 % of identical bearings outlive.'),
      L(`Животът пада с **куба** на товара при сачмите (p = 3): два пъти по-голям товар – осем пъти по-кратък живот.`, `The life falls with the **cube** of the load for balls (p = 3): twice the load – an eighth of the life.`),
      L(`При ${RPM} min⁻¹: лагер A – ${fmt(Math.round(J0.A.L10h / 100) * 100)} h, ролковият B – ${fmt(Math.round(J0.B.L10h / 100) * 100)} h. И двата са над целта ${fmt(LIFE_TARGET)} h.`, `At ${RPM} min⁻¹: bearing A – ${fmt(Math.round(J0.A.L10h / 100) * 100)} h, the roller bearing B – ${fmt(Math.round(J0.B.L10h / 100) * 100)} h. Both are above the target of ${fmt(LIFE_TARGET)} h.`),
      L(`Сачмен 6208 на място B би живял само __${fmt(Math.round(BALL_B.B.L10h / 100) * 100)} h__: ролките се допират по линия и носят почти двойно повече.`, `A 6208 ball bearing at B would last only __${fmt(Math.round(BALL_B.B.L10h / 100) * 100)} h__: rollers touch along a line and carry nearly twice as much.`),
    ],
    annotations: {
      caption: L('фиг. 3 – живот при 960 min⁻¹ според товара', 'fig. 3 – life at 960 min⁻¹ against the load'),
      formulaNote: L('p = 3 за сачми, 10/3 за ролки', 'p = 3 for balls, 10/3 for rollers'),
      sticky: L('**C** е товарът, при който лагерът живее точно 10⁶ оборота.', '**C** is the load at which a bearing lasts exactly 10⁶ revolutions.'),
    },
    formula: 'L<sub>10h</sub> = 10⁶ / (60 · n) · (C / P)<sup>p</sup>',
    illustration: lifePage,
  },
  {
    id: 'float',
    title: L('Неподвижна и плаваща опора', 'Locating and floating bearing'),
    sentences: [
      L(`Валът работи с около ${DELTA_T} K по-топъл от корпуса и се удължава между лагерите с **${fmt(J0.growth * 1000, 0)} µm**.`, `The shaft runs about ${DELTA_T} K warmer than the housing and grows between the bearings by **${fmt(J0.growth * 1000, 0)} µm**.`),
      L('Ако двата лагера държат вала по оста, това удължение ги ==натоварва осово== – лагерите загряват още повече и умират рано.', 'If both bearings held the shaft axially, that growth would ==load them axially== – they warm up even more and die early.'),
      L('Затова само A е __неподвижен__: държи вала в двете посоки и поема Fa. B е __плаващ__ и оставя вала да се удължава.', 'That is why only A is __locating__: it holds the shaft both ways and takes Fa. B is __floating__ and lets the shaft grow.'),
      L(`При NU 208 плаването е вътре в лагера: вътрешният пръстен без бордове се плъзга под ролките с до ±${fmt(BEARING_B.axialPlay, 1)} mm, а двата пръстена са хванати плътно.`, `In the NU 208 the float is inside the bearing: the inner ring without lips slides under the rollers by up to ±${fmt(BEARING_B.axialPlay, 1)} mm, while both rings are held tight.`),
    ],
    annotations: {
      caption: L('фиг. 4 – удължение при загряване (преувеличено)', 'fig. 4 – growth as it warms up (exaggerated)'),
      formulaNote: L(`α = 11,5·10⁻⁶ 1/K за стомана`, `α = 11.5·10⁻⁶ 1/K for steel`),
      warning: L('Плаващ сачмен лагер плъзга **външния** си пръстен в отвора – той трябва да е с хлабава сглобка H7.', 'A floating ball bearing slides its **outer** ring in the bore – that needs a loose H7 fit.'),
    },
    formula: 'ΔL = α · L · ΔT',
    illustration: floatPage,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(J0.T, 1)} N·m. Първи отказват ==шпонките== – при ${fmt(FT.keys, 0)} N·m, близо ${fmt(Math.floor(FT.keys / J0.T))} пъти повече.`, `The nominal torque is ${fmt(J0.T, 1)} N·m. The ==keys== give way first – at ${fmt(FT.keys, 0)} N·m, nearly ${fmt(Math.floor(FT.keys / J0.T))} times as much.`),
      L(`После каналите (${fmt(FT.keyways, 0)}) и стъпалото ø40/ø35 зад лагер B (${fmt(FT.stepYield, 0)} N·m): там моментът на конзолата среща по-тънкото сечение.`, `Then the keyways (${fmt(FT.keyways, 0)}) and the ø40/ø35 step behind bearing B (${fmt(FT.stepYield, 0)} N·m): there the moment of the overhang meets the thinner section.`),
      L(`Лагерите не се чупят: при еквивалентен статичен товар **C0** търкалящите тела оставят вдлъбнатини – A при ${fmt(FT.bearingA, 0)}, B при ${fmt(FT.bearingB, 0)} N·m.`, `The bearings do not break: at a static equivalent load of **C0** the rolling elements leave dents – A at ${fmt(FT.bearingA, 0)}, B at ${fmt(FT.bearingB, 0)} N·m.`),
      L('Последен се чупи циментираният зъб. Слабото звено е евтиното и лесно сменяемо: __шпонката__.', 'The case-hardened tooth breaks last. The weak link is the cheap one that is easy to replace: __the key__.'),
    ],
    annotations: {
      caption: L('фиг. – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('вдлъбнатина при C0 ≈ 1/10 000 от диаметъра на тялото', 'a dent at C0 ≈ 1/10 000 of the element diameter'),
      sticky: L('Инструментът **Претоварване** в Модел оцветява частите в 3D.', 'The **Overload** tool in Model colours the parts in 3D.'),
    },
    formula: 'S = T<sub>fail</sub> / T<sub>nom</sub>,  P<sub>0</sub> = C<sub>0</sub>',
    illustration: overloadPage,
  },
  {
    id: 'reliability',
    title: L('Умора на пътищата и надеждност', 'Raceway fatigue and reliability'),
    sentences: [
      L('Пътищата в лагера се изронват от умора, но ==без трайна якост==: при всеки товар животът е краен и пада с (C/P)^p.', 'The raceways of a bearing flake from fatigue, but ==with no endurance limit==: at any load the life is finite and falls with (C/P)^p.'),
      L('Животите на еднаквите лагери се разпръсват много: L10 е животът, който 90 % от тях надживяват – някои изкарват пет пъти повече.', 'The lives of identical bearings scatter widely: L10 is the life that 90 % of them outlive – some last five times as long.'),
      L(`За по-голяма надеждност животът се умножава с **a1**: ${fmt(reliabilityFactor(95), 2)} при 95 %, ${fmt(reliabilityFactor(99), 2)} при 99 %.`, `For a higher reliability the life is multiplied by **a1**: ${fmt(reliabilityFactor(95), 2)} at 95 %, ${fmt(reliabilityFactor(99), 2)} at 99 %.`),
      L(`В модела при 99 % лагер A стига само __${h100(SURE.bearings[0].Ln)} h__, B – ${h100(SURE.bearings[1].Ln)} h: и двата под целта ${fmt(LIFE_TARGET)} h.`, `In the model at 99 % bearing A reaches only __${h100(SURE.bearings[0].Ln)} h__, B ${h100(SURE.bearings[1].Ln)} h: both below the ${fmt(LIFE_TARGET)} h target.`),
    ],
    annotations: {
      caption: L('фиг. – пунктир: L10, плътно: животът при дадената надеждност', 'fig. – dashed: L10, solid: the life at the given reliability'),
      formulaNote: L('ISO 281: a1 от разпределението на Weibull', 'ISO 281: a1 from the Weibull spread'),
      warning: L('За машини, чийто отказ е скъп, се смята с **95–99 %**, не с L10.', 'For machines whose failure is costly, reckon with **95–99 %**, not with L10.'),
    },
    formula: 'L<sub>n</sub> = a<sub>1</sub> · L<sub>10</sub>',
    illustration: reliabilityPage,
  },
  {
    id: 'fatigue',
    title: L('Умората на вала', 'Fatigue of the shaft'),
    sentences: [
      L('Огъването от колелото стои, валът се върти през него: всяко влакно на стъпалото минава ==от опън в натиск== веднъж на оборот.', 'The bending from the pinion stands still and the shaft turns through it: every fibre of the step goes ==from tension to compression== once a turn.'),
      L(`Гладкият образец от C45 издържа σbW = ${C45.sigmaBW} MPa. Рамото (βk = ${fmt(BETA_SHOULDER, 2)}), ø35 и струговането го свалят до σD ≈ ${fmt(MODEL.step.sigmaD, 0)} MPa.`, `A smooth C45 specimen takes σbW = ${C45.sigmaBW} MPa. The shoulder (βk = ${fmt(BETA_SHOULDER, 2)}), ø35 and the turning bring it down to σD ≈ ${fmt(MODEL.step.sigmaD, 0)} MPa.`),
      L(`При ${fmt(J0.cfg.power)} kW σa = ${fmt(MODEL.step.sigmaA, 1)} MPa – S = ${fmt(MODEL.step.S, 1)}: под трайната якост валът живее **вечно**, сменят се лагерите.`, `At ${fmt(J0.cfg.power)} kW σa = ${fmt(MODEL.step.sigmaA, 1)} MPa – S = ${fmt(MODEL.step.S, 1)}: below the endurance limit the shaft lasts **for ever**, the bearings are replaced.`),
      L(`При ${fmt(5 * J0.cfg.power)} kW стъпалото се чупи след ${lt(cyclesText(HARD.step.N))} оборота – __около ${fmt(Math.max(1, Math.round(HARD_HOURS)))} часа__.`, `At ${fmt(5 * J0.cfg.power)} kW the step breaks after ${lt(cyclesText(HARD.step.N))} turns – __about ${fmt(Math.max(1, Math.round(HARD_HOURS)))} hours__.`),
    ],
    annotations: {
      caption: L('фиг. – пунктир: гладкият образец, плътно: стъпалото', 'fig. – dashed: the smooth specimen, solid: the step'),
      formulaNote: L('DIN 743: концентратор, размер, повърхност', 'DIN 743: notch, size, surface'),
      warning: L('По-голямо закръгление на рамото сваля βk и вдига трайната якост.', 'A larger fillet at the shoulder lowers βk and raises the endurance limit.'),
    },
    formula: 'σ<sub>D</sub> = σ<sub>bW</sub> / (β<sub>k</sub>/K<sub>2</sub> + 1/K<sub>F</sub> − 1)',
    illustration: fatiguePage,
  },
];
