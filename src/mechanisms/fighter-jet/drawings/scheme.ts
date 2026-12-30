/**
 * Sheet 1: how the jet's power gets about. Above, the kinematic diagram (ISO 3952) of the right engine with its accessory
 * gearbox: radii, places and teeth are those of the model. Below, one hydraulic circuit (ISO 1219) from the pump on that
 * gearbox to every cylinder. The strokes in the table are worked out from the hinges and eyes of the model.
 */
import * as THREE from 'three';
import type { DrawingDef, DrawingNote, LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { KIN, gearRect, shaftLine, shaftNo } from '../../../ui/kinematic';
import { circle, f, fitSize, line, note, sheetEnd, sheetStart, text, titleBlock, wrapText } from '../../../ui/svgdraw';
import { L, N, T, nb, table, tableH } from '../../superbike/drawings/kit';
import { PLATES, OPEN, brakePose } from '../brakes';
import { IDLE, N1_MAX, N2_MAX } from '../cycle';
import { FAN, HPC, TEETH, TOWER, fanHub, fanTip, hpcHub, hpcTip } from '../engine';
import type { V3 } from '../engineShapes';
import { JACK, MAIN, NOSE_DEG, NOSE_JACK, REST, mainGear, noseGear } from '../gear';
import { RODS, TRAVEL, turned, type RodId } from '../surfaces';
import { BLUE, RED, SHEETS, TITLE_NOTE } from './sheet';

// ------------------------------------------------------------------------------------------------------------- figures

/** Speeds of the shafts at full thrust, min⁻¹, from the teeth. */
export const SPEEDS = (() => {
  const tower = (N2_MAX * TEETH.spool) / TEETH.tower;
  const drive = (tower * TEETH.top) / TEETH.drive;
  return { low: N1_MAX, high: N2_MAX, tower, drive, generator: (drive * TEETH.main) / TEETH.generator, pump: (drive * TEETH.main) / TEETH.pump };
})();

const v = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);
const span = (foot: V3, eye: V3, m?: THREE.Matrix4): number => v(foot).distanceTo(m ? v(eye).applyMatrix4(m) : v(eye));
/** How far a servo's rod slides between the two ends of its surface's travel, mm. */
function servo(id: RodId, from: number, to: number): number {
  const { surface, eye, to: foot } = RODS[id];
  const long = (deg: number): number => span(foot, turned(surface, 'R', deg, eye));
  return Math.abs(long(to) - long(from));
}
/** Strokes of the cylinders, mm. */
export const STROKES = {
  stab: servo('stabRod', -TRAVEL.stab.up, TRAVEL.stab.down),
  rudder: servo('rudderRod', -TRAVEL.rudder, TRAVEL.rudder),
  flap: servo('flapRod', 0, TRAVEL.flap),
  aileron: servo('aileronRod', -TRAVEL.aileron, TRAVEL.aileron),
  airBrake: (() => {
    const { foot, eye, z } = PLATES.brakeTop;
    return span([...foot, z], [...eye, z], brakePose('brakeTop', 'R', 1).plate) - span([...foot, z], [...eye, z]);
  })(),
  mainLeg: span(JACK.foot, JACK.eye, mainGear({ ...REST, up: 1 }).swing) - span(JACK.foot, JACK.eye),
  noseLeg: span(NOSE_JACK.foot, NOSE_JACK.eye) - span(NOSE_JACK.foot, NOSE_JACK.eye, noseGear({ ...REST, up: 1 }).noseBarrel),
};

