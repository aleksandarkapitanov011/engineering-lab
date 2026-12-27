/**
 * Assembly drawing of the bolted joint in section through the bolt axis (scale 2:1): the plates are hatched the two
 * ways, the bolt, the nut and the washers are drawn in view (ISO 128-50), with the positions and the parts list.
 */
import type { DrawingNote } from '../../../core/types';
import { leader, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, LT, moreHatches, N, notesBlock, PAPER, pd, T, vd } from '../../common/drafting';
import { BOLT, CLAMP, HOLE_D, NUT, PLATE, THREAD, TORQUE, WASHER, Y } from '../params';

const S = 2;

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(
    LT('Разрез през оста на болта', 'Section through the bolt axis'),
    LT(
      'Съединението е разрязано с равнина през оста. Плочите са щрихирани в различни посоки, за да се види, че са два детайла. Болтът, гайката и шайбите не се щрихират в надлъжен разрез (ISO 128-50) – вътре в тях няма какво да се види.',
      'The joint is cut by a plane through the axis. The plates are hatched in opposite directions to show they are two parts. The bolt, the nut and the washers are not hatched in a lengthwise section (ISO 128-50) – there is nothing inside them to show.',
    ),
  ),
  gap: N(
    LT('Хлабина в отвора', 'Clearance in the hole'),
    LT(
      'Отворът ø11 е с 1 mm по-голям от болта ø10. Болтът не опира в стената: напречните сили се предават от триенето между плочите, което предварителната сила създава.',
      'The ø11 hole is 1 mm larger than the ø10 bolt. The bolt does not bear on the side: shear forces are carried by the friction between the plates that the preload creates.',
    ),
  ),
  clamp: N(
    LT('Дължина на стягане lk = 34 mm', 'Clamp length lk = 34 mm'),
    LT(
      'Всичко, което болтът стяга: две плочи по 15 mm и две шайби по 2 mm. От нея зависят коравините на болта и на плочите, а оттам и коефициентът на натоварване Φ.',
      'Everything the bolt clamps: two 15 mm plates and two 2 mm washers. The stiffness of the bolt and of the plates – and so the load factor Φ – depend on it.',
    ),
  ),
  t15: N(LT('Дебелина на плочите', 'Plate thickness'), LT('Двете плочи са по 15 mm, от стомана S235JR.', 'Both plates are 15 mm thick, of steel S235JR.')),
  protrusion: N(
    LT('Излизане на болта след гайката', 'Bolt end past the nut'),
    LT(
      'Поне 1–2 стъпки резба трябва да излизат след гайката, за да работят всички нейни витки. Тук излизат 7,6 mm ≈ 5 стъпки.',
      'At least 1–2 pitches of thread should stick out past the nut so that all of its turns carry load. Here 7.6 mm ≈ 5 pitches stick out.',
    ),
  ),
  torque: N(
    LT('Момент на затягане', 'Tightening torque'),
    LT(
      'T = 44 N·m дава предварителна сила около 26 kN (70 % от Re в As) при μ = 0,12 в резбата и под гайката (VDI 2230). Моментът важи само за предписаното смазване.',
      'T = 44 N·m gives a preload of about 26 kN (70 % of Re in As) with μ = 0.12 in the thread and under the nut (VDI 2230). The torque holds only for the specified lubrication.',
    ),
  ),
  oil: N(
    LT('Смазване на резбата', 'Thread lubrication'),
    LT('Леко намаслена резба, както се доставя. Суха или с паста резба дава друга сила при същия момент.', 'Lightly oiled thread, as delivered. A dry thread or one with paste gives another force at the same torque.'),
  ),
  holes: N(
    LT('Отвори ISO 273', 'Holes ISO 273'),
    LT('За M10: фина серия ø10,5, средна ø11, груба ø12. Средната е обичайната за пробити отвори.', 'For M10: fine series ø10.5, medium ø11, coarse ø12. Medium is the usual choice for drilled holes.'),
  ),
  marks: N(
    LT('Белег след затягане', 'Mark after tightening'),
    LT('Линия с маркер през гайката, болта и плочата показва при оглед дали гайката се е завъртяла.', 'A marker line across the nut, the bolt and the plate shows at a glance whether the nut has turned.'),
  ),
  bom: N(
    LT('Спецификация', 'Parts list'),
    LT('Всички детайли с номерата на позициите. Стандартните изделия се купуват по означение, без чертеж.', 'Every part with its item number. Standard parts are bought by their designation, without a drawing.'),
  ),
  pos1: N(LT('Поз. 1 – горна плоча', 'Item 1 – upper plate'), LT('Собствен детайл, стомана S235JR, 90 × 60 × 15 mm с отвор ø11.', 'Own part, steel S235JR, 90 × 60 × 15 mm with a ø11 hole.')),
  pos2: N(LT('Поз. 2 – долна плоча', 'Item 2 – lower plate'), LT('Същата като горната; щрихирана в обратна посока.', 'The same as the upper one; hatched the other way.')),
  pos3: N(LT('Поз. 3 – болт', 'Item 3 – bolt'), LT('Болт ISO 4014 – M10 × 50 – 8.8 (виж лист 2).', 'Bolt ISO 4014 – M10 × 50 – 8.8 (see sheet 2).')),
  pos4: N(LT('Поз. 4 – шайби', 'Item 4 – washers'), LT('Две шайби ISO 7089 – 10 – 200 HV: под главата и под гайката.', 'Two washers ISO 7089 – 10 – 200 HV: under the head and under the nut.')),
  pos5: N(LT('Поз. 5 – гайка', 'Item 5 – nut'), LT('Гайка ISO 4032 – M10 – 8, размер под ключ 16 mm.', 'Nut ISO 4032 – M10 – 8, 16 mm across flats.')),
  title: N(
    LT('Основен надпис', 'Title block'),
    LT('Сглобен чертеж: материалът е „сглобка“, а материалите на детайлите са в спецификацията.', 'An assembly drawing: the material field says “assembly”, the parts’ materials are in the parts list.'),
  ),
};

