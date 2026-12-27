/**
 * Assembly drawing of the shrink-fitted gear (scale 1:1): a section through the axis with the pedestal, the bearing
 * and the gear cut, the shaft not cut (by convention) but with a local section at its end showing the oil duct, the
 * plug, and the detail X (5:1) of the seat with the oil groove and the interference. The shaft is broken off behind
 * the pedestal. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { breakLine, detailMark } from '../../../ui/gdt';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, PAPER, pd, T, vd } from '../../common/drafting';
import { BEARING, D, GEAR, GROOVE, HEAT_MAX, HUB_D, HUB_L, J0, OIL, PEDESTAL, SHOULDER_D, Z } from '../params';

type Pt = [number, number];

const cyl = (r: number, h: number): number => Math.PI * r * r * h;

/** Approximate mass of the gear (steel), kg: the teeth fill about half of the ring between the root and tip circles. */
export function gearMass(): number {
  const rt = Math.sqrt(((GEAR.df / 2) ** 2 + (GEAR.da / 2) ** 2) / 2);
  const rim = cyl(rt, GEAR.b) - cyl(GEAR.rimInnerD / 2, GEAR.b);
  const web = cyl(GEAR.rimInnerD / 2, GEAR.web) - cyl(HUB_D / 2, GEAR.web) - GEAR.holes * cyl(GEAR.holeD / 2, GEAR.web);
  const hub = cyl(HUB_D / 2, HUB_L) - cyl(D / 2, HUB_L);
  return (rim + web + hub) * 7.85e-6;
}

/** Approximate mass of the shaft and the gear, kg; the pedestal is not counted. */
export function rotorMass(): number {
  const shaft = cyl(D / 2, Z.journal1 - Z.shaftStart) + cyl(SHOULDER_D / 2, Z.shoulder1 - Z.journal1) + cyl(D / 2, Z.shaftEnd - Z.shoulder1);
  return shaft * 7.85e-6 + gearMass();
}

const heat = Math.round(J0.heat / 10) * 10;

