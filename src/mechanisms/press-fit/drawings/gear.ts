/**
 * Detail drawing of the gear (A3, axial section at 1:1): the hub with the bore that takes the shrink fit, the web
 * with its six holes and the toothed rim; the bore tolerance, its roughness and form, the face square to it, and the
 * table of the gear data. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { spanMeasurement } from '../../../core/involute';
import { line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { datum, fcf } from '../../../ui/gdt';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { gearMass } from './assembly';
import { D, GEAR, GEAR_STEEL, HEAT_MAX, HUB_D, HUB_L, J0 } from '../params';

type Pt = [number, number];
const span = spanMeasurement(GEAR.m, GEAR.z, GEAR.alphaDeg);

export const gearNotes: Record<string, DrawingNote> = {
  section: N(LT('Осов разрез', 'Axial section'), LT('Разрезът минава през два от отворите в диска, затова дискът е прекъснат. Делителната линия е щрихпунктирна.', 'The section passes through two of the holes in the web, so the web is broken. The pitch line is a chain line.')),
  bore: N(
    LT(`ø${D} H7 (+0,025 / 0)`, `ø${D} H7 (+0.025 / 0)`),
    LT(
      `Отворът е в системата на отвора: долно отклонение 0, IT7 = ${J0.hole.upper} µm. Стегнатостта идва от вала (s6), затова същият отвор става и за по-лека, и за по-тежка сглобка.`,
      `The bore is in the hole-basis system: lower deviation 0, IT7 = ${J0.hole.upper} µm. The interference comes from the shaft (s6), so the same bore suits a lighter or a heavier fit.`,
    ),
  ),
  rz: N(
    LT('Ra 1,6 (Rz 6,3) в отвора', 'Ra 1.6 (Rz 6.3) in the bore'),
    LT(
      `При пресоването върховете на грапавините се смачкват и отнемат от стегнатостта 0,4·(Rz вал + Rz отвор) = ${comma(J0.loss, 1)} µm. По-гладък отвор – по-малка загуба.`,
      `On pressing the peaks of the roughness are flattened and take 0.4·(Rz shaft + Rz bore) = ${J0.loss.toFixed(1)} µm off the interference. A smoother bore loses less.`,
    ),
  ),
  cyl: N(LT('Цилиндричност 0,008', 'Cylindricity 0.008'), LT('Овален или конусен отвор допира вала само на места: натискът и моментът падат, а по ръбовете на допирите се появява фретинг.', 'An oval or tapered bore touches the shaft only in places: the pressure and the torque fall, and fretting starts at the edges of the contacts.')),
  perp: N(LT('Перпендикулярност 0,02 към A', 'Perpendicularity 0.02 to A'), LT('Челото опира в раменото на вала. Ако не е под прав ъгъл към отвора, колелото застава накриво и зъбите носят с единия си край.', 'The face sits on the shaft shoulder. If it is not square to the bore, the gear sits askew and the teeth carry with one end.')),
  datumA: N(LT('База A – отворът', 'Datum A – the bore'), LT('Всичко на колелото се мери от отвора: на вала той става оста на въртене.', 'Everything on the gear is measured from the bore: on the shaft it becomes the axis of rotation.')),
  hubD: N(
    LT(`Главина ø${HUB_D}`, `Hub ø${HUB_D}`),
    LT(
      `Q = d / D = ${D}/${HUB_D} = ${comma(D / HUB_D, 2)}. Колкото по-дебела е главината, толкова по-голям натиск дава същата стегнатост и толкова по-малък е опънът в нея.`,
      `Q = d / D = ${D}/${HUB_D} = ${(D / HUB_D).toFixed(2)}. The thicker the hub, the more pressure the same interference gives and the less it is stretched.`,
    ),
  ),
  hubL: N(LT(`Главина ${HUB_L}`, `Hub ${HUB_L}`), LT('Главината е 1,2·d дълга: по-къса не предава момента, а по-дълга натоварва неравномерно – натискът е най-голям при ръбовете.', 'The hub is 1.2·d long: shorter does not pass the torque, longer loads unevenly – the pressure peaks at the edges.')),
  chamfer: N(LT('Фаска 2 × 15°', 'Chamfer 2 × 15°'), LT('Входна фаска в отвора: горещото колело намира седлото, без да закачи ръба на вала.', 'A lead-in chamfer in the bore: the hot gear finds the seat without catching the edge of the shaft.')),
  rim: N(LT(`Венец ø${GEAR.rimInnerD}`, `Rim ø${GEAR.rimInnerD}`), LT(`Под петите остават ${comma((GEAR.df - GEAR.rimInnerD) / 2, 2)} mm ≥ 3·m: тънък венец се огъва и зъбите се чупят в основата.`, `${((GEAR.df - GEAR.rimInnerD) / 2).toFixed(2)} mm are left under the roots ≥ 3·m: a thin rim bends and the teeth break at the root.`)),
  web: N(LT(`Диск ${GEAR.web}`, `Web ${GEAR.web}`), LT(`Шест отвора ø${GEAR.holeD} на ø${GEAR.holePcd} олекотяват колелото и през тях то се хваща при нагряване и сваляне.`, `Six holes ø${GEAR.holeD} on ø${GEAR.holePcd} lighten the gear, and it is gripped through them for heating and pulling off.`)),
  da: N(LT(`ø${GEAR.da} h11`, `ø${GEAR.da} h11`), LT(`da = d + 2m = ${GEAR.d} + ${2 * GEAR.m}.`, `da = d + 2m = ${GEAR.d} + ${2 * GEAR.m}.`)),
  b: N(LT(`b = ${GEAR.b}`, `b = ${GEAR.b}`), LT('Ширина на зъбите.', 'The face width.')),
  table: N(LT('Данни за зъбите', 'Gear data'), LT('Таблицата е част от чертежа: без нея зъбите не могат да се изработят и проверят.', 'The table is part of the drawing: without it the teeth cannot be cut and checked.')),
  W: N(LT(`W через ${span.k} зъба`, `W over ${span.k} teeth`), LT(`Размер през зъби: W = m·cos α·[π(k − 0,5) + z·inv α] = ${comma(span.W, 3)} mm. С него се мери дебелината на зъбите.`, `Span measurement: W = m·cos α·[π(k − 0.5) + z·inv α] = ${span.W.toFixed(3)} mm. It measures the thickness of the teeth.`)),
  heat: N(LT('Подобрена 280…320 HB', 'Quenched and tempered 280…320 HB'), LT(`Отвърната при над 550 °C – затова нагряването до ${Math.round(J0.heat / 10) * 10} °C за набиването не променя твърдостта. Закалени зъби (около 150 °C отвръщане) не биха го издържали.`, `Tempered above 550 °C – so heating to ${Math.round(J0.heat / 10) * 10} °C for the shrink fit does not change its hardness. Case-hardened teeth (tempered at about 150 °C) would not take it.`)),
  'ra-general': N(LT('Ra 6,3 – обща грапавост', 'Ra 6.3 – general roughness'), LT('Неработните повърхнини. Отворът, челата и зъбите са означени отделно.', 'The surfaces that do not work. The bore, the faces and the teeth are marked separately.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Работен чертеж на колелото, мащаб 1:1, лист 2 от 3.', 'The detail drawing of the gear, scale 1:1, sheet 2 of 3.')),
};

export function gearSvg(): string {
  let s = sheetStart() + moreHatches();
  const x0 = 130;
  const y0 = 140;
  const X = (z: number): number => x0 + z;
  const Y = (r: number): number => y0 - r;
  const P = (list: Pt[]): Pt[] => list.map(([z, r]) => [X(z), Y(r)]);
  const mirror = (list: Pt[]): Pt[] => list.map(([z, r]) => [z, -r]);
  const r = D / 2;
  const ra = GEAR.da / 2;
  const rf = GEAR.df / 2;
  const rr = GEAR.rimInnerD / 2;
  const rh = HUB_D / 2;
  const w2 = GEAR.web / 2;
  const b2 = GEAR.b / 2;
  const h0 = (GEAR.holePcd - GEAR.holeD) / 2;
  const h1 = (GEAR.holePcd + GEAR.holeD) / 2;
  const L2 = HUB_L / 2;
  const c = 2;
  // The lead-in chamfer 2 × 15° at the face that goes on first (left), a 1 mm chamfer at the other.
  const hubWeb: Pt[] = [[-L2 + c, r], [L2 - 1, r], [L2, r + 1], [L2, rh - 1], [L2 - 1, rh], [w2, rh], [w2, h0], [-w2, h0], [-w2, rh], [-L2 + 1, rh], [-L2, rh - 1], [-L2, r + c * Math.tan((15 * Math.PI) / 180)]];
  const rimWeb: Pt[] = [[-w2, h1], [w2, h1], [w2, rr], [b2, rr], [b2, ra - 1], [b2 - 1, ra], [-b2 + 1, ra], [-b2, ra - 1], [-b2, rr], [-w2, rr]];
  let sec = '';
  for (const poly of [hubWeb, rimWeb]) for (const q of [poly, mirror(poly)]) sec += path(pd(P(q)), 'hatch2') + polyline(P(q), 'thick', true);
  // Through the cut holes the wall of each hole is seen, between the two faces of the web.
  for (const sg of [1, -1]) for (const z of [-w2, w2]) sec += line(X(z), Y(sg * h0), X(z), Y(sg * h1), 'thick');
  for (const sg of [1, -1]) {
    sec += line(X(-b2), Y(sg * rf), X(b2), Y(sg * rf), 'thick');
    sec += line(X(-b2 - 4), Y(sg * GEAR.d / 2), X(b2 + 4), Y(sg * GEAR.d / 2), 'center');
    sec += line(X(-w2 - 3), Y(sg * GEAR.holePcd / 2), X(w2 + 3), Y(sg * GEAR.holePcd / 2), 'center');
  }
  s += note('section', sec, { x: X(-L2), y: Y(ra), w: HUB_L, h: 2 * ra });
  s += line(X(-L2 - 8), Y(0), X(L2 + 8), Y(0), 'center');

  // Dimensions: lengths on top, diameters on the right and the left.
  s += hd(X(-b2), Y(ra), X(b2), Y(ra), Y(ra) - 7, String(GEAR.b), { note: 'b', size: 3 });
  s += hd(X(-L2), Y(rh), X(L2), Y(rh), Y(ra) - 15, String(HUB_L), { note: 'hubL' });
  s += hd(X(-w2), Y(-h1), X(w2), Y(-h1), Y(-ra) + 8, String(GEAR.web), { note: 'web', size: 3 });
  s += vd(X(b2), Y(ra), X(b2), Y(-ra), X(L2) + 40, `ø${GEAR.da} h11`, { note: 'da' });
  s += vd(X(b2), Y(rr), X(b2), Y(-rr), X(L2) + 30, `ø${GEAR.rimInnerD}`, { note: 'rim', size: 3 });
  s += vd(X(L2), Y(rh), X(L2), Y(-rh), X(L2) + 20, `ø${HUB_D}`, { note: 'hubD', size: 3 });
  s += vd(X(-L2), Y(r), X(-L2), Y(-r), X(-L2) - 14, T(`ø${D} H7 (+0,025/0)`, `ø${D} H7 (+0.025/0)`), { note: 'bore' });
  s += vd(X(-w2), Y(GEAR.holePcd / 2), X(-w2), Y(-GEAR.holePcd / 2), X(-L2) - 30, `${GEAR.holes}× ø${GEAR.holeD} / ø${GEAR.holePcd}`, { note: 'web', size: 3 });
  s += note('chamfer', line(X(-L2 + 1), Y(r - 0.3), X(-L2 + 14), Y(r - 14), 'thin') + line(X(-L2 + 14), Y(r - 14), X(-L2 + 34), Y(r - 14), 'thin') + text(X(-L2 + 15), Y(r - 14) - 1, '2 × 15°', { size: 3, anchor: 'start' }), { x: X(-L2 + 13), y: Y(r - 14) - 6, w: 22, h: 8 });
  // Form and position: the bore is datum A, cylindrical to 0.008; the face that sits on the shoulder square to it.
  s += datum(X(12), Y(r), 'A', 'down', 9, 'datumA');
  s += fcf(40, Y(-r) + 10, 'cyl', T('0,008', '0.008'), [], { to: [X(-L2 + 6), Y(-r)], from: 'right', note: 'cyl' });
  s += fcf(X(-L2) - 46, Y(rh) - 20, 'perp', T('0,02', '0.02'), ['A'], { to: [X(-L2), Y(rh - 6)], from: 'right', note: 'perp' });
  // Roughness: the bore, the face on the shoulder, the teeth.
  s += roughness(X(-4), Y(-r), T('1,6', '1.6'), 'rz');
  s += note('ra-general', text(360, 238, T('Ra 6,3 (√)', 'Ra 6.3 (√)'), { size: 4, anchor: 'end' }), { x: 320, y: 232, w: 42, h: 9 });

  s += dataTable(250, 30, T('ДАННИ ЗА ЗЪБИТЕ', 'GEAR DATA'), [
    [T('модул m', 'module m'), `${GEAR.m} mm`, 'table'],
    [T('брой зъби z', 'number of teeth z'), String(GEAR.z), 'table'],
    [T('ъгъл на профила α', 'pressure angle α'), `${GEAR.alphaDeg}°`, 'table'],
    [T('изместване x', 'profile shift x'), '0', 'table'],
    [T('делителен диаметър d', 'pitch diameter d'), `${GEAR.d} mm`, 'table'],
    [T('степен на точност', 'accuracy grade'), 'ISO 1328 – 8', 'table'],
    [T(`размер през ${span.k} зъба W`, `span over ${span.k} teeth W`), T(`${comma(span.W, 3)} −0,10/−0,15`, `${span.W.toFixed(3)} −0.10/−0.15`), 'W'],
  ], [86, 64]);
  s += notesBlock(250, 96, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. ${GEAR_STEEL.name}, подобрена 280…320 HB.`, `1. ${GEAR_STEEL.name}, quenched and tempered 280…320 HB.`), key: 'heat' },
    { t: T(`2. За набиване – нагряване до ${Math.round(J0.heat / 10) * 10} °C, не над ${HEAT_MAX} °C.`, `2. For the shrink fit – heat to ${Math.round(J0.heat / 10) * 10} °C, not over ${HEAT_MAX} °C.`), key: 'heat' },
    { t: T('3. Неуказани фаски 1 × 45°, радиуси R2.', '3. Chamfers not shown 1 × 45°, radii R2.'), key: 'chamfer' },
    { t: T('4. Общи допуски ISO 2768-m.', '4. General tolerances ISO 2768-m.') },
  ], 150);
  s += text(X(-L2) - 40, Y(ra) - 8, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Зъбно колело', 'Gear'),
    material: GEAR_STEEL.name,
    scale: '1:1',
    number: 'MD-PF-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T(`≈ ${comma(gearMass(), 1)} kg`, `≈ ${gearMass().toFixed(1)} kg`),
  });
  return s + sheetEnd();
}