const notes: Record<string, DrawingNote> = {
  engine: N(L('Кинематична схема на двигателя', 'Kinematic diagram of the engine'), L('Опростено изображение по ISO 3952. Местата, радиусите и броят на стъпалата са от модела. Въздухът влиза отдясно. Показан е десният двигател; левият е същият.', 'A simplified representation to ISO 3952. Places, radii and numbers of stages are the model’s. The air comes in from the right. The right engine is shown; the left one is the same.')),
  low: N(L('Ротор с ниско налягане (I)', 'Low-pressure spool (I)'), L('Задната турбина върти вентилатора през дълъг вал, който минава през кухия вал на другия ротор. Двата ротора не са свързани: всеки се върти с най-удобните си обороти.', 'The rear turbine turns the fan through a long shaft that passes inside the hollow shaft of the other spool. The two spools are not joined: each turns at the speed that suits it.')),
  high: N(L('Ротор с високо налягане (II)', 'High-pressure spool (II)'), L('Предната турбина върти компресора с деветте стъпала. От този ротор се взима мощността за агрегатите, защото стартерът завърта точно него при пускане.', 'The front turbine turns the compressor with its nine stages. The accessories take their power from this spool, because it is the one the starter turns when the engine is started.')),
  tower: N(L('Вертикален вал (III)', 'Tower shaft (III)'), L(`Конусна двойка ${TEETH.spool}/${TEETH.tower} извежда мощността нагоре през междинния корпус, а втора двойка ${TEETH.top}/${TEETH.drive} я обръща пак по дължина. Валът е тънък, защото се върти бързо: при същата мощност бързият вал носи по-малък момент.`, `The bevel pair ${TEETH.spool}/${TEETH.tower} takes the power up through the intermediate case, and a second pair ${TEETH.top}/${TEETH.drive} turns it lengthwise again. The shaft is thin because it turns fast: at the same power a fast shaft carries less torque.`)),
  gearbox: N(L('Кутия с агрегати (IV–VI)', 'Accessory gearbox (IV–VI)'), L(`Колелото на вал IV движи едновременно генератора (${TEETH.main}/${TEETH.generator}) и хидравличната помпа (${TEETH.main}/${TEETH.pump}). На схемата валовете са разгънати един над друг; в модела лежат един до друг над двигателя.`, `The gear on shaft IV drives the generator (${TEETH.main}/${TEETH.generator}) and the hydraulic pump (${TEETH.main}/${TEETH.pump}) at once. In the diagram the shafts are unfolded one above the other; in the model they lie side by side over the engine.`)),
  speeds: N(L('Обороти на валовете', 'Speeds of the shafts'), L(`При пълна тяга, пресметнати от броя на зъбите. На празен ход роторът с високо налягане прави ${Math.round(IDLE * 100)} % от тях, затова и там помпата дава достатъчно масло. Оборотите на двата ротора са приети.`, `At full thrust, worked out from the teeth. At idle the high-pressure spool does ${Math.round(IDLE * 100)}% of them, so the pump gives enough oil there too. The speeds of the two spools are assumed.`)),
  ratio: N(L('Предавателно отношение до помпата', 'Ratio to the pump'), L('Отношенията на трите двойки се умножават. Помпата се върти около два пъти по-бавно от ротора.', 'The ratios of the three pairs multiply. The pump turns about half as fast as the spool.')),
  hydraulics: N(L('Хидравлична схема', 'Hydraulic diagram'), L('Знаци по ISO 1219. Червено е маслото под налягане, синьо – маслото на връщане. Самолетът има два такива кръга, по един на двигател: ако единият спре, другият пак движи своята половина от кормилата. Устройството е типично, не е на определен самолет.', 'Symbols to ISO 1219. Red is the oil under pressure, blue the oil on its way back. The jet has two such circuits, one for each engine: if one stops, the other still moves its half of the control surfaces. The layout is a typical one, not that of a particular aircraft.')),
  pump: N(L('Помпа и резервоар', 'Pump and reservoir'), L('Помпата на вал VI засмуква от резервоара. Филтърът пази тесните процепи на разпределителите, а възвратният клапан не пуска маслото назад, когато двигателят спре.', 'The pump on shaft VI draws from the reservoir. The filter protects the narrow gaps of the valves, and the check valve keeps the oil from running back when the engine stops.')),
  relief: N(L('Предпазен клапан', 'Relief valve'), L('Отваря, ако налягането се качи над допустимото, и връща маслото в резервоара.', 'It opens if the pressure rises above what is allowed and returns the oil to the reservoir.')),
  accumulator: N(L('Акумулатор', 'Accumulator'), L('Маслото свива азот зад бутало. Когато няколко цилиндъра тръгнат едновременно, той дава масло веднага, преди помпата да е наваксала.', 'The oil presses nitrogen together behind a piston. When several cylinders start at once, it gives oil immediately, before the pump has caught up.')),
  valve: N(L('Разпределител', 'Directional valve'), L('Три положения: в средното цилиндърът е заключен, в крайните маслото влиза от едната или от другата страна на буталото.', 'Three positions: in the middle one the cylinder is locked, in the outer ones the oil enters on one side of the piston or on the other.')),
  cylinders: N(L('Цилиндри', 'Cylinders'), L('Ходовете са пресметнати от осите и ушите в модела, за целия ъгъл на завъртане. Диаметърът е на буталния прът. Ъглите са приети, обичайни за класа.', 'The strokes are worked out from the hinges and eyes of the model, for the whole angle. The diameter is that of the piston rod. The angles are assumed, usual for the class.')),
  title: TITLE_NOTE,
};

