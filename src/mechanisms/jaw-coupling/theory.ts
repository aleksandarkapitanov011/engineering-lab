/**
 * Notebook pages of the jaw coupling: how the jaws and the spider pass the torque, how a size is chosen with the
 * operating and the temperature factor, the pressure on the legs and the twist of the spider, and the three kinds of
 * misalignment with the force they put on the bearings. Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { setLine } from '../common/plot';
import { elastomerTemperatureFactor, vibrationFrequencyFactor } from '../../core/engineering';
import { ladderIllustration, wohlerIllustration } from '../common/studyPages';
import { BETA_KEYWAY, PUMP_STEEL, SHAFT_K, SHAFT_ND, TKW_SHARE, fatigueOf } from './fatigue';
import { failureTorques } from './overload';
import { ALLOW, BORE, COUPLING, C_RADIAL, J0, JAW_H, KA_PUMP, LEG_W, OVERLAP, POWER_KW, RM, RPM, START_RATIO, TEMP_C } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const DIM = 'var(--text-dim)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const RED = '#d24a3a';
const STEEL = '#c9d3dd';
const STEEL2 = '#9aa8b6';
const LEG = '#e0714f';
const deg = Math.PI / 180;

/** Path of an annular sector centred at (cx, cy), angles in rad (SVG y downwards: a positive angle turns clockwise). */
function sectorPath(cx: number, cy: number, ri: number, ro: number, a0: number, a1: number): string {
  const p = (r: number, a: number): string => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(ro, a0)} A${ro} ${ro} 0 ${big} 1 ${p(ro, a1)} L${p(ri, a1)} A${ri} ${ri} 0 ${big} 0 ${p(ri, a0)} Z`;
}

// ------------------------------------------------------------------ 1. How the torque goes across

function torquePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'ct', ACC);
  const cx = 140;
  const cy = 150;
  const k = 2.6; // px per mm
  const ri = COUPLING.jawRi * k;
  const ro = COUPLING.jawRo * k;
  const g = svg('g', {}, root);
  svg('circle', { cx, cy, r: ro + 6, fill: 'none', stroke: DIM, 'stroke-width': 1, 'stroke-dasharray': '3 3' }, root);
  const span = COUPLING.jawDeg * deg;
  const legSpan = LEG_W / RM;
  for (let i = 0; i < 3; i++) {
    const a = (-90 + i * 120) * deg;
    const b = (-30 + i * 120) * deg;
    svg('path', { d: sectorPath(cx, cy, ri, ro, a - span / 2, a + span / 2), fill: BLUE, stroke: INK, 'stroke-width': 1.2 }, g);
    svg('path', { d: sectorPath(cx, cy, ri, ro, b - span / 2, b + span / 2), fill: STEEL2, stroke: INK, 'stroke-width': 1.2 }, g);
  }
  for (let i = 0; i < 6; i++) {
    const a = (-60 + i * 60) * deg;
    svg('path', { d: sectorPath(cx, cy, ri + 1, ro - 1, a - legSpan / 2 + 0.01, a + legSpan / 2 - 0.01), fill: LEG, stroke: INK, 'stroke-width': 1 }, g);
  }
  svg('circle', { cx, cy, r: ri - 2, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, g);
  svg('circle', { cx, cy, r: (19 * k) / 1.3, fill: 'var(--paper, #fff)', stroke: INK, 'stroke-width': 1.2 }, g);
  // The turning direction.
  const arc = svg('path', { d: '', fill: 'none', stroke: ACC, 'stroke-width': 2.6, 'marker-end': 'url(#ah-ct)' }, root);
  const r = ro + 18;
  arc.setAttribute('d', `M${cx + r * Math.cos(-150 * deg)} ${cy + r * Math.sin(-150 * deg)} A${r} ${r} 0 0 1 ${cx + r * Math.cos(-100 * deg)} ${cy + r * Math.sin(-100 * deg)}`);
  label(root, cx - 70, 26, `T = ${fmt(J0.T, 1)} N·m`, { size: 14, color: ACC, weight: 700 });
  // Key.
  const lx = 268;
  const items: [string, LText][] = [
    [BLUE, L('гърбица на главина A (двигател)', 'jaw of hub A (motor)')],
    [LEG, L('крак на звездата', 'leg of the spider')],
    [STEEL2, L('гърбица на главина B (помпа)', 'jaw of hub B (pump)')],
  ];
  items.forEach(([c, t], i) => {
    svg('rect', { x: lx, y: 96 + i * 34, width: 16, height: 16, rx: 2, fill: c, stroke: INK, 'stroke-width': 1 }, root);
    const words = lt(t).split(' ');
    label(root, lx + 22, 108 + i * 34, words.slice(0, 3).join(' '), { size: 11.5, anchor: 'start' });
    if (words.length > 3) label(root, lx + 22, 121 + i * 34, words.slice(3).join(' '), { size: 11.5, anchor: 'start', color: DIM });
  });
  label(root, lx, 222, lt(L('A бута 3 крака,', 'A pushes 3 legs,')), { size: 12, anchor: 'start', weight: 700 });
  label(root, lx, 238, lt(L('те бутат B.', 'they push B.')), { size: 12, anchor: 'start', weight: 700 });
  label(root, lx, 258, lt(L('Без метал в метал.', 'No metal on metal.')), { size: 11, anchor: 'start', color: DIM });
  return animated(root, (t) => {
    g.setAttribute('transform', `rotate(${(t * 40) % 360} ${cx} ${cy})`);
  });
}

// ------------------------------------------------------------------ 2. Choosing the size

function sizePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 150, r: 380, t: 40, b: 250 };
  const tMax = 400;
  const X = (v: number): number => box.l + (v / tMax) * (box.r - box.l);
  for (let v = 0; v <= tMax; v += 100) {
    svg('line', { x1: X(v), y1: box.t - 6, x2: X(v), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(v), box.b + 16, String(v), { size: 11, color: DIM });
  }
  label(root, box.r, box.b + 32, 'N·m', { size: 12, anchor: 'end', weight: 600 });
  const rows: { name: LText; v: number; c: string; limit?: number }[] = [
    { name: L('T от мощността', 'T from the power'), v: J0.T, c: BLUE },
    { name: L(`× KA ${fmt(KA_PUMP, 2)}`, `× KA ${fmt(KA_PUMP, 2)}`), v: J0.T * KA_PUMP, c: BLUE },
    { name: L(`× St ${fmt(J0.St, 1)} (${TEMP_C} °C)`, `× St ${fmt(J0.St, 1)} (${TEMP_C} °C)`), v: J0.Treq, c: ACC, limit: COUPLING.TKN },
    { name: L(`пускане ×${fmt(START_RATIO, 1)} × St`, `start ×${fmt(START_RATIO, 1)} × St`), v: J0.Tstart * J0.St, c: RED, limit: COUPLING.TKmax },
  ];
  const bars = rows.map((row, i) => {
    const y = box.t + 10 + i * 50;
    label(root, box.l - 8, y + 15, lt(row.name), { size: 11.5, anchor: 'end' });
    const bar = svg('rect', { x: box.l, y, width: 0, height: 22, fill: row.c, opacity: 0.85, rx: 2 }, root);
    if (row.limit) {
      svg('line', { x1: X(row.limit), y1: y - 6, x2: X(row.limit), y2: y + 28, stroke: GREEN, 'stroke-width': 2.4 }, root);
      label(root, X(row.limit) - 4, y - 9, row.limit === COUPLING.TKN ? `T_KN = ${COUPLING.TKN}` : `T_Kmax = ${COUPLING.TKmax}`, { size: 11, anchor: 'end', color: GREEN, weight: 700 });
    }
    const val = label(root, 0, y + 16, '', { size: 11.5, anchor: 'start', weight: 700 });
    return { row, bar, val };
  });
  return animated(root, (t) => {
    const u = Math.min(1, (t % 6) / 2.5);
    for (const b of bars) {
      const v = b.row.v * u;
      b.bar.setAttribute('width', String(X(v) - box.l));
      b.val.setAttribute('x', String(X(v) + 5));
      b.val.textContent = fmt(v, 0);
    }
  });
}

// ------------------------------------------------------------------ 3. Pressure on the legs and twist

function legPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'lf', RED);
  // One leg between two jaws, seen from the end, drawn large: the jaw of A pushes, the jaw of B holds.
  const k = 6.2; // px per mm on the mean radius
  const y0 = 100;
  const hh = JAW_H * k;
  const w = LEG_W * k;
  const jw = 2 * Math.PI * RM * (COUPLING.jawDeg / 360) * k * 0.55;
  const x0 = 200 - w / 2;
  const jawA = svg('rect', { y: y0, width: jw, height: hh, fill: BLUE, stroke: INK, 'stroke-width': 1.4, rx: 3 }, root);
  const leg = svg('rect', { y: y0 + 2, height: hh - 4, fill: LEG, stroke: INK, 'stroke-width': 1.4, rx: 6 }, root);
  svg('rect', { x: x0 + w, y: y0, width: jw, height: hh, fill: STEEL2, stroke: INK, 'stroke-width': 1.4, rx: 3 }, root);
  label(root, x0 - jw / 2, y0 - 10, lt(L('гърбица A', 'jaw A')), { size: 12, color: BLUE, weight: 700 });
  label(root, x0 + w + jw / 2, y0 - 10, lt(L('гърбица B', 'jaw B')), { size: 12, weight: 700 });
  label(root, 200, y0 + hh + 20, lt(L(`крак: ${fmt(JAW_H, 0)} × ${fmt(OVERLAP, 0)} mm`, `leg: ${fmt(JAW_H, 0)} × ${fmt(OVERLAP, 0)} mm`)), { size: 11.5, color: DIM });
  const arrow = svg('line', { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-lf)' }, root);
  const fText = label(root, 10, y0 + hh / 2 - 14, '', { size: 12.5, color: RED, weight: 700, anchor: 'start' });
  const pText = label(root, 200, 250, '', { size: 14, color: ACC, weight: 700 });
  const phiText = label(root, 200, 272, '', { size: 12, color: DIM });
  return animated(root, (t) => {
    // The torque swings between half and the start torque; the squeeze is drawn 8 times larger.
    const s = 0.5 + (START_RATIO - 0.5) * (0.5 - 0.5 * Math.cos(t * 1.4));
    const T = J0.T * s;
    const squeeze = J0.squeeze * s * 8 * k;
    const xL = x0 + squeeze;
    jawA.setAttribute('x', String(xL - jw));
    leg.setAttribute('x', String(xL + 1));
    leg.setAttribute('width', String(Math.max(4, w - squeeze - 2)));
    setLine(arrow, xL - jw - 46, y0 + hh / 2, xL - jw - 6, y0 + hh / 2);
    fText.textContent = `F = ${fmt((J0.legF * s) / 1000, 2)} kN`;
    pText.textContent = lt(L(`T = ${fmt(T, 0)} N·m → p = ${fmt(J0.p * s, 2)} MPa`, `T = ${fmt(T, 0)} N·m → p = ${fmt(J0.p * s, 2)} MPa`));
    phiText.textContent = lt(L(`усукване φ = ${fmt(((J0.twist * s) / deg), 2)}° (свиване ×8)`, `twist φ = ${fmt((J0.twist * s) / deg, 2)}° (squeeze ×8)`));
  });
}

// ------------------------------------------------------------------ 4. Misalignment

function misalignPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const y = 130;
  const cx = 200;
  const k = 1.5;
  const hubW = COUPLING.hubL * k;
  const hubH = COUPLING.D * k * 0.5;
  // Hub A fixed on the left, hub B moves: radial offset, angle, axial gap – each in turn, drawn 60 times larger.
  svg('line', { x1: 20, y1: y, x2: cx - 18, y2: y, stroke: INK, 'stroke-width': 0.8, 'stroke-dasharray': '10 3 2 3' }, root);
  svg('rect', { x: 20, y: y - 10, width: cx - 18 - hubW - 20, height: 20, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, root);
  svg('rect', { x: cx - 18 - hubW, y: y - hubH / 2, width: hubW, height: hubH, fill: BLUE, stroke: INK, 'stroke-width': 1.4, rx: 2 }, root);
  const right = svg('g', {}, root);
  svg('rect', { x: 0, y: -hubH / 2, width: hubW, height: hubH, fill: STEEL2, stroke: INK, 'stroke-width': 1.4, rx: 2 }, right);
  svg('rect', { x: hubW, y: -10, width: 120, height: 20, fill: STEEL, stroke: INK, 'stroke-width': 1.2 }, right);
  svg('line', { x1: -10, y1: 0, x2: hubW + 130, y2: 0, stroke: INK, 'stroke-width': 0.8, 'stroke-dasharray': '10 3 2 3' }, right);
  const spider = svg('rect', { y: y - hubH / 2 + 6, height: hubH - 12, fill: LEG, stroke: INK, 'stroke-width': 1.2, rx: 2 }, root);
  const title = label(root, cx, 32, '', { size: 15, weight: 700, color: ACC });
  const allow = label(root, cx, 250, '', { size: 12.5, weight: 700 });
  const force = label(root, cx, 272, '', { size: 12, color: RED });
  const kinds: { name: LText; allow: LText; force?: LText }[] = [
    {
      name: L('радиална ΔKr', 'radial ΔKr'),
      allow: L(`допуска се ${fmt(ALLOW.radial, 2)} mm`, `${fmt(ALLOW.radial, 2)} mm allowed`),
      force: L(`→ Fr = ${fmt(C_RADIAL * ALLOW.radial, 0)} N в лагерите (върти се с вала)`, `→ Fr = ${fmt(C_RADIAL * ALLOW.radial, 0)} N on the bearings (turns with the shaft)`),
    },
    { name: L('ъглова ΔKw', 'angular ΔKw'), allow: L(`допуска се ${fmt(ALLOW.angularDeg, 1)}°`, `${fmt(ALLOW.angularDeg, 1)}° allowed`) },
    { name: L('осова ΔKa', 'axial ΔKa'), allow: L(`допуска се ${fmt(ALLOW.axial, 1)} mm`, `${fmt(ALLOW.axial, 1)} mm allowed`) },
  ];
  return animated(root, (t) => {
    const i = Math.floor(t / 3.5) % 3;
    const u = Math.sin(Math.min(1, (t % 3.5) / 1.5) * (Math.PI / 2));
    const x = cx + 18;
    let dy = 0;
    let ang = 0;
    let dx = 0;
    if (i === 0) dy = 18 * u;
    if (i === 1) ang = 6 * u;
    if (i === 2) dx = 10 * u;
    right.setAttribute('transform', `translate(${x + dx} ${y + dy}) rotate(${ang} 0 0)`);
    spider.setAttribute('x', String(cx - 18));
    spider.setAttribute('width', String(36 + dx));
    title.textContent = lt(kinds[i].name);
    allow.textContent = lt(kinds[i].allow);
    force.textContent = kinds[i].force ? lt(kinds[i].force!) : '';
  });
}

// ------------------------------------------------------------------ 5. Overload and fatigue

const FT = failureTorques(J0);
const LADDER_MAX = Math.ceil((FT.jaws * 1.08) / 100) * 100;
/** A piston pump with the allowed offset: at 20 °C (St = 1, the base the temperature scales) and at the model's 40 °C. */
const COLD = fatigueOf(J0, 2, ALLOW.radial, 20);
const PISTON = fatigueOf(J0, 2, ALLOW.radial, TEMP_C);
const PISTON_ALONE = fatigueOf(J0, 2, 0, TEMP_C);
const WIDE = fatigueOf(J0, 0, 0.4, TEMP_C);

const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Краката на звездата се смачкват', 'The spider legs crush'), at: FT.spider, kind: 'function' },
    { label: L('Каналът в главина B', 'The keyway in hub B'), at: FT.hubKeywayB, kind: 'yield' },
    { label: L('Каналът в главина A', 'The keyway in hub A'), at: FT.hubKeywayA, kind: 'yield' },
    { label: L('Шпонка B се смачква', 'Key B crushes'), at: FT.keyB, kind: 'yield' },
    { label: L('Шпонка A се смачква', 'Key A crushes'), at: FT.keyA, kind: 'yield' },
    { label: L('Каналът във вала на двигателя', 'The keyway in the motor shaft'), at: FT.shaftKeywayA, kind: 'yield' },
    { label: L(`Валът ø${BORE.pump} се усуква`, `The ø${BORE.pump} shaft twists`), at: FT.pumpShaft, kind: 'yield' },
    { label: L('Гърбиците се огъват', 'The jaws bend'), at: FT.jaws, kind: 'yield' },
  ],
  nominal: J0.T,
  max: LADDER_MAX,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

/** The amplitude the spider takes against the frequency, as the spider warms from 20 to 80 °C, with the two vibrations. */
function vibrationPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const box = { l: 50, r: 380, t: 56, b: 236 };
  const TKW = COLD.TKW;
  const top = Math.ceil((1.2 * TKW) / 10) * 10;
  const X = (f: number): number => box.l + (Math.log10(f) / 3) * (box.r - box.l);
  const Y = (T: number): number => box.b - (T / top) * (box.b - box.t);
  for (const f of [1, 10, 100, 1000]) {
    svg('line', { x1: X(f), y1: box.t, x2: X(f), y2: box.b, stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, X(f), box.b + 16, String(f), { size: 11, color: DIM });
  }
  for (let T = 0; T <= top; T += 20) {
    svg('line', { x1: box.l, y1: Y(T), x2: box.r, y2: Y(T), stroke: 'var(--line)', 'stroke-width': 1 }, root);
    label(root, box.l - 6, Y(T) + 4, String(T), { size: 11, anchor: 'end', color: DIM });
  }
  label(root, box.r, box.b + 32, lt(L('честота f, Hz', 'frequency f, Hz')), { size: 12, anchor: 'end', weight: 600 });
  label(root, box.l, box.t - 8, 'T_W, N·m', { size: 12, anchor: 'start', weight: 600 });
  const curve = (St: number): string => {
    let d = '';
    for (let k = 0; k <= 60; k++) {
      const f = 10 ** ((3 * k) / 60);
      d += `${k ? 'L' : 'M'}${X(f).toFixed(1)} ${Y(TKW / (St * vibrationFrequencyFactor(f))).toFixed(1)} `;
    }
    return d;
  };
  svg('path', { d: curve(1), fill: 'none', stroke: DIM, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, root);
  label(root, X(1.3), Y(TKW) - 6, `T_KW = ${fmt(TKW, 0)} N·m (20 °C)`, { size: 11, anchor: 'start', color: DIM });
  const warm = svg('path', { d: curve(1), fill: 'none', stroke: BLUE, 'stroke-width': 2.4 }, root);
  const s = COLD.spider;
  const dot = (f: number, T: number, text: LText, dy: number) => {
    const c = svg('circle', { cx: X(f), cy: Y(T), r: 5, fill: GREEN }, root);
    label(root, X(f) + 8, Y(T) + dy, lt(text), { size: 11, anchor: 'start', weight: 700 });
    return c;
  };
  const pump = dot(s.fPump, s.TW, L(`бутална помпа ±${fmt(s.TW, 1)}`, `piston pump ±${fmt(s.TW, 1)}`), 18);
  const offset = dot(s.fTurn, s.Te, L(`несъосност ${fmt(ALLOW.radial, 2)} mm`, `offset ${fmt(ALLOW.radial, 2)} mm`), -9);
  const head = label(root, box.l, 24, '', { size: 13, anchor: 'start', weight: 700, color: ACC });
  return animated(root, (t) => {
    const u = 0.5 - 0.5 * Math.cos((t / 5) * Math.PI);
    const temp = 20 + 60 * u;
    const St = elastomerTemperatureFactor(temp);
    warm.setAttribute('d', curve(St));
    const pu = s.usePump * St;
    const ou = s.useOffset * St;
    pump.setAttribute('fill', pu >= 1 ? RED : GREEN);
    offset.setAttribute('fill', ou >= 1 ? RED : GREEN);
    head.textContent = lt(
      L(
        `${fmt(temp, 0)} °C, St = ${fmt(St, 2)}: ${fmt(100 * pu, 0)} % + ${fmt(100 * ou, 0)} % = ${fmt(100 * (pu + ou), 0)} %`,
        `${fmt(temp, 0)} °C, St = ${fmt(St, 2)}: ${fmt(100 * pu, 0)} % + ${fmt(100 * ou, 0)} % = ${fmt(100 * (pu + ou), 0)} %`,
      ),
    );
    head.setAttribute('fill', pu + ou >= 1 ? RED : ACC);
  });
}

const shaftPage = wohlerIllustration({
  curves: [
    { label: L('гладък образец', 'smooth specimen'), sigmaD: PUMP_STEEL.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 500, color: '#8a96a3', dashed: true },
    { label: L('краят на канала', 'the end of the keyway'), sigmaD: PISTON.shaft.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 500, color: BLUE },
  ],
  spots: [
    { label: L(`${fmt(ALLOW.radial, 2)} mm`, `${fmt(ALLOW.radial, 2)} mm`), sigmaA: PISTON.shaft.sigmaA, color: GREEN, curve: 1 },
    { label: L(`${fmt(0.4, 1)} mm`, `${fmt(0.4, 1)} mm`), sigmaA: WIDE.shaft.sigmaA, color: ACC, curve: 1 },
  ],
  caption: L('каналът, размерът и струговането свалят кривата', 'the keyway, the size and the turning lower the curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'torque',
    title: L('Как минава моментът', 'How the torque gets across'),
    sentences: [
      L(`Двигателят дава ${fmt(POWER_KW, 1)} kW при ${RPM} min⁻¹: T = 9550·P/n = **${fmt(J0.T, 1)} N·m**.`, `The motor gives ${fmt(POWER_KW, 1)} kW at ${RPM} min⁻¹: T = 9550·P/n = **${fmt(J0.T, 1)} N·m**.`),
      L('Всяка главина има по ==три гърбици==. Между тях стоят шестте крака на еластичната звезда.', 'Each hub has ==three jaws==. The six legs of the elastic spider stand between them.'),
      L('Гърбиците на A бутат трите крака пред себе си, а те – гърбиците на B. При обратно въртене работят другите три крака.', 'The jaws of A push the three legs in front of them, and those push the jaws of B. When it turns the other way, the other three legs work.'),
      L('Двете главини никъде не се допират: звездата __гаси ударите__ и позволява малка несъосност.', 'The two hubs touch nowhere: the spider __damps shocks__ and allows a small misalignment.'),
    ],
    annotations: {
      caption: L('фиг. 1 – съединителят, гледан по оста', 'fig. 1 – the coupling seen along its axis'),
      formulaNote: L('P в kW, n в min⁻¹ → T в N·m', 'P in kW, n in min⁻¹ → T in N·m'),
      sticky: L('Без звездата гърбиците пак въртят – съединителят е **fail-safe**, но чука.', 'Without the spider the jaws still drive – the coupling is **fail-safe**, but it knocks.'),
    },
    formula: 'T = 9550 · P / n',
    illustration: torquePage,
  },
  {
    id: 'size',
    title: L('Избор на размера', 'Choosing the size'),
    sentences: [
      L(`Съединителят се избира по ==номиналния си момент T_KN==, не по T на двигателя. Помпата е лек режим: KA = ${fmt(KA_PUMP, 2)}.`, `A coupling is chosen by its ==rated torque T_KN==, not by the motor’s T. A pump is an easy duty: KA = ${fmt(KA_PUMP, 2)}.`),
      L(`Под предпазителя е около ${TEMP_C} °C – полиуретанът е по-мек и St = ${fmt(J0.St, 1)}. Нужни са T·KA·St = **${fmt(J0.Treq, 0)} N·m**.`, `Under the guard it is about ${TEMP_C} °C – the polyurethane is softer and St = ${fmt(J0.St, 1)}. T·KA·St = **${fmt(J0.Treq, 0)} N·m** is needed.`),
      L(`При пускане двигателят дава ${fmt(START_RATIO, 1)} пъти T – ${fmt(J0.Tstart, 0)} N·m; срещу него стои максималният момент T_Kmax = ${COUPLING.TKmax} N·m.`, `At start the motor gives ${fmt(START_RATIO, 1)} times T – ${fmt(J0.Tstart, 0)} N·m; the maximum torque T_Kmax = ${COUPLING.TKmax} N·m stands against it.`),
      L(`Размерът с T_KN = ${COUPLING.TKN} N·m стига с резерв ${fmt(J0.safety, 1)} – той е избран заради __отвора ø38__ на двигателя, не заради момента.`, `The size with T_KN = ${COUPLING.TKN} N·m is enough with a margin of ${fmt(J0.safety, 1)} – it was chosen for the motor’s __ø38 bore__, not for the torque.`),
    ],
    annotations: {
      caption: L('фиг. 2 – от момента на двигателя до нужния T_KN', 'fig. 2 – from the motor torque to the T_KN needed'),
      formulaNote: L('KA: 1,0–1,25 за помпи и вентилатори, 1,5–2 за трошачки и бутални машини', 'KA: 1.0–1.25 for pumps and fans, 1.5–2 for crushers and piston machines'),
      warning: L('Над **80 °C** полиуретановата звезда не е за употреба.', 'Above **80 °C** a polyurethane spider must not be used.'),
    },
    formula: 'T<sub>KN</sub> ≥ T · K<sub>A</sub> · S<sub>t</sub>',
    illustration: sizePage,
  },
  {
    id: 'legs',
    title: L('Натиск по краката и усукване', 'Pressure on the legs and twist'),
    sentences: [
      L(`Трите натоварени крака са на среден радиус Rm = ${fmt(RM, 0)} mm. Всеки носи F = T/(3·Rm) = **${fmt(J0.legF, 0)} N**.`, `The three loaded legs sit on a mean radius Rm = ${fmt(RM, 0)} mm. Each carries F = T/(3·Rm) = **${fmt(J0.legF, 0)} N**.`),
      L(`Лицето на крака е ${fmt(JAW_H, 0)} × ${fmt(OVERLAP, 0)} mm: натискът е p = ${fmt(J0.p, 2)} MPa. При T_KN той би бил ${fmt(J0.pRated, 1)} MPa – за толкова е направена звездата.`, `The face of a leg is ${fmt(JAW_H, 0)} × ${fmt(OVERLAP, 0)} mm: the pressure is p = ${fmt(J0.p, 2)} MPa. At T_KN it would be ${fmt(J0.pRated, 1)} MPa – what the spider is made for.`),
      L(`Полиуретанът се ==свива==: краката поддават с ${fmt(J0.squeeze, 2)} mm и главините се завъртат една спрямо друга с ${fmt(J0.twist / deg, 2)}°.`, `The polyurethane ==gives==: the legs are squeezed by ${fmt(J0.squeeze, 2)} mm and the hubs turn against each other by ${fmt(J0.twist / deg, 2)}°.`),
      L(`Коравината C_T ≈ ${fmt(J0.CT, 0)} N·m/rad е __пружина__ между двигателя и помпата – тя смекчава ударите при пускане.`, `The stiffness C_T ≈ ${fmt(J0.CT, 0)} N·m/rad is a __spring__ between the motor and the pump – it softens the shocks at start.`),
    ],
    annotations: {
      caption: L('фиг. 3 – един крак между две гърбици, моментът расте до пусковия', 'fig. 3 – one leg between two jaws, the torque rising to the starting one'),
      formulaNote: L('z = 3 натоварени крака, h × l – лицето на крака', 'z = 3 loaded legs, h × l – the face of a leg'),
      sticky: L('По-твърда звезда (98 Shore A) носи повече, но **гаси по-малко**.', 'A harder spider (98 Shore A) carries more, but **damps less**.'),
    },
    formula: 'p = T / (z · R<sub>m</sub> · h · l),  φ = T / C<sub>T</sub>',
    illustration: legPage,
  },
  {
    id: 'misalign',
    title: L('Несъосност', 'Misalignment'),
    sentences: [
      L('Двете оси никога не са точно на една линия. Има три вида разминаване: ==радиално==, ==ъглово== и ==осово==.', 'The two axes are never exactly in line. There are three kinds of offset: ==radial==, ==angular== and ==axial==.'),
      L(`Звездата поема ${fmt(ALLOW.radial, 2)} mm радиално и ${fmt(ALLOW.angularDeg, 1)}° ъглово – но не безплатно: краката се огъват при всеки оборот и загряват.`, `The spider takes ${fmt(ALLOW.radial, 2)} mm radially and ${fmt(ALLOW.angularDeg, 1)}° angularly – but not for free: the legs flex every turn and warm up.`),
      L(`Радиалното разминаване дава сила Fr = C_r·ΔKr, която се върти с вала: при ${fmt(ALLOW.radial, 2)} mm това са **${fmt(C_RADIAL * ALLOW.radial, 0)} N** в лагерите на двигателя и помпата.`, `A radial offset gives a force Fr = C_r·ΔKr that turns with the shaft: at ${fmt(ALLOW.radial, 2)} mm that is **${fmt(C_RADIAL * ALLOW.radial, 0)} N** on the bearings of the motor and the pump.`),
      L('Затова машините се __центрират__ с индикатор или лазер – еластичният съединител не е извинение за лош монтаж.', 'That is why the machines are __lined up__ with a dial gauge or a laser – a flexible coupling is no excuse for poor fitting.'),
    ],
    annotations: {
      caption: L('фиг. 4 – трите вида несъосност (преувеличени)', 'fig. 4 – the three kinds of misalignment (exaggerated)'),
      formulaNote: L(`C_r ≈ ${fmt(C_RADIAL, 0)} N/mm за този размер`, `C_r ≈ ${fmt(C_RADIAL, 0)} N/mm for this size`),
      warning: L('Допуснатите стойности са за 1500 min⁻¹; при по-високи обороти те **падат**.', 'The allowed values are for 1500 min⁻¹; at higher speeds they **fall**.'),
    },
    formula: 'F<sub>r</sub> = C<sub>r</sub> · ΔK<sub>r</sub>',
    illustration: misalignPage,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(J0.T, 1)} N·m. Първа поддава ==звездата== – при T_Kmax / St = ${fmt(FT.spider, 0)} N·m, около ${fmt(FT.spider / J0.T, 1)} пъти повече.`, `The nominal torque is ${fmt(J0.T, 1)} N·m. The ==spider== gives way first – at T_Kmax / St = ${fmt(FT.spider, 0)} N·m, about ${fmt(FT.spider / J0.T, 1)} times as much.`),
      L('Тогава гърбиците опират метал в метал и пак въртят: съединителят е **fail-safe** – чука, но помпата не спира изведнъж.', 'Then the jaws meet metal on metal and still drive: the coupling is **fail-safe** – it knocks, but the pump does not stop at once.'),
      L(`После каналът в главина B на тънкия вал ø${BORE.pump} (${fmt(FT.hubKeywayB, 0)} N·m) – нормализираната главина е по-мека от шпонката – и шпонките (${fmt(FT.keyB, 0)} и ${fmt(FT.keyA, 0)} N·m).`, `Then the keyway in hub B on the thin ø${BORE.pump} shaft (${fmt(FT.hubKeywayB, 0)} N·m) – the normalised hub is softer than the key – and the keys (${fmt(FT.keyB, 0)} and ${fmt(FT.keyA, 0)} N·m).`),
      L(`Последни се огъват късите дебели гърбици – при ${fmt(FT.jaws, 0)} N·m. Слабото звено е евтиното и лесно сменяемо: __звездата__.`, `The short thick jaws bend last – at ${fmt(FT.jaws, 0)} N·m. The weak link is the cheap one that is easy to replace: __the spider__.`),
    ],
    annotations: {
      caption: L('фиг. – синьо: спира да работи, оранжево: провлачва се', 'fig. – blue: stops working, orange: yields'),
      formulaNote: L('St – температурата сваля и максималния момент', 'St – the temperature lowers the maximum torque too'),
      warning: L('По-твърдата звезда (98 Shore A) държи повече от канала в главина B – тогава **първа поддава стомана**.', 'The harder spider (98 Shore A) holds more than the keyway in hub B – then **steel gives way first**.'),
    },
    formula: 'T<sub>fail</sub> = T<sub>Kmax</sub> / S<sub>t</sub>,  p = 2·T / (d·(h − t<sub>1</sub>)·l<sub>w</sub>) = R<sub>e</sub>',
    illustration: overloadPage,
  },
  {
    id: 'vibration',
    title: L('Трептения и звездата', 'Vibration and the spider'),
    sentences: [
      L('Моментът на помпата не е гладък: лопатките, зъбите или буталата го ==пулсират== няколко пъти на оборот. Несъосността мачка и отпуска всеки крак веднъж на оборот.', 'The torque of a pump is not smooth: the vanes, the teeth or the pistons make it ==pulse== a few times a turn. An offset squeezes and lets go every leg once a turn.'),
      L(`Полиуретанът превръща част от всеки цикъл в топлина. Затова каталогът дава трайна амплитуда T_KW ≈ ${fmt(100 * TKW_SHARE, 0)} % от T_KN при 10 Hz – тук ${fmt(COLD.TKW, 0)} N·m.`, `Polyurethane turns part of each cycle into heat. So the catalogue gives a vibratory torque T_KW ≈ ${fmt(100 * TKW_SHARE, 0)} % of T_KN at 10 Hz – here ${fmt(COLD.TKW, 0)} N·m.`),
      L('Амплитудата се умножава с **St** (топлината) и със **Sf = √(f/10)** (честотата): бързото трептене грее повече.', 'The amplitude is multiplied by **St** (the heat) and by **Sf = √(f/10)** (the frequency): a fast vibration warms more.'),
      L(`Буталната помпа сама е ${fmt(100 * PISTON_ALONE.spider.use, 0)} %, несъосност ${fmt(ALLOW.radial, 2)} mm – ${fmt(100 * PISTON.spider.useOffset, 0)} %. Двете се събират: __${fmt(100 * PISTON.spider.use, 0)} %__ – звездата се напуква.`, `The piston pump alone is ${fmt(100 * PISTON_ALONE.spider.use, 0)} %, a ${fmt(ALLOW.radial, 2)} mm offset ${fmt(100 * PISTON.spider.useOffset, 0)} %. The two add up: __${fmt(100 * PISTON.spider.use, 0)} %__ – the spider cracks.`),
    ],
    annotations: {
      caption: L('фиг. – звездата загрява от 20 до 80 °C и кривата пада', 'fig. – the spider warms from 20 to 80 °C and the curve falls'),
      formulaNote: L('DIN 740-2; Sf = 1 до 10 Hz', 'DIN 740-2; Sf = 1 up to 10 Hz'),
      sticky: L('При бутална помпа центровката се прави **по-точно** от допуска в каталога.', 'With a piston pump the alignment is made **finer** than the catalogue allows.'),
    },
    formula: 'Σ T<sub>W</sub> · S<sub>t</sub> · S<sub>f</sub> ≤ T<sub>KW</sub>,  S<sub>f</sub> = √(f / 10)',
    illustration: vibrationPage,
  },
  {
    id: 'shaft-fatigue',
    title: L('Валът и несъосността', 'The shaft and the offset'),
    sentences: [
      L('Силата на несъосността стои, валът на помпата се върти през нея: всяко влакно в края на канала минава ==от опън в натиск== веднъж на оборот.', 'The force of the offset stands still and the pump shaft turns through it: every fibre at the end of the keyway goes ==from tension to compression== once a turn.'),
      L(`Гладкият образец от 1.4021 издържа σbW = ${PUMP_STEEL.sigmaBW} MPa. Краят на канала (βk = ${fmt(BETA_KEYWAY, 1)}), ø${BORE.pump} и струговането го свалят до σD ≈ ${fmt(PISTON.shaft.sigmaD, 0)} MPa.`, `A smooth 1.4021 specimen takes σbW = ${PUMP_STEEL.sigmaBW} MPa. The end of the keyway (βk = ${fmt(BETA_KEYWAY, 1)}), ø${BORE.pump} and the turning bring it down to σD ≈ ${fmt(PISTON.shaft.sigmaD, 0)} MPa.`),
      L(`При ${fmt(ALLOW.radial, 2)} mm σa = ${fmt(PISTON.shaft.sigmaA, 1)} MPa, при 0,4 mm – ${fmt(WIDE.shaft.sigmaA, 1)} MPa: валът е **десетки пъти** под трайната си якост.`, `At ${fmt(ALLOW.radial, 2)} mm σa = ${fmt(PISTON.shaft.sigmaA, 1)} MPa, at 0.4 mm ${fmt(WIDE.shaft.sigmaA, 1)} MPa: the shaft is **tens of times** below its endurance limit.`),
      L(`Несъосността не чупи стоманата – тя __изяжда звездата и лагерите__: при 0,4 mm в тях влизат ${fmt(WIDE.shaft.Fmis, 0)} N при всеки оборот.`, `An offset does not break the steel – it __eats the spider and the bearings__: at 0.4 mm ${fmt(WIDE.shaft.Fmis, 0)} N go into them every turn.`),
    ],
    annotations: {
      caption: L('фиг. – пунктир: гладкият образец, плътно: краят на канала', 'fig. – dashed: the smooth specimen, solid: the end of the keyway'),
      formulaNote: L('DIN 743: концентратор, размер, повърхност', 'DIN 743: notch, size, surface'),
      sticky: L('Инструментът **Умора** в Модел показва звездата и вала един до друг.', 'The **Fatigue** tool in Model shows the spider and the shaft side by side.'),
    },
    formula: 'σ<sub>a</sub> = M / W ≤ σ<sub>D</sub> = σ<sub>bW</sub> / (β<sub>k</sub>/K<sub>2</sub> + 1/K<sub>F</sub> − 1)',
    illustration: shaftPage,
  },
];
