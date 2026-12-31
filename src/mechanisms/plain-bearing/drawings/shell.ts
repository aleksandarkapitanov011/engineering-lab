/**
 * Detail drawing of the upper shell (A3, 1:1): section A–A through the axis and the window, the end view along the
 * axis and the view from above onto the window; the bore finished in the housing, the white-metal lining, the back
 * that sits in the housing, the flanges that locate it along the shaft. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { B, CLEARANCE, D, J0, LINING, RING, SHELL, ringClearAngle } from '../params';
import { arcPts, boreText } from './assembly';

type Pt = [number, number];
const nb = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const rBore = D / 2;
const rLin = rBore + SHELL.lining;
const rBack = SHELL.outerD / 2;
const rFl = SHELL.flangeD / 2;
const xSh = B / 2;
const xFl = B / 2 + SHELL.flangeT;
const win = SHELL.window / 2;
const wRad = (SHELL.windowDeg * Math.PI) / 180;
/** Mass of the shell, kg: the steel back with its flanges and the white metal (7.4 g/cm³). */
export function shellMass(): number {
  const ring = (r0: number, r1: number, w: number): number => (Math.PI * (r1 * r1 - r0 * r0) * w) / 2;
  const steel = ring(rLin, rBack, B) + 2 * ring(rLin, rFl, SHELL.flangeT);
  const window = (SHELL.window * (rBack * rBack - rBore * rBore) * wRad * 2) / 2;
  return ((steel - window) * 7.85 + ring(rBore, rLin, B) * 7.4) * 1e-6;
}

export const shellNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез A–A през прозореца', 'Section A–A through the window'), LT('Равнината минава през оста и през средата на прозореца. Отвъд нея се вижда вътрешността на вложката – краят на бабита и ръбовете на прозореца.', 'The plane passes through the axis and the middle of the window. Beyond it the inside of the shell can be seen – the edge of the white metal and the edges of the window.')),
  end: N(LT('Изглед по оста', 'View along the axis'), LT('Отпред се вижда фланецът. Прозорецът е зад него – с прекъсната линия.', 'At the front is the flange. The window is behind it – as a dashed line.')),
  top: N(LT('Изглед отгоре', 'View from above'), LT('Прозорецът, през който масленият пръстен ляга на вала.', 'The window through which the oil ring lies on the shaft.')),
  bore: N(
    LT(`Отвор ${boreText()}`, `Bore ${boreText()}`),
    LT(
      `Окончателно се разстъргва в корпуса, с двете вложки и затегнат капак – така отворът е кръгъл и съосен с уплътненията. Хлабина с вала ${CLEARANCE.min} … ${CLEARANCE.max} µm.`,
      `Finally bored in the housing, with both shells and the cap tightened – so the bore is round and true with the seals. Clearance with the shaft ${CLEARANCE.min} … ${CLEARANCE.max} µm.`,
    ),
  ),
  lining: N(
    LT(`Бабит ${SHELL.lining} mm`, `White metal ${SHELL.lining} mm`),
    LT(
      `${LINING.name}, ${LINING.hardness}. Мек: поема чужди частици в себе си и при кратко триене се размазва, вместо да надере вала. Носи до около 5 MPa средно (тук ${nb(J0.pMean, 2)}).`,
      `${LINING.name}, ${LINING.hardness}. Soft: it takes stray particles into itself and in a short rub it smears instead of scoring the shaft. It carries up to about 5 MPa on average (here ${J0.pMean.toFixed(2)}).`,
    ),
  ),
  back: N(LT(`Гръб ø${SHELL.outerD} n6`, `Back ø${SHELL.outerD} n6`), LT('Стоманеният гръб ляга в корпуса с лек натяг (n6 в H7, ориентировъчно): не се върти и предава топлината на чугуна.', 'The steel back sits in the housing with a light interference (n6 in H7, estimated): it does not turn and it passes the heat to the cast iron.')),
  B: N(LT(`Ширина на бабита ${B}`, `Width of the white metal ${B}`), LT(`Това е носещата ширина B, с която се смята лагерът: B / D = ${nb(B / D, 2)}.`, `This is the bearing width B the bearing is calculated with: B / D = ${(B / D).toFixed(2)}.`)),
  width: N(LT(`Обща ширина ${2 * xFl}`, `Overall width ${2 * xFl}`), LT('Фланците обхващат ребрата на корпуса: вложката не се мести по оста.', 'The flanges embrace the webs of the housing: the shell does not move along the axis.')),
  flange: N(LT(`Фланец ø${SHELL.flangeD} × ${SHELL.flangeT}`, `Flange ø${SHELL.flangeD} × ${SHELL.flangeT}`), LT('Под фланеца отворът е по-голям – без бабит. Там маслото излиза встрани.', 'Under the flange the bore is larger – no white metal. There the oil comes out at the side.')),
  window: N(
    LT(`Прозорец ${SHELL.window} × ±${SHELL.windowDeg}°`, `Window ${SHELL.window} × ±${SHELL.windowDeg}°`),
    LT(
      `Масленият пръстен ø${RING.innerD} минава през него и ляга на вала. Ъгълът е избран така, че пръстенът да не опира в гърба: отворът му минава край гърба на ±${comma(ringClearAngle(), 0)}° от върха.`,
      `The ø${RING.innerD} oil ring passes through it and lies on the shaft. The angle is chosen so that the ring clears the back: its bore passes the back at ±${ringClearAngle().toFixed(0)}° from the top.`,
    ),
  ),
  ra: N(LT('Грапавост', 'Roughness'), LT(`Отворът Ra 0,8: върховете на неравностите трябва да са много под ${nb(J0.point.h0, 1)} µm – дебелината на масления слой.`, `The bore Ra 0.8: the peaks of the roughness must stay far below ${J0.point.h0.toFixed(1)} µm – the thickness of the oil film.`)),
  split: N(LT('Делителна равнина', 'Split face'), LT('Двете вложки се допират тук. Ръбовете на отвора са скосени, за да се разлива маслото по ширината.', 'The two shells meet here. The edges of the bore are chamfered, so that the oil spreads across the width.')),
  bond: N(LT('Сцепление на бабита', 'Bond of the white metal'), LT('Бабитът се отлива върху калайдисания гръб. Сцеплението се проверява с ултразвук (ISO 4386-1) – отлепено място прегрява.', 'The white metal is cast onto the tinned back. The bond is checked by ultrasound (ISO 4386-1) – a place that has come loose overheats.')),
  data: N(LT('Данни на вложката', 'Shell data'), LT('Материали и проверки. Ориентировъчните стойности са отбелязани.', 'Materials and checks. Estimated values are marked.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Работен чертеж на горната вложка, мащаб 1:1, лист 2 от 3. Долната е същата, без прозореца.', 'The detail drawing of the upper shell, scale 1:1, sheet 2 of 3. The lower one is the same, without the window.')),
};

