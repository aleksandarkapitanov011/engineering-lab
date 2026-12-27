/**
 * Part drawing of the small sprocket 16A-1 z = 19 at 1:1: the front view with the teeth, the pitch circle and the
 * keyed bore; the section through the axis – the toothed plate with its chamfers at the front end of the hub; and a
 * detail of one tooth gap at 4:1 with the roller in its seat, the seat radius and the seating angle of ISO 606.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { sprocketOutline, SEAT_R, seatAngle } from '../parts';
import { BORE, CHAIN, CHAIN_Z, D0, HUB1, KEY_OUT, TOOTH_W, Z1 } from '../params';

const deg = Math.PI / 180;
const c = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));

export const sprocketNotes: Record<string, DrawingNote> = {
  front: N(LT('Изглед отпред', 'Front view'), LT(`Колелото по оста, мащаб 1:1. ${Z1} зъба – нечетен брой: всеки зъб среща различни звена и износването се разпределя.`, `The sprocket along its axis, scale 1:1. ${Z1} teeth – an odd number: every tooth meets different links and the wear is spread.`)),
  section: N(LT('Разрез през оста', 'Section through the axis'), LT('Зъбният диск е в предния край на главината – близо до челото на вала. Главината стига до лагера на редуктора, за да е колелото колкото може по-близо до него.', 'The toothed plate is at the front end of the hub – near the shaft end. The hub reaches back to the gear unit bearing so the sprocket sits as close to it as it can.')),
  d: N(LT(`Делителен диаметър ø${comma(D0.d1, 2)}`, `Pitch diameter ø${D0.d1.toFixed(2)}`), LT(`d = p / sin(180°/z) = ${CHAIN.p} / sin(${comma(180 / Z1, 2)}°). Окръжността през центровете на ролките – по нея се смятат скоростта и отношението. Тя не се мери пряко, а през ролки по диаметъра.`, `d = p / sin(180°/z) = ${CHAIN.p} / sin(${(180 / Z1).toFixed(2)}°). The circle through the roller centres – the speed and the ratio are worked out on it. It is not measured directly but over rollers across the diameter.`)),
  da: N(LT(`Външен диаметър ø${comma(D0.da1, 1)}`, `Tip diameter ø${D0.da1.toFixed(1)}`), LT(`d_a = p·(0,6 + ctg(180°/z)) – в границите на ISO 606 (d + d₁ ≥ d_a ≥ d + p·(1 − 1,6/z) − d₁).`, `d_a = p·(0.6 + cot(180°/z)) – within the ISO 606 range (d + d₁ ≥ d_a ≥ d + p·(1 − 1.6/z) − d₁).`)),
  df: N(LT(`Диаметър на дъната ø${comma(D0.df1, 2)}`, `Root diameter ø${D0.df1.toFixed(2)}`), LT(`d_f = d − d₁ = ${comma(D0.d1, 2)} − ${comma(CHAIN.d1, 2)}. Проверява се с ролки в две срещуположни гнезда – при нечетен брой зъби през съседни гнезда.`, `d_f = d − d₁ = ${D0.d1.toFixed(2)} − ${CHAIN.d1.toFixed(2)}. It is checked with rollers in two opposite seats – for an odd number of teeth across neighbouring ones.`)),
  bore: N(LT(`Отвор ø${BORE.out} H7 с канал за шпонка`, `Bore ø${BORE.out} H7 with a keyway`), LT(`Канал ${KEY_OUT.b} JS9, дълбочина t₂ = ${comma(KEY_OUT.t2, 1)} mm над отвора (DIN 6885). Над шпонката – винт M10 срещу изместване, преди да е сложена челната шайба.`, `Keyway ${KEY_OUT.b} JS9, depth t₂ = ${KEY_OUT.t2} mm over the bore (DIN 6885). Over the key – an M10 set screw against walking before the end washer is fitted.`)),
  hub: N(LT('Главина ø80', 'Hub ø80'), LT('Дебелината на стената около канала е ~14 mm – стига за момента и за натяга на сглобката.', 'The wall round the keyway is ~14 mm – enough for the torque and for the interference fit.')),
  width: N(LT(`Ширина на зъба ${TOOTH_W}`, `Tooth width ${TOOTH_W}`), LT(`b_f1 ≈ 0,95·b₁ = 0,95·${comma(CHAIN.b1, 2)}: зъбът минава между вътрешните пластини с малка хлабина.`, `b_f1 ≈ 0.95·b₁ = 0.95·${CHAIN.b1}: the tooth passes between the inner plates with a little clearance.`)),
  chamfer: N(LT('Скосяване на зъба', 'Tooth side chamfer'), LT('Страните на зъба са скосени към върха, за да влизат пластините лесно, когато веригата идва малко накриво.', 'The sides of the tooth are chamfered towards the tip so the plates run on easily when the chain comes in a little askew.')),
  seat: N(LT(`Радиус на гнездото r_i = ${comma(SEAT_R, 2)}`, `Seat radius r_i = ${SEAT_R.toFixed(2)}`), LT(`ISO 606: r_i,max = 0,505·d₁ + 0,069·∛d₁. Малко по-голям от ролката (${comma(CHAIN.d1 / 2, 2)} mm) – тя сяда без да се заклинва и има място за удължената от износване верига.`, `ISO 606: r_i,max = 0.505·d₁ + 0.069·∛d₁. A little larger than the roller (${(CHAIN.d1 / 2).toFixed(2)} mm) – it seats without jamming and leaves room for a chain lengthened by wear.`)),
  angle: N(LT(`Ъгъл на гнездото ${comma(seatAngle(Z1) / deg, 1)}°`, `Seating angle ${(seatAngle(Z1) / deg).toFixed(1)}°`), LT('α = 140° − 90°/z: колкото повече зъби, толкова по-широко гнездото обхваща ролката.', 'α = 140° − 90°/z: the more teeth, the wider the seat wraps the roller.')),
  hardening: N(LT('Закаляване на зъбите', 'Hardening of the teeth'), LT('Зъбите са индукционно закалени до 45–50 HRC: малкото колело среща ролките два пъти по-често от голямото и се износва първо.', 'The teeth are induction-hardened to 45–50 HRC: the small sprocket meets the rollers twice as often as the large one and wears first.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Чертеж на детайл в мащаб 1:1, лист 2 от 3.', 'A part drawing at 1:1, sheet 2 of 3.')),
};

export function sprocketSvg(): string {
  let s = sheetStart() + moreHatches();
  const r = D0.d1 / 2;
  const ra = D0.da1 / 2;
  const rf = D0.df1 / 2;
  const rb = BORE.out / 2;
  // Front view at 1:1, a seat at the top (on the vertical centre line).
  const cx = 130;
  const cy = 118;
  const teeth = sprocketOutline(Z1, r, ra, Math.PI / 2).map(([x, y]) => [cx + x, cy - y] as [number, number]);
  let front = polyline(teeth, 'thick', true);
  front += circle(cx, cy, r, 'center') + circle(cx, cy, HUB1.D / 2, 'thin');
  // The keyed bore, the keyway up.
  const a0 = Math.asin(KEY_OUT.b / 2 / rb);
  const kt = rb + KEY_OUT.t2;
  front += path(`M${cx - KEY_OUT.b / 2} ${cy - rb * Math.cos(a0)} L${cx - KEY_OUT.b / 2} ${cy - kt} L${cx + KEY_OUT.b / 2} ${cy - kt} L${cx + KEY_OUT.b / 2} ${cy - rb * Math.cos(a0)} A${rb} ${rb} 0 1 1 ${cx - KEY_OUT.b / 2} ${cy - rb * Math.cos(a0)}`, 'thick');
  s += note('front', front, { x: cx - ra, y: cy - ra, w: 2 * ra, h: 2 * ra });
  s += line(cx - ra - 8, cy, cx + ra + 8, cy, 'center') + line(cx, cy - ra - 8, cx, cy + ra + 8, 'center');
  s += vd(cx - 30, cy - ra, cx - 30, cy + ra, cx - ra - 18, `ø${c(D0.da1, 1)}`, { note: 'da' });
  s += note('d', text(cx + r * Math.cos(-40 * deg) + 3, cy - r * Math.sin(-40 * deg) + 10, `ø${c(D0.d1, 2)}`, { size: 3.2, anchor: 'start' }) + line(cx + r * Math.cos(-40 * deg), cy - r * Math.sin(-40 * deg), cx + r * Math.cos(-40 * deg) + 3, cy - r * Math.sin(-40 * deg) + 7, 'thin'), { x: cx + r * 0.75, y: cy + r * 0.6, w: 26, h: 12 });
  s += vd(cx - 10, cy - rf, cx - 10, cy + rf, cx - ra - 8, `ø${c(D0.df1, 2)}`, { note: 'df' });
  s += note('bore', line(cx + KEY_OUT.b / 2, cy - kt + 2, cx + 30, cy - kt - 14, 'thin') + line(cx + 30, cy - kt - 14, cx + 46, cy - kt - 14, 'thin') + text(cx + 31, cy - kt - 15.5, `${KEY_OUT.b} JS9`, { size: 3, anchor: 'start' }), { x: cx + 6, y: cy - kt - 20, w: 42, h: 22 });
  s += text(cx, cy + ra + 14, T(`Колело ${CHAIN.name} z = ${Z1}, M 1:1`, `Sprocket ${CHAIN.name} z = ${Z1}, scale 1:1`), { size: 3.6, cls: 'label' });

  // Section through the axis at 1:1: z to the right (the plate at the right), radius up; the cut goes through a
  // tooth above and through a tooth gap below, so the tip shows above and the root below.
  const sx = 278;
  const sy = cy;
  const zf = (z: number): number => sx + (z - (HUB1.z0 + HUB1.z1) / 2);
  const p0 = CHAIN_Z - TOOTH_W / 2;
  const p1 = CHAIN_Z + TOOTH_W / 2;
  const ch = 2.2;
  const upper: [number, number][] = [
    [zf(HUB1.z0), sy - kt], [zf(HUB1.z0), sy - HUB1.D / 2], [zf(p0), sy - HUB1.D / 2],
    [zf(p0), sy - (ra - ch * 2.5)], [zf(p0 + ch), sy - ra], [zf(p1 - ch), sy - ra], [zf(p1), sy - (ra - ch * 2.5)], [zf(p1), sy - kt],
  ];
  const lower: [number, number][] = [
    [zf(HUB1.z0), sy + rb], [zf(HUB1.z0), sy + HUB1.D / 2], [zf(p0), sy + HUB1.D / 2],
    [zf(p0), sy + rf], [zf(p1), sy + rf], [zf(p1), sy + rb],
  ];
  let sec = path(pd(upper), 'hatch') + polyline(upper, 'thick', true) + path(pd(lower), 'hatch') + polyline(lower, 'thick', true);
  sec += line(zf(HUB1.z0), sy - rb, zf(p1), sy - rb, 'thick');
  s += note('section', sec, { x: zf(HUB1.z0), y: sy - ra, w: HUB1.z1 - HUB1.z0, h: 2 * ra });
  s += note('chamfer', line(zf(p0), sy - (ra - ch * 2.5), zf(p0 + ch), sy - ra, 'thick'), { x: zf(p0) - 2, y: sy - ra - 2, w: 6, h: 9 });
  s += line(zf(HUB1.z0) - 8, sy, zf(p1) + 8, sy, 'center') + line(zf(CHAIN_Z), sy - ra - 6, zf(CHAIN_Z), sy + ra + 6, 'center');
  s += hd(zf(p0), sy - ra, zf(p1), sy - ra, sy - ra - 8, `${TOOTH_W}`, { note: 'width', outside: true });
  s += hd(zf(HUB1.z0), sy + HUB1.D / 2, zf(p1), sy + rf, sy + ra + 10, `${HUB1.z1 - HUB1.z0}`);
  s += vd(zf(HUB1.z0), sy - HUB1.D / 2, zf(HUB1.z0), sy + HUB1.D / 2, zf(HUB1.z0) - 16, 'ø80', { note: 'hub' });
  s += vd(zf(HUB1.z0), sy - rb, zf(HUB1.z0), sy + rb, zf(HUB1.z0) - 6, `ø${BORE.out}`, { note: 'bore', tol: ['+0,025', '0'] });
  s += text(sx, sy + ra + 22, T('Разрез А–А', 'Section A–A'), { size: 3.6, cls: 'label' });

  // Detail of a seat at 4:1 with the roller in it.
  const gk = 3;
  const gx = 365;
  const gy = 66;
  const half = seatAngle(Z1) / 2;
  const seatPts: [number, number][] = sprocketOutline(Z1, r, ra, Math.PI / 2)
    .filter(([x, y]) => Math.abs(x) < 12 && y > r - 14)
    .map(([x, y]) => [gx + gk * x, gy + gk * (r - y)] as [number, number]);
  let det = polyline(seatPts, 'thick');
  det += circle(gx, gy, (gk * CHAIN.d1) / 2, 'thin') + line(gx - 34, gy, gx + 34, gy, 'center') + line(gx, gy - 24, gx, gy + gk * 10, 'center');
  s += note('seat', det, { x: gx - 36, y: gy - 24, w: 72, h: 56 });
  // The seat radius from the roller centre, and the seating angle between its two ends.
  const rr = gk * SEAT_R;
  s += note('seat', line(gx, gy, gx + rr * Math.sin(25 * deg), gy + rr * Math.cos(25 * deg), 'thin') + text(gx + 10, gy + 18, `r_i ${c(SEAT_R, 2)}`, { size: 3, anchor: 'start' }), { x: gx + 2, y: gy + 10, w: 26, h: 12 });
  const e1: [number, number] = [gx - rr * Math.sin(half), gy + rr * Math.cos(half)];
  const e2: [number, number] = [gx + rr * Math.sin(half), gy + rr * Math.cos(half)];
  s += note('angle', line(gx, gy, e1[0], e1[1], 'thin') + line(gx, gy, e2[0], e2[1], 'thin') + text(gx, gy - 9, `${c(seatAngle(Z1) / deg, 1)}°`, { size: 3.2 }), { x: gx - 12, y: gy - 18, w: 24, h: 10 });
  s += text(gx, gy + 44, T('Гнездо с ролката, M 3:1', 'Seat with the roller, scale 3:1'), { size: 3.6, cls: 'label' });

  s += notesBlock(24, 244, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Профил на зъбите по ISO 606.', '1. Tooth form to ISO 606.'), key: 'seat' },
    { t: T('2. Зъбите индукционно закалени 45–50 HRC.', '2. Teeth induction-hardened 45–50 HRC.'), key: 'hardening' },
    { t: T('3. Биене на зъбния венец спрямо отвора ≤ 0,2 mm.', '3. Runout of the teeth to the bore ≤ 0.2 mm.'), key: 'bore' },
  ], 180);
  s += titleBlock(410, 287, {
    name: T(`Колело ${CHAIN.name} z = ${Z1}`, `Sprocket ${CHAIN.name} z = ${Z1}`),
    material: 'C45',
    scale: '1:1',
    number: 'MD-CD-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('2,4 kg', '2.4 kg'),
  });
  return s + sheetEnd();
}
