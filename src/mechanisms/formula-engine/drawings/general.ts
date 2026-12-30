/** Sheet 1: the engine from the right, the front and above at 1:5, with the places of its studs and the published limits it keeps. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { fmt } from '../../../i18n';
import { line, note, sheetEnd, sheetStart } from '../../../ui/svgdraw';
import { L, N, hd, onView, table, tableH, vd, viewImage, type SheetView } from '../../superbike/drawings/kit';
import { BORE, FACE, RATIO, S, TURBO, VOLUME } from '../params';
import { TITLE, heading, numbered, title, type Item, type P2 } from './kit';

const k = 0.2;
const ink = {};
const side: SheetView = { x: 38, y: 27, k, spec: { ink, dir: 'right', centre: [-95, 194, 0], w: 1010, h: 590 } };
const front: SheetView = { x: 268, y: 27, k, spec: { ink, dir: 'front', centre: [0, 194, 0], w: 680, h: 590 } };
const top: SheetView = { x: 38, y: 154, k, spec: { ink, dir: 'top', centre: [-95, 0, 0], w: 1010, h: 650 } };
/** Studs to the car in front (height, to either side of the middle). */
export const STUDS: P2[] = [[-62, 222], [180, 300], [350, 150]];

const s = (x: number, y: number, z: number): P2 => onView(side, [x, y, z]);
const f = (x: number, y: number, z: number): P2 => onView(front, [x, y, z]);
const t = (x: number, y: number, z: number): P2 => onView(top, [x, y, z]);
const items: Item[] = [
  { part: 'sump', at: s(-140, -80, 80), to: [60, 134] },
  { part: 'camCoverR', name: L('Капак на разпределителните валове', 'Cam cover'), qty: 2, at: t(150, 200, 200), to: [222, 270] },
  { part: 'plenum', at: s(-10, 300, 144), to: [66, 32] },
  { part: 'compressorHousing', at: s(-245, 390, 60), to: [98, 22] },
  { part: 'turbineHousing', at: s(-430, 390, 60), to: [48, 34] },
  { part: 'exhaustR', name: L('Изпускателен колектор', 'Exhaust manifold'), qty: 2, at: s(-168, 68, 200), to: [60, 116] },
  { part: 'tailPipe', at: t(-560, 330, 0), to: [44, 178] },
  { part: 'machineHousing', at: f(100, -10, -190), to: [402, 134] },
  { part: 'oilTank', at: t(330, 200, 40), to: [230, 164] },
  { part: 'mounts', at: f(240, 180, 298), to: [276, 62] },
];
const notes: Record<string, DrawingNote> = {
  views: N(L('Три изгледа', 'Three views'), L('Отдясно, отпред и отгоре, подредени по първия ъгъл на проекция (ISO 5456). Предната част на колата е надясно.', 'From the right, the front and above, laid out in first-angle projection (ISO 5456). The front of the car is to the right.')),
  faces: N(L('Между двете опори', 'Between the two mounting faces'), L('Точно 480 mm за всички двигатели от този клас: така двигателят може да се смени с друг, без да се променя колата.', 'Exactly 480 mm for every engine of this class: one engine can replace another without a change to the car.')),
  turbo: N(L('Височина на турбокомпресора', 'Height of the turbocharger'), L('Валът му лежи над коляновия вал, успоредно на него, зад двигателя.', 'Its shaft lies over the crankshaft, parallel to it, behind the engine.')),
  studs: N(L('Места на шпилките', 'Places of the studs'), L('Шест шпилки M12 отпред, четири отзад. Двигателят няма рама: през тях минават всички сили от задните колела. Две от местата отпред се различават от публикуваните, защото подът на нашата кола е по-дебел.', 'Six M12 studs in front, four behind. The engine has no frame: all the forces from the rear wheels pass through them. The front places differ from the published ones because the floor of our car is thicker.')),
  limits: N(L('Нашият двигател и границите', 'Our engine and the limits'), L('Границите са от публикуван технически правилник; останалите размери са проектирани тук.', 'The limits come from published technical regulations; the other sizes are designed here.')),
  title: TITLE,
};

function render(): string {
  let o = sheetStart();
  for (const v of [side, front, top]) o += viewImage(v, S);
  o += heading('views', 34, 18, L('Изглед отдясно, М 1:5', 'Right view, 1:5')) + heading('views', 268, 18, L('Изглед отпред, М 1:5', 'Front view, 1:5')) + heading('views', 34, 158, L('Изглед отгоре, М 1:5', 'Top view, 1:5'));
  const [a, b] = [s(-FACE, -98, 0), s(FACE, -98, 0)];
  o += hd(...a, ...b, 149, `${2 * FACE}`, { note: 'faces', size: 2.8 });
  // The crankshaft's and the turbocharger's lines.
  o += line(...s(-590, 0, 0), ...s(400, 0, 0), 'center') + line(...s(-590, TURBO.y, 0), ...s(-190, TURBO.y, 0), 'center');
  o += vd(...s(-590, TURBO.y, 0), ...s(-590, 0, 0), 34, `${TURBO.y}`, { note: 'turbo', size: 2.8 });
  o += line(...f(0, 490, 0), ...f(0, -100, 0), 'center') + line(...f(0, 0, 335), ...f(0, 0, -335), 'center') + line(...t(-590, 0, 0), ...t(400, 0, 0), 'center');
  const z = STUDS[1][1];
  o += hd(...f(0, 180, z), ...f(0, 180, -z), 149, `${2 * z}`, { note: 'studs', size: 2.8 });
  const data = [
    [L('Величина', 'Quantity'), L('Нашият', 'Ours'), L('Граница', 'Limit')],
    [L('Цилиндри, ъгъл на V', 'Cylinders, angle of the V'), '6, 90°', '6, 90°'],
    [L('Диаметър на цилиндъра', 'Bore'), `${BORE} mm`, '80 mm'],
    [L('Работен обем', 'Displacement'), `${fmt(VOLUME, 1)} cm³`, '≤ 1600 cm³'],
    [L('Степен на сгъстяване', 'Compression ratio'), `${RATIO}`, '≤ 16'],
    [L('Обороти на турбината', 'Turbine speed'), '150 000', '≤ 150 000 min⁻¹'],
    [L('Електрическа машина', 'Electric machine'), '350 kW', '≤ 350 kW'],
  ];
  o += note('limits', table(344, 199, L('ДАННИ', 'DATA'), [27, 19, 19], data), { x: 344, y: 199, w: 65, h: tableH(data.length) });
  o += numbered(items, notes, 244, 250.5, [7, 43, 7, 40]);
  return o + title(L('Двигател – общ вид', 'Engine – general view'), '1:5', 1) + sheetEnd();
}
export const general: DrawingDef = { id: 'general', title: L('Общ вид', 'General view'), render, notes };