// ---------------------------------------------------------------------------------------------------- the engine's gears

const YA = 110;
const YD = 48;
const M = 0.083;
const X = (z: number): number => 30 + M * (z - 380);
const fill = (pts: [number, number][], color: string): string => `<path class="thick" style="fill:${color}" d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z"/>`;
const box = (x: number, y: number, w: number, h: number, color: string, cls = 'thick'): string => `<rect class="${cls}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" style="fill:${color}"/>`;
const BLUEISH = KIN.GEAR;
const WARM = KIN.BEVEL;

function kinematic(): string {
  let low = '';
  let high = '';
  let still = '';
  const xt = X(TOWER);
  for (const s of [-1, 1]) {
    const y = (r: number): number => YA + s * r * M;
    const row = (z: number, r0: number, r1: number, color: string): string => box(X(z) - 1.1, Math.min(y(r0), y(r1)), 2.2, Math.abs(y(r1) - y(r0)), color);
    // The casings and the combustion chamber stand still.
    still += line(X(2700), y(372), X(2141), y(364), 'thin') + line(X(2141), y(364), X(2029), y(384), 'thin') + line(X(2029), y(384), X(433), y(384), 'thin');
    still += line(X(2015), y(290), X(1432), y(256), 'thin') + line(X(1432), y(256), X(1390), y(302), 'thin') + line(X(1390), y(302), X(800), y(306), 'thin');
    still += box(X(1129), Math.min(y(204), y(284)), X(1373) - X(1129), 80 * M, '#f7d9cf', 'thin');
    low += FAN.map(([[a, b]]) => row((a + b) / 2, fanHub((a + b) / 2), fanTip((a + b) / 2), BLUEISH)).join('');
    low += line(X(2652), y(fanHub(2652)), X(2174), y(fanHub(2174))) + line(X(2174), y(fanHub(2174)), X(2174), YA) + row(908, 188, 300, BLUEISH) + line(X(908), y(188), X(908), YA);
    high += HPC.map(([[a, b]]) => row((a + b) / 2, hpcHub(a), hpcTip(a), WARM)).join('') + line(X(2010), y(187), X(1436), y(221));
    high += row(1038, 218, 285, WARM) + line(X(1038), y(218), X(1038), y(62)) + line(X(1018), y(62), xt - 6, y(62)) + line(X(1560), y(213), X(1530), y(62));
  }
  /** A bearing round the axis at the radius r. */
  const race = (x: number, y: number, r: number): string => [-1, 1].map((s) => box(x - 2.6, y + s * (r + 1.9) - 1.9, 5.2, 3.8, '#fcfbf7', 'thin') + `<circle cx="${f(x)}" cy="${f(y + s * (r + 1.9))}" r="1.15" style="fill:#5d6b7a"/>`).join('');
  low += shaftLine(X(836), YA, X(2174), YA);
  // The two pairs of bevel gears: their cones meet where the axes cross.
  high += fill([[xt - 12, YA - 14], [xt - 8.4, YA - 14], [xt - 6, YA - 10], [xt - 6, YA + 10], [xt - 8.4, YA + 14], [xt - 12, YA + 14]], WARM) + shaftLine(X(836), YA, X(2174), YA);
  const up = line(xt, YA - 14, xt, YD + 14) + fill([[xt - 8.4, YA - 14], [xt + 8.4, YA - 14], [xt + 6, YA - 10], [xt - 6, YA - 10]], WARM) + fill([[xt - 5.6, YD + 14], [xt + 5.6, YD + 14], [xt + 4, YD + 10], [xt - 4, YD + 10]], WARM);
  const g = 0.22;
  const xg = xt - 28;
  const [yg, yp] = [YD - (g * (TEETH.main + TEETH.generator)) / 2 * 2, YD + g * (TEETH.main + TEETH.pump)];
  const box1 = [
    fill([[xt - 9, YD - 14], [xt - 5.6, YD - 14], [xt - 4, YD - 10], [xt - 4, YD + 10], [xt - 5.6, YD + 14], [xt - 9, YD + 14]], WARM),
    shaftLine(xg - 12, YD, xt - 9, YD), gearRect(xg, YD, g * TEETH.main, 0, true), race(xg - 9, YD, 0.6), race(xt - 13.5, YD, 0.6),
    shaftLine(xg - 34, yg, xg + 12, yg), gearRect(xg, yg, g * TEETH.generator, 0, true), race(xg + 9, yg, 0.6), race(xg - 9, yg, 0.6),
    shaftLine(xg - 34, yp, xg + 12, yp), gearRect(xg, yp, g * TEETH.pump, 0, true), race(xg + 9, yp, 0.6), race(xg - 9, yp, 0.6),
    `<circle class="thick" cx="${f(xg - 42)}" cy="${f(yg)}" r="8" style="fill:${KIN.MACHINE}"/>`, T(xg - 42, yg + 2.4, L('G', 'G'), { size: 4.4, cls: 'label' }),
    pumpSign(xg - 42, yp, 8),
  ].join('');
  let s = note('engine', still + T(26, 19, L('КИНЕМАТИЧНА СХЕМА', 'KINEMATIC DIAGRAM'), { size: 3.4, anchor: 'start', cls: 'label' }) + T(26, 26, L('на десния двигател', 'of the right engine'), { size: 2.8, anchor: 'start', cls: 'label' }), { x: 24, y: 13, w: 74, h: 15 });
  s += note('high', high + race(xt - 16.5, YA, 62 * M) + race(X(1102), YA, 62 * M) + shaftNo(X(1230), YA - 11, 'II'), { x: X(1432), y: YA - 22, w: X(2000) - X(1432) - 8, h: 44 });
  s += note('low', low + race(X(2140), YA, 0.6) + race(X(849), YA, 0.6) + shaftNo(X(836) - 7, YA, 'I'), { x: X(2180), y: YA - 30, w: 40, h: 60 });
  s += note('tower', up + shaftNo(xt + 9, 74, 'III') + T(xt + 16, 73, L(`z ${TEETH.spool} / ${TEETH.tower}`, `z ${TEETH.spool} / ${TEETH.tower}`), { size: 2.6, anchor: 'start' }) + T(xt + 16, 78.4, L(`z ${TEETH.top} / ${TEETH.drive}`, `z ${TEETH.top} / ${TEETH.drive}`), { size: 2.6, anchor: 'start' }), { x: xt - 6, y: YD + 14, w: 46, h: 20 });
  s += note('gearbox', box1 + shaftNo(xg - 18, YD, 'IV') + shaftNo(xg - 24, yg, 'V') + shaftNo(xg - 24, yp, 'VI') + T(xg - 54, yg + 1.4, L('генератор', 'generator'), { size: 2.6, anchor: 'end' }) + T(xg - 54, yp + 1.4, L('помпа', 'pump'), { size: 2.6, anchor: 'end' }) + T(xg + 15, yg - 1, L(`z ${TEETH.main} / ${TEETH.generator}`, `z ${TEETH.main} / ${TEETH.generator}`), { size: 2.6, anchor: 'start' }) + T(xt - 1.6, yp + 9, L(`z ${TEETH.main} / ${TEETH.pump}`, `z ${TEETH.main} / ${TEETH.pump}`), { size: 2.6, anchor: 'end' }), { x: xg - 50, y: yg - 9, w: 62, h: yp - yg + 18 });
  for (const [z, t] of [[2410, L('вентилатор', 'fan')], [1720, L('компресор', 'compressor')], [1265, L('горене', 'burner')], [960, L('турбини', 'turbines')]] as [number, LText][]) s += T(X(z), YA + 38, t, { size: 2.5 });
  return s;
}

