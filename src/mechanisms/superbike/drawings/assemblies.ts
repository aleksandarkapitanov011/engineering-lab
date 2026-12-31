/**
 * Assembly drawings of the superbike's mechanisms, sheets 3–6: the V4 engine, the gearbox with the clutch, the
 * rear suspension with the chain drive, and the front end. Each is drawn as a pen drawing of the 3D model (the
 * cases and covers see-through, so what turns inside shows), with the parts numbered, a parts list, the main
 * dimensions and the technical requirements.
 */
import { line } from '../../../ui/svgdraw';
import { CLUTCH_PACK, GEARS, IDLER, MAIN, Z_IDLER } from '../gearbox';
import { STARTER } from '../electrics';
import { BORE_R, CRANK_R, ROD } from '../engine';
import { CLUTCH, CLUTCH_F } from '../physics';
import { CRANK, CS, FORK_OFFSET, FW, F_ROLL, PRIMARY, RAKE_DEG, RW, TRAIL, Z_F, Z_R } from '../params';
import { PIVOT } from '../swingarm';
import { sprocketDims } from '../sprocketData';
import { LINKS } from '../chain';
import { assemblySheet, type AsmView } from './assembly';
import { L, N, angleDim, hd, nb, onView, vd } from './kit';

const deg = Math.PI / 180;
/** Centre lines through a point of a view (a cross), `r` mm each way on the sheet. */
const cross = (p: [number, number], r = 6): string => line(p[0] - r, p[1], p[0] + r, p[1], 'center') + line(p[0], p[1] - r, p[0], p[1] + r, 'center');

// ------------------------------------------------------------------------------------------------ engine

const ENGINE_GHOST = { ghost: ['engine', 'cylinders'] };
const ENGINE_PARTS = ['engine', 'crankshaft', 'pistons', 'cylinders', 'valvetrain', 'idler', 'generator', 'starter'];
const engineViews: AsmView[] = [
  { x: 46, y: 28, k: 0.2, spec: { ink: ENGINE_GHOST, parts: ENGINE_PARTS, dir: 'right', centre: [835, 440, 0], w: 620, h: 720 }, label: L('Изглед отдясно (картерът прозрачен)', 'Right view (crankcase see-through)'), key: 'v-eng' },
  { x: 196, y: 28, k: 0.2, spec: { ink: ENGINE_GHOST, parts: ENGINE_PARTS, dir: 'front', centre: [835, 440, 0], w: 320, h: 720 }, label: L('А', 'A'), key: 'v-engA' },
];

