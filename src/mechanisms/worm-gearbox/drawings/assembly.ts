/**
 * Assembly drawing of the worm gearbox at 1:5: the front view with the cover off (the worm under the wheel, the
 * lantern and the motor on the left, the fan cowl on the right) and the section B–B through the wheel axis and across
 * the worm – the rim wrapping the worm, the hub, the shaft in its two tapered bearings, the back cap and the cover.
 * Parts list and technical requirements. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { IEC132 } from '../../common/machines';
import {
  A,
  BRG_30208,
  BRG_30211,
  COVER,
  D0,
  FAN,
  FLANGE_X,
  HOUSING,
  HUB,
  OIL_Y,
  PAIR,
  POWER_KW,
  RPM,
  WHEEL_B,
  WHEEL_BRG,
  WHEEL_SHAFT,
  WORM_BRG,
  WORM_L,
  WORM_SHAFT,
} from '../params';

const c = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
type P2 = [number, number];

const k = 0.2;
const FX = 150;
const SZ = 312;
const BY = 114;
const X = (x: number): number => FX + k * x;
const Z = (z: number): number => SZ + k * z;
const Y = (y: number): number => BY - k * y;
const H = HOUSING;

/** A rectangle of the front view (x, y) or the section (z, y), as a closed path of paper points. */
const rectF = (x0: number, y0: number, x1: number, y1: number): P2[] => [[X(x0), Y(y0)], [X(x1), Y(y0)], [X(x1), Y(y1)], [X(x0), Y(y1)]];
const rectS = (z0: number, y0: number, z1: number, y1: number): P2[] => [[Z(z0), Y(y0)], [Z(z1), Y(y0)], [Z(z1), Y(y1)], [Z(z0), Y(y1)]];
const cut = (pts: P2[], hatch = 'hatch'): string => path(pd(pts), hatch) + polyline(pts, 'thick', true);
/** Simplified tapered roller bearing: a rectangle with the line of the rollers. */
const brg = (pts: P2[]): string => polyline(pts, 'thick', true) + line(pts[0][0], pts[0][1], pts[2][0], pts[2][1], 'thin') + line(pts[1][0], pts[1][1], pts[3][0], pts[3][1], 'thin');