export function assemblySvg(): string {
  const Xc = 140;
  const Ya = 112; // world y = 0 (top face of the upper plate)
  const X = (x: number): number => Xc + x * S;
  const Yw = (y: number): number => Ya - y * S;
  const rect = (x0: number, x1: number, y0: number, y1: number): [number, number][] => [
    [X(x0), Yw(y0)],
    [X(x1), Yw(y0)],
    [X(x1), Yw(y1)],
    [X(x0), Yw(y1)],
  ];
  const hatched = (pts: [number, number][], cls: string): string => path(pd(pts), cls) + polyline(pts, 'thick', true);
  const solid = (pts: [number, number][]): string => `<path class="thick" style="fill:${PAPER}" d="${pd(pts)}"/>`;
  const hw = PLATE.w / 2;
  const hr = HOLE_D / 2;

  let s = sheetStart() + moreHatches();
  let v = '';
  // The plates, cut: left and right of the hole.
  for (const [y0, y1, cls] of [
    [Y.plateTop, Y.joint, 'hatch'],
    [Y.joint, Y.plateBottom, 'hatch2'],
  ] as [number, number, string][]) {
    v += hatched(rect(-hw, -hr, y0, y1), cls) + hatched(rect(hr, hw, y0, y1), cls);
  }
  // Washers (in view).
  const wr = WASHER.D / 2;
  v += solid(rect(-wr, wr, Y.headUnder, Y.plateTop)) + solid(rect(-wr, wr, Y.plateBottom, Y.nutTop));
  // Bolt in view: head, shank, thread (major thick, minor thin, thread end thick), chamfer at the tip.
  const e2 = BOLT.head.s! / Math.cos(Math.PI / 6) / 2;
  v += solid(rect(-e2, e2, Y.headTop, Y.headUnder));
  v += line(X(-e2 / 2), Yw(Y.headTop), X(-e2 / 2), Yw(Y.headUnder)) + line(X(e2 / 2), Yw(Y.headTop), X(e2 / 2), Yw(Y.headUnder));
  const r = BOLT.d / 2;
  const r3 = THREAD.d3 / 2;
  const c = r - r3;
  v += solid([
    [X(-r), Yw(Y.headUnder)],
    [X(r), Yw(Y.headUnder)],
    [X(r), Yw(Y.tip + c)],
    [X(r3), Yw(Y.tip)],
    [X(-r3), Yw(Y.tip)],
    [X(-r), Yw(Y.tip + c)],
  ]);
  v += line(X(-r), Yw(Y.threadEnd), X(r), Yw(Y.threadEnd));
  v += line(X(-r3), Yw(Y.threadEnd), X(-r3), Yw(Y.tip), 'thin') + line(X(r3), Yw(Y.threadEnd), X(r3), Yw(Y.tip), 'thin');
  // Nut in view, over the bolt.
  const n2 = NUT.s / Math.cos(Math.PI / 6) / 2;
  v += solid(rect(-n2, n2, Y.nutTop, Y.nutBottom));
  v += line(X(-n2 / 2), Yw(Y.nutTop), X(-n2 / 2), Yw(Y.nutBottom)) + line(X(n2 / 2), Yw(Y.nutTop), X(n2 / 2), Yw(Y.nutBottom));
  s += note('view', v, { x: X(-hw), y: Yw(Y.headTop), w: PLATE.w * S, h: (Y.headTop - Y.tip) * S });
  // Axis.
  s += line(X(0), Yw(Y.headTop) - 8, X(0), Yw(Y.tip) + 8, 'center');
  // The hole, larger than the bolt: a leader to its edge in the lower plate.
  s += leader(X(-hr), Yw(-27), X(-24), Yw(Y.nutTop - 6), 'ø11', 'gap', false);

  // Dimensions.
  s += vd(X(-hw), Yw(Y.plateTop), X(-hw), Yw(Y.joint), X(-hw) - 10, '15', { note: 't15' });
  s += vd(X(-hw), Yw(Y.joint), X(-hw), Yw(Y.plateBottom), X(-hw) - 10, '15', { note: 't15' });
  s += vd(X(wr), Yw(Y.headUnder), X(wr), Yw(Y.nutTop), X(hw) + 12, `lk = ${CLAMP}`, { note: 'clamp' });
  s += vd(X(n2), Yw(Y.nutBottom), X(r3), Yw(Y.tip), X(hw) + 12, comma(Y.nutBottom - Y.tip, 1), { note: 'protrusion' });

  // Positions.
  const by = Yw(Y.headTop) - 14;
  s += balloon(1, X(-30), Yw(-7), X(-38), by);
  s += balloon(3, X(-e2 + 2), Yw(Y.headTop - 2), X(-16), by);
  s += balloon(4, X(wr - 2), Yw(Y.headUnder - 1), X(14), by);
  const bb = Yw(Y.tip) + 14;
  s += balloon(2, X(30), Yw(-24), X(38), bb);
  s += balloon(5, X(-n2 + 2), Yw(Y.nutBottom + 3), X(-16), bb);
  s += balloon(4, X(-wr + 2), Yw(Y.nutTop + 1), X(-38), bb, 'pos4');

  s += bomTable(250, 251, [
    { pos: 1, name: T('Горна плоча', 'Upper plate'), qty: 1, spec: 'S235JR' },
    { pos: 2, name: T('Долна плоча', 'Lower plate'), qty: 1, spec: 'S235JR' },
    { pos: 3, name: T('Болт M10 × 50 – 8.8', 'Bolt M10 × 50 – 8.8'), qty: 1, spec: 'ISO 4014' },
    { pos: 4, name: T('Шайба 10', 'Washer 10'), qty: 2, spec: 'ISO 7089 – 200 HV' },
    { pos: 5, name: T('Гайка M10 – 8', 'Nut M10 – 8'), qty: 1, spec: 'ISO 4032' },
  ], [10, 58, 10, 82]);
  s += notesBlock(26, 236, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Затягане с динамометричен ключ: T = ${Math.round(TORQUE)} N·m.`, `1. Tighten with a torque wrench: T = ${Math.round(TORQUE)} N·m.`), key: 'torque' },
    { t: T('2. Резбата – леко намаслена (μ ≈ 0,12).', '2. Thread lightly oiled (μ ≈ 0.12).'), key: 'oil' },
    { t: T('3. Отвори ø11 по ISO 273, средна серия.', '3. Holes ø11 to ISO 273, medium series.'), key: 'holes' },
    { t: T('4. След затягане – белег с маркер.', '4. After tightening – a marker line.'), key: 'marks' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Болтово съединение', 'Bolted joint'),
    material: T('Сглобка', 'Assembly'),
    scale: '2:1',
    number: 'MD-BJ-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('1,33 kg', '1.33 kg'),
  });
  s += text(X(0), 20, T('Разрез по оста на болта', 'Section through the bolt axis'), { size: 3.6, cls: 'label' });
  return s + sheetEnd();
}
