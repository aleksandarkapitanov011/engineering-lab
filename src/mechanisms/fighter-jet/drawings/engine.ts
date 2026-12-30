/**
 * Sheet 3: the right engine cut open along its axis at 1:20, the core larger at 1:10, the view from the front, and under the
 * section the temperature and the pressure of the gas at the same places. The cut is the 3D model's own; the curves come
 * from the gas cycle (cycle.ts).
 */
import * as THREE from 'three';
import { line, note } from '../../../ui/svgdraw';
import { L, N, T, angleDim, hd, nb, onView, vd } from '../../superbike/drawings/kit';
import { DESIGN, DRY, REHEAT, type StationId } from '../cycle';
import { FRONT, PIVOT, TILT, engineFrame, fanTip } from '../engine';
import type { V3 } from '../engineShapes';
import { ENGINE_Z } from '../params';
import { BLUE, RED, assembly, chartAxes, curve, onAxis, type Axis, type View } from './sheet';

const frame = engineFrame('R');
/** A point of the right engine in the jet's frame: along the axis, up and to the left. */
export const inEngine = (z: number, up = 0, left = 0): V3 => new THREE.Vector3(left, up, z).applyMatrix4(frame).toArray();
/** The plane that holds the engine's axis and stands upright; the far half is drawn. */
export const CUT = (() => {
  const n = new THREE.Vector3().setFromMatrixColumn(frame, 0);
  const round = (v: number): number => Math.round(v * 1e5) / 1e5;
  return { keep: [round(n.x), round(n.y), round(n.z)] as V3, at: Math.round(n.dot(new THREE.Vector3(...inEngine(0))) * 10) / 10 };
})();
/** The rear edge of the nozzle, standing wide open. */
const X_END = -1922;
const CASING = 402;

const CORE = ['compressorR', 'compressorCaseR', 'combustorR', 'turbineCaseR', 'highTurbineR', 'lowTurbineR', 'lowBearingsR', 'highBearingsR', 'exhaustR', 'bypassR'];
const WHOLE = [...CORE, 'fanR', 'fanCaseR', 'frameR', 'afterburnerR', 'nozzleR', 'gearboxR', 'towerR', 'driveR', 'generatorGearR', 'pumpGearR'];

const views: View[] = [
  { x: 30, y: 38, k: 0.05, spec: { ink: {}, parts: WHOLE, cut: CUT, dir: 'right', centre: [240, 1640, ENGINE_Z], w: 4500, h: 1240 }, label: L('А–А', 'A–A'), key: 'v-section' },
  { x: 30, y: 180, k: 0.1, spec: { ink: {}, parts: CORE, cut: CUT, dir: 'right', centre: [900, 1548, ENGINE_Z], w: 1420, h: 880 }, label: L('Б (1:10)', 'B (1:10)'), key: 'v-core' },
  { x: 184, y: 184, k: 0.05, spec: { ink: {}, parts: [...WHOLE, 'mountsR'], dir: 'front', centre: [900, 1640, 830], w: 1300, h: 1300 }, label: L('Отпред', 'From the front'), key: 'v-front' },
];

/** Where along the axis the cycle's stations lie. */
const STATIONS: [StationId, number][] = [['2', 2650], ['13', 2140], ['3', 1432], ['4', 1129], ['45', 1010], ['5', 886], ['6', 700], ['7', 95]];
const X_AXIS: Axis = { at: [30, 255], of: [views[0].spec.centre[0] - 2250, views[0].spec.centre[0] + 2250], ticks: [] };
const TEMP: Axis = { at: [160, 126], of: [0, 2000], ticks: [0, 500, 1000, 1500, 2000] };
const PRESS: Axis = { at: [160, 126], of: [0, 2.5], ticks: [0, 1, 2] };

function chart(): string {
  const at = (z: number): number => onAxis(X_AXIS, inEngine(z)[0]);
  const x: Axis = { at: [at(-60), at(2820)], of: [0, 1], ticks: [] };
  const list = STATIONS.map(([id, z]) => ({ id, x: at(z), t: DRY.st[id].t - 273.15, p: DRY.st[id].p / 1e6 }));
  const reheat = REHEAT.st['7'];
  let s = '';
  for (const [i, { id, x: xs }] of list.entries()) s += line(xs, TEMP.at[0], xs, TEMP.at[1], 'thin').replace('<line', '<line style="opacity:0.35"') + T(xs, TEMP.at[0] + 5.6 + (i === 4 ? 4.4 : 0), L(id, id), { size: 2.4 });
  s += chartAxes(x, TEMP, [L('', ''), L('t, °C', 't, °C')]) + chartAxes(x, PRESS, [L('', ''), L('p, MPa', 'p, MPa')], true);
  s += curve(list.map((q) => [q.x, onAxis(PRESS, q.p)]), BLUE, '', 0.7) + curve(list.map((q) => [q.x, onAxis(TEMP, q.t)]), RED, '', 0.7);
  s += curve([[list[6].x, onAxis(TEMP, list[6].t)], [list[7].x, onAxis(TEMP, reheat.t - 273.15)]], RED, '2.4 1.4', 0.6);
  s += T(at(560), onAxis(TEMP, 1600), L('с форсаж', 'reheat'), { size: 2.4 });
  s += curve([[x.at[0] + 8, 122.6], [x.at[0] + 15, 122.6]], RED, '', 0.7) + curve([[x.at[1] - 19, 122.6], [x.at[1] - 12, 122.6]], BLUE, '', 0.7);
  return note('chart', s, { x: at(-60), y: TEMP.at[1], w: at(2820) - at(-60), h: 34 });
}