// ------------------------------------------------------------------------------------------------------ the oil's circuit

const oil = (d: string, back = false): string => `<path style="fill:none;stroke:${back ? BLUE : RED};stroke-width:0.8" d="${d}"/>`;
const dot = (x: number, y: number, back = false): string => `<circle cx="${f(x)}" cy="${f(y)}" r="1" style="fill:${back ? BLUE : RED}"/>`;
function pumpSign(x: number, y: number, r: number): string {
  return `<circle class="thick" cx="${f(x)}" cy="${f(y)}" r="${r}" style="fill:${KIN.MACHINE}"/><path d="M${f(x)} ${f(y - r)}l${f(r * 0.42)} ${f(r * 0.62)}h${f(-r * 0.84)}Z" style="fill:#1d232b"/>`;
}

interface User {
  name: [LText, LText?];
  /** Only one side is under pressure, a spring brings it back. */
  spring?: boolean;
}
const USERS: User[] = [
  { name: [L('стабилизатор', 'stabiliser')] },
  { name: [L('кормило за', 'rudder'), L('посока', '')] },
  { name: [L('задкрилка', 'flap')] },
  { name: [L('елерон', 'aileron')] },
  { name: [L('въздушни', 'air'), L('спирачки', 'brakes')] },
  { name: [L('основен', 'main'), L('крак', 'leg')] },
  { name: [L('преден', 'nose'), L('крак', 'leg')] },
  { name: [L('спирачка', 'wheel'), L('на колело', 'brake')], spring: true },
];
const RAIL = { p: 217, t: 224, x: 40 };
const place = (i: number): number => 77 + i * 21.5;