export const engineSheet = assemblySheet({
  id: 'engine',
  title: L('Двигател V4', 'V4 engine'),
  name: L('Двигател V4 – сглобка', 'V4 engine – assembly'),
  material: L('Двигател с колянов механизъм и газоразпределение', 'Engine with crank train and valve train'),
  number: 'EL-SB-002',
  sheet: 3,
  scale: '1:5',
  views: engineViews,
  items: [
    { part: 'engine', at: [690, 330, 0] },
    { part: 'crankshaft', at: [CRANK.x, CRANK.y - 30, 0] },
    { part: 'pistons', qty: 4, at: [900, 540, 0] },
    { part: 'cylinders', at: [960, 600, 0] },
    { part: 'valvetrain', at: [660, 640, 0] },
    { part: 'idler', at: [IDLER.x, IDLER.y, 0] },
    { part: 'generator', at: [CRANK.x + 54, CRANK.y - 14, -100] },
    { part: 'starter', at: [STARTER.x, STARTER.y, 0] },
  ],
  extra: (v) => {
    const [main, front] = v;
    let s = cross(onView(main, [CRANK.x, CRANK.y, 0]), 8);
    // Cylinder axes of both banks and the 90° between them.
    const c = onView(main, [CRANK.x, CRANK.y, 0]);
    for (const a of [42, 132]) {
      const e = onView(main, [CRANK.x + 300 * Math.cos(a * deg), CRANK.y + 300 * Math.sin(a * deg), 0]);
      s += line(c[0], c[1], e[0], e[1], 'center');
    }
    s += `<g data-note="vee">${angleDim(c[0], c[1], 40, -132, -42, '90°')}</g>`;
    // Stroke and bore along the front bank.
    const [fx0, fy0] = onView(front, [0, 330, -110]);
    const [fx1] = onView(front, [0, 330, 110]);
    s += hd(fx0, fy0, fx1, fy0, front.y + front.spec.h * front.k + 6, '220', { note: 'width', size: 2.8 });
    const [, y0] = onView(main, [0, 105, 0]);
    const [, y1] = onView(main, [0, 771, 0]);
    const [x1] = onView(main, [1115, 0, 0]);
    s += vd(x1, y0, x1, y1, main.x + main.spec.w * main.k + 16, '666', { note: 'height', size: 2.8 });
    return s;
  },
  req: [
    { t: L(`Ход 2r = ${nb(2 * CRANK_R, 1)} mm, диаметър на цилиндъра ${2 * BORE_R} mm, мотовилка ${ROD} mm.`, `Stroke 2r = ${nb(2 * CRANK_R, 1)} mm, bore ${2 * BORE_R} mm, con rod ${ROD} mm.`), key: 'stroke' },
    { t: L('Двата реда цилиндри са под 90°; целият V е завъртян назад с 42°.', 'The two banks are 90° apart; the whole V is turned back by 42°.'), key: 'vee' },
    { t: L('Шийките на коляновия вал са на 70°: запалване на 0°, 90°, 290° и 380°.', 'The crank pins are 70° apart: firing at 0°, 90°, 290° and 380°.') },
    { t: L('Луфт бутало–цилиндър 0,04…0,06 mm; хлабина на клапаните (студен) – по ръководството.', 'Piston-to-bore clearance 0.04…0.06 mm; valve clearance (cold) to the manual.') },
    { t: L('Болтовете на мотовилките – с нови болтове, затягане по ъгъл.', 'Con rod bolts: new bolts, tightened by angle.') },
  ],
  reqX: 262,
  reqY: 34,
  reqW: 140,
  listX: 240,
  listWidths: [10, 66, 10, 84],
  notes: {
    'v-eng': N(L('Изглед отдясно', 'Right view'), L('Картерът и цилиндрите са начертани прозрачни: вътре се виждат коляновият вал, буталата с мотовилките, газоразпределението и междинното колело.', 'The crankcase and the cylinders are drawn see-through: inside are the crankshaft, the pistons with their rods, the valve train and the idler gear.')),
    'v-engA': N(L('Изглед А – отпред', 'View A – from the front'), L('Отпред се вижда колко тесен е V4: двата цилиндъра на всеки ред са един до друг на обща шийка.', 'From the front: how narrow the V4 is – the two cylinders of a bank sit side by side on one crank pin.')),
    vee: N(L('Ъгъл на V-то', 'Vee angle'), L('90° между редовете: първичните сили на инерция на буталата се уравновесяват и двигателят работи гладко без балансиращ вал.', '90° between the banks: the primary inertia forces of the pistons balance out and the engine runs smoothly without a balance shaft.')),
    stroke: N(L('Ход и диаметър', 'Stroke and bore'), L(`Ход ${nb(2 * CRANK_R, 1)} mm при диаметър ${2 * BORE_R} mm – „къс ход“: буталата се движат по-бавно и двигателят върти до високи обороти.`, `Stroke ${nb(2 * CRANK_R, 1)} mm against a bore of ${2 * BORE_R} mm – "short stroke": the pistons move slower and the engine revs high.`)),
    width: N(L('Ширина', 'Width'), L('Ширината на цилиндрите – двигателят е тесен, за да може моторът да се накланя.', 'The width over the cylinders – the engine is narrow so the bike can lean.')),
    height: N(L('Височина', 'Height'), L('От долу на картера до горе на главите, по модела.', 'From the bottom of the crankcase to the top of the heads, from the model.')),
  },
});

// ----------------------------------------------------------------------------------- gearbox and clutch

