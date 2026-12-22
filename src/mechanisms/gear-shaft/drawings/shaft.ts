/**
 * Detail drawing of the stepped shaft (scale 1:1): the outline with both keyways on top, the retaining ring
 * groove, the lengths chained from the locating face, the fits, the fillets and roughness, and the
 * cross-sections C–C and D–D through the keyways at 2:1.
 */
import type { DrawingNote } from '../../../core/types';
import { leader, line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, hd, LT, N, notesBlock, T, vd } from '../../common/drafting';
import { COUPLING_KEY, DIA, GEAR_KEY, Z } from '../params';

export const shaftNotes: Record<string, DrawingNote> = {
  coupling: N(LT('ø30 k6 – край за съединителя', 'ø30 k6 – coupling end'), LT('Тук сяда главината на съединителя с шпонка 8 × 7. Само усукване – огъващият момент е нула.', 'The coupling hub sits here on an 8 × 7 key. Torsion only – the bending moment is zero.')),
  bearing: N(LT('ø35 k6 – лагерни шийки', 'ø35 k6 – bearing seats'), LT('За вътрешния пръстен на 6207. Шлифовани, Ra 0,8.', 'For the inner ring of the 6207. Ground, Ra 0.8.')),
  collar: N(
    LT('Рамо ø44', 'Collar ø44'),
    LT('Упор за лагер A от едната страна и за колелото от другата. Височината 4,5 mm над ø35 стига за лагера (минимум da = 42 mm по каталог).', 'The stop for bearing A on one side and for the gear on the other. Its 4.5 mm height over ø35 is enough for the bearing (catalogue minimum da = 42 mm).'),
  ),
  seat: N(LT('ø40 k6 – седло за колелото', 'ø40 k6 – gear seat'), LT('Продължава до лагер B; втулката лежи на него.', 'It runs on to bearing B; the sleeve sits on it.')),
  groove: N(LT('Канал за пръстен ø33 × 1,6', 'Ring groove ø33 × 1.6'), LT('По DIN 471 за вал ø35: дъно ø33, ширина 1,6 H13. Ръбът на канала откъм лагера е остър, за да опре пръстенът.', 'By DIN 471 for a ø35 shaft: bottom ø33, width 1.6 H13. The groove edge towards the bearing is sharp so that the ring bears on it.')),
  len: N(LT('Обща дължина 203 mm', 'Overall length 203 mm'), LT('Сумата на участъците.', 'The sum of the steps.')),
  base: N(
    LT('Размери от рамото', 'Sizes from the collar'),
    LT('Дължините се дават от челата на рамото – то е базата, към която опират лагер A и колелото. Така грешките не се натрупват по веригата.', 'Lengths are given from the faces of the collar – it is the base that bearing A and the gear bear on. That way errors do not pile up along the chain.'),
  ),
  kwC: N(LT('Канал 8 N9 × 32', 'Keyway 8 N9 × 32'), LT('За шпонката на съединителя; 7 mm от челото.', 'For the coupling key; 7 mm from the end.')),
  kwD: N(LT('Канал 12 N9 × 24', 'Keyway 12 N9 × 24'), LT('Под колелото, 3 mm от рамото – краят на канала и рамото не трябва да съвпадат.', 'Under the gear, 3 mm from the collar – the end of the keyway and the collar must not coincide.')),
  sectionC: N(LT('Сечение C–C, 2:1', 'Section C–C, 2:1'), LT('През канала на края за съединителя: ширина 8 N9, дъно 26 −0,2.', 'Through the keyway of the coupling end: width 8 N9, bottom 26 −0.2.')),
  sectionD: N(LT('Сечение D–D, 2:1', 'Section D–D, 2:1'), LT('През канала под колелото: ширина 12 N9, дъно 35 −0,2.', 'Through the keyway under the gear: width 12 N9, bottom 35 −0.2.')),
  cutC: N(LT('Следа на сечението C–C', 'Cutting plane C–C'), LT('Сечението е начертано под изгледа.', 'The section is drawn below the view.')),
  cutD: N(LT('Следа на сечението D–D', 'Cutting plane D–D'), LT('Сечението е начертано под изгледа.', 'The section is drawn below the view.')),
  n9: N(LT('Ширина на канала N9', 'Keyway width N9'), LT('Шпонката h9 влиза с лек натиск и не се клати.', 'The h9 key goes in with a light press and does not rock.')),
  depthC: N(LT('26 −0,2', '26 −0.2'), LT('d − t1 = 30 − 4: мери се с микрометър от дъното до другата страна.', 'd − t1 = 30 − 4: measured with a micrometer from the bottom to the other side.')),
  depthD: N(LT('35 −0,2', '35 −0.2'), LT('d − t1 = 40 − 5.', 'd − t1 = 40 − 5.')),
  ra: N(LT('Ra 0,8 по лагерните шийки', 'Ra 0.8 on the bearing seats'), LT('Шлифовано. Останалите повърхнини Ra 3,2.', 'Ground. The other surfaces Ra 3.2.')),
  fillet: N(
    LT('Закръгления R1 при рамото', 'Fillets R1 at the collar'),
    LT('Острият ъгъл при стъпалото е концентратор – при огъване с въртене оттам тръгва умората. R1 е по-малко от фаската 1,5 на лагера, за да опре той плътно.', 'A sharp corner at a step is a stress raiser – fatigue starts there under rotating bending. R1 is smaller than the bearing’s 1.5 chamfer so that it bears fully.'),
  ),
  mat: N(LT('Материал C45, подобрен', 'Material C45, quenched and tempered'), LT('220–260 HB: добра якост на умора и обработваемост.', '220–260 HB: good fatigue strength and machinability.')),
  runout: N(LT('Биене ≤ 0,02 mm', 'Run-out ≤ 0.02 mm'), LT('Седлото за колелото спрямо оста на лагерните шийки – иначе колелото „играе“ при въртене.', 'The gear seat relative to the axis of the bearing seats – otherwise the gear wobbles as it turns.')),
  iso2768: N(LT('Общи допуски ISO 2768-m', 'General tolerances ISO 2768-m'), LT('Средният клас, напр. ±0,3 mm за 120…400 mm.', 'The medium class, e.g. ±0.3 mm for 120…400 mm.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Мащаб 1:1, сеченията 2:1, лист 2 от 3.', 'Scale 1:1, the sections 2:1, sheet 2 of 3.')),
};

