/**
 * Assembly drawing of the splined joint (scale 1:1): section A–A in the vertical plane through the splined shaft –
 * the wall with its bearing, the sliding gear, the fork and the end washer cut, the shaft, the rail and the screw not
 * cut (ISO 128-50); the gear in neutral drawn as a hidden outline – and the cross-section B–B through the collar at
 * 2:1, where the eight splines, the centring on d and the gap at the major diameter can be seen. The output shaft
 * and its gear lie behind the plane of the section (parts list only). Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { breakLine } from '../../../ui/gdt';
import { balloon, bomTable, comma, hd, LT, moreHatches, N, notesBlock, PAPER, pd, T, vd } from '../../common/drafting';
import { A, BEARING, COLLAR, FORK, GEAR1, GEAR2, HUB_L, HUB_Z, J0, RAIL, SHOULDER_D, SPLINE, TOL, TRAVEL, WALL, WASHER, Z } from '../params';

type Pt = [number, number];
const nb = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const cyl = (r: number, h: number): number => Math.PI * r * r * h;

/** Approximate mass of the sliding gear, kg: the teeth fill about half of the ring between the root and tip circles. */
export function gearMass(): number {
  const rt = Math.sqrt(((GEAR1.df / 2) ** 2 + (GEAR1.da / 2) ** 2) / 2);
  const bore = (Math.PI * (SPLINE.d / 2) ** 2 + SPLINE.N * SPLINE.B * ((SPLINE.D - SPLINE.d) / 2)) * HUB_L;
  const collar = cyl(COLLAR.D / 2, HUB_L - GEAR1.b - COLLAR.grooveW) + cyl(COLLAR.grooveD / 2, COLLAR.grooveW);
  return (cyl(rt, GEAR1.b) + collar - bore) * 7.85e-6;
}

/**
 * Points of a straight-sided spline outline round (cx, cy) at the scale k: tips on radius `b`, roots on `a`, flanks
 * `B` apart, a tooth on top (the section plane of A–A passes through two teeth).
 */
export function splinePoints(cx: number, cy: number, k: number, a: number, b: number, B = SPLINE.B): Pt[] {
  const h = B / 2;
  const step = (2 * Math.PI) / SPLINE.N;
  const out: Pt[] = [];
  const arc = (r: number, t0: number, t1: number): void => {
    const n = Math.max(2, Math.ceil(Math.abs(t1 - t0) / 0.035));
    for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n;
      out.push([cx + k * r * Math.cos(t), cy - k * r * Math.sin(t)]);
    }
  };
  const ia = Math.asin(h / a);
  const ib = Math.asin(h / b);
  for (let i = 0; i < SPLINE.N; i++) {
    const c = Math.PI / 2 + i * step;
    arc(b, c - ib, c + ib);
    arc(a, c + ia, c + step - ia);
  }
  return out;
}

const fitHub = `${SPLINE.N} × ${SPLINE.d} ${TOL.d.hole.name} × ${SPLINE.D} ${TOL.D.hole.name} × ${SPLINE.B} ${TOL.B.hole.name}`;
const fitShaft = `${SPLINE.N} × ${SPLINE.d} ${TOL.d.shaft.name} × ${SPLINE.D} ${TOL.D.shaft.name} × ${SPLINE.B} ${TOL.B.shaft.name}`;

