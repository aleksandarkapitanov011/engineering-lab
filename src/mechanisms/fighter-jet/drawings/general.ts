/** Sheet 2: general view at 1:100 – right side, front and top – with the main dimensions and the parts named. */
import type { DrawingDef, DrawingNote, LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { line, note, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, balloon, hd, onView, partsList, vd, viewImage, type ListRow, type SheetView } from '../../superbike/drawings/kit';
import { HEIGHT, LENGTH, MAIN_AXLE, NOSE_AXLE, S, SPAN, TRACK, WHEELBASE, X_NOSE, X_TAIL } from '../params';
import { makeParts } from '../parts';
import { SHEETS, TITLE_NOTE } from './sheet';

const k = 0.01;
const MID = (X_NOSE + X_TAIL) / 2;
const ink = { ghost: ['canopy', 'windscreen'] };
const W = 18000;

const side: SheetView = { x: 32, y: 34, k, spec: { ink, dir: 'right', centre: [MID, 2400, 0], w: W, h: 5200 } };
const front: SheetView = { x: 262, y: 34, k, spec: { ink, dir: 'front', centre: [0, 2400, 0], w: 11800, h: 5200 } };
const top: SheetView = { x: 32, y: 118, k, spec: { ink, dir: 'top', centre: [MID, 0, 0], w: W, h: 11800 } };

interface Item {
  part: string;
  name?: ReturnType<typeof L>;
  qty?: number;
  material?: ReturnType<typeof L>;
  view: SheetView;
  at: [number, number, number];
  to: [number, number];
}
const items: Item[] = [
  { part: 'fuselage', view: side, at: [10600, 2050, 0], to: [180, 40] },
  { part: 'canopy', view: side, at: [8000, 3000, 0], to: [150, 28] },
  { part: 'seat', view: side, at: [7850, 2700, 0], to: [136, 28] },
  { part: 'intakeR', name: L('Въздухозаборник', 'Intake'), qty: 2, view: side, at: [5200, 1250, 1000], to: [118, 30] },
  { part: 'nozzleR', name: L('Сопло', 'Nozzle'), qty: 2, view: side, at: [-800, 1600, 900], to: [44, 82] },
  { part: 'finR', name: L('Кил', 'Fin'), qty: 2, view: side, at: [-600, 3700, 1700], to: [84, 28] },
  { part: 'rudderR', name: L('Кормило за посока', 'Rudder'), qty: 2, view: side, at: [-1600, 3200, 1700], to: [37, 50] },
  { part: 'wingR', name: L('Крило', 'Wing'), qty: 2, view: top, at: [2300, 2000, 3300], to: [128, 230] },
  { part: 'slatR', name: L('Предкрилник', 'Slat'), qty: 2, view: top, at: [3450, 2000, 3150], to: [146, 222] },
  { part: 'flapR', name: L('Задкрилка', 'Flap'), qty: 2, view: top, at: [950, 2000, 2600], to: [84, 238] },
  { part: 'aileronR', name: L('Елерон', 'Aileron'), qty: 2, view: top, at: [600, 1950, 4100], to: [66, 238] },
  { part: 'stabR', name: L('Стабилизатор', 'Stabiliser'), qty: 2, view: top, at: [-2000, 1900, 2600], to: [40, 226] },
  { part: 'noseWheels', view: front, at: [6320, 305, 200], to: [310, 98] },
  { part: 'wheelR', name: L('Основно колело', 'Main wheel'), material: L('Лята алуминиева джанта, спирачен пакет', 'Cast aluminium rim, brake pack'), qty: 2, view: front, at: [2969, 402, 1661], to: [290, 98] },
];

const notes: Record<string, DrawingNote> = {
  views: N(L('Три изгледа', 'Three views'), L('Отдясно, отпред и отгоре, подредени по първия ъгъл на проекция (ISO 5456): изгледът отгоре е под изгледа отстрани.', 'From the right, the front and above, laid out in first-angle projection (ISO 5456): the top view lies under the side view.')),
  size: N(L('Габаритни размери', 'Overall size'), L('Дължина с приемника на въздушно налягане на носа, разпереност и височина до върха на киловете.', 'Length with the pressure probe on the nose, span, and height to the top of the fins.')),
  gear: N(L('База и колея', 'Wheelbase and track'), L('Базата е разстоянието между осите на предния и основния колесник, колеята – между основните колела. Широката колея пази самолета да не се преобърне при завой по земята.', 'The wheelbase is the distance between the nose and main axles, the track that between the main wheels. A wide track keeps the jet from tipping over in a turn on the ground.')),
  title: TITLE_NOTE,
};

function render(): string {
  const parts = new Map(makeParts().map((p) => [p.id, p]));
  const rows: ListRow[] = items.map((it) => {
    const { meta } = parts.get(it.part)!;
    const key = `part-${it.part}`;
    notes[key] ??= N(it.name ?? meta.name, meta.func);
    return { id: key, qty: it.qty ?? 1, name: it.name ?? meta.name, material: it.material ?? meta.material };
  });
  let s = sheetStart();
  for (const [v, t] of [
    [side, L('Изглед отдясно', 'Right view')],
    [front, L('Изглед отпред', 'Front view')],
    [top, L('Изглед отгоре', 'Top view')],
  ] as const) {
    s += viewImage(v, S);
    s += note('views', T(v.x, v.y - 4, t, { size: 3.6, cls: 'label', anchor: 'start' }), { x: v.x - 2, y: v.y - 10, w: 44, h: 8 });
  }
  const at = (v: SheetView, x: number, y: number, z = 0): [number, number] => onView(v, [x, y, z]);
  // Side: the ground, wheelbase and length.
  const [gx0, gy] = at(side, X_TAIL, 0);
  const [gx1] = at(side, X_NOSE, 0);
  s += line(gx0, gy, gx1, gy, 'thin');
  const [ax, ay] = at(side, MAIN_AXLE.x, MAIN_AXLE.y);
  const [bx, by] = at(side, NOSE_AXLE.x, NOSE_AXLE.y);
  s += hd(ax, ay, bx, by, gy + 7, `${WHEELBASE}`, { note: 'gear', size: 2.8 });
  s += hd(gx0, gy, gx1, gy, gy + 14, `${LENGTH}`, { note: 'size', size: 2.8 });
  // Front: track, height.
  const [cx, cy] = at(front, 0, MAIN_AXLE.y, MAIN_AXLE.z);
  const [dx, dy] = at(front, 0, MAIN_AXLE.y, -MAIN_AXLE.z);
  const [, fy] = at(front, 0, 0);
  s += line(at(front, 0, 0, SPAN / 2)[0], fy, at(front, 0, 0, -SPAN / 2)[0], fy, 'thin');
  s += hd(cx, cy, dx, dy, fy + 7, `${TRACK}`, { note: 'gear', size: 2.8 });
  const [hx, hy] = at(front, 0, HEIGHT, -1900);
  s += vd(hx, hy, hx, fy, front.x + front.spec.w * k + 5, `${HEIGHT}`, { note: 'size', size: 2.8 });
  // Top: span.
  const [sx, sy] = at(top, 0, 0, -SPAN / 2);
  const [, ty] = at(top, 0, 0, SPAN / 2);
  s += vd(sx, sy, sx, ty, top.x + W * k + 5, `${SPAN}`, { note: 'size', size: 2.8 });
  items.forEach((it, i) => (s += balloon(onView(it.view, it.at), it.to, i + 1, rows[i].id)));
  s += partsList(230, 251, rows, [10, 62, 10, 98]).svg;
  s += requirements(32, 256, [
    { t: L('Изгледите са 3D моделът в мащаб 1:100; размерите са в mm и са мерени по него.', 'The views are the 3D model at 1:100; the dimensions are in mm and measured on it.') },
    { t: L('Самолетът е показан на земята, със спуснат колесник и прибрани задкрилки.', 'The jet is shown on the ground, landing gear down and flaps up.') },
  ], 190);
  const others: [string, LText][] = [['000', L('Задвижване и хидравлика', 'Drives and hydraulics')], ['002', L('Двигател', 'Engine')], ['003', L('Основен колесник', 'Main landing gear')], ['004', L('Преден колесник', 'Nose landing gear')], ['005', L('Крило', 'Wing')]];
  s += T(262, 114, L('Други чертежи', 'Other drawings'), { size: 3, anchor: 'start', cls: 'label' });
  others.forEach(([n, t], i) => (s += T(262, 120 + i * 5, L(`EL-FJ-${n}`, `EL-FJ-${n}`), { size: 2.7, anchor: 'start' }) + T(286, 120 + i * 5, t, { size: 2.7, anchor: 'start' })));
  s += titleBlock(410, 287, { name: lt(L('Изтребител – общ вид', 'Fighter jet – general view')), material: '—', scale: '1:100', number: 'EL-FJ-001', author: 'Mechanical Design', date: '2026', sheet: `2/${SHEETS}` });
  return s + sheetEnd();
}

export const general: DrawingDef = { id: 'general', title: L('Общ вид', 'General view'), render, notes };
