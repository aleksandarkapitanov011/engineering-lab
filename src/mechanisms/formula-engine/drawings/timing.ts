/** Sheet 5: when the valves open, the order in which the cylinders fire, and the gears that turn the camshafts. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { fmt } from '../../../i18n';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text } from '../../../ui/svgdraw';
import { T as T0, chart } from '../../common/drafting';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, table, tableH } from '../../superbike/drawings/kit';
import { CENTRE, CYLINDERS, FIRING, FRONT, MACHINE, MACHINE_IDLER, MACHINE_RATIO, PUMPS, PUMP_IDLER, STROKE, TIMING, VALVE, camPlace, idlerPlace, pistonPin, valveLift, type P2 as YZ } from '../params';
import { TITLE, heading, title, type P2 } from './kit';

const deg = Math.PI / 180;
const one = CYLINDERS[0];
const d = (r: number): number => Math.round(r / deg);
/** Crank degrees at which each valve opens and shuts, from the dead centres. */
export const TIMES = { intakeOpens: d(VALVE.I.half - VALVE.I.peak), intakeShuts: d(VALVE.I.peak + VALVE.I.half) - 180, exhaustOpens: d(VALVE.E.half - VALVE.E.peak) - 180, exhaustShuts: d(VALVE.E.half + VALVE.E.peak) };

const notes: Record<string, DrawingNote> = {
  lift: N(L('Повдигане на клапаните', 'Lift of the valves'), L('През два оборота на вала. Около горната мъртва точка между изпускане и всмукване и двата вида клапани са отворени за малко: излизащият газ помага на пресния въздух да влезе.', 'Over two turns of the crankshaft. Round the dead centre between exhaust and intake both kinds of valves are open for a while: the gas on its way out helps the fresh air in.')),
  piston: N(L('Път на буталото', 'Path of the piston'), L('Тънката линия: горе буталото е до главата. Клапанът и буталото минават близо едно до друго, без да се докосват.', 'The thin line: at the top the piston is next to the head. The valve and the piston pass close to each other without touching.')),
  order: N(L('Ред на запалване', 'Firing order'), L('Шест запалвания за два оборота. При 90° между редиците и общи шийки интервалите са ту 90°, ту 150°.', 'Six firings in two turns. With 90° between the banks and shared crank pins the gaps are 90° and 150° in turn.')),
  gears: N(L('Зъбни колела', 'Gears'), L('Разпределителните валове правят половин оборот за един на коляновия: 40/80 × 50/50 = 1/2. Междинните колела само пренасят движението.', 'The camshafts make half a turn to one of the crankshaft: 40/80 × 50/50 = 1/2. The idlers only carry the motion across.')),
  times: N(L('Моменти на отваряне', 'Opening times'), L('Приети стойности, обичайни за високооборотен двигател с турбокомпресор.', 'Assumed values, usual for a fast turbocharged engine.')),
  title: TITLE,
};

