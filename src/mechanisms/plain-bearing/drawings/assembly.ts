/**
 * Assembly drawing of the plain bearing (A3, scale 1:2): section A–A in the vertical plane through the shaft axis –
 * the housing, the shells, the oil ring and the seals cut, the shaft not cut (ISO 128-50) – and section B–B across
 * the shaft through the oil ring, where the ring hanging on the shaft and dipping into the oil, the window of the
 * upper shell, the cap bolts, the sight glass and the drain plug can be seen. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { breakLine } from '../../../ui/gdt';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, PAPER, pd, T, vd } from '../../common/drafting';
import { B, BORE_TOL, CAP_BOLT, CLEARANCE, D, END, HOUSING as H, J0, LINING, OIL, RING, RING_DROP, SHAFT, SHAFT_STEEL, SHAFT_TOL, SHELL, WEB } from '../params';
import { OIL_LITRES } from '../parts';

type Pt = [number, number];
const nb = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const um = (v: number): string => T(comma(v / 1000, 3), (v / 1000).toFixed(3));
/** The bore of the shells with its limits, as written on the sheet. */
export const boreText = (): string => `ø${D} +${um(BORE_TOL.es)} / +${um(BORE_TOL.ei)}`;
const rBore = D / 2;
const rLin = rBore + SHELL.lining;
const rBack = SHELL.outerD / 2;
const rFl = SHELL.flangeD / 2;
const xSh = B / 2;
const xFl = B / 2 + SHELL.flangeT;
const win = SHELL.window / 2;
const ringIn = RING.innerD / 2;
const ringOut = ringIn + RING.section;
/** Points of an arc round (cx, cy) from angle a0 to a1 (degrees, counter-clockwise from +horizontal), model mm. */
export function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, step = 4): Pt[] {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
}
/** A ring sector between radii r0 and r1, angles a0 … a1. */
export const sector = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Pt[] => [...arcPts(cx, cy, r1, a0, a1), ...arcPts(cx, cy, r0, a1, a0)];

/** Mass of the housing and the shaft, roughly (cast iron and steel, kg) – for the title block. */
export function bearingMass(): number {
  const walls = (2 * H.halfWidth * (H.topY - H.sumpY + H.wall) - 2 * (H.halfWidth - H.wall) * (H.topY - H.wall - H.sumpY)) * 2 * H.halfLength;
  const foot = 2 * H.foot.half * 2 * H.foot.halfLength * H.foot.t;
  const shaft = Math.PI * (SHAFT.d1 / 2) ** 2 * 2 * SHAFT.halfLength + Math.PI * ((D / 2) ** 2 - (SHAFT.d1 / 2) ** 2) * 2 * SHAFT.journalHalf;
  return ((walls + foot) * 7.2 + shaft * 7.85) * 1e-6;
}

/** Heat capacity of the bearing, J/K: its iron and steel (≈ 500 J/(kg·K)) and the oil – estimated. For the warm-up of the notebook. */
export const heatCapacity = (): number => bearingMass() * 500 + OIL_LITRES * 0.87 * 1900;

