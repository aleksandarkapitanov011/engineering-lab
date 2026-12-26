/**
 * Sheet 2: general view of the bike at 1:10 – the 3D model seen from the right, from above, from the front
 * and from the rear – with the assemblies numbered and the main dimensions: wheelbase, overall length,
 * width and height, seat height, rake and trail. Each assembly points to its own assembly drawing.
 */
import type { DrawingNote, LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { line } from '../../../ui/svgdraw';
import { FW, F_ROLL, RAKE_DEG, RW, R_ROLL, TRAIL, WHEELBASE } from '../params';
import { MASS } from '../physics';
import { assemblySheet, type AsmView } from './assembly';
import { L, N, angleDim, hd, nb, onView, vd } from './kit';

const k = 0.1;
const GY = RW.y - R_ROLL;
/** Overall size of the model (mm): length from the rear tyre to the front tyre, width over the bars, height to the screen. */
const X0 = RW.x - R_ROLL + 40;
const X1 = FW.x + F_ROLL - 34;
const TOP = 1092;
const WIDTH = 732;
const SEAT = 893;

/** The bodywork, the engine's cases, the radiator and the covers are drawn see-through: the mechanisms show inside. */
const GHOST = ['nose', 'screen', 'sideL', 'sideR', 'belly', 'tank', 'seat', 'tail', 'fender', 'engine', 'cylinders', 'radiator', 'sprocketCover', 'chainGuard', 'chainFin', 'rearsets'];
const ink = { ghost: GHOST };
/** Its cables would only cover the mechanisms with fine lines. */
const hide = ['wiring'];

const views: AsmView[] = [
  { x: 31, y: 30, k, spec: { ink, hide, dir: 'right', centre: [702, GY + 560, 0], w: 2100, h: 1140 }, label: L('Изглед отдясно', 'Right view'), key: 'v-right', labelLeft: true },
  { x: 31, y: 179, k, spec: { ink, hide, dir: 'top', centre: [702, 0, 0], w: 2100, h: 760 }, label: L('Изглед отгоре', 'Top view'), key: 'v-top', labelLeft: true },
  { x: 252, y: 30, k, spec: { ink, hide, dir: 'front', centre: [0, GY + 560, 0], w: 760, h: 1140 }, label: L('А', 'A'), key: 'v-front' },
  { x: 333, y: 30, k, spec: { ink, hide, dir: 'rear', centre: [0, GY + 560, 0], w: 760, h: 1140 }, label: L('Б', 'B'), key: 'v-rear' },
];

const A = (bg: string, en: string, n: string): DrawingNote => N(L(bg, en), L(`Има собствен асемблиращ чертеж: ${n}.`, `It has its own assembly drawing: ${n}.`));

const notes: Record<string, DrawingNote> = {
  'v-right': N(L('Изглед отдясно', 'Right view'), L('Главният изглед: 3D моделът, гледан точно отдясно, в мащаб 1:10. Всички размери на листа са по модела.', 'The main view: the 3D model seen straight from the right, at 1:10. All dimensions on the sheet are the model’s.')),
  'v-top': N(L('Изглед отгоре', 'Top view'), L('Отгоре се вижда колко е тесен моторът при резервоара и колко широко е кормилото.', 'From above: how narrow the bike is at the tank and how wide the bars are.')),
  'v-front': N(L('Изглед А – отпред', 'View A – from the front'), L('Обтекателят и слюдата закриват водача от въздуха; двата диска и апаратите са от двете страни на колелото.', 'The fairing and the screen shield the rider from the air; the two discs and calipers sit on both sides of the wheel.')),
  'v-rear': N(L('Изглед Б – отзад', 'View B – from the rear'), L('Отзад: широката гума 200/60, вляво веригата, вдясно спирачният диск – махалото ги носи и двете.', 'From the rear: the wide 200/60 tyre, the chain on the left, the brake disc on the right – the swingarm carries both.')),
  'asm-engine': A('Двигател V4', 'V4 engine', 'EL-SB-002'),
  'asm-gearbox': A('Кутия и съединител', 'Gearbox and clutch', 'EL-SB-003'),
  'asm-rear': A('Задно окачване и верига', 'Rear suspension and chain drive', 'EL-SB-004'),
  'asm-front': A('Предница', 'Front end', 'EL-SB-005'),
  L: N(L('Междуосие', 'Wheelbase'), L('Разстоянието между осите на колелата. Късото междуосие прави мотора пъргав в завой; дългото – стабилен на права.', 'The distance between the axles. A short wheelbase makes the bike quick to turn; a long one steady in a straight line.')),
  size: N(L('Габаритни размери', 'Overall size'), L('Най-голямата дължина, ширина и височина на мотора, по модела.', 'The largest length, width and height of the bike, from the model.')),
  seat: N(L('Височина на седалката', 'Seat height'), L('От пътя до горната точка на седалката. Ниската седалка помага да стъпиш на земята; спортният мотор я държи висока, за да има място за наклона.', 'From the road to the top of the seat. A low seat helps the rider reach the ground; a sports bike keeps it high to leave room for leaning.')),
  rake: N(L('Ъгъл на вилката ε и следа t', 'Rake ε and trail t'), L(`Оста на кормилото е наклонена на ${nb(RAKE_DEG, 1)}° и среща пътя ${Math.round(TRAIL)} mm пред допира на гумата – така колелото само се изправя.`, `The steering axis is tilted by ${nb(RAKE_DEG, 1)}° and meets the road ${Math.round(TRAIL)} mm ahead of the tyre contact – so the wheel straightens itself.`)),
};

const DWG = (n: string): string => n;

export const generalSheet = assemblySheet({
  id: 'general',
  title: L('Общ вид', 'General view'),
  name: L('Пистов мотор – общ вид', 'Track bike – general view'),
  material: L('Сглобен мотор', 'Complete motorcycle'),
  number: 'EL-SB-001',
  sheet: 2,
  scale: '1:10',
  views,
  lastCol: L('Чертеж', 'Drawing'),
  listX: 240,
  listWidths: [10, 92, 10, 58],
  items: [
    { part: 'frame', material: '—', view: 0, at: [760, 780, 0], to: [166, 19] },
    { key: 'asm-engine', name: L('Двигател V4', 'V4 engine'), material: DWG('EL-SB-002'), view: 0, at: [690, 590, 0], to: [152, 164] },
    { key: 'asm-gearbox', name: L('Кутия и съединител', 'Gearbox and clutch'), material: DWG('EL-SB-003'), view: 0, at: [690, 420, 0], to: [128, 164] },
    { key: 'asm-rear', name: L('Задно окачване и верига', 'Rear suspension and chain drive'), material: DWG('EL-SB-004'), view: 0, at: [140, 470, 0], to: [90, 164] },
    { part: 'wheelR', material: DWG('EL-SB-004'), view: 0, at: [-200, 150, 0], to: [42, 164] },
    { key: 'asm-front', name: L('Предница: вилка, кормило', 'Front end: fork, bars'), material: DWG('EL-SB-005'), view: 0, at: [1245, 650, 0], to: [202, 19] },
    { part: 'wheelF', material: DWG('EL-SB-005'), view: 0, at: [1650, 150, 0], to: [220, 164] },
    { part: 'tank', material: '—', view: 0, at: [800, 980, 0], to: [130, 19] },
    { part: 'seat', material: '—', view: 0, at: [380, 900, 0], to: [94, 19] },
    { part: 'tail', material: '—', view: 0, at: [-100, 900, 0], to: [68, 19] },
    { part: 'sideR', name: L('Обтекатели', 'Fairings'), material: '—', view: 0, at: [1000, 520, 0], to: [176, 164] },
    { part: 'exhaust', material: '—', view: 0, at: [150, 380, 0], to: [66, 164] },
    { part: 'radiator', material: '—', view: 2, at: [0, 520, 100], to: [256, 130] },
  ],
  extra: (v) => {
    const [main, top] = v;
    const p = (q: [number, number, number], w = main): [number, number] => onView(w, q);
    let s = '';
    // Ground line under the main view, axles' centre lines.
    const [gxa, gya] = p([X0 - 60, GY, 0]);
    const [gxb] = p([X1 + 60, GY, 0]);
    s += line(gxa, gya, gxb, gya, 'thin');
    for (const w of [RW, FW]) {
      const [cx, cy] = p([w.x, w.y, 0]);
      s += line(cx - 5, cy, cx + 5, cy, 'center') + line(cx, cy - 5, cx, cy + 5, 'center');
    }
    // Wheelbase, length, seat and height.
    const [rx, ry] = p([RW.x, RW.y, 0]);
    const [fx, fy] = p([FW.x, FW.y, 0]);
    s += hd(rx, ry + 2, fx, fy + 2, gya + 6, `${Math.round(WHEELBASE)}`, { note: 'L', size: 2.8 });
    const [lx0] = p([X0, 0, 0]);
    const [lx1] = p([X1, 0, 0]);
    s += hd(lx0, gya, lx1, gya, gya + 12, `${Math.round(X1 - X0)}`, { note: 'size', size: 2.8 });
    const [, ty] = p([0, TOP, 0]);
    const [sx, sy] = p([420, SEAT, 0]);
    s += vd(lx1 - 30, ty, lx1, gya, lx1 + 7, `${Math.round(TOP - GY)}`, { note: 'size', size: 2.8 });
    s += vd(sx, sy, sx, gya, lx0 - 6, `${Math.round(SEAT - GY)}`, { note: 'seat', size: 2.8 });
    // Rake: the steering axis through the front axle (offset aside) and the vertical.
    const r = (RAKE_DEG * Math.PI) / 180;
    const [ax0, ay0] = p([FW.x + TRAIL, GY, 0]);
    const [ax1, ay1] = p([FW.x + TRAIL - Math.sin(r) * 1100, GY + Math.cos(r) * 1100, 0]);
    s += line(ax0, ay0, ax1, ay1, 'center') + line(ax1, ay1, ax1, ay1 - 12, 'thin');
    s += `<g data-note="rake">${angleDim(ax1, ay1, 10, -90 - RAKE_DEG, -90, `ε ${nb(RAKE_DEG, 1)}°`)}</g>`;
    // Width over the bars, in the top view.
    const [, wy0] = p([0, 0, -WIDTH / 2], top);
    const [, wy1] = p([0, 0, WIDTH / 2], top);
    const [bx] = p([1200, 0, 0], top);
    s += vd(bx, wy0, bx, wy1, top.x + top.spec.w * top.k + 3, `${WIDTH}`, { note: 'size', size: 2.8 });
    // Views A and B: arrows at the front and the rear of the main view.
    const arrow = (x: number, y: number, dir: 1 | -1, t: LText, key: string): string =>
      `<g data-note="${key}"><rect class="hit" x="${x - 9}" y="${y - 9}" width="18" height="14"/>${line(x, y, x + dir * 9, y, 'thick')}<path d="M${x} ${y}l${dir * 3.2} -1.3v2.6z" style="fill:#1d232b"/><text class="label" x="${x + dir * 5}" y="${y - 2.5}" text-anchor="middle" font-size="5">${lt(t)}</text></g>`;
    const [, ay] = p([0, 560, 0]);
    s += arrow(main.x + main.spec.w * main.k - 2, ay, 1, L('А', 'A'), 'v-front');
    s += arrow(main.x + 4, ay, -1, L('Б', 'B'), 'v-rear');
    return s;
  },
  req: [
    { t: L('Изгледите са 3D моделът в мащаб 1:10; размерите са в mm.', 'The views are the 3D model at 1:10; dimensions in mm.') },
    { t: L(`Маса с водача ${MASS} kg (приета); ъгъл на вилката ${nb(RAKE_DEG, 1)}°, следа ${Math.round(TRAIL)} mm.`, `Mass with rider ${MASS} kg (assumed); rake ${nb(RAKE_DEG, 1)}°, trail ${Math.round(TRAIL)} mm.`) },
    { t: L('Възлите с номер на чертеж са на отделни асемблиращи чертежи.', 'The assemblies with a drawing number have their own assembly drawings.') },
  ],
  reqY: 262,
  reqX: 31,
  reqW: 196,
  notes,
});
