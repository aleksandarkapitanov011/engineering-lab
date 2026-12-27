/**
 * Assembly drawing of the screw jack (scale 1:2): a section through the axis and the lever at rest, the head and the
 * cap at full lift in phantom, and the parts list. By convention the screw, the lever and the small screws are not
 * cut; in the nut the screw thread covers the nut thread. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, PAPER, pd, T, vd } from '../../common/drafting';
import { BODY, CAP, D0, LEVER, LIFT, LIFT_STOP, LOAD, NUT, NUT_Z, P_NUT, SCREW, SET_SCREW, STOP, THREAD, Y, bodySection } from '../params';

type Pt = [number, number];

/** Volume of a solid of revolution from its half-section [r, y], mm³ (Pappus: 2π·∫r dA). */
export function revolvedVolume(poly: Pt[]): number {
  let m = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    m += (x1 + x2) * (x1 * y2 - x2 * y1);
  }
  return 2 * Math.PI * Math.abs(m / 6);
}

/** Approximate mass of the jack, kg: the body (cast iron), the nut (bronze), the screw, cap and lever (steel). */
export function jackMass(): number {
  const cyl = (r: number, h: number): number => Math.PI * r * r * h;
  const body = revolvedVolume(bodySection()) * 7.2e-6;
  const nut = (cyl(NUT.r, NUT.y1 - NUT.y0 - NUT.collarH) + cyl(NUT.collarR, NUT.collarH) - cyl(THREAD.d2 / 2, NUT.y1 - NUT.y0)) * 8.8e-6;
  const screw = (cyl(THREAD.d2 / 2, SCREW.thread) + cyl(SCREW.headR, SCREW.headH) - 2 * cyl(SCREW.holeR, 2 * SCREW.headR) + cyl(SCREW.spigotR, SCREW.spigotH)) * 7.85e-6;
  const cap = (cyl(CAP.cupR, CAP.cupH) + cyl(CAP.ringR, CAP.ringH) - cyl(CAP.boreR, SCREW.spigotH)) * 7.85e-6;
  const lever = cyl(LEVER.r, LEVER.L) * 7.85e-6;
  return body + nut + screw + cap + lever;
}

