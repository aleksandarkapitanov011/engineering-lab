/**
 * Detail drawing of the sliding gear (A3, 1:1): an axial section through two of the spline grooves and the end view
 * with the splined bore; the ISO 14 hub tolerances, the centring diameter as datum A, the symmetry of the splines,
 * the run-out of the teeth and of the fork groove, and the tables of the gear and the spline data. Every number
 * comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { spanMeasurement } from '../../../core/involute';
import { arrowHead, circle, line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { datum, fcf } from '../../../ui/gdt';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { gearMass, splinePoints } from './assembly';
import { COLLAR, GEAR1, GEAR_STEEL, HUB_L, HUB_Z, SPLINE, TOL } from '../params';

type Pt = [number, number];
const span = spanMeasurement(GEAR1.m, GEAR1.z, GEAR1.alphaDeg);
const hubDesig = `ISO 14 – ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`;

export const gearNotes: Record<string, DrawingNote> = {
  section: N(LT('Осов разрез', 'Axial section'), LT('Разрезът минава през два от каналите на шлицовия отвор: там главината започва от големия диаметър D. Зад него се виждат върховете на шлиците (малкият диаметър d).', 'The section passes through two of the grooves of the splined bore: there the hub starts at the major diameter D. Behind it the tips of the splines (the minor diameter d) can be seen.')),
  end: N(LT('Изглед отстрани', 'End view'), LT('Зъбите са опростени: върховата окръжност с дебела линия, делителната – с щрихпунктирна. Шлицовият отвор е начертан изцяло.', 'The teeth are simplified: the tip circle as a thick line, the pitch circle as a chain line. The splined bore is drawn in full.')),
  d: N(
    LT(`ø${SPLINE.d} ${TOL.d.hole.name} – база A`, `ø${SPLINE.d} ${TOL.d.hole.name} – datum A`),
    LT(
      `Центриращият диаметър: 0 … +${TOL.d.hole.upper} µm, шлифован след закаляването. От него се мерят зъбите, челата и канала – на вала той става оста на въртене.`,
      `The centring diameter: 0 … +${TOL.d.hole.upper} µm, ground after hardening. The teeth, the faces and the groove are measured from it – on the shaft it becomes the axis of rotation.`,
    ),
  ),
  D: N(LT(`ø${SPLINE.D} ${TOL.D.hole.name}`, `ø${SPLINE.D} ${TOL.D.hole.name}`), LT(`0 … +${TOL.D.hole.upper} µm: дъното на каналите не носи и не центрира, затова допускът е широк.`, `0 … +${TOL.D.hole.upper} µm: the bottom of the grooves neither carries nor centres, so the tolerance is wide.`)),
  B: N(
    LT(`${SPLINE.B} ${TOL.B.hole.name}`, `${SPLINE.B} ${TOL.B.hole.name}`),
    LT(
      `Ширината на каналите: 0 … +${TOL.B.hole.upper} µm. ISO 14 иска H11 за главина, закалена след протеглянето (H9 за незакалена) – закаляването я изкривява малко.`,
      `The width of the grooves: 0 … +${TOL.B.hole.upper} µm. ISO 14 asks for H11 in a hub hardened after broaching (H9 if not hardened) – the hardening distorts it a little.`,
    ),
  ),
  sym: N(LT('Симетричност 0,015 към A', 'Symmetry 0.015 to A'), LT('ISO 14, таблица 3 (IT7 за B 7 … 10). Несиметрични канали карат само част от шлиците да носят – натискът по тях расте.', 'ISO 14, table 3 (IT7 for B 7 … 10). Grooves out of symmetry let only some of the splines carry – the pressure on them grows.')),
  runout: N(LT('Биене 0,04 към A', 'Run-out 0.04 to A'), LT('Зъбите се шлифоват спрямо центриращия отвор: биещо колело дава променлив луфт и шум.', 'The teeth are ground from the centring bore: a gear that runs out gives a varying backlash and noise.')),
  grooveRun: N(LT('Челно биене 0,05 на канала', 'Axial run-out 0.05 of the groove'), LT('Щом флангът на канала бие, вилката се трие в него при всеки оборот и пластините ѝ се износват.', 'If the flank of the groove runs out, the fork rubs on it every turn and its pads wear.')),
  perp: N(LT('Перпендикулярност 0,02 към A', 'Perpendicularity 0.02 to A'), LT('Челото на зъбния венец е базата за проверка на зъбите и опира в рамото, когато колелото е зацепено.', 'The face of the rim is the reference for checking the teeth and rests on the shoulder when the gear is in mesh.')),
  chamfer: N(LT('Фаски 1 × 45° на шлиците', 'Chamfers 1 × 45° on the splines'), LT('На двете чела: колелото трябва да намира шлиците на вала и от двете страни, без да закачва ръбовете им.', 'On both faces: the gear has to find the splines of the shaft from either side without catching their edges.')),
  hubL: N(LT(`Главина ${HUB_L}`, `Hub ${HUB_L}`), LT('Дължината на шлицовия отвор е дължината, по която носят фланговете: по-дълга главина – по-малък натиск.', 'The length of the splined bore is the length the flanks carry on: a longer hub – a lower pressure.')),
  groove: N(LT(`Канал ${COLLAR.grooveW} × ø${COLLAR.grooveD}`, `Groove ${COLLAR.grooveW} × ø${COLLAR.grooveD}`), LT('За полупръстена на вилката. Фланговете му се шлифоват – по тях вилката бута колелото.', 'For the half ring of the fork. Its flanks are ground – the fork pushes the gear by them.')),
  collar: N(LT(`Яка ø${COLLAR.D}`, `Collar ø${COLLAR.D}`), LT('Яката носи канала за вилката встрани от зъбите, така че вилката не пречи на зацепването.', 'The collar carries the groove for the fork beside the teeth, so that the fork keeps out of the mesh.')),
  da: N(LT(`ø${GEAR1.da} h11`, `ø${GEAR1.da} h11`), LT(`da = d + 2m = ${GEAR1.d} + ${2 * GEAR1.m}.`, `da = d + 2m = ${GEAR1.d} + ${2 * GEAR1.m}.`)),
  b: N(LT(`b = ${GEAR1.b}`, `b = ${GEAR1.b}`), LT('Ширина на зъбите, колкото тази на насрещното колело.', 'The face width, the same as the mating gear’s.')),
  table: N(LT('Данни за зъбите', 'Gear data'), LT('Таблицата е част от чертежа: без нея зъбите не могат да се изработят и проверят.', 'The table is part of the drawing: without it the teeth cannot be cut and checked.')),
  W: N(LT(`W през ${span.k} зъба`, `W over ${span.k} teeth`), LT(`Размер през зъби: W = m·cos α·[π(k − 0,5) + z·inv α] = ${comma(span.W, 3)} mm.`, `Span measurement: W = m·cos α·[π(k − 0.5) + z·inv α] = ${span.W.toFixed(3)} mm.`)),
  spline: N(LT('Данни за шлиците', 'Spline data'), LT(`Главина ${hubDesig}, центриране по d. Проверява се с комплексен шлицов калибър-тапа „минава“ и с поелементни калибри „не минава“ (ISO 14, т. 6).`, `Hub ${hubDesig}, centred on d. Checked with a GO composite spline plug gauge and NOT GO gauges element by element (ISO 14, clause 6).`)),
  heat: N(
    LT('Циментиране 58 … 62 HRC', 'Case-hardened 58 … 62 HRC'),
    LT(
      `${GEAR_STEEL.name}: цементационен слой 0,6 … 0,9 mm на зъбите и на шлиците. Твърдите флангове на каналите понасят плъзгането по вала, без да се износват.`,
      `${GEAR_STEEL.name}: a case 0.6 … 0.9 mm deep on the teeth and on the splines. The hard flanks of the grooves take the sliding on the shaft without wearing.`,
    ),
  ),
  order: N(LT('Протегляне преди закаляване', 'Broaching before hardening'), LT('Шлиците се протеглят в мекия детайл; след закаляването се шлифуват само d и зъбите. Затова B е H11.', 'The splines are broached in the soft part; after hardening only d and the teeth are ground. That is why B is H11.')),
  'ra-general': N(LT('Ra 6,3 – обща грапавост', 'Ra 6.3 – general roughness'), LT('Неработните повърхнини. Отворът, челата и зъбите са означени отделно.', 'The surfaces that do not work. The bore, the faces and the teeth are marked separately.')),
  rz: N(LT('Ra 0,8 на d', 'Ra 0.8 on d'), LT('Шлифованият центриращ отвор: гладък, за да не се износва при плъзгането.', 'The ground centring bore: smooth, so that it does not wear while sliding.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Работен чертеж на плъзгащото се колело, мащаб 1:1, лист 2 от 3.', 'The detail drawing of the sliding gear, scale 1:1, sheet 2 of 3.')),
};

export function gearSvg(): string {
  let s = sheetStart() + moreHatches();
  const x0 = 104;
  const y0 = 142;
  const X = (z: number): number => x0 + z;
  const Y = (r: number): number => y0 - r;
  const P = (list: Pt[]): Pt[] => list.map(([z, r]) => [X(z), Y(r)]);
  const mirror = (list: Pt[]): Pt[] => list.map(([z, r]) => [z, -r]);
  const ri = SPLINE.d / 2;
  const ro = SPLINE.D / 2;
  const ra = GEAR1.da / 2;
  const rc = COLLAR.D / 2;
  const g0 = HUB_Z.groove - COLLAR.grooveW / 2;
  const g1 = HUB_Z.groove + COLLAR.grooveW / 2;
  const prof: Pt[] = [
    [HUB_Z.start + 1, ro],
    [HUB_Z.end - 1, ro],
    [HUB_Z.end, ro + 1],
    [HUB_Z.end, rc - 1],
    [HUB_Z.end - 1, rc],
    [g1, rc],
    [g1, COLLAR.grooveD / 2],
    [g0, COLLAR.grooveD / 2],
    [g0, rc],
    [HUB_Z.teethEnd, rc],
    [HUB_Z.teethEnd, ra - 1],
    [HUB_Z.teethEnd - 1, ra],
    [HUB_Z.start + 1, ra],
    [HUB_Z.start, ra - 1],
    [HUB_Z.start, ro + 1],
  ];
  let sec = '';
  for (const q of [prof, mirror(prof)]) sec += path(pd(P(q)), 'hatch2') + polyline(P(q), 'thick', true);
  for (const sg of [1, -1]) {
    sec += line(X(HUB_Z.start), Y(sg * GEAR1.df / 2), X(HUB_Z.teethEnd), Y(sg * GEAR1.df / 2), 'thick');
    sec += line(X(HUB_Z.start - 4), Y(sg * GEAR1.d / 2), X(HUB_Z.teethEnd + 4), Y(sg * GEAR1.d / 2), 'center');
    // The tips of the splines behind the plane (the minor diameter d) and the chamfers at both ends.
    sec += line(X(HUB_Z.start + 1), Y(sg * ri), X(HUB_Z.end - 1), Y(sg * ri), 'thick');
  }
  for (const z of [HUB_Z.start + 1, HUB_Z.end - 1]) for (const sg of [1, -1]) sec += line(X(z), Y(sg * ri), X(z), Y(sg * ro), 'thick');
  s += note('section', sec, { x: X(HUB_Z.start), y: Y(ra), w: HUB_L, h: 2 * ra });
  s += line(X(HUB_Z.start - 8), Y(0), X(HUB_Z.end + 8), Y(0), 'center');

  // Dimensions of the section.
  s += hd(X(HUB_Z.start), Y(ra), X(HUB_Z.teethEnd), Y(ra), Y(ra) - 7, String(GEAR1.b), { note: 'b', size: 3 });
  s += hd(X(HUB_Z.start), Y(ra), X(HUB_Z.end), Y(rc), Y(ra) - 15, String(HUB_L), { note: 'hubL' });
  s += hd(X(g0), Y(-rc), X(g1), Y(-rc), Y(-ra) + 6, String(COLLAR.grooveW), { note: 'groove', size: 3 });
  s += hd(X(HUB_Z.start), Y(-ra), X(g0), Y(-rc), Y(-ra) + 14, String(g0 - HUB_Z.start), { note: 'groove', size: 3 });
  s += vd(X(HUB_Z.start), Y(ra), X(HUB_Z.start), Y(-ra), X(HUB_Z.start) - 14, `ø${GEAR1.da} h11`, { note: 'da' });
  s += vd(X(HUB_Z.end), Y(rc), X(HUB_Z.end), Y(-rc), X(HUB_Z.end) + 14, `ø${COLLAR.D}`, { note: 'collar', size: 3 });
  s += vd(X(HUB_Z.groove), Y(COLLAR.grooveD / 2), X(HUB_Z.groove), Y(-COLLAR.grooveD / 2), X(HUB_Z.end) + 26, `ø${COLLAR.grooveD}`, { note: 'groove', size: 3 });
  s += note('chamfer', line(X(HUB_Z.end - 0.5), Y(ro + 0.5), X(HUB_Z.end + 8), Y(ro + 12), 'thin') + line(X(HUB_Z.end + 8), Y(ro + 12), X(HUB_Z.end + 24), Y(ro + 12), 'thin') + text(X(HUB_Z.end + 9), Y(ro + 12) - 1, '1 × 45°', { size: 3, anchor: 'start' }), { x: X(HUB_Z.end + 7), y: Y(ro + 12) - 6, w: 18, h: 8 });
  s += fcf(X(HUB_Z.start) - 50, Y(ra) - 14, 'perp', T('0,02', '0.02'), ['A'], { to: [X(HUB_Z.start), Y(ra - 8)], from: 'right', note: 'perp' });
  s += fcf(X(HUB_Z.end) + 4, Y(-ra) + 22, 'runout', T('0,05', '0.05'), ['A'], { to: [X(g1), Y(-rc + 2)], from: 'left', note: 'grooveRun' });
  s += note('ra-general', text(372, 238, T('Ra 6,3 (√)', 'Ra 6.3 (√)'), { size: 4, anchor: 'end' }), { x: 332, y: 232, w: 42, h: 9 });
  s += text(X(HUB_Z.start) - 20, Y(ra) - 24, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });

  // End view with the splined bore.
  const cx = 236;
  const cy = y0;
  let ev = circle(cx, cy, ra, 'thick') + circle(cx, cy, GEAR1.d / 2, 'center') + circle(cx, cy, GEAR1.df / 2, 'thin');
  ev += circle(cx, cy, rc, 'hidden-line');
  const bore = splinePoints(cx, cy, 1, ri, ro);
  ev += polyline(bore, 'thick', true);
  ev += line(cx - ra - 6, cy, cx + ra + 6, cy, 'center') + line(cx, cy - ra - 6, cx, cy + ra + 6, 'center');
  s += note('end', ev, { x: cx - ra, y: cy - ra, w: 2 * ra, h: 2 * ra });
  // The bore: d (datum A) on a land, D at the bottom of the top groove, the width B of the bottom groove.
  const at = (deg: number, r: number): Pt => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];
  const leaderTo = (key: string, p: Pt, label: string, lx: number, ly: number): string => {
    const right = lx > p[0];
    const w = label.length * 1.9 + 4;
    const x3 = right ? lx + w : lx - w;
    return note(key, line(p[0], p[1], lx, ly, 'thin') + arrowHead(p[0], p[1], Math.atan2(p[1] - ly, p[0] - lx), 2.8) + line(lx, ly, x3, ly, 'thin') + text(Math.min(lx, x3) + 1, ly - 1, label, { size: 3, anchor: 'start' }), { x: Math.min(lx, x3), y: ly - 6, w, h: 8 });
  };
  s += leaderTo('d', at(112.5, ri), `ø${SPLINE.d} ${TOL.d.hole.name} (+0${T(',', '.')}025/0)`, cx - 36, cy - ra - 12);
  s += leaderTo('D', at(90, ro), `ø${SPLINE.D} ${TOL.D.hole.name}`, cx + 34, cy - ra - 12);
  s += leaderTo('B', at(-90 + 8, ro), `${SPLINE.N} × ${SPLINE.B} ${TOL.B.hole.name}`, cx + 40, cy + ra + 12);
  const land = (deg: number): Pt => at(deg, ri);
  s += datum(...land(157.5), 'A', 'left', 9, 'd');
  s += fcf(cx - ra - 8, cy + ra + 8, 'sym', T('0,015', '0.015'), ['A'], { to: [cx - SPLINE.B / 2, cy + ri + 1.5], from: 'right', note: 'sym' });
  s += fcf(cx + ra - 30, cy - ra - 26, 'runout', T('0,04', '0.04'), ['A'], { to: [cx + ra * 0.7, cy - ra * 0.71], from: 'left', note: 'runout' });
  s += roughness(...land(-67.5), T('0,8', '0.8'), 'rz', true);
  s += text(cx, cy + ra + 26, T('Изглед B (зъбите – опростено)', 'View B (the teeth simplified)'), { size: 3.4, cls: 'label' });

  s += dataTable(306, 26, T('ДАННИ ЗА ЗЪБИТЕ', 'GEAR DATA'), [
    [T('модул m', 'module m'), `${GEAR1.m} mm`, 'table'],
    [T('брой зъби z', 'number of teeth z'), String(GEAR1.z), 'table'],
    [T('ъгъл на профила α', 'pressure angle α'), `${GEAR1.alphaDeg}°`, 'table'],
    [T('изместване x', 'profile shift x'), '0', 'table'],
    [T('делителен диаметър d', 'pitch diameter d'), `${GEAR1.d} mm`, 'table'],
    [T('степен на точност', 'accuracy grade'), 'ISO 1328 – 7', 'table'],
    [T(`размер през ${span.k} зъба W`, `span over ${span.k} teeth W`), T(`${comma(span.W, 3)} −0,08/−0,12`, `${span.W.toFixed(3)} −0.08/−0.12`), 'W'],
  ], [64, 40]);
  s += dataTable(306, 90, T('ДАННИ ЗА ШЛИЦИТЕ', 'SPLINE DATA'), [
    [T('главина', 'hub'), hubDesig, 'spline'],
    [T('центриране', 'centring'), T(`по d, ${TOL.d.hole.name}`, `on d, ${TOL.d.hole.name}`), 'd'],
    [T('D / B', 'D / B'), `${TOL.D.hole.name} / ${TOL.B.hole.name}`, 'B'],
    [T('симетричност', 'symmetry'), T('0,015 (IT7)', '0.015 (IT7)'), 'sym'],
  ], [40, 64]);
  s += notesBlock(26, 232, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. ${GEAR_STEEL.name}, циментирано 0,6 … 0,9 mm, 58 … 62 HRC.`, `1. ${GEAR_STEEL.name}, case-hardened 0.6 … 0.9 mm, 58 … 62 HRC.`), key: 'heat' },
    { t: T('2. Шлиците – протеглени преди закаляване; d и зъбите – шлифовани след него.', '2. The splines broached before hardening; d and the teeth ground after it.'), key: 'order' },
    { t: T('3. Фаски 1 × 45° на шлиците от двете чела.', '3. Chamfers 1 × 45° on the splines at both faces.'), key: 'chamfer' },
    { t: T('4. Общи допуски ISO 2768-m.', '4. General tolerances ISO 2768-m.') },
  ], 190);
  s += titleBlock(410, 287, {
    name: T('Плъзгащо се колело', 'Sliding gear'),
    material: GEAR_STEEL.name,
    scale: '1:1',
    number: 'MD-SP-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T(`≈ ${comma(gearMass(), 1)} kg`, `≈ ${gearMass().toFixed(1)} kg`),
  });
  return s + sheetEnd();
}