export const assemblyNotes: Record<string, DrawingNote> = {
  section: N(
    LT('Разрез A–A през шлицовия вал', 'Section A–A through the splined shaft'),
    LT(
      'Стената, лагерът, колелото, вилката и шайбата са разрязани. Валът, щангата и винтът не се разрязват по дължина (ISO 128-50). Изходящият вал и неговото колело са зад равнината на разреза.',
      'The wall, the bearing, the gear, the fork and the washer are cut. The shaft, the rail and the screw are not cut lengthwise (ISO 128-50). The output shaft and its gear lie behind the plane of the section.',
    ),
  ),
  spline: N(
    LT(`Шлици ISO 14 – ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`, `Spline ISO 14 – ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`),
    LT(
      `Средна серия: ${SPLINE.N} шлица, малък диаметър d ${SPLINE.d}, голям D ${SPLINE.D}, ширина B ${SPLINE.B}. По правило върховете се чертаят с дебела линия, а дъното – с тънка; краят на шлиците – с тънка напречна линия.`,
      `Medium series: ${SPLINE.N} splines, minor diameter d ${SPLINE.d}, major D ${SPLINE.D}, width B ${SPLINE.B}. By convention the tips are drawn with a thick line and the roots with a thin one; the end of the splines with a thin line across.`,
    ),
  ),
  fit: N(
    LT('Плъзгаща сглобка (ISO 14)', 'Sliding fit (ISO 14)'),
    LT(
      `Главина ${fitHub}, вал ${fitShaft}. Центрира малкият диаметър d: хлабина ${J0.clearance.d.min} … ${J0.clearance.d.max} µm. По D има ${J0.clearance.D.min} … ${J0.clearance.D.max} µm – там не се допират.`,
      `Hub ${fitHub}, shaft ${fitShaft}. The minor diameter d centres: ${J0.clearance.d.min} … ${J0.clearance.d.max} µm of clearance. At D there are ${J0.clearance.D.min} … ${J0.clearance.D.max} µm – they do not touch there.`,
    ),
  ),
  hubL: N(
    LT(`Главина ${HUB_L}`, `Hub ${HUB_L}`),
    LT(
      `По цялата дължина носят фланговете на шлиците: p = 2T / (dm·h′·L·z·φ) = ${nb(J0.p, 1)} MPa. При позволени 40 MPa за превключване на спряло биха стигнали ${nb(J0.Lneeded, 0)} mm.`,
      `The flanks carry over the whole length: p = 2T / (dm·h′·L·z·φ) = ${nb(J0.p, 1)} MPa. With 40 MPa allowed for shifting at a standstill, ${nb(J0.Lneeded, 0)} mm would do.`,
    ),
  ),
  travel: N(
    LT(`Ход ${TRAVEL}`, `Travel ${TRAVEL}`),
    LT(
      `Колелото се плъзга от зацепено (до стената) до неутрално – с ${TRAVEL - GEAR2.b} mm повече от ширината на насрещното колело, за да излезе изцяло от зацепване. Неутралното положение е с прекъсната линия.`,
      `The gear slides from in mesh (next to the wall) to neutral – ${TRAVEL - GEAR2.b} mm more than the face width of the mating gear, so that it leaves the mesh entirely. The neutral position is the dashed outline.`,
    ),
  ),
  da: N(LT(`ø${GEAR1.da}`, `ø${GEAR1.da}`), LT(`m ${GEAR1.m}, z ${GEAR1.z}: da = d + 2m = ${GEAR1.d} + ${2 * GEAR1.m}. Работен чертеж – лист 2.`, `m ${GEAR1.m}, z ${GEAR1.z}: da = d + 2m = ${GEAR1.d} + ${2 * GEAR1.m}. Detail drawing – sheet 2.`)),
  groove: N(
    LT(`Канал ${COLLAR.grooveW} × ø${COLLAR.grooveD}`, `Groove ${COLLAR.grooveW} × ø${COLLAR.grooveD}`),
    LT(
      `В канала на яката влиза полупръстенът на вилката (${FORK.yokeT} mm). Хлабините 0,5 mm отстрани и 0,4 mm отдолу пазят да не се трият, докато колелото се върти.`,
      `The half ring of the fork (${FORK.yokeT} mm) runs in the groove of the collar. The 0.5 mm clear on each side and 0.4 mm underneath keep them from rubbing while the gear turns.`,
    ),
  ),
  rail: N(
    LT(`Щанга ø${RAIL.d} с фиксатор`, `Rail ø${RAIL.d} with a detent`),
    LT(
      'Сачмата под тапата в главината на вилката попада в един от двата пръстеновидни жлеба на щангата: така колелото остава в зацепване или в неутрално, без да пълзи.',
      'The ball under the plug in the boss of the fork drops into one of the two ring notches of the rail: so the gear stays in mesh or in neutral without creeping.',
    ),
  ),
  bearing: N(LT('6208', '6208'), LT(`Сачмен лагер ${BEARING.d} × ${BEARING.D} × ${BEARING.B}. Поема силите от зъбите (${nb(J0.Ftooth / 1000, 1)} kN по обиколката); другият лагер на вала е извън листа.`, `Ball bearing ${BEARING.d} × ${BEARING.D} × ${BEARING.B}. It takes the tooth forces (${nb(J0.Ftooth / 1000, 1)} kN round the circle); the shaft’s other bearing is off the sheet.`)),
  shoulder: N(LT(`Рамо ø${SHOULDER_D}`, `Shoulder ø${SHOULDER_D}`), LT('Рамото опира във вътрешния пръстен на лагера. Шлиците излизат в него – фрезата има къде да излезе.', 'The shoulder sits on the inner ring of the bearing. The splines run out into it – the cutter has room to come out.')),
  axisH: N(LT('Височина на оста 105', 'Axis height 105'), LT(`Колелото ø${GEAR1.da} и насрещното ø${GEAR2.da} минават над основата.`, `The ø${GEAR1.da} gear and the ø${GEAR2.da} mating gear clear the base.`)),
  cut: N(LT('Следа на сечението B–B', 'Cutting plane B–B'), LT('Сечението минава през яката на колелото; стрелките сочат посоката на гледане.', 'The section passes through the collar of the gear; the arrows show the direction of viewing.')),
  sectionB: N(
    LT('Сечение B–B (2:1)', 'Section B–B (2:1)'),
    LT(
      `Осем шлица наведнъж: моментът се разделя между тях. Главината ляга върху вала само по d (центриране) и по фланговете (момент); по D остава видима хлабина – около ${nb((J0.clearance.D.min + J0.clearance.D.max) / 4000, 2)} mm на страна.`,
      `Eight splines at once: the torque is shared between them. The hub rests on the shaft only on d (centring) and on the flanks (torque); at D a gap is left – about ${nb((J0.clearance.D.min + J0.clearance.D.max) / 4000, 2)} mm a side.`,
    ),
  ),
  d: N(LT(`d ${SPLINE.d} – центриране`, `d ${SPLINE.d} – centring`), LT(`H7/f7: ${J0.clearance.d.min} … ${J0.clearance.d.max} µm. Отворът се шлифова след закаляването – той държи колелото кръгло на вала.`, `H7/f7: ${J0.clearance.d.min} … ${J0.clearance.d.max} µm. The bore is ground after hardening – it keeps the gear true on the shaft.`)),
  D: N(LT(`D ${SPLINE.D}`, `D ${SPLINE.D}`), LT(`H10/a11: ${J0.clearance.D.min} … ${J0.clearance.D.max} µm. Нарочно голяма хлабина – D не центрира и не носи.`, `H10/a11: ${J0.clearance.D.min} … ${J0.clearance.D.max} µm. A large clearance on purpose – D neither centres nor carries.`)),
  B: N(
    LT(`B ${SPLINE.B} – фланговете`, `B ${SPLINE.B} – the flanks`),
    LT(
      `H11/d10: ${J0.clearance.B.min} … ${J0.clearance.B.max} µm. От нея колелото може да се завърти с ${nb((J0.play.min * 180) / Math.PI, 2)} … ${nb((J0.play.max * 180) / Math.PI, 2)}° – до ${nb(J0.backlashAdd.max, 2)} mm луфт повече на делителната окръжност.`,
      `H11/d10: ${J0.clearance.B.min} … ${J0.clearance.B.max} µm. It lets the gear turn by ${nb((J0.play.min * 180) / Math.PI, 2)} … ${nb((J0.play.max * 180) / Math.PI, 2)}° – up to ${nb(J0.backlashAdd.max, 2)} mm more backlash on the pitch circle.`,
    ),
  ),
  pos1: N(LT('1 – Стена', '1 – Wall'), LT('EN-GJL-250, отлята; обработени са гнездата на лагерите, отворът на щангата и основата.', 'EN-GJL-250, cast; the bearing seats, the rail bore and the base are machined.')),
  pos2: N(LT('2 – Лагер 6208', '2 – Bearing 6208'), LT('ISO 15, два броя – за двата вала.', 'ISO 15, two of them – one for each shaft.')),
  pos3: N(LT('3 – Шлицов вал', '3 – Splined shaft'), LT(`41Cr4+QT, шлиците ${fitShaft} индукционно закалени.`, `41Cr4+QT, the splines ${fitShaft} induction hardened.`)),
  pos4: N(LT('4 – Плъзгащо се колело', '4 – Sliding gear'), LT(`16MnCr5, циментирано; отвор ${fitHub}. Работен чертеж – лист 2.`, `16MnCr5, case-hardened; bore ${fitHub}. Detail drawing – sheet 2.`)),
  pos5: N(LT('5 – Челна шайба', '5 – End washer'), LT(`ø${WASHER.D} × ${WASHER.t}, ограничава хода на колелото.`, `ø${WASHER.D} × ${WASHER.t}, it ends the travel of the gear.`)),
  pos6: N(LT('6 – Винт M10', '6 – Screw M10'), LT('ISO 4017, 8.8, с лепило за резби, 49 N·m.', 'ISO 4017, 8.8, with thread-locker, 49 N·m.')),
  pos7: N(LT('7 – Вилка', '7 – Fork'), LT('EN-GJS-500-7, с фиксатор (сачма, пружина, тапа).', 'EN-GJS-500-7, with a detent (ball, spring, plug).')),
  pos8: N(LT('8 – Щанга', '8 – Rail'), LT(`C45, ø${RAIL.d} h7, шлифована, с два жлеба за фиксатора.`, `C45, ø${RAIL.d} h7, ground, with two detent notches.`)),
  pos9: N(LT('9 – Изходящ вал с колело', '9 – Output shaft with its gear'), LT(`Зад равнината на разреза, на a = ${A} mm: колело m ${GEAR2.m}, z ${GEAR2.z} на шпонка 12 × 8.`, `Behind the plane of the section, at a = ${A} mm: a gear m ${GEAR2.m}, z ${GEAR2.z} on a key 12 × 8.`)),
  bom: N(LT('Спецификация', 'Parts list'), LT('Позициите отдолу нагоре, номерата – като на балончетата.', 'The items from the bottom up, numbered as the balloons.')),
  shift: N(
    LT('Превключване само на спрял вал', 'Shift only with the shaft stopped'),
    LT(
      `Под товар триенето по фланговете иска ${nb(J0.shiftForce / 1000, 1)} kN на вилката, а позволеният натиск пада на 5 … 15 MPa – под ${nb(J0.p, 1)} MPa в тези шлици.`,
      `Under load the friction on the flanks asks ${nb(J0.shiftForce / 1000, 1)} kN of the fork, and the allowed pressure falls to 5 … 15 MPa – below the ${nb(J0.p, 1)} MPa in this spline.`,
    ),
  ),
  free: N(LT('Свободно плъзгане', 'Free sliding'), LT('Колелото, натиснато с ръка, трябва да минава целия ход без заяждане – иначе фиксаторът не го довежда докрай.', 'Pushed by hand, the gear must pass the whole travel without sticking – or the detent does not bring it home.')),
  oil: N(LT('Мазане', 'Lubrication'), LT('Шлиците се мажат с маслото на кутията: сухи, фланговете се износват и колелото започва да тропа.', 'The splines are oiled by the gearbox oil: dry, the flanks wear and the gear starts to knock.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Сборен чертеж в мащаб 1:1, сечението B–B в 2:1; лист 1 от 3.', 'An assembly drawing at 1:1, section B–B at 2:1; sheet 1 of 3.')),
};

