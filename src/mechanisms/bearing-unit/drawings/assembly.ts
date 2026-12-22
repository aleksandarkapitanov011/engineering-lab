/**
 * Assembly drawing of the bearing arrangement (scale 1:1): a lengthwise section through the axis and the keys – the
 * housing, the covers, the sleeve, the pinion body and the end plate cut, the shaft, the keys and the screw in
 * view (ISO 128-50), the bearings simplified (ISO 8826-1, the roller bearing with its roller line), the seals as
 * rectangles with a diagonal (ISO 9222), the pinion teeth unhatched (ISO 2203) – with the parts list.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import {
  BEARING_A,
  BEARING_B,
  CIRCLIP,
  COUPLING_KEY,
  COVER,
  DIA,
  END_PLATE,
  HOUSING,
  OVERHANG,
  PINION,
  PINION_D,
  PINION_KEY,
  SEAL_A,
  SEAL_B,
  SLEEVE,
  SPAN,
  Z,
} from '../params';

const TIP_D = PINION_D + 2 * PINION.mn;
const ROOT_D = PINION_D - 2.5 * PINION.mn;

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(
    LT('Надлъжен разрез през оста', 'Lengthwise section through the axis'),
    LT(
      'Корпусът, капаците, втулката, колелото и шайбата са разрязани и щрихирани. Валът, шпонките и болтът не се щрихират в надлъжен разрез (ISO 128-50). Зъбите на колелото също не се щрихират (ISO 2203).',
      'The housing, the covers, the sleeve, the pinion and the end plate are cut and hatched. The shaft, the keys and the screw are not hatched in a lengthwise section (ISO 128-50). The pinion teeth are not hatched either (ISO 2203).',
    ),
  ),
  bearingA: N(
    LT('Сачмен лагер 6208 – опростено', 'Ball bearing 6208 – simplified'),
    LT('По ISO 8826-1 търкалящият лагер е правоъгълник с изправен кръст. Двата му пръстена са хванати от двете страни – това е неподвижната опора.', 'By ISO 8826-1 a rolling bearing is a rectangle with an upright cross. Both its rings are held on both sides – this is the locating support.'),
  ),
  bearingB: N(
    LT('Ролков лагер NU 208 – опростено', 'Roller bearing NU 208 – simplified'),
    LT('Дебелата линия по оста е знакът на цилиндричната ролка (ISO 8826-2). Бордовете са само на външния пръстен – вътрешният се плъзга под ролките.', 'The thick line along the axis is the sign of a cylindrical roller (ISO 8826-2). The lips are on the outer ring only – the inner ring slides under the rollers.'),
  ),
  seal: N(LT('Радиални уплътнения', 'Radial shaft seals'), LT('По ISO 9222 уплътнението се рисува като правоъгълник с диагонал. Устната гледа към лагера.', 'By ISO 9222 a seal is drawn as a rectangle with a diagonal. The lip faces the bearing.')),
  span: N(
    LT(`Разстояние между лагерите ${SPAN} mm`, `Span between the bearings ${SPAN} mm`),
    LT('Мери се между средите на лагерите. Колкото по-голямо е спрямо конзолата, толкова по-малко товари колелото лагерите.', 'Measured between the middles of the bearings. The larger it is against the overhang, the less the pinion loads the bearings.'),
  ),
  overhang: N(
    LT(`Конзола ${OVERHANG} mm`, `Overhang ${OVERHANG} mm`),
    LT(`От средата на лагер B до средата на колелото. Лагер B носи F·(L + c)/L = 1,6 пъти силата на зъбите.`, 'From the middle of bearing B to the middle of the pinion. Bearing B carries F·(L + c)/L = 1.6 times the tooth force.'),
  ),
  fitShaft: N(
    LT('ø40 k5 – вътрешни пръстени', 'ø40 k5 – inner rings'),
    LT('Вътрешните пръстени се въртят спрямо товара: сядат с лек натяг, за да не се превъртат по вала.', 'The inner rings turn relative to the load: they sit with a light interference so that they do not creep round the shaft.'),
  ),
  fitHousing: N(
    LT('ø80 H7 – отвори в корпуса', 'ø80 H7 – housing bores'),
    LT('Външните пръстени стоят спрямо товара – свободна сглобка. Капаците ги притискат към рамената.', 'The outer rings stand still relative to the load – a clearance fit. The covers press them against the shoulders.'),
  ),
  fitPinion: N(LT('ø35 H7/k6 – колело на вала', 'ø35 H7/k6 – pinion on the shaft'), LT('Колелото е центрирано без хлабина; моментът минава през шпонката.', 'The pinion is centred with no play; the torque goes through the key.')),
  axisH: N(LT(`Височина на оста ${HOUSING.axisH} mm`, `Axis height ${HOUSING.axisH} mm`), LT('От опорната повърхнина на основата до оста на вала.', 'From the seating face of the base to the shaft axis.')),
  locating: N(
    LT('Неподвижна и плаваща опора', 'Locating and floating supports'),
    LT('Лагер A държи вала по оста и поема осовата сила. Лагер B оставя вала да се удължава: плаването е вътре в него.', 'Bearing A holds the shaft axially and takes the axial force. Bearing B lets the shaft grow: the float is inside it.'),
  ),
  bom: N(LT('Спецификация', 'Parts list'), LT('Всички детайли с номерата на позициите. Лагерите, шпонките, пръстенът, уплътненията и болтовете се купуват по означение.', 'Every part with its item number. The bearings, keys, ring, seals and screws are bought by their designation.')),
  pos1: N(LT('Поз. 1 – корпус', 'Item 1 – housing'), LT('Сив чугун EN-GJL-250, отворите обработени с едно установяване (виж лист 2).', 'Grey cast iron EN-GJL-250, the bores machined in one setting (see sheet 2).')),
  pos2: N(LT('Поз. 2 – капак A', 'Item 2 – cover A'), LT('Притиска външния пръстен на 6208 към рамото; през него и болтовете му минава осовата сила.', 'Presses the outer ring of the 6208 against the shoulder; the axial force goes through it and its screws.')),
  pos3: N(LT('Поз. 3 – капак B', 'Item 3 – cover B'), LT('Притиска външния пръстен на NU 208 към рамото.', 'Presses the outer ring of the NU 208 against the shoulder.')),
  pos4: N(LT('Поз. 4 – лагер 6208', 'Item 4 – bearing 6208'), LT(`Сачмен лагер ${BEARING_A.d} × ${BEARING_A.D} × ${BEARING_A.B} по ISO 15; C = 32,5 kN.`, `Ball bearing ${BEARING_A.d} × ${BEARING_A.D} × ${BEARING_A.B} to ISO 15; C = 32.5 kN.`)),
  pos5: N(LT('Поз. 5 – лагер NU 208', 'Item 5 – bearing NU 208'), LT(`Цилиндричен ролков лагер ${BEARING_B.d} × ${BEARING_B.D} × ${BEARING_B.B}; C = 62 kN. Разглобява се на два пръстена.`, `Cylindrical roller bearing ${BEARING_B.d} × ${BEARING_B.D} × ${BEARING_B.B}; C = 62 kN. It comes apart into its two rings.`)),
  pos6: N(LT('Поз. 6 – вал', 'Item 6 – shaft'), LT('Собствен детайл, C45 подобрена; лагерните шийки шлифовани.', 'Own part, C45 quenched and tempered; the bearing seats ground.')),
  pos7: N(LT('Поз. 7 – осигурителен пръстен', 'Item 7 – retaining ring'), LT('DIN 471 – 40 × 1,75 в канал ø37,5.', 'DIN 471 – 40 × 1.75 in a ø37.5 groove.')),
  pos8: N(LT('Поз. 8 – втулка', 'Item 8 – sleeve'), LT(`ø${SLEEVE.D} × ø${DIA.end} × ${SLEEVE.length}, закалена и шлифована – по нея лежи уплътнението.`, `ø${SLEEVE.D} × ø${DIA.end} × ${SLEEVE.length}, hardened and ground – the seal runs on it.`)),
  pos9: N(LT('Поз. 9 – косозъбо колело', 'Item 9 – helical pinion'), LT(`mn ${PINION.mn}, z ${PINION.z}, β ${PINION.beta}°, b ${PINION.b}; отвор ø35 H7 с канал 10 JS9.`, `mn ${PINION.mn}, z ${PINION.z}, β ${PINION.beta}°, b ${PINION.b}; bore ø35 H7 with a 10 JS9 keyway.`)),
  pos10: N(LT('Поз. 10 – шпонка на колелото', 'Item 10 – pinion key'), LT(`Призматична шпонка B ${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L} по DIN 6885-1.`, `Parallel key B ${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L} to DIN 6885-1.`)),
  pos11: N(LT('Поз. 11 – шпонка на съединителя', 'Item 11 – coupling key'), LT(`Призматична шпонка B ${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L} по DIN 6885-1.`, `Parallel key B ${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L} to DIN 6885-1.`)),
  pos12: N(LT('Поз. 12 – шайба с болт', 'Item 12 – end plate with screw'), LT('Шайба ø50 × 6 и болт M10 × 25 – 8.8 с фиксатор; затваря осовата верига на вала.', 'Plate ø50 × 6 and screw M10 × 25 – 8.8 with thread locker; closes the axial chain on the shaft.')),
  pos13: N(LT('Поз. 13 – уплътнения', 'Item 13 – seals'), LT(`${SEAL_A.d} × ${SEAL_A.D} × ${SEAL_A.length} и ${SEAL_B.d} × ${SEAL_B.D} × ${SEAL_B.length}, NBR, по ISO 6194.`, `${SEAL_A.d} × ${SEAL_A.D} × ${SEAL_A.length} and ${SEAL_B.d} × ${SEAL_B.D} × ${SEAL_B.length}, NBR, to ISO 6194.`)),
  heat: N(LT('Монтаж на лагерите', 'Fitting the bearings'), LT('Вътрешните пръстени – загрети до 100 °C; външният пръстен на NU 208 – с втулка през самия него.', 'The inner rings – warmed to 100 °C; the outer ring of the NU 208 – with a sleeve on that ring itself.')),
  grease: N(LT('Смазване', 'Greasing'), LT('Лагерите до 1/3 с литиева грес; догресяване през гресьорките на 2 000 h.', 'The bearings a third full of lithium grease; regreasing through the nipples every 2,000 h.')),
  turn: N(LT('Проверка след монтаж', 'Check after assembly'), LT('Валът се върти с ръка леко и без заяждане; осовата хлабина през лагер A е само вътрешната му хлабина.', 'The shaft turns by hand easily and without catching; the axial play through bearing A is only its internal clearance.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:1, лист 1 от 3.', 'An assembly drawing at 1:1, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  const X = (z: number): number => 110 + z;
  const Ya = 98;
  const Y = (r: number): number => Ya - r;
  const pts = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [X(z), Y(r)]);
  const mirror = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [z, -r]);
  const cut = (list: [number, number][], cls: string): string => path(pd(pts(list)), cls) + polyline(pts(list), 'thick', true);
  const both = (list: [number, number][], cls: string): string => cut(list, cls) + cut(mirror(list), cls);

  const { R, z0, z1, axisH } = HOUSING;
  const rb = HOUSING.bore / 2;
  const rr = HOUSING.relief / 2;
  let s = sheetStart() + moreHatches();
  let v = '';
  // Housing, cut: the tube above the axis, the tube with the foot below it.
  v += cut([[z0, R], [z1, R], [z1, rb], [Z.collar1, rb], [Z.collar1, rr], [Z.collar0, rr], [Z.collar0, rb], [z0, rb]], 'hatch2');
  v += cut([[z0, -rb], [Z.collar0, -rb], [Z.collar0, -rr], [Z.collar1, -rr], [Z.collar1, -rb], [z1, -rb], [z1, -R], [z1 - 8, -R], [z1 - 8, -axisH], [z0 + 8, -axisH], [z0 + 8, -R], [z0, -R]], 'hatch2');
  // Covers, cut: flange, spigot on the outer ring, a pocket for the seal.
  const coverPts = (side: -1 | 1, pocketR: number, clearR: number): [number, number][] => {
    const face = side < 0 ? z0 : z1;
    const ring = side < 0 ? Z.bearingA - BEARING_A.B / 2 : Z.bearingB + BEARING_B.B / 2;
    const out = face + side * COVER.t;
    const pocketIn = out - side * SEAL_A.length;
    return [[out, pocketR], [out, R], [face, R], [face, rb], [ring, rb], [ring, COVER.spigotRi], [face, COVER.spigotRi], [face, clearR], [pocketIn, clearR], [pocketIn, pocketR]];
  };
  v += both(coverPts(-1, SEAL_A.D / 2, SEAL_A.d / 2 + 0.8), 'hatch3');
  v += both(coverPts(1, SEAL_B.D / 2, SEAL_B.d / 2 + 0.8), 'hatch3');
  // Cover screws in view on the outer faces (heads).
  for (const [x, dir] of [[z0 - COVER.t, -1], [z1 + COVER.t, 1]] as [number, number][])
    for (const sg of [1, -1]) v += polyline(pts([[x, sg * (COVER.boltPcd / 2 - 6.5)], [x + dir * 5.3, sg * (COVER.boltPcd / 2 - 6.5)], [x + dir * 5.3, sg * (COVER.boltPcd / 2 + 6.5)], [x, sg * (COVER.boltPcd / 2 + 6.5)]]));
  // Sleeve and end plate, cut.
  v += both([[Z.step5, SLEEVE.d / 2], [Z.step5, SLEEVE.D / 2], [Z.sleeve1, SLEEVE.D / 2], [Z.sleeve1, SLEEVE.d / 2]], 'hatch');
  v += both([[Z.pinion1, END_PLATE.screw / 2 + 0.5], [Z.pinion1, END_PLATE.D / 2], [Z.pinion1 + END_PLATE.t, END_PLATE.D / 2], [Z.pinion1 + END_PLATE.t, END_PLATE.screw / 2 + 0.5]], 'hatch');
  // Screw head in view.
  v += polyline(pts([[Z.pinion1 + END_PLATE.t, 9.2], [Z.pinion1 + END_PLATE.t + 6.4, 9.2], [Z.pinion1 + END_PLATE.t + 6.4, -9.2], [Z.pinion1 + END_PLATE.t, -9.2]]), 'thick', true);
  // Pinion: the body cut to the root circle, the teeth in view; the keyway on top.
  const re = DIA.end / 2;
  const hubKw = re + PINION_KEY.t2 + 0.3;
  v += cut([[Z.pinion0, hubKw], [Z.pinion0, ROOT_D / 2], [Z.pinion1, ROOT_D / 2], [Z.pinion1, hubKw]], 'hatch2');
  v += cut([[Z.pinion0, -re], [Z.pinion0, -ROOT_D / 2], [Z.pinion1, -ROOT_D / 2], [Z.pinion1, -re]], 'hatch2');
  for (const sg of [1, -1]) {
    v += polyline(pts([[Z.pinion0, (sg * ROOT_D) / 2], [Z.pinion0, (sg * TIP_D) / 2], [Z.pinion1, (sg * TIP_D) / 2], [Z.pinion1, (sg * ROOT_D) / 2]]));
    v += line(X(Z.pinion0) - 3, Y((sg * PINION_D) / 2), X(Z.pinion1) + 3, Y((sg * PINION_D) / 2), 'center');
  }
  // Retaining ring, filled.
  for (const sg of [1, -1]) v += path(pd(pts([[Z.groove0, (sg * CIRCLIP.d) / 2], [Z.groove0, (sg * CIRCLIP.D) / 2], [Z.groove0 + CIRCLIP.t, (sg * CIRCLIP.D) / 2], [Z.groove0 + CIRCLIP.t, (sg * CIRCLIP.d) / 2]])), 'arrow');
  // Shaft in view; the keyways are covered by the keys on top.
  const rc = DIA.coupling / 2;
  const rsl = DIA.seal / 2;
  const rs = DIA.seat / 2;
  const rg = DIA.groove / 2;
  const rk = DIA.collar / 2;
  const top: [number, number][] = [
    [Z.shaftStart, rc - 1], [Z.shaftStart + 1, rc], [Z.couplingKey0, rc], [Z.couplingKey0, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc],
    [Z.step1, rc], [Z.step1, rsl], [Z.step2, rsl], [Z.step2, rs], [Z.groove0, rs], [Z.groove0, rg], [Z.groove1, rg], [Z.groove1, rs], [Z.collar0, rs], [Z.collar0, rk],
    [Z.collar1, rk], [Z.collar1, rs], [Z.step5, rs], [Z.step5, re], [Z.pinionKey0, re], [Z.pinionKey0, re - PINION_KEY.t1], [Z.pinionKey1, re - PINION_KEY.t1], [Z.pinionKey1, re],
    [Z.shaftEnd - 1, re], [Z.shaftEnd, re - 1],
  ];
  const inKeyway = (z: number): boolean => (z >= Z.couplingKey0 && z <= Z.couplingKey1) || (z >= Z.pinionKey0 && z <= Z.pinionKey1);
  v += polyline(pts([...top, ...mirror(top.filter(([z]) => !inKeyway(z))).reverse()]), 'thick', true);
  // Keys in view.
  const ckTop = rc - COUPLING_KEY.t1 + COUPLING_KEY.h;
  const pkTop = re - PINION_KEY.t1 + PINION_KEY.h;
  v += polyline(pts([[Z.couplingKey0, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc - COUPLING_KEY.t1], [Z.couplingKey1, ckTop], [Z.couplingKey0, ckTop]]), 'thick', true);
  v += polyline(pts([[Z.pinionKey0, re - PINION_KEY.t1], [Z.pinionKey1, re - PINION_KEY.t1], [Z.pinionKey1, pkTop], [Z.pinionKey0, pkTop]]), 'thick', true);
  // Grease nipples on top of the housing.
  for (const zc of [Z.bearingA, Z.bearingB]) v += polyline(pts([[zc - 4.5, R], [zc - 4.5, R + 5], [zc + 4.5, R + 5], [zc + 4.5, R]])) + `<circle class="thick" fill="none" cx="${X(zc)}" cy="${Y(R + 8)}" r="2.4"/>`;
  s += note('view', v, { x: X(Z.shaftStart), y: Y(R + 12), w: Z.pinion1 + END_PLATE.t + 7 - Z.shaftStart, h: R + 12 + axisH });

  // Bearings, simplified: A with the upright cross, B with the roller line.
  const box = (zc: number, sg: number, B: number): [number, number][] => pts([[zc - B / 2, (sg * BEARING_A.d) / 2], [zc + B / 2, (sg * BEARING_A.d) / 2], [zc + B / 2, (sg * BEARING_A.D) / 2], [zc - B / 2, (sg * BEARING_A.D) / 2]]);
  let bA = '';
  let bB = '';
  for (const sg of [1, -1]) {
    bA += polyline(box(Z.bearingA, sg, BEARING_A.B), 'thick', true);
    const ym = Y((sg * (BEARING_A.d + BEARING_A.D)) / 4);
    bA += line(X(Z.bearingA), ym - 4.5, X(Z.bearingA), ym + 4.5) + line(X(Z.bearingA) - 4.5, ym, X(Z.bearingA) + 4.5, ym);
    bB += polyline(box(Z.bearingB, sg, BEARING_B.B), 'thick', true);
    const yr = Y((sg * BEARING_B.rollers.pitchDiameter) / 2);
    bB += line(X(Z.bearingB) - BEARING_B.rollers.length / 2, yr, X(Z.bearingB) + BEARING_B.rollers.length / 2, yr) + line(X(Z.bearingB), yr - 3.5, X(Z.bearingB), yr + 3.5, 'thin');
  }
  s += note('bearingA', bA, { x: X(-9), y: Y(rb), w: 18, h: 2 * rb });
  s += note('bearingB', bB, { x: X(SPAN - 9), y: Y(rb), w: 18, h: 2 * rb });
  // Seals: rectangles with a diagonal.
  let sl = '';
  for (const [xc, sd] of [[z0 - COVER.t + SEAL_A.length / 2, SEAL_A], [z1 + COVER.t - SEAL_B.length / 2, SEAL_B]] as [number, typeof SEAL_A][])
    for (const sg of [1, -1]) {
      const q = pts([[xc - sd.length / 2, (sg * sd.d) / 2], [xc + sd.length / 2, (sg * sd.d) / 2], [xc + sd.length / 2, (sg * sd.D) / 2], [xc - sd.length / 2, (sg * sd.D) / 2]]);
      sl += polyline(q, 'thick', true) + line(q[0][0], q[0][1], q[2][0], q[2][1], 'thin');
    }
  s += note('seal', sl, { x: X(z0 - COVER.t), y: Y(SEAL_B.D / 2), w: z1 - z0 + 2 * COVER.t, h: SEAL_B.D });

  s += line(X(Z.shaftStart) - 6, Ya, X(Z.pinion1 + END_PLATE.t + 6.4) + 6, Ya, 'center');
  for (const zc of [Z.bearingA, Z.bearingB, Z.pinion]) s += line(X(zc), Y(R + 14), X(zc), Y(-axisH) + 4, 'center');

  // Dimensions.
  s += hd(X(Z.bearingA), Y(-axisH), X(Z.bearingB), Y(-axisH), Y(-axisH) + 9, String(SPAN), { note: 'span' });
  s += hd(X(Z.bearingB), Y(R + 14), X(Z.pinion), Y(R + 14), Y(R + 14) - 4, String(OVERHANG), { note: 'overhang' });
  s += vd(X(-30), Y(rsl), X(-30), Y(-rsl), X(-30), 'ø35', { size: 3 });
  s += vd(X(Z.bearingA + 5.5), Y(rs), X(Z.bearingA + 5.5), Y(-rs), X(Z.bearingA + 5.5), 'ø40 k5', { note: 'fitShaft', size: 3 });
  s += vd(X(Z.bearingB - 5.5), Y(rb), X(Z.bearingB - 5.5), Y(-rb), X(Z.bearingB - 5.5), 'ø80 H7', { note: 'fitHousing', size: 3 });
  s += vd(X(Z.pinion1 - 1.5), Y(re), X(Z.pinion1 - 1.5), Y(-re), X(Z.pinion1 - 1.5), 'ø35 H7/k6', { note: 'fitPinion', size: 3 });
  s += vd(X(Z.shaftStart) + 4, Ya, X(z0 + 8), Y(-axisH), X(Z.shaftStart) - 4, String(axisH), { note: 'axisH' });
  s += note('locating', text(X(Z.bearingA), Y(-axisH) + 17, T('неподвижна', 'locating'), { size: 2.8 }) + text(X(Z.bearingB), Y(-axisH) + 17, T('плаваща', 'floating'), { size: 2.8 }), {
    x: X(Z.bearingA) - 16,
    y: Y(-axisH) + 12,
    w: SPAN + 32,
    h: 7,
  });

  // Positions.
  s += balloon(1, X(40), Y(-70), X(20), Y(-axisH) + 2);
  s += balloon(2, X(z0 - 4), Y(R - 6), X(z0 - 22), Y(R) - 6);
  s += balloon(3, X(z1 + 4), Y(R - 6), X(z1 + 20), Y(R) - 6);
  s += balloon(4, X(Z.bearingA + 4), Y(rb - 4), X(Z.bearingA + 22), Y(R) - 10);
  s += balloon(5, X(Z.bearingB - 4), Y(rb - 4), X(Z.bearingB - 22), Y(R) - 10);
  s += balloon(6, X(50), Y(-12), X(50), Y(-rr) + 14);
  s += balloon(7, X(Z.groove0 + 0.8), Y(-21), X(-28), Y(-R) + 4);
  s += balloon(8, X(128), Y(-20), X(132), Y(-R) + 2);
  s += balloon(9, X(Z.pinion1 - 4), Y(TIP_D / 2 - 6), X(Z.pinion1 + 14), Y(TIP_D / 2) - 8);
  s += balloon(10, X(Z.pinionKey0 + 3), Y(pkTop - 2), X(Z.pinion0 - 6), Y(TIP_D / 2) - 10);
  s += balloon(11, X(-60), Y(ckTop - 2), X(-66), Y(R) - 4);
  s += balloon(12, X(Z.pinion1 + END_PLATE.t + 3), Y(-6), X(Z.pinion1 + 24), Y(-TIP_D / 2) + 2);
  s += balloon(13, X(z0 - COVER.t + 4), Y(-(SEAL_A.d + SEAL_A.D) / 4), X(z0 - 34), Y(-R) + 10);

  s += bomTable(230, 251, [
    { pos: 1, name: T('Корпус', 'Housing'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Капак A', 'Cover A'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 3, name: T('Капак B', 'Cover B'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 4, name: T('Лагер 6208', 'Bearing 6208'), qty: 1, spec: 'ISO 15' },
    { pos: 5, name: T('Лагер NU 208', 'Bearing NU 208'), qty: 1, spec: 'ISO 15' },
    { pos: 6, name: T('Вал', 'Shaft'), qty: 1, spec: 'C45 +QT' },
    { pos: 7, name: T('Пръстен 40 × 1,75', 'Ring 40 × 1.75'), qty: 1, spec: 'DIN 471' },
    { pos: 8, name: T('Дистанционна втулка', 'Spacer sleeve'), qty: 1, spec: 'C45' },
    { pos: 9, name: T('Косозъбо колело z 22', 'Helical pinion z 22'), qty: 1, spec: '18CrNiMo7-6' },
    { pos: 10, name: T(`Шпонка B ${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L}`, `Key B ${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L}`), qty: 1, spec: 'DIN 6885-1' },
    { pos: 11, name: T(`Шпонка B ${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L}`, `Key B ${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L}`), qty: 1, spec: 'DIN 6885-1' },
    { pos: 12, name: T('Шайба с болт M10', 'End plate, screw M10'), qty: 1, spec: 'S355 / 8.8' },
    { pos: 13, name: T('Радиално уплътнение', 'Radial shaft seal'), qty: 2, spec: 'ISO 6194' },
  ], [10, 66, 10, 94]);
  s += notesBlock(26, 222, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Вътрешните пръстени – загрети до 100 °C, без удари.', '1. The inner rings – warmed to 100 °C, no blows.'), key: 'heat' },
    { t: T('2. Лагерите – до 1/3 с литиева грес.', '2. The bearings – a third full of lithium grease.'), key: 'grease' },
    { t: T('3. Валът се върти с ръка леко, без заяждане.', '3. The shaft turns by hand easily, without catching.'), key: 'turn' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Лагерен възел', 'Bearing arrangement'),
    material: T('Сглобка', 'Assembly'),
    scale: '1:1',
    number: 'MD-BU-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('8,6 kg', '8.6 kg'),
  });
  return s + sheetEnd();
}
