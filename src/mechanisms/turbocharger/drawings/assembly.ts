/** Assembly drawing of the turbocharger: the section through the shaft at full size with the parts list, and the view from the compressor side. */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, sheetEnd, sheetStart, text, titleBlock, view3d } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, T, vd } from '../../common/drafting';
import { BUSH, COMP, CORE, CWHEEL, LIMIT, SHAFT, THRUST, TURB, TWHEEL } from '../params';
import { sectionPen } from './section';

const pos = (title: [string, string], body: [string, string]): DrawingNote => N(LT(...title), LT(...body));
export const assemblyNotes: Record<string, DrawingNote> = {
  section: pos(['Разрез A–A през вала', 'Section A–A through the shaft'], ['Вертикална равнина през оста. Валът, гайката и лопатките не се разрязват – по правило. Лопатките са завъртени в равнината на чертежа.', 'A vertical plane through the axis. The shaft, the nut and the blades are not cut – by convention. The blades are turned into the plane of the drawing.']),
  view: pos(['Изглед от компресора', 'View from the compressor'], ['Въздухът влиза през големия отвор отпред. Валът се върти по часовника, гледан оттук.', 'The air comes in through the large opening in front. Seen from here the shaft turns clockwise.']),
  oilIn: pos(['Вход за масло', 'Oil inlet'], ['Маслото от двигателя идва под налягане и стига по каналите до втулките и осевия лагер.', 'The engine’s oil comes in under pressure and reaches the bushes and the thrust bearing through the channels.']),
  oilOut: pos(['Изход за масло', 'Oil outlet'], ['Маслото изтича само, затова отворът е голям и винаги сочи надолу.', 'The oil runs out by itself, so the opening is large and always points down.']),
  cwheel: pos([`ø${CWHEEL.d2}`, `ø${CWHEEL.d2}`], [`Външен диаметър на компресорното колело. Хлабината до корпуса е ${comma(COMP.gap, 1)} mm.`, `Outside diameter of the compressor wheel. The gap to the housing is ${COMP.gap} mm.`]),
  twheel: pos([`ø${TWHEEL.d2}`, `ø${TWHEEL.d2}`], [`Външен диаметър на турбинното колело. Хлабината до корпуса е ${comma(TURB.gap, 2)} mm, малко повече, защото колелото се нагрява и расте.`, `Outside diameter of the turbine wheel. The gap to the housing is ${TURB.gap} mm, a little more, because the wheel grows as it heats up.`]),
  span: pos(['Разстояние между втулките', 'Distance between the bushes'], ['Двете колела висят извън лагерите. Колкото по-раздалечени са втулките, толкова по-спокойно върви валът.', 'Both wheels hang outside the bearings. The further apart the bushes, the steadier the shaft runs.']),
  length: pos(['Обща дължина', 'Overall length'], ['По оста на вала, от изхода на турбината до входа на компресора.', 'Along the shaft, from the outlet of the turbine to the inlet of the compressor.']),
  play: pos(['Хлабини на вала', 'Play of the shaft'], ['Проверяват се с индикатор при спрян двигател. По-голяма надлъжна хлабина значи износен осев лагер.', 'Checked with a dial gauge at standstill. More play along the shaft means a worn thrust bearing.']),
  speed: pos(['Допустими обороти', 'Speed limit'], ['Над тях колелото на компресора може да се пръсне от собствената си тежест.', 'Above it the compressor wheel can burst under its own mass.']),
  units: pos(['Размери', 'Dimensions'], ['Представителен уред с наши размери в обичайните пропорции; външната форма на корпусите е по модел на друг автор, посочен в „Лицензи“.', 'A representative unit with our own sizes in the usual proportions; the outside of the housings follows a model by another author, named under “Licences”.']),
  bom: pos(['Спецификация', 'Parts list'], ['Всички части с техния брой и материал.', 'All the parts with their number and material.']),
  title: pos(['Основен надпис', 'Title block'], ['Сборен чертеж в мащаб 1:1, лист 1 от 3.', 'An assembly drawing at 1:1, sheet 1 of 3.']),
  ...Object.fromEntries((
    [
      [['Лагерен корпус', 'Bearing housing'], ['Чугунен. Горе влиза маслото, долу излиза, отстрани са отворите за вода.', 'Cast iron. Oil in on top, out below, the ports for water at the sides.']],
      [['Вал с турбинно колело', 'Shaft with turbine wheel'], ['Колелото е заварено към вала и двете се балансират заедно.', 'The wheel is welded to the shaft and the two are balanced together.']],
      [['Компресорно колело', 'Compressor wheel'], ['Фрезовано от едно парче. Държи се само от гайката – без шпонка.', 'Milled from one piece. Held by the nut alone – no key.']],
      [['Корпус на компресора', 'Compressor housing'], ['Охлювът му се разширява и превръща скоростта на въздуха в налягане.', 'Its scroll widens and turns the speed of the air into pressure.']],
      [['Корпус на турбината', 'Turbine housing'], ['Охлювът му се стеснява и ускорява газа към колелото.', 'Its scroll narrows and speeds up the gas towards the wheel.']],
      [['Задна плоча', 'Back plate'], ['Затваря компресора отзад и държи уплътнението.', 'Closes the compressor at the back and holds the seal.']],
      [['Плаваща втулка', 'Floating bush'], [`Два маслени слоя: ${comma(BUSH.gapIn, 2)} mm към вала и ${comma(BUSH.gapOut, 2)} mm към корпуса (по диаметъра).`, `Two films of oil: ${BUSH.gapIn} mm at the shaft and ${BUSH.gapOut} mm at the housing (on the diameter).`]],
      [['Осигурителен пръстен', 'Snap ring'], ['По един от двете страни на всяка втулка.', 'One on each side of every bush.']],
      [['Осев лагер', 'Thrust bearing'], ['Стои неподвижно между двете въртящи се опори.', 'Stands still between the two turning collars.']],
      [['Опорна втулка и шайба', 'Thrust collar and washer'], ['Въртят се с вала и опират в осевия лагер от двете му страни.', 'Turn with the shaft and meet the thrust bearing from both sides.']],
      [['Уплътнителен пръстен', 'Sealing ring'], ['Разрязан пръстен като буталните. Малко газ винаги минава – той не е пълно уплътнение.', 'A split ring like those of a piston. A little gas always passes – it is not a full seal.']],
      [['Топлинен щит', 'Heat shield'], ['Тънка ламарина между колелото и лагерния корпус.', 'Thin sheet between the wheel and the bearing housing.']],
      [['Скоба с V-профил', 'V-band clamp'], ['Един болт стяга целия турбинен корпус.', 'One bolt holds the whole turbine housing.']],
      [['Гайка на вала', 'Shaft nut'], ['С лява резба, за да не се развива при ускоряване.', 'Left-hand thread, so that it does not come loose as the shaft speeds up.']],
      [['Задвижка на клапана', 'Wastegate actuator'], ['Мембрана с пружина, свързана с маркуч към налягането на компресора.', 'A diaphragm with a spring, joined by a hose to the boost.']],
      [['Клапан с пръчка', 'Wastegate with its rod'], ['Стои зад турбинния корпус и в тези изгледи не се вижда.', 'Sits behind the turbine housing and is hidden in these views.']],
      [['Маркуч', 'Hose'], ['Води налягането до задвижката.', 'Takes the pressure to the actuator.']],
      [['Болт M5', 'Bolt M5'], ['Шест болта държат компресорния корпус.', 'Six bolts hold the compressor housing.']],
      [['Винт M5 със скрита глава', 'Countersunk screw M5'], ['Четири винта държат задната плоча.', 'Four screws hold the back plate.']],
    ] as [[string, string], [string, string]][]
  ).map(([a, b], i) => [`pos${i + 1}`, pos(a, b)])),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const X = (z: number): number => 126 + z;
  const Y = (y: number): number => 104 - y;
  const pen = sectionPen(X, Y);
  const sec = pen.cast('turbineHousing', 'hatch') + pen.cast('bearingHousing', 'hatch2') + pen.cast('compressorHousing', 'hatch') + pen.cast('backPlate', 'hatch3') + pen.shield() + pen.clamp() + pen.shaft() + pen.inside() + pen.compressorWheel('hatch') + pen.nut();
  s += note('section', sec, { x: X(-94), y: Y(68), w: 170, h: 146 });
  s += line(X(-99), Y(0), X(82), Y(0), 'center');
  s += text(X(-9), 23, T('Разрез A–A (1:1)', 'Section A–A (1:1)'), { size: 3.8, cls: 'label' });
  // Oil in and out.
  const flow = (y0: number, y1: number): string => `<path d="M${X(CORE.oilZ)} ${Y(y0)}V${Y(y1)}" style="fill:none;stroke:#b8860b;stroke-width:0.9"/>${arrowHead(X(CORE.oilZ), Y(y1), Math.PI / 2, 3.4)}`;
  s += note('oilIn', flow(62, 47) + text(X(CORE.oilZ) - 3, Y(58), T('масло', 'oil'), { size: 3, anchor: 'end' }), { x: X(-22), y: Y(64), w: 24, h: 18 });
  s += note('oilOut', flow(-47, -62) + text(X(CORE.oilZ) - 3, Y(-60), T('масло', 'oil'), { size: 3, anchor: 'end' }), { x: X(-22), y: Y(-45), w: 24, h: 18 });
  // Sizes.
  const mid = (z: number): number => z + BUSH.B / 2;
  s += hd(X(-93.2), Y(-62), X(COMP.housing.top), Y(-66), Y(-93), comma(COMP.housing.top + 93.2, 0), { note: 'length' });
  s += hd(X(mid(BUSH.rear)), Y(-7), X(mid(BUSH.front)), Y(-7), Y(-84), comma(BUSH.front - BUSH.rear, 1), { note: 'span' });
  s += vd(X(CWHEEL.z1), Y(CWHEEL.r2), X(CWHEEL.z1), Y(-CWHEEL.r2), X(88), `ø${CWHEEL.d2}`, { note: 'cwheel', at: 0.35 });
  s += vd(X(TWHEEL.z1), Y(TWHEEL.r2), X(TWHEEL.z1), Y(-TWHEEL.r2), X(-98), `ø${TWHEEL.d2}`, { note: 'twheel', at: 0.35 });
  // Balloons.
  const [top, low] = [31, 184];
  const b = (n: number, z: number, y: number, bz: number, by: number): string => balloon(n, X(z), Y(y), X(bz), by);
  s += b(5, -70, 41, -88, top + 4) + b(13, -20, 37, -50, top) + b(12, SHIELD_Z, 26.4, -32, top) + b(1, 4, 31, 5, top) + b(9, THRUST.z0 + 1.2, 9, 15.5, top) + b(6, 13, 42, 26, top) + b(4, 60, 34, 80, top + 14);
  s += b(2, -50, -5, -76, low) + b(11, -27.2, -6.4, -47, low) + b(7, BUSH.rear + 2.5, -5.8, -33, low) + b(8, BUSH.front - 0.5, -6.3, 3, low) + b(10, THRUST.z1 + 0.8, -8.4, 20, low) + b(3, 24, -13, 41, low) + b(14, CWHEEL.nose + 3, -3, 62, low);

  // From the compressor side.
  const k = 0.5;
  const c: [number, number] = [-17, -17];
  const [vx, vy, w, h] = [262, 13, 176, 182];
  const V = (x: number, y: number): [number, number] => [vx + (x - c[0] + w / 2) * k, vy + (h / 2 - (y - c[1])) * k];
  s += note('view', view3d(vx, vy, k, { dir: 'right', centre: [c[0], c[1], 0], w, h, ink: {} }, 1), { x: vx, y: vy, w: w * k, h: h * k });
  s += text(vx - 18, vy + 82, T('Изглед (1:2)', 'View (1:2)'), { size: 3.6, cls: 'label' });
  const [x0, y0] = V(0, 0);
  s += line(x0 - 44, y0, x0 + 38, y0, 'center') + line(x0, y0 - 38, x0, y0 + 36, 'center');
  const v = (n: number, x: number, y: number, bx: number, by: number): string => balloon(n, ...V(x, y), bx, by);
  s += v(15, -88, 5, 248, 36) + v(17, -46, -12, 248, 62) + v(18, COMP.ears[3][0], COMP.ears[3][1], 368, 26) + v(4, 40, -20, 368, 60);

  s += notesBlock(28, 214, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Надлъжна хлабина на вала до 0,1 mm, напречна до 0,5 mm при колелото.', '1. Play along the shaft up to 0.1 mm, sideways up to 0.5 mm at the wheel.'), key: 'play' },
    { t: T(`2. Най-много ${LIMIT.rpm / 1000} 000 min⁻¹.`, `2. No more than ${LIMIT.rpm / 1000} 000 min⁻¹.`), key: 'speed' },
    { t: T('3. Преди първо пускане лагерите се пълнят с масло.', '3. The bearings are filled with oil before the first start.'), key: 'oilIn' },
    { t: T('4. Размерите са представителни.', '4. The sizes are representative.'), key: 'units' },
  ], 176);

  const iron = T('Чугун', 'Cast iron');
  const steel = T('Легирана стомана', 'Alloy steel');
  const rows: [string, string, number, string][] = [
    ['Лагерен корпус', 'Bearing housing', 1, iron],
    ['Вал с турбинно колело', 'Shaft with turbine wheel', 1, T('Ni сплав / стомана', 'Ni alloy / steel')],
    ['Компресорно колело', 'Compressor wheel', 1, T('Al сплав, фрезовано', 'Al alloy, milled')],
    ['Корпус на компресора', 'Compressor housing', 1, T('Al сплав, лята', 'Al alloy, cast')],
    ['Корпус на турбината', 'Turbine housing', 1, T('Топлоустойчив чугун', 'Heat-resistant iron')],
    ['Задна плоча с пръстен', 'Back plate with O-ring', 1, T('Al сплав / гума', 'Al alloy / rubber')],
    ['Плаваща втулка', 'Floating bush', 2, `${T('Бронз', 'Bronze')} ${BUSH.d}×${BUSH.D}×${BUSH.B}`],
    ['Осигурителен пръстен', 'Snap ring', 4, T('Пружинна стомана', 'Spring steel')],
    ['Осев лагер', 'Thrust bearing', 1, T('Бронз', 'Bronze')],
    ['Опорна втулка и шайба', 'Thrust collar and washer', 1, steel],
    ['Уплътнителен пръстен', 'Sealing ring', 2, steel],
    ['Топлинен щит', 'Heat shield', 1, T('Неръждаема', 'Stainless')],
    ['Скоба с V-профил', 'V-band clamp', 1, T('Неръждаема', 'Stainless')],
    ['Гайка, лява резба', 'Nut, left-hand', 1, `M${comma(SHAFT.neck, 1)}×0,5`],
    ['Задвижка на клапана', 'Wastegate actuator', 1, '—'],
    ['Клапан с пръчка', 'Wastegate with its rod', 1, T('Топлоустойчив чугун', 'Heat-resistant iron')],
    ['Маркуч', 'Hose', 1, T('Гума', 'Rubber')],
    ['Болт M5', 'Bolt M5', 6, 'ISO 4762 – 8.8'],
    ['Винт M5', 'Screw M5', 4, 'ISO 10642 – 10.9'],
  ];
  s += bomTable(230, 251, rows.map(([bg, en, qty, spec], i) => ({ pos: i + 1, name: T(bg, en), qty, spec })));
  s += titleBlock(410, 287, { name: T('Турбокомпресор', 'Turbocharger'), material: '—', scale: '1:1 (1:2)', number: 'MD-TC-001', author: 'Mechanical Design', date: '2026', sheet: '1/3', mass: '—' });
  return s + sheetEnd();
}
const SHIELD_Z = -33;
