/**
 * Sheet 1 of the superbike: kinematic diagram of the drive (ISO 3952) from the crankshaft through the primary
 * drive, the clutch and the six-speed gearbox to the chain and the rear wheel, with the gear data, the ratio
 * of every gear and the road speed and tractive force it gives.
 */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { bearing, gearRect, KIN, shaftLine, shaftNo } from '../../../ui/kinematic';
import { f, line, note, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { GEARS, Z_IDLER } from '../gearbox';
import { I_FINAL, I_PRIMARY, I_TOTAL, PRIMARY, Z_F, Z_R } from '../params';
import { N_RED, N_PEAK_TORQUE, gearRatio, speedKmh, totalRatio, tractive } from '../physics';
import { CHAIN } from '../sprocketData';
import { L, N, T, nb, table, tableH } from './kit';

import { SHEETS } from './assembly';
export { SHEETS };
const ORD = ['1-ва', '2-ра', '3-та', '4-та', '5-та', '6-та'];

const notes: Record<string, DrawingNote> = {
  scheme: N(
    L('Кинематична схема на задвижването', 'Kinematic diagram of the drive'),
    L(
      'Опростено изображение по ISO 3952: валовете са дебели линии, зъбните колела – правоъгълници, лагерите – знак с топче. Валовете са начертани успоредно, както лежат в мотора – напречно на посоката на движение. Дясната страна на мотора е вдясно.',
      'A simplified representation to ISO 3952: shafts are heavy lines, gears rectangles, bearings a symbol with a ball. The shafts are drawn side by side as they lie in the bike – across the direction of travel. The right side of the bike is on the right.',
    ),
  ),
  crank: N(
    L('Колянов вал и цилиндри', 'Crankshaft and cylinders'),
    L(
      'Четирите цилиндъра са в два реда под 90°. Мотовилките на преден и заден цилиндър лягат на обща шийка; двете шийки са на 70° една от друга (twin pulse). Валът се върти назад, срещу колелата.',
      'The four cylinders stand in two banks at 90°. The con rods of a front and a rear cylinder share a pin; the two pins are 70° apart (twin pulse). The shaft turns backwards, against the wheels.',
    ),
  ),
  primary: N(
    L('Първична предавка', 'Primary drive'),
    L(
      `От коляновия вал (z = ${PRIMARY.z1}) през междинното колело (z = ${Z_IDLER}) към коша на съединителя (z = ${PRIMARY.z2}). Междинното колело не влиза в отношението: iₚ = ${PRIMARY.z2}/${PRIMARY.z1} = ${nb(I_PRIMARY, 3)}; то само обръща посоката.`,
      `From the crankshaft (z = ${PRIMARY.z1}) through the idler (z = ${Z_IDLER}) to the clutch basket (z = ${PRIMARY.z2}). The idler does not enter the ratio: iₚ = ${PRIMARY.z2}/${PRIMARY.z1} = ${(I_PRIMARY).toFixed(3)}; it only reverses the direction.`,
    ),
  ),
  clutch: N(
    L('Многодисков съединител', 'Multi-plate clutch'),
    L(
      'Знакът – две срещуположни плочи – е фрикционен съединител. Кошът се върти свободно на първичния вал и му предава момента само когато пружините притискат дисковете.',
      'The symbol – two facing plates – is a friction clutch. The basket turns freely on the input shaft and passes the torque to it only while the springs press the plates together.',
    ),
  ),
  gearbox: N(
    L('Шестстепенна скоростна кутия', 'Six-speed gearbox'),
    L(
      'Шестте двойки колела са винаги зацепени. Колелата с „×“ са неподвижни на вала си; останалите се въртят свободно на изходящия вал, докато плъзгащо се колело с палци не заключи едно от тях. Начертано е включена 6-та предавка.',
      'The six gear pairs are always in mesh. Gears marked “×” are fixed to their shaft; the others turn freely on the output shaft until a sliding gear with dogs locks one of them. 6th gear is shown engaged.',
    ),
  ),
  chain: N(
    L('Верижна предавка', 'Chain drive'),
    L(
      `Ролкова верига ${CHAIN.name} (стъпка 5/8″ = ${nb(CHAIN.p, 3)} mm) от предното зъбно колело z = ${Z_F} на изходящия вал до задното z = ${Z_R} на главината. Отляво на мотора. i = ${Z_R}/${Z_F} = ${nb(I_FINAL, 3)}.`,
      `Roller chain ${CHAIN.name} (pitch 5/8″ = ${CHAIN.p.toFixed(3)} mm) from the front sprocket z = ${Z_F} on the output shaft to the rear one z = ${Z_R} on the hub. On the left of the bike. i = ${Z_R}/${Z_F} = ${I_FINAL.toFixed(3)}.`,
    ),
  ),
  wheel: N(
    L('Задно колело', 'Rear wheel'),
    L('Гума 200/60 ZR17, търкалящ радиус r = 336 mm. Теглителната сила на гумата е F = M·i·η/r.', 'Tyre 200/60 ZR17, rolling radius r = 336 mm. The tractive force of the tyre is F = M·i·η/r.'),
  ),
  table: N(
    L('Данни за колелата', 'Gear data'),
    L(
      'Брой зъби и предавателно число на всяка двойка. При скоростната кутия i намалява от 1-ва към 6-та: ниските предавки дават сила, високите – скорост.',
      'Tooth numbers and the ratio of every pair. In the gearbox i falls from 1st to 6th: the low gears give force, the high ones speed.',
    ),
  ),
  gears: N(
    L('Предавки', 'Gears'),
    L(
      `Общото отношение е произведение на трите стъпала. Скоростта е при ${N_RED} min⁻¹ (ограничителят), силата – при максималния момент (${N_PEAK_TORQUE} min⁻¹), с к.п.д. η = 0,92.`,
      `The overall ratio is the product of the three stages. The speed is at ${N_RED} rpm (the rev limiter), the force at peak torque (${N_PEAK_TORQUE} rpm), with an efficiency η = 0.92.`,
    ),
  ),
  ratio: N(
    L('Предавателно отношение', 'Overall ratio'),
    L('Отношенията се умножават, не се събират. Междинното колело се съкращава.', 'The ratios multiply, they do not add. The idler cancels out.'),
  ),
  legend: N(
    L('Условни означения', 'Symbols'),
    L('Знаците по ISO 3952, които са на схемата.', 'The ISO 3952 symbols used on the diagram.'),
  ),
  title: N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.')),
};

/** Sheet x of a position across the bike (mm, z: + right). */
const X = (z: number): number => 150 + 0.8 * z;

function render(): string {
  let s = sheetStart();
  let k = '';
  // Shaft heights: crank, idler, input (main), output (counter), rear axle.
  const rc = 13.6;
  const ri = (rc * Z_IDLER) / PRIMARY.z1;
  const rk = (rc * PRIMARY.z2) / PRIMARY.z1;
  const yC = 52;
  const yI = yC + rc + ri;
  const yM = yI + ri + rk;
  const A = 30; // gearbox pairs: half-heights add up to A
  const yS = yM + A;
  const yW = 222;
  const xP = X(86);
  // Crankshaft with two throws (pins 70° apart) and the four cylinders.
  k += shaftLine(X(-95), yC, X(100), yC);
  for (const [pz, up] of [
    [-50, 1],
    [50, -1],
  ] as const) {
    const x0 = X(pz - 20);
    const x1 = X(pz + 20);
    const yp = yC - up * 9;
    k += `<path class="thick" style="fill:none" d="M${f(x0)} ${yC}V${f(yp)}H${f(x1)}V${yC}"/>`;
  }
  for (const [cz, pz, up] of [
    [-60, -50, 1],
    [-40, -50, 1],
    [40, 50, -1],
    [60, 50, -1],
  ] as const) {
    const x = X(cz);
    const top = 16;
    const bot = 34;
    k += line(x - 6, top, x - 6, bot) + line(x + 6, top, x + 6, bot) + line(x - 7.5, top, x + 7.5, top);
    const py = up > 0 ? 27 : 25;
    k += `<rect class="thick" x="${f(x - 5)}" y="${py - 3}" width="10" height="6" style="fill:${KIN.MACHINE}"/>`;
    k += line(x, py + 3, X(pz) + (cz < pz ? -2 : 2), yC - up * 9, 'thin');
  }
  k += T(X(0), 26, L('V4, 90°', 'V4, 90°'), { size: 3, cls: 'label' });
  for (const bz of [-80, 0, 75]) k += bearing(X(bz), yC);
  // Primary drive: crank gear, idler, clutch basket.
  k += gearRect(xP, yC, rc, 0, true);
  k += shaftLine(xP - 10, yI, xP + 10, yI) + gearRect(xP, yI, ri);
  k += shaftNo(xP + 18, yI, 'II');
  // Input shaft with the clutch at the right end and the six gears (fixed to it).
  k += shaftLine(X(-40), yM, X(120), yM) + gearRect(xP, yM, rk);
  k += line(X(100) - 2, yM - 10, X(100) - 2, yM + 10) + line(X(100) + 2, yM - 10, X(100) + 2, yM + 10);
  k += line(xP + 4.5, yM - 6, X(100) - 2, yM - 6, 'thin') + line(xP + 4.5, yM + 6, X(100) - 2, yM + 6, 'thin');
  // Output shaft: free gears (no ×) except 6th, the front sprocket on the left end.
  k += shaftLine(X(-150), yS, X(85), yS);
  GEARS.forEach((g, i) => {
    const rm = (A * g.z1) / (g.z1 + g.z2);
    const rs = A - rm;
    const x = X(g.at);
    k += gearRect(x, yM, rm, 0, true) + gearRect(x, yS, rs, 0, i === GEARS.length - 1);
    k += text(x, yS + rs + 4.5, `${i + 1}`, { size: 3, cls: 'label' });
  });
  for (const bz of [-34, 80]) k += bearing(X(bz), yM);
  for (const bz of [-76, 80]) k += bearing(X(bz), yS);
  // Chain drive on the left: sprockets and the chain between them.
  const xc = X(-140);
  const rf = 8;
  const rr = (rf * Z_R) / Z_F;
  k += gearRect(xc, yS, rf, 0, true);
  k += shaftLine(X(-150), yW, X(150), yW) + gearRect(xc, yW, rr, 0, true);
  for (const dx of [-3, 3]) {
    k += line(xc + dx, yS + rf, xc + dx, yW - rr, 'thin');
    for (let y = yS + rf + 3; y < yW - rr - 1; y += 5) k += `<circle class="thin" cx="${f(xc + dx)}" cy="${f(y)}" r="0.9" style="fill:#fff"/>`;
  }
  // Rear wheel on the axle, bearings in the hub.
  k += `<rect class="thick" x="${f(X(0) - 13)}" y="${yW - 26}" width="26" height="52" rx="5" style="fill:#2a2e35;fill-opacity:0.12"/>`;
  k += line(X(0) - 13, yW, X(0) + 13, yW, 'center');
  for (const bz of [-60, 60]) k += bearing(X(bz), yW, false, false);
  // Shaft numbers.
  k += shaftNo(X(-95) - 9, yC, 'I') + shaftNo(X(-40) - 9, yM, 'III') + shaftNo(X(-150) - 9, yS, 'IV') + shaftNo(X(150) + 9, yW, 'V');
  // Notes on the parts.
  s += note('crank', T(X(-28), yC + 13, L('колянов вал', 'crankshaft'), { size: 2.8 }), { x: X(-28) - 20, y: yC + 8, w: 40, h: 7 });
  s += note('primary', T(xP + 16, yC - 4, L(`z ${PRIMARY.z1} / ${Z_IDLER} / ${PRIMARY.z2}`, `z ${PRIMARY.z1} / ${Z_IDLER} / ${PRIMARY.z2}`), { size: 2.9, anchor: 'start' }) + T(xP + 16, yC + 2, L('първична', 'primary'), { size: 2.6, anchor: 'start', cls: 'label tb-label' }), { x: xP + 14, y: yC - 8, w: 40, h: 13 });
  s += note('clutch', T(X(100) + 6, yM + 3, L('съединител', 'clutch'), { size: 2.8, anchor: 'start' }), { x: X(100) - 4, y: yM - 4, w: 40, h: 10 });
  s += note('gearbox', T(X(25), yS + 26, L('скоростна кутия (6-та)', 'gearbox (6th)'), { size: 3, cls: 'label' }), { x: X(-25), y: yS + 20, w: 80, h: 8 });
  s += note('chain', T(xc + 6, (yS + yW) / 2, L(`верига ${CHAIN.name}`, `chain ${CHAIN.name}`), { size: 3, anchor: 'start' }) + T(xc + 6, (yS + yW) / 2 + 6, L(`z ${Z_F} / ${Z_R}`, `z ${Z_F} / ${Z_R}`), { size: 2.9, anchor: 'start' }), { x: xc + 4, y: (yS + yW) / 2 - 6, w: 34, h: 14 });
  s += note('wheel', T(X(0) + 18, yW + 18, L('задно колело', 'rear wheel'), { size: 2.9, anchor: 'start' }), { x: X(0) + 16, y: yW + 13, w: 40, h: 8 });
  s += note('scheme', k + T(26, 20, L('КИНЕМАТИЧНА СХЕМА', 'KINEMATIC DIAGRAM'), { size: 3.6, anchor: 'start', cls: 'label' }) + T(26, 27, L('на задвижването', 'of the drive'), { size: 3.2, anchor: 'start', cls: 'label' }), { x: 24, y: 14, w: 64, h: 15 });

  // Legend (bottom left).
  const lx = 26;
  const ly = 256;
  let lg = T(lx, ly, L('УСЛОВНИ ОЗНАЧЕНИЯ (ISO 3952)', 'SYMBOLS (ISO 3952)'), { size: 3, anchor: 'start', cls: 'label' });
  const items: [string, ReturnType<typeof L>][] = [
    [gearRect(6, 0, 5, 0, true), L('колело, неподвижно на вала', 'gear fixed to its shaft')],
    [gearRect(6, 0, 5), L('колело, свободно на вала', 'gear free on its shaft')],
    [line(4, -5, 4, 5) + line(8, -5, 8, 5), L('фрикционен съединител', 'friction clutch')],
    [bearing(6, 0, false, false), L('лагер', 'bearing')],
  ];
  items.forEach(([sym, lab], i) => {
    const cx = lx + (i % 2) * 100;
    const cy = ly + 10 + Math.floor(i / 2) * 13;
    lg += `<g transform="translate(${cx} ${cy})">${sym}</g>` + T(cx + 18, cy + 1.6, lab, { size: 2.8, anchor: 'start' });
  });
  s += note('legend', lg, { x: lx - 2, y: ly - 6, w: 200, h: 34 });

  // Tables (right).
  const tx = 262;
  let ty = 18;
  const gearRows: (ReturnType<typeof L> | string)[][] = [
    [L('Двойка', 'Pair'), 'z₁', 'z₂', 'i'],
    [L('първична', 'primary'), `${PRIMARY.z1}`, `${PRIMARY.z2}`, nb(I_PRIMARY, 3)],
    ...GEARS.map((g, i) => [L(`${ORD[i]} предавка`, `gear ${i + 1}`), `${g.z1}`, `${g.z2}`, nb(gearRatio(i), 3)]),
    [L('верига', 'chain'), `${Z_F}`, `${Z_R}`, nb(I_FINAL, 3)],
  ];
  s += note('table', table(tx, ty, L('ДАННИ ЗА КОЛЕЛАТА', 'GEAR DATA'), [52, 26, 26, 40], gearRows), { x: tx, y: ty, w: 144, h: tableH(gearRows.length) });
  ty += tableH(gearRows.length) + 6;
  const spRows: (ReturnType<typeof L> | string)[][] = [
    [L('Предавка', 'Gear'), L('i общо', 'i overall'), 'v max, km/h', 'F, N'],
    ...GEARS.map((_, i) => [`${i + 1}`, nb(totalRatio(i), 2), nb(speedKmh(N_RED, i), 0), nb(Math.round(tractive(N_PEAK_TORQUE, i) / 10) * 10, 0)]),
  ];
  s += note('gears', table(tx, ty, L('ПРЕДАВКИ', 'GEARS'), [30, 34, 40, 40], spRows), { x: tx, y: ty, w: 144, h: tableH(spRows.length) });
  ty += tableH(spRows.length) + 10;
  let r = T(tx, ty, L('ПРЕДАВАТЕЛНО ОТНОШЕНИЕ (6-та)', 'OVERALL RATIO (6th)'), { size: 3, anchor: 'start', cls: 'label' });
  r += text(tx, ty + 8, `i = iₚ · i₆ · iᵥ = ${nb(I_PRIMARY, 3)} · ${nb(gearRatio(GEARS.length - 1), 3)} · ${nb(I_FINAL, 3)}`, { size: 3.2, anchor: 'start' });
  r += text(tx, ty + 18, `i = ${nb(I_TOTAL, 2)}`, { size: 4.6, anchor: 'start', cls: 'title-big' });
  r += text(tx + 40, ty + 18, `F = M · i · η / r`, { size: 3, anchor: 'start' });
  s += note('ratio', r, { x: tx - 2, y: ty - 6, w: 146, h: 28 });

  s += titleBlock(410, 287, {
    name: lt(L('Пистов мотор – задвижване', 'Track bike – drive train')),
    material: lt(L('Кинематична схема', 'Kinematic diagram')),
    scale: '—',
    number: 'EL-SB-000',
    author: 'Mechanical Design',
    date: '2026',
    sheet: `1/${SHEETS}`,
  });
  return s + sheetEnd();
}

export const schemeSheet: DrawingDef = { id: 'scheme', title: L('Схема на задвижването', 'Drive diagram'), render, notes };