function user({ name, spring }: User, x: number): string {
  let s = name.map((t, i) => (t && lt(t) ? T(x, 166 + i * 4.4 + (name[1] && lt(name[1]) ? 0 : 4.4), t, { size: fitSize(lt(t), 2.5, 20) }) : '')).join('');
  // Cylinder, its piston and rod.
  s += box(x - 4.5, 177, 9, 15, '#fff') + line(x - 4.5, 184, x + 4.5, 184) + box(x - 1.2, 173.4, 2.4, 10.6, '#dfe5ea');
  if (spring) s += `<path class="thin" style="fill:none" d="M${f(x - 3.4)} 183.4l1.8 -1 -1.8 -1.6 1.8 -1.6 -1.8 -1.6M${f(x + 3.4)} 183.4l-1.8 -1 1.8 -1.6 -1.8 -1.6 1.8 -1.6"/>`;
  // Valve: three squares, the middle one shut.
  const y = 201;
  for (const d of [-9, -3, 3]) s += box(x + d, y, 6, 6, '#fff');
  s += `<path class="thin" style="fill:none" d="M${f(x - 7.5)} ${y + 6}v-6m-0.9 1.6l0.9 -1.6 0.9 1.6M${f(x - 4.5)} ${y}v6m-0.9 -1.6l0.9 1.6 0.9 -1.6M${f(x - 1.6)} ${y}v1.6m-0.9 0h1.8M${f(x + 1.6)} ${y}v1.6m-0.9 0h1.8M${f(x - 1.6)} ${y + 6}v-1.6m-0.9 0h1.8M${f(x + 1.6)} ${y + 6}v-1.6m-0.9 0h1.8M${f(x + 4.4)} ${y + 6}l3.2 -6M${f(x + 7.6)} ${y + 6}l-3.2 -6"/>`;
  s += spring ? oil(`M${f(x - 1.6)} ${y}V192`) : oil(`M${f(x - 1.6)} ${y}V192`) + oil(`M${f(x + 1.6)} ${y}v-4H${f(x + 7)}V179.5H${f(x + 4.5)}`, true);
  s += oil(`M${f(x - 1.6)} ${y + 6}V${RAIL.p}`) + dot(x - 1.6, RAIL.p) + oil(`M${f(x + 1.6)} ${y + 6}V${RAIL.t}`, true) + dot(x + 1.6, RAIL.t, true);
  return s;
}