/** A keyed cross-section at 2:1 centred at (cx, cy). */
function keyedSection(cx: number, cy: number, d: number, k: { b: number; t1: number }, key: string): string {
  const rr = d;
  const b2 = k.b;
  const yk = Math.sqrt(rr * rr - b2 * b2);
  const ybot = (d / 2 - k.t1) * 2;
  const sec = `M${cx + b2} ${cy - yk}A${rr} ${rr} 0 1 1 ${cx - b2} ${cy - yk}L${cx - b2} ${cy - ybot}L${cx + b2} ${cy - ybot}Z`;
  return note(key, path(sec, 'hatch') + `<path class="thick" fill="none" d="${sec}"/>` + line(cx - rr - 5, cy, cx + rr + 5, cy, 'center') + line(cx, cy - rr - 5, cx, cy + rr + 5, 'center'), {
    x: cx - rr,
    y: cy - rr,
    w: 2 * rr,
    h: 2 * rr,
  });
}

export function shaftSvg(): string {
  const X = (z: number): number => 112 + z;
  const Ya = 78;
  const Y = (r: number): number => Ya - r;
  const pts = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [X(z), Y(r)]);
  const rc = DIA.coupling / 2;
  const rb = DIA.bearing / 2;
  const rk = DIA.collar / 2;
  const rs = DIA.seat / 2;
  const rg = DIA.groove / 2;
  let s = sheetStart();
  const top: [number, number][] = [
    [Z.shaftStart, rc - 1], [Z.shaftStart + 1, rc], [Z.couplingKey0, rc], [Z.couplingKey0, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc - COUPLING_KEY.t1], [Z.couplingKey1, rc],
    [Z.step1, rc], [Z.step1, rb], [Z.collar0, rb], [Z.collar0, rk], [Z.collar1, rk], [Z.collar1, rs], [Z.gearKey0, rs], [Z.gearKey0, rs - GEAR_KEY.t1], [Z.gearKey1, rs - GEAR_KEY.t1], [Z.gearKey1, rs],
    [Z.step4, rs], [Z.step4, rb], [Z.groove0, rb], [Z.groove0, rg], [Z.groove1, rg], [Z.groove1, rb], [Z.shaftEnd - 1, rb], [Z.shaftEnd, rb - 1],
  ];
  const inKeyway = (z: number): boolean => (z >= Z.couplingKey0 && z <= Z.couplingKey1) || (z >= Z.gearKey0 && z <= Z.gearKey1);
  const bottom = top.filter(([z]) => !inKeyway(z)).map(([z, r]): [number, number] => [z, -r]).reverse();
  s += polyline(pts([...top, ...bottom]), 'thick', true);
  for (const z of [Z.shaftStart + 1, Z.shaftEnd - 1]) s += line(X(z), Y(rb - 1), X(z), Y(-(rb - 1)), 'thin');
  s += note('kwC', line(X(Z.couplingKey0), Y(rc - COUPLING_KEY.t1), X(Z.couplingKey1), Y(rc - COUPLING_KEY.t1), 'thick'), { x: X(Z.couplingKey0), y: Y(rc) - 1, w: COUPLING_KEY.L, h: COUPLING_KEY.t1 + 2 });
  s += note('kwD', line(X(Z.gearKey0), Y(rs - GEAR_KEY.t1), X(Z.gearKey1), Y(rs - GEAR_KEY.t1), 'thick'), { x: X(Z.gearKey0), y: Y(rs) - 1, w: GEAR_KEY.L, h: GEAR_KEY.t1 + 2 });
  s += line(X(Z.shaftStart) - 8, Ya, X(Z.shaftEnd) + 8, Ya, 'center');

  // Diameters.
  s += vd(X(-50), Y(rc), X(-50), Y(-rc), X(-50), 'ø30 k6', { note: 'coupling', size: 3 });
  s += vd(X(-6), Y(rb), X(-6), Y(-rb), X(-6), 'ø35 k6', { note: 'bearing', size: 3 });
  s += vd(X(17), Y(rk), X(17), Y(-rk), X(17), 'ø44', { note: 'collar', size: 3 });
  s += vd(X(80), Y(rs), X(80), Y(-rs), X(80), 'ø40 k6', { note: 'seat', size: 3 });
  s += vd(X(122), Y(rb), X(122), Y(-rb), X(122), 'ø35 k6', { note: 'bearing', size: 3 });
  s += leader(X(Z.groove0 + 0.8), Y(-rg), X(Z.shaftEnd) + 10, Y(-rb) + 10, T('ø33 × 1,6', 'ø33 × 1.6'), 'groove');
  // Lengths from the collar faces (the base), and overall.
  const yl = Y(-rk);
  s += hd(X(Z.shaftStart), Y(-rc), X(Z.collar0), Y(-rk), yl + 9, comma(Z.collar0 - Z.shaftStart, 1), { note: 'base' });
  s += hd(X(Z.collar0), Y(-rk), X(Z.collar1), Y(-rk), yl + 9, comma(Z.collar1 - Z.collar0, 1), { note: 'base', outside: true });
  s += hd(X(Z.collar1), Y(-rk), X(Z.groove0), Y(-rb), yl + 9, comma(Z.groove0 - Z.collar1, 1), { note: 'base' });
  s += hd(X(Z.step1), Y(-rb), X(Z.collar0), Y(-rk), yl + 18, comma(Z.collar0 - Z.step1, 1), { note: 'base' });
  s += hd(X(Z.collar1), Y(-rk), X(Z.step4), Y(-rb), yl + 18, comma(Z.step4 - Z.collar1, 1), { note: 'base' });
  s += hd(X(Z.shaftStart), Y(-rc), X(Z.shaftEnd), Y(-rb), yl + 27, String(Z.shaftEnd - Z.shaftStart), { note: 'len' });
  s += hd(X(Z.couplingKey0), Y(rc - COUPLING_KEY.t1), X(Z.couplingKey1), Y(rc - COUPLING_KEY.t1), Y(rk) - 6, String(COUPLING_KEY.L), { note: 'kwC' });
  s += hd(X(Z.gearKey0), Y(rs - GEAR_KEY.t1), X(Z.gearKey1), Y(rs - GEAR_KEY.t1), Y(rk) - 6, String(GEAR_KEY.L), { note: 'kwD' });
  s += hd(X(Z.collar1), Y(rk), X(Z.gearKey0), Y(rs), Y(rk) - 6, String(Z.gearKey0 - Z.collar1), { note: 'kwD', outside: true });
  s += roughness(X(-26), Y(rb), '0,8', 'ra');
  s += roughness(X(116), Y(rb), '0,8', 'ra');
  s += note('fillet', text(X(Z.collar0) - 1, Y(-rk) + 4.5, 'R1', { size: 2.8, anchor: 'end' }) + text(X(Z.collar1) + 1, Y(-rk) + 4.5, 'R1', { size: 2.8, anchor: 'start' }), {
    x: X(Z.collar0) - 8,
    y: Y(-rk) + 1,
    w: Z.collar1 - Z.collar0 + 16,
    h: 6,
  });

  // Cutting planes and the sections at 2:1 under the view.
  const plane = (z: number, r: number, l: string, key: string): string => {
    let cp = line(X(z), Y(r) - 7, X(z), Y(r) - 1, 'thick') + line(X(z), Y(-r) + 1, X(z), Y(-r) + 7, 'thick');
    cp += text(X(z) + 3, Y(r) - 3, l, { size: 4.2, anchor: 'start' }) + text(X(z) + 3, Y(-r) + 7, l, { size: 4.2, anchor: 'start' });
    return note(key, cp, { x: X(z) - 3, y: Y(r) - 9, w: 12, h: 2 * r + 18 });
  };
  s += plane((Z.couplingKey0 + Z.couplingKey1) / 2 - 6, rc, 'C', 'cutC');
  s += plane((Z.gearKey0 + Z.gearKey1) / 2, rs, 'D', 'cutD');
  const cyS = 186;
  const cxC = 92;
  const cxD = 196;
  s += keyedSection(cxC, cyS, DIA.coupling, COUPLING_KEY, 'sectionC');
  s += text(cxC, cyS - DIA.coupling - 9, T('C–C (2:1)', 'C–C (2:1)'), { size: 4.2 });
  s += hd(cxC - COUPLING_KEY.b, cyS - (rc - COUPLING_KEY.t1) * 2, cxC + COUPLING_KEY.b, cyS - (rc - COUPLING_KEY.t1) * 2, cyS - DIA.coupling - 3, '8 N9', { note: 'n9', size: 3 });
  s += vd(cxC + COUPLING_KEY.b, cyS - (rc - COUPLING_KEY.t1) * 2, cxC, cyS + DIA.coupling, cxC + DIA.coupling + 10, '26', { note: 'depthC', tol: ['0', '−0,2'] });
  s += keyedSection(cxD, cyS, DIA.seat, GEAR_KEY, 'sectionD');
  s += text(cxD, cyS - DIA.seat - 9, T('D–D (2:1)', 'D–D (2:1)'), { size: 4.2 });
  s += hd(cxD - GEAR_KEY.b, cyS - (rs - GEAR_KEY.t1) * 2, cxD + GEAR_KEY.b, cyS - (rs - GEAR_KEY.t1) * 2, cyS - DIA.seat - 3, '12 N9', { note: 'n9', size: 3 });
  s += vd(cxD + GEAR_KEY.b, cyS - (rs - GEAR_KEY.t1) * 2, cxD, cyS + DIA.seat, cxD + DIA.seat + 10, '35', { note: 'depthD', tol: ['0', '−0,2'] });

  s += notesBlock(262, 170, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. C45, подобрен до 220…260 HB.', '1. C45, quenched and tempered to 220…260 HB.'), key: 'mat' },
    { t: T('2. Биене на ø40 спрямо ø35 ≤ 0,02 mm.', '2. Run-out of ø40 to ø35 ≤ 0.02 mm.'), key: 'runout' },
    { t: T('3. Общи допуски ISO 2768-m.', '3. General tolerances ISO 2768-m.'), key: 'iso2768' },
  ], 140);
  s += titleBlock(410, 287, {
    name: T('Вал', 'Shaft'),
    material: 'C45 +QT',
    scale: '1:1',
    number: 'MD-GS-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('1,7 kg', '1.7 kg'),
  });
  return s + sheetEnd();
}
