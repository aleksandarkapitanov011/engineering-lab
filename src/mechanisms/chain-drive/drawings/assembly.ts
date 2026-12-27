/**
 * Assembly drawing of the roller chain drive, seen along the shafts from the sprocket side at 1:5: the base frame,
 * the gearmotor on its slide rails, the drum on its pedestals behind the large sprocket, the two sprockets and the
 * chain – the tight side on top, the slack one sagging below – with the centre distance, the slope of the line of
 * centres, the arc of contact, the sag and the travel of the gearmotor, the parts list and the technical requirements.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { BASE, BASE_TOP, BETA1_DEG, BORE, CHAIN, D0, DRUM, DRUM_SHELL, GEAR, INCLINE_DEG, KS, LINKS, LOOP, PILLOW, POWER_KW, RAIL, RAIL_H, SAG, Z1, Z2 } from '../params';

const k = 0.2;
const OX = 110;
const OY = 102;
const X = (x: number): number => OX + k * x;
const Y = (y: number): number => OY - k * y;
const P = (list: [number, number][]): [number, number][] => list.map(([x, y]) => [X(x), Y(y)]);

const PED_TOP = DRUM.y - PILLOW.H - 4;
const PED_HALF = 115;

export const assemblyNotes: Record<string, DrawingNote> = {
  view: N(LT('Изглед откъм колелата', 'View from the sprocket side'), LT(`Гледа се по осите на валовете, мащаб 1:5. Мотор-редукторът е вляво, барабанът – горе вдясно, линията на центровете се издига под ${INCLINE_DEG}°.`, `Looking along the shafts, scale 1:5. The gearmotor is on the left, the drum up on the right, the line of centres rises at ${INCLINE_DEG}°.`)),
  a: N(LT(`Междуосие a = ${comma(D0.a, 1)} mm`, `Centre distance a = ${D0.a.toFixed(1)} mm`), LT(`${LINKS} звена дават ${comma(D0.aTaut, 1)} mm без провисване; мотор-редукторът стои ${comma(D0.aTaut - D0.a, 1)} mm по-близо, за да провисне отпуснатият клон. Шините дават още ±${RAIL.travel} mm за поставяне и за износването.`, `${LINKS} links give ${D0.aTaut.toFixed(1)} mm without sag; the gearmotor stands ${(D0.aTaut - D0.a).toFixed(1)} mm closer so the slack side sags. The rails give another ±${RAIL.travel} mm for fitting and for the wear.`)),
  incline: N(LT(`Наклон ${INCLINE_DEG}°`, `Slope ${INCLINE_DEG}°`), LT('Верижната предавка работи най-добре близо до хоризонталата. Над 60° долното колело губи обхват, щом веригата провисне – тогава трябва обтегач.', 'A chain drive runs best near the horizontal. Above 60° the lower sprocket loses its wrap as soon as the chain sags – then a tensioner is needed.')),
  beta: N(LT(`Обхват β₁ = ${comma(BETA1_DEG, 1)}°`, `Arc of contact β₁ = ${BETA1_DEG.toFixed(1)}°`), LT(`На малкото колело веригата лежи на ${Math.round((BETA1_DEG / 360) * Z1)} зъба. Препоръчва се поне 120° – иначе малко зъби носят целия товар и се износват бързо.`, `On the small sprocket the chain lies on ${Math.round((BETA1_DEG / 360) * Z1)} teeth. At least 120° is recommended – else a few teeth carry all the load and wear fast.`)),
  tight: N(LT('Опънат клон (горе)', 'Tight side (on top)'), LT(`Малкото колело го навива: F = ${comma(D0.forces.F, 0)} N при ${comma(D0.v, 2)} m/s. При веригата опънатият клон е горе – провисналият долен се отделя от зъбите сам.`, `The small sprocket winds it in: F = ${D0.forces.F.toFixed(0)} N at ${D0.v.toFixed(2)} m/s. On a chain the tight side is on top – the sagging lower one leaves the teeth by itself.`)),
  slack: N(LT('Отпуснат клон (долу)', 'Slack side (below)'), LT(`Носи само собственото си тегло и центробежните ${comma(D0.forces.Fc, 1)} N. Ако беше горе, провисването му би се навило на колелата и веригата би прескочила зъби.`, `It carries only its own weight and the centrifugal ${D0.forces.Fc.toFixed(1)} N. Were it on top, its sag would fold into the sprockets and the chain could jump teeth.`)),
  sag: N(LT(`Провисване f ≈ ${comma(SAG, 0)} mm`, `Sag f ≈ ${SAG.toFixed(0)} mm`), LT(`2 % от дължината на клона (${comma(LOOP.span, 0)} mm). Мери се по средата на долния клон, като горният е опънат с ръка в посоката на въртене.`, `2 % of the span (${LOOP.span.toFixed(0)} mm). Measured in the middle of the lower side, with the upper one pulled taut by hand in the direction of rotation.`)),
  travel: N(LT('Ход на мотор-редуктора', 'Travel of the gearmotor'), LT('Към барабана – за да се сложи веригата; навън с винтовете – за провисването и после за удължаването от износване (до 67 mm по веригата, т.е. ~33 mm по междуосието).', 'Towards the drum – to fit the chain; outwards with the screws – for the sag and later for the wear elongation (up to 67 mm along the chain, i.e. ~33 mm of centre distance).')),
  ratio: N(LT(`i = ${Z2}/${Z1} = ${comma(D0.i, 0)}`, `i = ${Z2}/${Z1} = ${D0.i.toFixed(0)}`), LT(`n₂ = ${comma(D0.n1, 1)} / ${comma(D0.i, 0)} = ${comma(D0.n2, 1)} min⁻¹ – точно, без приплъзване.`, `n₂ = ${D0.n1.toFixed(1)} / ${D0.i.toFixed(0)} = ${D0.n2.toFixed(1)} min⁻¹ – exactly, with no slip.`)),
  pos1: N(LT('Рама', 'Frame'), LT('Заварена от U-профили. Носи мотор-редуктора и барабана на обща основа – веригата ги дърпа един към друг.', 'Welded from channels. It carries the gearmotor and the drum on one base – the chain pulls them towards each other.')),
  pos2: N(LT('Опъвателни шини', 'Slide rails'), LT('Две шини под краката на редуктора, с винт M16 откъм барабана.', 'Two rails under the gear unit feet, with an M16 push screw on the drum side.')),
  pos3: N(LT('Мотор-редуктор', 'Gearmotor'), LT(`Двигател ${comma(POWER_KW, 1)} kW с фланец FF265 на цилиндричен редуктор i = ${D0.cfg.gear}; изходящ вал ø${BORE.out}.`, `A ${POWER_KW.toFixed(1)} kW motor with flange FF265 on a helical gear unit i = ${D0.cfg.gear}; output shaft ø${BORE.out}.`)),
  pos4: N(LT('Малко колело', 'Small sprocket'), LT(`z = ${Z1}, ${CHAIN.name}, зъбите закалени.`, `z = ${Z1}, ${CHAIN.name}, teeth hardened.`)),
  pos5: N(LT('Верига', 'Chain'), LT(`ISO 606 ${CHAIN.name}, ${LINKS} звена, със съединително звено и клипс.`, `ISO 606 ${CHAIN.name}, ${LINKS} links, with a connecting link and a spring clip.`)),
  pos6: N(LT('Голямо колело', 'Large sprocket'), LT(`z = ${Z2}, с шест олекотяващи отвора.`, `z = ${Z2}, with six lightening holes.`)),
  pos7: N(LT('Барабан', 'Drum'), LT(`ø${2 * (DRUM_SHELL.r + DRUM_SHELL.lagging)} с гумено покритие, зад голямото колело.`, `ø${2 * (DRUM_SHELL.r + DRUM_SHELL.lagging)} with rubber lagging, behind the large sprocket.`)),
  pos8: N(LT('Лагерни корпуси', 'Pillow blocks'), LT(`Два корпуса за вал ø${BORE.drum}, височина на оста ${comma(PILLOW.H, 1)} mm.`, `Two housings for a ø${BORE.drum} shaft, centre height ${PILLOW.H.toFixed(1)} mm.`)),
  pos9: N(LT('Стойки', 'Pedestals'), LT('Две заварени стойки под лагерите.', 'Two welded pedestals under the bearings.')),
  pos10: N(LT('Шпонки и челни шайби', 'Keys and end washers'), LT('Шпонка 14 × 9 и 16 × 10 по DIN 6885; челна шайба с болт на всеки вал.', 'Keys 14 × 9 and 16 × 10 to DIN 6885; an end washer with a bolt on each shaft.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите са номерирани отдолу нагоре и съответстват на балончетата на изгледа.', 'The items are numbered from the bottom up and match the balloons on the view.')),
  req1: N(LT('Колелата в една равнина', 'Sprockets in one plane'), LT('Линия, опряна на страните на зъбите на двете колела, трябва да ги докосва по цялата ширина. Изместване над ~1 mm на метър междуосие износва зъбите и вътрешните пластини от едната страна.', 'A straightedge against the sides of the teeth of both sprockets must touch them over the whole width. An offset of more than ~1 mm per metre of centre distance wears the teeth and the inner plates on one side.')),
  req2: N(LT('Провисване', 'Sag'), LT(`f ≈ 2 % от клона – ${comma(SAG, 0)} mm. Проверява се при всяко смазване; при удължение 3 % веригата се сменя.`, `f ≈ 2 % of the span – ${SAG.toFixed(0)} mm. It is checked at each lubrication; at 3 % elongation the chain is replaced.`)),
  req3: N(LT('Смазване', 'Lubrication'), LT(`Масло ISO VG 100–150 в шарнирите, капково или с четка, при ${comma(D0.v, 1)} m/s. Преди първото пускане веригата се смазва.`, `Oil ISO VG 100–150 into the joints, by drip or brush, at ${D0.v.toFixed(1)} m/s. The chain is oiled before the first start.`)),
  req4: N(LT('Предпазител', 'Guard'), LT('В цеха верижната предавка се затваря с предпазен капак. В модела е махнат, за да се вижда веригата.', 'In the plant a chain drive is closed in by a guard. In the model it is left off so the chain can be seen.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:5, лист 1 от 3.', 'An assembly drawing at 1:5, sheet 1 of 3.')),
};

/** A sprocket end-on: tip circle, pitch circle (centre line), root circle, hub and bore. */
const sprocketView = (cx: number, cy: number, d: number, da: number, hub: number, bore: number): string =>
  circle(X(cx), Y(cy), (k * da) / 2, 'thick') + circle(X(cx), Y(cy), (k * d) / 2, 'center') + circle(X(cx), Y(cy), (k * (d - CHAIN.d1)) / 2, 'thin') + circle(X(cx), Y(cy), (k * hub) / 2, 'thin') + circle(X(cx), Y(cy), (k * bore) / 2, 'thin');