function train(): string {
  const at = ([y, z]: YZ): P2 => [120 - z * 0.25, 234 - y * 0.25];
  const wheel = (p: YZ, z: number, m: number, name: string, dy = 0, dx = 0): string => {
    const [x, y] = at(p);
    return circle(x, y, (z * m) / 2 * 0.25, 'thick') + line(x - 1.6, y, x + 1.6, y, 'thin') + line(x, y - 1.6, x, y + 1.6, 'thin') + (name ? text(x + dx, y + 4.6 + dy, name, { size: 2.4 }) : '');
  };
  let s = '';
  s += wheel([0, 0], TIMING.crank, TIMING.m, '40') + wheel(CENTRE, TIMING.centre, TIMING.m, '80 / 50') + wheel(CENTRE, TIMING.small, TIMING.m, '');
  for (const b of ['R', 'L'] as const) s += wheel(idlerPlace(b), TIMING.idler, TIMING.m, '96') + wheel(camPlace(b, 'I'), TIMING.cam, TIMING.m, '50') + wheel(camPlace(b, 'E'), TIMING.cam, TIMING.m, '50');
  const right = ([y, z]: YZ): YZ => [y + 40, z - 560];
  const { machine: m, pumps: p } = FRONT;
  s += wheel(right([0, 0]), m.crank, FRONT.m, '96 / 44') + wheel(right([0, 0]), p.crank, FRONT.m, '') + wheel(right(MACHINE_IDLER), m.idler, FRONT.m, '59') + wheel(right(MACHINE), m.pinion, FRONT.m, '20', 2.4);
  return s + wheel(right(PUMP_IDLER), p.idler, FRONT.m, '53', 0, -4) + wheel(right(PUMPS), p.gear, FRONT.m, '66');
}
function render(): string {
  let o = sheetStart();
  o += heading('lift', 34, 24, L('Повдигане на клапаните на цилиндър 1', 'Lift of cylinder 1’s valves'));
  const c = chart(46, 36, 230, 82, [0, 720], [0, 12], [0, 90, 180, 270, 360, 450, 540, 630, 720], [0, 2, 4, 6, 8, 10, 12], T0('ъгъл на коляновия вал, °', 'crank angle, °'), 'mm');
  o += c.s;
  const across = (f: (a: number) => number): P2[] => Array.from({ length: 181 }, (_, i) => [c.X(4 * i), c.Y(f(4 * i * deg))]);
  o += note('piston', polyline(across((a) => (12 * (pistonPin(one, a) - pistonPin(one, Math.PI))) / STROKE), 'thin'), { x: c.X(0), y: 36, w: 50, h: 82 });
  o += note('lift', polyline(across((a) => valveLift(one, 'E', a)), 'thick') + polyline(across((a) => valveLift(one, 'I', a)), 'thick') + T(c.X(248), c.Y(10) - 2.5, L('изпускателни', 'exhaust'), { size: 2.8 }) + T(c.X(468), c.Y(11) - 2, L('всмукателни', 'intake'), { size: 2.8 }), { x: c.X(130), y: 36, w: 150, h: 82 });
  o += T(c.X(60), c.Y(10.6), L('бутало', 'piston'), { size: 2.6 });
  for (const [a, t] of [[90, L('работен такт', 'power')], [270, L('изпускане', 'exhaust')], [450, L('всмукване', 'intake')], [630, L('сгъстяване', 'compression')]] as const) o += T(c.X(a), c.Y(0) + 17, t, { size: 2.6, cls: 'label' });
  // The firing order on two turns.
  const y = 152;
  let f = line(c.X(0), y, c.X(720), y, 'thin');
  for (const cyl of CYLINDERS) {
    const x = c.X(cyl.fire / deg);
    f += path(`M${x} ${y - 4}l2.2 4h-1.6l1 4-3.4-5h1.6z`, 'thick') + text(x, y - 6, `${cyl.n}`, { size: 3.2, cls: 'label' }) + text(x, y + 9, `${d(cyl.fire)}°`, { size: 2.4 });
  }
  o += note('order', f, { x: c.X(0) - 4, y: y - 12, w: 238, h: 24 });
  o += heading('gears', 200, 178, L('Зъбни колела, гледани отпред, М 1:4', 'Gears seen from the front, 1:4'));
  o += note('gears', train() + T(120, 249, L('отзад: разпределителни валове', 'behind: camshafts'), { size: 2.6 }) + T(300, 200, L('отпред: електрическа машина и помпи', 'in front: electric machine and pumps'), { size: 2.6 }), { x: 40, y: 176, w: 260, h: 76 });
  const times = [
    [L('Клапан', 'Valve'), L('Отваря', 'Opens'), L('Затваря', 'Shuts')],
    [L('Всмукателен', 'Intake'), `${TIMES.intakeOpens}° ${T0('пр. ГМТ', 'before TDC')}`, `${TIMES.intakeShuts}° ${T0('сл. ДМТ', 'after BDC')}`],
    [L('Изпускателен', 'Exhaust'), `${TIMES.exhaustOpens}° ${T0('пр. ДМТ', 'before BDC')}`, `${TIMES.exhaustShuts}° ${T0('сл. ГМТ', 'after TDC')}`],
  ];
  o += note('times', table(296, 36, L('МОМЕНТИ', 'TIMES'), [34, 36, 36], times), { x: 296, y: 36, w: 106, h: tableH(3) });
  const data = [
    [L('Величина', 'Quantity'), L('Стойност', 'Value')],
    [L('Ред на запалване', 'Firing order'), FIRING.join('–')],
    [L('Повдигане, всмукателен / изпускателен', 'Lift, intake / exhaust'), `${VALVE.I.lift} / ${VALVE.E.lift} mm`],
    [L('Модул на колелата', 'Module of the gears'), `${fmt(TIMING.m, 1)} mm`],
    [L('Разпределителен вал към колянов', 'Camshaft to crankshaft'), '1 : 2'],
    [L('Електрическа машина към колянов вал', 'Electric machine to crankshaft'), `${fmt(MACHINE_RATIO, 1)} : 1`],
  ];
  o += note('gears', table(296, 78, L('ДАННИ', 'DATA'), [62, 44], data), { x: 296, y: 78, w: 106, h: tableH(data.length) });
  o += requirements(32, 264, [
    { t: L('ГМТ, ДМТ – горна и долна мъртва точка.', 'TDC, BDC – top and bottom dead centre.') },
    { t: L('Числата при колелата са броят на зъбите.', 'The numbers at the gears are their teeth.') },
  ], 185);
  return o + title(L('Газоразпределение', 'Valve timing and gears'), '1:4', 5) + sheetEnd();
}
export const timing: DrawingDef = { id: 'timing', title: L('Клапани и зъбни колела', 'Valves and gears'), render, notes };