export function shellSvg(): string {
  let s = sheetStart() + moreHatches();
  const rect = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const mx = (list: Pt[]): Pt[] => list.map(([x, y]) => [-x, y] as Pt).reverse();
  // ---------------------------------------------------------------- Section A–A (x along the axis, y up), 1:1
  const ax = 88;
  const ay = 112;
  const X = (x: number): number => ax + x;
  const Y = (y: number): number => ay - y;
  const P = (list: Pt[]): Pt[] => list.map(([x, y]) => [X(x), Y(y)]);
  const cut = (poly: Pt[], hatch: string, at = P): string => path(pd(at(poly)), hatch) + polyline(at(poly), 'thick', true);
  let sec = '';
  // Beyond the plane: the outline of the half shell down to the split, the end of the lining, the window seen from inside.
  const outline: Pt[] = [[-xFl, 0], [xFl, 0], [xFl, rFl], [xSh, rFl], [xSh, rBack], [-xSh, rBack], [-xSh, rFl], [-xFl, rFl]];
  sec += polyline(P(outline), 'thick', true);
  for (const sg of [1, -1]) {
    sec += line(X(sg * xSh), Y(0), X(sg * xSh), Y(rBore), 'thick');
    sec += line(X(sg * win), Y(rBore * Math.cos(wRad)), X(sg * win), Y(rBore), 'thick');
  }
  sec += line(X(-win), Y(rBore * Math.cos(wRad)), X(win), Y(rBore * Math.cos(wRad)), 'thick');
  // The cut at the top, either side of the window: the back with its flange and the white metal.
  const backCut: Pt[] = [[win, rLin], [xFl, rLin], [xFl, rFl], [xSh, rFl], [xSh, rBack], [win, rBack]];
  for (const poly of [backCut, mx(backCut)]) sec += cut(poly, 'hatch');
  for (const sg of [1, -1]) sec += cut(rect(sg * win, sg * xSh, rBore, rLin), 'hatch3');
  s += note('section', sec, { x: X(-xFl), y: Y(rFl), w: 2 * xFl, h: rFl });
  s += line(X(-xFl - 8), Y(0), X(xFl + 8), Y(0), 'center') + line(X(0), Y(rFl + 6), X(0), Y(-4), 'center');
  s += text(X(-xFl - 8), Y(rFl) - 16, T('Разрез A–A', 'Section A–A'), { size: 3.8, cls: 'label', anchor: 'start' });
  // Dimensions of the section.
  s += hd(X(-xSh), Y(rBack), X(xSh), Y(rBack), Y(rFl) - 6, String(B), { note: 'B', size: 3 });
  s += hd(X(-xFl), Y(rFl), X(xFl), Y(rFl), Y(rFl) - 13, String(2 * xFl), { note: 'width', size: 3 });
  s += hd(X(xSh), Y(0), X(xFl), Y(0), Y(0) + 8, String(SHELL.flangeT), { note: 'flange', size: 3, outside: true });
  s += hd(X(-win), Y(rBore * Math.cos(wRad)), X(win), Y(rBore * Math.cos(wRad)), Y(rBore * Math.cos(wRad)) + 5, String(SHELL.window), { note: 'window', size: 3, outside: true });
  s += vd(X(-xSh), Y(rLin), X(-xSh), Y(rBore), X(-xFl) - 10, nb(SHELL.lining, 1), { note: 'lining', size: 2.8, outside: true });
  s += roughness(X(18), Y(rBore), T('0,8', '0.8'), 'ra', true);
  // ---------------------------------------------------------------- View along the axis
  const ex = 212;
  const ey = 112;
  const Xe = (z: number): number => ex + z;
  const Ye = (y: number): number => ey - y;
  const Pe = (list: Pt[]): Pt[] => list.map(([z, y]) => [Xe(z), Ye(y)]);
  let ev = '';
  ev += polyline(Pe([...arcPts(0, 0, rFl, 0, 180), [-rLin, 0], ...arcPts(0, 0, rLin, 180, 0)]), 'thick', true);
  ev += polyline(Pe(arcPts(0, 0, rBore, 0, 180)), 'thick');
  for (const sg of [1, -1]) {
    ev += line(Xe(sg * rBore), Ye(0), Xe(sg * rLin), Ye(0), 'thick');
    const a = Math.PI / 2 + sg * wRad;
    ev += line(Xe(rBore * Math.cos(a)), Ye(rBore * Math.sin(a)), Xe(rBack * Math.cos(a)), Ye(rBack * Math.sin(a)), 'hidden-line');
  }
  ev += polyline(Pe(arcPts(0, 0, rBack, 90 - SHELL.windowDeg, 90 + SHELL.windowDeg)), 'hidden-line');
  s += note('end', ev, { x: Xe(-rFl), y: Ye(rFl), w: 2 * rFl, h: rFl });
  s += line(Xe(-rFl - 8), Ye(0), Xe(rFl + 8), Ye(0), 'center') + line(Xe(0), Ye(rFl + 8), Xe(0), Ye(-6), 'center');
  s += text(Xe(-rFl - 8), Ye(rFl) - 16, T('Изглед по оста', 'View along the axis'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += hd(Xe(-rFl), Ye(0), Xe(rFl), Ye(0), Ye(0) + 22, `ø${SHELL.flangeD}`, { note: 'flange', size: 3 });
  s += hd(Xe(-rBack), Ye(0), Xe(rBack), Ye(0), Ye(0) + 15, `ø${SHELL.outerD} n6`, { note: 'back', size: 3 });
  s += hd(Xe(-rBore), Ye(0), Xe(rBore), Ye(0), Ye(0) + 8, boreText(), { note: 'bore', size: 3 });
  // The angle of the window.
  const ra = rFl + 6;
  let ang = polyline(Pe(arcPts(0, 0, ra, 90 - SHELL.windowDeg, 90 + SHELL.windowDeg, 3)), 'thin');
  for (const sg of [1, -1]) {
    const a = Math.PI / 2 + sg * wRad;
    ang += line(Xe(rBack * Math.cos(a)), Ye(rBack * Math.sin(a)), Xe((ra + 2) * Math.cos(a)), Ye((ra + 2) * Math.sin(a)), 'thin');
    const tip: Pt = [Xe(ra * Math.cos(a)), Ye(ra * Math.sin(a))];
    ang += arrowHead(tip[0], tip[1], Math.atan2(-Math.cos(a) * sg, -Math.sin(a) * sg) + Math.PI, 2.8);
  }
  ang += text(Xe(0), Ye(ra) - 1.5, `${2 * SHELL.windowDeg}°`, { size: 3 });
  s += note('window', ang, { x: Xe(-ra), y: Ye(ra) - 6, w: 2 * ra, h: ra });
  s += note('split', line(Xe(rFl - 2), Ye(0), Xe(rFl - 10), Ye(-30), 'thin') + arrowHead(Xe(rFl - 2), Ye(0), Math.atan2(-30, 8), 2.6) + line(Xe(rFl - 10), Ye(-30), Xe(rFl - 44), Ye(-30), 'thin') + text(Xe(rFl - 43), Ye(-30) - 1, T('делителна равнина', 'split face'), { size: 2.8, anchor: 'start' }), { x: Xe(rFl - 45), y: Ye(-30) - 6, w: 36, h: 8 });
  // ---------------------------------------------------------------- View from above (x along the axis, z down the sheet)
  const ty = 214;
  const Pt2 = (list: Pt[]): Pt[] => list.map(([x, z]) => [X(x), ty + z]);
  let tv = '';
  for (const sg of [1, -1]) tv += polyline(Pt2(rect(sg * xSh, sg * xFl, -rFl, rFl)), 'thick', true);
  tv += polyline(Pt2(rect(-xSh, xSh, -rBack, rBack)), 'thick', true);
  const zw = rBack * Math.sin(wRad);
  const zi = rBore * Math.sin(wRad);
  tv += polyline(Pt2(rect(-win, win, -zw, zw)), 'thick', true);
  tv += line(X(-win), ty - zi, X(win), ty - zi, 'thin') + line(X(-win), ty + zi, X(win), ty + zi, 'thin');
  s += note('top', tv, { x: X(-xFl), y: ty - rFl, w: 2 * xFl, h: 2 * rFl });
  s += line(X(0), ty - rFl - 6, X(0), ty + rFl + 6, 'center') + line(X(-xFl - 6), ty, X(xFl + 6), ty, 'center');
  s += text(X(-xFl - 8), ty - rFl - 4, T('Изглед отгоре', 'View from above'), { size: 3.8, cls: 'label', anchor: 'start' });
  s += vd(X(win), ty - zw, X(win), ty + zw, X(xFl) + 24, nb(2 * zw, 0), { note: 'window', size: 3 });
  // Section marks A–A on the view from above.
  let cp = '';
  for (const sg of [-1, 1]) {
    const x = X(sg * (xFl + 10));
    cp += line(x - 4 * sg, ty, x + 4 * sg, ty, 'thick') + line(x, ty, x, ty - 6, 'thin') + `<path class="arrow" d="M${x} ${ty - 7}l-1 2.6l2 0z"/>` + text(x + sg * 3, ty - 3, 'A', { size: 4 });
  }
  s += note('section', cp, { x: X(-xFl - 16), y: ty - 10, w: 2 * xFl + 32, h: 12 });

  s += dataTable(292, 24, T('ВЛОЖКА', 'SHELL'), [
    [T('гръб', 'back'), T('стомана C22 (ориент.)', 'steel C22 (est.)'), 'back'],
    [T('бабит', 'white metal'), LINING.name.split(' ')[0], 'lining'],
    [T('дебелина на бабита', 'lining thickness'), `${nb(SHELL.lining, 1)} mm`, 'lining'],
    [T('твърдост', 'hardness'), LINING.hardness, 'lining'],
    [T('сцепление', 'bond'), 'ISO 4386-1', 'bond'],
    [T('отвор (в корпуса)', 'bore (in the housing)'), boreText(), 'bore'],
    [T('маса', 'mass'), `${nb(shellMass(), 2)} kg`],
  ], [58, 60]);
  s += notesBlock(292, 92, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Отворът се довършва в корпуса, заедно с долната вложка.', '1. The bore is finished in the housing, together with the lower shell.'), key: 'bore' },
    { t: T('2. Сцеплението на бабита – 100 % проверено с ултразвук.', '2. The bond of the white metal – 100 % checked by ultrasound.'), key: 'bond' },
    { t: T('3. Ръбовете на отвора при делителната равнина – скосени 0,5 × 15°.', '3. The edges of the bore at the split – chamfered 0.5 × 15°.'), key: 'split' },
    { t: T('4. Неуказани допуски – ISO 2768-m.', '4. Unspecified tolerances – ISO 2768-m.') },
  ], 116);
  s += titleBlock(410, 287, {
    name: T('Горна вложка', 'Upper shell'),
    material: T(`C22 + ${LINING.name.split(' ')[0]}`, `C22 + ${LINING.name.split(' ')[0]}`),
    scale: '1:1',
    number: 'MD-PB-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T(`${comma(shellMass(), 2)} kg`, `${shellMass().toFixed(2)} kg`),
  });
  return s + sheetEnd();
}