export const assemblyNotes: Record<string, DrawingNote> = {
  section: N(
    LT('Разрез A–A през оста на вала', 'Section A–A through the shaft axis'),
    LT(
      'Корпусът, вложките, масленият пръстен и уплътненията са разрязани; валът не се разрязва по дължина (ISO 128-50). Делителната равнина на корпуса минава през оста.',
      'The housing, the shells, the oil ring and the seals are cut; the shaft is not cut lengthwise (ISO 128-50). The split of the housing passes through the axis.',
    ),
  ),
  sectionB: N(
    LT('Разрез B–B през масления пръстен', 'Section B–B through the oil ring'),
    LT(
      `Пръстенът виси на горната страна на вала: центърът му е ${RING_DROP} mm по-ниско и долу се потапя ${H.oilY - (-RING_DROP - ringOut)} mm в маслото. През прозореца на горната вложка (±${SHELL.windowDeg}° от върха) пръстенът стига до вала.`,
      `The ring hangs on the top of the shaft: its centre is ${RING_DROP} mm lower and at the bottom it dips ${H.oilY - (-RING_DROP - ringOut)} mm into the oil. Through the window of the upper shell (±${SHELL.windowDeg}° from the top) it reaches the shaft.`,
    ),
  ),
  bore: N(
    LT(`Отвор ${boreText()}`, `Bore ${boreText()}`),
    LT(
      `Вложките се разстъргват заедно, в затегнатия корпус. С вал ${SHAFT_TOL.name} (${SHAFT_TOL.es} … ${SHAFT_TOL.ei} µm) диаметралната хлабина е ${CLEARANCE.min} … ${CLEARANCE.max} µm: ψ = ${nb(CLEARANCE.min / D, 2)} … ${nb(CLEARANCE.max / D, 2)} ‰. В нея се образува масленият клин.`,
      `The shells are bored together, in the tightened housing. With a ${SHAFT_TOL.name} shaft (${SHAFT_TOL.es} … ${SHAFT_TOL.ei} µm) the diametral clearance is ${CLEARANCE.min} … ${CLEARANCE.max} µm: ψ = ${(CLEARANCE.min / D).toFixed(2)} … ${(CLEARANCE.max / D).toFixed(2)} ‰. The oil wedge forms in it.`,
    ),
  ),
  journal: N(
    LT(`Шийка ø${D} ${SHAFT_TOL.name}`, `Journal ø${D} ${SHAFT_TOL.name}`),
    LT(
      `Шлифована до Ra 0,4 µm: най-тънкият маслен слой е ${nb(J0.point.h0, 1)} µm и неравностите на вала и на бабита трябва да са много по-малки.`,
      `Ground to Ra 0.4 µm: the thinnest oil film is ${J0.point.h0.toFixed(1)} µm and the roughness of the shaft and of the white metal must be far smaller.`,
    ),
  ),
  B: N(
    LT(`Ширина B = ${B}`, `Width B = ${B}`),
    LT(
      `Носещата ширина на бабита: B / D = ${nb(B / D, 2)}. Под фланците отворът е освободен – там маслото изтича встрани и отнася топлината.`,
      `The bearing width of the white metal: B / D = ${(B / D).toFixed(2)}. Under the flanges the bore is relieved – there the oil runs out at the sides and carries the heat away.`,
    ),
  ),
  length: N(
    LT(`Дължина на корпуса ${2 * H.halfLength}`, `Housing length ${2 * H.halfLength}`),
    LT(
      `С височината ${H.height} тя дава топлоотдаващата повърхнина A = π·H·(B_H + H/2) по DIN 31652-1.`,
      `With the height ${H.height} it gives the heat-giving area A = π·H·(B_H + H/2) of DIN 31652-1.`,
    ),
  ),
  height: N(
    LT(`Височина ${H.height}`, `Height ${H.height}`),
    LT('От долната страна на основата до върха на капака, без пробката.', 'From the underside of the foot to the top of the cap, without the plug.'),
  ),
  axisH: N(LT(`Височина на оста ${-H.footY}`, `Axis height ${-H.footY}`), LT('Делителната равнина на корпуса минава през оста – капакът се сваля, без валът да се вади.', 'The split of the housing passes through the axis – the cap comes off without taking the shaft out.')),
  ring: N(
    LT(`Маслен пръстен ø${RING.innerD} × ${RING.section} × ${RING.width}`, `Oil ring ø${RING.innerD} × ${RING.section} × ${RING.width}`),
    LT(
      `Месинг, разглобяем. Триенето по вала го върти около ${nb(J0.cfg.rpm * (D / RING.innerD) * 0.5, 0)} min⁻¹ (с приплъзване); той гребе масло отдолу и го оставя върху вала. Без помпа.`,
      `Brass, split. The friction on the shaft turns it at about ${(J0.cfg.rpm * (D / RING.innerD) * 0.5).toFixed(0)} min⁻¹ (with slip); it scoops oil from below and leaves it on the shaft. No pump.`,
    ),
  ),
  oil: N(
    LT(`Масло ISO VG ${OIL.vg} до чертата`, `Oil ISO VG ${OIL.vg} up to the mark`),
    LT(
      `Около ${nb(OIL_LITRES, 1)} l. Нивото се вижда в шаугласа отпред; пръстенът се потапя с ${H.oilY - (-RING_DROP - ringOut)} mm. Отдолу – пробка за източване.`,
      `About ${OIL_LITRES.toFixed(1)} l. The level is seen in the sight glass at the front; the ring dips ${H.oilY - (-RING_DROP - ringOut)} mm. Underneath – a drain plug.`,
    ),
  ),
  bolts: N(
    LT(`Болтове M16 × 70, 8.8 на ${2 * H.flange.bolt}`, `Bolts M16 × 70, 8.8 at ${2 * H.flange.bolt}`),
    LT(
      `Затягат се на ред до ${CAP_BOLT.torque} N·m – предварителна сила ≈ ${nb(CAP_BOLT.preload / 1000, 0)} kN на болт. Товарът ${nb(J0.cfg.load / 1000, 0)} kN е надолу, към основата: болтовете не го носят, те само държат капака и вложката кръгли.`,
      `Tightened in turn to ${CAP_BOLT.torque} N·m – a preload of about ${(CAP_BOLT.preload / 1000).toFixed(0)} kN a bolt. The ${(J0.cfg.load / 1000).toFixed(0)} kN load is downwards, into the base: the bolts do not carry it, they only keep the cap and the shell round.`,
    ),
  ),
  foot: N(LT(`Основа ${2 * H.foot.half} × ${2 * H.foot.halfLength}`, `Foot ${2 * H.foot.half} × ${2 * H.foot.halfLength}`), LT(`Два отвора ø22 за M20 на ${2 * H.foot.slot} mm. Ребрата отвеждат товара от стените в основата.`, `Two holes ø22 for M20 at ${2 * H.foot.slot} mm. The ribs take the load from the walls into the foot.`)),
  seal: N(LT('Уплътнения', 'Seals'), LT('Филцови пръстени в канали на челните стени: пазят маслото вътре и праха отвън.', 'Felt rings in grooves of the end walls: they keep the oil in and the dust out.')),
  window: N(
    LT(`Прозорец ${SHELL.window} mm, ±${SHELL.windowDeg}°`, `Window ${SHELL.window} mm, ±${SHELL.windowDeg}°`),
    LT('Само в горната вложка: долната, която носи товара, остава цяла – иначе маслото би изтекло точно там, където е нужно.', 'Only in the upper shell: the lower one, which carries the load, stays whole – otherwise the oil would leave just where it is needed.'),
  ),
  cut: N(LT('Следа на разреза', 'Cutting plane'), LT('Стрелките сочат посоката на гледане.', 'The arrows show the direction of viewing.')),
  pos1: N(LT('1 – Корпус (основа)', '1 – Housing base'), LT('EN-GJL-250, отлят с маслената вана, ребрата и основата.', 'EN-GJL-250, cast with the oil sump, the ribs and the foot.')),
  pos2: N(LT('2 – Капак', '2 – Cap'), LT('EN-GJL-250. Обработва се заедно с основата и не се разменя с капака на друг лагер.', 'EN-GJL-250. Machined together with its base and never swapped with the cap of another bearing.')),
  pos3: N(LT('3 – Вложки', '3 – Shells'), LT(`Стоманен гръб и ${LINING.name}, ${SHELL.lining} mm. Горната с прозорец за пръстена.`, `Steel back and ${LINING.name}, ${SHELL.lining} mm. The upper one with the window for the ring.`)),
  pos4: N(LT('4 – Вал', '4 – Shaft'), LT(`${SHAFT_STEEL.name}, шийка ø${D} ${SHAFT_TOL.name}, шлифована.`, `${SHAFT_STEEL.name}, journal ø${D} ${SHAFT_TOL.name}, ground.`)),
  pos5: N(LT('5 – Маслен пръстен', '5 – Oil ring'), LT(`CuZn39Pb3, ø${RING.innerD} × ${RING.section} × ${RING.width}, разглобяем.`, `CuZn39Pb3, ø${RING.innerD} × ${RING.section} × ${RING.width}, split.`)),
  pos6: N(LT('6 – Уплътнения', '6 – Seals'), LT(`Филц в стоманен носач, за ø${D}.`, `Felt in a steel carrier, for ø${D}.`)),
  pos7: N(LT('7 – Болт M16 с гайка', '7 – Bolt M16 with a nut'), LT(`ISO 4014 / ISO 4032, 8.8; ${CAP_BOLT.torque} N·m.`, `ISO 4014 / ISO 4032, 8.8; ${CAP_BOLT.torque} N·m.`)),
  pos8: N(LT('8 – Тапи и шауглас', '8 – Plugs and sight glass'), LT('Тапа за наливане отгоре, тапа за източване отдолу, шауглас с червена черта на нивото.', 'A filler plug on top, a drain plug at the bottom, a sight glass with a red line at the level.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите отдолу нагоре, номерата – като на балончетата.', 'The items from the bottom up, numbered as the balloons.')),
  together: N(LT('Капак и основа – комплект', 'Cap and base – a pair'), LT('Делителната равнина и отворът се обработват заедно; знаците по двете части показват как се сглобяват.', 'The split face and the bore are machined together; the marks on both parts show how they go together.')),
  free: N(
    LT('Валът и пръстенът – свободни', 'The shaft and the ring – free'),
    LT('След сглобяване валът се върти с ръка, а пръстенът се движи с него. Ако пръстенът спира, лагерът остава без масло.', 'After assembly the shaft turns by hand and the ring moves with it. If the ring stops, the bearing is left without oil.'),
  ),
  title: N(LT('Основен надпис', 'Title block'), LT('Сборен чертеж в мащаб 1:2; лист 1 от 3.', 'An assembly drawing at 1:2; sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const k = 0.5;
  const ya = 100;
  // ---------------------------------------------------------------- Section A–A (x along the shaft, y up)
  const xa = 92;
  const X = (x: number): number => xa + k * x;
  const Y = (y: number): number => ya - k * y;
  const P = (list: Pt[]): Pt[] => list.map(([x, y]) => [X(x), Y(y)]);
  const mx = (list: Pt[]): Pt[] => list.map(([x, y]) => [-x, y] as Pt).reverse();
  const my = (list: Pt[]): Pt[] => list.map(([x, y]) => [x, -y] as Pt).reverse();
  const cut = (poly: Pt[], hatch: string, at = P): string => path(pd(at(poly)), hatch) + polyline(at(poly), 'thick', true);
  const blank = (poly: Pt[], at = P): string => `<path d="${pd(at(poly))}" style="fill:${PAPER}"/>` + polyline(at(poly), 'thick', true);
  const rect = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const zBreak = 108;
  let sec = '';
  // 4 – the shaft, not cut: ø80 through the housing, ø70 beyond, broken off at both ends.
  const r0 = SHAFT.d1 / 2;
  const jx = SHAFT.journalHalf;
  const half: Pt[] = [[-zBreak, r0], [-jx - 3, r0], [-jx, rBore - 1], [-jx + 1, rBore], [jx - 1, rBore], [jx, rBore - 1], [jx + 3, r0], [zBreak, r0]];
  sec += blank([...half, ...my(half)]);
  sec += breakLine(X(-zBreak), Y(r0 + 2), X(-zBreak), Y(-r0 - 2)) + breakLine(X(zBreak), Y(r0 + 2), X(zBreak), Y(-r0 - 2));
  // 1 – the base: the foot, the bottom of the sump, the end walls with the seal grooves; the webs under the shell.
  // The bore of an end wall with the groove of the seal, from the outside in (upper half; the lower is its mirror).
  const rs = END.sealD / 2;
  const groove: Pt[] = [[END.outer, rs], [END.outer - 2, rs], [END.outer - 2, rs + 3], [END.inner + 2, rs + 3], [END.inner + 2, rs], [END.inner, rs]];
  const grooveLow = groove.map(([x, y]) => [x, -y] as Pt);
  const ft0 = H.footY + H.foot.t;
  const baseA: Pt[] = [
    [-H.foot.halfLength, H.footY], [H.foot.halfLength, H.footY], [H.foot.halfLength, ft0], [H.halfLength, ft0],
    ...grooveLow, [END.inner, H.sumpY],
    ...mx([...grooveLow, [END.inner, H.sumpY]]), [-H.halfLength, ft0], [-H.foot.halfLength, ft0],
  ];
  sec += cut(baseA, 'hatch');
  for (const sg of [1, -1]) sec += cut(rect(sg * WEB.inner, sg * WEB.outer, -62, -rBack), 'hatch');
  // 2 – the cap: the top wall with the filler boss, the end walls with the seal grooves; the webs over the shell.
  const capR: Pt[] = [[12, H.topY - H.wall], [12, H.topY + 8], [22, H.topY + 8], [22, H.topY], [H.halfLength, H.topY], ...groove, [END.inner, H.topY - H.wall]];
  for (const poly of [capR, mx(capR)]) sec += cut(poly, 'hatch');
  for (const sg of [1, -1]) sec += cut(rect(sg * WEB.inner, sg * WEB.outer, rBack, 62), 'hatch');
  // 8 – the filler plug, not cut.
  sec += blank(rect(-12, 12, H.topY - H.wall + 1, H.topY + 8)) + blank(rect(-13, 13, H.topY + 8, H.topY + 18));
  sec += line(X(-6.5), Y(H.topY + 8), X(-6.5), Y(H.topY + 18), 'thin') + line(X(6.5), Y(H.topY + 8), X(6.5), Y(H.topY + 18), 'thin');
  // 3 – the shells: the steel back and the white metal, the upper one cut through its window.
  const back: Pt[] = [[-xFl, rLin], [xFl, rLin], [xFl, rFl], [xSh, rFl], [xSh, rBack], [-xSh, rBack], [-xSh, rFl], [-xFl, rFl]];
  sec += cut(my(back), 'hatch2') + cut(rect(-xSh, xSh, -rLin, -rBore), 'hatch3');
  const backUp: Pt[] = [[win, rLin], [xFl, rLin], [xFl, rFl], [xSh, rFl], [xSh, rBack], [win, rBack]];
  for (const poly of [backUp, mx(backUp)]) sec += cut(poly, 'hatch2');
  for (const sg of [1, -1]) sec += cut(rect(sg * win, sg * xSh, rBore, rLin), 'hatch3');
  // 5 – the oil ring, cut at the top (on the shaft) and at the bottom (in the oil).
  for (const yc of [-RING_DROP + ringIn, -RING_DROP - ringOut]) sec += cut(rect(-RING.width / 2, RING.width / 2, yc, yc + RING.section), 'hatch3');
  // 6 – the seals in their grooves.
  for (const sx of [1, -1]) for (const sy of [1, -1]) sec += `<path d="${pd(P(rect(sx * (END.inner + 2), sx * (END.outer - 2), sy * (rBore + 0.1), sy * (END.sealD / 2 + 3))))}" style="fill:#2b2b2b"/>`;
  // The far wall beyond the plane, where the cut parts leave it open.
  sec += line(X(-H.halfLength), Y(-END.sealD / 2), X(-H.halfLength), Y(END.sealD / 2), 'thick') + line(X(H.halfLength), Y(-END.sealD / 2), X(H.halfLength), Y(END.sealD / 2), 'thick');
  s += note('section', sec, { x: X(-zBreak), y: Y(H.topY + 18), w: 2 * zBreak * k, h: (H.topY + 18 - H.footY) * k });
  // The oil level, the centre lines.
  s += note('oil', line(X(-END.inner), Y(H.oilY), X(END.inner), Y(H.oilY), 'thin') + `<path class="arrow" d="M${X(-30)} ${Y(H.oilY) - 0.2}l-1.6 -2.6h3.2z"/>`, { x: X(-END.inner), y: Y(H.oilY) - 4, w: END.inner * 2 * k, h: 6 });
  s += line(X(-zBreak - 6), Y(0), X(zBreak + 6), Y(0), 'center');
  s += line(X(0), Y(H.topY + 22), X(0), Y(H.footY - 4), 'center');
  s += line(X(-14), Y(-RING_DROP), X(14), Y(-RING_DROP), 'center');
  // Dimensions.
  s += hd(X(-xSh), Y(-rBack), X(xSh), Y(-rBack), Y(-74), String(B), { note: 'B', size: 2.8 });
  s += hd(X(-H.halfLength), Y(H.topY), X(H.halfLength), Y(H.topY), Y(H.topY) - 12, String(2 * H.halfLength), { note: 'length', size: 2.8, at: 0.25 });
  s += vd(X(-42), Y(rBore), X(-42), Y(-rBore), X(-42), `ø${D} ${SHAFT_TOL.name}`, { note: 'journal', size: 2.6 });
  const lead = (key: string, px: number, py: number, tx: number, ty: number, label: string, w: number): string =>
    note(key, line(px, py, tx, ty, 'thin') + arrowHead(px, py, Math.atan2(py - ty, px - tx), 2.6) + line(tx, ty, tx + w, ty, 'thin') + text(tx + 1, ty - 1, label, { size: 2.6, anchor: 'start' }), { x: tx, y: ty - 6, w, h: 8 });
  s += lead('bore', X(20), Y(rBore), X(40), Y(rBore) - 22, boreText(), 40);
  s += lead('ring', X(4), Y(-RING_DROP - ringOut), X(-50), Y(H.footY) + 14, `ø${RING.innerD} × ${RING.section}`, 26);
  // Cutting plane B–B at x = 0, looking towards +x.
  const cpB = (yTop: number, yBot: number): string => {
    let c = line(X(0), yTop - 8, X(0), yTop, 'thick') + line(X(0), yBot, X(0), yBot + 8, 'thick');
    c += line(X(0), yTop - 8, X(0) + 6, yTop - 8, 'thin') + line(X(0), yBot + 8, X(0) + 6, yBot + 8, 'thin');
    c += `<path class="arrow" d="M${X(0) + 7} ${yTop - 8}l-2.6 -1l0 2z"/><path class="arrow" d="M${X(0) + 7} ${yBot + 8}l-2.6 -1l0 2z"/>`;
    return c + text(X(0) - 3, yTop - 6, 'B', { size: 4.2 }) + text(X(0) - 3, yBot + 11, 'B', { size: 4.2 });
  };
  s += note('cut', cpB(Y(H.topY + 18) - 7, Y(H.footY) + 2), { x: X(0) - 6, y: Y(H.topY + 18) - 17, w: 16, h: 14 });
  s += text(26, 18, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });
  // Balloons.
  s += balloon(1, X(H.foot.halfLength - 6), Y(H.footY + 8), X(zBreak), Y(H.footY + 4));
  s += vd(X(-zBreak - 6), Y(0), X(-H.foot.halfLength), Y(H.footY), X(-zBreak) - 4, String(-H.footY), { note: 'axisH', size: 2.8 });
  s += balloon(2, X(-54), Y(H.topY - 30), X(-zBreak + 6), Y(H.topY - 8));
  s += balloon(3, X(-xFl + 2), Y(-rFl + 3), X(-zBreak + 14), Y(-rFl - 16));
  s += balloon(4, X(-zBreak + 20), Y(r0 - 8), X(-zBreak + 12), Y(r0 + 22));
  s += balloon(5, X(2), Y(-RING_DROP + ringIn + 4), X(-20), Y(H.topY - 40));
  s += balloon(6, X(END.inner + 5), Y(rBore + 3), X(zBreak - 10), Y(r0 + 26));
  s += balloon(8, X(10), Y(H.topY + 14), X(40), Y(H.topY + 18));

  // ---------------------------------------------------------------- Section B–B (z across, y up, looking towards +x)
  const xb = 292;
  const Xb = (z: number): number => xb + k * z;
  const Pb = (list: Pt[]): Pt[] => list.map(([z, y]) => [Xb(z), Y(y)]);
  let sb = '';
  const o = H.halfWidth;
  const i = H.halfWidth - H.wall;
  const yb = H.sumpY - H.wall;
  const ft = H.footY + H.foot.t;
  const fh = H.foot.slot;
  const ear = H.flange;
  const hole = ear.boltD / 2 + 1;
  const gy = H.oilY;
  const dy = H.sumpY + 10;
  // 1 – the base: the U of the walls with the bottom, the bosses of the sight glass (+z) and of the drain (−z), the foot.
  const lower: Pt[] = [
    [-76, dy - 9], [-o - 7, dy - 9], [-o - 7, dy - 16], [-o, dy - 16], [-o, yb + 10], [-o + 10, yb], [-fh + 11, ft], [-fh + 11, H.footY], [fh - 11, H.footY], [fh - 11, ft], [o - 10, yb], [o, yb + 10],
    [o, gy - 24], [o + 7, gy - 24], [o + 7, gy - 14], [i, gy - 14], [i, H.sumpY + 8], [i - 8, H.sumpY], [-i + 8, H.sumpY],
  ];
  sb += cut(lower, 'hatch', Pb);
  sb += cut([[i, gy + 14], [o + 7, gy + 14], [o + 7, gy + 24], [o, gy + 24], [o, -ear.t], [ear.bolt - hole, -ear.t], [ear.bolt - hole, 0], [i, 0]], 'hatch', Pb);
  sb += cut([[-i, dy + 9], [-o - 7, dy + 9], [-o - 7, dy + 16], [-o, dy + 16], [-o, -ear.t], [-ear.bolt + hole, -ear.t], [-ear.bolt + hole, 0], [-i, 0]], 'hatch', Pb);
  for (const sg of [1, -1]) {
    sb += cut(rect(sg * (fh + 11), sg * H.foot.half, H.footY, ft), 'hatch', Pb);
    sb += cut(rect(sg * (ear.bolt + hole), sg * ear.half, -ear.t, 0), 'hatch', Pb);
    sb += cut(rect(sg * (ear.bolt + hole), sg * ear.half, 0, ear.t), 'hatch', Pb);
    // The ribs at x = +38, beyond the plane.
    sb += line(Xb(sg * o), Y(ft + 70), Xb(sg * (H.foot.half - 15)), Y(ft), 'thick');
  }
  // 2 – the cap: the arch with the filler boss, the ears.
  const yc = H.topY - o;
  const innerTop = yc + Math.sqrt(i * i - 12 * 12);
  const outerTop = yc + Math.sqrt(o * o - 22 * 22);
  const capRight: Pt[] = [[i, 0], [ear.bolt - hole, 0], [ear.bolt - hole, ear.t], [o, ear.t], ...arcPts(0, yc, o, 0, (Math.acos(22 / o) * 180) / Math.PI), [22, outerTop], [22, H.topY + 8], [12, H.topY + 8], [12, innerTop], ...arcPts(0, yc, i, (Math.acos(12 / i) * 180) / Math.PI, 0)];
  for (const poly of [capRight, mx(capRight)]) sb += cut(poly, 'hatch', Pb);
  sb += blank(rect(-12, 12, innerTop - 1, H.topY + 8), Pb) + blank(rect(-13, 13, H.topY + 8, H.topY + 18), Pb);
  // 3 – the shells: the lower one whole, the upper one only up to the window.
  sb += cut(sector(0, 0, rLin, rBack, 180, 360), 'hatch2', Pb) + cut(sector(0, 0, rBore, rLin, 180, 360), 'hatch3', Pb);
  for (const [a0, a1] of [[0, 90 - SHELL.windowDeg], [90 + SHELL.windowDeg, 180]]) sb += cut(sector(0, 0, rLin, rBack, a0, a1), 'hatch2', Pb) + cut(sector(0, 0, rBore, rLin, a0, a1), 'hatch3', Pb);
  // 4 – the shaft, cut across.
  sb += cut(arcPts(0, 0, rBore, 0, 360, 3), 'hatch', Pb);
  // 5 – the oil ring, cut across its width: the whole ring.
  const ringPath = `M${Xb(ringOut)} ${Y(-RING_DROP)}A${ringOut * k} ${ringOut * k} 0 1 0 ${Xb(-ringOut)} ${Y(-RING_DROP)}A${ringOut * k} ${ringOut * k} 0 1 0 ${Xb(ringOut)} ${Y(-RING_DROP)}Z M${Xb(ringIn)} ${Y(-RING_DROP)}A${ringIn * k} ${ringIn * k} 0 1 0 ${Xb(-ringIn)} ${Y(-RING_DROP)}A${ringIn * k} ${ringIn * k} 0 1 0 ${Xb(ringIn)} ${Y(-RING_DROP)}Z`;
  sb += `<path class="hatch3" fill-rule="evenodd" d="${ringPath}"/><path class="thick" fill="none" d="${ringPath}"/>`;
  // 7 – the cap bolts with their nuts, not cut.
  for (const sg of [1, -1]) {
    const z = sg * ear.bolt;
    sb += blank(rect(z - ear.boltD / 2, z + ear.boltD / 2, -ear.t - 22, ear.t), Pb);
    sb += blank(rect(z - 12, z + 12, ear.t, ear.t + 10), Pb) + blank(rect(z - 12, z + 12, -ear.t - 13, -ear.t), Pb);
    for (const d of [-6, 6]) sb += line(Xb(z + d), Y(ear.t), Xb(z + d), Y(ear.t + 10), 'thin') + line(Xb(z + d), Y(-ear.t), Xb(z + d), Y(-ear.t - 13), 'thin');
  }
  // 8 – the sight glass with its red line (+z), the drain plug (−z).
  sb += `<path d="${pd(Pb(rect(o + 4, o + 6, gy - 14, gy + 14)))}" style="fill:#d7ecf5"/>` + polyline(Pb(rect(o + 4, o + 6, gy - 14, gy + 14)), 'thin', true);
  sb += line(Xb(o + 3), Y(gy), Xb(o + 7), Y(gy), 'thick').replace('class="thick"', 'class="thick" style="stroke:#c0392b"');
  sb += blank(rect(-o - 7, -i, dy - 9, dy + 9), Pb) + blank(rect(-o - 16, -o - 7, dy - 11, dy + 11), Pb);
  s += note('sectionB', sb, { x: Xb(-H.foot.half), y: Y(H.topY + 18), w: 2 * H.foot.half * k, h: (H.topY + 18 - H.footY) * k });
  // The oil level, the centre lines.
  s += note('oil', line(Xb(-i), Y(gy), Xb(i), Y(gy), 'thin') + `<path class="arrow" d="M${Xb(-55)} ${Y(gy) - 0.2}l-1.6 -2.6h3.2z"/>`, { x: Xb(-i), y: Y(gy) - 4, w: 2 * i * k, h: 6 });
  s += line(Xb(-rBack - 6), Y(0), Xb(rBack + 6), Y(0), 'center') + line(Xb(0), Y(H.topY + 22), Xb(0), Y(H.footY - 4), 'center');
  s += line(Xb(-8), Y(-RING_DROP), Xb(8), Y(-RING_DROP), 'center');
  for (const z of [-ear.bolt, ear.bolt]) s += line(Xb(z), Y(ear.t + 14), Xb(z), Y(-ear.t - 26), 'center');
  for (const z of [-fh, fh]) s += line(Xb(z), Y(ft + 6), Xb(z), Y(H.footY - 4), 'center');
  // Dimensions.
  s += vd(Xb(-22), Y(H.topY), Xb(-H.foot.half), Y(H.footY), Xb(-H.foot.half) - 14, String(H.height), { note: 'height', size: 2.8 });
  s += hd(Xb(-ear.bolt), Y(ear.t + 10), Xb(ear.bolt), Y(ear.t + 10), Y(H.topY + 18) - 2, `${2 * ear.bolt}`, { note: 'bolts', size: 2.8, at: 0.3 });
  s += hd(Xb(-H.foot.half), Y(H.footY), Xb(H.foot.half), Y(H.footY), Y(H.footY) + 21, `${2 * H.foot.half}`, { note: 'foot', size: 2.8, at: 0.3 });
  s += hd(Xb(-fh), Y(H.footY), Xb(fh), Y(H.footY), Y(H.footY) + 14, `${2 * fh}`, { note: 'foot', size: 2.8, at: 0.3 });
  const winPt = (deg: number): [number, number] => [Xb(rBack * Math.cos((deg * Math.PI) / 180)), Y(rBack * Math.sin((deg * Math.PI) / 180))];
  const [wx, wy] = winPt(90 - SHELL.windowDeg);
  s += lead('window', wx, wy, Xb(o + 16), Y(ear.t + 34), `${SHELL.window} × ±${SHELL.windowDeg}°`, 30);
  s += text(xb - 100, 18, T('Разрез B–B', 'Section B–B'), { size: 3.8, cls: 'label', anchor: 'start' });
  // Cutting plane A–A at z = 0, looking towards −z.
  const yTop = Y(H.topY + 18) - 7;
  const yBot = Y(H.footY) + 2;
  let cpA = line(Xb(0), yTop - 8, Xb(0), yTop, 'thick') + line(Xb(0), yBot, Xb(0), yBot + 8, 'thick');
  cpA += line(Xb(0), yTop - 8, Xb(0) - 6, yTop - 8, 'thin') + line(Xb(0), yBot + 8, Xb(0) - 6, yBot + 8, 'thin');
  cpA += `<path class="arrow" d="M${Xb(0) - 7} ${yTop - 8}l2.6 -1l0 2z"/><path class="arrow" d="M${Xb(0) - 7} ${yBot + 8}l2.6 -1l0 2z"/>`;
  cpA += text(Xb(0) + 3, yTop - 6, 'A', { size: 4.2 }) + text(Xb(0) + 3, yBot + 11, 'A', { size: 4.2 });
  s += note('cut', cpA, { x: Xb(0) - 10, y: yTop - 12, w: 16, h: 14 });
  s += balloon(7, Xb(ear.bolt + 4), Y(-ear.t - 8), Xb(ear.bolt + 34), Y(-ear.t - 18));
  s += balloon(8, Xb(o + 5), Y(gy - 10), Xb(o + 40), Y(gy - 20));
  s += balloon(5, Xb(ringOut * 0.7), Y(-RING_DROP - ringOut * 0.7), Xb(ringOut + 36), Y(-RING_DROP - 50));

  s += bomTable(26, 287, [
    { pos: 1, name: T('Корпус (основа)', 'Housing base'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Капак', 'Cap'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 3, name: T('Вложка (горна с прозорец)', 'Shell (upper with window)'), qty: 2, spec: `St + ${LINING.name.split(' ')[0]}` },
    { pos: 4, name: T('Вал', 'Shaft'), qty: 1, spec: `${SHAFT_STEEL.name} – ø${D} ${SHAFT_TOL.name}` },
    { pos: 5, name: T('Маслен пръстен', 'Oil ring'), qty: 1, spec: `CuZn39Pb3 – ø${RING.innerD} × ${RING.section}` },
    { pos: 6, name: T('Уплътнение', 'Seal'), qty: 2, spec: T(`филц, ø${D}`, `felt, ø${D}`) },
    { pos: 7, name: T('Болт M16 × 70 с гайка', 'Bolt M16 × 70 with nut'), qty: 2, spec: 'ISO 4014 / 4032 – 8.8' },
    { pos: 8, name: T('Тапи, шауглас', 'Plugs, sight glass'), qty: 3, spec: 'G 3/4, G 1/2' },
  ], [10, 62, 10, 98]);
  s += notesBlock(232, 204, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Вложките – разстъргани заедно в затегнатия корпус до ${boreText()}.`, `1. The shells bored together in the tightened housing to ${boreText()}.`), key: 'bore' },
    { t: T(`2. Болтовете на капака – на ред до ${CAP_BOLT.torque} N·m.`, `2. The cap bolts tightened in turn to ${CAP_BOLT.torque} N·m.`), key: 'bolts' },
    { t: T('3. Капакът и основата – комплект, не се разменят.', '3. The cap and the base are a pair and are not swapped.'), key: 'together' },
    { t: T(`4. Масло ISO VG ${OIL.vg} до червената черта (≈ ${comma(OIL_LITRES, 1)} l).`, `4. Oil ISO VG ${OIL.vg} up to the red line (about ${OIL_LITRES.toFixed(1)} l).`), key: 'oil' },
    { t: T('5. Валът да се върти с ръка, пръстенът – свободно с него.', '5. The shaft to turn by hand, the ring freely with it.'), key: 'free' },
  ], 176);
  s += titleBlock(410, 287, {
    name: T('Плъзгащ лагер с маслен пръстен', 'Plain bearing with an oil ring'),
    material: T('Сглобка', 'Assembly'),
    scale: '1:2',
    number: 'MD-PB-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T(`≈ ${comma(bearingMass(), 0)} kg`, `≈ ${bearingMass().toFixed(0)} kg`),
  });
  return s + sheetEnd();
}