function hydraulic(): string {
  const { p, t, x } = RAIL;
  const end = place(USERS.length - 1);
  let s = note('hydraulics', T(26, 162, L('ХИДРАВЛИЧНА', 'HYDRAULIC'), { size: 3.2, anchor: 'start', cls: 'label' }) + T(26, 168.4, L('СХЕМА', 'DIAGRAM'), { size: 3.2, anchor: 'start', cls: 'label' }) + T(26, 175, L('десен кръг', 'right circuit'), { size: 2.6, anchor: 'start', cls: 'label' }), { x: 24, y: 156, w: 38, h: 21 });
  s += oil(`M${x} 254V${p}H${f(end - 1.6)}`) + oil(`M${f(end + 1.6)} ${t}H62V272H54`, true);
  s += T(48, p - 2, L('21 MPa', '21 MPa'), { size: 2.9, anchor: 'start', cls: 'label' });
  // From the reservoir up: pump, filter, check valve.
  let unit = `<path class="thick" style="fill:#eaf0f6" d="M26 264V280H54V264"/><path style="fill:none;stroke:${BLUE};stroke-width:0.5" d="M26 267H54"/>` + oil(`M${x} 274V262`, true) + pumpSign(x, 256, 6);
  unit += line(x - 6, 256, x - 13, 256) + T(x - 9.5, 253.6, L('VI', 'VI'), { size: 2.6, cls: 'label' });
  unit += fill([[x, 236], [x + 5, 241], [x, 246], [x - 5, 241]], '#fff') + `<path class="thin" style="stroke-dasharray:1.4 1" d="M${x - 5} 241H${x + 5}"/>`;
  unit += box(x - 3, 227, 6, 5, '#fcfbf7', 'thin') + `<circle class="thin" cx="${x}" cy="229" r="1.5" style="fill:#fff"/><path class="thin" style="fill:none" d="M${x - 2.4} 229.4L${x} 231.8L${x + 2.4} 229.4"/>`;
  s += note('pump', unit + T(26, 285, L('резервоар', 'reservoir'), { size: 2.5, anchor: 'start' }), { x: 26, y: 226, w: 24, h: 58 });
  const xr = 88;
  s += note('relief', oil(`M${xr} ${p}V240`) + dot(xr, p) + oil(`M${xr} 248V268H62`, true) + dot(62, 268, true) + box(xr - 4, 240, 8, 8, '#fff') + `<path class="thin" style="fill:none" d="M${xr + 1.4} 240v8m-1 -1.8l1 1.8 1 -1.8M${xr + 4} 244l1.4 -1.6 1.4 3.2 1.4 -3.2 1.4 3.2 1 -1.6"/>` + T(xr + 3, 257, L('предпазен', 'relief'), { size: 2.4, anchor: 'start' }) + T(xr + 3, 261.4, L('клапан', 'valve'), { size: 2.4, anchor: 'start' }), { x: xr - 6, y: 238, w: 24, h: 26 });
  const xa = 130;
  s += note('accumulator', oil(`M${xa} ${p}V236`) + dot(xa, p) + `<rect class="thick" x="${xa - 5}" y="236" width="10" height="18" rx="5" style="fill:#fff"/>` + line(xa - 5, 245, xa + 5, 245) + `<path class="thin" style="fill:none" d="M${xa - 2} 248.4h4l-2 3.4Z"/>` + T(xa, 260, L('акумулатор', 'accumulator'), { size: 2.4 }) + T(xa, 264.4, L('азот', 'nitrogen'), { size: 2.4 }), { x: xa - 9, y: 234, w: 18, h: 32 });
  s += note('valve', USERS.map((u, i) => user(u, place(i))).join(''), { x: place(0) - 10, y: 199, w: end - place(0) + 20, h: 10 });
  const say = lt(L('Левият кръг е същият, със своя помпа на левия двигател. Предният крак е към десния кръг.', 'The left circuit is the same, with its own pump on the left engine. The nose leg is on the right circuit.'));
  s += wrapText(say, 2.6, 76).map((w, i) => text(148, 239 + i * 5.6, w, { size: 2.6, anchor: 'start' })).join('');
  return s;
}

// ---------------------------------------------------------------------------------------------------------------- sheet

