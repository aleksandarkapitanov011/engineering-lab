/**
 * Detail drawing of the bearing housing (scale 1:1): a lengthwise section with the two bearing bores ø80 H7, the
 * relief between them and the foot, the common datum axis A–B of the bores, their cylindricity and the axial
 * runout of the shoulders, the axis height from the base, and the end view with the tapped holes of the covers.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, leader, line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { datum, fcf } from '../../../ui/gdt';
import { hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { COVER, HOUSING, SPAN, Z } from '../params';

export const housingNotes: Record<string, DrawingNote> = {
  section: N(LT('Надлъжен разрез', 'Lengthwise section'), LT('Разрязан през оста; виждат се двата отвора, облекчението между тях и стената с основата.', 'Cut through the axis; it shows the two bores, the relief between them and the web with the base.')),
  bore: N(
    LT('ø80 H7 – лагерни отвори', 'ø80 H7 – bearing bores'),
    LT('Свободна сглобка за външните пръстени: от 0 до +0,030 mm. Двата отвора се обработват с едно установяване и един инструмент, за да лежат на една ос.', 'A clearance fit for the outer rings: 0 to +0.030 mm. Both bores are machined in one setting with one tool so that they lie on one axis.'),
  ),
  relief: N(LT('Облекчение ø70', 'Relief ø70'), LT('Между лагерите отворът е по-малък: така остават рамена за външните пръстени, а обработката на точния ø80 е само там, където трябва.', 'Between the bearings the bore is smaller: that leaves shoulders for the outer rings, and the exact ø80 is machined only where it is needed.')),
  shoulders: N(
    LT(`Рамена през ${Z.collar1 - Z.collar0} mm`, `Shoulders ${Z.collar1 - Z.collar0} mm apart`),
    LT('Разстоянието между рамената решава къде седят лагерите. То е дадено директно, за да не се натрупват грешки.', 'The distance between the shoulders decides where the bearings sit. It is given directly so that errors do not pile up.'),
  ),
  depth: N(LT('Дълбочина на отворите', 'Depth of the bores'), LT('22 mm: ширината на лагера 18 и издатината на капака 4.', '22 mm: the bearing width 18 and the cover spigot 4.')),
  len: N(LT('Обща дължина', 'Overall length'), LT('Между челата, на които лягат капаците.', 'Between the faces the covers seat on.')),
  axisH: N(LT(`Височина на оста ${HOUSING.axisH} ±0,05`, `Axis height ${HOUSING.axisH} ±0.05`), LT('Мери се от опорната повърхнина на основата. Трябва да съвпада с оста на съединителя и двигателя.', 'Measured from the seating face of the base. It must match the axis of the coupling and the motor.')),
  coax: N(
    LT('Съосност на отворите', 'Coaxiality of the bores'),
    LT('Оста на всеки отвор лежи в цилиндър ø0,02 около общата ос A–B. Разминаването накланя лагерите – ролковият лагер търпи само около 0,001 rad.', 'The axis of each bore lies in a ø0.02 cylinder round the common axis A–B. A misalignment tilts the bearings – the roller bearing takes only about 0.001 rad.'),
  ),
  ra: N(LT('Ra 1,6 в отворите', 'Ra 1.6 in the bores'), LT('Фино разстъргване. Останалите обработени повърхнини Ra 6,3, леярските – необработени.', 'Fine boring. The other machined faces Ra 6.3, the cast ones left as cast.')),
  base: N(LT('Основа', 'Base'), LT('Опорната повърхнина е обработена и равна до 0,05 mm, за да не се изкриви корпусът при затягане на болтовете.', 'The seating face is machined flat to 0.05 mm so that the housing does not distort when its bolts are tightened.')),
  endView: N(LT('Изглед отляво', 'View from the left'), LT('Челото на капак A с четирите резбови отвора M8 и основата отдолу.', 'The face for cover A with the four tapped holes M8 and the base underneath.')),
  holes: N(LT('4 × M8 на ø96', '4 × M8 on ø96'), LT('Резбови отвори за болтовете на капака, дълбочина 16 mm, завъртени на 45°, за да не попадат над основата.', 'Tapped holes for the cover screws, 16 mm deep, turned by 45° so that none sits over the base.')),
  nipple: N(LT('Гресьорки M8 × 1', 'Grease nipples M8 × 1'), LT('По една над всеки лагер; каналът води грестта право в лагера.', 'One over each bearing; the drilling leads the grease straight into the bearing.')),
  mat: N(LT('Материал EN-GJL-250', 'Material EN-GJL-250'), LT('Сив чугун: гаси вибрациите, лесно се обработва и не е скъп.', 'Grey cast iron: damps vibration, is easy to machine and not expensive.')),
  age: N(LT('Стареене на отливката', 'Ageing the casting'), LT('Преди обработката – за да се освободят напреженията от леенето и корпусът да не се изкриви по-късно.', 'Before machining – to release the casting stresses so that the housing does not warp later.')),
  iso2768: N(LT('Общи допуски ISO 2768-m', 'General tolerances ISO 2768-m'), LT('За размерите без допуск, напр. ±0,3 mm за 120…400 mm.', 'For the sizes without a tolerance, e.g. ±0.3 mm for 120…400 mm.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Детайлен чертеж в мащаб 1:1, лист 2 от 3.', 'A detail drawing at 1:1, sheet 2 of 3.')),
};

export function housingSvg(): string {
  const { R, z0, z1, axisH, baseT, baseW } = HOUSING;
  const rb = HOUSING.bore / 2;
  const rr = HOUSING.relief / 2;
  const X = (z: number): number => 100 + z;
  const Ya = 92;
  const Y = (r: number): number => Ya - r;
  const pts = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [X(z), Y(r)]);
  const cut = (list: [number, number][]): string => path(pd(pts(list)), 'hatch2') + polyline(pts(list), 'thick', true);
  let s = sheetStart() + moreHatches();
  let sec = cut([[z0, R], [z1, R], [z1, rb], [Z.collar1, rb], [Z.collar1, rr], [Z.collar0, rr], [Z.collar0, rb], [z0, rb]]);
  sec += cut([[z0, -rb], [Z.collar0, -rb], [Z.collar0, -rr], [Z.collar1, -rr], [Z.collar1, -rb], [z1, -rb], [z1, -R], [z1 - 8, -R], [z1 - 8, -axisH], [z0 + 8, -axisH], [z0 + 8, -R], [z0, -R]]);
  // The edges of the bores and the relief seen beyond the cut (far half), and the grease drillings.
  for (const sg of [1, -1]) sec += line(X(Z.collar0), Y(sg * rr), X(Z.collar0), Y(sg * rb), 'thin') + line(X(Z.collar1), Y(sg * rr), X(Z.collar1), Y(sg * rb), 'thin');
  for (const zc of [Z.bearingA, Z.bearingB]) sec += line(X(zc - 2.5), Y(R), X(zc - 2.5), Y(rb), 'hidden-line') + line(X(zc + 2.5), Y(R), X(zc + 2.5), Y(rb), 'hidden-line');
  s += note('section', sec, { x: X(z0), y: Y(R), w: z1 - z0, h: R + axisH });
  s += note('nipple', text(X(Z.bearingA), Y(R) - 3, 'M8×1', { size: 2.8 }) + text(X(Z.bearingB), Y(R) - 3, 'M8×1', { size: 2.8 }), { x: X(Z.bearingA) - 8, y: Y(R) - 8, w: SPAN + 16, h: 6 });
  s += line(X(z0) - 8, Ya, X(z1) + 8, Ya, 'center');

  // Sizes: the bores and the relief, the depths, the shoulders, the overall length, the axis height.
  s += vd(X(z0 + 11), Y(rb), X(z0 + 11), Y(-rb), X(z0 + 11), 'ø80 H7', { note: 'bore', size: 3 });
  s += vd(X(z1 - 11), Y(rb), X(z1 - 11), Y(-rb), X(z1 - 11), 'ø80 H7', { note: 'bore', size: 3 });
  s += vd(X(SPAN / 2), Y(rr), X(SPAN / 2), Y(-rr), X(SPAN / 2), 'ø70', { note: 'relief', size: 3 });
  s += vd(X(z1), Y(R), X(z1), Y(-R), X(z1) + 12, 'ø112', { size: 3 });
  s += hd(X(z0), Y(R), X(Z.collar0), Y(rb), Y(R) - 8, String(Z.collar0 - z0), { note: 'depth' });
  s += hd(X(Z.collar1), Y(rb), X(z1), Y(R), Y(R) - 8, String(z1 - Z.collar1), { note: 'depth' });
  s += hd(X(Z.collar0), Y(rb), X(Z.collar1), Y(rb), Y(R) - 8, String(Z.collar1 - Z.collar0), { note: 'shoulders' });
  s += hd(X(z0), Y(R), X(z1), Y(R), Y(R) - 17, String(z1 - z0), { note: 'len' });
  s += vd(X(z0), Ya, X(z0 + 8), Y(-axisH), X(z0) - 10, `${axisH}`, { note: 'axisH', tol: ['+0,05', '−0,05'] });
  s += roughness(X(z0 + 3), Y(rb), '1,6', 'ra', true);
  s += roughness(X(z1 - 8), Y(rb), '1,6', 'ra', true);
  // Datums on the two bores, the coaxiality, the cylindricity and the runout of the shoulders.
  s += datum(X(z0 + 4), Y(-rb), 'A', 'up', 6, 'datum');
  s += datum(X(z1 - 4), Y(-rb), 'B', 'up', 6, 'datum');
  s += fcf(X(z1) + 22, Y(-rb) - 2, 'coax', 'ø0,02', ['A–B'], { to: [X(z1 - 2), Y(-rb)], from: 'left', note: 'coax' });
  s += fcf(X(z1) + 22, Y(rb) - 16, 'cyl', '0,008', [], { to: [X(z1 - 6), Y(rb)], from: 'left', knee: [X(z1) + 8, Y(rb) - 12], note: 'cyl' });
  s += fcf(28, 44, 'runout', '0,02', ['A–B'], { to: [X(Z.collar0), Y((rr + rb) / 2)], from: 'right', knee: [X(z0) - 4, 48], note: 'axrunout' });
  s += note('base', text(X(SPAN / 2), Y(-axisH) + 8, T('обработено, равнинност 0,05', 'machined, flatness 0.05'), { size: 2.8 }), {
    x: X(z0 + 8),
    y: Y(-axisH) + 3,
    w: z1 - z0 - 16,
    h: 10,
  });

  // End view from the left at 1:1: the face for cover A, the tapped holes, the base.
  const cx = 318;
  const cy = Ya;
  let ev = circle(cx, cy, R) + circle(cx, cy, rb);
  ev += polyline([[cx - 30, cy + 46], [cx - 30, cy + axisH - baseT], [cx - baseW / 2, cy + axisH - baseT], [cx - baseW / 2, cy + axisH], [cx + baseW / 2, cy + axisH], [cx + baseW / 2, cy + axisH - baseT], [cx + 30, cy + axisH - baseT], [cx + 30, cy + 46]]);
  ev += `<circle class="center" fill="none" cx="${cx}" cy="${cy}" r="${COVER.boltPcd / 2}"/>`;
  let hl = '';
  for (let i = 0; i < COVER.bolts; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const hx = cx + (COVER.boltPcd / 2) * Math.cos(a);
    const hy = cy + (COVER.boltPcd / 2) * Math.sin(a);
    hl += circle(hx, hy, 3.4, 'thick') + `<path class="thin" fill="none" d="M${hx + 4} ${hy}A4 4 0 1 1 ${hx} ${hy - 4}"/>`;
  }
  ev += line(cx - R - 6, cy, cx + R + 6, cy, 'center') + line(cx, cy - R - 6, cx, cy + axisH + 4, 'center');
  s += note('endView', ev, { x: cx - baseW / 2, y: cy - R, w: baseW, h: R + axisH });
  const hx = cx + (COVER.boltPcd / 2) * Math.SQRT1_2;
  const hy = cy - (COVER.boltPcd / 2) * Math.SQRT1_2;
  s += note('holes', hl + leader(hx + 2.4, hy - 2.4, hx + 16, hy - 20, '4 × M8 – 16'), { x: cx - R, y: hy - 27, w: 2 * R + 30, h: 2 * R + 27 });
  s += text(cx, cy - R - 14, T('Изглед отляво', 'View from the left'), { size: 3.6 });

  s += notesBlock(26, 222, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. EN-GJL-250.', '1. EN-GJL-250.'), key: 'mat' },
    { t: T('2. Отливката – стареене преди обработката.', '2. The casting – aged before machining.'), key: 'age' },
    { t: T('3. Общи допуски ISO 2768-m.', '3. General tolerances ISO 2768-m.'), key: 'iso2768' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Лагерен корпус', 'Bearing housing'),
    material: 'EN-GJL-250',
    scale: '1:1',
    number: 'MD-BU-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('5,2 kg', '5.2 kg'),
  });
  return s + sheetEnd();
}
