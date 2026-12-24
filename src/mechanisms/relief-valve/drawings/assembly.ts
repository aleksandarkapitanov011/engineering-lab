/**
 * Assembly drawing of the relief valve (scale 1:1): a lengthwise section through the axis and the tank port, with the
 * parts list. The screw is not cut (a section never cuts screws lengthwise); the wire of the spring shows as small
 * blackened circles. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { BLOCK, DE, LOCK_NUT, PLATE, R, SCREW, SEAT, SPRING, V0, WIRE, Y, plateTop, springTop } from '../params';

export const assemblyNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез през оста и отвора T', 'Section through the axis and the port T'), LT('Равнината минава през оста на клапана и отвора към резервоара. Винтът не се разрязва надлъжно – по правило.', 'The plane passes through the axis of the valve and the port to the tank. The screw is not cut lengthwise – by convention.')),
  seat: N(LT(`Седло ø${SEAT.d}`, `Seat ø${SEAT.d}`), LT(`Острият ръб на отвора ø${SEAT.d} е седлото. Площта A = ${comma(V0.F1 / V0.pSet, 2)} mm² решава настройката заедно с пружината.`, `The sharp edge of the ø${SEAT.d} bore is the seat. Its area A = ${(V0.F1 / V0.pSet).toFixed(2)} mm² decides the setting together with the spring.`)),
  pPort: N(LT('Вход P', 'Inlet P'), LT('Отдолу, от напорната линия на помпата. Маслото стига до седлото през пробития канал ø10.', 'From underneath, from the pressure line of the pump. The oil reaches the seat through the ø10 drilling.')),
  tPort: N(LT('Изход T', 'Outlet T'), LT('Встрани, към резервоара. В камерата налягането е почти нула – затова уплътнението на капака е леко.', 'On the side, to the tank. In the chamber the pressure is nearly zero – that is why the seal of the bonnet is light.')),
  L1: N(LT(`L₁ = ${comma(V0.L1, 1)}`, `L₁ = ${V0.L1.toFixed(1)}`), LT(`Работната дължина на пружината при ${V0.cfg.setBar} bar: L₀ − F₁/R = ${SPRING.L0} − ${comma(V0.s1, 1)}.`, `The working length of the spring at ${V0.cfg.setBar} bar: L₀ − F₁/R = ${SPRING.L0} − ${V0.s1.toFixed(1)}.`)),
  De: N(LT(`Пружина ø${DE} в отвор ø${2 * R.bonnetBore}`, `Spring ø${DE} in a ø${2 * R.bonnetBore} bore`), LT('При натиск навивките се разширяват леко; хлабината в капака трябва да остане, иначе пружината търка.', 'Under load the coils grow a little wider; the clearance in the bonnet must stay, otherwise the spring rubs.')),
  bonnetThread: N(LT('M36×1,5', 'M36×1.5'), LT('Резбата на капака в блока. Затяга се с ключ 41 до уплътнението, с развит регулиращ винт.', 'The thread of the bonnet in the block. Tightened with a 41 spanner onto the seal, the adjusting screw backed off.')),
  screwThread: N(LT(`M${SCREW.d}×${comma(SCREW.pitch, 1)}`, `M${SCREW.d}×${SCREW.pitch}`), LT(`Ситна резба: един оборот = ${SCREW.pitch} mm = ${comma(V0.barPerTurn, 1)} bar. Ситната резба дава точна настройка и се самозаклинва по-добре.`, `A fine thread: one turn = ${SCREW.pitch} mm = ${V0.barPerTurn.toFixed(1)} bar. A fine thread gives a fine setting and locks itself better.`)),
  height: N(LT('Обща височина', 'Overall height'), LT('С винта на настройката от модела. При по-ниска настройка винтът стърчи повече.', 'With the screw at the setting of the model. At a lower setting the screw stands out further.')),
  block: N(LT(`Блок ${BLOCK.w} × ${BLOCK.w}`, `Block ${BLOCK.w} × ${BLOCK.w}`), LT(`Четирите отвора ø${2 * BLOCK.holeR} (в пунктир) са за болтовете M8 към агрегата.`, `The four ø${2 * BLOCK.holeR} holes (dashed) take the M8 bolts to the power unit.`)),
  pos1: N(LT('1 – Корпус (блок)', '1 – Valve block'), LT('Стомана C45, фосфатиран. Седлото е част от блока: острият ръб се прави след термообработка.', 'Steel C45, phosphated. The seat is part of the block: its sharp edge is made after heat treatment.')),
  pos2: N(LT('2 – Конус', '2 – Poppet'), LT('100Cr6, закален 60 HRC, конус 90° шлифован. Твърдият конус отпечатва седлото равномерно.', '100Cr6, hardened 60 HRC, the 90° cone ground. The hard cone prints the seat evenly.')),
  pos3: N(LT('3 – Пружина', '3 – Spring'), LT(`Тел EN 10270-1 – ${WIRE.grade} ø${WIRE.d}, ${SPRING.nTotal} навивки, L₀ = ${SPRING.L0}. Работен чертеж – лист 2.`, `Wire EN 10270-1 – ${WIRE.grade} ø${WIRE.d}, ${SPRING.nTotal} coils, L₀ = ${SPRING.L0}. Detail drawing – sheet 2.`)),
  pos4: N(LT('4 – Горна шайба', '4 – Upper plate'), LT(`C45, ø${2 * PLATE.r}, водена в отвора ø${2 * R.bonnetBore} на капака.`, `C45, ø${2 * PLATE.r}, guided in the ø${2 * R.bonnetBore} bore of the bonnet.`)),
  pos5: N(LT('5 – Уплътнителен пръстен', '5 – Sealing ring'), LT('Мед, отгрята. При всяко развиване на капака се сменя – смачканият пръстен не уплътнява втори път.', 'Annealed copper. It is replaced every time the bonnet is undone – a crushed ring does not seal twice.')),
  pos6: N(LT('6 – Капак', '6 – Bonnet'), LT('C45, поцинкован. Носи пружината и регулиращия винт.', 'C45, zinc plated. Houses the spring and the adjusting screw.')),
  pos7: N(LT('7 – Регулиращ винт', '7 – Adjusting screw'), LT(`M${SCREW.d}×${comma(SCREW.pitch, 1)} × ${SCREW.length}, 10.9, с вътрешен шестостен ${SCREW.socket}.`, `M${SCREW.d}×${SCREW.pitch} × ${SCREW.length}, 10.9, with an ${SCREW.socket} mm hexagon socket.`)),
  pos8: N(LT('8 – Контрагайка', '8 – Lock nut'), LT(`Ниска гайка M${SCREW.d}×${comma(SCREW.pitch, 1)} (ISO 8675), ключ ${LOCK_NUT.af}, клас 8.`, `Thin nut M${SCREW.d}×${SCREW.pitch} (ISO 8675), ${LOCK_NUT.af} across flats, class 8.`)),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите отдолу нагоре, номерата – като на балончетата.', 'The items from the bottom up, numbered as the balloons.')),
  setNote: N(LT('Настройка', 'Setting'), LT(`На стенд с манометър: ${V0.cfg.setBar} bar при отваряне, проверка на плътността при 90 % от настройката.`, `On a bench with a gauge: ${V0.cfg.setBar} bar at opening, tightness checked at 90 % of the setting.`)),
  torque: N(LT('Моменти на затягане', 'Tightening torques'), LT('Капак M36×1,5 – 120 N·m; контрагайка – 40 N·m при задържан винт (ориентировъчни стойности).', 'Bonnet M36×1.5 – 120 N·m; lock nut – 40 N·m with the screw held (estimated values).')),
  clean: N(LT('Чистота', 'Cleanliness'), LT('Хидравличните детайли се мият и сглобяват омаслени; една песъчинка на седлото и клапанът капе.', 'Hydraulic parts are washed and assembled oiled; one grain of sand on the seat and the valve drips.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сборен чертеж в мащаб 1:1, лист 1 от 3.', 'An assembly drawing at 1:1, sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const x0 = 96;
  const y0 = 196; // y = 0 (the seat edge) on the sheet
  const X = (r: number): number => x0 + r;
  const Yy = (v: number): number => y0 - v;
  const P = (list: [number, number][]): [number, number][] => list.map(([r, v]) => [X(r), Yy(v)]);
  const mirror = (list: [number, number][]): [number, number][] => list.map(([r, v]) => [-r, v]);
  const h = BLOCK.w / 2;
  let sec = '';
  // The block: the left half and the right half with the tank port.
  const leftBlock: [number, number][] = [[-h, Y.bodyBottom], [-R.pPort, Y.bodyBottom], [-R.pPort, Y.pPortTop], [-R.drill, Y.pPortTop], [-R.drill, Y.drillTop], [-R.seat, Y.drillTop], [-R.seat, Y.seat], [-R.chamber, Y.seat], [-R.chamber, Y.threadBottom], [-R.thread, Y.threadBottom], [-R.thread, Y.bodyTop], [-h, Y.bodyTop]];
  const rightLow: [number, number][] = [[R.pPort, Y.bodyBottom], [h, Y.bodyBottom], [h, Y.tPort - R.tPort], [R.chamber, Y.tPort - R.tPort], [R.chamber, Y.seat], [R.seat, Y.seat], [R.seat, Y.drillTop], [R.drill, Y.drillTop], [R.drill, Y.pPortTop], [R.pPort, Y.pPortTop]];
  const rightHigh: [number, number][] = [[R.thread, Y.threadBottom], [h, Y.threadBottom], [h, Y.bodyTop], [R.thread, Y.bodyTop]];
  for (const poly of [leftBlock, rightLow, rightHigh]) sec += path(pd(P(poly)), 'hatch') + polyline(P(poly), 'thick', true);
  // The through holes behind the plane, dashed.
  for (const xh of [-BLOCK.holeAt, BLOCK.holeAt]) for (const e of [-BLOCK.holeR, BLOCK.holeR]) sec += line(X(xh + e), Yy(Y.bodyBottom), X(xh + e), Yy(Y.bodyTop), 'hidden-line');
  // The sealing ring, blackened.
  for (const sgn of [-1, 1]) sec += `<rect x="${X(sgn > 0 ? R.sealIn : -R.sealOut)}" y="${Yy(Y.sealTop)}" width="${R.sealOut - R.sealIn}" height="${Y.sealTop - Y.bodyTop}" style="fill:#1d232b"/>`;
  // The bonnet.
  const af = R.bonnetAf / 2;
  const ro = R.thread - 0.2;
  const bonnet: [number, number][] = [[R.bonnetBore, Y.threadBottom], [ro, Y.threadBottom], [ro, Y.sealTop], [af, Y.sealTop], [af, Y.hexTop], [R.bonnet, Y.hexTop], [R.bonnet, Y.bonnetTop], [R.screw, Y.bonnetTop], [R.screw, Y.boreTop], [R.bonnetBore, Y.boreTop]];
  for (const poly of [bonnet, mirror(bonnet)]) sec += path(pd(P(poly)), 'hatch2') + polyline(P(poly), 'thick', true);
  // The poppet and the upper plate, cut through the axis.
  const poppet: [number, number][] = [[-R.coneTip, Y.poppetTip], [R.coneTip, Y.poppetTip], [R.cone, Y.coneTop], [R.cone, Y.collar0], [R.collar, Y.collar0], [R.collar, Y.collar1], [R.spigot, Y.collar1], [R.spigot, Y.spigotTop], [-R.spigot, Y.spigotTop], [-R.spigot, Y.collar1], [-R.collar, Y.collar1], [-R.collar, Y.collar0], [-R.cone, Y.collar0], [-R.cone, Y.coneTop]];
  sec += path(pd(P(poppet)), 'hatch3') + polyline(P(poppet), 'thick', true);
  const st = springTop();
  const pt = plateTop();
  const plate: [number, number][] = [[-R.spigot, st - PLATE.spigot], [R.spigot, st - PLATE.spigot], [R.spigot, st], [PLATE.r, st], [PLATE.r, pt], [-PLATE.r, pt], [-PLATE.r, st], [-R.spigot, st]];
  sec += path(pd(P(plate)), 'hatch3') + polyline(P(plate), 'thick', true);
  // The wire of the spring where the plane cuts it: on the right at whole turns, on the left at half turns.
  const n = SPRING.nActive;
  const d = SPRING.d;
  const pa = (V0.L1 - 2 * d) / n;
  const hOf = (t: number): number => (t <= 1 ? d * t : t <= 1 + n ? d + pa * (t - 1) : d + pa * n + d * (t - 1 - n));
  const total = SPRING.nTotal ?? n + 2;
  for (let k = 1; k < 2 * total; k++) {
    const t = k / 2;
    const yv = Y.collar1 + Math.min(V0.L1 - d / 2, Math.max(d / 2, hOf(t)));
    sec += `<circle cx="${X((k % 2 ? -1 : 1) * (SPRING.D / 2))}" cy="${Yy(yv)}" r="${d / 2}" style="fill:#1d232b"/>`;
  }
  // The adjusting screw, not cut: its outline, the thread root and the socket.
  const sTop = pt + SCREW.length;
  sec += polyline(P([[-R.screw, pt], [R.screw, pt], [R.screw, sTop - 0.8], [R.screw - 0.8, sTop], [-R.screw + 0.8, sTop], [-R.screw, sTop - 0.8]]), 'thick', true);
  sec += line(X(-R.screw + 0.9), Yy(pt), X(-R.screw + 0.9), Yy(sTop - 6), 'thin') + line(X(R.screw - 0.9), Yy(pt), X(R.screw - 0.9), Yy(sTop - 6), 'thin');
  sec += polyline(P([[-SCREW.socket / 2, sTop], [-SCREW.socket / 2, sTop - 6], [SCREW.socket / 2, sTop - 6], [SCREW.socket / 2, sTop]]), 'hidden-line');
  // The lock nut, cut.
  const nut: [number, number][] = [[R.screw, Y.bonnetTop], [LOCK_NUT.af / 2, Y.bonnetTop], [LOCK_NUT.af / 2, Y.bonnetTop + LOCK_NUT.h], [R.screw, Y.bonnetTop + LOCK_NUT.h]];
  for (const poly of [nut, mirror(nut)]) sec += path(pd(P(poly)), 'hatch') + polyline(P(poly), 'thick', true);
  s += note('section', sec, { x: X(-h), y: Yy(sTop), w: 2 * h, h: sTop - Y.bodyBottom });
  s += line(x0, Yy(Y.bodyBottom - 6), x0, Yy(sTop + 6), 'center');
  s += line(X(h - 6), Yy(Y.tPort), X(h + 8), Yy(Y.tPort), 'center');

  // Dimensions.
  s += vd(X(-h), Yy(Y.bodyBottom), X(-h), Yy(sTop), X(-h) - 18, comma(sTop - Y.bodyBottom, 1), { note: 'height' });
  s += vd(X(-h), Yy(Y.bodyBottom), X(-h), Yy(Y.bodyTop), X(-h) - 8, String(Y.bodyTop - Y.bodyBottom), { size: 3 });
  s += hd(X(-h), Yy(Y.bodyBottom), X(h), Yy(Y.bodyBottom), Yy(Y.bodyBottom) + 9, String(BLOCK.w), { note: 'block' });
  s += hd(X(-R.seat), Yy(Y.drillTop + 2), X(R.seat), Yy(Y.drillTop + 2), Yy(Y.bodyBottom) + 18, `ø${SEAT.d}`, { note: 'seat', size: 3 });
  s += vd(X(R.bonnet), Yy(Y.collar1), X(R.bonnet), Yy(st), X(R.bonnet) + 12, `L₁ = ${comma(V0.L1, 1)}`, { note: 'L1', size: 3 });
  const yDe = 40;
  s += note('De', line(X(-SPRING.D / 2 - 2), Yy(yDe), X(-R.bonnet) - 10, Yy(yDe) - 8, 'thin') + text(X(-R.bonnet) - 11, Yy(yDe) - 8.5, `ø${DE}`, { size: 3, anchor: 'end' }), { x: X(-R.bonnet) - 24, y: Yy(yDe) - 14, w: 24, h: 10 });
  s += note('pPort', text(x0 + 2, Yy(Y.bodyBottom) + 5, 'P', { size: 4.4, anchor: 'start' }), { x: x0 - 2, y: Yy(Y.bodyBottom), w: 10, h: 7 });
  s += note('tPort', text(X(h) + 10, Yy(Y.tPort) + 1.5, 'T', { size: 4.4, anchor: 'start' }), { x: X(h) + 8, y: Yy(Y.tPort) - 5, w: 10, h: 8 });
  s += note('bonnetThread', text(X(-R.thread) - 13, Yy(Y.threadBottom + 6), 'M36×1,5', { size: 3, anchor: 'end' }) + line(X(-R.thread) - 12, Yy(Y.threadBottom + 6) - 1, X(-R.thread), Yy(Y.threadBottom + 6), 'thin'), { x: X(-R.thread) - 32, y: Yy(Y.threadBottom + 6) - 5, w: 32, h: 7 });
  s += note('screwThread', text(X(R.screw) + 22, Yy(sTop - 10), `M${SCREW.d}×${comma(SCREW.pitch, 1)}`, { size: 3, anchor: 'start' }) + line(X(R.screw) + 21, Yy(sTop - 10) - 1, X(R.screw), Yy(sTop - 12), 'thin'), { x: X(R.screw) + 2, y: Yy(sTop - 10) - 5, w: 42, h: 7 });

  // Balloons and the parts list.
  const bx = X(h) + 34;
  s += balloon(1, X(h - 3), Yy(-20), bx, Yy(-20));
  s += balloon(2, X(R.collar - 3), Yy(5.5), bx, Yy(4) - 14);
  s += balloon(3, X(SPRING.D / 2 + 1), Yy(30), bx, Yy(30));
  s += balloon(4, X(PLATE.r - 2), Yy(pt - 1), bx, Yy(pt));
  s += balloon(5, X(R.sealOut - 1), Yy(Y.bodyTop + 0.7), bx, Yy(Y.bodyTop) + 2);
  s += balloon(6, X(R.bonnet - 1), Yy(70), bx, Yy(76));
  s += balloon(7, X(R.screw - 2), Yy(sTop - 3), bx, Yy(sTop - 3));
  s += balloon(8, X(LOCK_NUT.af / 2 - 1), Yy(Y.bonnetTop + 4), bx, Yy(Y.bonnetTop + 8));
  s += bomTable(230, 251, [
    { pos: 1, name: T('Корпус (блок)', 'Valve block'), qty: 1, spec: 'C45' },
    { pos: 2, name: T('Конус', 'Poppet'), qty: 1, spec: '100Cr6, 60 HRC' },
    { pos: 3, name: T('Пружина', 'Spring'), qty: 1, spec: `EN 10270-1 – ${WIRE.grade} ø${WIRE.d}` },
    { pos: 4, name: T('Горна шайба', 'Upper plate'), qty: 1, spec: 'C45' },
    { pos: 5, name: T('Уплътнителен пръстен', 'Sealing ring'), qty: 1, spec: T('мед', 'copper') },
    { pos: 6, name: T('Капак', 'Bonnet'), qty: 1, spec: 'C45' },
    { pos: 7, name: T('Регулиращ винт', 'Adjusting screw'), qty: 1, spec: `M${SCREW.d}×${comma(SCREW.pitch, 1)} × ${SCREW.length} – 10.9` },
    { pos: 8, name: T('Контрагайка', 'Lock nut'), qty: 1, spec: `ISO 8675 – M${SCREW.d}×${comma(SCREW.pitch, 1)}` },
  ]);
  s += notesBlock(230, 30, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Настройка ${V0.cfg.setBar} bar на стенд с манометър.`, `1. Setting ${V0.cfg.setBar} bar on a bench with a gauge.`), key: 'setNote' },
    { t: T('2. Капак 120 N·m, контрагайка 40 N·m.', '2. Bonnet 120 N·m, lock nut 40 N·m.'), key: 'torque' },
    { t: T('3. Детайлите – измити и омаслени.', '3. The parts washed and oiled.'), key: 'clean' },
  ], 170);
  s += text(x0, Yy(sTop) - 14, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label' });
  s += circle(X(0), Yy(0), 0.6, 'thin');
  s += titleBlock(410, 287, {
    name: T('Предпазен клапан', 'Relief valve'),
    material: '—',
    scale: '1:1',
    number: 'MD-RV-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T('1,7 kg', '1.7 kg'),
  });
  return s + sheetEnd();
}
