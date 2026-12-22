/**
 * Notebook pages of the jaw coupling: how the jaws and the spider pass the torque, how a size is chosen with the
 * operating and the temperature factor, the pressure on the legs and the twist of the spider, and the three kinds of
 * misalignment with the force they put on the bearings. Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { setLine } from '../common/plot';
import { ALLOW, COUPLING, C_RADIAL, J0, JAW_H, KA_PUMP, LEG_W, OVERLAP, POWER_KW, RM, RPM, START_RATIO, TEMP_C } from './params';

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
];
