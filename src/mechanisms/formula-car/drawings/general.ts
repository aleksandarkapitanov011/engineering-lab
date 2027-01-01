/** Sheet 1: general view at 1:25 – right side, front and top – with the main dimensions and the parts named. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { line, note, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, balloon, hd, onView, partsList, vd, viewImage, type ListRow, type SheetView } from '../../superbike/drawings/kit';
import { AXLES, HEIGHT, LENGTH, R_TYRE, S, WHEELBASE, WHEELS, WIDTH, X_NOSE, X_TAIL } from '../params';
import { makeParts } from '../parts';

const k = 0.04;
const MID = (X_NOSE + X_TAIL) / 2;
const ink = {};
const W = 5400;

const side: SheetView = { x: 38, y: 34, k, spec: { ink, dir: 'right', centre: [MID, 580, 0], w: W, h: 1200 } };
const front: SheetView = { x: 300, y: 34, k, spec: { ink, dir: 'front', centre: [0, 580, 0], w: 2000, h: 1200 } };
const top: SheetView = { x: 38, y: 122, k, spec: { ink, dir: 'top', centre: [MID, 0, 0], w: W, h: 2000 } };

interface Item {
  part: string;
  name?: ReturnType<typeof L>;
  qty?: number;
  view: SheetView;
  at: [number, number, number];
  to: [number, number];
}
const items: Item[] = [
  { part: 'chassis', view: side, at: [1000, 560, 0], to: [196, 28] },
  { part: 'halo', view: side, at: [300, 860, 0], to: [162, 28] },
  { part: 'engineCover', view: side, at: [-800, 900, 0], to: [110, 28] },
  { part: 'podR', name: L('Странична кутия', 'Side pod'), qty: 2, view: side, at: [-300, 450, 700], to: [136, 28] },
  { part: 'rearWing', view: side, at: [-2350, 750, 0], to: [84, 28] },
  { part: 'nose', view: top, at: [2150, 450, 0], to: [262, 150] },
  { part: 'frontWing', view: top, at: [2300, 200, -600], to: [262, 128] },
  { part: 'floor', view: top, at: [-1100, 100, 700], to: [94, 210] },
  { part: 'diffuser', view: top, at: [-2000, 250, 400], to: [58, 210] },
  { part: 'frontUpperArmR', name: L('Предни горни вилици', 'Front upper wishbones'), qty: 2, view: top, at: [1450, 420, 350], to: [182, 210] },
  { part: 'frontWheelR', name: L('Предно колело', 'Front wheel'), qty: 2, view: top, at: [1470, 600, 760], to: [214, 210] },
  { part: 'rearWheelR', name: L('Задно колело', 'Rear wheel'), qty: 2, view: top, at: [-1849, 600, 726], to: [76, 210] },
];

const notes: Record<string, DrawingNote> = {
  views: N(L('Три изгледа', 'Three views'), L('Отдясно, отпред и отгоре, подредени по първия ъгъл на проекция (ISO 5456): изгледът отгоре е под изгледа отстрани.', 'From the right, the front and above, laid out in first-angle projection (ISO 5456): the top view lies under the side view.')),
  size: N(L('Габаритни размери', 'Overall size'), L('Дължина между двете крила, широчина през задните колела и височина до камерата.', 'Length from wing to wing, width over the rear wheels, and height to the camera.')),
  base: N(L('База', 'Wheelbase'), L('Разстоянието между осите на предните и задните колела. Дълга база прави колата спокойна по правата, къса – по-лесна за завиване.', 'The distance between the front and the rear axle. A long wheelbase makes the car steady on a straight, a short one makes it easier to turn.')),
  track: N(L('Предни колела', 'Front wheels'), L('Разстояние между средите на предните гуми. Колкото е по-голямо, толкова по-малко се прехвърля натискът към външното колело в завой.', 'The distance between the middles of the front tyres. The larger it is, the less load moves to the outer wheel in a corner.')),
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
  const [ax, ay] = at(side, AXLES.rear.x, R_TYRE);
  const [bx, by] = at(side, AXLES.front.x, R_TYRE);
  s += hd(ax, ay, bx, by, gy + 7, WHEELBASE.toFixed(0), { note: 'base', size: 2.8 });
  s += hd(gx0, gy, gx1, gy, gy + 14, `${LENGTH}`, { note: 'size', size: 2.8 });
  // Front: between the tyres' middles, height.
  const [cx, cy] = at(front, 0, R_TYRE, AXLES.front.z);
  const [dx, dy] = at(front, 0, R_TYRE, -AXLES.front.z);
  const [, fy] = at(front, 0, 0);
  s += line(at(front, 0, 0, WIDTH / 2)[0], fy, at(front, 0, 0, -WIDTH / 2)[0], fy, 'thin');
  s += hd(cx, cy, dx, dy, fy + 7, `${2 * AXLES.front.z}`, { note: 'track', size: 2.8 });
  const [hx, hy] = at(front, 0, HEIGHT, 0);
  s += vd(hx, hy, hx, fy, front.x + front.spec.w * k + 5, `${HEIGHT}`, { note: 'size', size: 2.8 });
  // Top: over the rear wheels.
  const outer = AXLES.rear.z + WHEELS.rear.width / 2;
  const [sx, sy] = at(top, AXLES.rear.x, 0, -outer);
  const [, ty] = at(top, AXLES.rear.x, 0, outer);
  s += vd(sx, sy, sx, ty, top.x - 5, `${WIDTH}`, { note: 'size', size: 2.8 });
  items.forEach((it, i) => (s += balloon(onView(it.view, it.at), it.to, i + 1, rows[i].id)));
  s += partsList(262, 251, rows, [8, 48, 10, 82]).svg;
  s += requirements(32, 256, [
    { t: L('Изгледите са 3D моделът в мащаб 1:25; размерите са в mm и са мерени по него.', 'The views are the 3D model at 1:25; the dimensions are in mm and measured on it.') },
    { t: L('Джантите и ширината на гумите са по публикуваните размери за класа.', 'The rims and the width of the tyres follow the published dimensions of the class.') },
  ], 190);
  s += titleBlock(410, 287, { name: lt(L('Болид – общ вид', 'Formula car – general view')), material: '—', scale: '1:25', number: 'EL-FC-001', author: 'Mechanical Design', date: '2026', sheet: '1/4' });
  return s + sheetEnd();
}

export const general: DrawingDef = { id: 'general', title: L('Общ вид', 'General view'), render, notes };