export const assemblyNotes: Record<string, DrawingNote> = {
  front: N(LT('Изглед отпред без капака', 'Front view with the cover off'), LT('Червякът е под колелото и се къпе в маслото; колелото го носи нагоре към зъбите си. Отляво – фенерът и двигателят, отдясно – кожухът на вентилатора.', 'The worm runs under the wheel and dips in the oil; the wheel carries it up to its teeth. On the left the lantern and the motor, on the right the fan cowl.')),
  section: N(LT('Разрез B–B през оста на колелото', 'Section B–B through the wheel axis'), LT('Срязва колелото и напречно червяка: вдлъбнатият връх на зъбите обхваща червяка. Валът на колелото лежи в два конични лагера – в задната стена и в капака.', 'It cuts the wheel and the worm across: the hollow tip of the teeth wraps the worm. The wheel shaft runs in two tapered bearings – in the back wall and in the cover.')),
  a: N(LT(`Междуосие a = ${PAIR.a}`, `Centre distance a = ${PAIR.a}`), LT(`a = m·(q + z₂)/2 = ${PAIR.m}·(${PAIR.q} + ${PAIR.z2})/2. Стандартен ред: 40, 50, 63, 80, 100, 125, 160 … – червячните редуктори се правят по междуосие.`, `a = m·(q + z₂)/2 = ${PAIR.m}·(${PAIR.q} + ${PAIR.z2})/2. A standard series: 40, 50, 63, 80, 100, 125, 160 … – worm gearboxes are sized by centre distance.`)),
  height: N(LT('Височина на оста на червяка', 'Height of the worm axis'), LT(`${-H.footY} mm от пода: под червяка трябва място за маслото – той е потопен до оста си.`, `${-H.footY} mm above the floor: under the worm there must be room for the oil – it is dipped up to its axis.`)),
  dae: N(LT(`Външен диаметър на колелото ø${PAIR.dae2}`, `Outside diameter of the wheel ø${PAIR.dae2}`), LT(`d_ae2 ≤ dₐ₂ + 1,5·m при z₁ = 2. Ъглите на зъбите над гърлото са отрязани до него.`, `d_ae2 ≤ dₐ₂ + 1.5·m for z₁ = 2. The corners of the teeth above the throat are cut down to it.`)),
  b2: N(LT(`Ширина на венеца b₂ = ${WHEEL_B}`, `Face width b₂ = ${WHEEL_B}`), LT(`b₂ ≈ 2m·√(q + 1) = ${comma(PAIR.b2, 1)} mm: по-широко колело не носи повече – краищата на зъбите не стигат до червяка.`, `b₂ ≈ 2m·√(q + 1) = ${PAIR.b2.toFixed(1)} mm: a wider wheel carries no more – the ends of the teeth do not reach the worm.`)),
  lworm: N(LT(`Дължина на нарезката b₁ = ${WORM_L}`, `Threaded length b₁ = ${WORM_L}`), LT(`b₁ ≥ (11 + 0,06·z₂)·m = ${comma(PAIR.b1, 1)} mm – колкото обхваща колелото, с малко резерв.`, `b₁ ≥ (11 + 0.06·z₂)·m = ${PAIR.b1.toFixed(1)} mm – as long as the wheel wraps it, with a little to spare.`)),
  span: N(LT(`Разстояние между лагерите на червяка ${WORM_BRG.out - WORM_BRG.in}`, `Worm bearing span ${WORM_BRG.out - WORM_BRG.in}`), LT(`Червякът се огъва под ${c(D0.Fdefl / 1000, 1)} kN с ${c(D0.deflection * 1000, 0)} µm; допустимо 0,04·√m = ${c(D0.deflectionLimit * 1000, 0)} µm. По-голямо разстояние – повече огъване и петното на контакта бяга.`, `The worm bends under ${(D0.Fdefl / 1000).toFixed(1)} kN by ${(D0.deflection * 1000).toFixed(0)} µm; 0.04·√m = ${(D0.deflectionLimit * 1000).toFixed(0)} µm is allowed. A longer span bends more and the contact patch wanders.`)),
  oil: N(LT('Ниво на маслото', 'Oil level'), LT(`До оста на червяка (y = ${OIL_Y} mm). Повече масло – повече загуби от разбъркване; по-малко – зъбите не се мажат и топлината не се отвежда.`, `Up to the worm axis (y = ${OIL_Y} mm). More oil – more churning losses; less – the teeth are not oiled and the heat is not carried away.`)),
  out: N(LT(`Изходящ вал ø${WHEEL_SHAFT[WHEEL_SHAFT.length - 1][2]} k6`, `Output shaft ø${WHEEL_SHAFT[WHEEL_SHAFT.length - 1][2]} k6`), LT(`${c(D0.n2, 1)} min⁻¹, ${c(D0.T2, 0)} N·m. Шпонка ${14} × 9 към задвижваната машина.`, `${D0.n2.toFixed(1)} min⁻¹, ${D0.T2.toFixed(0)} N·m. Key 14 × 9 to the driven machine.`)),
  pos1: N(LT('1 – Корпус', '1 – Housing'), LT('Сив чугун с ребра за охлаждане, крака и лагерни гнезда.', 'Grey cast iron with cooling fins, feet and bearing bosses.')),
  pos2: N(LT('2 – Червяк', '2 – Worm'), LT(`z₁ = ${PAIR.z1}, m = ${PAIR.m}, q = ${PAIR.q}, дясна нарезка, 16MnCr5 цементиран, шлифован. Кух входен край за вала на двигателя.`, `z₁ = ${PAIR.z1}, m = ${PAIR.m}, q = ${PAIR.q}, right hand, 16MnCr5 case-hardened, ground. Hollow input end for the motor shaft.`)),
  pos3: N(LT('3 – Венец на колелото', '3 – Wheel rim'), LT(`z₂ = ${PAIR.z2}, CuSn12Ni2 центробежно лят, на центриращ бурт на главината.`, `z₂ = ${PAIR.z2}, CuSn12Ni2 centrifugally cast, on the spigot of the hub.`)),
  pos4: N(LT('4 – Главина', '4 – Hub'), LT('Стомана C45; осем калибровани болта M8 през фланеца и венеца предават момента.', 'Steel C45; eight fitted bolts M8 through the flange and the rim pass the torque.')),
  pos5: N(LT('5 – Изходящ вал', '5 – Output shaft'), LT('42CrMo4, шпонка към главината и към машината.', '42CrMo4, a key to the hub and one to the machine.')),
  pos6: N(LT(`6 – Лагер ${BRG_30211.code}`, `6 – Bearing ${BRG_30211.code}`), LT('Конично-ролков: два на колелото, един на входа на червяка.', 'Tapered roller: two on the wheel, one at the input end of the worm.')),
  pos7: N(LT(`7 – Лагер ${BRG_30208.code}`, `7 – Bearing ${BRG_30208.code}`), LT('Конично-ролков на края на червяка към вентилатора.', 'Tapered roller at the fan end of the worm.')),
  pos8: N(LT('8 – Капак', '8 – Cover'), LT('Затваря отвора за колелото и носи лагер A. На модела – прозрачен.', 'It closes the opening for the wheel and carries bearing A. In the model – clear.')),
  pos9: N(LT('9 – Лагерни капаци', '9 – Bearing caps'), LT('С подложки се регулира хлабината на коничните лагери; с уплътнения на изходите на валовете.', 'With shims they set the play of the tapered bearings; with seals where the shafts come out.')),
  pos10: N(LT('10 – Фенер B5', '10 – B5 lantern'), LT('Центрира двигателя на червяка – без съединител.', 'It centres the motor on the worm – no coupling.')),
  pos11: N(LT('11 – Двигател', '11 – Motor'), LT(`${comma(POWER_KW, 1)} kW, ${RPM} min⁻¹, IEC 132S, фланец FF265.`, `${POWER_KW.toFixed(1)} kW, ${RPM} min⁻¹, IEC 132S, flange FF265.`)),
  pos12: N(LT('12 – Вентилатор с кожух', '12 – Fan and cowl'), LT(`Духа по ребрата: маслото остава на ${c(D0.oil, 0)} °C.`, `It blows along the fins: the oil stays at ${D0.oil.toFixed(0)} °C.`)),
  req1: N(LT('Петно на контакта', 'Contact pattern'), LT('Проверява се с боя: петното е по средата на зъба, малко към изхода на червяка, на поне 50 % от ширината. Колелото се мести по оста с подложки.', 'Checked with marking paint: the patch is in the middle of the tooth, a little towards the leaving side of the worm, over at least 50 % of the width. The wheel is moved along its axis with shims.')),
  req2: N(LT('Регулиране на лагерите', 'Bearing adjustment'), LT('Коничните лагери се регулират до лек натяг: червякът се върти с ръка без хлабина по оста.', 'The tapered bearings are set to a light preload: the worm turns by hand with no end play.')),
  req3: N(LT('Масло', 'Oil'), LT('Синтетично (полигликол) ISO VG 460 – по-малко триене от минералното и по-дълъг живот на бронза; минералното се сменя по-често.', 'Synthetic (polyglycol) ISO VG 460 – less friction than a mineral oil and a longer life of the bronze; a mineral oil is changed more often.')),
  req4: N(LT('Разработване', 'Running-in'), LT('Първите часове на половин товар: бронзът се „разработва“ по червяка и к.п.д. расте с няколко процента.', 'The first hours at half load: the bronze beds in on the worm and the efficiency rises by a few per cent.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите съответстват на номерата по чертежа.', 'The items match the numbers on the drawing.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сглобен чертеж в мащаб 1:5, лист 1 от 3.', 'An assembly drawing at 1:5, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const t = H.wall;
  const r11 = BRG_30211.D / 2;

  // ---------------------------------------------------------------- Front view, the cover off
  let fr = polyline(rectF(H.x0, H.y0, H.x1, H.y1), 'thick', true) + polyline(rectF(H.x0 + t, H.y0 + t, H.x1 - t, H.y1 - t), 'thick', true);
  fr += polyline(rectF(H.x0, H.footY, H.x1, H.y0), 'thick', true);
  fr += polyline(rectF(-100, H.y1, 100, H.y1 + 12), 'thin', true);
  for (const x of [-122, 122]) fr += circle(X(x), Y(H.y1 + 26), k * 14, 'thick') + polyline(rectF(x - 12, H.y1, x + 12, H.y1 + 12), 'thick', true);
  // The bosses and the caps outside the side walls.
  fr += polyline(rectF(H.x0 - 4, -66, H.x0, 66), 'thick', true) + polyline(rectF(H.x1, -60, H.x1 + 10, 60), 'thick', true);
  // The worm inside: the shaft outline, the thread (tips thick, reference dash-dot, roots thin), the hidden bearings.
  const inner = (x: number): boolean => x > H.x0 + t && x < H.x1 - t;
  const seg = WORM_SHAFT.filter(([x0, x1]) => inner(x0) || inner(x1)).map(([x0, x1, d]) => [Math.max(x0, H.x0 + t), Math.min(x1, H.x1 - t), d / 2] as [number, number, number]);
  for (const [x0, x1, r] of seg) fr += line(X(x0), Y(r), X(x1), Y(r), 'thick') + line(X(x0), Y(-r), X(x1), Y(-r), 'thick');
  const ra = PAIR.da1 / 2;
  const half = WORM_L / 2;
  let thread = line(X(-half + 5), Y(ra), X(half - 5), Y(ra), 'thick') + line(X(-half + 5), Y(-ra), X(half - 5), Y(-ra), 'thick');
  thread += line(X(-half), Y(23), X(-half + 5), Y(ra), 'thick') + line(X(half), Y(23), X(half - 5), Y(ra), 'thick');
  thread += line(X(-half), Y(-23), X(-half + 5), Y(-ra), 'thick') + line(X(half), Y(-23), X(half - 5), Y(-ra), 'thick');
  thread += line(X(-half), Y(PAIR.df1 / 2), X(half), Y(PAIR.df1 / 2), 'thin') + line(X(-half), Y(-PAIR.df1 / 2), X(half), Y(-PAIR.df1 / 2), 'thin');
  thread += line(X(-half - 6), Y(PAIR.d1 / 2), X(half + 6), Y(PAIR.d1 / 2), 'center') + line(X(-half - 6), Y(-PAIR.d1 / 2), X(half + 6), Y(-PAIR.d1 / 2), 'center');
  for (const [xc, b] of [[WORM_BRG.in, BRG_30211], [WORM_BRG.out, BRG_30208]] as [number, typeof BRG_30211][])
    for (const sg of [1, -1]) fr += polyline(rectF(xc - b.T / 2, (sg * b.d) / 2, xc + b.T / 2, (sg * b.D) / 2), 'hidden-line', true);
  s += note('front', fr, { x: X(H.x0), y: Y(H.y1), w: k * (H.x1 - H.x0), h: k * (H.y1 - H.footY) });
  s += note('lworm', thread, { x: X(-half), y: Y(ra) - 1, w: k * WORM_L, h: k * 2 * ra + 2 });
  // The wheel seen along its axis: the outside, the reference and the root circles, the hub flange with its bolts.
  let wh = circle(X(0), Y(A), (k * PAIR.dae2) / 2, 'thick') + circle(X(0), Y(A), (k * PAIR.d2) / 2, 'center') + circle(X(0), Y(A), (k * PAIR.df2) / 2, 'thin');
  wh += circle(X(0), Y(A), k * HUB.flangeR, 'thick') + circle(X(0), Y(A), k * HUB.r, 'thin');
  for (let i = 0; i < HUB.bolts; i++) {
    const a = ((i + 0.5) / HUB.bolts) * Math.PI * 2;
    wh += circle(X(HUB.boltR * Math.cos(a)), Y(A + HUB.boltR * Math.sin(a)), k * 6.5, 'thick');
  }
  const outR = WHEEL_SHAFT[WHEEL_SHAFT.length - 1][2] / 2;
  s += note('pos3', wh, { x: X(-PAIR.dae2 / 2), y: Y(A + PAIR.dae2 / 2), w: k * PAIR.dae2, h: k * PAIR.dae2 });
  s += note('out', circle(X(0), Y(A), k * outR, 'thick') + polyline(rectF(outR - 5.5, A - 7, outR + 3.5, A + 7), 'thick', true), { x: X(-outR), y: Y(A + outR), w: k * 2 * outR, h: k * 2 * outR });
  s += line(X(-118), Y(A), X(118), Y(A), 'center') + line(X(0), Y(A - 118), X(0), Y(A + 118), 'center');
  s += line(X(FLANGE_X - 20), Y(0), X(FAN.cowlX1 + 10), Y(0), 'center');
  s += note('oil', line(X(H.x0 + t), Y(OIL_Y), X(H.x1 - t), Y(OIL_Y), 'hidden-line') + text(X(H.x1 - t) - 2, Y(OIL_Y) - 1.2, T('масло', 'oil'), { size: 2.6, anchor: 'end' }), { x: X(60), y: Y(OIL_Y) - 4, w: k * 78, h: 6 });
  // The lantern, the motor and the fan cowl.
  const lan: P2[] = [[-150, 84], [-162, 84], [-193, 142], [-193, 150], [-205, 150], [-205, -150], [-193, -150], [-193, -142], [-162, -84], [-150, -84]].map(([x, y]) => [X(x), Y(y)] as P2);
  s += note('pos10', polyline(lan, 'thick'), { x: X(-205), y: Y(150), w: k * 55, h: k * 300 });
  const m0 = FLANGE_X;
  const m1 = m0 - IEC132.shieldL;
  const m2 = m1 - IEC132.bodyL;
  const m3 = m2 - IEC132.fanL;
  let mot = polyline(rectF(m0 - 16, -150, m0, 150), 'thick', true) + polyline(rectF(m1, -112, m0 - 16, 112), 'thick', true);
  mot += polyline(rectF(m2, -117, m1, 117), 'thick', true) + polyline(rectF(m3, -112, m2, 112), 'thick', true);
  for (let y = -100; y <= 100; y += 20) mot += line(X(m2 + 8), Y(y), X(m1 - 8), Y(y), 'thin');
  mot += polyline(rectF(m1 - 144, 117, m1 - 40, 177), 'thick', true);
  s += note('pos11', mot, { x: X(m3), y: Y(177), w: k * (m0 - m3), h: k * 327 });
  s += note('pos12', polyline(rectF(FAN.cowlX0, -FAN.cowlR - 2.5, FAN.cowlX1, FAN.cowlR + 2.5), 'thick', true) + polyline(rectF(FAN.x0, -FAN.r, FAN.x1, FAN.r), 'hidden-line', true), { x: X(FAN.cowlX0), y: Y(FAN.cowlR), w: k * (FAN.cowlX1 - FAN.cowlX0), h: k * 2 * FAN.cowlR });
  // Dimensions of the front view.
  s += vd(X(-PAIR.dae2 / 2 - 4), Y(0), X(-PAIR.dae2 / 2 - 4), Y(A), X(H.x0) + 12, `a = ${PAIR.a}`, { note: 'a', tol: ['+0,05', '−0,05'] });
  s += vd(X(H.x1 + 10), Y(0), X(H.x1), Y(H.footY), X(H.x1) + 18, `${-H.footY}`, { note: 'height' });
  s += hd(X(WORM_BRG.in), Y(-BRG_30211.D / 2), X(WORM_BRG.out), Y(-BRG_30208.D / 2), Y(H.footY) + 9, `${WORM_BRG.out - WORM_BRG.in}`, { note: 'span', at: 0.7 });
  s += note('front', text(X(-60), Y(H.footY) + 16, T('Изглед отпред без капака 8, M 1:5', 'Front view without the cover 8, scale 1:5'), { size: 3.6, cls: 'label' }), { x: X(-60) - 40, y: Y(H.footY) + 11, w: 80, h: 7 });

  // ---------------------------------------------------------------- Section B–B through the wheel axis
  let sec = '';
  // Housing: back wall with the bore, top and bottom, the back boss and cap, the cut fins and feet.
  sec += cut(rectS(H.z0, H.y0 + t, H.z0 + t, A - r11)) + cut(rectS(H.z0, A + r11, H.z0 + t, H.y1 - t));
  sec += cut(rectS(H.z0, H.y1 - t, H.z1, H.y1)) + cut(rectS(H.z0, H.y0, H.z1, H.y0 + t));
  for (const sg of [1, -1]) {
    sec += cut(rectS(H.z0 - 12, A + sg * r11, H.z0, A + sg * 70)) + cut(rectS(H.z0 + t, A + sg * r11, H.z0 + t + 6, A + sg * 64));
    sec += cut(rectS(H.z0 - 18, A + sg * 0, H.z0 - 12, A + sg * 72), 'hatch3');
    sec += cut(rectS(sg * (H.z1 - 8), H.footY, sg * (H.z1 + 32), H.y0));
  }
  for (const z of [-60, -36, -12, 12, 36, 60]) sec += cut(rectS(z - 2.5, H.y1, z + 2.5, H.y1 + 12));
  for (let y = H.y0 + 32; y < H.y1 - 20; y += 28) if (Math.abs(y - A) >= 80) sec += cut(rectS(H.z0 - 14, y - 2.5, H.z0, y + 2.5));
  // The cover with the cap of bearing A.
  const zc = H.z1 + COVER.t;
  sec += cut(rectS(H.z1, H.y0, zc, A - r11), 'hatch3') + cut(rectS(H.z1, A + r11, zc, H.y1), 'hatch3');
  for (const sg of [1, -1]) sec += cut(rectS(zc, A + sg * 32, zc + COVER.capT, A + sg * COVER.capR), 'hatch3');
  s += note('pos1', sec, { x: Z(H.z0 - 18), y: Y(H.y1 + 12), w: k * (H.z1 - H.z0 + 18), h: k * (H.y1 + 12 - H.footY) });
  // The wheel shaft (not hatched) and its bearings.
  let sh = '';
  const ws = WHEEL_SHAFT;
  const up: P2[] = [[Z(ws[0][0]), Y(A)]];
  for (const [z0, z1, d] of ws) up.push([Z(z0), Y(A + d / 2)], [Z(z1), Y(A + d / 2)]);
  up.push([Z(ws[ws.length - 1][1]), Y(A)]);
  sh += polyline(up, 'thick') + polyline(up.map(([u, v]) => [u, 2 * Y(A) - v] as P2), 'thick');
  sh += line(Z(ws[ws.length - 1][1]), Y(A + outR), Z(ws[ws.length - 1][1]), Y(A - outR), 'thick');
  s += note('pos5', sh, { x: Z(ws[0][0]), y: Y(A + 31), w: k * (ws[ws.length - 1][1] - ws[0][0]), h: k * 62 });
  let br = '';
  for (const zc0 of [WHEEL_BRG.b, WHEEL_BRG.a]) for (const sg of [1, -1]) br += brg(rectS(zc0 - BRG_30211.T / 2, A + (sg * BRG_30211.d) / 2, zc0 + BRG_30211.T / 2, A + sg * r11));
  s += note('pos6', br, { x: Z(WHEEL_BRG.b - 12), y: Y(A + r11), w: k * 24, h: k * 2 * r11 });
  // Hub and rim, above and below the axis; the rim wraps the worm with its throat.
  const zf = WHEEL_B / 2;
  const hubP = (sg: number): P2[] =>
    ([[-HUB.w / 2, 31], [-HUB.w / 2, HUB.r], [-9, HUB.r], [-9, HUB.spigot - 10], [-zf, HUB.spigot - 10], [-zf, HUB.spigot], [zf, HUB.spigot], [zf, HUB.flangeR], [zf + HUB.flangeW, HUB.flangeR], [zf + HUB.flangeW, HUB.r], [HUB.w / 2, HUB.r], [HUB.w / 2, 31]] as P2[]).map(
      ([z, r]) => [Z(z), Y(A + sg * r)] as P2,
    );
  const tipT = A - PAIR.da2 / 2;
  const rimP = (sg: number): P2[] => {
    const pts: P2[] = [[Z(-zf), Y(A + sg * HUB.spigot)]];
    for (let i = 0; i <= 16; i++) {
      const z = -zf + (2 * zf * i) / 16;
      const r = Math.min(A - Math.sqrt(tipT * tipT - z * z), PAIR.dae2 / 2);
      pts.push([Z(z), Y(A + sg * r)]);
    }
    pts.push([Z(zf), Y(A + sg * HUB.spigot)]);
    return pts;
  };
  let wheel = '';
  for (const sg of [1, -1]) wheel += cut(hubP(sg)) + cut(rimP(sg), 'hatch2');
  for (const sg of [1, -1]) wheel += line(Z(-zf - 6), Y(A + sg * HUB.boltR), Z(zf + HUB.flangeW + 6), Y(A + sg * HUB.boltR), 'center');
  s += note('pos3', wheel, { x: Z(-HUB.w / 2), y: Y(A + PAIR.dae2 / 2), w: k * HUB.w, h: k * PAIR.dae2 });
  // The worm across: cut at the mesh, the root hatched, the tip and the reference circles.
  const disc = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
  s += note('pos2', path(disc(Z(0), Y(0), (k * PAIR.df1) / 2), 'hatch') + circle(Z(0), Y(0), (k * PAIR.df1) / 2, 'thick') + circle(Z(0), Y(0), (k * PAIR.da1) / 2, 'thick') + circle(Z(0), Y(0), (k * PAIR.d1) / 2, 'center'), { x: Z(-30), y: Y(30), w: 12, h: 12 });
  s += line(Z(-110), Y(A), Z(210), Y(A), 'center') + line(Z(-40), Y(0), Z(40), Y(0), 'center') + line(Z(0), Y(-40), Z(0), Y(A + 118), 'center');
  s += note('oil', line(Z(H.z0 + t), Y(OIL_Y), Z(H.z1), Y(OIL_Y), 'hidden-line'), { x: Z(H.z0 + t), y: Y(OIL_Y) - 2, w: k * (H.z1 - H.z0 - t), h: 4 });
  // Dimensions of the section.
  s += vd(Z(zf + HUB.flangeW), Y(A + PAIR.dae2 / 2), Z(zf + HUB.flangeW), Y(A - PAIR.dae2 / 2), Z(H.z1 + COVER.t + COVER.capT) + 30, `ø${PAIR.dae2}`, { note: 'dae', at: 0.22 });
  s += hd(Z(-zf), Y(A + PAIR.dae2 / 2), Z(zf), Y(A + PAIR.dae2 / 2), Y(H.y1 + 12) - 6, `${WHEEL_B}`, { note: 'b2', outside: true });
  s += vd(Z(ws[ws.length - 1][1]), Y(A + outR), Z(ws[ws.length - 1][1]), Y(A - outR), Z(ws[ws.length - 1][1]) + 8, `ø${2 * outR}`, { note: 'out', tol: ['+0,018', '+0,002'] });
  s += note('section', text(Z(0), Y(H.footY) + 10, T('Разрез B–B, M 1:5', 'Section B–B, scale 1:5'), { size: 3.6, cls: 'label' }), { x: Z(0) - 26, y: Y(H.footY) + 5, w: 52, h: 7 });
  s += text(X(0) + 2, Y(H.y1 + 30), 'B', { size: 4.4, cls: 'label', anchor: 'start' }) + text(X(0) + 2, Y(H.footY - 8), 'B', { size: 4.4, cls: 'label', anchor: 'start' });
  s += line(X(0), Y(H.y1 + 34), X(0), Y(H.y1 + 28), 'thick') + line(X(0), Y(H.footY - 4), X(0), Y(H.footY - 10), 'thick');

  // Balloons.
  s += balloon(1, X(H.x0 + 30), Y(H.y1 - 6), X(H.x0 - 10), Y(H.y1 + 40));
  s += balloon(2, X(-25), Y(-25), X(-70), Y(H.y0 + 10));
  s += balloon(3, X(-70), Y(A + 75), X(-110), Y(H.y1 + 40));
  s += balloon(4, X(40), Y(A + 75), X(80), Y(H.y1 + 40));
  s += balloon(5, Z(150), Y(A + 25), Z(165), Y(A + 70));
  s += balloon(6, Z(WHEEL_BRG.b), Y(A + 40), Z(-150), Y(A + 110));
  s += balloon(7, X(WORM_BRG.out), Y(BRG_30208.D / 2 - 6), X(WORM_BRG.out + 30), Y(H.y0 + 10));
  s += balloon(8, Z(H.z1 + 6), Y(A - 100), Z(150), Y(A - 140));
  s += balloon(9, Z(H.z0 - 15), Y(A - 30), Z(-150), Y(A - 60));
  s += balloon(10, X(-180), Y(110), X(-200), Y(190));
  s += balloon(11, X(-420), Y(117), X(-420), Y(220));
  s += balloon(12, X(200), Y(FAN.cowlR), X(220), Y(150));

  s += bomTable(230, 249, [
    { pos: 1, name: T('Корпус', 'Housing'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T(`Червяк z₁ = ${PAIR.z1}, m = ${PAIR.m}`, `Worm z₁ = ${PAIR.z1}, m = ${PAIR.m}`), qty: 1, spec: T('16MnCr5, цементиран', '16MnCr5, case-hardened') },
    { pos: 3, name: T(`Венец z₂ = ${PAIR.z2}`, `Wheel rim z₂ = ${PAIR.z2}`), qty: 1, spec: 'CuSn12Ni2-C-GZ' },
    { pos: 4, name: T('Главина', 'Hub'), qty: 1, spec: T('C45, 8 болта M8', 'C45, 8 bolts M8') },
    { pos: 5, name: T('Изходящ вал', 'Output shaft'), qty: 1, spec: '42CrMo4' },
    { pos: 6, name: T(`Лагер ${BRG_30211.code}`, `Bearing ${BRG_30211.code}`), qty: 3, spec: 'ISO 355' },
    { pos: 7, name: T(`Лагер ${BRG_30208.code}`, `Bearing ${BRG_30208.code}`), qty: 1, spec: 'ISO 355' },
    { pos: 8, name: T('Капак', 'Cover'), qty: 1, spec: T('чугун (на модела акрил)', 'cast iron (acrylic in the model)') },
    { pos: 9, name: T('Лагерни капаци', 'Bearing caps'), qty: 3, spec: T('с уплътнения NBR', 'with NBR seals') },
    { pos: 10, name: T('Фенер B5', 'B5 lantern'), qty: 1, spec: 'FF265' },
    { pos: 11, name: T(`Двигател ${comma(POWER_KW, 1)} kW`, `Motor ${POWER_KW.toFixed(1)} kW`), qty: 1, spec: 'IEC 132S, B5' },
    { pos: 12, name: T('Вентилатор с кожух', 'Fan and cowl'), qty: 1, spec: 'PA6-GF' },
  ]);
  s += notesBlock(24, 196, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Петно на контакта по средата на зъба, ≥ 50 % от ширината.', '1. Contact pattern in the middle of the tooth, ≥ 50 % of the width.'), key: 'req1' },
    { t: T('2. Коничните лагери – с лек натяг, без хлабина по оста.', '2. Tapered bearings – light preload, no end play.'), key: 'req2' },
    { t: T('3. Масло ISO VG 460 до оста на червяка.', '3. Oil ISO VG 460 up to the worm axis.'), key: 'req3' },
    { t: T('4. Разработване – първите часове на половин товар.', '4. Running-in – the first hours at half load.'), key: 'req4' },
  ], 195);
  s += text(24, 188, T(`P = ${comma(POWER_KW, 1)} kW · n₁ = ${RPM} · i = ${PAIR.i} · T₂ = ${comma(D0.T2, 0)} N·m · η = ${comma(D0.eta, 2)}`, `P = ${POWER_KW.toFixed(1)} kW · n₁ = ${RPM} · i = ${PAIR.i} · T₂ = ${D0.T2.toFixed(0)} N·m · η = ${D0.eta.toFixed(2)}`), { size: 3.2, anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Червячен редуктор', 'Worm gearbox'),
    material: '—',
    scale: '1:5',
    number: 'MD-WG-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('~100 kg', '~100 kg'),
  });
  return s + sheetEnd();
}
