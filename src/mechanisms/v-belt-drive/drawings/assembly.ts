/**
 * Assembly drawing of the V-belt drive, seen along the shafts from the pulley side at 1:5: the base frame, the motor
 * on its slide rails, the fan with its spiral housing, the two pulleys and the belts – the tight strand below, the
 * slack one above – with the centre distance, the slope of the line of centres, the arcs of contact and the travel
 * of the motor for fitting and tensioning, the parts list and the technical requirements.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { IEC132 } from '../../common/machines';
import { housingRadius } from '../parts';
import { BASE, BASE_TOP, BETA1_DEG, BUSH, D0, D1, D2, FAN, HOUSING, INCLINE_DEG, KS, LD, PILLOW, POWER_KW, RAIL, RAIL_H, RPM, SPA } from '../params';

const k = 0.2;
const OX = 176;
const OY = 150;
const X = (x: number): number => OX + k * x;
const Y = (y: number): number => OY - k * y;
const P = (list: [number, number][]): [number, number][] => list.map(([x, y]) => [X(x), Y(y)]);

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(LT('Изглед откъм шайбите', 'View from the pulley side'), LT('Гледа се по осите на валовете, мащаб 1:5. Вентилаторът е горе вляво, двигателят – долу вдясно, линията на центровете се издига под 30°.', 'Looking along the shafts, scale 1:5. The fan is up on the left, the motor down on the right, the line of centres rises at 30°.')),
  a: N(LT(`Междуосие a = ${comma(D0.a, 1)} mm`, `Centre distance a = ${D0.a.toFixed(1)} mm`), LT(`Не се избира свободно: следва от стандартната дължина на ремъка Ld = ${LD} mm и двата диаметъра. Шините дават още ±${RAIL.travel} mm за поставяне и опъване.`, `It is not chosen freely: it follows from the standard belt length Ld = ${LD} mm and the two diameters. The rails give another ±${RAIL.travel} mm for fitting and tensioning.`)),
  incline: N(LT(`Наклон ${INCLINE_DEG}°`, `Slope ${INCLINE_DEG}°`), LT('Предавката може да е под всякакъв ъгъл до около 60°. Над него ремъците лесно изпадат от долната шайба, ако се отпуснат.', 'A drive may slope at any angle up to about 60°. Steeper, slack belts easily fall out of the lower pulley.')),
  beta: N(LT(`Обхват β₁ = ${comma(BETA1_DEG, 1)}°`, `Arc of contact β₁ = ${BETA1_DEG.toFixed(1)}°`), LT('Ъгълът, по който ремъкът лежи на малката шайба. Колкото е по-малък, толкова по-лесно ремъкът приплъзва – затова каталогът го наказва с c₁.', 'The angle over which the belt lies on the small pulley. The smaller it is, the easier the belt slips – so the catalogue penalises it with c₁.')),
  tight: N(LT('Опънат клон (долу)', 'Tight strand (below)'), LT(`Двигателят го навива на шайбата си: F₁ ≈ ${comma(D0.forces.F1, 0)} N на ремък при изчислителната мощност. Опънатият клон отдолу е правилото – провисналият отгоре увеличава обхвата.`, `The motor winds it onto its pulley: F₁ ≈ ${D0.forces.F1.toFixed(0)} N a belt at the design power. The tight strand below is the rule – the slack one sagging on top adds to the arc of contact.`)),
  slack: N(LT('Отпуснат клон (горе)', 'Slack strand (above)'), LT(`F₂ ≈ ${comma(D0.forces.F2, 0)} N на ремък. Ако беше долу, провисването му щеше да намали обхвата на двете шайби.`, `F₂ ≈ ${D0.forces.F2.toFixed(0)} N a belt. Were it below, its sag would reduce the arc on both pulleys.`)),
  travel: N(LT('Ход на двигателя', 'Travel of the motor'), LT('Към вентилатора – за да влязат ремъците без насилие; навън с винтовете – за опъване и за дотягане, когато новите ремъци се разтегнат.', 'Towards the fan – so the belts go on without force; outwards with the screws – to tension them, and to retension when new belts stretch.')),
  ratio: N(LT(`i = ${D2}/${D1} = ${comma(D0.i, 3)}`, `i = ${D2}/${D1} = ${D0.i.toFixed(3)}`), LT(`n₂ = ${RPM}/${comma(D0.i, 3)} · 0,99 = ${comma(D0.n2, 0)} min⁻¹. Ремъкът се плъзга по малко във всеки оборот (еластично приплъзване), затова предавката не е точна.`, `n₂ = ${RPM}/${D0.i.toFixed(3)} · 0.99 = ${D0.n2.toFixed(0)} min⁻¹. The belt creeps a little every turn (elastic slip), so the drive is not exact.`)),
  pos1: N(LT('Рама', 'Frame'), LT('Заварена от U-профили. Носи и двигателя, и вентилатора – иначе силата на ремъците би ги разместила.', 'Welded from channels. It carries both the motor and the fan – else the pull of the belts would move them apart.')),
  pos2: N(LT('Опъвателни шини', 'Slide rails'), LT('Две шини под редовете крака, с винт M16 в края.', 'Two rails under the rows of feet, with an M16 push screw at the end.')),
  pos3: N(LT('Двигател', 'Motor'), LT(`IEC 132, ${comma(POWER_KW, 1)} kW, ${RPM} min⁻¹.`, `IEC 132, ${POWER_KW.toFixed(1)} kW, ${RPM} min⁻¹.`)),
  pos4: N(LT('Малка шайба', 'Small pulley'), LT(`SPA ø${D1} × 2 канала, чугун.`, `SPA ø${D1} × 2 grooves, cast iron.`)),
  pos5: N(LT('Конусни втулки', 'Taper bushes'), LT(`Размер 1610, отвори ø38 и ø40, винтове ${BUSH.screwTorque} N·m.`, `Size 1610, bores ø38 and ø40, screws ${BUSH.screwTorque} N·m.`)),
  pos6: N(LT('Ремъци', 'Belts'), LT(`SPA ${LD}, комплект от ${D0.z} ремъка с еднаква дължина.`, `SPA ${LD}, a matched set of ${D0.z} belts.`)),
  pos7: N(LT('Голяма шайба', 'Large pulley'), LT(`SPA ø${D2} × 2 канала, с четири отвора в диска.`, `SPA ø${D2} × 2 grooves, four holes in the web.`)),
  pos8: N(LT('Лагерни корпуси', 'Pillow blocks'), LT(`Два корпуса за вал ø40, височина на оста ${comma(PILLOW.H, 1)} mm.`, `Two housings for a ø40 shaft, centre height ${PILLOW.H.toFixed(1)} mm.`)),
  pos9: N(LT('Стойка', 'Pedestal'), LT('Заварена стоманена стойка под лагерите.', 'A welded steel pedestal under the bearings.')),
  pos10: N(LT('Корпус на вентилатора', 'Fan housing'), LT('Спирала около работното колело, изход горе вляво.', 'A spiral round the impeller, the outlet at the top left.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите са номерирани отдолу нагоре и съответстват на балончетата на изгледа.', 'The items are numbered from the bottom up and match the balloons on the view.')),
  req1: N(LT('Съосност на шайбите', 'Pulleys in line'), LT('Линия, опряна на челата на двете шайби, трябва да ги докосва по две точки. Изкривяване над 0,5° износва ремъците от едната страна и ги обръща в каналите.', 'A straightedge against the faces of both pulleys must touch each at two points. A twist of more than 0.5° wears the belts on one side and turns them over in the grooves.')),
  req2: N(LT('Опъване', 'Tension'), LT(`Сила ${comma(D0.testMin, 0)}–${comma(D0.testMax, 0)} N по средата на клона огъва ремъка с ${comma(D0.deflection, 1)} mm (1,6 mm на 100 mm дължина на клона). Новите ремъци се опъват към горната граница.`, `A force of ${D0.testMin.toFixed(0)}–${D0.testMax.toFixed(0)} N in the middle of the span deflects a belt by ${D0.deflection.toFixed(1)} mm (1.6 mm per 100 mm of span). New belts are tensioned towards the upper limit.`)),
  req3: N(LT('Дотягане', 'Retensioning'), LT('Новите ремъци сядат в каналите през първите 24 часа и губят част от опъването – проверява се отново след първия ден.', 'New belts seat in the grooves during the first 24 hours and lose part of the tension – it is checked again after the first day.')),
  req4: N(LT('Предпазител', 'Guard'), LT('В цеха ремъчната предавка се затваря с предпазител. В модела е махнат, за да се виждат ремъците.', 'In the plant a belt drive is closed in by a guard. In the model it is left off so the belts can be seen.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:5, лист 1 от 3.', 'An assembly drawing at 1:5, sheet 1 of 3.')),
};

/** Points of the datum circle of a pulley, as an SVG circle at the drawing scale. */
const pulleyView = (cx: number, cy: number, dd: number): string =>
  circle(X(cx), Y(cy), (k * (dd + 2 * SPA.b)) / 2, 'thick') + circle(X(cx), Y(cy), (k * dd) / 2, 'center') + circle(X(cx), Y(cy), k * 40, 'thin') + circle(X(cx), Y(cy), (k * 38) / 2, 'thin');

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const yB = BASE_TOP;
  // Base frame and rails.
  let frame = polyline(P([[BASE.x0, yB], [BASE.x1, yB], [BASE.x1, yB - BASE.h], [BASE.x0, yB - BASE.h]]), 'thick', true);
  frame += line(X(BASE.x0), Y(yB - 8), X(BASE.x1), Y(yB - 8), 'thin') + line(X(BASE.x0), Y(yB - BASE.h + 8), X(BASE.x1), Y(yB - BASE.h + 8), 'thin');
  frame += polyline(P([[-RAIL.L / 2, yB], [RAIL.L / 2, yB], [RAIL.L / 2, yB + RAIL_H], [-RAIL.L / 2, yB + RAIL_H]]), 'thick', true);
  s += note('pos1', frame, { x: X(BASE.x0), y: Y(yB), w: k * (BASE.x1 - BASE.x0), h: k * BASE.h });
  // Motor: the finned frame end-on, the feet and the terminal box.
  let mot = circle(X(0), Y(0), k * 117, 'thick') + circle(X(0), Y(0), k * 104, 'thin');
  mot += polyline(P([[-IEC132.footA / 2 - 22, -IEC132.axisH], [IEC132.footA / 2 + 22, -IEC132.axisH], [IEC132.footA / 2 + 22, -IEC132.axisH + 18], [-IEC132.footA / 2 - 22, -IEC132.axisH + 18]]), 'thick', true);
  mot += polyline(P([[-62, 117], [62, 117], [62, 184], [-62, 184]]), 'thick', true);
  s += note('pos3', mot, { x: X(-117), y: Y(184), w: k * 234, h: k * 316 });
  // Fan housing: the spiral and the outlet duct, the pedestal under the bearings (behind, hidden).
  const t0 = (HOUSING.tongueDeg * Math.PI) / 180;
  const t1 = 2.5 * Math.PI;
  const spiral: [number, number][] = [];
  for (let j = 0; j <= 64; j++) {
    const t = t0 + ((t1 - t0) * j) / 64;
    const r = housingRadius(t);
    spiral.push([FAN.x + r * Math.cos(t), FAN.y + r * Math.sin(t)]);
  }
  const xEnd = FAN.x - HOUSING.ductL;
  spiral.push([xEnd, FAN.y + HOUSING.rE], [xEnd, FAN.y + HOUSING.rT - 6]);
  let fan = polyline(P(spiral), 'thick', true) + circle(X(FAN.x), Y(FAN.y), k * HOUSING.inletR, 'hidden-line');
  fan += polyline(P([[xEnd - 10, FAN.y + HOUSING.rT - 31], [xEnd, FAN.y + HOUSING.rT - 31], [xEnd, FAN.y + HOUSING.rE + 25], [xEnd - 10, FAN.y + HOUSING.rE + 25]]), 'thick', true);
  s += note('pos10', fan, { x: X(xEnd), y: Y(FAN.y + HOUSING.rE), w: k * (HOUSING.ductL + HOUSING.rE), h: k * 2 * HOUSING.rE });
  const pedTop = FAN.y - PILLOW.H - 18;
  s += note('pos9', polyline(P([[FAN.x - 110, yB], [FAN.x - 110, pedTop], [FAN.x + 110, pedTop], [FAN.x + 110, yB]]), 'hidden-line'), { x: X(FAN.x - 110), y: Y(pedTop), w: 44, h: k * (pedTop - yB) });
  s += note('pos8', polyline(P([[FAN.x - PILLOW.L / 2, pedTop + 18], [FAN.x + PILLOW.L / 2, pedTop + 18], [FAN.x + PILLOW.L / 2, pedTop + 34], [FAN.x - PILLOW.L / 2, pedTop + 34]]), 'thin', true), { x: X(FAN.x - PILLOW.L / 2), y: Y(pedTop + 34), w: k * PILLOW.L, h: 4 });
  // Pulleys, bushes, belts.
  s += note('pos4', pulleyView(0, 0, D1), { x: X(-73), y: Y(73), w: k * 146, h: k * 146 });
  s += note('pos7', pulleyView(FAN.x, FAN.y, D2), { x: X(FAN.x - 103), y: Y(FAN.y + 103), w: k * 206, h: k * 206 });
  s += note('pos5', circle(X(0), Y(0), (k * BUSH.D) / 2, 'thin') + circle(X(FAN.x), Y(FAN.y), (k * BUSH.D) / 2, 'thin'), { x: X(-30), y: Y(30), w: 12, h: 12 });
  const ux = FAN.x / D0.a;
  const uy = FAN.y / D0.a;
  const sg = (D2 - D1) / 2 / D0.a;
  const cg = Math.sqrt(1 - sg * sg);
  const n = (sgn: number): [number, number] => [-sg * ux - sgn * cg * uy, -sg * uy + sgn * cg * ux];
  const ro1 = (D1 + 2 * SPA.b) / 2;
  const ro2 = (D2 + 2 * SPA.b) / 2;
  const [na, nb] = [n(1), n(-1)];
  const tight = P([[ro1 * na[0], ro1 * na[1]], [FAN.x + ro2 * na[0], FAN.y + ro2 * na[1]]]);
  const slack = P([[ro1 * nb[0], ro1 * nb[1]], [FAN.x + ro2 * nb[0], FAN.y + ro2 * nb[1]]]);
  s += note('tight', line(tight[0][0], tight[0][1], tight[1][0], tight[1][1], 'thick'), { x: Math.min(tight[0][0], tight[1][0]), y: Math.min(tight[0][1], tight[1][1]), w: Math.abs(tight[1][0] - tight[0][0]), h: Math.abs(tight[1][1] - tight[0][1]) });
  s += note('slack', line(slack[0][0], slack[0][1], slack[1][0], slack[1][1], 'thick'), { x: Math.min(slack[0][0], slack[1][0]), y: Math.min(slack[0][1], slack[1][1]), w: Math.abs(slack[1][0] - slack[0][0]), h: Math.abs(slack[1][1] - slack[0][1]) });
  s += note('pos6', '', { x: (tight[0][0] + tight[1][0]) / 2 - 5, y: (tight[0][1] + tight[1][1]) / 2 - 5, w: 10, h: 10 });
  // Centre lines and the line of centres with its dimension and slope.
  for (const [cx, cy, r] of [[0, 0, 90], [FAN.x, FAN.y, 120]] as [number, number, number][])
    s += line(X(cx - r), Y(cy), X(cx + r), Y(cy), 'center') + line(X(cx), Y(cy - r), X(cx), Y(cy + r), 'center');
  s += line(X(0), Y(0), X(FAN.x), Y(FAN.y), 'center');
  // The dimension of a along the line of centres, offset towards the upper left.
  const off = 30;
  const ox = -uy * off;
  const oy = ux * off;
  const a0 = [X(ox), Y(oy)];
  const a1 = [X(FAN.x + ox), Y(FAN.y + oy)];
  let dimA = line(X(0), Y(0), a0[0], a0[1], 'thin') + line(X(FAN.x), Y(FAN.y), a1[0], a1[1], 'thin') + line(a0[0], a0[1], a1[0], a1[1], 'thin');
  const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
  dimA += arrowHead(a0[0], a0[1], ang + Math.PI) + arrowHead(a1[0], a1[1], ang);
  dimA += text((a0[0] + a1[0]) / 2 - 3, (a0[1] + a1[1]) / 2 - 2, `a = ${comma(D0.a, 1)}`, { size: 3.4, rotate: (ang * 180) / Math.PI + 180 });
  s += note('a', dimA, { x: Math.min(a0[0], a1[0]), y: Math.min(a0[1], a1[1]) - 4, w: Math.abs(a1[0] - a0[0]), h: Math.abs(a1[1] - a0[1]) + 8 });
  // Slope: an arc at the motor centre from the horizontal to the line of centres.
  const rA = 22;
  const arc = `M${X(-rA / k)} ${Y(0)} A${rA} ${rA} 0 0 0 ${X((-rA / k) * Math.cos(Math.PI / 6))} ${Y((rA / k) * Math.sin(Math.PI / 6))}`;
  s += note('incline', path(arc, 'thin') + text(X(-rA / k) - 8, Y(0) - 3, `${INCLINE_DEG}°`, { size: 3.2 }), { x: X(-rA / k) - 14, y: Y(0) - 10, w: 20, h: 12 });
  // Arc of contact on the small pulley, drawn just outside it.
  const rb = k * 96;
  const aS = Math.atan2(nb[1], nb[0]);
  const aE = Math.atan2(na[1], na[0]);
  const pS = [X(0) + rb * Math.cos(aS), Y(0) - rb * Math.sin(aS)];
  const pE = [X(0) + rb * Math.cos(aE), Y(0) - rb * Math.sin(aE)];
  s += note('beta', path(`M${pS[0]} ${pS[1]} A${rb} ${rb} 0 0 1 ${pE[0]} ${pE[1]}`, 'thin') + text(X(0) + rb + 3, Y(0) - 16, `β₁ = ${comma(BETA1_DEG, 1)}°`, { size: 3.2, anchor: 'start' }), { x: X(0) + 6, y: Y(0) - 24, w: 36, h: 40 });
  // Turning direction on both pulleys and the travel of the motor.
  for (const [cx, cy, r] of [[0, 0, 60], [FAN.x, FAN.y, 85]] as [number, number, number][]) {
    const rr = k * r;
    const b0 = 1.15 * Math.PI;
    const b1 = 1.55 * Math.PI;
    // Counter-clockwise (positive about +z): on paper, with y up, the sweep is anticlockwise too.
    s += path(`M${X(cx) + rr * Math.cos(b0)} ${Y(cy) - rr * Math.sin(b0)} A${rr} ${rr} 0 0 0 ${X(cx) + rr * Math.cos(b1)} ${Y(cy) - rr * Math.sin(b1)}`, 'thin');
    s += arrowHead(X(cx) + rr * Math.cos(b1), Y(cy) - rr * Math.sin(b1), Math.atan2(-Math.cos(b1), -Math.sin(b1)), 2.6);
  }
  const yT = Y(yB) + 8;
  s += note('travel', line(X(-60), yT, X(60), yT, 'thin') + arrowHead(X(-60), yT, Math.PI) + arrowHead(X(60), yT, 0) + text(X(0), yT + 5, `±${RAIL.travel}`, { size: 3.2 }), { x: X(-60), y: yT - 4, w: k * 120, h: 10 });
  s += note('ratio', text(X(FAN.x) + 26, Y(FAN.y) - 26, `n₂ = ${comma(D0.n2, 0)} min⁻¹`, { size: 3.2, anchor: 'start' }), { x: X(FAN.x) + 24, y: Y(FAN.y) - 31, w: 34, h: 7 });
  s += note('view', text(X(BASE.x0), Y(yB - BASE.h) + 12, T('Изглед откъм шайбите, M 1:5', 'View from the pulley side, scale 1:5'), { size: 3.6, anchor: 'start', cls: 'label' }), { x: X(BASE.x0), y: Y(yB - BASE.h) + 6, w: 80, h: 8 });
  // Balloons.
  s += balloon(1, X(BASE.x0 + 80), Y(yB - 40), X(BASE.x0 + 80) - 10, Y(yB - 40) + 14);
  s += balloon(2, X(RAIL.L / 2 - 20), Y(yB + 20), X(RAIL.L / 2) + 14, Y(yB + 20) + 10);
  s += balloon(3, X(80), Y(80), X(150), Y(150));
  s += balloon(4, X(50), Y(-50), X(125), Y(-125));
  s += balloon(5, X(-25), Y(-5), X(-60), Y(-90));
  s += balloon(6, (tight[0][0] + tight[1][0]) / 2, (tight[0][1] + tight[1][1]) / 2, (tight[0][0] + tight[1][0]) / 2 + 8, (tight[0][1] + tight[1][1]) / 2 + 24);
  s += balloon(7, X(FAN.x + 70), Y(FAN.y + 72), X(FAN.x + 100), Y(FAN.y + 190));
  s += balloon(8, X(FAN.x + PILLOW.L / 2), Y(pedTop + 26), X(FAN.x + 190), Y(pedTop + 26));
  s += balloon(9, X(FAN.x + 105), Y(yB + 60), X(FAN.x + 190), Y(yB + 60));
  s += balloon(10, X(FAN.x - 300), Y(FAN.y - 150), X(FAN.x - 360), Y(FAN.y - 200));
  // Parts list and technical requirements.
  s += bomTable(230, 255, [
    { pos: 1, name: T('Рама', 'Frame'), qty: 1, spec: T('U80, S235', 'U80, S235') },
    { pos: 2, name: T('Опъвателна шина', 'Slide rail'), qty: 2, spec: T('с винт M16', 'with M16 screw') },
    { pos: 3, name: T('Двигател 7,5 kW', 'Motor 7.5 kW'), qty: 1, spec: 'IEC 132 M, B3' },
    { pos: 4, name: T(`Шайба SPA ø${D1}-2`, `Pulley SPA ø${D1}-2`), qty: 1, spec: 'ISO 4183, EN-GJL-250' },
    { pos: 5, name: T('Конусна втулка 1610', 'Taper bush 1610'), qty: 2, spec: T('ø38 и ø40', 'ø38 and ø40') },
    { pos: 6, name: T(`Ремък SPA ${LD}`, `Belt SPA ${LD}`), qty: D0.z, spec: T('ISO 4184, комплект', 'ISO 4184, matched set') },
    { pos: 7, name: T(`Шайба SPA ø${D2}-2`, `Pulley SPA ø${D2}-2`), qty: 1, spec: 'ISO 4183, EN-GJL-250' },
    { pos: 8, name: T('Лагерен корпус ø40', 'Pillow block ø40'), qty: 2, spec: T('с търкалящ лагер', 'with ball bearing') },
    { pos: 9, name: T('Стойка', 'Pedestal'), qty: 1, spec: 'S235' },
    { pos: 10, name: T('Вентилатор', 'Fan'), qty: 1, spec: T('радиален, ø500', 'radial, ø500') },
  ]);
  s += notesBlock(24, 236, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Челата на шайбите – в една равнина, изкривяване под 0,5°.', '1. The pulley faces in one plane, twist below 0.5°.'), key: 'req1' },
    { t: T(`2. Опъване: ${comma(D0.testMin, 0)}–${comma(D0.testMax, 0)} N за ${comma(D0.deflection, 1)} mm провисване.`, `2. Tension: ${D0.testMin.toFixed(0)}–${D0.testMax.toFixed(0)} N for ${D0.deflection.toFixed(1)} mm deflection.`), key: 'req2' },
    { t: T('3. Дотягане след първите 24 часа.', '3. Retension after the first 24 hours.'), key: 'req3' },
    { t: T('4. В експлоатация – с предпазител.', '4. In service – with a guard.'), key: 'req4' },
  ], 190);
  s += text(24, 228, T(`P = ${comma(POWER_KW, 1)} kW · Ks = ${comma(KS, 1)} · i = ${comma(D0.i, 2)}`, `P = ${POWER_KW.toFixed(1)} kW · Ks = ${KS.toFixed(1)} · i = ${D0.i.toFixed(2)}`), { size: 3.2, anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Клиноремъчна предавка', 'V-belt drive'),
    material: '—',
    scale: '1:5',
    number: 'MD-VB-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: '—',
  });
  return s + sheetEnd();
}