function render(): string {
  const n = (x: number): string => nb(Math.round(x), 0);
  const x = 262;
  let s = sheetStart() + kinematic() + hydraulic();
  let y = 18;
  const speeds: (LText | string)[][] = [
    [L('Вал', 'Shaft'), L('Зъби', 'Teeth'), 'n, min⁻¹'],
    [L('I – вентилатор, турбина НН', 'I – fan, LP turbine'), '–', n(SPEEDS.low)],
    [L('II – компресор, турбина ВН', 'II – compressor, HP turbine'), `${TEETH.spool}`, n(SPEEDS.high)],
    [L('III – вертикален вал', 'III – tower shaft'), `${TEETH.tower} / ${TEETH.top}`, n(SPEEDS.tower)],
    [L('IV – вал на агрегатите', 'IV – drive shaft'), `${TEETH.drive} / ${TEETH.main}`, n(SPEEDS.drive)],
    [L('V – генератор', 'V – generator'), `${TEETH.generator}`, n(SPEEDS.generator)],
    [L('VI – хидравлична помпа', 'VI – hydraulic pump'), `${TEETH.pump}`, n(SPEEDS.pump)],
  ];
  s += note('speeds', table(x, y, L('ОБОРОТИ ПРИ ПЪЛНА ТЯГА', 'SPEEDS AT FULL THRUST'), [78, 34, 34], speeds), { x, y, w: 146, h: tableH(speeds.length) });
  y += tableH(speeds.length) + 9;
  s += note('ratio', T(x, y, L('ОТ РОТОРА ДО ПОМПАТА', 'FROM THE SPOOL TO THE PUMP'), { size: 3, anchor: 'start', cls: 'label' }) + text(x, y + 9, `i = ${TEETH.tower}/${TEETH.spool} · ${TEETH.drive}/${TEETH.top} · ${TEETH.pump}/${TEETH.main} = ${nb(SPEEDS.high / SPEEDS.pump, 2)}`, { size: 3.6, anchor: 'start' }), { x: x - 2, y: y - 6, w: 148, h: 18 });
  y += 17;
  const both = (a: number, b = a): string => (a === b ? `±${a}°` : `+${a}° / −${b}°`);
  const cyl: (LText | string)[][] = [
    [L('Цилиндър', 'Cylinder'), L('Прът', 'Rod'), L('Ход, mm', 'Stroke, mm'), L('Завъртане', 'Turn')],
    [L('Стабилизатор', 'Stabiliser'), `ø${2 * RODS.stabRod.r}`, n(STROKES.stab), both(TRAVEL.stab.up, TRAVEL.stab.down)],
    [L('Кормило за посока', 'Rudder'), `ø${2 * RODS.rudderRod.r}`, n(STROKES.rudder), both(TRAVEL.rudder)],
    [L('Задкрилка', 'Flap'), `ø${2 * RODS.flapRod.r}`, n(STROKES.flap), `${TRAVEL.flap}°`],
    [L('Елерон', 'Aileron'), `ø${2 * RODS.aileronRod.r}`, n(STROKES.aileron), both(TRAVEL.aileron)],
    [L('Въздушна спирачка', 'Air brake'), '–', n(STROKES.airBrake), `${OPEN}°`],
    [L('Основен крак', 'Main leg'), `ø${2 * JACK.rod}`, n(STROKES.mainLeg), `${MAIN.deg}°`],
    [L('Преден крак', 'Nose leg'), `ø${2 * NOSE_JACK.rod}`, n(STROKES.noseLeg), `${Math.round(Math.abs(NOSE_DEG))}°`],
  ];
  s += note('cylinders', table(x, y, L('ЦИЛИНДРИ', 'CYLINDERS'), [58, 24, 30, 34], cyl), { x, y, w: 146, h: tableH(cyl.length) });
  y += tableH(cyl.length) + 10;
  const key = (cx: number, color: string, t: LText): string => box(cx, y - 3.4, 6, 4.4, color) + T(cx + 8.5, y, t, { size: 2.7, anchor: 'start' });
  s += key(x, BLUEISH, L('ниско налягане', 'low pressure')) + key(x + 72, WARM, L('високо налягане', 'high pressure'));
  y += 9;
  s += oil(`M${x} ${y - 1.2}h6`) + T(x + 8.5, y, L('масло под налягане', 'oil under pressure'), { size: 2.7, anchor: 'start' }) + oil(`M${x + 72} ${y - 1.2}h6`, true) + T(x + 80.5, y, L('масло на връщане', 'oil going back'), { size: 2.7, anchor: 'start' });
  y += 9;
  s += circle(x + 3, y - 1.4, 1.6, 'thin') + `<circle cx="${x + 3}" cy="${f(y - 1.4)}" r="1.15" style="fill:#5d6b7a"/>` + T(x + 8.5, y, L('лагер', 'bearing'), { size: 2.7, anchor: 'start' });
  s += titleBlock(410, 287, { name: lt(L('Изтребител – задвижване и хидравлика', 'Fighter jet – drives and hydraulics')), material: lt(L('Кинематична и хидравлична схема', 'Kinematic and hydraulic diagram')), scale: '—', number: 'EL-FJ-000', author: 'Mechanical Design', date: '2026', sheet: `1/${SHEETS}` });
  return s + sheetEnd();
}

export const scheme: DrawingDef = { id: 'scheme', title: L('Задвижване и хидравлика', 'Drives and hydraulics'), render, notes };
