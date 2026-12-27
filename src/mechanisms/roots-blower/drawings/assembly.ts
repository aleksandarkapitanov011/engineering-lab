/**
 * Assembly drawing of the supercharger (1:2): a section through both rotor axes seen from above, with the parts list,
 * and the cross-section of the chamber (1:2.5). Shafts and rotors are not cut lengthwise. Every number comes from
 * params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { lobeProfile } from '../../../core/engineering';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock, arrowHead } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { A, BRG_FRONT, BRG_REAR, CASE, COVER, DISPLACEMENT, GAP, GEAR, INPUT, PLATE, PULLEY, PULLEY_PD, ROTOR, SNOUT, X_DRIVE } from '../params';
import { arcPts } from '../shapes';

type P2 = [number, number];
const DEG = Math.PI / 180;

export const assemblyNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез A–A през двете оси', 'Section A–A through both axes'), LT('Хоризонтална равнина през осите на роторите, гледана отгоре. Роторите, валовете и винтовете не се разрязват надлъжно – по правило.', 'A horizontal plane through the axes of the rotors, seen from above. Rotors, shafts and screws are not cut lengthwise – by convention.')),
  cross: N(LT('Разрез B–B през камерата', 'Section B–B through the chamber'), LT('Въздухът влиза отгоре, минава по двете външни стени и излиза отдолу. Между роторите не минава.', 'The air comes in at the top, goes round both outer walls and leaves below. It does not pass between the rotors.')),
  centres: N(LT(`Междуосово разстояние ${A}`, `Centre distance ${A}`), LT(`Равно на делителния диаметър на зъбните колела: m·z = ${GEAR.m}·${GEAR.z} = ${A} mm.`, `Equal to the pitch diameter of the timing gears: m·z = ${GEAR.m}·${GEAR.z} = ${A} mm.`)),
  rotorL: N(LT(`Дължина на роторите ${ROTOR.L}`, `Rotor length ${ROTOR.L}`), LT(`Камерата е с ${comma(2 * CASE.half - ROTOR.L, 1)} mm по-дълга: толкова е общата хлабина по двете чела.`, `The chamber is ${(2 * CASE.half - ROTOR.L).toFixed(1)} mm longer: that is the total gap at the two end faces.`)),
  length: N(LT('Обща дължина', 'Overall length'), LT('От капачките на задните лагери до челото на шайбата, без болта в средата ѝ.', 'From the caps of the rear bearings to the face of the pulley, without the bolt in its middle.')),
  bore: N(LT(`Отвори 2 × ø${comma(2 * CASE.bore, 1)}`, `Bores 2 × ø${(2 * CASE.bore).toFixed(1)}`), LT(`Роторът е ø${comma(2 * CASE.bore - 0.3, 1)}: между върха на гърбицата и стената остават около 0,15 mm.`, `The rotor is ø${(2 * CASE.bore - 0.3).toFixed(1)}: about 0.15 mm stays between the tip of a lobe and the wall.`)),
  pulleyD: N(LT(`Делителен диаметър ø${comma(PULLEY_PD, 2)}`, `Pitch diameter ø${PULLEY_PD.toFixed(2)}`), LT(`z·p/π = ${PULLEY.z}·${PULLEY.pitch}/π. Делителната линия минава през кордата на ремъка, малко над самата шайба.`, `z·p/π = ${PULLEY.z}·${PULLEY.pitch}/π. The pitch line runs through the cord of the belt, a little above the pulley itself.`)),
  pos1: N(LT('1 – Корпус', '1 – Casing'), LT('Лята алуминиева сплав. Двата отвора се разстъргват заедно с крайните плочи, за да съвпаднат осите.', 'Cast aluminium alloy. Both bores are machined together with the end plates so that the axes agree.')),
  pos2: N(LT('2 – Задна плоча', '2 – Rear plate'), LT('Носи двата лагера 6204; капачките отзад задържат греста.', 'Carries the two 6204 bearings; the caps at the back keep the grease in.')),
  pos3: N(LT('3 – Предна плоча', '3 – Front plate'), LT('Отделя въздуха от маслото. Лагерите 6205 тук държат роторите и надлъжно.', 'Keeps the air apart from the oil. The 6205 bearings here also hold the rotors lengthwise.')),
  pos4: N(LT('4 – Водещ ротор', '4 – Drive rotor'), LT('Работен чертеж – лист 2.', 'Detail drawing – sheet 2.')),
  pos5: N(LT('5 – Водим ротор', '5 – Driven rotor'), LT('Същият профил, усукан в обратната посока.', 'The same profile, twisted the other way.')),
  pos6: N(LT('6 – Синхронизиращи колела', '6 – Timing gears'), LT(`Две еднакви колела m = ${GEAR.m}, z = ${GEAR.z}, b = ${GEAR.b}. Хлабината между зъбите (${comma(GEAR.backlash, 2)} mm) трябва да е по-малка от хлабината между роторите (${comma(GAP, 1)} mm).`, `Two equal gears m = ${GEAR.m}, z = ${GEAR.z}, b = ${GEAR.b}. The play between the teeth (${GEAR.backlash} mm) must be smaller than the gap between the rotors (${GAP} mm).`)),
  pos7: N(LT('7 – Лагери 6205', '7 – Bearings 6205'), LT(`${BRG_FRONT.d} × ${BRG_FRONT.D} × ${BRG_FRONT.B}: два при роторите и два в носача.`, `${BRG_FRONT.d} × ${BRG_FRONT.D} × ${BRG_FRONT.B}: two at the rotors and two in the snout.`)),
  pos8: N(LT('8 – Лагери 6204', '8 – Bearings 6204'), LT(`${BRG_REAR.d} × ${BRG_REAR.D} × ${BRG_REAR.B}. Плаващи: роторът може да се удължи назад, когато се загрее.`, `${BRG_REAR.d} × ${BRG_REAR.D} × ${BRG_REAR.B}. Floating: the rotor can grow towards the back as it warms up.`)),
  pos9: N(LT('9 – Уплътнения', '9 – Shaft seals'), LT('Пет броя, гума FKM: две отпред, две отзад и едно в носача.', 'Five, FKM rubber: two at the front, two at the back and one in the snout.')),
  pos10: N(LT('10 – Входящ вал', '10 – Input shaft'), LT(`Предава момента на зъбното колело с ${INPUT.pins} щифта ø${INPUT.pinD}.`, `Hands the torque to the gear through ${INPUT.pins} pins ø${INPUT.pinD}.`)),
  pos11: N(LT('11 – Капак', '11 – Gear cover'), LT('Затваря зъбните колела в собствено масло.', 'Closes the gears in oil of their own.')),
  pos12: N(LT('12 – Носач', '12 – Snout'), LT('Изнася шайбата напред до равнината на ремъка.', 'Brings the pulley forward into the plane of the belt.')),
  pos13: N(LT('13 – Втулка', '13 – Spacer'), LT('Държи двата лагера в носача на разстояние.', 'Keeps the two bearings in the snout apart.')),
  pos14: N(LT('14 – Шайба', '14 – Pulley'), LT(`${PULLEY.z} зъба, стъпка ${PULLEY.pitch} mm, шест винта M6 и болт в средата.`, `${PULLEY.z} teeth, pitch ${PULLEY.pitch} mm, six M6 screws and a bolt in the middle.`)),
  pos15: N(LT('15 – Вход за въздуха', '15 – Air inlet'), LT('Рамка, въздухозаборник и три дроселни клапи ø52. Стоят над равнината на разреза, затова не се виждат тук.', 'Frame, scoop and three ø52 throttles. They stand above the plane of the section, so they do not show here.')),
  pos16: N(LT('16 – Болтове M8', '16 – Bolts M8'), LT('10 отпред, 10 отзад и 10 към колектора, клас 8.8.', '10 at the front, 10 at the back and 10 to the manifold, class 8.8.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите отдолу нагоре, номерата – като на балончетата.', 'The items from the bottom up, numbered as the balloons.')),
  gap: N(LT(`Хлабина ${comma(GAP, 1)}`, `Gap ${GAP}`), LT('Настройва се със завъртане на едното зъбно колело върху вала му.', 'It is set by turning one gear on its shaft.')),
  oil: N(LT('Масло', 'Oil'), LT('Предавателно масло до средата на прозорчето; студен двигател, компресорът хоризонтален.', 'Gear oil up to the middle of the glass; engine cold, supercharger level.')),
  units: N(LT('Размери', 'Dimensions'), LT('Представителен уред с наши размери в обичайните за такива компресори пропорции.', 'A representative unit with our own sizes, in the usual proportions of such superchargers.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сборен чертеж в мащаб 1:2, лист 1 от 3.', 'An assembly drawing at 1:2, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const X = (z: number): number => 102 + z / 2;
  const Y = (x: number): number => 98 - x / 2;
  const on = (list: P2[]): P2[] => list.map(([z, x]) => [X(z), Y(x)]);
  const cut = (list: P2[], h = 'hatch'): string => path(pd(on(list)), h) + polyline(on(list), 'thick', true);
  const outline = (list: P2[]): string => `<path class="thick" style="fill:#fcfbf7" d="${pd(on(list))}"/>`;
  /** A turned part: its profile [z, r] on both sides of the axis at x. */
  const both = (axis: number, prof: P2[], h?: string): string => [1, -1].map((d) => cut(prof.map(([z, r]) => [z, axis + d * r]), h)).join('');
  /** The outline of a stepped shaft: [z0, z1, r] steps. */
  const shaft = (axis: number, steps: [number, number, number][]): string => {
    const up = steps.flatMap(([a, b, r]): P2[] => [[a, axis + r], [b, axis + r]]);
    return outline([...up, ...up.map(([z, x]): P2 => [z, 2 * axis - x]).reverse()]) + steps.slice(1).map(([a, , r]) => line(X(a), Y(axis - r), X(a), Y(axis + r), 'thick')).join('');
  };
  const bearing = (axis: number, b: { d: number; D: number; B: number; ball: number; z0: number }): string => {
    const pitchR = (b.d + b.D) / 4;
    const g = 0.275 * b.ball;
    return both(axis, [[b.z0, b.d / 2], [b.z0 + b.B, b.d / 2], [b.z0 + b.B, pitchR - g], [b.z0, pitchR - g]], 'hatch3')
      + both(axis, [[b.z0, pitchR + g], [b.z0 + b.B, pitchR + g], [b.z0 + b.B, b.D / 2], [b.z0, b.D / 2]], 'hatch3')
      + [1, -1].map((d) => `<circle class="thick" style="fill:#fcfbf7" cx="${X(b.z0 + b.B / 2)}" cy="${Y(axis + d * pitchR)}" r="${b.ball / 4}"/>`).join('');
  };
  const seal = (axis: number, z: number, w: number, ri: number, ro: number): string =>
    [1, -1].map((d) => `<path style="fill:#1d232b" d="${pd(on([[z, axis + d * ri], [z + w, axis + d * ri], [z + w, axis + d * ro], [z, axis + d * ro]]))}"/>`).join('');

  const lug = X_DRIVE + CASE.screwR + CASE.lugR;
  const { half: h, wall, ribR } = CASE;
  let sec = '';
  // Casing: both walls with their ribs, end bands and lugs.
  const ribs = [57, 19, -19, -57].flatMap((z): P2[] => [[z + 4, X_DRIVE + wall], [z + 4, X_DRIVE + ribR], [z - 4, X_DRIVE + ribR], [z - 4, X_DRIVE + wall]]);
  const wallCut: P2[] = [[-h, X_DRIVE + CASE.bore], [h, X_DRIVE + CASE.bore], [h, lug], [h - 12, lug], [h - 12, X_DRIVE + wall], ...ribs, [-h + 12, X_DRIVE + wall], [-h + 12, lug], [-h, lug]];
  for (const d of [1, -1]) sec += cut(wallCut.map(([z, x]) => [z, d * x]));
  // Rear plate with its bearing caps.
  const rb = BRG_REAR.D / 2;
  const { rear0, rear1, front0, front1 } = PLATE;
  const comb = [X_DRIVE + rb, X_DRIVE - rb, rb - X_DRIVE, -X_DRIVE - rb];
  sec += cut([[rear0, -lug], [rear0, lug], [rear1, lug], [rear1, comb[0]], [BRG_REAR.z0, comb[0]], [BRG_REAR.z0, comb[1]], [rear1, comb[1]], [rear1, comb[2]], [BRG_REAR.z0, comb[2]], [BRG_REAR.z0, comb[3]], [rear1, comb[3]], [rear1, -lug]], 'hatch2');
  for (const a of [X_DRIVE, -X_DRIVE]) sec += cut([[rear0, a - 35], [rear0 - 8, a - 35], [rear0 - 8, a - 29], [rear0 - 13, a - 29], [rear0 - 13, a + 29], [rear0 - 8, a + 29], [rear0 - 8, a + 35], [rear0, a + 35]]);
  // Front plate: two outer pieces and the bridge between the bores.
  const side = (x: number, d: number): P2[] => [[front0, x + d * 14.6], [front0 + 1, x + d * 14.6], [front0 + 1, x + d * 23.5], [BRG_FRONT.z0, x + d * 23.5], [BRG_FRONT.z0, x + d * 26], [front1, x + d * 26]];
  for (const d of [1, -1]) sec += cut([...side(d * X_DRIVE, d), [front1, d * lug], [front0, d * lug]], 'hatch2');
  sec += cut([...side(X_DRIVE, -1), ...side(-X_DRIVE, 1).reverse()], 'hatch2');
  // Gear cover: open at the back, the bore for the input shaft in its front wall.
  const { flange1, cavity1, wall1, cavityR, R, faceR } = COVER;
  const coverSide = (d: number, wallTo: number): P2[] => [[front1, d * (X_DRIVE + cavityR)], [front1, d * lug], [flange1, d * lug], [flange1, d * (X_DRIVE + R)], [wall1 - R + faceR, d * (X_DRIVE + R)], [wall1, d * (X_DRIVE + faceR)], [wall1, wallTo], [cavity1, wallTo], [cavity1, d * (X_DRIVE + cavityR)]];
  sec += cut(coverSide(1, X_DRIVE + 22)) + cut(coverSide(-1, X_DRIVE - 22));
  // Snout.
  const { flangeR, brgA, brgB, end } = SNOUT;
  sec += both(X_DRIVE, [[wall1, 26], [wall1, flangeR], [SNOUT.flange1, flangeR], [SNOUT.flange1, 37.5], [204, 31.6], [228, 31.6], [237, 34.5], [end, 34.5], [end, 26], [brgB, 26], [brgB, 23.5], [brgA + 15, 23.5], [brgA + 15, 26]], 'hatch2');
  // Shafts and rotors.
  const steps: [number, number, number][] = [[-120.4, -107, 10], [-107, -100, 12.5], [-100, 100, 15], [100, BRG_FRONT.z0, 14], [BRG_FRONT.z0, 146, 12.5], [146, 157, 10]];
  const prof = lobeProfile(ROTOR, 10);
  for (const d of [-1, 1]) {
    const a = d * X_DRIVE;
    sec += shaft(a, steps);
    const n = 40;
    const at = (z: number): number => (d * ROTOR.twist * z) / ROTOR.L;
    const xs = (z: number): number[] => prof.map(([x, y]) => x * Math.cos(at(z)) - y * Math.sin(at(z)));
    const zs = Array.from({ length: n + 1 }, (_, i) => -100 + (200 * i) / n);
    sec += outline([...zs.map((z): P2 => [z, a + Math.max(...xs(z))]), ...zs.map((z): P2 => [z, a + Math.min(...xs(z))]).reverse()]);
    // The crests of the lobes on the upper side.
    for (let k = 0; k < ROTOR.lobes; k++) {
      const seen = zs.filter((z) => Math.sin(at(z) + (2 * Math.PI * k) / ROTOR.lobes) > 0);
      if (seen.length > 1) sec += polyline(on(seen.map((z): P2 => [z, a + 59.9 * Math.cos(at(z) + (2 * Math.PI * k) / ROTOR.lobes)])), 'thin');
    }
    sec += bearing(a, BRG_REAR) + bearing(a, BRG_FRONT);
    sec += seal(a, -CASE.half - 6, 5, 12.5, 23.5) + seal(a, CASE.half + 1, 6, 14, 23.5);
    // Timing gear: the body cut, the teeth not.
    const g0 = GEAR.z0;
    const g1 = GEAR.z0 + GEAR.b;
    sec += both(a, [[g0 - 5, 12.5], [g1, 12.5], [g1, 41.25], [g0, 41.25], [g0, 16.5], [g0 - 5, 16.5]]);
    for (const e of [1, -1]) sec += polyline(on([[g0, a + e * 41.25], [g0, a + e * 48], [g1, a + e * 48], [g1, a + e * 41.25]]), 'thick');
    sec += outline([[g1, a - 15], [g1 + 10, a - 15], [g1 + 10, a + 15], [g1, a + 15]]);
  }
  sec += shaft(X_DRIVE, [[INPUT.flange0, INPUT.flange1, INPUT.flangeR], [INPUT.flange1, brgA, 16], [brgA, PULLEY.z0, 12.5], [PULLEY.z0, INPUT.end, 11]]);
  sec += outline([[131, X_DRIVE + INPUT.pinR - 4], [INPUT.flange0, X_DRIVE + INPUT.pinR - 4], [INPUT.flange0, X_DRIVE + INPUT.pinR + 4], [131, X_DRIVE + INPUT.pinR + 4]]);
  sec += bearing(X_DRIVE, { ...BRG_FRONT, z0: brgA }) + bearing(X_DRIVE, { ...BRG_FRONT, z0: brgB });
  sec += both(X_DRIVE, [[brgA + 15, 12.6], [brgB, 12.6], [brgB, 16], [brgA + 15, 16]], 'hatch3');
  sec += seal(X_DRIVE, SNOUT.seal, 7, 12.5, 26);
  // Pulley: rim, web and hub in one.
  const p0 = PULLEY.z0;
  const p1 = p0 + PULLEY.w;
  const ro = PULLEY_PD / 2 - PULLEY.pld;
  const ri = ro - PULLEY.toothH - 3.2;
  sec += both(X_DRIVE, [[p0, 11], [p0 + 27.5, 11], [p0 + 27.5, 27], [p0 + 24, 27], [p0 + 24, ri], [p1, ri], [p1, ro], [p0, ro], [p0, ri], [p0 + 15, ri], [p0 + 15, 18], [p0, 18]]);
  // Bolts in the plane: heads and shanks.
  for (const d of [1, -1]) {
    const x = d * (X_DRIVE + CASE.screwR);
    sec += outline([[flange1, x - 6.5], [flange1 + 8, x - 6.5], [flange1 + 8, x + 6.5], [flange1, x + 6.5]]) + outline([[rear0 - 2, x - 6.5], [rear0 - 10, x - 6.5], [rear0 - 10, x + 6.5], [rear0 - 2, x + 6.5]]);
    sec += line(X(rear0 - 14), Y(x), X(-h + 16), Y(x), 'center') + line(X(h - 16), Y(x), X(flange1 + 12), Y(x), 'center');
  }
  s += note('section', sec, { x: X(rear0 - 13), y: Y(lug), w: (p1 - rear0 + 13) / 2, h: lug });
  s += line(X(rear0 - 20), Y(X_DRIVE), X(p1 + 10), Y(X_DRIVE), 'center') + line(X(rear0 - 20), Y(-X_DRIVE), X(wall1 + 8), Y(-X_DRIVE), 'center');
  s += text(X(230), Y(-70), T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label' });
  // Dimensions.
  s += hd(X(-100), Y(-X_DRIVE - 45), X(100), Y(-X_DRIVE - 45), Y(-160), `${ROTOR.L}`, { note: 'rotorL' });
  s += hd(X(rear0 - 13), Y(X_DRIVE + 29), X(p1), Y(X_DRIVE + PULLEY_PD / 2), 28.5, `${Math.round(p1 - rear0 + 13)}`, { note: 'length', at: 0.4 });
  s += vd(X(rear0 - 20), Y(X_DRIVE), X(rear0 - 20), Y(-X_DRIVE), X(rear0 - 13) - 5, `${A}`, { note: 'centres' });
  s += vd(X(p1), Y(X_DRIVE + PULLEY_PD / 2), X(p1), Y(X_DRIVE - PULLEY_PD / 2), X(p1) + 10, `ø${comma(PULLEY_PD, 2)}`, { note: 'pulleyD' });
  // Balloons.
  const top = 18;
  s += balloon(2, X(-112), Y(105), X(-124), top) + balloon(1, X(-40), Y(108), X(-60), top) + balloon(4, X(10), Y(70), X(-10), top) + balloon(3, X(112), Y(100), X(76), top) + balloon(16, X(136), Y(118.5), X(108), top) + balloon(6, X(137), Y(70), X(146), top) + balloon(11, X(172), Y(80), X(180), top) + balloon(12, X(181), Y(88), X(212), top) + balloon(13, X(215), Y(59), X(240), top) + balloon(14, X(288), Y(86), X(280), top);
  s += balloon(10, X(230), Y(48), X(236), Y(-30)) + balloon(7, X(185), Y(23), X(208), Y(-38)) + balloon(9, X(257), Y(25), X(264), Y(-30)) + balloon(5, X(30), Y(-75), X(56), Y(-138)) + balloon(8, X(-114), Y(-64), X(-150), Y(-100));

  // Section B–B through the chamber.
  const cx = 82;
  const cy = 238;
  const k = 1 / 2.5;
  const C = (list: P2[]): P2[] => list.map(([x, y]) => [cx + x * k, cy - y * k]);
  const z = 38;
  const edge = Math.acos((CASE.windowX - X_DRIVE) / CASE.bore) / DEG;
  const wallR: P2[] = [[CASE.windowX, 69], ...arcPts(X_DRIVE, 0, CASE.bore, edge, -edge, 40), [CASE.windowX, CASE.foot], [CASE.footX, CASE.foot], [CASE.footX, CASE.foot + CASE.footT], [84, CASE.foot + CASE.footT], ...arcPts(X_DRIVE, 0, wall, -57, 75, 26), [63, 69], [63, CASE.top], [CASE.windowX, CASE.top]];
  let cross = '';
  for (const d of [1, -1]) {
    const poly = C(wallR.map(([x, y]) => [d * x, y]));
    cross += path(pd(poly), 'hatch') + polyline(poly, 'thick', true);
    const t = (d * ROTOR.twist * z) / ROTOR.L;
    const rot = C(lobeProfile(ROTOR, 24).map(([x, y]) => [d * X_DRIVE + x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]));
    cross += path(pd(rot), 'hatch2') + polyline(rot, 'thick', true) + `<circle class="thick" style="fill:#e4e7ea" cx="${cx + d * X_DRIVE * k}" cy="${cy}" r="${15 * k}"/>`;
    // The air: in at the top, out below.
    for (const [y0, y1] of [[108, 74], [-62, -98]]) {
      const [q0, q1] = C([[d * 20, y0], [d * 20, y1]]);
      cross += `<path d="M${q0.join(' ')}L${q1.join(' ')}" style="fill:none;stroke:#2f6fb5;stroke-width:0.8"/>` + arrowHead(q1[0], q1[1], Math.PI / 2);
    }
    cross += line(cx + d * X_DRIVE * k - 27, cy, cx + d * X_DRIVE * k + 27, cy, 'center') + line(cx + d * X_DRIVE * k, cy - 27, cx + d * X_DRIVE * k, cy + 27, 'center');
  }
  s += note('cross', cross, { x: cx - 50, y: cy - 32, w: 100, h: 65 });
  s += circle(cx, cy, 0.4, 'thin');
  s += text(cx, cy - 46, T('B–B (1:2,5)', 'B–B (1:2.5)'), { size: 3.6, cls: 'label' });
  s += text(cx + 54, cy + 36, T(`въздух: ${comma(DISPLACEMENT, 2)} l на оборот`, `air: ${DISPLACEMENT.toFixed(2)} l a turn`), { size: 3, anchor: 'start' });
  s += note('bore', line(cx + (X_DRIVE + 42.5) * k, cy - 42.5 * k, cx + 56, cy - 34, 'thin') + text(cx + 57, cy - 34.5, `ø${comma(2 * CASE.bore, 1)}`, { size: 3.2, anchor: 'start' }), { x: cx + 54, y: cy - 41, w: 24, h: 9 });

  s += notesBlock(148, 212, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T(`1. Хлабина между роторите ${comma(GAP, 1)} mm.`, `1. Gap between the rotors ${GAP} mm.`), key: 'gap' },
    { t: T('2. Масло в капака до средата на прозорчето.', '2. Oil in the cover up to the middle of the glass.'), key: 'oil' },
    { t: T('3. Размерите са представителни.', '3. The sizes are representative.'), key: 'units' },
  ], 74);

  const alloy = T('Al сплав', 'Al alloy');
  s += bomTable(230, 251, [
    { pos: 1, name: T('Корпус', 'Casing'), qty: 1, spec: alloy },
    { pos: 2, name: T('Задна плоча с капачки', 'Rear plate with caps'), qty: 1, spec: alloy },
    { pos: 3, name: T('Предна плоча', 'Front plate'), qty: 1, spec: alloy },
    { pos: 4, name: T('Водещ ротор', 'Drive rotor'), qty: 1, spec: T('Al / стомана', 'Al / steel') },
    { pos: 5, name: T('Водим ротор', 'Driven rotor'), qty: 1, spec: T('Al / стомана', 'Al / steel') },
    { pos: 6, name: T('Синхронизиращо колело', 'Timing gear'), qty: 2, spec: `m${GEAR.m} z${GEAR.z}, 16MnCr5` },
    { pos: 7, name: T('Сачмен лагер', 'Ball bearing'), qty: 4, spec: 'ISO 15 – 6205' },
    { pos: 8, name: T('Сачмен лагер', 'Ball bearing'), qty: 2, spec: 'ISO 15 – 6204' },
    { pos: 9, name: T('Уплътнение', 'Shaft seal'), qty: 5, spec: 'FKM' },
    { pos: 10, name: T('Входящ вал', 'Input shaft'), qty: 1, spec: '42CrMo4' },
    { pos: 11, name: T('Капак', 'Gear cover'), qty: 1, spec: alloy },
    { pos: 12, name: T('Носач', 'Snout'), qty: 1, spec: alloy },
    { pos: 13, name: T('Втулка', 'Spacer'), qty: 1, spec: 'C45' },
    { pos: 14, name: T('Зъбна шайба', 'Toothed pulley'), qty: 1, spec: `${PULLEY.z}-8M-${PULLEY.w}` },
    { pos: 15, name: T('Вход: рамка, заборник, клапи', 'Inlet: frame, scoop, throttles'), qty: 1, spec: alloy },
    { pos: 16, name: T('Болт M8', 'Bolt M8'), qty: 30, spec: 'ISO 4762 – 8.8' },
  ]);
  s += titleBlock(410, 287, { name: T('Компресор с ремък', 'Belt-driven supercharger'), material: '—', scale: '1:2', number: 'MD-RB-001', author: 'Mechanical Design', date: '2026', sheet: '1/3', mass: '—' });
  return s + sheetEnd();
}