const celsius = (t: number): string => nb(Math.round((t - 273.15) / 10) * 10, 0);
export const engine = assembly({
  id: 'engine',
  title: L('Разрез на двигателя', 'Engine section'),
  name: L('Двигател – надлъжен разрез', 'Engine – longitudinal section'),
  material: L('Двуроторен двигател с форсаж', 'Two-spool engine with afterburner'),
  number: 'EL-FJ-002',
  sheet: 3,
  scale: '1:20',
  views,
  items: [
    { part: 'fanR', at: inEngine(2440, -280), to: [238, 114] },
    { part: 'fanCaseR', at: inEngine(2600, 366), to: [246, 32] },
    { part: 'frameR', at: inEngine(2084, 340), to: [222, 32] },
    { part: 'compressorR', at: inEngine(1800, -215), to: [205, 114] },
    { part: 'compressorCaseR', at: inEngine(1560, -258), to: [189, 114] },
    { part: 'combustorR', at: inEngine(1250, -235), to: [173, 114] },
    { part: 'turbineCaseR', view: 1, at: inEngine(1098, 270), to: [82, 176] },
    { part: 'highTurbineR', at: inEngine(1038, -240), to: [157, 114] },
    { part: 'lowTurbineR', at: inEngine(908, -240), to: [141, 114] },
    { part: 'lowBearingsR', view: 1, at: inEngine(849, -60), to: [54, 272] },
    { part: 'highBearingsR', view: 1, at: inEngine(1102, -82), to: [90, 272] },
    { part: 'exhaustR', at: inEngine(760, -345), to: [125, 114] },
    { part: 'bypassR', at: inEngine(1500, 384), to: [172, 32] },
    { part: 'afterburnerR', at: inEngine(300, 384), to: [128, 32] },
    { part: 'nozzleR', name: L('Сопло', 'Nozzle'), at: [-1100, 2030, ENGINE_Z], to: [76, 32] },
    { part: 'gearboxR', at: inEngine(1650, 560), to: [190, 32] },
    { part: 'towerR', at: inEngine(2062, 440), to: [206, 32] },
  ],
  extra: ([main, , front]) => {
    let s = '';
    // The axis slopes; the nozzle, behind the point where they meet, stands straight.
    const [o, front2] = [onView(main, [PIVOT.x, PIVOT.y, 0]), onView(main, inEngine(2900))];
    s += line(...o, ...front2, 'center') + line(o[0] - 78, o[1], ...o, 'center') + line(o[0] + 120, o[1], o[0] + 141, o[1], 'thin');
    s += note('slope', angleDim(o[0], o[1], 139, 0, TILT.down, `${TILT.down}°`), { x: o[0] + 134, y: o[1] - 4, w: 14, h: 14 });
    // Length over the nozzle and the diameters at the front.
    const [x0] = onView(main, [X_END, 0, 0]);
    const f = inEngine(FRONT);
    const [x1, yf] = onView(main, f);
    s += hd(x0, 88, x1, yf + 18, 106, `${Math.round((f[0] - X_END) / 10) * 10}`, { note: 'length', size: 2.8, at: 0.12 });
    const r = fanTip(2650);
    const [, y0] = onView(main, inEngine(FRONT, -r));
    const [, y1] = onView(main, inEngine(FRONT, r));
    s += vd(x1, y0, x1, y1, 259.5, `ø${2 * r}`, { note: 'inlet', size: 2.8, at: 0.75 });
    // Where the section passes.
    const [fx] = onView(front, f);
    const fy = front.y + front.spec.h * front.k;
    s += line(fx, front.y - 1, fx, fy + 3, 'center') + T(fx + 3, front.y + 1, L('А', 'A'), { size: 3.2, cls: 'label' }) + T(fx + 3, fy + 5, L('А', 'A'), { size: 3.2, cls: 'label' });
    const c0 = onView(main, [900 - 710, 1548 + 440, 0]);
    s += `<rect class="thin" x="${c0[0]}" y="${c0[1]}" width="71" height="44" rx="4" style="fill:none;stroke-dasharray:3 1.2"/>` + T(c0[0] - 2, c0[1] + 44, L('Б', 'B'), { size: 3.2, cls: 'label', anchor: 'end' });
    return s + chart();
  },
  list: { x: 262, widths: [9, 63, 8, 68] },
  req: {
    x: 264,
    y: 22,
    w: 140,
    lines: [
      { t: L(`Въздух ${nb(DESIGN.air, 1)} kg/s, от тях 1/3 минава отвън (${nb(DESIGN.bypass, 2)}\u00a0:\u00a01). Сгъстяване ${DESIGN.opr}.`, `Air ${DESIGN.air} kg/s, a third of it round the outside (${DESIGN.bypass}\u00a0:\u00a01). Pressure ratio ${DESIGN.opr}.`), key: 'bypass' },
      { t: L(`Газът пред турбината е ${celsius(DRY.st['4'].t)} °C, с форсаж след нея –\u00a0${celsius(REHEAT.st['7'].t)}\u00a0°C.`, `The gas before the turbine is at ${celsius(DRY.st['4'].t)} °C; with the afterburner, behind it, ${celsius(REHEAT.st['7'].t)} °C.`), key: 'chart' },
      { t: L(`Тяга ${nb(DRY.thrust / 1000, 0)} kN, с форсаж ${nb(REHEAT.thrust / 1000, 0)} kN (пресметната).`, `Thrust ${nb(DRY.thrust / 1000, 0)} kN, with the afterburner ${nb(REHEAT.thrust / 1000, 0)} kN (calculated).`) },
      { t: L('Лопатките се въртят на 2–3 mm от корпуса. След монтаж всеки ротор се завърта на ръка и се слуша за допир.', 'The blades run 2–3 mm from the casing. After assembly each spool is turned by hand and listened to for rubbing.'), key: 'gap' },
      { t: L('Роторите се балансират в събран вид.', 'The spools are balanced when put together.') },
    ],
  },
  notes: {
    'v-section': N(L('Разрез А–А', 'Section A–A'), L('Десният двигател, срязан по оста си, гледан отдясно. Носът на самолета е вдясно: въздухът влиза отдясно и излиза през соплото вляво. С бежово е срязаният материал и вътрешната страна на тънките обшивки.', 'The right engine cut along its axis, seen from the right. The jet’s nose is to the right: the air enters on the right and leaves through the nozzle on the left. Beige is material that is cut, and the inner side of thin skins.')),
    'v-core': N(L('Изглед Б – сърцевината', 'Detail B – the core'), L('Последните стъпала на компресора, горивната камера и двете турбини, два пъти по-едро. Валът на вентилатора минава през кухия вал на компресора.', 'The last compressor stages, the combustion chamber and both turbines, twice as large. The fan’s shaft passes inside the compressor’s hollow shaft.')),
    'v-front': N(L('Изглед отпред', 'View from the front'), L('Вентилаторът, кутията с агрегати над него и окачването. Линията А–А показва откъде минава разрезът.', 'The fan, the accessory gearbox above it and the mounts. The line A–A shows where the section passes.')),
    chart: N(L('Газът по дължината на двигателя', 'The gas along the engine'), L('Червено – температура, синьо – налягане, на същите места като в разреза над графиката. Налягането расте във вентилатора и компресора, температурата скача в горивната камера, а турбините взимат и двете, за да въртят роторите. Прекъснатата линия е с форсаж. Местата: 2 – вход, 13 – след вентилатора, 3 – след компресора, 4 – след горивната камера, 45 и 5 – след двете турбини, 6 – след смесителя, 7 – пред соплото. Точките са пресметнати, линиите между тях са прави за простота.', 'Red is the temperature, blue the pressure, at the same places as in the section above the chart. The pressure rises in the fan and the compressor, the temperature jumps in the combustion chamber, and the turbines take from both to turn the spools. The dashed line is with the afterburner. The places: 2 the inlet, 13 behind the fan, 3 behind the compressor, 4 behind the combustion chamber, 45 and 5 behind the two turbines, 6 behind the mixer, 7 before the nozzle. The points are calculated; the straight lines between them are a simplification.')),
    bypass: N(L('Двуконтурен двигател', 'Bypass'), L('След вентилатора една трета от въздуха минава около сърцевината. Той охлажда корпуса, носи кислород за форсажа и прави двигателя по-икономичен.', 'Behind the fan a third of the air goes round the core. It cools the casing, brings oxygen for the afterburner and makes the engine burn less.')),
    slope: N(L('Наклон на оста', 'Slope of the axis'), L(`Напред двигателят слиза с ${TILT.down}° и се прибира навътре с ${nb(TILT.inwards, 1)}°, за да мине под нишата на колесника. Стойностите са приети.`, `Towards the front the engine goes down by ${TILT.down}° and inwards by ${TILT.inwards}°, to pass below the wheel bay. The values are assumed.`)),
    length: N(L('Дължина на двигателя', 'Length of the engine'), L('От предния фланец до края на отвореното сопло, по модела.', 'From the front flange to the end of the open nozzle, measured on the model.')),
    inlet: N(L('Вход на вентилатора', 'Fan inlet'), L(`Диаметърът при първите лопатки. Външният диаметър на корпуса е ${2 * CASING} mm.`, `The diameter at the first blades. The casing is ${2 * CASING} mm outside.`)),
    gap: N(L('Хлабина при върха', 'Tip clearance'), L('Колкото е по-малка, толкова по-малко въздух се връща назад през нея. Но дискът и лопатките се удължават от въртенето и топлината, затова не може да е нула.', 'The smaller it is, the less air slips back through it. But the disc and the blades grow longer from the spinning and the heat, so it cannot be zero.')),
  },
});
