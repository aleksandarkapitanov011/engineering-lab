/** Sheet 4: the cockpit – the steering wheel from both sides, and how the driver's place lies in the survival cell. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { fmt, lt } from '../../../i18n';
import { line, note, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, balloon, hd, onView, partsList, table, tableH, vd, viewImage, type ListRow, type SheetView } from '../../superbike/drawings/kit';
import { PADDING, RECLINE, STEER, THROTTLE } from '../cockpit';
import { LOCK, TURN } from '../motion';
import { S } from '../params';
import { makeParts } from '../parts';
import { DRIVER, beltForce } from '../physics';

const ink = {};
const face: SheetView = { x: 30, y: 36, k: 0.5, spec: { ink, parts: ['steeringWheel'], dir: 'rear', centre: [440, 614, 0], w: 290, h: 180 } };
const behind: SheetView = { x: 180, y: 36, k: 0.5, spec: { ink, parts: ['steeringWheel'], dir: 'front', centre: [440, 614, 0], w: 280, h: 180 } };
const side: SheetView = {
  x: 30,
  y: 156,
  k: 0.1,
  spec: {
    ink: { ghost: ['chassis', 'headrest'] },
    parts: ['chassis', 'headrest', 'seat', 'harness', 'cockpitFloor', 'steeringWheel', 'steeringColumn', 'throttlePedal', 'heelRest', 'legPadding', 'extinguisher'],
    dir: 'right',
    centre: [620, 450, 0],
    w: 2200,
    h: 860,
  },
};

interface Item {
  part: string;
  name: ReturnType<typeof L>;
  view: SheetView;
  at: [number, number, number];
  to: [number, number];
}
const items: Item[] = [
  { part: 'steeringWheel', name: L('Волан', 'Steering wheel'), view: side, at: [425, 640, 0], to: [112, 158] },
  { part: 'steeringColumn', name: L('Кормилен вал', 'Steering column'), view: side, at: [1180, 485, 0], to: [196, 158] },
  { part: 'seat', name: L('Седалка', 'Seat'), view: side, at: [-60, 360, 0], to: [44, 240] },
  { part: 'harness', name: L('Колани', 'Safety belts'), view: side, at: [-257, 545, 0], to: [40, 160] },
  { part: 'throttlePedal', name: L('Педал за газ', 'Throttle pedal'), view: side, at: [1222, 520, 0], to: [176, 158] },
  { part: 'heelRest', name: L('Опора за петите', 'Heel rest'), view: side, at: [1110, 366, 0], to: [158, 240] },
  { part: 'legPadding', name: L('Подложки за краката', 'Leg padding'), view: side, at: [720, 470, 0], to: [134, 158] },
  { part: 'extinguisher', name: L('Пожарогасител', 'Fire extinguisher'), view: side, at: [453, 107, 0], to: [112, 240] },
  { part: 'cockpitFloor', name: L('Под на кабината', 'Cockpit floor'), view: side, at: [60, 80, 0], to: [68, 244] },
];

const notes: Record<string, DrawingNote> = {
  face: N(L('Воланът откъм пилота, М 1:2', 'The steering wheel as the driver sees it, 1:2'), L('Над екрана са лампичките, които казват кога да се смени предавката. Подредбата на бутоните е наша.', 'Above the display are the lights that tell when to change gear. The layout of the buttons is ours.')),
  behind: N(L('Воланът отзад, М 1:2', 'The steering wheel from behind, 1:2'), L('Горните две пера сменят предавките, долните две са за съединителя. В средата е пръстенът, с който воланът се сваля.', 'The two upper paddles change gear, the two lower ones work the clutch. In the middle is the ring that lets the wheel come off.')),
  side: N(L('Мястото на пилота, М 1:10', 'The driver’s place, 1:10'), L('Носещото тяло и подглавникът са само очертани. Раменете и петите са почти на една височина.', 'The survival cell and the headrest are drawn in outline only. Shoulders and heels lie at almost the same height.')),
  width: N(L('Размери на волана', 'Size of the steering wheel'), L('Избрани са така, че воланът да се завърта, без да опре в стените на кабината.', 'Chosen so that the wheel can turn without touching the walls of the cockpit.')),
  reach: N(L('От гърба до педала', 'From the back to the pedal'), L('Мярка по хоризонтала от горния край на седалката до оста на педала за газ.', 'Measured level from the upper end of the seat to the pivot of the throttle pedal.')),
  figures: N(L('Мястото на пилота в числа', 'The driver’s place in figures'), L('Ъглите и предавката са пресметнати от модела. Силата върху коланите е за приета маса на пилота.', 'The angles and the ratio are calculated from the model. The force on the belts is for an assumed mass of the driver.')),
  title: N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.')),
};

function render(): string {
  const parts = new Map(makeParts().map((p) => [p.id, p]));
  const rows: ListRow[] = items.map((it) => {
    const { meta } = parts.get(it.part)!;
    const key = `part-${it.part}`;
    notes[key] ??= N(it.name, meta.func);
    return { id: key, qty: 1, name: it.name, material: meta.material };
  });
  let s = sheetStart();
  const head = (v: SheetView, key: string, t: ReturnType<typeof L>, up = 5): string => note(key, T(v.x, v.y - up, t, { size: 3.6, cls: 'label', anchor: 'start' }), { x: v.x - 2, y: v.y - up - 6, w: 90, h: 8 });
  for (const v of [face, behind, side]) s += viewImage(v, S);
  s += head(face, 'face', L('Волан откъм пилота, М 1:2', 'Steering wheel, driver’s side, 1:2'));
  s += head(behind, 'behind', L('Волан отзад, М 1:2', 'Steering wheel from behind, 1:2'));
  s += head(side, 'side', L('Мястото на пилота, М 1:10', 'The driver’s place, 1:10'), 9);
  const [x0, y0] = onView(face, [0, 612, -STEER.width / 2]);
  const [x1] = onView(face, [0, 612, STEER.width / 2]);
  const [, low] = onView(face, [440, 610 - STEER.height / 2, 0]);
  const [, top] = onView(face, [440, 610 + STEER.height / 2, 0]);
  s += hd(x0, y0, x1, y0, low + 11, `${STEER.width}`, { note: 'width', size: 2.8 });
  s += vd(x1, top, x1, low, x1 + 8, `${STEER.height}`, { note: 'width', size: 2.8 });
  s += line((x0 + x1) / 2, top - 4, (x0 + x1) / 2, low + 4, 'center');
  const [a, ay] = onView(side, [-238, 548, 0]);
  const [b, by] = onView(side, [THROTTLE.x, THROTTLE.y, 0]);
  s += hd(a, ay, b, by, side.y + side.spec.h * side.k + 11, `${THROTTLE.x + 238}`, { note: 'reach', size: 2.8 });
  items.forEach((it, i) => (s += balloon(onView(it.view, it.at), it.to, i + 1, rows[i].id)));

  const mean = (LOCK.inner + LOCK.outer) / 2;
  const data = [
    [L('Величина', 'Quantity'), L('Стойност', 'Value')],
    [L('Волан докрай', 'Steering wheel at full lock'), `±${fmt(TURN, 0)}°`],
    [L('Предни колела докрай', 'Front wheels at full lock'), `±${fmt(mean, 1)}°`],
    [L('Предавка на кормилото', 'Steering ratio'), `${fmt(TURN / mean, 0)} : 1`],
    [L('Гръб спрямо пътя', 'Back to the road'), `${fmt(RECLINE, 0)}°`],
    [L('Подложки', 'Padding'), `${PADDING} mm`],
    [L('Колани: закрепвания', 'Belts: anchors'), '6'],
    [L('Сила при 300 km/h', 'Force at 300 km/h'), `${fmt(beltForce(300) / 1000, 1)} kN`],
  ];
  s += note('figures', table(330, 30, L('МЯСТОТО НА ПИЛОТА', 'THE DRIVER’S PLACE'), [52, 28], data), { x: 330, y: 30, w: 80, h: tableH(data.length) });
  s += partsList(262, 251, rows, [8, 56, 9, 75]).svg;
  s += requirements(32, 264, [
    { t: L(`Приета маса на пилота ${DRIVER} kg; силата върху коланите е за спиране до границата на гумите.`, `Assumed mass of the driver ${DRIVER} kg; the force on the belts is for braking at the limit of the tyres.`) },
    { t: L('Носещото тяло е мерено по модела; волан, седалка и колани са наши.', 'The survival cell is measured on the model; steering wheel, seat and belts are ours.') },
  ], 190);
  s += titleBlock(410, 287, { name: lt(L('Кабина', 'Cockpit')), material: '—', scale: '1:2', number: 'EL-FC-004', author: 'Mechanical Design', date: '2026', sheet: '4/4' });
  return s + sheetEnd();
}

export const cockpit: DrawingDef = { id: 'cockpit', title: L('Кабина', 'Cockpit'), render, notes };
