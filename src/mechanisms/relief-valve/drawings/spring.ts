/**
 * Detail drawing of the spring (scale 2:1): the spring at its free length, cut through the axis (the wire as small
 * hatched circles, the back halves of the coils as bands), and beside it the force–length diagram drawn to the same
 * heights, so that L₁, L₂ and Lc line up with the spring. The data table follows the usual content of a spring
 * drawing (EN 13906-1, ISO 2162-2). Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, circle, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, T, vd } from '../../common/drafting';
import { DE, DI, SPRING, V0, WIRE } from '../params';

const total = SPRING.nTotal ?? SPRING.nActive + 2;

export const springNotes: Record<string, DrawingNote> = {
  view: N(LT('Пружината в свободно състояние', 'The spring, free'), LT('Срязана по оста: телта се вижда като кръгчета, а задните половини на навивките – като наклонени ленти. Двете крайни навивки лягат плътно и са шлифовани.', 'Cut through the axis: the wire shows as small circles and the back halves of the coils as slanted bands. The two end coils lie close and are ground.')),
  L0: N(LT(`L₀ = ${SPRING.L0}`, `L₀ = ${SPRING.L0}`), LT('Свободната дължина. Мери се след като пружината е сгъстена веднъж до блок – тогава вече не се променя.', 'The free length. It is measured after the spring has been squeezed solid once – after that it no longer changes.')),
  De: N(LT(`De = ø${DE}`, `De = ø${DE}`), LT('Външният диаметър: пружината влиза в отвор ø31 на капака.', 'The outside diameter: the spring goes into the ø31 bore of the bonnet.')),
  Di: N(LT(`Di = ø${DI}`, `Di = ø${DI}`), LT('Вътрешният диаметър: шийките ø20,4 на конуса и шайбата центрират пружината.', 'The inside diameter: the ø20.4 spigots of the poppet and the plate centre the spring.')),
  d: N(LT(`Тел ø${SPRING.d}`, `Wire ø${SPRING.d}`), LT(`Патентована студено изтеглена тел EN 10270-1 – ${WIRE.grade}, Rm ${WIRE.Rm}…${WIRE.RmMax} MPa за ø${WIRE.d}.`, `Patented cold drawn wire EN 10270-1 – ${WIRE.grade}, Rm ${WIRE.Rm}…${WIRE.RmMax} MPa for ø${WIRE.d}.`)),
  ends: N(LT('Затворени и шлифовани краища', 'Closed and ground ends'), LT('Крайната навивка ляга върху следващата и се шлифова до плоско чело. Така пружината стои права и натиска равномерно.', 'The end coil lies on the next one and is ground to a flat face. So the spring stands square and presses evenly.')),
  diagram: N(LT('Диаграма F–L', 'F–L diagram'), LT('Силата расте линейно, докато дължината пада: F = R·(L₀ − L). Отбелязани са работните точки и блокът.', 'The force grows in a straight line as the length falls: F = R·(L₀ − L). The working points and the solid length are marked.')),
  F1: N(LT(`F₁ = ${comma(V0.F1, 0)} N при L₁`, `F₁ = ${V0.F1.toFixed(0)} N at L₁`), LT(`Сила при затворен клапан, ${V0.cfg.setBar} bar. Проверява се на стенд с допуск по EN 15800.`, `Force with the valve shut, ${V0.cfg.setBar} bar. Checked on a tester within the tolerance of EN 15800.`)),
  F2: N(LT(`F₂ = ${comma(V0.F2, 0)} N при L₂`, `F₂ = ${V0.F2.toFixed(0)} N at L₂`), LT(`Сила при пълен дебит ${V0.cfg.flow} l/min: само с ${comma(V0.F2 - V0.F1, 1)} N повече – ходът е ${comma(V0.lift, 2)} mm.`, `Force at the full flow of ${V0.cfg.flow} L/min: only ${(V0.F2 - V0.F1).toFixed(1)} N more – the lift is ${V0.lift.toFixed(2)} mm.`)),
  Fc: N(LT(`Блок Lc = ${V0.Lc}`, `Solid Lc = ${V0.Lc}`), LT(`Lc = n_t · d = ${total} · ${SPRING.d}. Силата там е ${comma(V0.Fc, 0)} N, τ = ${comma(V0.tauC, 0)} MPa < ${comma(V0.allow, 0)} – пружината е блокоустойчива.`, `Lc = n_t · d = ${total} · ${SPRING.d}. The force there is ${V0.Fc.toFixed(0)} N, τ = ${V0.tauC.toFixed(0)} MPa < ${V0.allow.toFixed(0)} – the spring is solid-safe.`)),
  Sa: N(LT(`Sa = ${comma(V0.Sa, 2)}`, `Sa = ${V0.Sa.toFixed(2)}`), LT('Най-малката сума от хлабини между работните навивки при L₂. Под нея навивките почват да се допират една по една и коравината расте.', 'The smallest sum of gaps between the active coils at L₂. Below it the coils start touching one by one and the rate climbs.')),
  wind: N(LT('Посока на навиване – дясна', 'Direction of winding – right'), LT('Като дясна резба. Важи, когато две пружини се слагат една в друга: тогава посоките са противоположни.', 'Like a right-hand thread. It matters when two springs are nested: then the directions are opposite.')),
  tol: N(LT('Допуски EN 15800, клас 2', 'Tolerances EN 15800, grade 2'), LT('Стандартът за допуските на студено навити натискни пружини: на D, L₀, силите, перпендикулярността и успоредността.', 'The standard for the tolerances of cold coiled compression springs: on D, L₀, the forces, squareness and parallelism.')),
  surface: N(LT('Повърхност', 'Surface'), LT('Омаслена: пружината работи в хидравлично масло и не ръждясва.', 'Oiled: the spring works in hydraulic oil and does not rust.')),
  solidSafe: N(LT('Блокоустойчива', 'Solid-safe'), LT('Не е нужно предварително „слягане“: напрежението на блок е под допустимото.', 'No pre-setting is needed: the stress at solid is below the allowed one.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Детайлен чертеж в мащаб 2:1, лист 2 от 3.', 'A detail drawing at 2:1, sheet 2 of 3.')),
};

export function springSvg(): string {
  let s = sheetStart() + moreHatches();
  const k = 2;
  const x0 = 100;
  const yb = 246; // bottom face of the spring on the sheet
  const X = (x: number): number => x0 + x * k;
  const Y = (v: number): number => yb - v * k;
  const d = SPRING.d;
  const n = SPRING.nActive;
  const rm = SPRING.D / 2;
  const L = SPRING.L0;
  const pa = (L - 2 * d) / n;
  const hOf = (t: number): number => (t <= 1 ? d * t : t <= 1 + n ? d + pa * (t - 1) : d + pa * n + d * (t - 1 - n));
  const clampH = (v: number): number => Math.min(L - d / 2, Math.max(d / 2, v));
  let v = '';
  // Behind the cut: the back halves of the coils, from the right cut (whole turns) up to the left cut (half turns).
  for (let t = 0; t < total; t += 1) {
    const yr = clampH(hOf(t));
    const yl = clampH(hOf(t + 0.5));
    v += line(X(rm), Y(yr + d / 2), X(-rm), Y(yl + d / 2), 'thick') + line(X(rm), Y(yr - d / 2), X(-rm), Y(yl - d / 2), 'thick');
  }
  for (let j = 0; j <= 2 * total; j++) {
    const t = j / 2;
    const yv = clampH(hOf(t));
    v += `<circle class="hatch" cx="${X((j % 2 ? -1 : 1) * rm)}" cy="${Y(yv)}" r="${d}"/>` + circle(X((j % 2 ? -1 : 1) * rm), Y(yv), d, 'thick');
  }
  // The ground faces.
  v += line(X(-DE / 2 - 1), Y(0), X(DE / 2 + 1), Y(0), 'thick') + line(X(-DE / 2 - 1), Y(L), X(DE / 2 + 1), Y(L), 'thick');
  s += note('view', v, { x: X(-DE / 2), y: Y(L), w: DE * k, h: L * k });
  s += line(x0, Y(-6), x0, Y(L + 6), 'center');
  s += note('ends', text(X(-DE / 2) - 3, Y(1.5), T('шлифовано', 'ground'), { size: 2.9, anchor: 'end' }), { x: X(-DE / 2) - 26, y: Y(1.5) - 4, w: 26, h: 6 });

  s += vd(X(-DE / 2) - 1, Y(0), X(-DE / 2) - 1, Y(L), X(-DE / 2) - 14, `L₀ = ${L}`, { note: 'L0' });
  s += hd(X(-DE / 2), Y(L), X(DE / 2), Y(L), Y(L) - 12, `ø${DE}`, { note: 'De' });
  s += hd(X(-DI / 2), Y(L), X(DI / 2), Y(L), Y(L) - 5, `ø${DI}`, { note: 'Di', size: 3 });
  const wy = clampH(hOf(4));
  s += note('d', line(X(rm + d), Y(wy), X(rm) + 20, Y(wy) + 10, 'thin') + text(X(rm) + 21, Y(wy) + 11, `ø${d}`, { size: 3.4, anchor: 'start' }), { x: X(rm), y: Y(wy) - 2, w: 34, h: 16 });

  // The F–L diagram: lengths on the same heights as the spring, the force to the right.
  const fx = 170;
  const kF = 0.11; // mm per N
  const FX = (F: number): number => fx + F * kF;
  let g = line(fx, Y(-4), fx, Y(L + 8), 'thick') + arrowHead(fx, Y(L + 8), -Math.PI / 2, 3);
  g += line(fx, Y(0), FX(900), Y(0), 'thick') + arrowHead(FX(900), Y(0), 0, 3);
  g += text(fx - 2, Y(L + 9), 'L', { size: 3.4, anchor: 'end' }) + text(FX(900), Y(0) + 11, 'F, N', { size: 3.2, anchor: 'end' });
  for (const F of [200, 400, 600, 800]) g += line(FX(F), Y(0), FX(F), Y(0) + 1.5, 'thin') + text(FX(F), Y(0) + 5, String(F), { size: 2.6 });
  g += polyline([[fx, Y(L)], [FX(V0.Fc), Y(V0.Lc)]], 'thick');
  // Dashed lines from the spring's heights across to the diagram.
  for (const Lx of [L, V0.L1, V0.Lc]) g += line(X(DE / 2) + 2, Y(Lx), fx, Y(Lx), 'thin');
  s += note('diagram', g, { x: fx, y: Y(L + 8), w: 900 * kF, h: (L + 8) * k });
  const pt = (key: string, F: number, Lx: number, lab: string, dy: number): string =>
    note(key, circle(FX(F), Y(Lx), 0.9, 'thick') + line(FX(F), Y(Lx), FX(F), Y(0), 'hidden-line') + text(FX(F) + 2, Y(Lx) + dy, lab, { size: 2.9, anchor: 'start' }), { x: FX(F) - 2, y: Y(Lx) - 4, w: 46, h: 8 });
  s += pt('F1', V0.F1, V0.L1, `F₁ = ${comma(V0.F1, 0)} / L₁ = ${comma(V0.L1, 1)}`, -2);
  s += pt('F2', V0.F2, V0.L2, `F₂ = ${comma(V0.F2, 0)} / L₂ = ${comma(V0.L2, 1)}`, 4.5);
  s += pt('Fc', V0.Fc, V0.Lc, `Fc = ${comma(V0.Fc, 0)} / Lc = ${V0.Lc}`, -2);
  s += note('Sa', line(fx - 6, Y(V0.Lc), fx - 6, Y(V0.Lc + V0.Sa), 'thick') + text(fx - 8, Y(V0.Lc + V0.Sa / 2) + 1, `Sa ${comma(V0.Sa, 2)}`, { size: 2.7, anchor: 'end' }), { x: fx - 26, y: Y(V0.Lc + V0.Sa) - 2, w: 22, h: V0.Sa * k + 4 });
  s += text(fx + 45, Y(L + 14), T('диаграма F–L', 'F–L diagram'), { size: 3.6, cls: 'label' });

  s += dataTable(282, 26, T('ДАННИ НА ПРУЖИНАТА', 'SPRING DATA'), [
    [T('тел', 'wire'), `EN 10270-1 – ${WIRE.grade}`, 'd'],
    [T('d / D / De / Di', 'd / D / De / Di'), `${d} / ${SPRING.D} / ${DE} / ${DI}`, 'De'],
    [T('навивки n / n_t', 'coils n / n_t'), `${n} / ${total}`, 'ends'],
    [T('L₀ / Lc', 'L₀ / Lc'), `${L} / ${V0.Lc}`, 'L0'],
    [T('коравина R', 'rate R'), `${comma(V0.R, 2)} N/mm`, 'diagram'],
    [T('F₁ при L₁', 'F₁ at L₁'), `${comma(V0.F1, 0)} N / ${comma(V0.L1, 1)}`, 'F1'],
    [T('F₂ при L₂', 'F₂ at L₂'), `${comma(V0.F2, 0)} N / ${comma(V0.L2, 1)}`, 'F2'],
    [T('посока на навиване', 'winding'), T('дясна', 'right'), 'wind'],
    [T('краища', 'ends'), T('затворени, шлифовани', 'closed, ground'), 'ends'],
  ], [50, 66]);
  s += notesBlock(282, 104, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Допуски по EN 15800, клас 2.', '1. Tolerances to EN 15800, grade 2.'), key: 'tol' },
    { t: T('2. Пружината е блокоустойчива.', '2. The spring is solid-safe.'), key: 'solidSafe' },
    { t: T('3. Повърхност – омаслена.', '3. Surface – oiled.'), key: 'surface' },
  ], 116);
  s += titleBlock(410, 287, {
    name: T('Пружина', 'Spring'),
    material: `${WIRE.grade} ø${WIRE.d}`,
    scale: '2:1',
    number: 'MD-RV-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('0,07 kg', '0.07 kg'),
  });
  return s + sheetEnd();
}
