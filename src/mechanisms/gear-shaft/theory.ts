/**
 * Notebook pages of the shaft on two bearings: the loads (the tooth force, the reactions and the torque), the
 * bending moment diagram as the gear moves along the span, the equivalent stress against the diameter, and the
 * resonance curve round the critical speed. Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { simplySupportedPointLoad } from '../../core/engineering';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { plot } from '../common/plot';
import { A, BEAM, D_MIN, DEFLECTION, DEFLECTION_ADM, DIA, F, GEAR_D, N_CRIT, RPM, SIGMA_ADM, SIGMA_V, SPAN, TOOTH, TORQUE, analyse, DEFAULT_CONFIG, POWER_KW } from './params';
import { failureTorques } from './overload';
import { BETA_KEYWAY, C45, SHAFT_K, SHAFT_ND, seatFatigue } from './fatigue';
import { ladderIllustration, wohlerIllustration } from '../common/studyPages';
import { cyclesText } from '../common/study';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const SHAFT = '#c9d3dd';
const GEAR = '#d8a85c';

const setLine = (el: SVGElement, x1: number, y1: number, x2: number, y2: number): void => {
  el.setAttribute('x1', x1.toFixed(1));
  el.setAttribute('y1', y1.toFixed(1));
  el.setAttribute('x2', x2.toFixed(1));
  el.setAttribute('y2', y2.toFixed(1));
};

/** A support triangle under a bearing, its tip on the shaft axis. */
const support = (root: Element, x: number, y: number): void => {
  svg('path', { d: `M${x} ${y} L${x - 10} ${y + 16} L${x + 10} ${y + 16} Z`, fill: 'none', stroke: INK, 'stroke-width': 1.5 }, root);
  for (let i = -10; i < 10; i += 5) svg('line', { x1: x + i, y1: y + 22, x2: x + i + 5, y2: y + 16, stroke: INK, 'stroke-width': 1 }, root);
};

// ------------------------------------------------------------------ 1. Loads on the shaft

function loadsPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'gl', ACC);
  arrowDefs(root, 'gb', BLUE);
  const k = 2.2; // px per mm
  const xA = 68;
  const xB = xA + SPAN * k;
  const xG = xA + A * k;
  const y = 150;
  svg('rect', { x: 34, y: y - 7, width: xB - 34 + 18, height: 14, rx: 3, fill: SHAFT, stroke: INK, 'stroke-width': 1.4 }, root);
  svg('rect', { x: xG - 15, y: y - 40, width: 30, height: 80, rx: 2, fill: GEAR, stroke: INK, 'stroke-width': 1.4 }, root);
  svg('line', { x1: 24, y1: y, x2: xB + 30, y2: y, stroke: INK, 'stroke-width': 0.8, 'stroke-dasharray': '10 3 2 3' }, root);
  support(root, xA, y + 8);
  support(root, xB, y + 8);
  label(root, xA, y + 46, 'A', { size: 14, weight: 700 });
  label(root, xB, y + 46, 'B', { size: 14, weight: 700 });
  // Force down on the gear, reactions up in the bearings, lengths in proportion.
  const fF = svg('line', { stroke: ACC, 'stroke-width': 3.2, 'marker-end': 'url(#ah-gl)' }, root);
  const fA = svg('line', { stroke: BLUE, 'stroke-width': 3, 'marker-end': 'url(#ah-gb)' }, root);
  const fB = svg('line', { stroke: BLUE, 'stroke-width': 3, 'marker-end': 'url(#ah-gb)' }, root);
  label(root, xG + 10, 34, `F = ${fmt(F / 1000, 2)} kN`, { size: 13, color: ACC, anchor: 'start', weight: 700 });
  label(root, xA - 10, 262, `RA = ${fmt(BEAM.RA / 1000, 2)} kN`, { size: 12, color: BLUE, anchor: 'start' });
  label(root, xB + 10, 262, `RB = ${fmt(BEAM.RB / 1000, 2)} kN`, { size: 12, color: BLUE, anchor: 'end' });
  // The torque comes in at the coupling end and goes out at the gear.
  label(root, 30, y - 30, `T = ${fmt(TORQUE, 0)} N·m`, { size: 12, color: GREEN, anchor: 'start' });
  const spin = svg('path', { fill: 'none', stroke: GREEN, 'stroke-width': 2 }, root);
  label(root, xG, y + 70, lt(L(`a = ${A}`, `a = ${A}`)), { size: 11, color: 'var(--text-dim)' });
  label(root, (xG + xB) / 2, y + 70, lt(L(`b = ${SPAN - A}`, `b = ${SPAN - A}`)), { size: 11, color: 'var(--text-dim)' });
  return animated(root, (t) => {
    // Arrow lengths in proportion to the forces: F gets 80 px at full pulse.
    const s = 0.75 + 0.25 * Math.sin(t * 2.4);
    const len = (v: number): number => (80 * s * v) / F;
    setLine(fF, xG, y - 42 - len(F), xG, y - 42);
    setLine(fA, xA, y + 30 + len(BEAM.RA), xA, y + 30);
    setLine(fB, xB, y + 30 + len(BEAM.RB), xB, y + 30);
    const a = (t * 2.2) % (2 * Math.PI);
    const ry = 13;
    const pts: string[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = a + (i / 12) * 4.4;
      pts.push(`${i ? 'L' : 'M'}${(44 + 5 * Math.cos(u)).toFixed(1)} ${(y + ry * Math.sin(u)).toFixed(1)}`);
    }
    spin.setAttribute('d', pts.join(''));
  });
}

