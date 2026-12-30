/** Sheet 2: the front suspension and the steering – from the front, from above, the rockers enlarged – with the figures of its geometry. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { fmt, lt } from '../../../i18n';
import { line, note, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, balloon, hd, onView, partsList, table, tableH, vd, viewImage, type ListRow, type SheetView } from '../../superbike/drawings/kit';
import { AXLES, R_TYRE, S, WHEELS } from '../params';
import { LOCK } from '../motion';
import { makeParts } from '../parts';
import { BAR, POINTS, RACK, TRAVEL, steeringAxis, wheelRate } from '../suspension';

const P = POINTS.front;
const right = ['UpperArm', 'LowerArm', 'Pushrod', 'Rocker', 'Upright', 'Hub'].map((n) => `front${n}R`);
const middle = ['frontHeave', 'frontRollBar', 'frontRockerR', 'frontRockerL', 'frontMounts'];
const all = [...right, ...middle, 'trackRodR', 'steeringRack'];
const ink = {};
const front: SheetView = { x: 34, y: 34, k: 0.2, spec: { ink, parts: all, dir: 'front', centre: [0, 410, 330], w: 1000, h: 400 } };
const top: SheetView = { x: 34, y: 142, k: 0.1, spec: { ink, parts: [...all, 'steeringColumn'], dir: 'top', centre: [1200, 0, 330], w: 1100, h: 1000 } };
const detail: SheetView = { x: 236, y: 34, k: 0.5, spec: { ink, parts: [...middle, 'frontPushrodR', 'frontPushrodL'], dir: 'front', centre: [0, 516, 0], w: 345, h: 130 } };

interface Item {
  part: string;
  name?: ReturnType<typeof L>;
  qty?: number;
  view: SheetView;
  at: [number, number, number];
  to: [number, number];
}
const items: Item[] = [
  { part: 'frontUpperArmR', name: L('Горна вилица', 'Upper wishbone'), qty: 2, view: front, at: [1435, 485, 420], to: [128, 32] },
  { part: 'frontLowerArmR', name: L('Долна вилица', 'Lower wishbone'), qty: 2, view: front, at: [1447, 335, 460], to: [150, 108] },
  { part: 'frontPushrodR', name: L('Тласкащ прът', 'Pushrod'), qty: 2, view: front, at: [1405, 440, 375], to: [146, 32] },
  { part: 'trackRodR', name: L('Кормилен прът', 'Track rod'), qty: 2, view: top, at: [1575, 0, 380], to: [152, 168] },
  { part: 'frontUprightR', name: L('Шенкел', 'Upright'), qty: 2, view: front, at: [1450, 400, 635], to: [94, 32] },
  { part: 'frontHubR', name: L('Главина', 'Hub'), qty: 2, view: front, at: [1470, 342, 760], to: [38, 112] },
  { part: 'frontRockerR', name: L('Кобилица с торсионна пружина', 'Rocker with torsion spring'), qty: 2, view: detail, at: [1384, 505, 118], to: [246, 112] },
  { part: 'frontHeave', view: detail, at: [1421, 550, 10], to: [330, 28] },
  { part: 'frontRollBar', view: detail, at: [1540, 538, -20], to: [372, 112] },
  { part: 'steeringRack', view: top, at: [1585, 0, 40], to: [152, 150] },
  { part: 'steeringColumn', view: top, at: [1000, 0, 0], to: [40, 236] },
];

const notes: Record<string, DrawingNote> = {
  views: N(L('Изгледи', 'Views'), L('Отпред и отгоре е показана дясната страна; лявата е нейно огледало. Колелото е само очертано, а спирачният барабан и въздуховодите са пропуснати.', 'The front and top views show the right side; the left one is its mirror image. The wheel is only outlined; brake drum and ducts are left out.')),
  detail: N(L('Кобилици, М 1:2', 'Rockers, 1:2'), L('Прътът завърта кобилицата около торсионната пружина. Общият елемент е между двете кобилици, а щангата е зад него.', 'The pushrod turns the rocker about the torsion spring. The heave element stands between the two rockers, and the anti-roll bar behind it.')),
  joints: N(L('Шарнири на шенкела', 'Ball joints of the upright'), L('Колелото завива около правата през двата шарнира. Височината между тях поема наклоняващия момент от гумата.', 'The wheel is steered about the line through the two joints. The height between them takes the tilting moment of the tyre.')),
  wheel: N(L('Колело', 'Wheel'), L('Средата на гумата до средата на колата е половината от разстоянието между двете предни колела.', 'From the middle of the tyre to the middle of the car: half the distance between the two front wheels.')),
  figures: N(L('Геометрия', 'Geometry'), L('Пресметната от местата на шарнирите; коравината следва от приетия размер на торсионната пружина и важи без общия елемент и без гумата.', 'Calculated from the places of the joints; the rate follows from the assumed size of the torsion spring, without the heave element and the tyre.')),
  title: N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.')),
};

function render(): string {
  const parts = new Map(makeParts().map((p) => [p.id, p]));
  const rows: ListRow[] = items.map((it) => {
    const { meta } = parts.get(it.part)!;
    const key = `part-${it.part}`;
    notes[key] ??= N(it.name ?? meta.name, meta.func);
    return { id: key, qty: it.qty ?? 1, name: it.name ?? meta.name, material: meta.material };
  });
  let s = sheetStart();
  const head = (v: SheetView, key: string, t: ReturnType<typeof L>): string => note(key, T(v.x, v.y - 4, t, { size: 3.6, cls: 'label', anchor: 'start' }), { x: v.x - 2, y: v.y - 10, w: 60, h: 8 });
  for (const v of [front, top, detail]) s += viewImage(v, S);
  s += head(front, 'views', L('Изглед отпред, М 1:5', 'Front view, 1:5'));
  s += head(top, 'views', L('Изглед отгоре, М 1:10', 'Top view, 1:10'));
  s += head(detail, 'detail', L('Кобилици, М 1:2', 'Rockers, 1:2'));
  const at = (v: SheetView, x: number, y: number, z: number): [number, number] => onView(v, [x, y, z]);
  // The middle of the car and of the wheel; the tyre's inner side, thin.
  const { z } = AXLES.front;
  const [mx, my] = at(front, 0, 600, 0);
  const [, low] = at(front, 0, 215, 0);
  s += line(mx, my, mx, low + 3, 'center');
  const [wx, wy] = at(front, 0, R_TYRE, z);
  s += line(wx, at(front, 0, 600, z)[1], wx, low + 3, 'center') + line(wx - 12, wy, wx + 34, wy, 'center');
  const inner = z - WHEELS.front.mount / 2;
  const [tx, t0] = at(front, 0, 600, inner);
  s += line(tx, t0, tx, low, 'thin');
  s += hd(mx, low, wx, low, low + 9, `${z}`, { note: 'wheel', size: 2.8 });
  const [ux, uy] = at(front, ...P.upperBall);
  const [lx, ly] = at(front, ...P.lowerBall);
  s += vd(ux, uy, lx, ly, wx - 19, `${P.upperBall[1] - P.lowerBall[1]}`, { note: 'joints', size: 2.8 });
  items.forEach((it, i) => (s += balloon(onView(it.view, it.at), it.to, i + 1, rows[i].id)));

  const axis = steeringAxis();
  const deg = (r: number): string => `${fmt((r * 180) / Math.PI, 1)}°`;
  const data = [
    [L('Величина', 'Quantity'), L('Стойност', 'Value')],
    [L('Ход на колелото нагоре / надолу', 'Wheel travel up / down'), `${TRAVEL.up} / ${TRAVEL.down} mm`],
    [L('Надлъжен наклон на оста', 'Caster'), deg(axis.caster)],
    [L('Напречен наклон на оста', 'Steering axis inclination'), deg(axis.inclination)],
    [L('Ход на рейката', 'Travel of the rack'), `±${RACK} mm`],
    [L('Завиване на колелата', 'Steering angle'), `${fmt(LOCK.inner, 1)}°`],
    [L('Торсионна пружина', 'Torsion spring'), `⌀${BAR.d} × ${BAR.l} mm`],
    [L('Коравина при колелото', 'Rate at the wheel'), `${fmt(Math.round(wheelRate('front') / 10) * 10)} N/mm`],
  ];
  s += note('figures', table(163, 176, L('ГЕОМЕТРИЯ', 'GEOMETRY'), [58, 32], data), { x: 163, y: 176, w: 90, h: tableH(data.length) });
  s += partsList(262, 251, rows, [8, 56, 9, 75]).svg;
  s += requirements(32, 256, [
    { t: L('Местата на носачите са мерени по 3D модела; шарнирите, кобилиците и пружините са проектирани тук.', 'The places of the arms are measured on the 3D model; joints, rockers and springs are designed here.') },
    { t: L('Размерът на торсионната пружина е приет; стойностите в таблицата са пресметнати.', 'The size of the torsion spring is assumed; the values in the table are calculated.') },
  ], 190);
  s += titleBlock(410, 287, { name: lt(L('Предно окачване', 'Front suspension')), material: '—', scale: '1:5', number: 'EL-FC-002', author: 'Mechanical Design', date: '2026', sheet: '2/2' });
  return s + sheetEnd();
}

export const frontSuspension: DrawingDef = { id: 'front-suspension', title: L('Предно окачване', 'Front suspension'), render, notes };
