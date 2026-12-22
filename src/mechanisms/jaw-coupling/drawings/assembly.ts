/**
 * Assembly drawing of the jaw coupling (scale 1:1): a lengthwise section through the axis and the keys. The plane
 * cuts a jaw of hub A at the top and a jaw of hub B at the bottom, so the two jaws are seen reaching past each
 * other; the hubs and the ring of the spider are cut and hatched, the shafts, the keys and the set screws are in
 * view (ISO 128-50). The ends of the motor and the pump and the guard are thin phantom outlines. With the parts
 * list and the alignment requirements.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { ALLOW, BORE, COUPLING, GUARD, KEY_MOTOR, KEY_PUMP, SET_SCREW, SPIDER, X } from '../params';

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(
    LT('Надлъжен разрез през оста', 'Lengthwise section through the axis'),
    LT(
      'Равнината реже гърбица на главина A отгоре и гърбица на главина B отдолу – виждат се двете гърбици, които минават една покрай друга. Главините и пръстенът на звездата са щрихирани; валовете, шпонките и винтовете не се щрихират (ISO 128-50).',
      'The plane cuts a jaw of hub A at the top and a jaw of hub B at the bottom – the two jaws are seen reaching past each other. The hubs and the ring of the spider are hatched; the shafts, keys and screws are not (ISO 128-50).',
    ),
  ),
  jaws: N(
    LT('Гърбиците минават една покрай друга', 'The jaws reach past each other'),
    LT(`Всяка гърбица е дълга ${COUPLING.E - COUPLING.s} mm и спира на ${COUPLING.s} mm от другата главина. Застъпването им е ${2 * (COUPLING.E - COUPLING.s) - COUPLING.E} mm – това е дължината, по която натискат краката на звездата.`, `Each jaw is ${COUPLING.E - COUPLING.s} mm long and stops ${COUPLING.s} mm short of the other hub. They overlap by ${2 * (COUPLING.E - COUPLING.s) - COUPLING.E} mm – the length over which they press the spider legs.`),
  ),
  spider: N(
    LT('Звезда – щрихирана по друг начин', 'Spider – hatched differently'),
    LT('Неметалните материали се щрихират различно от металите. В разреза се вижда пръстенът в средата; краката са между гърбиците, извън равнината.', 'Non-metallic materials are hatched unlike metals. The section shows the ring in the middle; the legs are between the jaws, out of the plane.'),
  ),
  gapE: N(
    LT(`Разстояние E = ${COUPLING.E} mm`, `Distance E = ${COUPLING.E} mm`),
    LT('Между челата на двете главини. При монтажа се мери с шублер на три места по обиколката – разликата между тях показва ъгловата несъосност.', 'Between the faces of the two hubs. When fitting it is measured with a caliper at three places round the circumference – the difference between them shows the angular misalignment.'),
  ),
  gapS: N(
    LT(`Хлабина s = ${COUPLING.s} mm`, `Gap s = ${COUPLING.s} mm`),
    LT('Гърбицата не опира в другата главина: звездата може да се свива и разминаването по оста не натоварва лагерите.', 'A jaw does not bear on the other hub: the spider can give and an axial offset does not load the bearings.'),
  ),
  overall: N(
    LT('Обща дължина', 'Overall length'),
    LT('Две главини по 45 mm и разстоянието E между тях. Определя колко трябва да са раздалечени краищата на валовете.', 'Two hubs of 45 mm and the distance E between them. It sets how far apart the shaft ends must be.'),
  ),
  fitA: N(LT('ø38 H7/k6', 'ø38 H7/k6'), LT('Преходна сглобка: главината сяда без луфт, но се сваля с изтегляч. Моментът минава през шпонката, не през сглобката.', 'A transition fit: the hub sits without play but comes off with a puller. The torque goes through the key, not through the fit.')),
  fitB: N(LT('ø32 H7/k6', 'ø32 H7/k6'), LT('Същата сглобка на вала на помпата.', 'The same fit on the pump shaft.')),
  od: N(LT(`ø${COUPLING.D}`, `ø${COUPLING.D}`), LT('Външният диаметър на главините и гърбиците. По него се слага линийката при центриране.', 'The outside diameter of the hubs and the jaws. A straightedge is laid on it when lining up.')),
  ends: N(
    LT('Краищата на валовете', 'The shaft ends'),
    LT('Спират 2 mm преди челото на главината – така гърбиците и звездата имат място и валовете не се допират.', 'They stop 2 mm short of the hub face – so the jaws and the spider have room and the shafts do not touch.'),
  ),
  machines: N(LT('Двигател и помпа – тънка линия', 'Motor and pump – thin lines'), LT('Съседните части се чертаят с тънка линия: те не са част от сглобката, само показват къде стои тя.', 'Adjacent parts are drawn with thin lines: they are not part of the assembly, they only show where it sits.')),
  guard: N(LT('Предпазител', 'Guard'), LT('Показан с прекъсната линия: покрива съединителя с 22 mm от всяка страна.', 'Shown dashed: it covers the coupling with 22 mm on each side.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Главините, звездата, шпонките и винтовете. Главините и звездата се поръчват по размер на съединителя и отвор.', 'The hubs, the spider, the keys and the screws. The hubs and the spider are ordered by coupling size and bore.')),
  pos1: N(LT('Поз. 1 – главина A', 'Item 1 – hub A'), LT(`Отвор ø${BORE.motor} H7 с канал за шпонка ${KEY_MOTOR.b}, три гърбици (лист 2).`, `Bore ø${BORE.motor} H7 with a keyway for a ${KEY_MOTOR.b} key, three jaws (sheet 2).`)),
  pos2: N(LT('Поз. 2 – главина B', 'Item 2 – hub B'), LT(`Отвор ø${BORE.pump} H7, иначе като главина A.`, `Bore ø${BORE.pump} H7, otherwise like hub A.`)),
  pos3: N(LT('Поз. 3 – звезда', 'Item 3 – spider'), LT(`Полиуретан ${SPIDER.shore} Shore A, шест крака.`, `Polyurethane ${SPIDER.shore} Shore A, six legs.`)),
  pos4: N(LT('Поз. 4 – шпонка на двигателя', 'Item 4 – motor key'), LT(`Шпонка A ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L} по DIN 6885-1.`, `Key A ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L} to DIN 6885-1.`)),
  pos5: N(LT('Поз. 5 – шпонка на помпата', 'Item 5 – pump key'), LT(`Шпонка A ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L} по DIN 6885-1.`, `Key A ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L} to DIN 6885-1.`)),
  pos6: N(LT('Поз. 6 – винтове M8', 'Item 6 – set screws M8'), LT('Винт с вътрешен шестостен и плосък край по ISO 4026, по един над всяка шпонка.', 'Hexagon socket set screw with a flat point to ISO 4026, one over each key.')),
  align: N(
    LT('Центриране', 'Alignment'),
    LT(`Съединителят поема до ${ALLOW.radial} mm и ${ALLOW.angularDeg}°, но при монтажа се цели около една четвърт от това: износването и топлинното удължение на машините изяждат останалото.`, `The coupling takes up to ${ALLOW.radial} mm and ${ALLOW.angularDeg}°, but fitting aims at about a quarter of that: wear and the thermal growth of the machines eat the rest.`),
  ),
  heat: N(LT('Загряване на главините', 'Warming the hubs'), LT('До около 80 °C, без звездата вътре – полиуретанът не търпи повече от 80 °C.', 'To about 80 °C, without the spider inside – polyurethane stands no more than 80 °C.')),
  screws: N(LT('Затягане на винтовете', 'Tightening the screws'), LT(`${SET_SCREW.torque} N·m с течен фиксатор: винтът натиска шпонката и пази главината от изместване по оста.`, `${SET_SCREW.torque} N·m with liquid thread locker: the screw presses on the key and keeps the hub from moving along the shaft.`)),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:1, лист 1 от 3.', 'An assembly drawing at 1:1, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  const Xd = (x: number): number => 200 + x;
  const Ya = 100;
  const Y = (r: number): number => Ya - r;
  const P = (list: [number, number][]): [number, number][] => list.map(([x, r]) => [Xd(x), Y(r)]);
  const cut = (list: [number, number][], hatch: string): string => path(pd(P(list)), hatch) + polyline(P(list), 'thick', true);
  const R = COUPLING.D / 2;
  const ra = BORE.motor / 2;
  const rb = BORE.pump / 2;
  const ri = COUPLING.jawRi;
  let s = sheetStart() + moreHatches();
  let sec = '';
  for (const sg of [1, -1]) {
    // Hub A: body with its bore (the keyway at the top), its jaw at the top only.
    const kA = sg > 0 ? ra + KEY_MOTOR.t2 : ra;
    const kB = sg > 0 ? rb + KEY_PUMP.t2 : rb;
    sec += cut(sg > 0
      ? [[X.hubA0, R], [X.hubA1, R], [X.jawA, R], [X.jawA, ri], [X.hubA1, ri], [X.hubA1, kA], [X.hubA0, kA]]
      : [[X.hubA0, -R], [X.hubA1, -R], [X.hubA1, -kA], [X.hubA0, -kA]], 'hatch');
    // Hub B: its jaw at the bottom only.
    sec += cut(sg < 0
      ? [[X.hubB1, -R], [X.hubB0, -R], [X.jawB, -R], [X.jawB, -ri], [X.hubB0, -ri], [X.hubB0, -kB], [X.hubB1, -kB]]
      : [[X.hubB1, R], [X.hubB0, R], [X.hubB0, kB], [X.hubB1, kB]], 'hatch2');
    // The ring of the spider.
    sec += cut([[-8, sg * SPIDER.ringRo], [8, sg * SPIDER.ringRo], [8, sg * SPIDER.ringRi], [-8, sg * SPIDER.ringRi]], 'hatch3');
  }
  // The legs beyond the plane, seen between the jaws: their outline in thin lines.
  for (const sg of [1, -1]) sec += polyline(P([[X.spider0, sg * ri], [X.spider1, sg * ri]]), 'thin');
  s += note('view', sec, { x: Xd(X.hubA0), y: Y(R), w: X.hubB1 - X.hubA0, h: 2 * R });
  s += note('jaws', '', { x: Xd(X.hubA1), y: Y(R), w: COUPLING.E, h: R - ri });
  s += note('spider', '', { x: Xd(-8), y: Y(SPIDER.ringRo), w: 16, h: SPIDER.ringRo - SPIDER.ringRi });

  // Shafts and keys in view.
  let sh = '';
  sh += polyline(P([[-120, ra], [X.motorShaftEnd, ra], [X.motorShaftEnd, -ra], [-120, -ra]]), 'thick');
  sh += polyline(P([[X.motorShoulder, 24], [X.motorShoulder, ra]]), 'thick') + polyline(P([[X.motorShoulder, -24], [X.motorShoulder, -ra]]), 'thick');
  sh += polyline(P([[110, rb], [X.pumpShaftEnd, rb], [X.pumpShaftEnd, -rb], [110, -rb]]), 'thick');
  sh += polyline(P([[X.pumpStep, rb], [X.pumpStep, 20], [110, 20]]), 'thick') + polyline(P([[X.pumpStep, -rb], [X.pumpStep, -20], [110, -20]]), 'thick');
  const key = (xc: number, d: number, k: { t1: number; h: number; L: number }): string =>
    polyline(P([[xc - k.L / 2, d / 2 - k.t1], [xc + k.L / 2, d / 2 - k.t1], [xc + k.L / 2, d / 2 - k.t1 + k.h], [xc - k.L / 2, d / 2 - k.t1 + k.h]]), 'thick', true);
  sh += key(X.keyA, BORE.motor, KEY_MOTOR) + key(X.keyB, BORE.pump, KEY_PUMP);
  // Set screws over the keys.
  for (const [xs, top] of [[X.keyA - 6, ra + KEY_MOTOR.t2], [X.keyB + 6, rb + KEY_PUMP.t2]] as [number, number][])
    sh += polyline(P([[xs - SET_SCREW.d / 2, R], [xs + SET_SCREW.d / 2, R], [xs + SET_SCREW.d / 2, top], [xs - SET_SCREW.d / 2, top]]), 'thick', true);
  s += note('ends', sh, { x: Xd(-30), y: Y(ra), w: 60, h: 2 * ra });
  s += line(Xd(-125), Ya, Xd(115), Ya, 'center');

  // The motor and the pump faces, and the guard: thin and dashed outlines.
  let mc = polyline(P([[X.motorShoulder, 46], [X.motorShoulder - 10, 46], [X.motorShoulder - 12, 60], [-125, 70]]), 'thin');
  mc += polyline(P([[X.motorShoulder, -46], [X.motorShoulder - 10, -46], [X.motorShoulder - 12, -60], [-125, -70]]), 'thin');
  mc += polyline(P([[X.pumpStep, 30], [85, 30], [85, 55], [115, 55]]), 'thin') + polyline(P([[X.pumpStep, -30], [85, -30], [85, -55], [115, -55]]), 'thin');
  mc += text(Xd(-112), Y(78), T('двигател', 'motor'), { size: 3 }) + text(Xd(100), Y(63), T('помпа', 'pump'), { size: 3 });
  s += note('machines', mc, { x: Xd(-125), y: Y(80), w: 30, h: 160 });
  s += note('guard', polyline(P([[GUARD.x0, -GUARD.R - 4], [GUARD.x0, GUARD.R], [GUARD.x1, GUARD.R], [GUARD.x1, -GUARD.R - 4]]), 'hidden-line'), { x: Xd(GUARD.x0), y: Y(GUARD.R) - 2, w: GUARD.x1 - GUARD.x0, h: 6 });

  // Dimensions.
  s += hd(Xd(X.hubA1), Y(R), Xd(X.hubB0), Y(R), Y(R) - 10, String(COUPLING.E), { note: 'gapE' });
  s += hd(Xd(X.jawA), Y(R), Xd(X.hubB0), Y(R), Y(R) - 4, String(COUPLING.s), { note: 'gapS', size: 3 });
  s += hd(Xd(X.hubA0), Y(R), Xd(X.hubA1), Y(R), Y(R) - 10, String(COUPLING.hubL));
  s += hd(Xd(X.hubB0), Y(R), Xd(X.hubB1), Y(R), Y(R) - 10, String(COUPLING.hubL));
  s += hd(Xd(X.hubA0), Y(R), Xd(X.hubB1), Y(R), Y(R) - 19, String(X.hubB1 - X.hubA0), { note: 'overall' });
  s += vd(Xd(X.hubA0 + 6), Y(ra), Xd(X.hubA0 + 6), Y(-ra), Xd(X.hubA0 + 6), `ø${BORE.motor} H7/k6`, { note: 'fitA', size: 3 });
  s += vd(Xd(X.hubB1 - 6), Y(rb), Xd(X.hubB1 - 6), Y(-rb), Xd(X.hubB1 - 6), `ø${BORE.pump} H7/k6`, { note: 'fitB', size: 3 });
  s += vd(Xd(X.hubB1), Y(R), Xd(X.hubB1), Y(-R), Xd(X.hubB1) + 12, `ø${COUPLING.D}`, { note: 'od', size: 3 });

  // Positions.
  s += balloon(1, Xd(X.hubA0 + 10), Y(R - 6), Xd(X.hubA0 - 10), Y(R) - 14);
  s += balloon(2, Xd(X.hubB1 - 10), Y(-R + 6), Xd(X.hubB1 + 10), Y(-R) + 14);
  s += balloon(3, Xd(4), Y(-SPIDER.ringRi - 2), Xd(10), Y(-R) + 16);
  s += balloon(4, Xd(X.keyA - 12), Y(ra + 1), Xd(X.hubA0 - 16), Y(ra + 12));
  s += balloon(5, Xd(X.keyB + 10), Y(rb + 1), Xd(X.keyB + 34), Y(R) + 2);
  s += balloon(6, Xd(X.keyA - 6), Y(R - 2), Xd(X.keyA - 18), Y(R) - 26);

  s += bomTable(230, 251, [
    { pos: 1, name: T(`Главина A ø${BORE.motor}`, `Hub A ø${BORE.motor}`), qty: 1, spec: 'C45' },
    { pos: 2, name: T(`Главина B ø${BORE.pump}`, `Hub B ø${BORE.pump}`), qty: 1, spec: 'C45' },
    { pos: 3, name: T('Звезда 92 Shore A', 'Spider 92 Shore A'), qty: 1, spec: 'PU' },
    { pos: 4, name: T(`Шпонка A ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L}`, `Key A ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L}`), qty: 1, spec: 'DIN 6885-1' },
    { pos: 5, name: T(`Шпонка A ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L}`, `Key A ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L}`), qty: 1, spec: 'DIN 6885-1' },
    { pos: 6, name: T('Винт M8 × 10', 'Set screw M8 × 10'), qty: 2, spec: 'ISO 4026 – 45H' },
  ], [10, 66, 10, 94]);
  s += notesBlock(26, 222, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Главините – загрети до 80 °C, без удари.', '1. The hubs – warmed to 80 °C, no blows.'), key: 'heat' },
    { t: T(`2. Винтове M8 – ${SET_SCREW.torque} N·m с фиксатор.`, `2. Set screws M8 – ${SET_SCREW.torque} N·m with thread locker.`), key: 'screws' },
    { t: T('3. Центриране: радиално ≤ 0,05 mm, ъглово ≤ 0,2°.', '3. Alignment: radial ≤ 0.05 mm, angular ≤ 0.2°.'), key: 'align' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Гърбичен съединител', 'Jaw coupling'),
    material: T('Сглобка', 'Assembly'),
    scale: '1:1',
    number: 'MD-JC-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('3,2 kg', '3.2 kg'),
  });
  return s + sheetEnd();
}
