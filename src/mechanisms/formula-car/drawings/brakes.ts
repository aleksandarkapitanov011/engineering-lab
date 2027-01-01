/** Sheet 3: the brakes – the front and the rear one from outside, the front one from behind – and where the circuits run in the car. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { fmt, lt } from '../../../i18n';
import { line, note, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, balloon, hd, onView, partsList, table, tableH, viewImage, type ListRow, type SheetView } from '../../superbike/drawings/kit';
import { BRAKES, MASTER_X, PEDAL, RATIO, VALVE } from '../brakes';
import { AXLES, R_TYRE, S } from '../params';
import { makeParts } from '../parts';
import { MU_PAD, braking, brakeTorque, discMass, pistonArea } from '../physics';

const [F, R] = [BRAKES.front, BRAKES.rear];
const corner = (axle: string): string[] => ['Disc', 'Caliper', 'Pads', 'BrakeHose'].map((n) => `${axle}${n}R`);
const ink = {};
const front: SheetView = { x: 36, y: 34, k: 0.25, spec: { ink, parts: corner('front'), dir: 'right', centre: [AXLES.front.x, 365, 0], w: 400, h: 450 } };
const rear: SheetView = { x: 142, y: 34, k: 0.25, spec: { ink, parts: corner('rear'), dir: 'right', centre: [AXLES.rear.x, 365, 0], w: 400, h: 450 } };
const edge: SheetView = { x: 248, y: 34, k: 0.25, spec: { ink, parts: [...corner('front'), 'frontHubR', 'frontUprightR'], dir: 'front', centre: [0, 365, 684], w: 300, h: 450 } };
const circuit: SheetView = {
  x: 30,
  y: 168,
  k: 0.05,
  spec: { ink, parts: ['brakePedal', 'masterCylinders', 'brakeLines', 'rearBrakeControl', ...['R', 'L'].flatMap((s) => ['front', 'rear'].flatMap((a) => ['Disc', 'Caliper', 'BrakeHose', 'UpperArm'].map((n) => `${a}${n}${s}`)))], dir: 'top', centre: [-180, 0, 0], w: 3900, h: 1600 },
};

interface Item {
  part: string;
  name: ReturnType<typeof L>;
  qty: number;
  view: SheetView;
  at: [number, number, number];
  to: [number, number];
}
const items: Item[] = [
  { part: 'frontDiscR', name: L('Преден диск', 'Front disc'), qty: 2, view: front, at: [1560, 420, 0], to: [128, 40] },
  { part: 'frontCaliperR', name: L('Преден апарат', 'Front caliper'), qty: 2, view: front, at: [1325, 300, 0], to: [40, 132] },
  { part: 'frontPadsR', name: L('Предни накладки, чифт', 'Front pads, pair'), qty: 2, view: edge, at: [0, 262, 664], to: [262, 134] },
  { part: 'frontBrakeHoseR', name: L('Преден маркуч', 'Front hose'), qty: 2, view: edge, at: [0, 476, 577], to: [317, 48] },
  { part: 'rearDiscR', name: L('Заден диск', 'Rear disc'), qty: 2, view: rear, at: [-1770, 420, 0], to: [234, 40] },
  { part: 'rearCaliperR', name: L('Заден апарат', 'Rear caliper'), qty: 2, view: rear, at: [-1975, 295, 0], to: [146, 132] },
  { part: 'rearBrakeHoseR', name: L('Заден маркуч', 'Rear hose'), qty: 2, view: rear, at: [-1945, 455, 0], to: [154, 40] },
  { part: 'brakePedal', name: L('Спирачен педал', 'Brake pedal'), qty: 1, view: circuit, at: [1205, 0, PEDAL.z], to: [186, 184] },
  { part: 'masterCylinders', name: L('Главни помпи', 'Master cylinders'), qty: 1, view: circuit, at: [MASTER_X, 0, PEDAL.z], to: [200, 236] },
  { part: 'brakeLines', name: L('Спирачни тръби', 'Brake lines'), qty: 1, view: circuit, at: [90, 0, -240], to: [130, 184] },
  { part: 'rearBrakeControl', name: L('Управление на задните спирачки', 'Rear brake control'), qty: 1, view: circuit, at: [VALVE.x, 0, VALVE.z], to: [78, 184] },
];

const notes: Record<string, DrawingNote> = {
  views: N(L('Двете спирачки, М 1:4', 'The two brakes, 1:4'), L('Дясната страна, гледана отвън, без колело, барабан и главина. Предният диск е по-голям, защото при спиране тежестта се прехвърля напред.', 'The right side seen from outside, without wheel, drum and hub. The front disc is larger because the load shifts forwards under braking.')),
  edge: N(L('Предната спирачка отпред, М 1:4', 'The front brake from ahead, 1:4'), L('Дискът е с дупки по целия ръб: през тях въздухът го охлажда отвътре. Апаратът е завинтен за шенкела.', 'The rim of the disc is full of holes: through them the air cools it from inside. The caliper is bolted to the upright.')),
  circuit: N(L('Двете вериги, М 1:20', 'The two circuits, 1:20'), L('Предната верига свършва в предните вилици. Задната минава през цялата кола до блока с клапани, а оттам – към задните вилици.', 'The front circuit ends in the front wishbones. The rear one runs through the whole car to the valve block, and from there to the rear wishbones.')),
  disc: N(L('Диаметър на диска', 'Diameter of the disc'), L('Правилата на класа допускат 325–345 mm отпред и 260–280 mm отзад.', 'The rules of the class allow 325–345 mm in front and 260–280 mm at the back.')),
  thick: N(L('Дебелина на диска', 'Thickness of the disc'), L('Най-много 34 mm според правилата. По-дебелият диск поема повече топлина.', 'At most 34 mm by the rules. A thicker disc takes up more heat.')),
  figures: N(L('Спирачна сила', 'Braking'), L('Пресметната от размерите на чертежа при приет коефициент на триене. Моментът е за една спирачка.', 'Calculated from the sizes on the drawing with an assumed coefficient of friction. The torque is that of one brake.')),
  title: N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.')),
};

function render(): string {
  const parts = new Map(makeParts().map((p) => [p.id, p]));
  const rows: ListRow[] = items.map((it) => {
    const { meta } = parts.get(it.part)!;
    const key = `part-${it.part}`;
    notes[key] ??= N(it.name, meta.func);
    return { id: key, qty: it.qty, name: it.name, material: meta.material };
  });
  let s = sheetStart();
  const head = (v: SheetView, key: string, t: ReturnType<typeof L>): string => note(key, T(v.x, v.y - 4, t, { size: 3.6, cls: 'label', anchor: 'start' }), { x: v.x - 2, y: v.y - 10, w: 60, h: 8 });
  for (const v of [front, rear, edge, circuit]) s += viewImage(v, S);
  s += head(front, 'views', L('Предна спирачка, М 1:4', 'Front brake, 1:4'));
  s += head(rear, 'views', L('Задна спирачка, М 1:4', 'Rear brake, 1:4'));
  s += head(edge, 'edge', L('Предна, поглед отпред, М 1:4', 'Front, from ahead, 1:4'));
  s += head(circuit, 'circuit', L('Двете вериги отгоре, М 1:20', 'The two circuits from above, 1:20'));
  for (const [v, b, axle] of [[front, F, 'front'], [rear, R, 'rear']] as const) {
    const { x } = AXLES[axle];
    const [cx, cy] = onView(v, [x, R_TYRE, 0]);
    const r = (b.D / 2) * v.k;
    s += line(cx - r - 6, cy, cx + r + 4, cy, 'center') + line(cx, cy - r - 4, cx, cy + r + 4, 'center');
    s += hd(cx - r, cy, cx + r, cy, cy + r + 12, `⌀${b.D}`, { note: 'disc', size: 2.8 });
  }
  const [e0, ey] = onView(edge, [0, R_TYRE + F.D / 2, F.z - F.t / 2]);
  const [e1] = onView(edge, [0, R_TYRE + F.D / 2, F.z + F.t / 2]);
  s += hd(Math.min(e0, e1), ey, Math.max(e0, e1), ey, ey - 9, `${F.t}`, { note: 'thick', size: 2.8 });
  const [, py] = onView(circuit, [0, 0, 0]);
  s += line(circuit.x, py, circuit.x + circuit.spec.w * circuit.k, py, 'center');
  items.forEach((it, i) => (s += balloon(onView(it.view, it.at), it.to, i + 1, rows[i].id)));

  const [hard, bar] = [braking(300), 100];
  const cm2 = (a: number): string => fmt(a / 100, 1);
  const data = [
    [L('Величина', 'Quantity'), L('Отпред', 'Front'), L('Отзад', 'Rear')],
    [L('Диск', 'Disc'), `⌀${F.D} × ${F.t}`, `⌀${R.D} × ${R.t}`],
    [L('Маса на диска', 'Mass of the disc'), `${fmt(discMass('front'), 1)} kg`, `${fmt(discMass('rear'), 1)} kg`],
    [L('Бутала', 'Pistons'), `${2 * F.pistons.length} × ⌀${F.piston}`, `${2 * R.pistons.length} × ⌀${R.piston}`],
    [L('Площ от едната страна', 'Area on one side'), `${cm2(pistonArea('front'))} cm²`, `${cm2(pistonArea('rear'))} cm²`],
    [L('Радиус на натиска', 'Radius of the push'), `${F.rp} mm`, `${R.rp} mm`],
    [L(`Момент при ${bar} bar`, `Torque at ${bar} bar`), `${fmt(Math.round(brakeTorque('front', bar) / 10) * 10)} N·m`, `${fmt(Math.round(brakeTorque('rear', bar) / 10) * 10)} N·m`],
    [L('Дял при 300 km/h', 'Share at 300 km/h'), `${fmt(100 * hard.front, 0)} %`, `${fmt(100 * (1 - hard.front), 0)} %`],
  ];
  s += note('figures', table(324, 30, L('СПИРАЧНА СИЛА', 'BRAKING'), [38, 24, 24], data), { x: 324, y: 30, w: 86, h: tableH(data.length) });
  s += partsList(262, 251, rows, [8, 56, 9, 75]).svg;
  s += requirements(32, 262, [
    { t: L(`Приет коефициент на триене ${fmt(MU_PAD, 2)}; размерите на дисковете са избрани в границите на правилата.`, `Assumed coefficient of friction ${fmt(MU_PAD, 2)}; the sizes of the discs are chosen within the limits of the rules.`) },
    { t: L(`Лост на педала ${fmt(RATIO, 1)} : 1, главни помпи ⌀${PEDAL.bore} mm.`, `Pedal ratio ${fmt(RATIO, 1)} : 1, master cylinders ⌀${PEDAL.bore} mm.`) },
  ], 190);
  s += titleBlock(410, 287, { name: lt(L('Спирачки', 'Brakes')), material: '—', scale: '1:4', number: 'EL-FC-003', author: 'Mechanical Design', date: '2026', sheet: '3/3' });
  return s + sheetEnd();
}

export const brakes: DrawingDef = { id: 'brakes', title: L('Спирачки', 'Brakes'), render, notes };