// ------------------------------------------------------------------ 2. Bending moment diagram

function momentPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'gm', ACC);
  const k = 2.6;
  const xA = 44;
  const xB = xA + SPAN * k;
  const y = 70;
  const y0 = 260; // base line of the moment diagram
  const mScale = 130 / simplySupportedPointLoad(F, SPAN / 2, SPAN).Mmax;
  svg('rect', { x: xA - 8, y: y - 5, width: xB - xA + 16, height: 10, rx: 3, fill: SHAFT, stroke: INK, 'stroke-width': 1.3 }, root);
  support(root, xA, y + 6);
  support(root, xB, y + 6);
  svg('line', { x1: xA, y1: y0, x2: xB, y2: y0, stroke: INK, 'stroke-width': 1.3 }, root);
  label(root, xA - 8, y0 - 4, 'M', { size: 13, weight: 700, anchor: 'end' });
  // The model's diagram stays as a dashed outline.
  const mm = BEAM.Mmax * mScale;
  svg('path', { d: `M${xA} ${y0} L${xA + A * k} ${y0 - mm} L${xB} ${y0}`, fill: 'none', stroke: BLUE, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, root);
  label(root, xA + A * k - 6, y0 - mm - 6, lt(L(`модел: ${fmt(BEAM.Mmax, 1)} N·m`, `model: ${fmt(BEAM.Mmax, 1)} N·m`)), { size: 11, color: BLUE, anchor: 'end' });
  const tri = svg('path', { fill: 'rgba(214, 120, 60, 0.18)', stroke: ACC, 'stroke-width': 2 }, root);
  const arrow = svg('line', { stroke: ACC, 'stroke-width': 3, 'marker-end': 'url(#ah-gm)' }, root);
  const val = label(root, 0, 0, '', { size: 12, color: ACC, weight: 700 });
  return animated(root, (t) => {
    const a = SPAN / 2 + Math.sin(t * 0.5) * (SPAN / 2 - 12);
    const x = xA + a * k;
    const M = simplySupportedPointLoad(F, a, SPAN).Mmax;
    tri.setAttribute('d', `M${xA} ${y0} L${x.toFixed(1)} ${(y0 - M * mScale).toFixed(1)} L${xB} ${y0} Z`);
    setLine(arrow, x, y - 52, x, y - 7);
    val.setAttribute('x', x.toFixed(1));
    val.setAttribute('y', (y0 - M * mScale - 8).toFixed(1));
    val.textContent = `${fmt(M, 0)} N·m`;
  });
}

// ------------------------------------------------------------------ 3. Stress against diameter

function stressPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const p = plot(root, { x: 52, y: 26, w: 310, h: 220, x0: 20, x1: 50, y0: 0, y1: 160 }, {
    xTicks: [20, 30, 40, 50],
    yTicks: [0, 40, 80, 120, 160],
    xName: lt(L('d, mm', 'd, mm')),
    yName: lt(L('σv, MPa', 'σv, MPa')),
    id: 'gs',
  });
  const mv = Math.hypot(BEAM.Mmax * 1000, Math.sqrt(0.75) * TORQUE * 1000);
  const sv = (d: number): number => (32 * mv) / (Math.PI * d ** 3);
  const pts: [number, number][] = [];
  for (let d = 20; d <= 50; d += 0.5) pts.push([d, Math.min(160, sv(d))]);
  p.line(pts, INK, { width: 2.2 });
  p.line([[20, SIGMA_ADM], [50, SIGMA_ADM]], ACC, { width: 1.5, dash: '6 4' });
  p.text(50, SIGMA_ADM, lt(L('допустимо, C45', 'allowed, C45')), { color: ACC, dx: -90, dy: -6, size: 12 });
  p.dot(D_MIN, SIGMA_ADM, ACC, 4.5);
  p.text(D_MIN, SIGMA_ADM, `${fmt(D_MIN, 1)} mm`, { color: ACC, dx: 8, dy: -10, size: 12 });
  p.dot(DIA.seat, SIGMA_V, BLUE, 5);
  p.text(DIA.seat, SIGMA_V, lt(L(`ø40: ${fmt(SIGMA_V, 1)} MPa`, `ø40: ${fmt(SIGMA_V, 1)} MPa`)), { color: BLUE, dx: -4, dy: -12, size: 12 });
  // A dot running along the curve: the check of a smaller or a larger shaft.
  const run = p.dot(20, 0, GREEN, 4);
  return animated(root, (t) => {
    const d = 23 + (Math.sin(t * 0.6) * 0.5 + 0.5) * 26;
    run.setAttribute('cx', p.X(d).toFixed(1));
    run.setAttribute('cy', p.Y(Math.min(160, sv(d))).toFixed(1));
  });
}

// ------------------------------------------------------------------ 4. Critical speed

function criticalPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const zeta = 0.06;
  const amp = (r: number): number => 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
  const p = plot(root, { x: 52, y: 96, w: 310, h: 160, x0: 0, x1: 2, y0: 0, y1: 6 }, {
    xTicks: [0, 0.5, 1, 1.5, 2],
    yTicks: [0, 2, 4, 6],
    xName: lt(L('n / n_cr', 'n / n_cr')),
    yName: lt(L('провисване', 'sag')),
    id: 'gc',
  });
  const pts: [number, number][] = [];
  for (let r = 0; r <= 2; r += 0.01) pts.push([r, Math.min(6, amp(r))]);
  p.line(pts, INK, { width: 2.2 });
  p.line([[0.75, 0], [0.75, 6]], GREEN, { width: 1, dash: '4 4' });
  p.line([[1.3, 0], [1.3, 6]], GREEN, { width: 1, dash: '4 4' });
  p.text(1.02, 5.6, lt(L('резонанс', 'resonance')), { color: ACC, size: 12, anchor: 'start' });
  p.dot(RPM / N_CRIT, 1, BLUE, 5);
  p.text(RPM / N_CRIT, 1, lt(L('моделът', 'the model')), { color: BLUE, dx: 8, dy: -10, size: 12, anchor: 'start' });
  // A small shaft whirling above the plot: its bow follows the dot on the curve.
  const xs = 120;
  const xe = 300;
  const yc = 50;
  svg('circle', { cx: xs, cy: yc, r: 4, fill: INK }, root);
  svg('circle', { cx: xe, cy: yc, r: 4, fill: INK }, root);
  const bow = svg('path', { fill: 'none', stroke: INK, 'stroke-width': 3 }, root);
  const disc = svg('ellipse', { rx: 5, ry: 16, fill: '#6d7a88', stroke: INK }, root);
  const run = p.dot(0, 1, ACC, 4);
  const speed = label(root, 60, 54, '', { size: 12, color: ACC, anchor: 'middle', weight: 700 });
  return animated(root, (t) => {
    const r = ((t * 0.18) % 1) * 2;
    const a = Math.min(6, amp(r));
    run.setAttribute('cx', p.X(r).toFixed(1));
    run.setAttribute('cy', p.Y(a).toFixed(1));
    const off = Math.sin(t * 9) * a * 4.5;
    const xm = (xs + xe) / 2;
    bow.setAttribute('d', `M${xs} ${yc} Q${xm} ${(yc + 2 * off).toFixed(1)} ${xe} ${yc}`);
    disc.setAttribute('cx', String(xm));
    disc.setAttribute('cy', (yc + off).toFixed(1));
    speed.textContent = `${fmt(r, 1)} n_cr`;
  });
}

// ------------------------------------------------------------------ Overload and fatigue

const J = analyse(DEFAULT_CONFIG);
const FT = failureTorques(J);
/** The seat under the gear at the model's power (turned, Rz 16) and at 75 kW with a rough surface (Rz 63). */
const SEAT = seatFatigue(J, POWER_KW, 16);
const HARD = seatFatigue(J, 75, 63);
const HARD_HOURS = HARD.N / RPM / 60;
const LADDER_MAX = Math.ceil((FT.tooth * 1.15) / 50) * 50;