export const assemblyNotes: Record<string, DrawingNote> = {
  section: N(
    LT('Разрез през оста', 'Section through the axis'),
    LT(
      'Опората, лагерът и колелото са разрязани. Валът – по правило – не се разрязва; само в края му местен разрез показва масления канал. Зад опората валът е прекъснат.',
      'The pedestal, the bearing and the gear are cut. The shaft – by convention – is not; only at its end a local section shows the oil duct. Behind the pedestal the shaft is broken off.',
    ),
  ),
  fit: N(
    LT(`ø${D} H7/s6`, `ø${D} H7/s6`),
    LT(
      `Сглобка с натяг: отвор 0 … +${J0.hole.upper} µm, вал +${J0.shaft.lower} … +${J0.shaft.upper} µm. Стегнатостта е между ${J0.fit.min} и ${J0.fit.max} µm – колкото са ще се сглобят двата детайла, без да се избират.`,
      `An interference fit: bore 0 … +${J0.hole.upper} µm, shaft +${J0.shaft.lower} … +${J0.shaft.upper} µm. The interference is between ${J0.fit.min} and ${J0.fit.max} µm – whatever two parts come together, without sorting them.`,
    ),
  ),
  hubL: N(
    LT(`Дължина ${HUB_L}`, `Length ${HUB_L}`),
    LT(
      `Моментът расте с дължината на седлото: T = μ·p·π·d²·L/2. Каналът за маслото в средата отнема ${GROOVE.w} mm, затова в изчислението L = ${HUB_L - GROOVE.w} mm.`,
      `The torque grows with the length of the seat: T = μ·p·π·d²·L/2. The oil groove in the middle takes ${GROOVE.w} mm, so the calculation uses L = ${HUB_L - GROOVE.w} mm.`,
    ),
  ),
  da: N(LT(`ø${GEAR.da}`, `ø${GEAR.da}`), LT(`Диаметър на върховете: d + 2m = ${GEAR.d} + 2·${GEAR.m}. Колелото – лист 2.`, `Tip diameter: d + 2m = ${GEAR.d} + 2·${GEAR.m}. The gear – sheet 2.`)),
  b: N(LT(`b = ${GEAR.b}`, `b = ${GEAR.b}`), LT('Ширина на зъбния венец. Главината е по-дълга от венеца – моментът се предава от седлото, не от зъбите.', 'The face width of the rim. The hub is longer than the rim – the torque passes through the seat, not the teeth.')),
  shoulder: N(LT(`Рамо ø${SHOULDER_D}`, `Shoulder ø${SHOULDER_D}`), LT('Колелото се надява горещо до раменото и се задържа там, докато хване. Иначе при изстиването се свива с хлабина пред него.', 'The hot gear is slid on against the shoulder and held there until it grips. Otherwise it shrinks with a gap in front of it.')),
  axisH: N(LT(`Височина на оста ${PEDESTAL.axisH}`, `Axis height ${PEDESTAL.axisH}`), LT(`Колелото ø${GEAR.da} минава над пода, на който стъпва опората.`, `The ø${GEAR.da} gear clears the floor the pedestal stands on.`)),
  bearing: N(LT('6210', '6210'), LT(`Сачмен лагер ${BEARING.d} × ${BEARING.D} × ${BEARING.B}. Поема силата от зъбите; вторият лагер на вала е извън листа.`, `Ball bearing ${BEARING.d} × ${BEARING.D} × ${BEARING.B}. It takes the force from the teeth; the shaft’s other bearing is off the sheet.`)),
  duct: N(
    LT('Маслен канал', 'Oil duct'),
    LT(
      `Осов отвор ø${OIL.axialD} от челото, радиален ø${OIL.radialD} и канал ${GROOVE.w} × ${GROOVE.depth} в средата на седлото. При демонтаж през него се подава масло с около ${J0.oilPressure} MPa.`,
      `An axial bore ø${OIL.axialD} from the end, a radial hole ø${OIL.radialD} and a groove ${GROOVE.w} × ${GROOVE.depth} in the middle of the seat. To take the gear off, oil at about ${J0.oilPressure} MPa is pumped in through it.`,
    ),
  ),
  detail: N(
    LT('Детайл X (5:1)', 'Detail X (5:1)'),
    LT(
      `Седлото с канала за маслото. Тук се вижда къде е стегнатостта: тя е в микрометри – на листа (5:1) ${J0.fit.max} µm са само 0,3 mm.`,
      `The seat with the oil groove. This is where the interference is: it is in micrometres – on the sheet (5:1) ${J0.fit.max} µm are only 0.3 mm.`,
    ),
  ),
  pressure: N(
    LT('Контактен натиск', 'Contact pressure'),
    LT(
      `p = ${comma(J0.pMin, 1)} … ${comma(J0.pMax, 1)} MPa – от най-малката до най-голямата стегнатост, след изглаждането на грапавините (${comma(J0.loss, 1)} µm).`,
      `p = ${J0.pMin.toFixed(1)} … ${J0.pMax.toFixed(1)} MPa – from the smallest to the largest interference, after the peaks are smoothed (${J0.loss.toFixed(1)} µm).`,
    ),
  ),
  pos1: N(LT('1 – Лагерна опора', '1 – Pedestal'), LT('EN-GJL-250, отлята, боядисана. Обработени са гнездото на лагера и основата.', 'EN-GJL-250, cast, painted. The bearing seat and the base are machined.')),
  pos2: N(LT('2 – Лагер 6210', '2 – Bearing 6210'), LT('ISO 15, с намазване за целия живот.', 'ISO 15, greased for life.')),
  pos3: N(LT('3 – Вал', '3 – Shaft'), LT(`C45+QT, седлото ø${D} s6 шлифовано (Rz 4).`, `C45+QT, the ø${D} s6 seat ground (Rz 4).`)),
  pos4: N(LT('4 – Зъбно колело', '4 – Gear'), LT(`42CrMo4+QT, m ${GEAR.m}, z ${GEAR.z}. Работен чертеж – лист 2.`, `42CrMo4+QT, m ${GEAR.m}, z ${GEAR.z}. Detail drawing – sheet 2.`)),
  pos5: N(LT('5 – Тапа G 1/8', '5 – Plug G 1/8'), LT('С вътрешен шестостен 5, завита с уплътнителен лак.', 'With a 5 mm hex socket, screwed in with a sealing compound.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите отдолу нагоре, номерата – като на балончетата.', 'The items from the bottom up, numbered as the balloons.')),
  clean: N(LT('Чисти и сухи', 'Clean and dry'), LT('Масло или паста в сглобката намаляват триенето и с него момента, който тя предава.', 'Oil or paste in the fit lowers the friction and with it the torque the fit passes.')),
  heat: N(
    LT(`Нагряване до ${heat} °C`, `Heating to ${heat} °C`),
    LT(
      `Отворът трябва да порасне с най-голямата стегнатост (${J0.fit.max} µm) и още около d/1000 = ${D} µm хлабина за надяване. Над ${HEAT_MAX} °C подобрената стомана започва да се отвръща.`,
      `The bore has to grow by the largest interference (${J0.fit.max} µm) and about d/1000 = ${D} µm of clearance to slide on. Above ${HEAT_MAX} °C the quenched and tempered steel starts to temper.`,
    ),
  ),
  gap: N(LT('Без хлабина при раменото', 'No gap at the shoulder'), LT('След изстиването щуп 0,03 mm не влиза между главината и раменото.', 'After cooling a 0.03 mm feeler does not go in between the hub and the shoulder.')),
  removal: N(
    LT('Демонтаж с масло', 'Removal with oil'),
    LT(`На сухо колелото се задира. С масло ${J0.oilPressure} MPa в канала то се изтегля със съемник почти без сила.`, `Dry, the gear galls. With oil at ${J0.oilPressure} MPa in the duct a puller draws it off with almost no force.`),
  ),
  title: N(LT('Основен надпис', 'Title block'), LT('Сборен чертеж в мащаб 1:1, лист 1 от 3.', 'An assembly drawing at 1:1, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const x0 = 178;
  const y0 = 126;
  const X = (z: number): number => x0 + z;
  const Y = (r: number): number => y0 - r;
  const P = (list: Pt[]): Pt[] => list.map(([z, r]) => [X(z), Y(r)]);
  const mirror = (list: Pt[]): Pt[] => list.map(([z, r]) => [z, -r]);
  const cut = (poly: Pt[], hatch: string): string => path(pd(P(poly)), hatch) + polyline(P(poly), 'thick', true);
  const blank = (poly: Pt[]): string => `<path d="${pd(P(poly))}" style="fill:${PAPER}"/>` + polyline(P(poly), 'thick', true);
  const rect = (z0: number, z1: number, r0: number, r1: number): Pt[] => [[z0, r0], [z1, r0], [z1, r1], [z0, r1]];
  const zBreak = -150;
  const r = D / 2;
  const rs = SHOULDER_D / 2;
  let sec = '';

  // 1 – the pedestal, cut: the housing above the bearing and the pillar with the base below it.
  const pz0 = Z.bearing - PEDESTAL.width / 2;
  const pz1 = Z.bearing + PEDESTAL.width / 2;
  sec += cut(rect(pz0, pz1, BEARING.D / 2, PEDESTAL.R), 'hatch');
  sec += cut(rect(pz0, pz1, -PEDESTAL.axisH, -BEARING.D / 2), 'hatch');
  sec += line(X(pz0 - 12), Y(-PEDESTAL.axisH), X(pz1 + 12), Y(-PEDESTAL.axisH), 'thin');
  // 2 – the bearing: both rings cut, the balls not.
  const bz0 = Z.bearing - BEARING.B / 2;
  const bz1 = Z.bearing + BEARING.B / 2;
  const pitch = (BEARING.d + BEARING.D) / 4;
  for (const sg of [1, -1]) {
    const ring = (a: number, b: number): Pt[] => rect(bz0, bz1, sg * a, sg * b);
    sec += cut(ring(r, pitch - 4.2), 'hatch3') + cut(ring(pitch + 4.2, BEARING.D / 2), 'hatch3');
    sec += `<circle cx="${X(Z.bearing)}" cy="${Y(sg * pitch)}" r="${BEARING.ballD / 2}" style="fill:${PAPER}" class="thick"/>`;
  }
  // 3 – the shaft, not cut, broken off at the left; a local section at its end.
  const out: Pt[] = [
    [zBreak, r],
    [Z.journal1, r],
    [Z.journal1, rs - 1],
    [Z.journal1 + 1, rs],
    [Z.shoulder1 - 1, rs],
    [Z.shoulder1, rs - 1],
    [Z.shoulder1, r],
    [Z.shaftEnd - 2, r],
    [Z.shaftEnd, r - 2],
  ];
  const outline = [...out, ...mirror(out).reverse()];
  sec += blank(outline);
  sec += breakLine(X(zBreak), Y(r + 2), X(zBreak), Y(-r - 2));
  const zl = -9;
  const local: Pt[] = [[zl, 0], [Z.shaftEnd, 0], [Z.shaftEnd, r - 2], [Z.shaftEnd - 2, r], [zl, r]];
  sec += path(pd(P(local)), 'hatch');
  sec += breakLine(X(zl), Y(r), X(zl), Y(0));
  // The duct, the port and the groove in the local section, and the radial hole.
  const duct: Pt[] = [[Z.oilBottom, 0], [Z.shaftEnd - OIL.portDepth, 0], [Z.shaftEnd - OIL.portDepth, 0], [Z.shaftEnd, 0], [Z.shaftEnd, OIL.portD / 2], [Z.shaftEnd - OIL.portDepth, OIL.portD / 2], [Z.shaftEnd - OIL.portDepth, OIL.axialD / 2], [OIL.radialD / 2, OIL.axialD / 2], [OIL.radialD / 2, r - GROOVE.depth], [GROOVE.w / 2, r - GROOVE.depth], [GROOVE.w / 2, r], [-GROOVE.w / 2, r], [-GROOVE.w / 2, r - GROOVE.depth], [-OIL.radialD / 2, r - GROOVE.depth], [-OIL.radialD / 2, OIL.axialD / 2], [Z.oilBottom, OIL.axialD / 2]];
  sec += `<path d="${pd(P(duct))}" style="fill:${PAPER}"/>` + polyline(P(duct.slice(4)), 'thick');
  sec += polyline(P([[Z.shaftEnd - 2, r], [Z.shaftEnd, r - 2], [Z.shaftEnd, OIL.portD / 2]]), 'thick');
  sec += line(X(Z.oilBottom), Y(0), X(Z.oilBottom), Y(OIL.axialD / 2), 'thick');
  // 5 – the plug in the port, not cut, with its hex socket hidden.
  const pz = Z.shaftEnd - OIL.plugL;
  sec += blank(rect(pz, Z.shaftEnd, -OIL.portD / 2 + 0.3, OIL.portD / 2 - 0.3));
  sec += polyline(P(rect(Z.shaftEnd - 4, Z.shaftEnd, -OIL.plugHex / 2, OIL.plugHex / 2)), 'hidden-line');
  // 4 – the gear, cut through two of the web holes: hub, web on each side of the hole, rim with the teeth.
  const ra = GEAR.da / 2;
  const rf = GEAR.df / 2;
  const rr = GEAR.rimInnerD / 2;
  const rh = HUB_D / 2;
  const w2 = GEAR.web / 2;
  const b2 = GEAR.b / 2;
  const h0 = (GEAR.holePcd - GEAR.holeD) / 2;
  const h1 = (GEAR.holePcd + GEAR.holeD) / 2;
  const L2 = HUB_L / 2;
  const hubWeb: Pt[] = [[-L2, r], [L2, r], [L2, rh], [w2, rh], [w2, h0], [-w2, h0], [-w2, rh], [-L2, rh]];
  const rimWeb: Pt[] = [[-w2, h1], [w2, h1], [w2, rr], [b2, rr], [b2, ra], [-b2, ra], [-b2, rr], [-w2, rr]];
  for (const poly of [hubWeb, rimWeb]) sec += cut(poly, 'hatch2') + cut(mirror(poly), 'hatch2');
  // Through the cut holes the wall of each hole is seen, between the two faces of the web.
  for (const sg of [1, -1]) for (const z of [-w2, w2]) sec += line(X(z), Y(sg * h0), X(z), Y(sg * h1), 'thick');
  for (const sg of [1, -1]) {
    sec += line(X(-b2), Y(sg * rf), X(b2), Y(sg * rf), 'thick');
    sec += line(X(-b2 - 3), Y(sg * GEAR.d / 2), X(b2 + 3), Y(sg * GEAR.d / 2), 'center');
  }
  s += note('section', sec, { x: X(zBreak), y: Y(ra), w: Z.shaftEnd - zBreak, h: ra + PEDESTAL.axisH });
  s += line(X(zBreak - 4), Y(0), X(Z.shaftEnd + 6), Y(0), 'center');
  s += line(X(Z.bearing), Y(PEDESTAL.R + 4), X(Z.bearing), Y(-PEDESTAL.axisH - 4), 'center');

  // Dimensions.
  s += hd(X(-b2), Y(ra), X(b2), Y(ra), Y(ra) - 6, String(GEAR.b), { note: 'b', size: 3 });
  s += hd(X(-L2), Y(rh), X(L2), Y(rh), Y(ra) - 14, String(HUB_L), { note: 'hubL' });
  s += vd(X(b2), Y(ra), X(b2), Y(-ra), X(b2) + 22, `ø${GEAR.da}`, { note: 'da' });
  s += vd(X(Z.journal1 + 10), Y(rs), X(Z.journal1 + 10), Y(-rs), X(Z.journal1 + 10), `ø${SHOULDER_D}`, { note: 'shoulder', size: 3 });
  s += vd(X(pz0), Y(0), X(pz0), Y(-PEDESTAL.axisH), X(pz0) - 10, String(PEDESTAL.axisH), { note: 'axisH' });
  const fx = X(-L2 + 8);
  const kx = fx - 22;
  const ky = Y(-r - 40);
  s += note('fit', line(fx, Y(-r), kx, ky, 'thin') + arrowHead(fx, Y(-r), Math.atan2(Y(-r) - ky, fx - kx), 3) + line(kx, ky, kx - 26, ky, 'thin') + text(kx - 25, ky - 1, `ø${D} H7/s6`, { size: 3.2, anchor: 'start' }), { x: kx - 27, y: ky - 6, w: 28, h: 8 });
  s += note('bearing', line(X(Z.bearing + 4), Y(-pitch), X(Z.bearing + 30), Y(-pitch - 12), 'thin') + line(X(Z.bearing + 30), Y(-pitch - 12), X(Z.bearing + 46), Y(-pitch - 12), 'thin') + text(X(Z.bearing + 31), Y(-pitch - 12) - 1, '6210', { size: 3.2, anchor: 'start' }), { x: X(Z.bearing + 29), y: Y(-pitch - 12) - 6, w: 18, h: 8 });
  s += note('duct', `<rect x="${X(zl)}" y="${Y(r)}" width="${Z.shaftEnd - zl}" height="${r}" style="fill:transparent"/>`, { x: X(zl), y: Y(r), w: Z.shaftEnd - zl, h: r });
  s += detailMark(X(0), Y(r), 7, 'X', 'detail');

  // Detail X (5:1): the seat round the groove and the radial hole.
  const k = 5;
  const dx = 300;
  const dy = 156;
  const DX = (z: number): number => dx + k * z;
  const DY = (rr2: number): number => dy - k * (rr2 - r);
  const DP = (list: Pt[]): Pt[] => list.map(([z, rr2]) => [DX(z), DY(rr2)]);
  const zw = 11;
  const rLo = r - 8;
  const rHi = r + 8;
  let det = '';
  det += path(pd(DP([[-zw, rLo], [zw, rLo], [zw, r], [GROOVE.w / 2, r], [GROOVE.w / 2, r - GROOVE.depth], [OIL.radialD / 2, r - GROOVE.depth], [OIL.radialD / 2, rLo], [-OIL.radialD / 2, rLo], [-OIL.radialD / 2, r - GROOVE.depth], [-GROOVE.w / 2, r - GROOVE.depth], [-GROOVE.w / 2, r], [-zw, r]])), 'hatch');
  det += path(pd(DP([[-zw, r], [zw, r], [zw, rHi], [-zw, rHi]])), 'hatch2');
  det += polyline(DP([[-zw, r], [-GROOVE.w / 2, r], [-GROOVE.w / 2, r - GROOVE.depth], [-OIL.radialD / 2, r - GROOVE.depth], [-OIL.radialD / 2, rLo]]), 'thick');
  det += polyline(DP([[zw, r], [GROOVE.w / 2, r], [GROOVE.w / 2, r - GROOVE.depth], [OIL.radialD / 2, r - GROOVE.depth], [OIL.radialD / 2, rLo]]), 'thick');
  det += line(DX(0), DY(rLo - 1), DX(0), DY(rHi), 'center');
  for (const z of [-zw, zw]) det += breakLine(DX(z), DY(rLo), DX(z), DY(rHi));
  det += breakLine(DX(-zw), DY(rLo), DX(zw), DY(rLo)) + breakLine(DX(-zw), DY(rHi), DX(zw), DY(rHi));
  // The pressure on the seat: arrows from the hub onto the shaft and back.
  for (const z of [-8, -5, 5, 8]) {
    det += line(DX(z), DY(r + 4.5), DX(z), DY(r + 0.6), 'thin') + arrowHead(DX(z), DY(r + 0.6), Math.PI / 2, 2.6);
    det += line(DX(z), DY(r - 4.5), DX(z), DY(r - 0.6), 'thin') + arrowHead(DX(z), DY(r - 0.6), -Math.PI / 2, 2.6);
  }
  det += text(DX(0) + 3, DY(rHi) - 3, 'X (5:1)', { size: 4, cls: 'label', anchor: 'start' });
  s += note('detail', det, { x: DX(-zw), y: DY(rHi) - 8, w: 2 * k * zw, h: k * (rHi - rLo) + 8 });
  s += note('pressure', text(DX(zw) + 4, DY(r) + 1, `p = ${T(comma(J0.pMin, 0), J0.pMin.toFixed(0))} … ${T(comma(J0.pMax, 0), J0.pMax.toFixed(0))} MPa`, { size: 3, anchor: 'start' }) + text(DX(zw) + 4, DY(r) + 6, `δ = ${J0.fit.min} … ${J0.fit.max} µm`, { size: 3, anchor: 'start' }), { x: DX(zw) + 3, y: DY(r) - 4, w: 34, h: 12 });
  s += text(DX(-zw) - 2, DY(rHi - 3), T('главина', 'hub'), { size: 2.8, anchor: 'end' }) + text(DX(-zw) - 2, DY(rLo + 3), T('вал', 'shaft'), { size: 2.8, anchor: 'end' });

  // Balloons and the parts list.
  s += balloon(1, X(pz1 - 4), Y(-PEDESTAL.axisH + 16), X(pz1 + 14), Y(-PEDESTAL.axisH + 10));
  s += balloon(2, X(Z.bearing), Y(pitch + 4.2), X(Z.bearing), Y(PEDESTAL.R + 14));
  s += balloon(3, X(Z.journal1 + 25), Y(rs - 3), X(Z.journal1 + 25), Y(rs + 20));
  s += balloon(4, X(-b2 + 3), Y(ra - 8), X(-b2 - 30), Y(ra + 4));
  s += balloon(5, X(Z.shaftEnd - 3), Y(2), X(Z.shaftEnd + 3), Y(r + 28));
  s += bomTable(230, 251, [
    { pos: 1, name: T('Лагерна опора', 'Pedestal'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Сачмен лагер', 'Ball bearing'), qty: 1, spec: 'ISO 15 – 6210' },
    { pos: 3, name: T('Вал', 'Shaft'), qty: 1, spec: `C45+QT – ø${D} s6` },
    { pos: 4, name: T('Зъбно колело', 'Gear'), qty: 1, spec: `42CrMo4+QT – m ${GEAR.m}, z ${GEAR.z}` },
    { pos: 5, name: T('Тапа', 'Plug'), qty: 1, spec: 'G 1/8 – 5.8' },
  ]);
  s += notesBlock(230, 22, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Сглобка ø${D} H7/s6: отворът и седлото чисти и обезмаслени.`, `1. Fit ø${D} H7/s6: the bore and the seat clean and degreased.`), key: 'clean' },
    { t: T(`2. Колелото – нагрято равномерно до ${heat} °C (не над ${HEAT_MAX} °C).`, `2. The gear heated evenly to ${heat} °C (not over ${HEAT_MAX} °C).`), key: 'heat' },
    { t: T('3. След изстиване – без хлабина при раменото (щуп 0,03).', '3. After cooling – no gap at the shoulder (0.03 feeler).'), key: 'gap' },
    { t: T(`4. Демонтаж само с масло ${J0.oilPressure} MPa през канала и съемник.`, `4. Removal only with oil at ${J0.oilPressure} MPa through the duct and a puller.`), key: 'removal' },
  ], 175);
  s += text(X(zBreak), Y(ra) - 2, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Горещо набито колело', 'Shrink-fitted gear'),
    material: '—',
    scale: '1:1',
    number: 'MD-PF-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T(`≈ ${comma(rotorMass(), 1)} kg`, `≈ ${rotorMass().toFixed(1)} kg`),
  });
  return s + sheetEnd();
}
