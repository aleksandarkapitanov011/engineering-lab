/**
 * Assembly drawing of the keyed shaft–hub joint (scale 1:1): a lengthwise section through the axis and the key –
 * the pulley, the pedestal and the end washer cut, the shaft, the key and the bolt in view (ISO 128-50), the
 * bearing simplified (ISO 8826-1) – and the cross-section A–A through the key at 2:1, with the parts list.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { BEARING, D, END_BOLT, END_WASHER, KEY, KEY_PRESSURE, PEDESTAL, PULLEY, SHOULDER_D, Z } from '../params';

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(
    LT('Надлъжен разрез през оста и шпонката', 'Lengthwise section through the axis and the key'),
    LT(
      'Шайбата, лагерната опора и челната шайба са разрязани и щрихирани. Валът, шпонката и болтът не се щрихират в надлъжен разрез (ISO 128-50) – плътни са и в тях няма нищо за показване.',
      'The pulley, the pedestal and the end washer are cut and hatched. The shaft, the key and the bolt are not hatched in a lengthwise section (ISO 128-50) – they are solid and there is nothing inside them to show.',
    ),
  ),
  bearing: N(
    LT('Опростено изобразяване на лагера', 'Simplified bearing'),
    LT('По ISO 8826-1 търкалящият лагер се рисува като правоъгълник с изправен кръст – без сачми и пръстени.', 'By ISO 8826-1 a rolling bearing is drawn as a rectangle with an upright cross – no balls and no rings.'),
  ),
  sectionAA: N(
    LT('Сечение A–A, 2:1', 'Section A–A, 2:1'),
    LT(
      'Напречно сечение през главината и шпонката, двойно увеличено. В напречен разрез валът и шпонката се щрихират. Вижда се хлабината над шпонката: призматичната шпонка носи само със страните си.',
      'A cross-section through the hub and the key, at twice the size. In a cross-section the shaft and the key are hatched. The gap above the key shows: a parallel key bears only with its sides.',
    ),
  ),
  cut: N(LT('Следа на сечението', 'Cutting plane'), LT('Тук минава равнината на сечение A–A; стрелките сочат посоката на гледане.', 'The plane of section A–A passes here; the arrows show the direction of viewing.')),
  fit: N(
    LT('ø30 H7/k6 – сглобка главина – вал', 'ø30 H7/k6 – hub-to-shaft fit'),
    LT(
      'Отвор H7 (0 … +21 µm) и вал k6 (+2 … +15 µm): преходна сглобка. Главината стои центрирана без хлабина, но още се надява на ръка или с лек натиск.',
      'Bore H7 (0 … +21 µm) and shaft k6 (+2 … +15 µm): a transition fit. The hub sits centred with no play, yet still goes on by hand or with a light press.',
    ),
  ),
  hub: N(LT('Дължина на главината 50 mm', 'Hub length 50 mm'), LT('Около 1,7·d – достатъчно, за да не се клати шайбата, и място за шпонка 40 mm.', 'About 1.7·d – enough for the pulley not to rock, and room for a 40 mm key.')),
  keyL: N(
    LT('Дължина на шпонката L = 40 mm', 'Key length L = 40 mm'),
    LT(`Шпонка форма B (прави краища): носи цялата дължина, lw = 40 mm. Натискът е ${comma(KEY_PRESSURE, 1)} MPa при допустими 100 MPa.`, `A form B key (square ends): it carries over its whole length, lw = 40 mm. The pressure is ${KEY_PRESSURE.toFixed(1)} MPa against an allowed 100 MPa.`),
  ),
  od: N(LT('ø116 – външен диаметър на шайбата', 'ø116 – outer diameter of the pulley'), LT('Два канала SPZ по ISO 4183, разчетен диаметър 112 mm.', 'Two SPZ grooves to ISO 4183, datum diameter 112 mm.')),
  axis: N(LT('Височина на оста 60 mm', 'Axis height 60 mm'), LT('От опорната повърхнина на лагерната опора до оста на вала.', 'From the mounting face of the pedestal to the shaft axis.')),
  shoulder: N(LT('Рамо ø38', 'Shoulder ø38'), LT('Главината опира в раменото: то определя осовото ѝ положение и поема осовата сила от челната шайба.', 'The hub bears on the shoulder: it sets its axial position and takes the axial force from the end washer.')),
  gap: N(
    LT('Валът свършва 2 mm преди главината', 'The shaft ends 2 mm inside the hub'),
    LT('Така челната шайба натиска само главината и я притиска към раменото. Ако валът стърчи, шайбата ляга на него и главината остава хлабава.', 'So the end washer presses only on the hub and clamps it against the shoulder. If the shaft stuck out, the washer would bear on it and leave the hub loose.'),
  ),
  sideFit: N(
    LT('Сглобка по страните на шпонката', 'Fit at the sides of the key'),
    LT('Нормална сглобка: каналът във вала N9, в главината JS9, шпонката h9. Отгоре остава хлабина 0,3 mm (t1 + t2 > h).', 'Normal fit: the shaft keyway N9, the hub keyway JS9, the key h9. A 0.3 mm gap stays on top (t1 + t2 > h).'),
  ),
  t1: N(LT('d − t1 = 26 mm', 'd − t1 = 26 mm'), LT('Дъното на канала във вала се мери от противоположната страна на вала: 30 − 4 = 26 mm.', 'The bottom of the shaft keyway is measured from the opposite side of the shaft: 30 − 4 = 26 mm.')),
  t2: N(LT('d + t2 = 33,3 mm', 'd + t2 = 33.3 mm'), LT('Дъното на канала в главината, мерено от противоположната страна на отвора: 30 + 3,3 = 33,3 mm.', 'The bottom of the hub keyway, measured from the opposite side of the bore: 30 + 3.3 = 33.3 mm.')),
  torqueBolt: N(LT('Момент на болта', 'Bolt torque'), LT('25 N·m за M8 – 8.8 с намаслена резба; болтът се осигурява с лепило за резби със средна якост.', '25 N·m for an oiled M8 – 8.8; the bolt is secured with medium-strength thread adhesive.')),
  keyFit: N(LT('Шпонката ляга на дъното', 'The key sits on the bottom'), LT('Шпонката трябва да опира в дъното на канала във вала по цялата дължина – иначе се накланя и натискът се събира в ръба.', 'The key must bear on the bottom of the shaft keyway over its whole length – otherwise it tilts and the pressure crowds onto an edge.')),
  belts: N(LT('Опъване на ремъците', 'Belt tension'), LT('Ремъците се опъват по указанията на производителя; прекомерното опъване претоварва лагера, а не шпонката.', 'The belts are tensioned to the maker’s instructions; overtightening overloads the bearing, not the key.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Всички детайли с номерата на позициите. Стандартните изделия се купуват по означение.', 'Every part with its item number. Standard parts are bought by their designation.')),
  pos1: N(LT('Поз. 1 – лагерна опора', 'Item 1 – pedestal'), LT('Отливка от сив чугун EN-GJL-250, отвор ø62 J7 за лагера.', 'A grey cast iron casting EN-GJL-250, bore ø62 J7 for the bearing.')),
  pos2: N(LT('Поз. 2 – лагер 6206', 'Item 2 – bearing 6206'), LT('Сачмен лагер 30 × 62 × 16 по ISO 15.', 'Ball bearing 30 × 62 × 16 to ISO 15.')),
  pos3: N(LT('Поз. 3 – вал', 'Item 3 – shaft'), LT('Собствен детайл, C45 подобрена (виж лист 2).', 'Own part, C45 quenched and tempered (see sheet 2).')),
  pos4: N(LT('Поз. 4 – шпонка', 'Item 4 – key'), LT('Призматична шпонка B 8 × 7 × 40 по DIN 6885-1 (виж лист 3).', 'Parallel key B 8 × 7 × 40 to DIN 6885-1 (see sheet 3).')),
  pos5: N(LT('Поз. 5 – ремъчна шайба', 'Item 5 – pulley'), LT('Клиноремъчна шайба SPZ с 2 канала, ø116, отвор ø30 H7 с канал 8 JS9.', 'V-belt pulley SPZ with 2 grooves, ø116, bore ø30 H7 with an 8 JS9 keyway.')),
  pos6: N(LT('Поз. 6 – челна шайба', 'Item 6 – end washer'), LT('Собствен детайл ø45 × 6 от S235JR.', 'Own part ø45 × 6 of S235JR.')),
  pos7: N(LT('Поз. 7 – болт', 'Item 7 – bolt'), LT('Болт ISO 4017 – M8 × 20 – 8.8 в резбован отвор в челото на вала.', 'Bolt ISO 4017 – M8 × 20 – 8.8 in a tapped hole in the shaft end.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:1; сечението A–A е в 2:1.', 'An assembly drawing at 1:1; section A–A is at 2:1.')),
};

export function assemblySvg(): string {
  const X = (z: number): number => 165 + z;
  const Ya = 112;
  const Y = (r: number): number => Ya - r;
  const pts = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [X(z), Y(r)]);
  const mirror = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [z, -r]);
  const cut = (list: [number, number][], cls: string): string => path(pd(pts(list)), cls) + polyline(pts(list), 'thick', true);

  let s = sheetStart() + moreHatches();
  let v = '';
  // Pulley: hub, web and rim with its grooves, cut. Upper half with the hub keyway, lower half plain.
  const half = PULLEY.grooveTop / 2;
  const bottom = half - PULLEY.grooveDepth * Math.tan(((PULLEY.grooveAngle / 2) * Math.PI) / 180);
  const R = PULLEY.outerD / 2;
  const rb = R - PULLEY.grooveDepth;
  const c = (Z.hub0 + Z.hub1) / 2;
  const rimA = c - PULLEY.rimW / 2;
  const rimB = c + PULLEY.rimW / 2;
  const pulley = (rIn: number): [number, number][] => {
    const out: [number, number][] = [[Z.hub0, rIn], [Z.hub0, PULLEY.hubD / 2], [c - PULLEY.web / 2, PULLEY.hubD / 2], [c - PULLEY.web / 2, PULLEY.rimInnerD / 2], [rimA, PULLEY.rimInnerD / 2], [rimA, R]];
    for (const g of [c - PULLEY.groovePitch / 2, c + PULLEY.groovePitch / 2]) out.push([g - half, R], [g - bottom, rb], [g + bottom, rb], [g + half, R]);
    out.push([rimB, R], [rimB, PULLEY.rimInnerD / 2], [c + PULLEY.web / 2, PULLEY.rimInnerD / 2], [c + PULLEY.web / 2, PULLEY.hubD / 2], [Z.hub1, PULLEY.hubD / 2], [Z.hub1, rIn]);
    return out;
  };
  const keyTop = D / 2 - KEY.t1 + KEY.h;
  const hubKeyway = D / 2 + KEY.t2 + 0.3;
  v += cut(pulley(hubKeyway), 'hatch') + cut(mirror(pulley(D / 2)), 'hatch');
  // Pedestal, cut (only its width along the shaft shows in this section), with the bearing simplified.
  const p0 = Z.bearing - PEDESTAL.width / 2;
  const p1 = Z.bearing + PEDESTAL.width / 2;
  v += cut([[p0, BEARING.D / 2], [p0, PEDESTAL.R], [p1, PEDESTAL.R], [p1, BEARING.D / 2]], 'hatch2');
  v += cut([[p0, -BEARING.D / 2], [p0, -PEDESTAL.axisH], [p1, -PEDESTAL.axisH], [p1, -BEARING.D / 2]], 'hatch2');
  let brg = '';
  for (const sg of [1, -1]) {
    const b0 = Z.bearing - BEARING.B / 2;
    const b1 = Z.bearing + BEARING.B / 2;
    const [ya, yb] = [Y((sg * BEARING.d) / 2), Y((sg * BEARING.D) / 2)];
    brg += polyline([[X(b0), ya], [X(b1), ya], [X(b1), yb], [X(b0), yb]], 'thick', true);
    const ym = (ya + yb) / 2;
    brg += line(X(Z.bearing), ym - 4.5, X(Z.bearing), ym + 4.5) + line(X(Z.bearing) - 4.5, ym, X(Z.bearing) + 4.5, ym);
  }
  s += note('bearing', brg, { x: X(Z.bearing - 8), y: Y(BEARING.D / 2), w: 16, h: BEARING.D });
  // End washer, cut, both sides of the bolt.
  v += cut([[Z.washer0, END_WASHER.d / 2], [Z.washer0, END_WASHER.D / 2], [Z.washer1, END_WASHER.D / 2], [Z.washer1, END_WASHER.d / 2]], 'hatch2');
  v += cut([[Z.washer0, -END_WASHER.d / 2], [Z.washer0, -END_WASHER.D / 2], [Z.washer1, -END_WASHER.D / 2], [Z.washer1, -END_WASHER.d / 2]], 'hatch2');
  // Shaft in view: its outline, the keyway covered by the key on top.
  const r = D / 2;
  const rs = SHOULDER_D / 2;
  v += polyline(pts([[Z.keyway0, r], [Z.hub0, r], [Z.hub0, rs], [Z.shoulder0, rs], [Z.shoulder0, r], [Z.shaftStart + 1, r], [Z.shaftStart, r - 1], [Z.shaftStart, -r + 1], [Z.shaftStart + 1, -r], [Z.shoulder0, -r], [Z.shoulder0, -rs], [Z.hub0, -rs], [Z.hub0, -r], [Z.shaftEnd - 1, -r], [Z.shaftEnd, -r + 1], [Z.shaftEnd, r - 1], [Z.shaftEnd - 1, r], [Z.keyway1, r]]));
  v += line(X(Z.shoulder0), Y(r), X(Z.shoulder0), Y(-r), 'thin') + line(X(Z.hub0), Y(r), X(Z.hub0), Y(-r), 'thin');
  // Key in view.
  v += polyline(pts([[Z.keyway0, D / 2 - KEY.t1], [Z.keyway1, D / 2 - KEY.t1], [Z.keyway1, keyTop], [Z.keyway0, keyTop]]), 'thick', true);
  // Bolt: head and shank in view, the tapped hole and the screwed-in part hidden.
  const e2 = END_BOLT.s / Math.cos(Math.PI / 6) / 2;
  v += polyline(pts([[Z.washer1, e2], [Z.boltHead1, e2], [Z.boltHead1, -e2], [Z.washer1, -e2]]), 'thick', true);
  v += line(X(Z.washer1), Y(e2 / 2), X(Z.boltHead1), Y(e2 / 2)) + line(X(Z.washer1), Y(-e2 / 2), X(Z.boltHead1), Y(-e2 / 2));
  const rb2 = END_BOLT.d / 2;
  v += line(X(Z.shaftEnd), Y(rb2), X(Z.washer1), Y(rb2)) + line(X(Z.shaftEnd), Y(-rb2), X(Z.washer1), Y(-rb2));
  const tip = Z.washer1 - END_BOLT.length;
  v += polyline(pts([[Z.shaftEnd, rb2], [tip, rb2], [tip, -rb2], [Z.shaftEnd, -rb2]]), 'hidden-line');
  s += note('view', v, { x: X(Z.shaftStart), y: Y(R), w: Z.boltHead1 - Z.shaftStart, h: 2 * R });
  s += line(X(Z.shaftStart) - 6, Ya, X(Z.boltHead1) + 8, Ya, 'center');
  s += line(X(Z.bearing), Y(PEDESTAL.R) - 5, X(Z.bearing), Y(-PEDESTAL.axisH) + 3, 'center');

  // Cutting plane A–A through the hub beyond the rim.
  const za = 29;
  let cp = line(X(za), Y(R) - 10, X(za), Y(R) - 4, 'thick') + line(X(za), Y(-R) + 4, X(za), Y(-R) + 10, 'thick');
  cp += line(X(za), Y(R) - 10, X(za) + 6, Y(R) - 10, 'thin') + line(X(za), Y(-R) + 10, X(za) + 6, Y(-R) + 10, 'thin');
  cp += `<path class="arrow" d="M${X(za) + 7} ${Y(R) - 10}l-2.6 -1l0 2z"/><path class="arrow" d="M${X(za) + 7} ${Y(-R) + 10}l-2.6 -1l0 2z"/>`;
  cp += text(X(za) - 3, Y(R) - 8, 'A', { size: 4.4 }) + text(X(za) - 3, Y(-R) + 13, 'A', { size: 4.4 });
  s += note('cut', cp, { x: X(za) - 6, y: Y(R) - 16, w: 16, h: 2 * R + 32 });

  // Dimensions.
  s += vd(X(-12.5), Y(r), X(-12.5), Y(-r), X(-12.5), 'ø30 H7/k6', { note: 'fit' });
  s += vd(X(rimB), Y(R), X(rimB), Y(-R), X(Z.boltHead1) + 18, 'ø116', { note: 'od' });
  s += vd(X(-22), Y(rs), X(-22), Y(-rs), X(-22), 'ø38', { note: 'shoulder' });
  s += hd(X(Z.hub0), Y(-PULLEY.hubD / 2), X(Z.hub1), Y(-PULLEY.hubD / 2), Y(-R) + 22, '50', { note: 'hub' });
  s += hd(X(Z.keyway0), Y(keyTop), X(Z.keyway1), Y(keyTop), Y(R) - 22, '40', { note: 'keyL' });
  s += hd(X(Z.shaftEnd), Y(-r), X(Z.hub1), Y(-PULLEY.hubD / 2), Y(-R) + 12, '2', { note: 'gap', outside: true });
  s += vd(X(p0), Ya, X(p0), Y(-PEDESTAL.axisH), X(p0) - 10, '60', { note: 'axis' });

  // Positions.
  s += balloon(1, X(p0 + 4), Y(-40), X(p0 - 22), Y(-62));
  s += balloon(2, X(Z.bearing + 4), Y(BEARING.D / 2 - 4), X(Z.bearing - 6), Y(R) - 6);
  s += balloon(3, X(-50), Ya + 6, X(-62), Y(-R) + 4);
  s += balloon(4, X(-4), Y(keyTop - 2), X(-34), Y(R) - 4);
  s += balloon(5, X(rimA + 3), Y(R - 4), X(rimA - 12), Y(R) - 16);
  s += balloon(6, X(Z.washer0 + 3), Y(-18), X(Z.washer1 + 10), Y(-R) + 4);
  s += balloon(7, X(Z.boltHead1 - 2), Y(4), X(Z.boltHead1 + 14), Y(R) - 6);

  // Section A–A at 2:1.
  const cx = 330;
  const cy = 96;
  const k = 2;
  const rr = r * k;
  const Rh = (PULLEY.hubD / 2) * k;
  const b2 = (KEY.b / 2) * k;
  const a0 = Math.asin(b2 / rr);
  const yk = (rr * Math.cos(a0)).toFixed(2);
  const hubD =
    `M${cx + Rh} ${cy}A${Rh} ${Rh} 0 1 0 ${cx - Rh} ${cy}A${Rh} ${Rh} 0 1 0 ${cx + Rh} ${cy}Z` +
    `M${cx - b2} ${cy - +yk}L${cx - b2} ${cy - hubKeyway * k}L${cx + b2} ${cy - hubKeyway * k}L${cx + b2} ${cy - +yk}A${rr} ${rr} 0 1 1 ${cx - b2} ${cy - +yk}Z`;
  const shaftD = `M${cx + b2} ${cy - +yk}A${rr} ${rr} 0 1 1 ${cx - b2} ${cy - +yk}L${cx - b2} ${cy - (r - KEY.t1) * k}L${cx + b2} ${cy - (r - KEY.t1) * k}Z`;
  let sec = `<path class="hatch2" fill-rule="evenodd" d="${hubD}"/><path class="thick" fill="none" d="${hubD}"/>`;
  sec += `<path class="hatch" d="${shaftD}"/><path class="thick" fill="none" d="${shaftD}"/>`;
  const keyRect: [number, number][] = [[cx - b2, cy - (r - KEY.t1) * k], [cx + b2, cy - (r - KEY.t1) * k], [cx + b2, cy - keyTop * k], [cx - b2, cy - keyTop * k]];
  sec += path(pd(keyRect), 'hatch3') + polyline(keyRect, 'thick', true);
  sec += line(cx - Rh - 5, cy, cx + Rh + 5, cy, 'center') + line(cx, cy - Rh - 5, cx, cy + Rh + 5, 'center');
  s += note('sectionAA', sec, { x: cx - Rh, y: cy - Rh, w: 2 * Rh, h: 2 * Rh });
  s += text(cx, cy - Rh - 10, T('A–A (2:1)', 'A–A (2:1)'), { size: 4.2 });
  s += hd(cx - b2, cy - keyTop * k, cx + b2, cy - keyTop * k, cy - Rh - 4, '8 N9/h9', { note: 'sideFit', size: 2.8 });
  s += vd(cx + b2, cy - (r - KEY.t1) * k, cx, cy + rr, cx + Rh + 8, '26', { note: 't1' });
  s += vd(cx - b2, cy - hubKeyway * k, cx, cy + rr, cx - Rh - 8, comma(D + KEY.t2, 1), { note: 't2' });

  s += bomTable(230, 251, [
    { pos: 1, name: T('Лагерна опора', 'Pedestal'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Лагер 6206', 'Bearing 6206'), qty: 1, spec: 'ISO 15' },
    { pos: 3, name: T('Вал', 'Shaft'), qty: 1, spec: 'C45 +QT' },
    { pos: 4, name: T('Шпонка B 8 × 7 × 40', 'Key B 8 × 7 × 40'), qty: 1, spec: 'DIN 6885-1' },
    { pos: 5, name: T('Ремъчна шайба SPZ', 'V-belt pulley SPZ'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 6, name: T('Челна шайба', 'End washer'), qty: 1, spec: 'S235JR' },
    { pos: 7, name: T('Болт M8 × 20 – 8.8', 'Bolt M8 × 20 – 8.8'), qty: 1, spec: 'ISO 4017' },
  ], [10, 66, 10, 94]);
  s += notesBlock(26, 214, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Шпонката да ляга на дъното на канала по цялата дължина.', '1. The key to bear on the keyway bottom over its whole length.'), key: 'keyFit' },
    { t: T('2. Болт поз. 7 – 25 N·m, с лепило за резби.', '2. Bolt item 7 – 25 N·m, with thread adhesive.'), key: 'torqueBolt' },
    { t: T('3. Ремъците – опънати по указанията.', '3. Belts tensioned as instructed.'), key: 'belts' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Шпонково съединение', 'Keyed shaft–hub joint'),
    material: T('Сглобка', 'Assembly'),
    scale: '1:1',
    number: 'MD-KH-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('3,1 kg', '3.1 kg'),
  });
  return s + sheetEnd();
}
