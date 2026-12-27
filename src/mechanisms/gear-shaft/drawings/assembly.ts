/**
 * Assembly drawing of the shaft on two bearings (scale 1:1): a lengthwise section through the axis and the keys –
 * the pedestals, their caps, the gear, the sleeve and the retaining ring cut, the shaft and the keys in view
 * (ISO 128-50), the bearings simplified (ISO 8826-1), the gear teeth unhatched (ISO 2203) – and the cross-section
 * A–A through the gear and its key, with the parts list.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { A, BEARING, CIRCLIP, COUPLING_KEY, DIA, GEAR, GEAR_D, GEAR_KEY, PEDESTAL, SLEEVE, SPAN, Z } from '../params';

const TIP_D = GEAR_D + 2 * GEAR.m;
const ROOT_D = GEAR_D - 2.5 * GEAR.m;

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(
    LT('Надлъжен разрез през оста', 'Lengthwise section through the axis'),
    LT(
      'Опорите, капаците, колелото, втулката и пръстенът са разрязани и щрихирани. Валът и шпонките не се щрихират в надлъжен разрез (ISO 128-50). Зъбите на колелото също не се щрихират – вижда се връхната линия, а делителната е тънка щрих-пунктирна (ISO 2203).',
      'The pedestals, the caps, the gear, the sleeve and the ring are cut and hatched. The shaft and the keys are not hatched in a lengthwise section (ISO 128-50). The gear teeth are not hatched either – the tip line shows, and the pitch line is thin chain (ISO 2203).',
    ),
  ),
  bearing: N(LT('Опростени лагери', 'Simplified bearings'), LT('По ISO 8826-1 търкалящият лагер се рисува като правоъгълник с изправен кръст.', 'By ISO 8826-1 a rolling bearing is drawn as a rectangle with an upright cross.')),
  span: N(
    LT(`Разстояние между лагерите ${SPAN} mm`, `Span between the bearings ${SPAN} mm`),
    LT('Колкото по-късо е, толкова по-малък е огъващият момент и по-корав е валът. Мери се между средите на лагерите – там е точката на реакцията.', 'The shorter it is, the smaller the bending moment and the stiffer the shaft. It is measured between the middles of the bearings – where the reactions act.'),
  ),
  a: N(LT(`Колелото на ${A} mm от лагер A`, `The gear ${A} mm from bearing A`), LT('Близо до лагер A: моментът под колелото е по-малък, отколкото по средата, но A носи две трети от силата.', 'Close to bearing A: the moment under the gear is smaller than in the middle, but A carries two thirds of the force.')),
  fitGear: N(
    LT('ø40 H7/k6 – колело на вала', 'ø40 H7/k6 – gear on the shaft'),
    LT('Преходна сглобка: колелото е центрирано без хлабина. Моментът минава през шпонката, не през сглобката.', 'A transition fit: the gear is centred with no play. The torque goes through the key, not through the fit.'),
  ),
  fitBearing: N(
    LT('ø35 k6 – вътрешен пръстен', 'ø35 k6 – inner ring'),
    LT('Вътрешният пръстен се върти спрямо товара – сяда с лек натяг (k6), за да не се превърта по вала.', 'The inner ring turns relative to the load – it sits with a light interference (k6) so that it does not creep on the shaft.'),
  ),
  fitHousing: N(
    LT('ø72 H7 – гнездо в опората', 'ø72 H7 – seat in the pedestal'),
    LT('Външният пръстен стои спрямо товара – свободна сглобка H7. В плаващата опора B той може да се плъзга по оста.', 'The outer ring stands still relative to the load – a free H7 fit. In the floating support B it can slide along the axis.'),
  ),
  tip: N(LT(`ø${TIP_D} – връх на зъбите`, `ø${TIP_D} – tip of the teeth`), LT('da = d + 2·m = 81 + 6 = 87 mm.', 'da = d + 2·m = 81 + 6 = 87 mm.')),
  axisH: N(LT(`Височина на оста ${PEDESTAL.axisH} mm`, `Axis height ${PEDESTAL.axisH} mm`), LT('От опорната повърхнина на основата до оста на вала.', 'From the seating face of the base to the shaft axis.')),
  locating: N(
    LT('Неподвижна и плаваща опора', 'Locating and floating supports'),
    LT('Лагер A е затворен от двете страни в гнездото – той държи вала по оста. Лагер B има по 2 mm свободно място отстрани – валът се удължава свободно при загряване.', 'Bearing A is shut in on both sides in its seat – it holds the shaft axially. Bearing B has 2 mm free on each side – the shaft grows freely as it warms up.'),
  ),
  sectionAA: N(
    LT('Сечение A–A', 'Section A–A'),
    LT('Напречно сечение през колелото и шпонката 12 × 8. Отгоре над шпонката има хлабина: тя носи със страните си.', 'A cross-section through the gear and the 12 × 8 key. There is a gap above the key: it bears with its sides.'),
  ),
  cut: N(LT('Следа на сечението', 'Cutting plane'), LT('Тук минава равнината на сечение A–A; стрелките сочат посоката на гледане.', 'The plane of section A–A passes here; the arrows show the direction of viewing.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Всички детайли с номерата на позициите. Стандартните изделия (лагери, шпонки, пръстен) се купуват по означение.', 'Every part with its item number. Standard parts (bearings, keys, the ring) are bought by their designation.')),
  pos1: N(LT('Поз. 1 – лагерна опора', 'Item 1 – pedestal'), LT('Долна половина на разглобяема опора, сив чугун EN-GJL-250; две еднакви.', 'The lower half of a split pedestal, grey cast iron EN-GJL-250; two of them.')),
  pos2: N(LT('Поз. 2 – капак', 'Item 2 – cap'), LT('Горна половина, стегната с два болта M10. Обработва се заедно с долната.', 'The upper half, clamped by two M10 bolts. It is machined together with the lower half.')),
  pos3: N(LT('Поз. 3 – лагер 6207', 'Item 3 – bearing 6207'), LT('Сачмен лагер 35 × 72 × 17 по ISO 15; два.', 'Ball bearing 35 × 72 × 17 to ISO 15; two of them.')),
  pos4: N(LT('Поз. 4 – вал', 'Item 4 – shaft'), LT('Собствен детайл, C45 подобрена (виж лист 2).', 'Own part, C45 quenched and tempered (see sheet 2).')),
  pos5: N(LT('Поз. 5 – зъбно колело', 'Item 5 – gear'), LT('m 3, z 27, b 30, отвор ø40 H7 с канал 12 JS9.', 'm 3, z 27, b 30, bore ø40 H7 with a 12 JS9 keyway.')),
  pos6: N(LT('Поз. 6 – шпонка на колелото', 'Item 6 – gear key'), LT('Призматична шпонка B 12 × 8 × 24 по DIN 6885-1.', 'Parallel key B 12 × 8 × 24 to DIN 6885-1.')),
  pos7: N(LT('Поз. 7 – втулка', 'Item 7 – sleeve'), LT(`Дистанционна втулка ø48 × ø40 × ${comma(SLEEVE.length, 1)}, S235JR.`, `Spacer sleeve ø48 × ø40 × ${SLEEVE.length.toFixed(1)}, S235JR.`)),
  pos8: N(LT('Поз. 8 – осигурителен пръстен', 'Item 8 – retaining ring'), LT('DIN 471 – 35 × 1,5 в канал ø33.', 'DIN 471 – 35 × 1.5 in a ø33 groove.')),
  pos9: N(LT('Поз. 9 – шпонка на съединителя', 'Item 9 – coupling key'), LT('Призматична шпонка B 8 × 7 × 32 по DIN 6885-1.', 'Parallel key B 8 × 7 × 32 to DIN 6885-1.')),
  heat: N(LT('Монтаж на колелото и лагерите', 'Fitting the gear and the bearings'), LT('Загряване до 80 °C, без удари. Лагерите – само през вътрешния пръстен.', 'Warmed to 80 °C, no blows. The bearings – only through the inner ring.')),
  grease: N(LT('Смазване', 'Greasing'), LT('Лагерите се пълнят до една трета с литиева грес; повече грес ги загрява.', 'The bearings are filled to a third with lithium grease; more grease heats them.')),
  float: N(LT('Свобода на лагер B', 'Freedom of bearing B'), LT('Лагер B трябва да се движи свободно в гнездото с ръка след затягане на капака.', 'Bearing B must move freely in its seat by hand after the cap is tightened.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:1, лист 1 от 3.', 'An assembly drawing at 1:1, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  const X = (z: number): number => 92 + z;
  const Ya = 104;
  const Y = (r: number): number => Ya - r;
  const pts = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [X(z), Y(r)]);
  const mirror = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [z, -r]);
  const cut = (list: [number, number][], cls: string): string => path(pd(pts(list)), cls) + polyline(pts(list), 'thick', true);

  let s = sheetStart() + moreHatches();
  let v = '';
  const rb = BEARING.D / 2;
  // Pedestals and caps, cut through the axis: the lower half below the bearing, the cap above it.
  for (const zc of [Z.bearingA, Z.bearingB]) {
    const p0 = zc - PEDESTAL.width / 2;
    const p1 = zc + PEDESTAL.width / 2;
    // Pedestal A shuts the bearing in on both sides; B leaves 2 mm free on each side.
    const lip = zc === Z.bearingA ? BEARING.B / 2 : BEARING.B / 2 + 2;
    const seat = (sg: number, rEdge: number): [number, number][] => [
      [p0, sg * (rb - 4)], [p0, sg * rEdge], [p1, sg * rEdge], [p1, sg * (rb - 4)], [zc + lip, sg * (rb - 4)], [zc + lip, sg * rb], [zc - lip, sg * rb], [zc - lip, sg * (rb - 4)],
    ];
    v += cut(seat(1, PEDESTAL.R), 'hatch3');
    v += cut(seat(-1, PEDESTAL.axisH), 'hatch2');
  }
  // Bearings, simplified.
  let brg = '';
  for (const zc of [Z.bearingA, Z.bearingB]) {
    for (const sg of [1, -1]) {
      const [ya, yb] = [Y((sg * BEARING.d) / 2), Y(sg * rb)];
      brg += polyline([[X(zc - BEARING.B / 2), ya], [X(zc + BEARING.B / 2), ya], [X(zc + BEARING.B / 2), yb], [X(zc - BEARING.B / 2), yb]], 'thick', true);
      const ym = (ya + yb) / 2;
      brg += line(X(zc), ym - 4.5, X(zc), ym + 4.5) + line(X(zc) - 4.5, ym, X(zc) + 4.5, ym);
    }
  }
  s += note('bearing', brg, { x: X(Z.bearingA - 9), y: Y(rb), w: SPAN + 18, h: 2 * rb });
  // Gear: the body cut to the root circle, the teeth in view (tip line, pitch line); keyway on top.
  const rs = DIA.seat / 2;
  const hubKw = rs + GEAR_KEY.t2 + 0.3;
  v += cut([[Z.gear0, hubKw], [Z.gear0, ROOT_D / 2], [Z.gear1, ROOT_D / 2], [Z.gear1, hubKw]], 'hatch2');
  v += cut([[Z.gear0, -rs], [Z.gear0, -ROOT_D / 2], [Z.gear1, -ROOT_D / 2], [Z.gear1, -rs]], 'hatch2');
  for (const sg of [1, -1]) {
    v += polyline(pts([[Z.gear0, (sg * ROOT_D) / 2], [Z.gear0, (sg * TIP_D) / 2], [Z.gear1, (sg * TIP_D) / 2], [Z.gear1, (sg * ROOT_D) / 2]]));
    v += line(X(Z.gear0) - 3, Y((sg * GEAR_D) / 2), X(Z.gear1) + 3, Y((sg * GEAR_D) / 2), 'center');
  }
  // Sleeve and retaining ring, cut.
  v += cut([[Z.gear1, rs], [Z.gear1, SLEEVE.D / 2], [Z.step4, SLEEVE.D / 2], [Z.step4, rs]], 'hatch');
  v += cut(mirror([[Z.gear1, rs], [Z.gear1, SLEEVE.D / 2], [Z.step4, SLEEVE.D / 2], [Z.step4, rs]]), 'hatch');
  for (const sg of [1, -1]) v += path(pd(pts([[Z.groove0, (sg * CIRCLIP.d) / 2], [Z.groove0, (sg * CIRCLIP.D) / 2], [Z.groove0 + CIRCLIP.t, (sg * CIRCLIP.D) / 2], [Z.groove0 + CIRCLIP.t, (sg * CIRCLIP.d) / 2]])), 'arrow');
  // Shaft in view: outline with its steps; the keyways are covered by the keys on top.
  const rc = DIA.coupling / 2;
  const rbr = DIA.bearing / 2;
  const rk = DIA.collar / 2;
  const rg = DIA.groove / 2;
  const top: [number, number][] = [
    [Z.shaftStart, rc - 1], [Z.shaftStart + 1, rc], [Z.couplingKey0, rc], [Z.couplingKey0, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc],
    [Z.step1, rc], [Z.step1, rbr], [Z.collar0, rbr], [Z.collar0, rk], [Z.collar1, rk], [Z.collar1, rs], [Z.step4, rs], [Z.step4, rbr],
    [Z.groove0, rbr], [Z.groove0, rg], [Z.groove1, rg], [Z.groove1, rbr], [Z.shaftEnd - 1, rbr], [Z.shaftEnd, rbr - 1],
  ];
  const bottom = mirror(top.filter(([z]) => z < Z.couplingKey0 || z > Z.couplingKey1)).reverse();
  v += polyline(pts([...top, ...bottom]), 'thick', true);
  for (const z of [Z.step1, Z.collar0, Z.collar1, Z.step4]) v += line(X(z), Y(Math.min(rc, rbr, rs)), X(z), Y(-Math.min(rc, rbr, rs)), 'thin');
  // Keys in view.
  const ckTop = rc - COUPLING_KEY.t1 + COUPLING_KEY.h;
  const gkTop = rs - GEAR_KEY.t1 + GEAR_KEY.h;
  v += polyline(pts([[Z.couplingKey0, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc - COUPLING_KEY.t1], [Z.couplingKey1, ckTop], [Z.couplingKey0, ckTop]]), 'thick', true);
  v += polyline(pts([[Z.gearKey0, rs - GEAR_KEY.t1], [Z.gearKey1, rs - GEAR_KEY.t1], [Z.gearKey1, gkTop], [Z.gearKey0, gkTop]]), 'thick', true);
  s += note('view', v, { x: X(Z.shaftStart), y: Y(PEDESTAL.R), w: Z.shaftEnd - Z.shaftStart, h: PEDESTAL.R + PEDESTAL.axisH });
  s += line(X(Z.shaftStart) - 6, Ya, X(Z.shaftEnd) + 8, Ya, 'center');
  for (const zc of [Z.bearingA, Z.bearingB]) s += line(X(zc), Y(PEDESTAL.R) - 4, X(zc), Y(-PEDESTAL.axisH) + 3, 'center');

  // Cutting plane A–A through the gear.
  const za = (Z.gear0 + Z.gear1) / 2;
  const R = TIP_D / 2;
  let cp = line(X(za), Y(R) - 10, X(za), Y(R) - 4, 'thick') + line(X(za), Y(-R) + 4, X(za), Y(-R) + 10, 'thick');
  cp += line(X(za), Y(R) - 10, X(za) + 6, Y(R) - 10, 'thin') + line(X(za), Y(-R) + 10, X(za) + 6, Y(-R) + 10, 'thin');
  cp += `<path class="arrow" d="M${X(za) + 7} ${Y(R) - 10}l-2.6 -1l0 2z"/><path class="arrow" d="M${X(za) + 7} ${Y(-R) + 10}l-2.6 -1l0 2z"/>`;
  cp += text(X(za) - 3, Y(R) - 8, 'A', { size: 4.4 }) + text(X(za) - 3, Y(-R) + 13, 'A', { size: 4.4 });
  s += note('cut', cp, { x: X(za) - 6, y: Y(R) - 16, w: 16, h: 2 * R + 32 });

  // Dimensions.
  s += hd(X(Z.bearingA), Y(-rb), X(Z.bearingB), Y(-rb), Y(-PEDESTAL.axisH) + 12, String(SPAN), { note: 'span' });
  s += hd(X(Z.bearingA), Y(R), X(za), Y(R), Y(R) - 18, String(A), { note: 'a' });
  s += vd(X(Z.gear1 + 8), Y(rs), X(Z.gear1 + 8), Y(-rs), X(Z.gear1 + 8), 'ø40 H7/k6', { note: 'fitGear', size: 3 });
  s += vd(X(-14), Y(rbr), X(-14), Y(-rbr), X(-14), 'ø35 k6', { note: 'fitBearing', size: 3 });
  s += vd(X(Z.bearingB + 13), Y(rb), X(Z.bearingB + 13), Y(-rb), X(Z.bearingB + 26), 'ø72 H7', { note: 'fitHousing', size: 3 });
  s += vd(X(Z.shaftStart) + 4, Ya, X(Z.bearingA - PEDESTAL.width / 2), Y(-PEDESTAL.axisH), X(Z.shaftStart) - 4, String(PEDESTAL.axisH), { note: 'axisH' });
  s += note('locating', text(X(Z.bearingA), Y(-PEDESTAL.axisH) + 6, T('неподвижна', 'locating'), { size: 2.8 }) + text(X(Z.bearingB), Y(-PEDESTAL.axisH) + 6, T('плаваща', 'floating'), { size: 2.8 }), {
    x: X(Z.bearingA) - 16,
    y: Y(-PEDESTAL.axisH) + 1,
    w: SPAN + 32,
    h: 7,
  });

  // Positions.
  s += balloon(1, X(Z.bearingA - 12), Y(-55), X(Z.bearingA - 34), Y(-62));
  s += balloon(2, X(Z.bearingA - 12), Y(PEDESTAL.R - 4), X(Z.bearingA - 30), Y(PEDESTAL.R) - 8);
  s += balloon(3, X(Z.bearingB - 4), Y(rb - 6), X(Z.bearingB - 18), Y(PEDESTAL.R) - 12);
  s += balloon(4, X(-40), Ya + 4, X(-52), Y(-PEDESTAL.R) + 6);
  s += balloon(5, X(Z.gear1 - 4), Y(R - 6), X(Z.gear1 + 14), Y(R) - 8);
  s += balloon(6, X(Z.gearKey0 + 3), Y(gkTop - 2), X(Z.gear0 - 8), Y(R) - 2);
  s += balloon(7, X(80), Y(-22), X(80), Y(-R) + 2);
  s += balloon(8, X(Z.groove0 + 0.7), Y(-18), X(Z.shaftEnd + 10), Y(-R) + 6);
  s += balloon(9, X(-47), Y(ckTop - 2), X(-56), Y(PEDESTAL.R) - 4);

  // Section A–A at 1:1.
  const cx = 322;
  const cy = 92;
  const ry = Math.sqrt(rs * rs - (GEAR_KEY.b / 2) ** 2);
  const b2 = GEAR_KEY.b / 2;
  const gearD =
    `M${cx + ROOT_D / 2} ${cy}A${ROOT_D / 2} ${ROOT_D / 2} 0 1 0 ${cx - ROOT_D / 2} ${cy}A${ROOT_D / 2} ${ROOT_D / 2} 0 1 0 ${cx + ROOT_D / 2} ${cy}Z` +
    `M${cx - b2} ${cy - ry}L${cx - b2} ${cy - hubKw}L${cx + b2} ${cy - hubKw}L${cx + b2} ${cy - ry}A${rs} ${rs} 0 1 1 ${cx - b2} ${cy - ry}Z`;
  const shaftD = `M${cx + b2} ${cy - ry}A${rs} ${rs} 0 1 1 ${cx - b2} ${cy - ry}L${cx - b2} ${cy - (rs - GEAR_KEY.t1)}L${cx + b2} ${cy - (rs - GEAR_KEY.t1)}Z`;
  let sec = `<path class="hatch2" fill-rule="evenodd" d="${gearD}"/><path class="thick" fill="none" d="${gearD}"/>`;
  sec += `<path class="hatch" d="${shaftD}"/><path class="thick" fill="none" d="${shaftD}"/>`;
  const keyRect: [number, number][] = [[cx - b2, cy - (rs - GEAR_KEY.t1)], [cx + b2, cy - (rs - GEAR_KEY.t1)], [cx + b2, cy - gkTop], [cx - b2, cy - gkTop]];
  sec += path(pd(keyRect), 'hatch3') + polyline(keyRect, 'thick', true);
  sec += `<circle class="thick" fill="none" cx="${cx}" cy="${cy}" r="${R}"/><circle class="center" fill="none" cx="${cx}" cy="${cy}" r="${GEAR_D / 2}"/>`;
  sec += line(cx - R - 5, cy, cx + R + 5, cy, 'center') + line(cx, cy - R - 5, cx, cy + R + 5, 'center');
  s += note('sectionAA', sec, { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R });
  s += text(cx, cy - R - 8, T('A–A', 'A–A'), { size: 4.2 });
  s += vd(cx, cy - R, cx, cy + R, cx + R + 8, `ø${TIP_D}`, { note: 'tip' });

  s += bomTable(230, 251, [
    { pos: 1, name: T('Лагерна опора', 'Pedestal'), qty: 2, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Капак на опора', 'Pedestal cap'), qty: 2, spec: 'EN-GJL-250' },
    { pos: 3, name: T('Лагер 6207', 'Bearing 6207'), qty: 2, spec: 'ISO 15' },
    { pos: 4, name: T('Вал', 'Shaft'), qty: 1, spec: 'C45 +QT' },
    { pos: 5, name: T('Зъбно колело m 3, z 27', 'Gear m 3, z 27'), qty: 1, spec: '42CrMo4' },
    { pos: 6, name: T('Шпонка B 12 × 8 × 24', 'Key B 12 × 8 × 24'), qty: 1, spec: 'DIN 6885-1' },
    { pos: 7, name: T('Дистанционна втулка', 'Spacer sleeve'), qty: 1, spec: 'S235JR' },
    { pos: 8, name: T('Пръстен 35 × 1,5', 'Ring 35 × 1.5'), qty: 1, spec: 'DIN 471' },
    { pos: 9, name: T('Шпонка B 8 × 7 × 32', 'Key B 8 × 7 × 32'), qty: 1, spec: 'DIN 6885-1' },
  ], [10, 66, 10, 94]);
  s += notesBlock(26, 214, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Колелото и лагерите – загряти до 80 °C, без удари.', '1. The gear and the bearings – warmed to 80 °C, no blows.'), key: 'heat' },
    { t: T('2. Лагерите – до 1/3 с литиева грес.', '2. The bearings – a third full of lithium grease.'), key: 'grease' },
    { t: T('3. Лагер поз. 3 в опора B – свободен по оста.', '3. Bearing item 3 in pedestal B – free along the axis.'), key: 'float' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Вал на две опори', 'Shaft on two bearings'),
    material: T('Сглобка', 'Assembly'),
    scale: '1:1',
    number: 'MD-GS-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('9,8 kg', '9.8 kg'),
  });
  return s + sheetEnd();
}
