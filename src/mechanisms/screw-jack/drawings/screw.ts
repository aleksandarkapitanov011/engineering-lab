/**
 * Detail drawing of the screw (scale 1:1, lying along the sheet): the view with the thread, the run-out groove, the
 * head with its two cross holes, the spigot with the groove for the cap's grub screw and the tapped hole of the stop
 * washer, and a detail of the thread profile at 5:1. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { LIFT, NUT_H, SCREW, SCREW_STEEL, STOP, THREAD, Y } from '../params';

type Pt = [number, number];

export const screwNotes: Record<string, DrawingNote> = {
  view: N(LT('Изглед на винта', 'View of the screw'), LT('Винтът лежи по листа, главата вдясно. Външният диаметър на резбата – с дебела линия, вътрешният – с тънка.', 'The screw lies along the sheet, the head on the right. The major diameter of the thread in a thick line, the minor in a thin one.')),
  thread: N(LT(`Tr ${THREAD.d}×${THREAD.P}-7e`, `Tr ${THREAD.d}×${THREAD.P}-7e`), LT('Поле на допуска 7e за винта по ISO 2903: средният диаметър е малко под номиналния – остава хлабина за греса и топлинното разширение.', 'Tolerance class 7e for the screw to ISO 2903: the pitch diameter sits a little below nominal – it leaves room for the grease and for warming.')),
  threadL: N(LT('Дължина на резбата', 'Length of the thread'), LT(`Резбата трябва да е по-дълга от хода плюс височината на гайката: ${SCREW.thread - 5} mm срещу ${LIFT} + ${NUT_H}.`, `The thread must be longer than the lift plus the height of the nut: ${SCREW.thread - 5} mm against ${LIFT} + ${NUT_H}.`)),
  runout: N(LT('Канал за изход на резбата', 'Thread run-out groove'), LT(`Ножът спира в канала ø${comma(THREAD.d3 - 0.8, 1)} × 5 преди рамото на главата: последната навивка е пълна.`, `The tool stops in the groove ø${(THREAD.d3 - 0.8).toFixed(1)} × 5 before the shoulder of the head: the last thread is a full one.`)),
  head: N(LT(`Глава ø${2 * SCREW.headR}`, `Head ø${2 * SCREW.headR}`), LT('Челото ѝ отгоре носи пръстена на капачката: шлифовано, Ra 0,8. През двата кръстосани отвора минава лостът.', 'Its top face carries the ring of the cap: ground, Ra 0.8. The lever goes through the two cross holes.')),
  holes: N(LT(`2 × ø${2 * SCREW.holeR}`, `2 × ø${2 * SCREW.holeR}`), LT('Два отвора под 90°: лостът се премества от единия в другия, когато пред ръката има пречка.', 'Two holes at 90°: the lever is moved from one to the other when something is in the way of the hand.')),
  spigot: N(LT(`Шийка ø${2 * SCREW.spigotR} f7`, `Spigot ø${2 * SCREW.spigotR} f7`), LT('Капачката се върти свободно на нея: f7 дава хлабина към отвора H8 на капачката.', 'The cap turns freely on it: f7 gives clearance to the H8 bore of the cap.')),
  groove: N(LT('Канал за стопорния винт', 'Groove for the grub screw'), LT('По-широк от винта M6: върхът му стои в канала, без да допира.', 'Wider than the M6 screw: its point sits in the groove without touching.')),
  tapped: N(LT(`M${STOP.screw.d} × 18`, `M${STOP.screw.d} × 18`), LT('За винта на ограничителната шайба. Центърът на струга е в същия отвор.', 'For the screw of the stop washer. The lathe centre sits in the same hole.')),
  chamfer: N(LT('Фаска 45°', '45° chamfer'), LT('Фаската до вътрешния диаметър води винта в гайката при завиване.', 'The chamfer down to the minor diameter guides the screw into the nut.')),
  length: N(LT('Обща дължина', 'Overall length'), LT('От челото на края до върха на шийката.', 'From the end face to the top of the spigot.')),
  profile: N(LT('Профил на резбата', 'Thread profile'), LT(`ISO 2904: ъгъл 30°, H₁ = P/2 = ${THREAD.H1}, h₃ = P/2 + aᶜ = ${THREAD.h3}, aᶜ = ${THREAD.ac} – хлабина при върха и дъното.`, `ISO 2904: 30° angle, H₁ = P/2 = ${THREAD.H1}, h₃ = P/2 + aᶜ = ${THREAD.h3}, aᶜ = ${THREAD.ac} – clearance at the crest and the root.`)),
  d2: N(LT(`d₂ = ${THREAD.d2}`, `d₂ = ${THREAD.d2}`), LT('Средният диаметър: на него зъбът и празнината са равни (P/2). По него се смятат ъгълът на подема и моментът.', 'The pitch diameter: on it the tooth and the space are equal (P/2). The lead angle and the torque are worked out on it.')),
  rough: N(LT('Грапавост', 'Roughness'), LT('Фланковете на резбата Ra 1,6 – по-гладки фланкове износват по-малко бронза. Останалото Ra 6,3.', 'The flanks of the thread Ra 1.6 – smoother flanks wear the bronze less. The rest Ra 6.3.')),
  heat: N(LT('Материал', 'Material'), LT(`C45+N (нормализирана), Re = ${SCREW_STEEL.Re} MPa. Не се закалява: резбата се нарязва или навалява след нормализацията.`, `C45+N (normalised), Re = ${SCREW_STEEL.Re} MPa. It is not hardened: the thread is cut or rolled after normalising.`)),
  title: N(LT('Основен надпис', 'Title block'), LT('Работен чертеж в мащаб 1:1, лист 2 от 3.', 'A detail drawing at 1:1, sheet 2 of 3.')),
};

export function screwSvg(): string {
  let s = sheetStart() + moreHatches();
  const z0 = Y.screwFoot;
  const xa = 40;
  const ya = 96;
  // The screw lies along x: the foot on the left; r is up.
  const X = (z: number): number => xa + (z - z0);
  const R = (r: number): number => ya - r;
  const P = (list: Pt[]): Pt[] => list.map(([z, r]) => [X(z), R(r)]);
  const both = (list: Pt[]): Pt[] => [...list, ...[...list].reverse().map(([z, r]): Pt => [z, -r])];
  const rs = THREAD.d / 2;
  const r3 = THREAD.d3 / 2;
  const ch = rs - r3;
  const runout = Y.head0 - 5;
  const top = Y.collar;
  const end = top + SCREW.spigotH;
  const g = top + SCREW.grooveY;
  const sr = SCREW.spigotR;
  const outline: Pt[] = [
    [z0, r3],
    [z0 + ch, rs],
    [runout, rs],
    [runout, r3 - 0.4],
    [Y.head0, r3 - 0.4],
    [Y.head0, SCREW.headR - 1.5],
    [Y.head0 + 1.5, SCREW.headR],
    [top - 1.5, SCREW.headR],
    [top, SCREW.headR - 1.5],
    [top, sr],
    [g - 4, sr],
    [g - 3.5, sr - 1.5],
    [g + 3.5, sr - 1.5],
    [g + 4, sr],
    [end - 1, sr],
    [end, sr - 1],
  ];
  let v = polyline(P(both(outline)), 'thick', true);
  for (const sg of [-1, 1]) v += line(X(z0 + ch), R(sg * r3), X(runout), R(sg * r3), 'thin');
  v += line(X(z0 + ch), R(rs), X(z0 + ch), R(-rs), 'thin') + line(X(runout), R(rs), X(runout), R(-rs), 'thick');
  for (const z of [top, Y.head0 + 1.5, top - 1.5]) v += line(X(z), R(SCREW.headR - (z === top ? 1.5 : 0)), X(z), R(-SCREW.headR + (z === top ? 1.5 : 0)), 'thin');
  // The two cross holes: one seen end on (a circle), one across the view (hidden).
  const zh = Y.lever;
  v += circle(X(zh), R(0), SCREW.holeR, 'thick');
  for (const sg of [-1, 1]) v += line(X(zh + sg * SCREW.holeR), R(SCREW.headR), X(zh + sg * SCREW.holeR), R(-SCREW.headR), 'hidden-line');
  // The tapped hole in the end, hidden.
  const tr = STOP.screw.d / 2;
  v += polyline(P([[z0, tr * 0.85], [z0 + 18, tr * 0.85], [z0 + 21, 0], [z0 + 18, -tr * 0.85], [z0, -tr * 0.85]]), 'hidden-line') + line(X(z0), R(tr), X(z0 + 15), R(tr), 'hidden-line') + line(X(z0), R(-tr), X(z0 + 15), R(-tr), 'hidden-line');
  s += note('view', v, { x: X(z0), y: R(SCREW.headR), w: end - z0, h: 2 * SCREW.headR });
  s += line(X(z0) - 6, R(0), X(end) + 6, R(0), 'center') + line(X(zh), R(SCREW.headR + 4), X(zh), R(-SCREW.headR - 4), 'center');

  // Dimensions.
  s += hd(X(z0), R(-r3), X(end), R(-sr + 1), R(-SCREW.headR) + 22, String(end - z0), { note: 'length' });
  s += hd(X(z0), R(-rs), X(runout), R(-rs), R(-SCREW.headR) + 12, String(runout - z0), { note: 'threadL', size: 3 });
  s += hd(X(runout), R(-r3), X(Y.head0), R(-r3), R(-SCREW.headR) + 12, '5', { note: 'runout', size: 3, outside: true });
  s += hd(X(Y.head0), R(-SCREW.headR), X(top), R(-SCREW.headR), R(-SCREW.headR) + 6, String(SCREW.headH), { size: 3 });
  s += hd(X(Y.head0), R(SCREW.headR), X(zh), R(SCREW.holeR), R(SCREW.headR) - 8, String(SCREW.holeY), { size: 3 });
  s += hd(X(top), R(-SCREW.headR + 1.5), X(g), R(-sr), R(-SCREW.headR) + 6, String(SCREW.grooveY), { size: 3, note: 'groove', outside: true });
  s += hd(X(g - 4), R(-sr), X(g + 4), R(-sr), R(-SCREW.headR) + 12, '8', { size: 3, note: 'groove', outside: true });
  s += vd(X(top) + 1, R(SCREW.headR), X(top) + 1, R(-SCREW.headR), X(top) - 10, `ø${2 * SCREW.headR}`, { note: 'head', size: 3 });
  s += vd(X(end), R(sr), X(end), R(-sr), X(end) + 10, `ø${2 * sr} f7`, { note: 'spigot', size: 3 });
  s += vd(X(g), R(sr - 1.5), X(g), R(-sr + 1.5), X(end) + 26, `ø${2 * (sr - 1.5)}`, { note: 'groove', size: 3 });
  s += vd(X(runout) - 2, R(r3 - 0.4), X(runout) - 2, R(-r3 + 0.4), X(Y.head0) - 8, `ø${comma(THREAD.d3 - 0.8, 1)}`, { note: 'runout', size: 3 });
  s += note('thread', line(X(150), R(rs), X(170), R(rs) - 16, 'thin') + text(X(171), R(rs) - 16.5, `Tr ${THREAD.d}×${THREAD.P}-7e`, { size: 3.4, anchor: 'start' }), { x: X(170), y: R(rs) - 22, w: 34, h: 8 });
  s += note('holes', line(X(zh) - SCREW.holeR * 0.7, R(SCREW.holeR * 0.7), X(Y.head0) - 6, R(SCREW.headR) - 14, 'thin') + text(X(Y.head0) - 7, R(SCREW.headR) - 14.5, `2 × ø${2 * SCREW.holeR}`, { size: 3, anchor: 'end' }), { x: X(Y.head0) - 30, y: R(SCREW.headR) - 20, w: 24, h: 8 });
  s += note('tapped', line(X(z0 + 8), R(tr * 0.85), X(z0) - 2, R(SCREW.headR) - 4, 'thin') + text(X(z0) - 3, R(SCREW.headR) - 4.5, `M${STOP.screw.d} × 18`, { size: 3, anchor: 'end' }), { x: X(z0) - 24, y: R(SCREW.headR) - 10, w: 24, h: 8 });
  s += note('chamfer', line(X(z0 + ch / 2), R(-(r3 + rs) / 2), X(z0) - 2, R(-SCREW.headR) + 2, 'thin') + text(X(z0) - 3, R(-SCREW.headR) + 1.5, `${comma(ch, 1)} × 45°`, { size: 3, anchor: 'end' }), { x: X(z0) - 22, y: R(-SCREW.headR) - 4, w: 22, h: 8 });
  s += roughness(X(110), R(rs), '1,6', 'rough');
  s += roughness(X(top) + 3, R(SCREW.headR) + 2, '0,8', 'head');
  s += text(X(z0) + 5, R(SCREW.headR) - 26, T('Ra 6,3 (останалото)', 'Ra 6.3 (the rest)'), { size: 3, anchor: 'start' });

  // Detail of the thread profile, 5:1: two pitches of the screw over the root line.
  const m = 5;
  const dx = 70;
  const dy = 222;
  const ta = Math.tan(Math.PI / 12);
  const half = THREAD.P / 4;
  const hT = half - (rs - THREAD.d2 / 2) * ta;
  const hR = half + (THREAD.d2 / 2 - r3) * ta;
  const Q = (z: number, r: number): Pt => [dx + m * z, dy - m * (r - r3)];
  const prof: Pt[] = [Q(-hR - 1.2, r3)];
  for (let k = 0; k < 3; k++) {
    const c = k * THREAD.P;
    prof.push(Q(c - hR, r3), Q(c - hT, rs), Q(c + hT, rs), Q(c + hR, r3));
  }
  prof.push(Q(2 * THREAD.P + hR + 1.2, r3));
  let d = path(pd([...prof, Q(2 * THREAD.P + hR + 1.2, r3 - 2), Q(-hR - 1.2, r3 - 2)]), 'hatch') + polyline(prof, 'thick');
  d += line(...Q(-hR - 2, THREAD.d2 / 2), ...Q(2 * THREAD.P + hR + 2, THREAD.d2 / 2), 'center');
  s += note('profile', d, { x: dx + m * (-hR - 1.2), y: dy - m * ch, w: m * (2 * THREAD.P + 2 * hR + 2.4), h: m * ch + 10 });
  const [pa, pb] = [Q(0, rs), Q(THREAD.P, rs)];
  s += hd(pa[0], pa[1], pb[0], pb[1], pa[1] - 10, `P = ${THREAD.P}`, { size: 3 });
  const [ra, rb] = [Q(2 * THREAD.P + hR, r3), Q(2 * THREAD.P + hT, rs)];
  s += vd(ra[0], ra[1], rb[0], rb[1], ra[0] + 22, `h₃ = ${THREAD.h3}`, { size: 3, note: 'profile' });
  s += note('d2', text(...Q(-hR - 2, THREAD.d2 / 2 + 0.3), `d₂ = ${THREAD.d2}`, { size: 3, anchor: 'end' }), { x: dx + m * (-hR - 2) - 22, y: Q(0, THREAD.d2 / 2)[1] - 6, w: 22, h: 8 });
  // The 30° between the flanks of the middle tooth.
  const c = THREAD.P;
  const apex: Pt = Q(c, rs + (hT / ta));
  s += polyline([Q(c - hT, rs), apex, Q(c + hT, rs)], 'thin') + text(apex[0], apex[1] - 2, '30°', { size: 3 });
  s += text(dx + m * THREAD.P, dy + 18, T('Детайл на профила 5:1', 'Detail of the profile 5:1'), { size: 3.4, cls: 'label' });

  s += notesBlock(230, 180, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Материал C45+N, Re ≥ ${SCREW_STEEL.Re} MPa.`, `1. Material C45+N, Re ≥ ${SCREW_STEEL.Re} MPa.`), key: 'heat' },
    { t: T('2. Фланкове Ra 1,6; челото на главата Ra 0,8.', '2. Flanks Ra 1.6; the face of the head Ra 0.8.'), key: 'rough' },
    { t: T('3. Неуказани фаски 1 × 45°.', '3. Chamfers not shown 1 × 45°.') },
  ], 170);
  s += text(X(z0) + 2, 30, T('Винт', 'Screw'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Винт Tr 32×6', 'Screw Tr 32×6'),
    material: 'C45+N',
    scale: '1:1',
    number: 'MD-SJ-004',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: '—',
  });
  return s + sheetEnd();
}
