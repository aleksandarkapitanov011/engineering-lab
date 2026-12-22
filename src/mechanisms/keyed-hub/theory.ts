/**
 * Notebook pages of the keyed shaft–hub joint: how the key passes the torque (a turning cross-section with the
 * forces on the key's sides), the bearing pressure against the key length (a graph with the allowed pressures of a
 * steel and a cast iron hub), the kinds of shaft–hub joints and why a spline carries more than a key. Every number
 * comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { keyBearingPressure, splineBearingPressure } from '../../core/engineering';
import { animated, arcPath, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { plot } from '../common/plot';
import { D, KEY, KEY_LW, KEY_PRESSURE, KEY_SHEAR, LW_CAST, LW_STEEL, P_ALLOW, SPLINE, SPLINE_PRESSURE, TORQUE, analyse, DEFAULT_CONFIG, POWER_KW, RPM } from './params';
import { failureTorques } from './overload';
import { BETA, shaftFatigue } from './fatigue';
import { ladderIllustration, wohlerIllustration } from '../common/studyPages';
import { cyclesText } from '../common/study';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const SHAFT = '#c9d3dd';
const HUB = '#e4c9a8';

// ------------------------------------------------------------------ 1. How the key passes the torque

function transferPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'kt', ACC);
  const cx = 200;
  const cy = 150;
  const k = 3.4; // px per mm
  const r = (D / 2) * k;
  const R = 27.5 * k;
  const b = KEY.b * k;
  const t1 = KEY.t1 * k;
  const t2 = (KEY.t2 + 0.3) * k;
  const h = KEY.h * k;
  const turning = svg('g', {}, root);
  // Hub ring with its keyway (up), shaft with its keyway, key between them.
  const a0 = Math.asin(b / 2 / r);
  const hubPath =
    `M${cx + R} ${cy}A${R} ${R} 0 1 0 ${cx - R} ${cy}A${R} ${R} 0 1 0 ${cx + R} ${cy}Z` +
    `M${cx - b / 2} ${cy - r * Math.cos(a0)}L${cx - b / 2} ${cy - r - t2}L${cx + b / 2} ${cy - r - t2}L${cx + b / 2} ${cy - r * Math.cos(a0)}` +
    `A${r} ${r} 0 1 1 ${cx - b / 2} ${cy - r * Math.cos(a0)}Z`;
  svg('path', { d: hubPath, fill: HUB, stroke: INK, 'stroke-width': 1.6, 'fill-rule': 'evenodd' }, turning);
  const shaftPath =
    `M${cx + b / 2} ${cy - r * Math.cos(a0)}A${r} ${r} 0 1 1 ${cx - b / 2} ${cy - r * Math.cos(a0)}` +
    `L${cx - b / 2} ${cy - r + t1}L${cx + b / 2} ${cy - r + t1}Z`;
  svg('path', { d: shaftPath, fill: SHAFT, stroke: INK, 'stroke-width': 1.6 }, turning);
  svg('rect', { x: cx - b / 2, y: cy - r + t1 - h, width: b, height: h, fill: '#6d7a88', stroke: INK, 'stroke-width': 1.4 }, turning);
  // Forces on the key: the shaft pushes on its lower left side, the hub pushes back on its upper right side.
  const fShaft = svg('line', { stroke: ACC, 'stroke-width': 3, 'marker-end': 'url(#ah-kt)' }, turning);
  const fHub = svg('line', { stroke: BLUE, 'stroke-width': 3 }, turning);
  const set = (el: SVGElement, x1: number, y1: number, x2: number, y2: number): void => {
    el.setAttribute('x1', x1.toFixed(1));
    el.setAttribute('y1', y1.toFixed(1));
    el.setAttribute('x2', x2.toFixed(1));
    el.setAttribute('y2', y2.toFixed(1));
  };
  const yShaft = cy - r + t1 / 2;
  const yHub = cy - r - (h - t1) / 2;
  // The direction of turning.
  svg('path', { d: arcPath(cx, cy, R + 16, -145, -35), fill: 'none', stroke: INK, 'stroke-width': 1.4, 'marker-end': 'url(#ah-kt)' }, root);
  label(root, cx + R + 26, cy - R + 6, 'T', { size: 16, weight: 700, color: INK, anchor: 'start' });
  const lShaft = label(root, 52, 64, lt(L('валът бута шпонката', 'the shaft pushes the key')), { size: 12, color: ACC, anchor: 'start' });
  const lHub = label(root, 52, 82, lt(L('главината се съпротивлява', 'the hub pushes back')), { size: 12, color: BLUE, anchor: 'start' });
  label(root, 200, 284, lt(L(`F = 2·T/d = ${fmt((2 * TORQUE) / D, 2)} kN на страните на шпонката`, `F = 2·T/d = ${fmt((2 * TORQUE) / D, 2)} kN on the key’s sides`)), { size: 12, color: 'var(--text-dim)' });
  return animated(root, (t) => {
    const a = Math.sin(t * 0.6) * 18;
    turning.setAttribute('transform', `rotate(${a.toFixed(2)} ${cx} ${cy})`);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3) ** 2;
    const len = 34 * pulse;
    set(fShaft, cx - b / 2 - len - 4, yShaft, cx - b / 2 - 4, yShaft);
    set(fHub, cx + b / 2 + len + 4, yHub, cx + b / 2 + 4, yHub);
    fHub.setAttribute('marker-end', 'url(#ah-kt)');
    lShaft.setAttribute('opacity', pulse.toFixed(2));
    lHub.setAttribute('opacity', pulse.toFixed(2));
  });
}

// ------------------------------------------------------------------ 2. Pressure and key length

function pressurePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const p = plot(root, { x: 52, y: 26, w: 310, h: 220, x0: 10, x1: 70, y0: 0, y1: 300 }, {
    xTicks: [10, 30, 50, 70],
    yTicks: [0, 100, 200, 300],
    xName: lt(L('lw, mm', 'lw, mm')),
    yName: lt(L('p, MPa', 'p, MPa')),
    id: 'kp',
  });
  const pts: [number, number][] = [];
  for (let lw = 10; lw <= 70; lw += 1) pts.push([lw, Math.min(300, keyBearingPressure(TORQUE, D, KEY.h, KEY.t1, lw))]);
  p.line(pts, INK, { width: 2.2 });
  p.line([[10, P_ALLOW.steel], [70, P_ALLOW.steel]], GREEN, { width: 1.5, dash: '6 4' });
  p.line([[10, P_ALLOW.castIron], [70, P_ALLOW.castIron]], ACC, { width: 1.5, dash: '6 4' });
  p.text(70, P_ALLOW.steel, lt(L('стоманена главина', 'steel hub')), { color: GREEN, dx: -100, dy: -6, size: 12 });
  p.text(70, P_ALLOW.castIron, lt(L('чугунена главина', 'cast iron hub')), { color: ACC, dx: -100, dy: -6, size: 12 });
  p.dot(LW_STEEL, P_ALLOW.steel, GREEN, 4);
  p.dot(LW_CAST, P_ALLOW.castIron, ACC, 4);
  p.dot(KEY_LW, KEY_PRESSURE, BLUE, 5);
  p.text(KEY_LW, KEY_PRESSURE, `${fmt(KEY_PRESSURE, 0)} MPa`, { color: BLUE, dx: 8, dy: -10, size: 12 });
  const run = p.dot(10, 0, BLUE, 4);
  return animated(root, (t) => {
    const lw = 14 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 54;
    run.setAttribute('cx', p.X(lw).toFixed(1));
    run.setAttribute('cy', p.Y(keyBearingPressure(TORQUE, D, KEY.h, KEY.t1, lw)).toFixed(1));
  });
}

// ------------------------------------------------------------------ 3. Kinds of shaft–hub joints

function kindsPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const cell = (x: number, y: number, title: string, draw: (g: SVGGElement) => void): SVGGElement => {
    const g = svg('g', { transform: `translate(${x} ${y})` }, root);
    svg('rect', { x: -86, y: -62, width: 172, height: 124, rx: 8, fill: 'none', stroke: 'var(--line)', 'stroke-width': 1 }, g);
    draw(g);
    label(g, 0, 54, title, { size: 12, weight: 700, color: INK });
    return g;
  };
  const shaftHub = (g: SVGGElement, notch: (g: SVGGElement) => void): void => {
    svg('circle', { cx: 0, cy: -6, r: 40, fill: HUB, stroke: INK, 'stroke-width': 1.3 }, g);
    svg('circle', { cx: 0, cy: -6, r: 24, fill: SHAFT, stroke: INK, 'stroke-width': 1.3 }, g);
    notch(g);
  };
  const cells = [
    cell(104, 76, lt(L('Призматична шпонка', 'Parallel key')), (g) => shaftHub(g, (q) => svg('rect', { x: -6, y: -36, width: 12, height: 12, fill: '#6d7a88', stroke: INK }, q))),
    cell(296, 76, lt(L('Сегментна шпонка', 'Woodruff key')), (g) =>
      shaftHub(g, (q) => svg('path', { d: 'M-6 -34 L6 -34 L6 -22 A12 12 0 0 1 -6 -22 Z', fill: '#6d7a88', stroke: INK }, q)),
    ),
    cell(104, 214, lt(L('Шлицово съединение', 'Spline')), (g) => {
      svg('circle', { cx: 0, cy: -6, r: 40, fill: HUB, stroke: INK, 'stroke-width': 1.3 }, g);
      let d = '';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const pt = (rr: number, da: number): string => `${(rr * Math.cos(a + da)).toFixed(1)} ${(-6 + rr * Math.sin(a + da)).toFixed(1)}`;
        d += `${i ? 'L' : 'M'}${pt(21, -0.42)}L${pt(28, -0.2)}L${pt(28, 0.2)}L${pt(21, 0.42)}`;
      }
      svg('path', { d: d + 'Z', fill: SHAFT, stroke: INK, 'stroke-width': 1.3 }, g);
    }),
    cell(296, 214, lt(L('Пресова сглобка', 'Press fit')), (g) => {
      svg('circle', { cx: 0, cy: -6, r: 40, fill: HUB, stroke: INK, 'stroke-width': 1.3 }, g);
      svg('circle', { cx: 0, cy: -6, r: 24, fill: SHAFT, stroke: INK, 'stroke-width': 1.3 }, g);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        svg('line', { x1: 27 * Math.cos(a), y1: -6 + 27 * Math.sin(a), x2: 21 * Math.cos(a), y2: -6 + 21 * Math.sin(a), stroke: ACC, 'stroke-width': 2 }, g);
      }
    }),
  ];
  return animated(root, (t) => {
    const on = Math.floor(t / 2) % cells.length;
    cells.forEach((c, i) => c.setAttribute('opacity', i === on ? '1' : '0.45'));
  });
}

// ------------------------------------------------------------------ 4. Key or spline

function splinePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  // The torque each joint can carry on the same length L = 40 mm at the allowed pressure of a steel hub.
  const tKey = (P_ALLOW.steel / keyBearingPressure(1, D, KEY.h, KEY.t1, KEY.L)) | 0;
  const tTwo = (P_ALLOW.steel / keyBearingPressure(1, D, KEY.h, KEY.t1, KEY.L, 2)) | 0;
  const tSpline = (P_ALLOW.steel / splineBearingPressure(1, SPLINE.d, SPLINE.D, KEY.L, SPLINE.z, SPLINE.c)) | 0;
  const rows: [string, number, string][] = [
    [lt(L('1 шпонка 8 × 7', '1 key 8 × 7')), tKey, BLUE],
    [lt(L('2 шпонки на 180°', '2 keys at 180°')), tTwo, GREEN],
    [lt(L('шлицове 6 × 26 × 30', 'spline 6 × 26 × 30')), tSpline, ACC],
  ];
  const max = 400;
  const x0 = 150;
  const w = 210;
  const bars = rows.map(([name, T, color], i) => {
    const y = 60 + i * 66;
    label(root, x0 - 10, y + 20, name, { size: 12, anchor: 'end', color: INK });
    svg('rect', { x: x0, y, width: w, height: 30, fill: 'none', stroke: 'var(--line)' }, root);
    const bar = svg('rect', { x: x0, y, width: 0, height: 30, fill: color, opacity: 0.85 }, root);
    const txt = label(root, x0 + 6, y + 20, '', { size: 12, anchor: 'start', color: '#fff', weight: 700 });
    return { bar, txt, T };
  });
  label(root, 200, 34, lt(L('Момент при p = 100 MPa и L = 40 mm', 'Torque at p = 100 MPa and L = 40 mm')), { size: 13, weight: 700, color: INK });
  label(root, 200, 280, lt(L(`Моделът предава ${fmt(TORQUE, 0)} N·m: шпонката е натоварена до ${fmt(KEY_PRESSURE, 0)} MPa, шлицовете биха били до ${fmt(SPLINE_PRESSURE, 0)} MPa.`, `The model carries ${fmt(TORQUE, 0)} N·m: the key works at ${fmt(KEY_PRESSURE, 0)} MPa, a spline would at ${fmt(SPLINE_PRESSURE, 0)} MPa.`)), { size: 11, color: 'var(--text-dim)' });
  return animated(root, (t) => {
    const f = Math.min(1, (t % 6) / 2);
    for (const b of bars) {
      b.bar.setAttribute('width', ((b.T / max) * w * f).toFixed(1));
      b.txt.textContent = `${fmt(b.T * f, 0)} N·m`;
    }
  });
}

// ------------------------------------------------------------------ Overload and fatigue

const J = analyse(DEFAULT_CONFIG);
const FT = failureTorques(J);
/** The shaft at the model's power (turned surface, Rz 16) and at 22 kW. */
const FAT = shaftFatigue(J, POWER_KW, 16);
const OVER = shaftFatigue(J, 22, 16);
const C45_RE = 430;
const HOURS_22 = OVER.bearing.N / RPM / 60;