const GB_PARTS = ['engine', 'crankshaft', 'idler', 'clutch', 'mainshaft', 'countershaft', 'shifter', 'sprocketF'];
const GB_INK = { ghost: ['engine'] };
const gbViews: AsmView[] = [
  { x: 34, y: 28, k: 0.5, spec: { ink: GB_INK, parts: GB_PARTS, dir: 'right', centre: [752, 405, 0], w: 330, h: 250 }, label: L('Изглед отдясно (капакът прозрачен)', 'Right view (cover see-through)'), key: 'v-gb' },
  { x: 218, y: 28, k: 0.5, spec: { ink: GB_INK, parts: GB_PARTS, hide: ['engine'], dir: 'top', centre: [740, 0, -10], w: 340, h: 300 }, label: L('Изглед отгоре', 'Top view'), key: 'v-gbT' },
];

export const gearboxSheet = assemblySheet({
  id: 'gearbox',
  title: L('Кутия и съединител', 'Gearbox and clutch'),
  name: L('Кутия и съединител – сглобка', 'Gearbox and clutch – assembly'),
  material: L('Първична предавка, съединител, 6-степенна кутия', 'Primary drive, clutch, 6-speed gearbox'),
  number: 'EL-SB-003',
  sheet: 4,
  scale: '1:2',
  views: gbViews,
  items: [
    { part: 'crankshaft', name: L('Колянов вал (зъбно колело)', 'Crankshaft (gear)'), at: [CRANK.x + 20, CRANK.y + 20, 0] },
    { part: 'idler', at: [IDLER.x, IDLER.y - 20, 0] },
    { part: 'clutch', at: [MAIN.x - 30, MAIN.y + 20, 0] },
    { key: 'plates', name: L('Фрикционни дискове', 'Friction plates'), qty: CLUTCH_PACK.friction, material: L('Стомана с фрикционна облицовка', 'Steel, friction lining'), view: 1, at: [MAIN.x + 30, 0, (CLUTCH_PACK.back + CLUTCH_PACK.front) / 2] },
    { part: 'mainshaft', view: 1, at: [MAIN.x, 0, 0] },
    { part: 'countershaft', view: 1, at: [CS.x, 0, -30] },
    { part: 'shifter', at: [680, 300, 0] },
    { part: 'sprocketF', view: 1, at: [CS.x, 0, -140] },
  ],
  extra: (v) => {
    const [main, top] = v;
    let s = '';
    for (const p of [CRANK, IDLER, MAIN, CS]) s += cross(onView(main, [p.x, p.y, 0]), 9);
    const a = onView(main, [MAIN.x, MAIN.y, 0]);
    const b = onView(main, [CS.x, CS.y, 0]);
    s += `<g data-note="shafts">${line(a[0], a[1], b[0], b[1], 'thin')}</g>`;
    s += `<g data-note="shafts"><text class="dim" x="${(a[0] + b[0]) / 2 - 3}" y="${(a[1] + b[1]) / 2 - 2}" font-size="3.2" text-anchor="end">a = 44</text></g>`;
    for (const p of [MAIN, CS]) {
      const [x] = onView(top, [p.x, 0, 0]);
      s += line(x, top.y + 4, x, top.y + top.spec.h * top.k - 4, 'center');
    }
    return s;
  },
  req: [
    { t: L(`Първична предавка ${PRIMARY.z2}/${PRIMARY.z1} през междинно колело z = ${Z_IDLER}: то само обръща посоката.`, `Primary drive ${PRIMARY.z2}/${PRIMARY.z1} through an idler z = ${Z_IDLER}: it only reverses the direction.`) },
    { t: L(`Съединител: ${CLUTCH_PACK.friction} фрикционни и ${CLUTCH_PACK.friction - 1} стоманени диска в масло, μ = ${nb(CLUTCH.mu, 2)}, сила на пружините ≈ ${Math.round(CLUTCH_F / 10) * 10} N.`, `Clutch: ${CLUTCH_PACK.friction} friction and ${CLUTCH_PACK.friction - 1} steel plates in oil, μ = ${CLUTCH.mu}, spring force ≈ ${Math.round(CLUTCH_F / 10) * 10} N.`), key: 'plates' },
    { t: L(`Кутия с ${GEARS.length} предавки в постоянно зацепване; превключване с челни зъбци (кулачета).`, `${GEARS.length}-speed gearbox, gears in constant mesh; shifting by dogs.`) },
    { t: L('Аксиален луфт на валовете 0,1…0,3 mm, след монтажа валовете се въртят ръчно без заклинване.', 'Shaft end float 0.1…0.3 mm; after assembly the shafts turn by hand without binding.') },
  ],
  reqX: 34,
  reqY: 168,
  reqW: 180,
  listX: 240,
  listWidths: [10, 70, 10, 80],
  notes: {
    'v-gb': N(L('Изглед отдясно', 'Right view'), L('Капакът на съединителя е прозрачен: първичната предавка от коляновия вал през междинното колело до коша на съединителя, отзад – двата вала на кутията.', 'The clutch cover is see-through: the primary drive from the crankshaft through the idler to the clutch basket, behind it the two shafts of the gearbox.')),
    'v-gbT': N(L('Изглед отгоре', 'Top view'), L('Отгоре: валовете на кутията с шестте двойки зъбни колела в ред, съединителят вдясно, предното зъбно колело на веригата вляво.', 'From above: the gearbox shafts with the six gear pairs in a row, the clutch on the right, the front sprocket on the left.')),
    plates: N(L('Пакет дискове', 'Plate pack'), L(`Фрикционните дискове (с облицовка) са зацепени с коша, стоманените – с главината. Пружините ги притискат; лостът ги разделя. Средният радиус е ${nb(((CLUTCH_PACK.rIn + CLUTCH_PACK.rOut) / 2), 1)} mm.`, `The friction plates (lined) are keyed to the basket, the steel plates to the hub. The springs clamp them; the lever parts them. The mean radius is ${nb(((CLUTCH_PACK.rIn + CLUTCH_PACK.rOut) / 2), 1)} mm.`)),
    shafts: N(L('Междуосие на кутията', 'Gearbox centre distance'), L('44 mm между първичния и вторичния вал: всички шест двойки колела имат еднакво междуосие.', '44 mm between the input and the output shaft: all six gear pairs share this centre distance.')),
  },
});