export const assemblyNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез през оста', 'Section through the axis'), LT('Равнината минава през оста на винта и лоста. Винтът, лостът и малките винтове не се разрязват – по правило.', 'The plane passes through the axis of the screw and the lever. The screw, the lever and the small screws are not cut – by convention.')),
  height: N(LT(`H = ${Y.capTop}`, `H = ${Y.capTop}`), LT('Височината в най-ниско положение: колкото може да е най-ниската точка, под която се вкарва крикът.', 'The height at its lowest: as low as the lowest point the jack must go under.')),
  lift: N(LT(`Ход ${LIFT}`, `Lift ${LIFT}`), LT(`${LIFT} mm = ${comma(LIFT / THREAD.P, 0)} оборота по ${THREAD.P} mm. Ограничителната шайба спира винта при ${LIFT_STOP} mm – малко над номиналния ход.`, `${LIFT} mm = ${(LIFT / THREAD.P).toFixed(0)} turns of ${THREAD.P} mm. The stop washer stops the screw at ${LIFT_STOP} mm – a little beyond the rated lift.`)),
  base: N(LT(`Основа ø${2 * BODY.footR}`, `Base ø${2 * BODY.footR}`), LT('Широката основа държи крика изправен и разпределя товара върху пода.', 'The wide base keeps the jack upright and spreads the load over the floor.')),
  bodyH: N(LT(`Корпус ${BODY.top}`, `Body ${BODY.top}`), LT('Корпусът е кух до гайката: винтът слиза в него, затова височината му е по-голяма от хода.', 'The body is hollow up to the nut: the screw goes down into it, so it is taller than the lift.')),
  thread: N(LT(`Tr ${THREAD.d}×${THREAD.P}`, `Tr ${THREAD.d}×${THREAD.P}`), LT(`Трапецовидна резба ISO 2904, ъгъл 30°, една заходка. d₂ = ${THREAD.d2}, d₃ = ${THREAD.d3}. Самоспираща се: φ = ${comma(D0.phi, 2)}° < ρ′ = ${comma(D0.rho, 2)}°.`, `Trapezoidal thread ISO 2904, 30° angle, one start. d₂ = ${THREAD.d2}, d₃ = ${THREAD.d3}. Self-locking: φ = ${D0.phi.toFixed(2)}° < ρ′ = ${D0.rho.toFixed(2)}°.`)),
  nutFit: N(LT(`ø${2 * NUT.r} H7/r6`, `ø${2 * NUT.r} H7/r6`), LT('Сглобка с натяг: гайката се пресова и не може да се завърти от момента в резбата.', 'An interference fit: the nut is pressed in and the torque in the thread cannot turn it.')),
  nutH: N(LT(`H гайка = ${NUT.y1 - NUT.y0}`, `Nut H = ${NUT.y1 - NUT.y0}`), LT(`${NUT_Z} навивки по ${THREAD.P} mm. Изчислена от допустимото налягане ${P_NUT} MPa по фланковете: ${comma(D0.pNut, 1)} MPa.`, `${NUT_Z} threads of ${THREAD.P} mm. Worked out from the allowed pressure of ${P_NUT} MPa on the flanks: ${D0.pNut.toFixed(1)} MPa.`)),
  lever: N(LT(`Лост ø${2 * LEVER.r}`, `Lever ø${2 * LEVER.r}`), LT(`Ръката бута на ${LEVER.out} mm от оста. С ${LOAD / 1000} kN силата ѝ е ${comma(D0.hand, 0)} N.`, `The hand pushes ${LEVER.out} mm from the axis. With ${LOAD / 1000} kN its force is ${D0.hand.toFixed(0)} N.`)),
  phantom: N(LT('Горно положение', 'Top position'), LT('С тънка линия точка-тире: главата и капачката при пълен ход.', 'In a thin chain line: the head and the cap at full lift.')),
  pos1: N(LT('1 – Корпус', '1 – Body'), LT('EN-GJL-250, отлят, боядисан. Обработени са само основата, челото на главината и гнездото на гайката.', 'EN-GJL-250, cast, painted. Only the base, the face of the boss and the seat of the nut are machined.')),
  pos2: N(LT('2 – Гайка', '2 – Nut'), LT(`CuSn12, ${NUT.y1 - NUT.y0} mm, ${NUT_Z} навивки. Износва се първа и се сменя.`, `CuSn12, ${NUT.y1 - NUT.y0} mm, ${NUT_Z} threads. It wears first and is replaced.`)),
  pos3: N(LT(`3 – Стопорен винт M${SET_SCREW.d}`, `3 – Grub screw M${SET_SCREW.d}`), LT('ISO 4026, с плосък край. Пробива се след пресоването, по стика между корпуса и гайката.', 'ISO 4026, flat point. Drilled after pressing, across the joint of the body and the nut.')),
  pos4: N(LT('4 – Винт', '4 – Screw'), LT(`C45+N, Tr ${THREAD.d}×${THREAD.P}. Работен чертеж – лист 2.`, `C45+N, Tr ${THREAD.d}×${THREAD.P}. Detail drawing – sheet 2.`)),
  pos5: N(LT('5 – Ограничителна шайба', '5 – Stop washer'), LT(`S355, ø${2 * STOP.r} × ${STOP.t}. По-широка е от резбата на гайката.`, `S355, ø${2 * STOP.r} × ${STOP.t}. It is wider than the thread of the nut.`)),
  pos6: N(LT('6 – Винт M8×16', '6 – Screw M8×16'), LT('ISO 4762, 8.8, с фиксатор на резбата.', 'ISO 4762, 8.8, with thread locker.')),
  pos7: N(LT('7 – Капачка', '7 – Cap'), LT(`C45, закалена. Не се върти с винта; триенето на пръстена ѝ е ${comma(D0.Tcollar, 0)} N·m.`, `C45, hardened. It does not turn with the screw; the friction of its ring is ${D0.Tcollar.toFixed(0)} N·m.`)),
  pos8: N(LT(`8 – Стопорен винт M${CAP.screw.d}`, `8 – Grub screw M${CAP.screw.d}`), LT('ISO 4026, в канала на шийката, без да я стиска.', 'ISO 4026, in the groove of the spigot, without gripping it.')),
  pos9: N(LT('9 – Лост', '9 – Lever'), LT(`S235, ø${2 * LEVER.r} × ${LEVER.L}, гумен накрайник.`, `S235, ø${2 * LEVER.r} × ${LEVER.L}, a rubber knob.`)),
  pos10: N(LT('10 – Гресьорка', '10 – Grease nipple'), LT('M8×1, DIN 71412. През нея гресът стига до резбата на гайката, без да се разглобява крикът.', 'M8×1, DIN 71412. Through it the grease reaches the thread of the nut without taking the jack apart.')),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите отдолу нагоре, номерата – като на балончетата.', 'The items from the bottom up, numbered as the balloons.')),
  grease: N(LT('Смазване', 'Lubrication'), LT('Графитна грес по резбата и по челото под капачката. Сух винт: ръката бута с около една четвърт повече.', 'Graphite grease on the thread and on the face under the cap. A dry screw: the hand pushes about a quarter harder.')),
  press: N(LT('Пресоване', 'Pressing'), LT('Гайката се пресова с дорник по яката; отворът на стопорния винт се пробива след това.', 'The nut is pressed in with a mandrel on its collar; the hole of the grub screw is drilled after that.')),
  test: N(LT('Изпитване', 'Proof test'), LT(`С ${comma(1.25 * LOAD / 1000, 1)} kN (1,25 × номиналния товар) при пълен ход, 10 min: винтът не слиза и нищо не се деформира (ориентировъчно).`, `With ${(1.25 * LOAD / 1000).toFixed(1)} kN (1.25 × the rated load) at full lift, 10 min: the screw does not run down and nothing deforms (estimated practice).`)),
  rating: N(LT('Номинален товар', 'Rated load'), LT(`${LOAD / 1000} kN – по товара са изчислени гайката, винтът (якост и изкълчване) и лостът.`, `${LOAD / 1000} kN – the nut, the screw (strength and buckling) and the lever are worked out from it.`)),
  title: N(LT('Основен надпис', 'Title block'), LT('Сборен чертеж в мащаб 1:2, лист 1 от 3.', 'An assembly drawing at 1:2, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const k = 0.5;
  const x0 = 108;
  const y0 = 262;
  const X = (r: number): number => x0 + k * r;
  const Yy = (v: number): number => y0 - k * v;
  const P = (list: Pt[]): Pt[] => list.map(([r, v]) => [X(r), Yy(v)]);
  const mirror = (list: Pt[]): Pt[] => list.map(([r, v]) => [-r, v]);
  const cut = (poly: Pt[], hatch: string): string => path(pd(P(poly)), hatch) + polyline(P(poly), 'thick', true);
  const solid = (poly: Pt[]): string => `<path d="${pd(P(poly))}" style="fill:${PAPER}"/>` + polyline(P(poly), 'thick', true);
  const rect = (r0: number, r1: number, y1: number, y2: number): Pt[] => [[r0, y1], [r1, y1], [r1, y2], [r0, y2]];
  let sec = '';
  // 1 – the body, both halves.
  const body = bodySection();
  sec += cut(body, 'hatch') + cut(mirror(body), 'hatch');
  // 2 – the nut: cut up to the major diameter of the screw, which covers the nut thread.
  const rs = THREAD.d / 2;
  const nut: Pt[] = [[rs, NUT.y0], [NUT.r, NUT.y0], [NUT.r, NUT.y1 - NUT.collarH], [NUT.collarR, NUT.y1 - NUT.collarH], [NUT.collarR, NUT.y1], [rs, NUT.y1]];
  sec += cut(nut, 'hatch2') + cut(mirror(nut), 'hatch2');
  // 5 – the stop washer, cut; 6 – its screw, not cut.
  const w: Pt[] = rect(STOP.screw.d / 2 + 0.5, STOP.r, Y.screwFoot - STOP.t, Y.screwFoot);
  sec += cut(w, 'hatch3') + cut(mirror(w), 'hatch3');
  const z1 = Y.screwFoot - STOP.t;
  sec += solid([[-6.5, z1 - 8], [6.5, z1 - 8], [6.5, z1], [-6.5, z1]]) + polyline(P([[-3, z1 - 8], [-3, z1 - 4], [3, z1 - 4], [3, z1 - 8]]), 'hidden-line');
  // 4 – the screw, not cut: the thread (major line thick, minor thin), the run-out groove, the head with the cross hole,
  // the spigot.
  const r3 = THREAD.d3 / 2;
  const ch = rs - r3;
  const runout = Y.head0 - 5;
  const screwOut: Pt[] = [[-r3, Y.screwFoot], [r3, Y.screwFoot], [rs, Y.screwFoot + ch], [rs, runout], [r3 - 0.4, runout], [r3 - 0.4, Y.head0], [SCREW.headR, Y.head0], [SCREW.headR, Y.collar], [-SCREW.headR, Y.collar], [-SCREW.headR, Y.head0], [-r3 + 0.4, Y.head0], [-r3 + 0.4, runout], [-rs, runout], [-rs, Y.screwFoot + ch]];
  sec += solid(screwOut);
  for (const sg of [-1, 1]) sec += line(X(sg * r3), Yy(Y.screwFoot + ch), X(sg * r3), Yy(runout), 'thin');
  sec += line(X(-rs), Yy(runout), X(rs), Yy(runout), 'thick');
  sec += circle(X(0), Yy(Y.lever), k * SCREW.holeR, 'thick');
  // 9 – the lever through the cross hole (hidden inside the head), broken off to the right.
  const lr = LEVER.r;
  const xb = 115;
  sec += solid([[-50, Y.lever - lr], [-SCREW.headR, Y.lever - lr], [-SCREW.headR, Y.lever + lr], [-50, Y.lever + lr]]);
  sec += solid([[SCREW.headR, Y.lever - lr], [xb, Y.lever - lr], [xb, Y.lever + lr], [SCREW.headR, Y.lever + lr]]);
  for (const sg of [-1, 1]) sec += line(X(-SCREW.headR), Yy(Y.lever + sg * lr), X(SCREW.headR), Yy(Y.lever + sg * lr), 'hidden-line');
  sec += `<path class="thin" d="M${X(xb)} ${Yy(Y.lever + lr + 2)} C ${X(xb + 6)} ${Yy(Y.lever + 4)}, ${X(xb - 6)} ${Yy(Y.lever - 4)}, ${X(xb)} ${Yy(Y.lever - lr - 2)}" style="fill:none"/>`;
  // 7 – the cap, cut, round the spigot of the screw (not cut) with its groove; 8 – its grub screw, not cut.
  const cb = Y.collar + SCREW.spigotH + 1;
  const ct = Y.collar + CAP.ringH + CAP.cupH - 2;
  const capPoly: Pt[] = [[-CAP.boreR, Y.collar], [-CAP.ringR, Y.collar], [-CAP.ringR, Y.collar + CAP.ringH], [-CAP.cupR, Y.collar + CAP.ringH], [-CAP.cupR, ct], [CAP.cupR, ct], [CAP.cupR, Y.collar + CAP.ringH], [CAP.ringR, Y.collar + CAP.ringH], [CAP.ringR, Y.collar], [CAP.boreR, Y.collar], [CAP.boreR, cb], [-CAP.boreR, cb]];
  sec += cut(capPoly, 'hatch3');
  const g = Y.collar + SCREW.grooveY;
  sec += solid([[-SCREW.spigotR, Y.collar], [SCREW.spigotR, Y.collar], [SCREW.spigotR, g - 4], [SCREW.spigotR - 1.5, g - 3.5], [SCREW.spigotR - 1.5, g + 3.5], [SCREW.spigotR, g + 4], [SCREW.spigotR, cb - 1], [-SCREW.spigotR, cb - 1], [-SCREW.spigotR, g + 4], [-SCREW.spigotR + 1.5, g + 3.5], [-SCREW.spigotR + 1.5, g - 3.5], [-SCREW.spigotR, g - 4]]);
  const teeth: Pt[] = [];
  for (let i = 0; i <= 12; i++) teeth.push([-CAP.cupR + 2 + (i * (2 * CAP.cupR - 4)) / 12, ct + (i % 2 ? 2 : 0)]);
  sec += polyline(P(teeth), 'thin');
  sec += solid(rect(CAP.cupR + 0.3 - CAP.screw.L, CAP.cupR + 0.3, g - CAP.screw.d / 2, g + CAP.screw.d / 2));
  // 3 – the grub screw of the nut, not cut; 10 – the grease nipple.
  sec += solid(rect(BODY.coneR1 + 0.3 - SET_SCREW.L, BODY.coneR1 + 0.3, SET_SCREW.y - SET_SCREW.d / 2, SET_SCREW.y + SET_SCREW.d / 2));
  const yn = NUT.y0 + 46;
  sec += solid([[-BODY.coneR1, yn - 3.4], [-BODY.coneR1 - 5, yn - 3.4], [-BODY.coneR1 - 5, yn - 5], [-BODY.coneR1 - 9, yn - 5], [-BODY.coneR1 - 9, yn + 5], [-BODY.coneR1 - 5, yn + 5], [-BODY.coneR1 - 5, yn + 3.4], [-BODY.coneR1, yn + 3.4]]);
  sec += circle(X(-BODY.coneR1 - 12.5), Yy(yn), k * 2.6, 'thick') + line(X(-BODY.coneR1 - 9), Yy(yn), X(-BODY.coneR1 - 10), Yy(yn), 'thick');
  s += note('section', sec, { x: X(-BODY.footR), y: Yy(Y.capTop), w: k * 2 * BODY.footR, h: k * Y.capTop });
  // The head and the cap at full lift, in phantom.
  const up = (list: Pt[]): Pt[] => list.map(([r, v]) => [r, v + LIFT]);
  const ph = polyline(P(up([[-SCREW.headR, Y.head0], [SCREW.headR, Y.head0], [SCREW.headR, Y.collar], [-SCREW.headR, Y.collar]])), 'center', true) + polyline(P(up([[-CAP.ringR, Y.collar], [CAP.ringR, Y.collar], [CAP.ringR, Y.collar + CAP.ringH], [CAP.cupR, Y.collar + CAP.ringH], [CAP.cupR, Y.capTop], [-CAP.cupR, Y.capTop], [-CAP.cupR, Y.collar + CAP.ringH], [-CAP.ringR, Y.collar + CAP.ringH]])), 'center', true);
  s += note('phantom', ph, { x: X(-CAP.cupR), y: Yy(Y.capTop + LIFT), w: k * 2 * CAP.cupR, h: k * (Y.capTop - Y.head0) });
  s += line(x0, Yy(-6), x0, Yy(Y.capTop + LIFT + 6), 'center');
  s += line(X(-SCREW.holeR - 4), Yy(Y.lever), X(SCREW.holeR + 4), Yy(Y.lever), 'center');

  // Dimensions.
  const xl = X(-BODY.footR);
  s += vd(X(-CAP.cupR), Yy(Y.capTop), xl, Yy(0), xl - 14, String(Y.capTop), { note: 'height' });
  s += vd(X(-BODY.coneR1), Yy(BODY.top), xl, Yy(0), xl - 6, String(BODY.top), { note: 'bodyH', size: 3 });
  s += vd(X(CAP.cupR), Yy(Y.capTop), X(CAP.cupR), Yy(Y.capTop + LIFT), X(CAP.cupR) + 10, T(`ход ${LIFT}`, `lift ${LIFT}`), { note: 'lift', size: 3 });
  s += hd(X(-BODY.footR), Yy(0), X(BODY.footR), Yy(0), Yy(0) + 9, `ø${2 * BODY.footR}`, { note: 'base' });
  s += vd(X(NUT.collarR), Yy(NUT.y1), X(BODY.coneR1), Yy(NUT.y0), X(BODY.coneR1) + 7, String(NUT.y1 - NUT.y0), { note: 'nutH', size: 3 });
  const yt = 120;
  s += note('thread', line(X(rs), Yy(yt), X(BODY.footR) + 6, Yy(yt) - 12, 'thin') + text(X(BODY.footR) + 7, Yy(yt) - 12.5, `Tr ${THREAD.d}×${THREAD.P}`, { size: 3, anchor: 'start' }), { x: X(BODY.footR) + 5, y: Yy(yt) - 18, w: 28, h: 8 });
  s += note('nutFit', line(X(-NUT.r), Yy(NUT.y0 + 20), X(-BODY.coneR1) - 14, Yy(NUT.y0 + 100), 'thin') + text(X(-BODY.coneR1) - 15, Yy(NUT.y0 + 100) - 1, `ø${2 * NUT.r} H7/r6`, { size: 3, anchor: 'end' }), { x: X(-BODY.coneR1) - 45, y: Yy(NUT.y0 + 100) - 6, w: 32, h: 8 });
  s += note('lever', text(X(SCREW.headR) + 4, Yy(Y.lever - LEVER.r) + 5, `ø${2 * LEVER.r}, ${LEVER.out} ${T('до ръката', 'to the hand')}`, { size: 3, anchor: 'start' }), { x: X(SCREW.headR) + 3, y: Yy(Y.lever - LEVER.r) + 1, w: 44, h: 7 });

  // Balloons and the parts list.
  const bl = 24;
  const br = 196;
  s += balloon(1, X(-BODY.coneR0 + 10), Yy(60), bl, Yy(60));
  s += balloon(10, X(-BODY.coneR1 - 12), Yy(yn) + 1, bl, Yy(yn) - 4);
  s += balloon(5, X(-STOP.r + 4), Yy(Y.screwFoot - 2), bl, Yy(25));
  s += balloon(6, X(-4), Yy(z1 - 6), bl, Yy(5));
  s += balloon(2, X(NUT.collarR - 3), Yy(NUT.y1 - 4), br, Yy(NUT.y1 + 6));
  s += balloon(3, X(BODY.coneR1 - 2), Yy(SET_SCREW.y), br, Yy(SET_SCREW.y - 18));
  s += balloon(4, X(rs - 1), Yy(170), br, Yy(165));
  s += balloon(7, X(CAP.cupR - 3), Yy(ct - 6), br, Yy(Y.capTop + 20));
  s += balloon(8, X(CAP.cupR - 2), Yy(g), br, Yy(Y.capTop + 4));
  s += balloon(9, X(SCREW.headR + 30), Yy(Y.lever), br, Yy(Y.lever + 12));
  s += bomTable(230, 251, [
    { pos: 1, name: T('Корпус', 'Body'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Гайка', 'Nut'), qty: 1, spec: `CuSn12 – Tr ${THREAD.d}×${THREAD.P}` },
    { pos: 3, name: T('Стопорен винт', 'Grub screw'), qty: 1, spec: `ISO 4026 – M${SET_SCREW.d}×${SET_SCREW.L}` },
    { pos: 4, name: T('Винт', 'Screw'), qty: 1, spec: `C45+N – Tr ${THREAD.d}×${THREAD.P}` },
    { pos: 5, name: T('Ограничителна шайба', 'Stop washer'), qty: 1, spec: 'S355' },
    { pos: 6, name: T('Винт', 'Screw'), qty: 1, spec: `ISO 4762 – M${STOP.screw.d}×${STOP.screw.L} – 8.8` },
    { pos: 7, name: T('Капачка', 'Cap'), qty: 1, spec: T('C45, закалена', 'C45, hardened') },
    { pos: 8, name: T('Стопорен винт', 'Grub screw'), qty: 1, spec: `ISO 4026 – M${CAP.screw.d}×${CAP.screw.L}` },
    { pos: 9, name: T('Лост', 'Lever'), qty: 1, spec: `S235 – ø${2 * LEVER.r} × ${LEVER.L}` },
    { pos: 10, name: T('Гресьорка', 'Grease nipple'), qty: 1, spec: 'DIN 71412 – M8×1' },
  ]);
  s += notesBlock(230, 22, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Номинален товар ${LOAD / 1000} kN, ход ${LIFT} mm.`, `1. Rated load ${LOAD / 1000} kN, lift ${LIFT} mm.`), key: 'rating' },
    { t: T('2. Резбата и челото под капачката – графитна грес.', '2. The thread and the face under the cap – graphite grease.'), key: 'grease' },
    { t: T('3. Гайката – пресована с дорник; поз. 3 – пробита след пресоването.', '3. The nut pressed in with a mandrel; item 3 drilled after pressing.'), key: 'press' },
    { t: T(`4. Изпитване с ${comma(1.25 * LOAD / 1000, 1)} kN при пълен ход, 10 min.`, `4. Proof test with ${(1.25 * LOAD / 1000).toFixed(1)} kN at full lift, 10 min.`), key: 'test' },
  ], 170);
  s += text(X(-BODY.footR), Yy(Y.capTop + LIFT) + 4, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Винтов крик', 'Screw jack'),
    material: '—',
    scale: '1:2',
    number: 'MD-SJ-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T(`≈ ${comma(jackMass(), 1)} kg`, `≈ ${jackMass().toFixed(1)} kg`),
  });
  return s + sheetEnd();
}