export function assemblySvg(): string {
  let s = sheetStart() + moreHatches();
  const x0 = 96;
  const y0 = 132;
  const X = (x: number): number => x0 + x;
  const Y = (y: number): number => y0 - y;
  const P = (list: Pt[]): Pt[] => list.map(([x, y]) => [X(x), Y(y)]);
  const mirror = (list: Pt[]): Pt[] => list.map(([x, y]) => [x, -y]);
  const cut = (poly: Pt[], hatch: string): string => path(pd(P(poly)), hatch) + polyline(P(poly), 'thick', true);
  const blank = (poly: Pt[]): string => `<path d="${pd(P(poly))}" style="fill:${PAPER}"/>` + polyline(P(poly), 'thick', true);
  const rect = (a: number, b: number, c: number, d: number): Pt[] => [[a, c], [b, c], [b, d], [a, d]];
  const zBreak = -48;
  const r = BEARING.d / 2;
  const rs = SHOULDER_D / 2;
  const ri = SPLINE.d / 2;
  const ro = SPLINE.D / 2;
  const yr0 = RAIL.y - RAIL.d / 2;
  const yr1 = RAIL.y + RAIL.d / 2;
  const foot = WALL.yMin + WALL.footT;
  let sec = '';

  // 8 – the rail, not cut, through the wall and the fork, with its two detent notches.
  const notches = [Z.engaged, Z.neutral].map((z) => z + HUB_Z.groove + FORK.bossL / 2 - 6);
  const railTop: Pt[] = [[-WALL.t - 6, yr1]];
  for (const x of notches) railTop.push([x - RAIL.notch, yr1], [x, yr1 - RAIL.notch * 0.6], [x + RAIL.notch, yr1]);
  railTop.push([RAIL.x1 - 1, yr1], [RAIL.x1, yr1 - 1], [RAIL.x1, yr0 + 1], [RAIL.x1 - 1, yr0], [-WALL.t - 6, yr0]);
  sec += blank(railTop);
  // 1 – the wall, cut: above the bearing round the rail bore, and below it down to the foot with the rib.
  const wallUp: Pt[] = [[-23, BEARING.D / 2], [3, BEARING.D / 2], [3, WALL.boss / 2], [0, WALL.boss / 2], [0, RAIL.y - 15], [6, RAIL.y - 15], [6, yr0], [-WALL.t - 6, yr0], [-WALL.t - 6, RAIL.y - 15], [-WALL.t, RAIL.y - 15], [-WALL.t, WALL.boss / 2], [-23, WALL.boss / 2]];
  const wallTop: Pt[] = [[-WALL.t - 6, yr1], [6, yr1], [6, RAIL.y + 15], [0, RAIL.y + 15], [0, WALL.yMax], [-WALL.t, WALL.yMax], [-WALL.t, RAIL.y + 15], [-WALL.t - 6, RAIL.y + 15]];
  const wallLow: Pt[] = [[-23, -BEARING.D / 2], [3, -BEARING.D / 2], [3, -WALL.boss / 2], [0, -WALL.boss / 2], [0, foot + 16], [WALL.footW - WALL.t - 2, foot], [WALL.footW - WALL.t, foot], [WALL.footW - WALL.t, WALL.yMin], [-WALL.t, WALL.yMin], [-WALL.t, -WALL.boss / 2], [-23, -WALL.boss / 2]];
  for (const poly of [wallUp, wallTop, wallLow]) sec += cut(poly, 'hatch');
  sec += line(X(-WALL.t - 14), Y(WALL.yMin), X(WALL.footW), Y(WALL.yMin), 'thin');
  // 2 – the bearing: both rings cut, the balls not.
  const bx0 = Z.bearing - BEARING.B / 2;
  const bx1 = Z.bearing + BEARING.B / 2;
  const pitch = (BEARING.d + BEARING.D) / 4;
  for (const sg of [1, -1]) {
    const ring = (a: number, b: number): Pt[] => rect(bx0, bx1, sg * a, sg * b);
    sec += cut(ring(r, pitch - 4.2), 'hatch3') + cut(ring(pitch + 4.2, BEARING.D / 2), 'hatch3');
    sec += `<circle cx="${X(Z.bearing)}" cy="${Y(sg * pitch)}" r="${BEARING.ballD / 2}" style="fill:${PAPER}" class="thick"/>`;
  }
  // 3 – the shaft, not cut: the journal broken off behind the wall, the shoulder and the spline (tips thick, roots thin).
  const out: Pt[] = [[zBreak, r], [Z.shoulder0, r], [Z.shoulder0, rs - 1], [Z.shoulder0 + 1, rs], [Z.splineStart, rs], [Z.splineStart, ro], [Z.splineEnd - 1, ro], [Z.splineEnd, ro - 1]];
  sec += blank([...out, ...mirror(out).reverse()]);
  sec += breakLine(X(zBreak), Y(r + 2), X(zBreak), Y(-r - 2));
  for (const sg of [1, -1]) sec += line(X(Z.splineStart), Y(sg * ri), X(Z.splineEnd), Y(sg * ri), 'thin');
  sec += line(X(Z.splineStart + 0.5), Y(ro), X(Z.splineStart + 0.5), Y(-ro), 'thin');
  // 6 – the screw M10 in the end of the shaft, hidden, its head not cut.
  sec += polyline(P([[Z.splineEnd, 5], [Z.splineEnd - 20, 5], [Z.splineEnd - 20, -5], [Z.splineEnd, -5]]), 'hidden-line');
  // 5 – the end washer, cut.
  for (const sg of [1, -1]) sec += cut(rect(Z.splineEnd, Z.splineEnd + WASHER.t, sg * (WASHER.screw / 2 + 0.5), sg * (WASHER.D / 2)), 'hatch2');
  sec += blank(rect(Z.splineEnd + WASHER.t, Z.splineEnd + WASHER.t + 6.4, -9.2, 9.2));
  sec += line(X(Z.splineEnd + WASHER.t), Y(4.6), X(Z.splineEnd + WASHER.t + 6.4), Y(4.6), 'thin') + line(X(Z.splineEnd + WASHER.t), Y(-4.6), X(Z.splineEnd + WASHER.t + 6.4), Y(-4.6), 'thin');
  // 4 – the sliding gear, cut through two teeth of the spline: the toothed part and the collar with the groove.
  const e = Z.engaged;
  const gear = (c: number): Pt[] => [
    [c + HUB_Z.start, ro],
    [c + HUB_Z.end, ro],
    [c + HUB_Z.end, COLLAR.D / 2],
    [c + HUB_Z.groove + COLLAR.grooveW / 2, COLLAR.D / 2],
    [c + HUB_Z.groove + COLLAR.grooveW / 2, COLLAR.grooveD / 2],
    [c + HUB_Z.groove - COLLAR.grooveW / 2, COLLAR.grooveD / 2],
    [c + HUB_Z.groove - COLLAR.grooveW / 2, COLLAR.D / 2],
    [c + HUB_Z.teethEnd, COLLAR.D / 2],
    [c + HUB_Z.teethEnd, GEAR1.da / 2 - 1],
    [c + HUB_Z.teethEnd - 1, GEAR1.da / 2],
    [c + HUB_Z.start + 1, GEAR1.da / 2],
    [c + HUB_Z.start, GEAR1.da / 2 - 1],
  ];
  for (const q of [gear(e), mirror(gear(e))]) sec += cut(q, 'hatch2');
  for (const sg of [1, -1]) {
    sec += line(X(e + HUB_Z.start), Y(sg * GEAR1.df / 2), X(e + HUB_Z.teethEnd), Y(sg * GEAR1.df / 2), 'thick');
    sec += line(X(e + HUB_Z.start - 3), Y(sg * GEAR1.d / 2), X(e + HUB_Z.teethEnd + 3), Y(sg * GEAR1.d / 2), 'center');
  }
  // The gear in neutral, as a hidden outline.
  sec += polyline(P(gear(Z.neutral).slice(2)), 'hidden-line');
  // 7 – the fork, cut: the half ring in the groove, the arm and the boss round the rail; the detent plug on top.
  const fx = e + HUB_Z.groove;
  const t2 = FORK.yokeT / 2;
  const b2 = FORK.bossL / 2;
  sec += cut([[fx - t2, FORK.yokeR0], [fx + t2, FORK.yokeR0], [fx + t2, RAIL.y - 15], [fx + b2, RAIL.y - 15], [fx + b2, yr0], [fx - b2, yr0], [fx - b2, RAIL.y - 15], [fx - t2, RAIL.y - 15]], 'hatch');
  sec += cut(rect(fx - b2, fx + b2, yr1, RAIL.y + FORK.bossD / 2), 'hatch');
  sec += blank(rect(fx + b2 - 9, fx + b2 - 3, RAIL.y + FORK.bossD / 2, RAIL.y + FORK.bossD / 2 + 5));
  sec += `<circle cx="${X(notches[0])}" cy="${Y(yr1 + 2.6)}" r="2.6" style="fill:${PAPER}" class="thick"/>`;
  s += note('section', sec, { x: X(zBreak), y: Y(WALL.yMax), w: RAIL.x1 - zBreak, h: WALL.yMax - WALL.yMin });
  s += line(X(zBreak - 4), Y(0), X(Z.splineEnd + 16), Y(0), 'center');
  s += line(X(-WALL.t - 10), Y(RAIL.y), X(RAIL.x1 + 6), Y(RAIL.y), 'center');
  s += line(X(Z.bearing), Y(WALL.boss / 2 + 4), X(Z.bearing), Y(-WALL.boss / 2 - 4), 'center');
  s += note('spline', `<rect x="${X(Z.splineStart)}" y="${Y(ro)}" width="${Z.splineEnd - Z.splineStart}" height="${2 * ro}" style="fill:transparent"/>`, { x: X(Z.splineEnd - 40), y: Y(ro), w: 40, h: 2 * ro });

  // Dimensions.
  const ra = GEAR1.da / 2;
  s += hd(X(e + HUB_Z.start), Y(ra), X(e + HUB_Z.end), Y(COLLAR.D / 2), Y(ra) - 5, String(HUB_L), { note: 'hubL', size: 3 });
  s += hd(X(e + HUB_Z.start), Y(-ra), X(Z.neutral + HUB_Z.start), Y(-ra), Y(-ra) + 8, String(TRAVEL), { note: 'travel' });
  s += vd(X(e + HUB_Z.start + 6), Y(ra), X(e + HUB_Z.start + 6), Y(-ra), X(e + HUB_Z.start + 6), `ø${GEAR1.da}`, { note: 'da', size: 3 });
  s += note('groove', `<rect x="${X(fx - COLLAR.grooveW / 2)}" y="${Y(FORK.yokeR1)}" width="${COLLAR.grooveW}" height="${FORK.yokeR1 - COLLAR.grooveD / 2}" style="fill:transparent"/>`, { x: X(fx - COLLAR.grooveW / 2), y: Y(FORK.yokeR1), w: COLLAR.grooveW, h: FORK.yokeR1 - COLLAR.grooveD / 2 });
  s += note('shoulder', `<rect x="${X(Z.shoulder0)}" y="${Y(rs)}" width="${Z.splineStart - Z.shoulder0}" height="${2 * rs}" style="fill:transparent"/>`, { x: X(Z.shoulder0), y: Y(rs), w: Z.splineStart - Z.shoulder0, h: 2 * rs });
  s += vd(X(-WALL.t), Y(0), X(-WALL.t), Y(WALL.yMin), X(zBreak) - 18, String(-WALL.yMin), { note: 'axisH' });
  const kp: Pt = [X(Z.splineEnd - 22), Y(-ro)];
  const kx = X(Z.splineEnd - 36);
  const ky = Y(-ro - 14);
  s += note('fit', line(kp[0], kp[1], kx, ky, 'thin') + arrowHead(kp[0], kp[1], Math.atan2(kp[1] - ky, kp[0] - kx), 3) + line(kx, ky, kx + 54, ky, 'thin') + text(kx + 1, ky - 1, `ISO 14 – ${fitShaft}`, { size: 2.8, anchor: 'start' }), { x: kx, y: ky - 6, w: 54, h: 8 });
  s += note('rail', line(X(notches[1]), Y(yr1 - 1), X(notches[1] + 10), Y(yr1 + 14), 'thin') + line(X(notches[1] + 10), Y(yr1 + 14), X(notches[1] + 36), Y(yr1 + 14), 'thin') + text(X(notches[1] + 11), Y(yr1 + 14) - 1, `ø${RAIL.d} h7`, { size: 3, anchor: 'start' }), { x: X(notches[1] + 9), y: Y(yr1 + 14) - 6, w: 28, h: 8 });

  // Cutting plane B–B through the collar.
  const xb = e + HUB_Z.teethEnd + 4;
  const R = COLLAR.D / 2;
  let cp = line(X(xb), Y(R) - 12, X(xb), Y(R) - 4, 'thick') + line(X(xb), Y(-R) + 4, X(xb), Y(-R) + 12, 'thick');
  cp += line(X(xb), Y(R) - 12, X(xb) + 6, Y(R) - 12, 'thin') + line(X(xb), Y(-R) + 12, X(xb) + 6, Y(-R) + 12, 'thin');
  cp += `<path class="arrow" d="M${X(xb) + 7} ${Y(R) - 12}l-2.6 -1l0 2z"/><path class="arrow" d="M${X(xb) + 7} ${Y(-R) + 12}l-2.6 -1l0 2z"/>`;
  cp += text(X(xb) - 3, Y(R) - 10, 'B', { size: 4.4 }) + text(X(xb) - 3, Y(-R) + 15, 'B', { size: 4.4 });
  s += note('cut', cp, { x: X(xb) - 6, y: Y(R) - 18, w: 16, h: 2 * R + 36 });

  // Balloons.
  s += balloon(1, X(-WALL.t + 4), Y(WALL.yMax - 10), X(-WALL.t - 22), Y(WALL.yMax + 2));
  s += note('bearing', balloon(2, X(Z.bearing), Y(-pitch - 4.2), X(Z.bearing - 26), Y(-pitch - 22)), { x: X(Z.bearing - 31), y: Y(-pitch - 17), w: 10, h: 10 });
  s += balloon(3, X(zBreak + 12), Y(r - 6), X(zBreak + 10), Y(r + 12));
  s += balloon(4, X(e + 20), Y(-COLLAR.D / 2 - 4), X(e + 42), Y(-ra - 1));
  s += balloon(5, X(Z.splineEnd + 2), Y(WASHER.D / 2 - 4), X(Z.splineEnd + 12), Y(WASHER.D / 2 + 14));
  s += balloon(6, X(Z.splineEnd + WASHER.t + 4), Y(-4), X(Z.splineEnd + 22), Y(-20));
  s += balloon(7, X(fx + 4), Y(RAIL.y + 12), X(fx + 24), Y(RAIL.y + 26));
  s += balloon(8, X(RAIL.x1 - 4), Y(yr0 + 2), X(RAIL.x1 + 10), Y(RAIL.y - 20));

  // Section B–B at 2:1 through the collar: the labels sit in the corners of its square, clear of the ring.
  const k = 2;
  const cx = 328;
  const cy = 98;
  const Rk = R * k;
  const tipGap = (J0.clearance.D.min + J0.clearance.D.max) / 4000;
  const hub = splinePoints(cx, cy, k, ri, ro);
  const shaft = splinePoints(cx, cy, k, ri, ro - tipGap);
  const ring = `M${cx + Rk} ${cy}A${Rk} ${Rk} 0 1 0 ${cx - Rk} ${cy}A${Rk} ${Rk} 0 1 0 ${cx + Rk} ${cy}Z` + pd(hub);
  let bb = `<path class="hatch2" fill-rule="evenodd" d="${ring}"/><path class="thick" fill="none" d="${ring}"/>`;
  bb += path(pd(shaft), 'hatch') + polyline(shaft, 'thick', true);
  bb += line(cx - Rk - 6, cy, cx + Rk + 6, cy, 'center') + line(cx, cy - Rk - 6, cx, cy + Rk + 6, 'center');
  s += note('sectionB', bb, { x: cx - Rk, y: cy - Rk, w: 2 * Rk, h: 2 * Rk });
  s += text(cx - Rk + 2, cy - Rk + 4, T('B–B (2:1)', 'B–B (2:1)'), { size: 4.2, anchor: 'start' });
  // The tooth on top: its width B; d and D measured across, on the diameters between the lands and through two teeth.
  const h = (SPLINE.B / 2) * k;
  s += hd(cx - h, cy - ro * k, cx + h, cy - ro * k, cy - Rk - 2, `${SPLINE.B} ${TOL.B.hole.name}/${TOL.B.shaft.name}`, { note: 'B', size: 2.8 });
  const at = (deg: number, rr: number): Pt => [cx + rr * k * Math.cos((deg * Math.PI) / 180), cy - rr * k * Math.sin((deg * Math.PI) / 180)];
  const diam = (key: string, deg: number, rr: number, label: string, shelfY: number): string => {
    const [x1, y1] = at(deg, rr);
    const [x2, y2] = at(deg + 180, rr);
    const [px, py] = shelfY < cy ? [x1, y1] : [x2, y2];
    const sx = cx + Rk - 36;
    return note(
      key,
      line(x1, y1, x2, y2, 'thin') + arrowHead(x1, y1, Math.atan2(y1 - y2, x1 - x2), 2.6) + arrowHead(x2, y2, Math.atan2(y2 - y1, x2 - x1), 2.6) +
        line(px, py, sx, shelfY, 'thin') + line(sx, shelfY, sx + 34, shelfY, 'thin') + text(sx + 1, shelfY - 1, label, { size: 2.8, anchor: 'start' }),
      { x: sx, y: shelfY - 6, w: 34, h: 8 },
    );
  };
  s += diam('D', 45, ro, `ø${SPLINE.D} ${TOL.D.hole.name}/${TOL.D.shaft.name}`, cy - Rk + 4);
  s += diam('d', 112.5, ri, `ø${SPLINE.d} ${TOL.d.hole.name}/${TOL.d.shaft.name}`, cy + Rk - 2);
  s += text(cx - Rk + 2, cy + Rk - 3, T(`${SPLINE.N} шлица, по d`, `${SPLINE.N} splines, on d`), { size: 3, anchor: 'start' });

  s += bomTable(230, 251, [
    { pos: 1, name: T('Стена', 'Wall'), qty: 1, spec: 'EN-GJL-250' },
    { pos: 2, name: T('Сачмен лагер', 'Ball bearing'), qty: 2, spec: 'ISO 15 – 6208' },
    { pos: 3, name: T('Шлицов вал', 'Splined shaft'), qty: 1, spec: `41Cr4+QT – ISO 14 ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}` },
    { pos: 4, name: T('Плъзгащо се колело', 'Sliding gear'), qty: 1, spec: `16MnCr5 – m ${GEAR1.m}, z ${GEAR1.z}` },
    { pos: 5, name: T('Челна шайба', 'End washer'), qty: 1, spec: `C45 – ø${WASHER.D} × ${WASHER.t}` },
    { pos: 6, name: T('Винт M10 × 25', 'Screw M10 × 25'), qty: 1, spec: 'ISO 4017 – 8.8' },
    { pos: 7, name: T('Вилка с фиксатор', 'Fork with a detent'), qty: 1, spec: 'EN-GJS-500-7' },
    { pos: 8, name: T('Щанга', 'Rail'), qty: 1, spec: `C45 – ø${RAIL.d} h7` },
    { pos: 9, name: T('Изходящ вал с колело', 'Output shaft with gear'), qty: 1, spec: `C45+QT / 42CrMo4 – z ${GEAR2.z}` },
  ], [10, 62, 10, 98]);
  s += notesBlock(26, 252, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T(`1. Шлици ISO 14: главина ${fitHub}, вал ${fitShaft}.`, `1. Spline ISO 14: hub ${fitHub}, shaft ${fitShaft}.`), key: 'fit' },
    { t: T('2. Превключва се само при спрял вал.', '2. Shift only with the shaft stopped.'), key: 'shift' },
    { t: T('3. Колелото да минава целия ход с ръка, без заяждане.', '3. The gear to pass the whole travel by hand, without sticking.'), key: 'free' },
    { t: T('4. Шлиците – мазани с маслото на кутията.', '4. The splines oiled by the gearbox oil.'), key: 'oil' },
  ], 196);
  s += text(X(10), Y(WALL.yMax) - 2, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Шлицово съединение', 'Splined joint'),
    material: T('Сглобка', 'Assembly'),
    scale: '1:1',
    number: 'MD-SP-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/3',
    mass: T(`колело ≈ ${comma(gearMass(), 1)} kg`, `gear ≈ ${gearMass().toFixed(1)} kg`),
  });
  return s + sheetEnd();
}