const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Шпонките се смачкват', 'The keys crush'), at: FT.keys, kind: 'function' },
    { label: L('Каналите се смачкват', 'The keyways crush'), at: FT.keyways, kind: 'function' },
    { label: L('Лагерът се вдлъбва (C0)', 'The bearing dents (C0)'), at: FT.bearing, kind: 'function' },
    { label: L('Краят на вала се провлачва', 'The shaft end yields'), at: FT.endYield, kind: 'yield' },
    { label: L('Зъбът се чупи', 'A tooth breaks'), at: FT.tooth, kind: 'fracture' },
    { label: L('Седлото се провлачва', 'The seat yields'), at: FT.seatYield, kind: 'yield' },
  ],
  nominal: TORQUE,
  max: LADDER_MAX,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

const fatiguePage = wohlerIllustration({
  curves: [
    { label: L('гладък образец', 'smooth specimen'), sigmaD: C45.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#8a96a3', dashed: true },
    { label: L('седло, струговано', 'seat, turned'), sigmaD: SEAT.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: BLUE },
    { label: L('седло, грубо, 75 kW', 'seat, rough, 75 kW'), sigmaD: HARD.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#d24a3a' },
  ],
  spots: [
    { label: L(`${fmt(POWER_KW, 1)} kW`, `${fmt(POWER_KW, 1)} kW`), sigmaA: SEAT.sigmaA, color: GREEN, curve: 1 },
    { label: L('75 kW', '75 kW'), sigmaA: HARD.sigmaA, color: '#d24a3a', curve: 2 },
  ],
  caption: L('каналът, размерът и грапавината свалят кривата', 'the keyway, the size and the roughness lower the curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'loads',
    title: L('Какво носи валът', 'What a shaft carries'),
    sentences: [
      L(`Моментът **T = ${fmt(TORQUE, 1)} N·m** влиза от съединителя и излиза през колелото – между тях валът се ==усуква==.`, `The torque **T = ${fmt(TORQUE, 1)} N·m** comes in at the coupling and goes out through the gear – between them the shaft ==twists==.`),
      L(`Зъбите на колелото ø${GEAR_D} получават сила Ft = 2·T/d = ${fmt(TOOTH.Ft, 0)} N и радиална Fr = ${fmt(TOOTH.Fr, 0)} N.`, `The teeth of the ø${GEAR_D} gear get a force Ft = 2·T/d = ${fmt(TOOTH.Ft, 0)} N and a radial Fr = ${fmt(TOOTH.Fr, 0)} N.`),
      L(`Заедно те дават **F = ${fmt(F, 0)} N**, която ==огъва== вала между лагерите.`, `Together they make **F = ${fmt(F, 0)} N**, which ==bends== the shaft between the bearings.`),
      L(`Лагерите я делят обратно на разстоянията: по-близкият A носи ${fmt(BEAM.RA, 0)} N, B – само ${fmt(BEAM.RB, 0)} N.`, `The bearings share it inversely to their distances: the nearer A carries ${fmt(BEAM.RA, 0)} N, B only ${fmt(BEAM.RB, 0)} N.`),
    ],
    annotations: {
      caption: L('фиг. 1 – валът като греда на две опори', 'fig. 1 – the shaft as a beam on two supports'),
      formulaNote: L('a + b = L; RA + RB = F', 'a + b = L; RA + RB = F'),
      sticky: L('Ос само се огъва, **валът** се огъва и усуква.', 'An axle only bends, a **shaft** bends and twists.'),
    },
    formula: 'R<sub>A</sub> = F · b / L,  R<sub>B</sub> = F · a / L',
    illustration: loadsPage,
  },
  {
    id: 'moment',
    title: L('Огъващ момент по дължината', 'Bending moment along the shaft'),
    sentences: [
      L('В лагерите огъващият момент е нула; към силата расте ==линейно== и е най-голям под нея.', 'At the bearings the bending moment is zero; towards the force it grows ==linearly== and is largest under it.'),
      L(`В модела M = F·a·b/L = **${fmt(BEAM.Mmax, 1)} N·m** под колелото.`, `In the model M = F·a·b/L = **${fmt(BEAM.Mmax, 1)} N·m** under the gear.`),
      L('Колкото по-близо до лагер е колелото, толкова по-малък е моментът – най-лошо е по средата: F·L/4.', 'The nearer the gear is to a bearing, the smaller the moment – the worst is in the middle: F·L/4.'),
      L('Затова колелата се слагат __близо до лагерите__, а лагерите – близо едно до друго.', 'That is why gears are put __close to the bearings__, and the bearings close together.'),
    ],
    annotations: {
      caption: L('фиг. 2 – диаграмата на момента следва силата', 'fig. 2 – the moment diagram follows the force'),
      formulaNote: L('M в N·mm, когато F е в N, а a, b, L в mm', 'M in N·mm when F is in N and a, b, L in mm'),
    },
    formula: 'M<sub>max</sub> = F · a · b / L',
    illustration: momentPage,
  },
  {
    id: 'stress',
    title: L('Огъване и усукване заедно', 'Bending and torsion together'),
    sentences: [
      L('Огъването дава σ = 32·M/(π·d³), усукването τ = 16·T/(π·d³); заедно – ==еквивалентно напрежение== σv = √(σ² + 3τ²).', 'Bending gives σ = 32·M/(π·d³), torsion τ = 16·T/(π·d³); together – an ==equivalent stress== σv = √(σ² + 3τ²).'),
      L(`Напрежението пада с **куба** на диаметъра: валът ø${fmt(D_MIN, 1)} би стигнал допустимите ${SIGMA_ADM} MPa.`, `The stress drops with the **cube** of the diameter: a ø${fmt(D_MIN, 1)} shaft would reach the allowed ${SIGMA_ADM} MPa.`),
      L(`Под колелото валът е ø40 и работи само при ${fmt(SIGMA_V, 1)} MPa – диаметрите идват от лагерите и рамото.`, `Under the gear the shaft is ø40 and works at only ${fmt(SIGMA_V, 1)} MPa – the diameters come from the bearings and the collar.`),
      L('Допустимото напрежение е ниско, защото покрива __умората__ и концентрацията при рамото и канала.', 'The allowed stress is low because it covers __fatigue__ and the stress raisers at the collar and the keyway.'),
    ],
    annotations: {
      caption: L('фиг. 3 – еквивалентно напрежение под колелото според диаметъра', 'fig. 3 – the equivalent stress under the gear against the diameter'),
      warning: L('Рамо с остър ъгъл удвоява напрежението – закръгление **r ≥ 1 mm**.', 'A sharp-cornered shoulder doubles the stress – a fillet **r ≥ 1 mm**.'),
    },
    formula: 'd ≥ ∛(32 · √(M² + 0,75·T²) / (π · σ<sub>adm</sub>))',
    illustration: stressPage,
  },
  {
    id: 'critical',
    title: L('Коравина и критични обороти', 'Stiffness and critical speed'),
    sentences: [
      L(`Валът провисва под колелото само с **${fmt(DEFLECTION * 1000, 1)} µm** – допустимите за зацепването са ${fmt(DEFLECTION_ADM * 1000, 0)} µm.`, `The shaft sags under the gear by only **${fmt(DEFLECTION * 1000, 1)} µm** – the mesh allows ${fmt(DEFLECTION_ADM * 1000, 0)} µm.`),
      L('Всеки вал с маса е пружина: при ==критичните обороти== той резонира и провисването расте без граница.', 'Every shaft with a mass is a spring: at the ==critical speed== it resonates and the sag grows without limit.'),
      L('Критичните обороти идват от провисването под собственото тегло: колкото по-мек е валът, толкова по-ниски са.', 'The critical speed follows from the sag under the own weight: the softer the shaft, the lower it is.'),
      L(`Моделът е къс и дебел – работи при ${RPM} min⁻¹, далеч под критичните. Дълги тънки валове (вентилатори) трябва да се проверяват.`, `The model is short and thick – it runs at ${RPM} min⁻¹, far below the critical speed. Long thin shafts (fans) must be checked.`),
    ],
    annotations: {
      caption: L('фиг. 4 – провисване при въртене спрямо n / n_cr', 'fig. 4 – sag while turning against n / n_cr'),
      formulaNote: L('g = 9810 mm/s², y в mm → n в min⁻¹', 'g = 9810 mm/s², y in mm → n in min⁻¹'),
      sticky: L('Работи се **под 0,75** или **над 1,3** от критичните – през резонанса се минава бързо.', 'Run **below 0.75** or **above 1.3** of the critical speed – pass through resonance quickly.'),
    },
    formula: 'n<sub>cr</sub> = (30/π) · √(g / y)',
    illustration: criticalPage,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(TORQUE, 1)} N·m. Първи отказват ==шпонките== – при ${fmt(FT.keys, 0)} N·m, над ${fmt(Math.floor(FT.keys / TORQUE), 0)} пъти повече.`, `The nominal torque is ${fmt(TORQUE, 1)} N·m. The ==keys== give way first – at ${fmt(FT.keys, 0)} N·m, over ${fmt(Math.floor(FT.keys / TORQUE), 0)} times as much.`),
      L(`Следват каналите (${fmt(FT.keyways, 0)}), лагерът – статичната му товароносимост C0 (${fmt(FT.bearing, 0)}), краят на вала (${fmt(FT.endYield, 0)}) и зъбът (${fmt(FT.tooth, 0)} N·m).`, `Then the keyways (${fmt(FT.keyways, 0)}), the bearing – its static load rating C0 (${fmt(FT.bearing, 0)}), the shaft end (${fmt(FT.endYield, 0)}) and the tooth (${fmt(FT.tooth, 0)} N·m).`),
      L(`Седлото под колелото издържа до ${fmt(FT.seatYield, 0)} N·m: валът е оразмерен за **коравина**, не за якост.`, `The seat under the gear holds up to ${fmt(FT.seatYield, 0)} N·m: the shaft is sized for **stiffness**, not for strength.`),
      L('Слабото звено е евтиното и лесно сменяемо: __шпонката__.', 'The weak link is the cheap one that is easy to replace: __the key__.'),
    ],
    annotations: {
      caption: L('фиг. – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('резерв до всеки отказ', 'the reserve to each failure'),
      sticky: L('Инструментът **Претоварване** в Модел оцветява частите в 3D.', 'The **Overload** tool in Model colours the parts in 3D.'),
    },
    formula: 'S = T<sub>fail</sub> / T<sub>nom</sub>',
    illustration: overloadPage,
  },
  {
    id: 'fatigue',
    title: L('Умората на седлото', 'Fatigue of the seat'),
    sentences: [
      L('Огъването под колелото стои, валът се върти през него: всяка точка минава ==от опън в натиск== веднъж на оборот.', 'The bending under the gear stands still and the shaft turns through it: every point goes ==from tension to compression== once a turn.'),
      L(`Гладкият образец от C45 издържа σbW = ${C45.sigmaBW} MPa. Каналът (βk = ${fmt(BETA_KEYWAY, 2)}), ø${fmt(J.cfg.d, 0)} и грапавината го свалят до σD ≈ ${fmt(SEAT.sigmaD, 0)} MPa.`, `A smooth C45 specimen withstands σbW = ${C45.sigmaBW} MPa. The keyway (βk = ${fmt(BETA_KEYWAY, 2)}), ø${fmt(J.cfg.d, 0)} and the roughness bring it down to σD ≈ ${fmt(SEAT.sigmaD, 0)} MPa.`),
      L(`При ${fmt(POWER_KW, 1)} kW σa = ${fmt(SEAT.sigmaA, 1)} MPa – S = ${fmt(SEAT.S, 1)}: коравият вал живее **вечно**.`, `At ${fmt(POWER_KW, 1)} kW σa = ${fmt(SEAT.sigmaA, 1)} MPa – S = ${fmt(SEAT.S, 1)}: the stiff shaft lasts **for ever**.`),
      L(`При 75 kW и грубо струговане седлото се чупи след ${lt(cyclesText(HARD.N))} оборота – __около ${fmt(Math.round(HARD_HOURS), 0)} часа__.`, `At 75 kW with a rough surface the seat breaks after ${lt(cyclesText(HARD.N))} turns – __about ${fmt(Math.round(HARD_HOURS), 0)} hours__.`),
    ],
    annotations: {
      caption: L('фиг. – пунктир: гладкият образец, плътно: седлото с канал', 'fig. – dashed: the smooth specimen, solid: the seat with its keyway'),
      formulaNote: L('DIN 743: концентратор, размер, повърхност', 'DIN 743: notch, size, surface'),
      warning: L('Шлифоването на седлото вдига трайната якост – грапавината я сваля.', 'Grinding the seat raises the endurance limit – roughness lowers it.'),
    },
    formula: 'σ<sub>D</sub> = σ<sub>bW</sub> / (β<sub>k</sub>/K<sub>2</sub> + 1/K<sub>F</sub> − 1)',
    illustration: fatiguePage,
  },
];
