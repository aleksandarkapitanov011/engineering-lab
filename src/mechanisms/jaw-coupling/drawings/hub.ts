/**
 * Detail drawing of hub A (scale 2:1): a lengthwise section through the keyway and one jaw, and the end view from
 * the jaw side with the three jaws, the keyway and the set screw. The bore is the datum A; the outside diameter and
 * the jaw faces are tied to it, because they decide how true the coupling runs.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, leader, line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { datum, fcf } from '../../../ui/gdt';
import { hd, LT, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { BORE, COUPLING, KEY_MOTOR, SET_SCREW } from '../params';

const LJ = COUPLING.E - COUPLING.s;
const T2 = BORE.motor + KEY_MOTOR.t2;

export const hubNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез през канала и една гърбица', 'Section through the keyway and one jaw'), LT('Горе равнината минава през канала и гърбицата, долу – между две гърбици, затова там тялото свършва при челото.', 'At the top the plane passes through the keyway and a jaw, at the bottom between two jaws, so there the body ends at the face.')),
  hubBore: N(
    LT(`ø${BORE.motor} H7 – база A`, `ø${BORE.motor} H7 – datum A`),
    LT('Отворът е базата: главината се върти около него. Ra 1,6, за да не се разбие сглобката при пускания.', 'The bore is the datum: the hub turns about it. Ra 1.6, so that the fit does not wear loose with the starts.'),
  ),
  keyway: N(
    LT(`Канал ${KEY_MOTOR.b} JS9 и ${T2} +0,2`, `Keyway ${KEY_MOTOR.b} JS9 and ${T2} +0.2`),
    LT(`Дълбочината се дава от дъното на канала до противоположната страна на отвора: d + t2 = ${BORE.motor} + ${KEY_MOTOR.t2} = ${T2} mm. Така се мери с шублер.`, `The depth is given from the bottom of the keyway to the far side of the bore: d + t2 = ${BORE.motor} + ${KEY_MOTOR.t2} = ${T2} mm. That is how a caliper measures it.`),
  ),
  jawLen: N(LT(`Гърбици ${LJ} mm`, `Jaws ${LJ} mm`), LT(`Стърчат от челото с ${LJ} mm: при разстояние E = ${COUPLING.E} между главините остават ${COUPLING.s} mm до другата.`, `They stand ${LJ} mm off the face: with E = ${COUPLING.E} between the hubs ${COUPLING.s} mm are left to the other one.`)),
  jawR: N(LT(`Гърбиците между ø${2 * COUPLING.jawRi} и ø${COUPLING.D}`, `Jaws between ø${2 * COUPLING.jawRi} and ø${COUPLING.D}`), LT('Вътре остава място за пръстена на звездата; радиалната височина на гърбицата е лицето, на което натиска кракът.', 'Inside there is room for the ring of the spider; the radial height of the jaw is the face the leg presses on.')),
  jawAngle: N(LT(`Гърбица ${COUPLING.jawDeg}° на всеки 120°`, `A ${COUPLING.jawDeg}° jaw every 120°`), LT(`Между две гърбици остават ${120 - COUPLING.jawDeg}° – за гърбицата на другата главина и двата крака на звездата около нея.`, `Between two jaws ${120 - COUPLING.jawDeg}° are left – for the jaw of the other hub and the two spider legs round it.`)),
  hubLen: N(LT(`Дължина на главината ${COUPLING.hubL}`, `Hub length ${COUPLING.hubL}`), LT('Колкото по-дълга е главината, толкова по-дълга шпонка влиза и толкова по-малък е натискът по нея.', 'The longer the hub, the longer the key that fits and the lower the pressure on it.')),
  screw: N(LT('Резбови отвор M8', 'Tapped hole M8'), LT(`За винта над шпонката, на ${COUPLING.hubL / 2 - 6} mm от външното чело. ${SET_SCREW.torque} N·m с фиксатор.`, `For the set screw over the key, ${COUPLING.hubL / 2 - 6} mm from the outer face. ${SET_SCREW.torque} N·m with thread locker.`)),
  axrunout: N(LT('Челно биене на гърбиците 0,05 към A', 'Axial runout of the jaws 0.05 to A'), LT('Челата на гърбиците трябва да са перпендикулярни на отвора, иначе звездата се натоварва неравномерно при всеки оборот.', 'The faces of the jaws must be square to the bore, otherwise the spider is loaded unevenly every turn.')),
  od: N(LT(`ø${COUPLING.D} – биене 0,05 към A`, `ø${COUPLING.D} – runout 0.05 to A`), LT('По външния диаметър се центрира с линийка или индикатор – той трябва да е концентричен на отвора.', 'The outside diameter is used to line up with a straightedge or a dial gauge – it must be concentric with the bore.')),
  endView: N(LT('Изглед от страната на гърбиците', 'View from the jaw side'), LT('Трите гърбици, отворът с канала и в пунктир – резбовият отвор отгоре.', 'The three jaws, the bore with its keyway and, dashed, the tapped hole on top.')),
  mat: N(LT('Материал C45', 'Material C45'), LT('Стомана, нормализирана; за по-малки размери главините се правят и от алуминий.', 'Steel, normalised; for smaller sizes hubs are also made of aluminium.')),
  edges: N(LT('Ръбове', 'Edges'), LT('Ръбовете на гърбиците са закръглени, за да не режат краката на звездата.', 'The edges of the jaws are rounded so that they do not cut the spider legs.')),
  iso2768: N(LT('Общи допуски ISO 2768-m', 'General tolerances ISO 2768-m'), LT('За размерите без допуск, напр. ±0,2 mm за 30…120 mm.', 'For the sizes without a tolerance, e.g. ±0.2 mm for 30…120 mm.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Детайлен чертеж в мащаб 2:1, лист 2 от 3.', 'A detail drawing at 2:1, sheet 2 of 3.')),
};

export function hubSvg(): string {
  const R = COUPLING.D / 2;
  const r = BORE.motor / 2;
  const rk = r + KEY_MOTOR.t2;
  const ri = COUPLING.jawRi;
  const k = 2; // scale 2:1
  const x0 = 54;
  const X = (z: number): number => x0 + z * k;
  const Ya = 118;
  const Y = (v: number): number => Ya - v * k;
  const P = (list: [number, number][]): [number, number][] => list.map(([z, v]) => [X(z), Y(v)]);
  const L = COUPLING.hubL;
  let s = sheetStart();
  // Section: z from the outer face (0) to the jaw face (L) and the jaw to L + LJ.
  const top: [number, number][] = [[0, rk], [0, R - 1], [1, R], [L + LJ - 1, R], [L + LJ, R - 1], [L + LJ, ri], [L, ri], [L, rk]];
  const bottom: [number, number][] = [[0, -r], [0, -R + 1], [1, -R], [L - 1, -R], [L, -R + 1], [L, -r]];
  let sec = path(pd(P(top)), 'hatch') + polyline(P(top), 'thick', true) + path(pd(P(bottom)), 'hatch') + polyline(P(bottom), 'thick', true);
  // The two far jaws seen beyond the plane below (at 210° and 330°, ±18°), and the tapped hole at the top.
  const yFar0 = -COUPLING.jawRo * Math.sin(((30 + COUPLING.jawDeg / 2) * Math.PI) / 180);
  const yFar1 = -ri * Math.sin(((30 - COUPLING.jawDeg / 2) * Math.PI) / 180);
  sec += polyline(P([[L, yFar0], [L + LJ, yFar0], [L + LJ, yFar1], [L, yFar1]]), 'thick', true);
  // The ends of the bore, seen beyond the plane.
  sec += line(X(0), Y(rk), X(0), Y(-r), 'thick') + line(X(L), Y(rk), X(L), Y(-r), 'thick');
  const zs = L / 2 - 6;
  sec += line(X(zs - 3.4), Y(R), X(zs - 3.4), Y(rk), 'thin') + line(X(zs + 3.4), Y(R), X(zs + 3.4), Y(rk), 'thin');
  sec += line(X(zs - 4), Y(R), X(zs - 4), Y(rk + 2), 'thick') + line(X(zs + 4), Y(R), X(zs + 4), Y(rk + 2), 'thick');
  s += note('section', sec, { x: X(0), y: Y(R), w: (L + LJ) * k, h: 2 * R * k });
  s += line(X(-8), Ya, X(L + LJ + 8), Ya, 'center');
  s += line(X(zs), Y(R + 5), X(zs), Y(rk - 3), 'center');

  s += hd(X(0), Y(R), X(L), Y(R), Y(R) - 10, String(L), { note: 'hubLen' });
  s += hd(X(L), Y(R), X(L + LJ), Y(R), Y(R) - 10, String(LJ), { note: 'jawLen' });
  s += hd(X(0), Y(R), X(zs), Y(R), Y(R) - 4, String(zs), { size: 3 });
  s += vd(X(6), Y(r), X(6), Y(-r), X(6), `ø${BORE.motor} H7`, { note: 'hubBore', size: 3 });
  s += vd(X(L + LJ), Y(R), X(L + LJ), Y(ri), X(L + LJ) + 9, String(COUPLING.jawRo - COUPLING.jawRi), { note: 'jawR', size: 3 });
  s += vd(X(-2), Y(R), X(-2), Y(-R), X(-2) - 12, `ø${COUPLING.D}`, { note: 'od', size: 3 });
  s += vd(X(L - 8), Y(rk), X(L - 8), Y(-r), X(L - 8), `${T2} +0,2`, { note: 'keyway', size: 3 });
  s += note('screw', leader(X(zs + 4), Y(R - 3), X(zs) + 30, Y(R) - 16, 'M8'), { x: X(zs), y: Y(R) - 22, w: 50, h: 24 });
  s += roughness(X(14), Y(r), '1,6', 'hubBore', true);
  s += datum(X(20), Y(-r), 'A', 'up', 6, 'datum');
  s += fcf(X(-2) - 6, Y(-R) + 10, 'runout', '0,05', ['A'], { to: [X(-2) - 12, Y(-R) + 1], from: 'left', note: 'od' });
  s += fcf(X(L + LJ) + 8, Y(ri) + 8, 'runout', '0,05', ['A'], { to: [X(L + LJ), Y(ri + 4)], from: 'left', note: 'axrunout' });

  // End view from the jaw side: the three jaws on a circle, the keyway at the top.
  const cx = 318;
  const cy = Ya;
  const deg = Math.PI / 180;
  // The end view in sheet units (2:1).
  const Rv = R * k;
  const riv = ri * k;
  const rv = r * k;
  const rkv = rk * k;
  let ev = circle(cx, cy, Rv);
  for (const a of [90, 210, 330]) {
    const a0 = (-a - COUPLING.jawDeg / 2) * deg;
    const a1 = (-a + COUPLING.jawDeg / 2) * deg;
    const pt = (rr: number, aa: number): string => `${(cx + rr * Math.cos(aa)).toFixed(2)} ${(cy + rr * Math.sin(aa)).toFixed(2)}`;
    ev += `<path class="thick" fill="none" d="M${pt(Rv, a0)} A${Rv} ${Rv} 0 0 1 ${pt(Rv, a1)} L${pt(riv, a1)} A${riv} ${riv} 0 0 0 ${pt(riv, a0)} Z"/>`;
  }
  const kb = (KEY_MOTOR.b / 2) * k;
  const ay = Math.sqrt(rv * rv - kb * kb);
  ev += `<path class="thick" fill="none" d="M${cx - kb} ${cy - ay} L${cx - kb} ${cy - rkv} L${cx + kb} ${cy - rkv} L${cx + kb} ${cy - ay} A${rv} ${rv} 0 1 1 ${cx - kb} ${cy - ay}"/>`;
  ev += line(cx - 4 * k, cy - Rv, cx - 4 * k, cy - rkv, 'hidden-line') + line(cx + 4 * k, cy - Rv, cx + 4 * k, cy - rkv, 'hidden-line');
  ev += line(cx - Rv - 6, cy, cx + Rv + 6, cy, 'center') + line(cx, cy - Rv - 6, cx, cy + Rv + 6, 'center');
  s += note('endView', ev, { x: cx - Rv, y: cy - Rv, w: 2 * Rv, h: 2 * Rv });
  s += leader(cx + riv * Math.cos(Math.PI / 4), cy + riv * Math.sin(Math.PI / 4), cx + Rv * 0.2, cy + Rv * 0.45, `ø${2 * ri}`, 'jawR', false);
  s += hd(cx - kb, cy - rkv, cx + kb, cy - rkv, cy - Rv - 8, `${KEY_MOTOR.b} JS9`, { note: 'keyway', size: 3 });
  s += note('jawAngle', text(cx + Rv * 0.62, cy + Rv + 8, `3 × ${COUPLING.jawDeg}°`, { size: 3.2 }), { x: cx + Rv * 0.3, y: cy + Rv + 2, w: 40, h: 8 });
  s += text(cx, cy - R * k - 18, T('Изглед откъм гърбиците', 'View from the jaw side'), { size: 3.6 });

  s += notesBlock(26, 222, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. C45, нормализирана.', '1. C45, normalised.'), key: 'mat' },
    { t: T('2. Ръбовете на гърбиците – R0,5.', '2. The edges of the jaws – R0.5.'), key: 'edges' },
    { t: T('3. Общи допуски ISO 2768-m.', '3. General tolerances ISO 2768-m.'), key: 'iso2768' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Главина A', 'Hub A'),
    material: 'C45',
    scale: '2:1',
    number: 'MD-JC-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('1,5 kg', '1.5 kg'),
  });
  return s + sheetEnd();
}