// -------------------------------------------------------------------------- rear suspension and chain

const REAR_PARTS = ['swingarm', 'shock', 'wheelR', 'brakeR', 'sprocketR', 'chain', 'sprocketF', 'chainGuard', 'chainFin', 'sprocketCover'];
const REAR_INK = { ghost: ['chainGuard', 'chainFin', 'sprocketCover'] };
const rearViews: AsmView[] = [
  { x: 40, y: 30, k: 0.2, spec: { ink: REAR_INK, parts: REAR_PARTS, dir: 'left', centre: [190, 335, 0], w: 1040, h: 700 }, label: L('Изглед отляво (страната на веригата)', 'Left view (chain side)'), key: 'v-rear' },
  { x: 300, y: 30, k: 0.2, spec: { ink: REAR_INK, parts: REAR_PARTS, dir: 'rear', centre: [0, 335, -10], w: 420, h: 700 }, label: L('А – отзад', 'A – from the rear'), key: 'v-rearT' },
];

export const rearSheet = assemblySheet({
  id: 'rear',
  title: L('Задно окачване и верига', 'Rear suspension and chain'),
  name: L('Задно окачване и верига', 'Rear suspension and chain'),
  material: L('Махало, амортисьор, задно колело, верижна предавка', 'Swingarm, shock, rear wheel, chain drive'),
  number: 'EL-SB-004',
  sheet: 5,
  scale: '1:5',
  views: rearViews,
  items: [
    { part: 'swingarm', at: [330, 420, 0] },
    { part: 'shock', at: [540, 560, 0], side: 1 },
    { part: 'wheelR', at: [-250, 200, 0] },
    { part: 'brakeR', view: 1, at: [0, 330, 130], side: 1 },
    { part: 'sprocketR', at: [-60, 440, 0] },
    { part: 'chain', qty: 1, material: L(`Верига 520, ${LINKS} звена`, `Chain 520, ${LINKS} links`), at: [300, 470, 0] },
    { part: 'sprocketF', at: [CS.x, CS.y + 40, 0], side: 1 },
    { part: 'chainGuard', at: [100, 470, 0] },
  ],
  extra: (v) => {
    const [main] = v;
    let s = '';
    for (const p of [RW, PIVOT, CS]) s += cross(onView(main, [p.x, p.y, 0]), 8);
    const a = onView(main, [RW.x, RW.y, 0]);
    const b = onView(main, [PIVOT.x, PIVOT.y, 0]);
    s += hd(a[0], a[1], b[0], b[1], main.y + main.spec.h * main.k + 7, `${Math.round(PIVOT.x - RW.x)}`, { note: 'arm', size: 2.8 });
    s += vd(b[0], b[1], a[0], a[1], b[0] + 8, `${Math.round(PIVOT.y - RW.y)}`, { note: 'arm', size: 2.8 });
    return s;
  },
  req: [
    { t: L(`Верига 520 (p = 15,875 mm), зъбни колела z = ${Z_F} и z = ${Z_R}; провисване на долния клон 25…35 mm.`, `Chain 520 (p = 15.875 mm), sprockets z = ${Z_F} and z = ${Z_R}; slack of the lower run 25…35 mm.`) },
    { t: L(`Делителни диаметри: ${nb(sprocketDims(Z_F).d, 1)} и ${nb(sprocketDims(Z_R).d, 1)} mm; двете колела в една равнина ±0,5 mm.`, `Pitch diameters: ${nb(sprocketDims(Z_F).d, 1)} and ${nb(sprocketDims(Z_R).d, 1)} mm; both sprockets in one plane ±0.5 mm.`) },
    { t: L('Оста на махалото – смазана, затягане с динамометричен ключ.', 'Swingarm spindle greased, tightened with a torque wrench.') },
    { t: L('Ход на колелото 130 mm; амортисьорът – през лост (прогресивна характеристика).', 'Wheel travel 130 mm; the shock works through a linkage (rising rate).') },
  ],
  reqX: 34,
  reqY: 196,
  reqW: 196,
  listX: 240,
  listWidths: [10, 66, 10, 84],
  notes: {
    'v-rear': N(L('Изглед отляво', 'Left view'), L('Откъм веригата. Капаците на веригата са прозрачни: вижда се как веригата обхваща двете зъбни колела, а махалото носи задното колело около оста си.', 'From the chain side. The chain covers are see-through: the chain wraps both sprockets, and the swingarm carries the rear wheel about its spindle.')),
    'v-rearT': N(L('Изглед А – отзад', 'View A – from the rear'), L('Отзад: двете рамена на махалото около широката гума, веригата от едната страна, спирачният диск от другата.', 'From the rear: the two arms of the swingarm round the wide tyre, the chain on one side, the brake disc on the other.')),
    arm: N(L('Махало', 'Swingarm'), L('Разстоянието от оста на махалото до задната ос. Дългото махало прави мотора стабилен и намалява ефекта на веригата при ускорение.', 'From the swingarm spindle to the rear axle. A long swingarm makes the bike steady and reduces the chain’s effect under acceleration.')),
  },
});