const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Каналът в главината се смачква', 'The hub keyway crushes'), at: FT.hub, kind: 'function' },
    { label: L('Шпонката се смачква', 'The key crushes'), at: FT.key, kind: 'function' },
    { label: L('Каналът във вала се смачква', 'The shaft keyway crushes'), at: FT.shaftFlank, kind: 'function' },
    { label: L('Валът се провлачва', 'The shaft yields'), at: FT.shaftYield, kind: 'yield' },
    { label: L('Шпонката се срязва', 'The key shears'), at: FT.keyShear, kind: 'fracture' },
  ],
  nominal: TORQUE,
  max: 1500,
  unit: 'N·m',
  caption: L('фиг. – моментът расте от нула до 1500 N·m и обратно', 'fig. – the torque grows from zero to 1500 N·m and back'),
});

const fatiguePage = wohlerIllustration({
  curves: [
    { label: L('седло на лагера', 'bearing seat'), sigmaD: FAT.bearing.sigmaD, ND: 1e6, k: 5, sigmaMax: C45_RE, color: BLUE },
    { label: L('край на канала', 'keyway end'), sigmaD: FAT.keyway.sigmaD, ND: 1e6, k: 5, sigmaMax: C45_RE, color: '#9a6bd8', dashed: true },
  ],
  spots: [
    { label: L(`седло, ${fmt(POWER_KW, 0)} kW`, `seat, ${fmt(POWER_KW, 0)} kW`), sigmaA: FAT.bearing.sigmaA, color: GREEN, curve: 0 },
    { label: L('седло, 22 kW', 'seat, 22 kW'), sigmaA: OVER.bearing.sigmaA, color: '#d24a3a', curve: 0 },
    { label: L('канал', 'keyway'), sigmaA: FAT.keyway.sigmaA, color: '#9a6bd8', curve: 1 },
  ],
  caption: L('фиг. – двете опасни места на вала по кривата на Wöhler', 'fig. – the two dangerous spots of the shaft on the Wöhler curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'transfer',
    title: L('Как шпонката предава момента', 'How a key passes the torque'),
    sentences: [
      L('Шпонката е **стоманено блокче**, наполовина в канала на вала и наполовина в канала на главината.', 'A key is a **steel block**, half in the shaft’s keyway and half in the hub’s.'),
      L('Валът натиска шпонката с едната ѝ страна, главината – с другата: моментът минава като ==натиск по страните==.', 'The shaft presses one side of the key, the hub the other: the torque passes as ==pressure on the sides==.'),
      L(`Силата е F = 2·T/d: за ${fmt(TORQUE, 0)} N·m на вал ø${D} тя е **${fmt((2 * TORQUE) / D, 2)} kN**.`, `The force is F = 2·T/d: for ${fmt(TORQUE, 0)} N·m on a ø${D} shaft it is **${fmt((2 * TORQUE) / D, 2)} kN**.`),
      L('Отгоре между шпонката и главината има малка хлабина – __призматичната шпонка не клинова__, тя не стяга.', 'On top there is a small gap between the key and the hub – __a parallel key is not a wedge__, it does not clamp.'),
    ],
    annotations: {
      caption: L('фиг. 1 – напречен разрез: вал (сиво), главина (бежово), шпонка', 'fig. 1 – cross-section: shaft (grey), hub (beige), key'),
      formulaNote: L('d в mm, T в N·m → F в kN', 'd in mm, T in N·m → F in kN'),
      sticky: L('Шпонката не държи главината **по оста** – за това има рамо и челна шайба.', 'The key does not hold the hub **along the axis** – the shoulder and the end washer do.'),
    },
    formula: 'F = 2 · T / d',
    illustration: transferPage,
  },
  {
    id: 'pressure',
    title: L('Натиск и дължина на шпонката', 'Pressure and key length'),
    sentences: [
      L('Шпонката се проверява на ==смачкване== – натискът по страната ѝ в главината, където височината е само h − t1.', 'A key is checked for ==bearing pressure== – the pressure on its side in the hub, where the height is only h − t1.'),
      L(`За модела: p = ${fmt(KEY_PRESSURE, 1)} MPa при допустими 100 MPa за стоманена главина.`, `For the model: p = ${fmt(KEY_PRESSURE, 1)} MPa against an allowed 100 MPa for a steel hub.`),
      L(`Чугунената главина издържа около 55 MPa – тогава са нужни ${fmt(LW_CAST, 0)} mm, повече от цялата главина.`, `A cast iron hub takes about 55 MPa – then ${fmt(LW_CAST, 0)} mm are needed, more than the whole hub.`),
      L(`Срязването рядко решава: τ = ${fmt(KEY_SHEAR, 1)} MPa е далеч под границата.`, `Shear rarely decides: τ = ${fmt(KEY_SHEAR, 1)} MPa is far below the limit.`),
    ],
    annotations: {
      caption: L('фиг. 2 – натиск спрямо работната дължина на шпонката', 'fig. 2 – pressure against the working length of the key'),
      formulaNote: L('форма A: lw = L − b; форма B: lw = L', 'form A: lw = L − b; form B: lw = L'),
      warning: L('Шпонка по-дълга от **1,5·d** не помага – моментът минава главно по първата ѝ част.', 'A key longer than **1.5·d** does not help – the torque passes mostly through its first part.'),
    },
    formula: 'p = 2·T / (d · (h − t<sub>1</sub>) · l<sub>w</sub>) ≤ p<sub>adm</sub>',
    illustration: pressurePage,
  },
  {
    id: 'kinds',
    title: L('Видове съединения вал – главина', 'Kinds of shaft–hub joints'),
    sentences: [
      L('**Призматична шпонка** – най-честата; лесно се сглобява и разглобява.', '**Parallel key** – the most common; easy to put together and take apart.'),
      L('**Сегментна шпонка** – за малки моменти и конусни краища на валове; дълбокият канал отслабва вала.', '**Woodruff key** – for small torques and tapered shaft ends; its deep slot weakens the shaft.'),
      L('**Шлицове** – много „шпонки“ от едно цяло с вала; ==главината може да се плъзга== по тях (скоростни кутии).', '**Spline** – many “keys” made in one piece with the shaft; ==the hub can slide== along them (gearboxes).'),
      L('**Пресова сглобка** – без канал, моментът минава с триене; най-здрава, но трудна за разглобяване.', '**Press fit** – no slot, the torque passes by friction; the strongest, but hard to take apart.'),
    ],
    annotations: {
      caption: L('фиг. 3 – четири начина да се свърже главина с вал', 'fig. 3 – four ways to join a hub to a shaft'),
      sticky: L('Канал = **концентратор на напрежения**: валът се чупи от умора в края му.', 'A keyway is a **stress raiser**: a shaft breaks in fatigue at its end.'),
    },
    formula: 'T = F · d / 2',
    illustration: kindsPage,
  },
  {
    id: 'spline',
    title: L('Шпонка или шлицове', 'Key or spline'),
    sentences: [
      L('При шлицовете товарът се дели на ==много зъби==, а средният им диаметър е близо до външния.', 'In a spline the load is shared by ==many teeth==, and their mean diameter is close to the outside.'),
      L('Не всички зъби носят еднакво: смята се, че работят **75 %** от тях.', 'Not every tooth bears equally: about **75 %** of them are counted as working.'),
      L('Две шпонки на 180° носят само **1,5 пъти** повече от една – никога не лягат еднакво.', 'Two keys at 180° carry only **1.5 times** more than one – they never bear equally.'),
      L('Шлицовете центрират главината по-точно и не отслабват вала с един дълбок канал.', 'A spline centres the hub more precisely and does not weaken the shaft with one deep slot.'),
    ],
    annotations: {
      caption: L('фиг. 4 – момент, който всяко съединение предава на една и съща дължина', 'fig. 4 – the torque each joint carries on the same length'),
      formulaNote: L('dm = (D + d)/2, h′ = (D − d)/2 − 2·c', 'dm = (D + d)/2, h′ = (D − d)/2 − 2·c'),
    },
    formula: 'p = 2·T / (d<sub>m</sub> · h′ · L · z · 0,75)',
    illustration: splinePage,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Моментът расте, докато нещо поддаде. Първа ==се смачква стената на канала в главината== – при ${fmt(FT.hub, 0)} N·m, ${fmt(FT.hub / TORQUE, 1)} пъти над номиналния.`, `The torque grows until something gives way. First ==the wall of the hub keyway crushes== – at ${fmt(FT.hub, 0)} N·m, ${fmt(FT.hub / TORQUE, 1)} times the nominal one.`),
      L(`Следват шпонката (${fmt(FT.key, 0)} N·m) и каналът във вала (${fmt(FT.shaftFlank, 0)} N·m); валът се провлачва при ${fmt(FT.shaftYield, 0)} N·m.`, `Then the key (${fmt(FT.key, 0)} N·m) and the shaft keyway (${fmt(FT.shaftFlank, 0)} N·m); the shaft yields at ${fmt(FT.shaftYield, 0)} N·m.`),
      L(`Шпонката се срязва чак при ${fmt(FT.keyShear, 0)} N·m – затова тя се проверява на **смачкване**, не на срязване.`, `The key shears only at ${fmt(FT.keyShear, 0)} N·m – that is why it is checked for **crushing**, not for shear.`),
      L('Смачканият канал разхлабва главината и тя започва да __чука__ при всяко потегляне.', 'A crushed keyway loosens the hub, and it starts to __knock__ at every start.'),
    ],
    annotations: {
      caption: L('фиг. – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('k = h − t₁ – колко стърчи шпонката в главината', 'k = h − t₁ – how far the key stands into the hub'),
      sticky: L('Инструментът **Претоварване** в Модел оцветява частите в 3D.', 'The **Overload** tool in Model colours the parts in 3D.'),
    },
    formula: 'T = p · k · l · d / 2',
    illustration: overloadPage,
  },
  {
    id: 'fatigue',
    title: L('Умората на вала', 'Fatigue of the shaft'),
    sentences: [
      L(`Ремъците дърпат шайбата с Fr = ${fmt(FAT.Fr / 1000, 1)} kN, а валът се върти през огъването: ==въртящо се огъване==, един цикъл на оборот.`, `The belts pull the pulley with Fr = ${fmt(FAT.Fr / 1000, 1)} kN, and the shaft turns through the bending: ==rotating bending==, one cycle a turn.`),
      L(`Моментът расте към лагера: в седлото σa = ${fmt(FAT.bearing.sigmaA, 0)} MPa, а в края на канала – само ${fmt(FAT.keyway.sigmaA, 0)} MPa.`, `The moment grows towards the bearing: at the seat σa = ${fmt(FAT.bearing.sigmaA, 0)} MPa, at the keyway end only ${fmt(FAT.keyway.sigmaA, 0)} MPa.`),
      L(`Пресованият пръстен на лагера е концентратор (βk ≈ ${fmt(BETA.pressFit, 1)}): σD = ${fmt(FAT.bearing.sigmaD, 0)} MPa и S = ${fmt(FAT.bearing.S, 2)} – **под** нужните 1,5.`, `The pressed-on bearing ring is a stress raiser (βk ≈ ${fmt(BETA.pressFit, 1)}): σD = ${fmt(FAT.bearing.sigmaD, 0)} MPa and S = ${fmt(FAT.bearing.S, 2)} – **below** the required 1.5.`),
      L(`При 22 kW σa надхвърля σD: валът се чупи след ${lt(cyclesText(OVER.bearing.N))} оборота – __под ${fmt(Math.ceil(HOURS_22), 0)} часа__ работа.`, `At 22 kW σa exceeds σD: the shaft breaks after ${lt(cyclesText(OVER.bearing.N))} turns – __under ${fmt(Math.ceil(HOURS_22), 0)} hours__ of running.`),
    ],
    annotations: {
      caption: L('фиг. – наклонената част: всеки цикъл над σD изяжда част от живота', 'fig. – the sloped part: every cycle above σD uses up part of the life'),
      formulaNote: L('ND = 10⁶, k = 5 за детайл с концентратор', 'ND = 10⁶, k = 5 for a notched part'),
      warning: L('Опасното място е там, където **моментът** е голям, не непременно там, където е каналът.', 'The dangerous spot is where the **moment** is large, not necessarily where the keyway is.'),
    },
    formula: 'N = N<sub>D</sub> · (σ<sub>D</sub> / σ<sub>a</sub>)<sup>k</sup>',
    illustration: fatiguePage,
  },
];