/** The loop of the chain sampled along its length, offset by `off` mm outwards (positive) or inwards. */
function loopLine(off: number, from: number, to: number): [number, number][] {
  const pts: [number, number][] = [];
  const n = Math.max(2, Math.round((to - from) * 6));
  for (let i = 0; i <= n; i++) {
    const l = from + ((to - from) * i) / n;
    const a = LOOP.at(l - 0.01);
    const b = LOOP.at(l + 0.01);
    const c = LOOP.at(l);
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty);
    // The loop runs anticlockwise: its outward normal is the tangent turned clockwise.
    pts.push([c[0] + (off * ty) / tl, c[1] - (off * tx) / tl]);
  }
  return P(pts);
}

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const yB = BASE_TOP;
  // Base frame and rails.
  let frame = polyline(P([[BASE.x0, yB], [BASE.x1, yB], [BASE.x1, yB - BASE.h], [BASE.x0, yB - BASE.h]]), 'thick', true);
  frame += line(X(BASE.x0), Y(yB - 8), X(BASE.x1), Y(yB - 8), 'thin') + line(X(BASE.x0), Y(yB - BASE.h + 8), X(BASE.x1), Y(yB - BASE.h + 8), 'thin');
  s += note('pos1', frame, { x: X(BASE.x0), y: Y(yB), w: k * (BASE.x1 - BASE.x0), h: k * BASE.h });
  s += note('pos2', polyline(P([[-RAIL.L / 2, yB], [RAIL.L / 2, yB], [RAIL.L / 2, yB + RAIL_H], [-RAIL.L / 2, yB + RAIL_H]]), 'thick', true), { x: X(-RAIL.L / 2), y: Y(yB + RAIL_H), w: k * RAIL.L, h: k * RAIL_H });
  // The gear unit end-on: foot plate, the rounded body, the bearing cover; the motor behind it (hidden).
  const yF = -GEAR.H;
  let gu = polyline(P([[-GEAR.footW / 2, yF], [GEAR.footW / 2, yF], [GEAR.footW / 2, yF + GEAR.footT], [-GEAR.footW / 2, yF + GEAR.footT]]), 'thick', true);
  const r = 46;
  const x0 = -GEAR.half;
  const x1 = GEAR.half;
  const y0 = yF + GEAR.footT;
  const y1 = GEAR.top;
  gu += path(`M${X(x0)} ${Y(y0)} L${X(x0)} ${Y(y1 - r)} A${k * r} ${k * r} 0 0 1 ${X(x0 + r)} ${Y(y1)} L${X(x1 - r)} ${Y(y1)} A${k * r} ${k * r} 0 0 1 ${X(x1)} ${Y(y1 - r)} L${X(x1)} ${Y(y0)}`, 'thick');
  gu += circle(X(0), Y(0), k * 104, 'thin') + circle(X(0), Y(0), k * 117, 'hidden-line');
  s += note('pos3', gu, { x: X(x0), y: Y(y1), w: k * 2 * GEAR.half, h: k * (y1 - yF) });
  // Pedestal, pillow block and the drum behind the large sprocket (hidden).
  let ped = polyline(P([[DRUM.x - PED_HALF, yB], [DRUM.x - PED_HALF, PED_TOP], [DRUM.x + PED_HALF, PED_TOP], [DRUM.x + PED_HALF, yB]]), 'thick');
  ped += polyline(P([[DRUM.x - PED_HALF - 30, yB], [DRUM.x - PED_HALF - 30, yB + 14], [DRUM.x + PED_HALF + 30, yB + 14], [DRUM.x + PED_HALF + 30, yB]]), 'thin');
  s += note('pos9', ped, { x: X(DRUM.x - PED_HALF), y: Y(PED_TOP), w: k * 2 * PED_HALF, h: k * (PED_TOP - yB) });
  // The large sprocket stands in front of the pedestal, the pillow block and the drum: a paper disc hides them.
  s += `<circle cx="${X(DRUM.x)}" cy="${Y(DRUM.y)}" r="${(k * D0.da2) / 2}" style="fill:#f7f5ef;stroke:none"/>`;
  s += note('pos7', circle(X(DRUM.x), Y(DRUM.y), k * (DRUM_SHELL.r + DRUM_SHELL.lagging), 'hidden-line'), { x: X(DRUM.x + 120), y: Y(DRUM.y + 120), w: 12, h: 12 });
  const pb = polyline(P([[DRUM.x - PILLOW.L / 2, PED_TOP], [DRUM.x + PILLOW.L / 2, PED_TOP], [DRUM.x + PILLOW.L / 2, PED_TOP + 19], [DRUM.x + 60, PED_TOP + 23], [DRUM.x - 60, PED_TOP + 23], [DRUM.x - PILLOW.L / 2, PED_TOP + 19]]), 'hidden-line', true);
  s += note('pos8', pb, { x: X(DRUM.x - PILLOW.L / 2), y: Y(PED_TOP + 23), w: k * PILLOW.L, h: 5 });
  // Sprockets.
  s += note('pos4', sprocketView(0, 0, D0.d1, D0.da1, 80, BORE.out), { x: X(-D0.da1 / 2), y: Y(D0.da1 / 2), w: k * D0.da1, h: k * D0.da1 });
  s += note('pos6', sprocketView(DRUM.x, DRUM.y, D0.d2, D0.da2, 95, BORE.drum), { x: X(DRUM.x - D0.da2 / 2), y: Y(DRUM.y + D0.da2 / 2), w: k * D0.da2, h: k * D0.da2 });
  s += note('pos10', circle(X(0), Y(0), k * 31, 'thin') + circle(X(DRUM.x), Y(DRUM.y), k * 36, 'thin'), { x: X(-31), y: Y(31), w: k * 62, h: k * 62 });
  // The chain: its pitch line and the edges of the plates, the tight side drawn apart from the slack one.
  const lU0 = LOOP.lA1 + LOOP.lS + LOOP.lA2;
  const hh = CHAIN.h2 / 2;
  let chain = '';
  for (const off of [-hh, hh]) chain += polyline(loopLine(off, 0, LOOP.total), 'thin', true);
  s += note('pos5', chain, { x: X(-90), y: Y(90), w: 10, h: 10 });
  const tight = loopLine(0, lU0, LOOP.total);
  const slack = loopLine(0, LOOP.lA1, LOOP.lA1 + LOOP.lS);
  const box = (pts: [number, number][]) => {
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    return { x: Math.min(...xs), y: Math.min(...ys) - 2, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) + 4 };
  };
  s += note('tight', polyline(tight, 'thick'), box(tight));
  s += note('slack', polyline(slack, 'thick'), box(slack));
  s += polyline(loopLine(0, 0, LOOP.lA1), 'thick') + polyline(loopLine(0, LOOP.lA1 + LOOP.lS, lU0), 'thick');
  // The sag: the chord of the slack side and the dimension from it to the chain at the middle.
  const c0 = P([LOOP.low1, LOOP.low2]);
  const mid = LOOP.at(LOOP.lA1 + LOOP.lS / 2);
  const chordMid: [number, number] = [(LOOP.low1[0] + LOOP.low2[0]) / 2, (LOOP.low1[1] + LOOP.low2[1]) / 2];
  let sag = line(c0[0][0], c0[0][1], c0[1][0], c0[1][1], 'center');
  sag += line(X(chordMid[0]), Y(chordMid[1]) - 8, X(chordMid[0]), Y(mid[1]) + 8, 'thin');
  sag += arrowHead(X(chordMid[0]), Y(chordMid[1]), Math.PI / 2, 2.6) + arrowHead(X(mid[0]), Y(mid[1]), -Math.PI / 2, 2.6);
  sag += text(X(chordMid[0]) + 2, Y(mid[1]) + 7, `f ≈ ${comma(SAG, 0)}`, { size: 3.2, anchor: 'start' });
  s += note('sag', sag, { x: X(chordMid[0]) - 4, y: Y(chordMid[1]) - 9, w: 26, h: 20 });
  // Centre lines and the line of centres with its dimension and slope.
  for (const [cx, cy, rr] of [[0, 0, 110], [DRUM.x, DRUM.y, 190]] as [number, number, number][])
    s += line(X(cx - rr), Y(cy), X(cx + rr), Y(cy), 'center') + line(X(cx), Y(cy - rr), X(cx), Y(cy + rr), 'center');
  s += line(X(0), Y(0), X(DRUM.x), Y(DRUM.y), 'center');
  const ux = DRUM.x / D0.a;
  const uy = DRUM.y / D0.a;
  const off = 210;
  const ox = -uy * off;
  const oy = ux * off;
  const a0 = [X(ox), Y(oy)];
  const a1 = [X(DRUM.x + ox), Y(DRUM.y + oy)];
  let dimA = line(X(-uy * 95), Y(ux * 95), a0[0], a0[1], 'thin') + line(X(DRUM.x - uy * 170), Y(DRUM.y + ux * 170), a1[0], a1[1], 'thin') + line(a0[0], a0[1], a1[0], a1[1], 'thin');
  const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
  dimA += arrowHead(a0[0], a0[1], ang + Math.PI) + arrowHead(a1[0], a1[1], ang);
  dimA += text((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 - 1.5, `a = ${comma(D0.a, 1)}`, { size: 3.4, rotate: (ang * 180) / Math.PI });
  s += note('a', dimA, { x: Math.min(a0[0], a1[0]), y: Math.min(a0[1], a1[1]) - 4, w: Math.abs(a1[0] - a0[0]), h: Math.abs(a1[1] - a0[1]) + 8 });
  // Slope: an arc at the drum centre from the horizontal back to the line of centres.
  const rA = 26;
  const phi = (INCLINE_DEG * Math.PI) / 180;
  const pA: [number, number] = [X(DRUM.x) - rA, Y(DRUM.y)];
  const pB: [number, number] = [X(DRUM.x) - rA * Math.cos(phi), Y(DRUM.y) + rA * Math.sin(phi)];
  s += note('incline', path(`M${pA[0]} ${pA[1]} A${rA} ${rA} 0 0 0 ${pB[0]} ${pB[1]}`, 'thin') + text(pA[0] + 3, pA[1] + 9, `${INCLINE_DEG}°`, { size: 3.2, anchor: 'start' }), { x: pA[0], y: pA[1] - 2, w: 18, h: 14 });
  // Arc of contact on the small sprocket, drawn just outside the chain.
  const rb = k * (D0.da1 / 2 + 38);
  const aS = LOOP.phi + LOOP.b;
  const aE = LOOP.phi - LOOP.b + 2 * Math.PI;
  const pS = [X(0) + rb * Math.cos(aS), Y(0) - rb * Math.sin(aS)];
  const pE = [X(0) + rb * Math.cos(aE), Y(0) - rb * Math.sin(aE)];
  s += note('beta', path(`M${pS[0]} ${pS[1]} A${rb} ${rb} 0 1 0 ${pE[0]} ${pE[1]}`, 'thin') + text(X(0) - rb - 2, Y(0) + 26, `β₁ = ${comma(BETA1_DEG, 1)}°`, { size: 3.2, anchor: 'end' }), { x: X(0) - rb - 30, y: Y(0) + 18, w: 32, h: 12 });
  // Turning direction on both sprockets, anticlockwise on paper (positive about +z).
  for (const [cx, cy, rr0] of [[0, 0, 55], [DRUM.x, DRUM.y, 75]] as [number, number, number][]) {
    const rr = k * rr0;
    const b0 = 1.15 * Math.PI;
    const b1 = 1.55 * Math.PI;
    s += path(`M${X(cx) + rr * Math.cos(b0)} ${Y(cy) - rr * Math.sin(b0)} A${rr} ${rr} 0 0 0 ${X(cx) + rr * Math.cos(b1)} ${Y(cy) - rr * Math.sin(b1)}`, 'thin');
    s += arrowHead(X(cx) + rr * Math.cos(b1), Y(cy) - rr * Math.sin(b1), Math.atan2(-Math.cos(b1), -Math.sin(b1)), 2.6);
  }
  const yT = Y(yB - BASE.h) + 7;
  s += note('travel', line(X(-60), yT, X(60), yT, 'thin') + arrowHead(X(-60), yT, Math.PI) + arrowHead(X(60), yT, 0) + text(X(0), yT + 5, `±${RAIL.travel}`, { size: 3.2 }), { x: X(-60), y: yT - 4, w: k * 120, h: 10 });
  s += note('ratio', text(X(DRUM.x) + 36, Y(DRUM.y) - 26, `n₂ = ${comma(D0.n2, 1)} min⁻¹`, { size: 3.2, anchor: 'start' }), { x: X(DRUM.x) + 34, y: Y(DRUM.y) - 31, w: 34, h: 7 });
  s += note('view', text(24, 184, T('Изглед откъм колелата, M 1:5', 'View from the sprocket side, scale 1:5'), { size: 3.6, anchor: 'start', cls: 'label' }), { x: 24, y: 178, w: 80, h: 8 });
  // Balloons.
  s += balloon(1, X(BASE.x0 + 60), Y(yB - 40), X(BASE.x0 + 60) - 8, Y(yB - 40) + 16);
  s += balloon(2, X(RAIL.L / 2 - 30), Y(yB + 20), X(RAIL.L / 2 + 30), Y(yB - 70));
  s += balloon(3, X(-GEAR.half + 20), Y(GEAR.top - 30), X(-GEAR.half - 60), Y(GEAR.top + 40));
  s += balloon(4, X(-40), Y(40), X(-230), Y(60));
  const tp = LOOP.at(lU0 + LOOP.lU * 0.6);
  s += balloon(5, X(tp[0]), Y(tp[1] + hh), X(tp[0] - 40), Y(tp[1] + 150));
  s += balloon(6, X(DRUM.x - 110), Y(DRUM.y - 100), X(DRUM.x - 230), Y(DRUM.y - 260));
  s += balloon(7, X(DRUM.x + 120), Y(DRUM.y + 113), X(DRUM.x + 200), Y(DRUM.y + 190));
  s += balloon(8, X(DRUM.x + PILLOW.L / 2), Y(PED_TOP + 10), X(DRUM.x + 250), Y(PED_TOP - 25));
  s += balloon(9, X(DRUM.x + PED_HALF), Y(yB + 80), X(DRUM.x + 230), Y(yB + 80));
  s += balloon(10, X(DRUM.x + 30), Y(DRUM.y - 10), X(DRUM.x + 270), Y(DRUM.y - 40));
  // Parts list and technical requirements.
  s += bomTable(230, 249, [
    { pos: 1, name: T('Рама', 'Frame'), qty: 1, spec: T('U80, S235', 'U80, S235') },
    { pos: 2, name: T('Опъвателна шина', 'Slide rail'), qty: 2, spec: T('с винт M16', 'with M16 screw') },
    { pos: 3, name: T('Мотор-редуктор 7,5 kW', 'Gearmotor 7.5 kW'), qty: 1, spec: T(`i = ${D0.cfg.gear}, IEC 132, FF265`, `i = ${D0.cfg.gear}, IEC 132, FF265`) },
    { pos: 4, name: T(`Колело ${CHAIN.name} z = ${Z1}`, `Sprocket ${CHAIN.name} z = ${Z1}`), qty: 1, spec: T('ISO 606, C45, закалено', 'ISO 606, C45, hardened') },
    { pos: 5, name: T(`Верига ${CHAIN.name}`, `Chain ${CHAIN.name}`), qty: 1, spec: T(`ISO 606, ${LINKS} звена`, `ISO 606, ${LINKS} links`) },
    { pos: 6, name: T(`Колело ${CHAIN.name} z = ${Z2}`, `Sprocket ${CHAIN.name} z = ${Z2}`), qty: 1, spec: 'ISO 606, C45' },
    { pos: 7, name: T('Барабан ø320 × 500', 'Drum ø320 × 500'), qty: 1, spec: T('S235, гума', 'S235, rubber lagging') },
    { pos: 8, name: T(`Лагерен корпус ø${BORE.drum}`, `Pillow block ø${BORE.drum}`), qty: 2, spec: T('с търкалящ лагер', 'with ball bearing') },
    { pos: 9, name: T('Стойка', 'Pedestal'), qty: 2, spec: 'S235' },
    { pos: 10, name: T('Шпонка, челна шайба', 'Key, end washer'), qty: 2, spec: 'DIN 6885' },
  ]);
  s += notesBlock(24, 204, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Колелата – в една равнина, изместване под 1 mm/m.', '1. The sprockets in one plane, offset below 1 mm/m.'), key: 'req1' },
    { t: T(`2. Провисване на долния клон ≈ ${comma(SAG, 0)} mm (2 %).`, `2. Sag of the lower side ≈ ${SAG.toFixed(0)} mm (2 %).`), key: 'req2' },
    { t: T('3. Смазване с масло ISO VG 100–150 преди пускане.', '3. Lubricate with oil ISO VG 100–150 before the start.'), key: 'req3' },
    { t: T('4. В експлоатация – с предпазен капак.', '4. In service – with a guard.'), key: 'req4' },
  ], 195);
  s += text(24, 192, T(`P = ${comma(POWER_KW, 1)} kW · Ks = ${comma(KS, 1)} · i = ${comma(D0.i, 0)} · ${CHAIN.name}`, `P = ${POWER_KW.toFixed(1)} kW · Ks = ${KS.toFixed(1)} · i = ${D0.i.toFixed(0)} · ${CHAIN.name}`), { size: 3.2, anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Верижна предавка', 'Roller chain drive'),
    material: '—',
    scale: '1:5',
    number: 'MD-CD-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: '—',
  });
  return s + sheetEnd();
}