// ------------------------------------------------------------------------------------------- front end

const FRONT_PARTS = ['fork', 'wheelF', 'brakeF', 'bars', 'fender'];
const FRONT_INK = { ghost: ['fender'] };
const frontViews: AsmView[] = [
  { x: 40, y: 26, k: 0.2, spec: { ink: FRONT_INK, parts: FRONT_PARTS, dir: 'right', centre: [1395, 500, 0], w: 700, h: 1040 }, label: L('Изглед отдясно', 'Right view'), key: 'v-front' },
  { x: 214, y: 26, k: 0.1, spec: { ink: FRONT_INK, parts: FRONT_PARTS, dir: 'front', centre: [0, 500, 0], w: 760, h: 1040 }, label: L('А (1:10)', 'A (1:10)'), key: 'v-frontA' },
];

export const frontSheet = assemblySheet({
  id: 'front',
  title: L('Предница', 'Front end'),
  name: L('Предница – сглобка', 'Front end – assembly'),
  material: L('Вилка, предно колело, спирачки, кормило', 'Fork, front wheel, brakes, bars'),
  number: 'EL-SB-005',
  sheet: 6,
  scale: '1:5',
  views: frontViews,
  items: [
    { part: 'fork', at: [1300, 700, 0], side: 1 },
    { part: 'wheelF', at: [1600, 120, 0], side: 1 },
    { part: 'brakeF', qty: 2, at: [1360, 420, 0], side: -1 },
    { part: 'bars', at: [1200, 900, 0], side: -1 },
    { part: 'fender', at: [1500, 560, 0], side: 1 },
  ],
  extra: (v) => {
    const [main] = v;
    let s = cross(onView(main, [FW.x, FW.y, 0]), 9);
    // Steering axis, the vertical, rake, offset and trail.
    const gy = FW.y - F_ROLL;
    const g = [FW.x + TRAIL, gy] as const;
    const up = 900;
    const p0 = onView(main, [g[0], g[1], 0]);
    const p1 = onView(main, [g[0] - Math.sin(RAKE_DEG * deg) * up, g[1] + Math.cos(RAKE_DEG * deg) * up, 0]);
    s += line(p0[0], p0[1], p1[0], p1[1], 'center') + line(p1[0], p1[1], p1[0], p1[1] - 14, 'thin');
    s += `<g data-note="rake">${angleDim(p1[0], p1[1], 12, -90 - RAKE_DEG, -90, `ε ${nb(RAKE_DEG, 1)}°`)}</g>`;
    const [gx0, gyy] = onView(main, [FW.x - 360, gy, 0]);
    const [gx1] = onView(main, [FW.x + 360, gy, 0]);
    s += line(gx0, gyy, gx1, gyy, 'thin');
    const c = onView(main, [FW.x, gy, 0]);
    s += hd(c[0], c[1], p0[0], p0[1], gyy + 7, `t = ${Math.round(TRAIL)}`, { note: 'trail', size: 2.8, outside: true });
    return s;
  },
  req: [
    { t: L(`Ъгъл на вилката ε = ${nb(RAKE_DEG, 1)}°, отместване e = ${FORK_OFFSET} mm, следа t = ${Math.round(TRAIL)} mm.`, `Rake ε = ${nb(RAKE_DEG, 1)}°, offset e = ${FORK_OFFSET} mm, trail t = ${Math.round(TRAIL)} mm.`), key: 'rake' },
    { t: L('Обърната вилка ø43 mm, ход 120 mm; двата крака с еднакво предварително натягане.', 'Upside-down fork ø43 mm, travel 120 mm; both legs with the same preload.') },
    { t: L(`Гума 120/70 ZR17, външен диаметър ${Math.round(2 * F_ROLL)} mm; два диска ø330 mm с радиални апарати.`, `Tyre 120/70 ZR17, outside diameter ${Math.round(2 * F_ROLL)} mm; two ø330 mm discs with radial calipers.`) },
    { t: L('Лагерите на кормилната колона – без луфт и без заклинване.', 'Steering head bearings: no play and no binding.') },
  ],
  reqX: 300,
  reqY: 34,
  reqW: 106,
  listX: 240,
  listWidths: [10, 66, 10, 84],
  notes: {
    'v-front': N(L('Изглед отдясно', 'Right view'), L('Вилката, колелото, спирачките и кормилото, с оста на кормилото, ъгъла на вилката и следата.', 'The fork, wheel, brakes and bars, with the steering axis, the rake and the trail.')),
    'v-frontA': N(L('Изглед А – отпред', 'View A – from the front'), L('В мащаб 1:10: двата крака на вилката, двата диска и ширината на кормилото.', 'At 1:10: the two fork legs, the two discs and the width of the bars.')),
    rake: N(L('Ъгъл на вилката ε', 'Rake ε'), L('Наклонът на оста на кормилото от вертикалата. Заедно с отместването определя следата.', 'The tilt of the steering axis from the vertical. Together with the offset it sets the trail.')),
    trail: N(L('Следа t', 'Trail t'), L(`Оста на кормилото среща пътя ${Math.round(TRAIL)} mm пред допира на гумата: колелото само се изправя.`, `The steering axis meets the road ${Math.round(TRAIL)} mm ahead of the tyre contact: the wheel straightens itself.`)),
  },
});
