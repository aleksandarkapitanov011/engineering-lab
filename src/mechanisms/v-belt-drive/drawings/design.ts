/**
 * The design sheet of the V-belt drive: the catalogue method step by step – design power, ratio and belt speed,
 * belt length and centre distance, arc of contact, rated power of one belt with its corrections, number of belts –
 * then the forces: tight and slack side, the static tension to fit, the deflection test and the load on the shafts,
 * with a bar picture of the strand forces against the Euler–Eytelwein limit. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, polyline, sheetEnd, sheetStart, text, titleBlock, arrowHead } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { BETA1_DEG, D0, D1, D2, KS, LD, MU_EFF, POWER_KW, RPM, SPA } from '../params';

const c = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));

export const designNotes: Record<string, DrawingNote> = {
  pd: N(LT('Изчислителна мощност', 'Design power'), LT(`P_d = P · Ks = ${comma(POWER_KW, 1)} · ${comma(KS, 1)} = ${comma(D0.Pd, 1)} kW. Ks = 1,2: вентилатор до 7,5 kW, двигател с нормален пусков момент, 16–24 часа на ден.`, `P_d = P · Ks = ${POWER_KW.toFixed(1)} · ${KS.toFixed(1)} = ${D0.Pd.toFixed(1)} kW. Ks = 1.2: a fan up to 7.5 kW, a motor with normal starting torque, 16–24 hours a day.`)),
  profile: N(LT('Избор на профила', 'Choosing the section'), LT(`Каталожната диаграма P_d – n₁ дава SPA за ${comma(D0.Pd, 1)} kW при ${RPM} min⁻¹. SPZ би искал повече ремъци, SPB – по-големи шайби.`, `The catalogue chart P_d – n₁ gives SPA for ${D0.Pd.toFixed(1)} kW at ${RPM} min⁻¹. SPZ would need more belts, SPB larger pulleys.`)),
  ratio: N(LT('Предавателно отношение', 'Ratio'), LT(`i = d₂/d₁ = ${D2}/${D1} = ${comma(D0.i, 3)}. Двата диаметъра са от стандартния ред; ø140 е над най-малкия разрешен за SPA (ø90) – голямата малка шайба огъва ремъка по-малко и той носи повече.`, `i = d₂/d₁ = ${D2}/${D1} = ${D0.i.toFixed(3)}. Both diameters are from the standard series; ø140 is above the smallest allowed for SPA (ø90) – a larger small pulley bends the belt less and it carries more.`)),
  v: N(LT('Скорост на ремъка', 'Belt speed'), LT(`v = π·d₁·n₁/60 000 = ${comma(D0.v, 2)} m/s. Най-добре 10–25 m/s: по-бавно ремъкът трябва да дърпа по-силно за същата мощност, по-бързо центробежната сила го отлепя от шайбите.`, `v = π·d₁·n₁/60,000 = ${D0.v.toFixed(2)} m/s. Best 10–25 m/s: slower, the belt must pull harder for the same power; faster, the centrifugal force lifts it off the pulleys.`)),
  length: N(LT('Дължина на ремъка', 'Belt length'), LT(`При желано междуосие 450 mm L = 2a + π(d₁ + d₂)/2 + (d₂ − d₁)²/4a = 1436 mm. Най-близката стандартна дължина е ${LD} mm; от нея се изчислява точното междуосие a = ${comma(D0.a, 1)} mm.`, `For a wanted centre distance of 450 mm, L = 2a + π(d₁ + d₂)/2 + (d₂ − d₁)²/4a = 1436 mm. The nearest standard length is ${LD} mm; the exact centre distance a = ${D0.a.toFixed(1)} mm follows from it.`)),
  beta: N(LT('Обхват и c₁', 'Arc of contact and c₁'), LT(`β₁ = 180° − 2·asin((d₂ − d₁)/2a) = ${comma(BETA1_DEG, 1)}°; по (d₂ − d₁)/a = ${comma((D2 - D1) / D0.a, 3)} таблицата дава c₁ = ${comma(D0.c1, 3)}.`, `β₁ = 180° − 2·asin((d₂ − d₁)/2a) = ${BETA1_DEG.toFixed(1)}°; for (d₂ − d₁)/a = ${((D2 - D1) / D0.a).toFixed(3)} the table gives c₁ = ${D0.c1.toFixed(3)}.`)),
  c3: N(LT('Коефициент на дължината c₃', 'Length factor c₃'), LT(`Каталогът дава мощността за ремък с дължина 2500 mm. По-късият ${LD} mm минава по-често през шайбите и се огъва повече пъти в секунда: c₃ = ${comma(D0.c3, 2)}.`, `The catalogue rates a belt 2500 mm long. The shorter ${LD} mm one runs round the pulleys more often and bends more times a second: c₃ = ${D0.c3.toFixed(2)}.`)),
  pn: N(LT('Мощност на един ремък', 'Power of one belt'), LT(`От таблицата за SPA при ø${D1} и ${RPM} min⁻¹: ${comma(D0.Pbasic, 2)} kW, плюс ${comma(D0.Padd, 2)} kW за i = ${comma(D0.i, 2)} (голямата шайба огъва ремъка по-малко). С поправките: (${comma(D0.Pbasic, 2)} + ${comma(D0.Padd, 2)}) · ${comma(D0.c1, 3)} · ${comma(D0.c3, 2)} = ${comma(D0.Pbelt, 2)} kW.`, `From the SPA table at ø${D1} and ${RPM} min⁻¹: ${D0.Pbasic.toFixed(2)} kW, plus ${D0.Padd.toFixed(2)} kW for i = ${D0.i.toFixed(2)} (the large pulley bends the belt less). Corrected: (${D0.Pbasic.toFixed(2)} + ${D0.Padd.toFixed(2)}) · ${D0.c1.toFixed(3)} · ${D0.c3.toFixed(2)} = ${D0.Pbelt.toFixed(2)} kW.`)),
  z: N(LT('Брой ремъци', 'Number of belts'), LT(`z = P_d / P_ремък = ${comma(D0.Pd, 1)} / ${comma(D0.Pbelt, 2)} = ${comma(D0.zExact, 2)} → ${D0.z}. Винаги се закръгля нагоре; повече от 6–8 ремъка на шайба значи, че трябва по-голям профил.`, `z = P_d / P_belt = ${D0.Pd.toFixed(1)} / ${D0.Pbelt.toFixed(2)} = ${D0.zExact.toFixed(2)} → ${D0.z}. Always rounded up; more than 6–8 belts on a pulley means the next larger section is wanted.`)),
  fu: N(LT('Полезна сила', 'Effective pull'), LT(`F_u = 1000·P_d/(z·v) = ${comma(D0.forces.Fu, 0)} N на ремък: разликата между опънатия и отпуснатия клон. Тя по радиуса на шайбата е моментът.`, `F_u = 1000·P_d/(z·v) = ${D0.forces.Fu.toFixed(0)} N a belt: the difference between the tight and the slack strand. Times the pulley radius it is the torque.`)),
  f12: N(LT('Опънат и отпуснат клон', 'Tight and slack side'), LT(`F₁ = F_u·1,25/c₁ + m′v² = ${comma(D0.forces.F1, 0)} N, F₂ = F_u·(1,25 − c₁)/c₁ + m′v² = ${comma(D0.forces.F2, 0)} N. При 180° методът работи с F₁/F₂ = 5.`, `F₁ = F_u·1.25/c₁ + m′v² = ${D0.forces.F1.toFixed(0)} N, F₂ = F_u·(1.25 − c₁)/c₁ + m′v² = ${D0.forces.F2.toFixed(0)} N. At 180° the method works with F₁/F₂ = 5.`)),
  fc: N(LT('Центробежна сила', 'Centrifugal force'), LT(`F_c = m′·v² = ${SPA.mass} · ${comma(D0.v, 1)}² = ${comma(D0.forces.Fc, 1)} N. Тя опъва и двата клона, без да притиска ремъка в канала – затова се вади, преди да се сравни с Ойлер.`, `F_c = m′·v² = ${SPA.mass} · ${D0.v.toFixed(1)}² = ${D0.forces.Fc.toFixed(1)} N. It pulls both strands without pressing the belt into the groove – so it is taken off before comparing with Euler.`)),
  t0: N(LT('Статично опъване', 'Static tension'), LT(`T₀ = 0,9·(F₁ + F₂)/2 = ${comma(D0.forces.T0, 0)} N на ремък – най-малкото. Нов ремък се опъва до 1,5·T₀, защото през първия ден сяда в канала и се отпуска.`, `T₀ = 0.9·(F₁ + F₂)/2 = ${D0.forces.T0.toFixed(0)} N a belt – the least. A new belt is tensioned to 1.5·T₀ because it seats in the groove and slackens during the first day.`)),
  test: N(LT('Проверка с динамометър', 'Checking with a spring scale'), LT(`По средата на клона (${comma(D0.span, 0)} mm) се натиска перпендикулярно, докато ремъкът се огъне с ${comma(D0.deflection, 1)} mm. Силата трябва да е между (T₀ + Y)/16 = ${comma(D0.testMin, 1)} N и (1,5·T₀ + Y)/16 = ${comma(D0.testMax, 1)} N, Y = ${comma(SPA.Y, 1)} N за SPA.`, `In the middle of the span (${D0.span.toFixed(0)} mm) the belt is pushed square to it until it deflects by ${D0.deflection.toFixed(1)} mm. The force must lie between (T₀ + Y)/16 = ${D0.testMin.toFixed(1)} N and (1.5·T₀ + Y)/16 = ${D0.testMax.toFixed(1)} N, Y = ${SPA.Y.toFixed(1)} N for SPA.`)),
  shaft: N(LT('Сила върху валовете', 'Load on the shafts'), LT(`F_a = 2·z·T₀·sin(β₁/2) = ${comma(D0.forces.shaftMin, 0)} N, при нови ремъци до ${comma(D0.forces.shaftMax, 0)} N. Двадесет пъти теглото на шайбата – по тази сила се проверяват лагерите и валът на двигателя.`, `F_a = 2·z·T₀·sin(β₁/2) = ${D0.forces.shaftMin.toFixed(0)} N, with new belts up to ${D0.forces.shaftMax.toFixed(0)} N. Twenty times the weight of the pulley – the bearings and the motor shaft are checked against it.`)),
  euler: N(LT('Границата на Ойлер', 'Euler’s limit'), LT(`Ремъкът не приплъзва, докато (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β₁) = e^(${comma(MU_EFF, 3)}·${comma(D0.beta1, 3)}) = ${comma(D0.euler, 2)}. Методът опъва ремъците точно до тази граница при изчислителната мощност; при номиналната остава резерв.`, `The belt does not slip while (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β₁) = e^(${MU_EFF.toFixed(3)}·${D0.beta1.toFixed(3)}) = ${D0.euler.toFixed(2)}. The method tensions the belts right to this limit at the design power; at the rated power a margin is left.`)),
  source: N(LT('Откъде са данните', 'Where the data come from'), LT('Мощността на ремъка, c₁, c₃, Ks и формулите за опъване са от каталога на един производител на тесни клинови ремъци по DIN 7753 / ISO 4184. Друг производител дава други стойности – за истински избор се ползва каталогът на доставчика.', 'The belt power, c₁, c₃, Ks and the tension formulas are from one maker’s catalogue of narrow V-belts to DIN 7753 / ISO 4184. Another maker gives other values – for a real choice the supplier’s catalogue is used.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Лист с изчислението на предавката, лист 3 от 3.', 'The design sheet of the drive, sheet 3 of 3.')),
};

export function designSvg(): string {
  let s = sheetStart() + moreHatches();
  s += dataTable(20, 24, T('1. ИЗБОР', '1. SELECTION'), [
    [T('мощност, обороти', 'power, speed'), `${c(POWER_KW)} kW, ${RPM} min⁻¹`],
    [T('изчислителна мощност P_d', 'design power P_d'), `${c(D0.Pd)} kW`, 'pd'],
    [T('профил', 'section'), 'SPA', 'profile'],
    [T('шайби d₁ / d₂', 'pulleys d₁ / d₂'), `ø${D1} / ø${D2}`, 'ratio'],
    [T('отношение i', 'ratio i'), c(D0.i, 3), 'ratio'],
    [T('скорост на ремъка v', 'belt speed v'), `${c(D0.v, 2)} m/s`, 'v'],
    [T('дължина Ld', 'length Ld'), `${LD} mm`, 'length'],
    [T('междуосие a', 'centre distance a'), `${c(D0.a, 1)} mm`, 'length'],
    [T('обхват β₁, c₁', 'arc β₁, c₁'), `${c(BETA1_DEG, 1)}°, ${c(D0.c1, 3)}`, 'beta'],
    [T('коефициент c₃', 'length factor c₃'), c(D0.c3, 2), 'c3'],
    [T('мощност на ремък', 'power of one belt'), `${c(D0.Pbelt, 2)} kW`, 'pn'],
    [T('брой ремъци z', 'number of belts z'), `${c(D0.zExact, 2)} → ${D0.z}`, 'z'],
  ], [86, 46]);
  s += dataTable(20, 120, T('2. СИЛИ НА РЕМЪК', '2. FORCES PER BELT'), [
    [T('полезна сила F_u', 'effective pull F_u'), `${c(D0.forces.Fu, 0)} N`, 'fu'],
    [T('опънат клон F₁', 'tight side F₁'), `${c(D0.forces.F1, 0)} N`, 'f12'],
    [T('отпуснат клон F₂', 'slack side F₂'), `${c(D0.forces.F2, 0)} N`, 'f12'],
    [T('центробежна F_c', 'centrifugal F_c'), `${c(D0.forces.Fc, 1)} N`, 'fc'],
    [T('статично опъване T₀', 'static tension T₀'), `${c(D0.forces.T0, 0)} N`, 't0'],
    [T('сила за проверка', 'test force'), `${c(D0.testMin, 0)}–${c(D0.testMax, 0)} N`, 'test'],
    [T('провисване', 'deflection'), `${c(D0.deflection, 1)} mm`, 'test'],
    [T('върху валовете', 'on the shafts'), `${c(D0.forces.shaftMin, 0)}–${c(D0.forces.shaftMax, 0)} N`, 'shaft'],
  ], [86, 46]);

  // Bars of power: what is needed against what the belts carry.
  const bx = 190;
  const by = 40;
  const kP = 14; // mm per kW
  let pw = text(bx, by - 8, T('МОЩНОСТ', 'POWER'), { size: 3.4, anchor: 'start', cls: 'label' });
  const bar = (y: number, v: number, label: string, hatch: string): string =>
    `<rect class="${hatch}" x="${bx}" y="${y}" width="${(v * kP).toFixed(2)}" height="9"/>` + polyline([[bx, y], [bx + v * kP, y], [bx + v * kP, y + 9], [bx, y + 9]], 'thin', true) + text(bx + v * kP + 2, y + 6.2, label, { size: 3, anchor: 'start' });
  pw += bar(by, POWER_KW, `P = ${c(POWER_KW)} kW`, 'hatch3');
  pw += bar(by + 14, D0.Pd, `P_d = ${c(D0.Pd)} kW`, 'hatch');
  for (let k = 0; k < D0.z; k++) pw += bar(by + 28 + k * 11, D0.Pbelt, T(`ремък ${k + 1}: ${comma(D0.Pbelt, 2)} kW`, `belt ${k + 1}: ${D0.Pbelt.toFixed(2)} kW`), 'hatch2');
  pw += line(bx + D0.Pd * kP, by - 3, bx + D0.Pd * kP, by + 28 + D0.z * 11 + 2, 'thick');
  s += note('z', pw, { x: bx, y: by - 12, w: 200, h: 40 + D0.z * 11 });

  // Strand forces against the Euler limit: the tight side may be at most e^(μ′β)·(F₂ − F_c) + F_c.
  const fx = 190;
  const fy = 130;
  const kF = 0.17; // mm per N
  let fz = text(fx, fy - 8, T('КЛОНОВЕТЕ НА ЕДИН РЕМЪК', 'THE STRANDS OF ONE BELT'), { size: 3.4, anchor: 'start', cls: 'label' });
  const fb = (y: number, v: number, label: string, hatch: string, key: string): string =>
    note(key, `<rect class="${hatch}" x="${fx}" y="${y}" width="${(v * kF).toFixed(2)}" height="9"/>` + polyline([[fx, y], [fx + v * kF, y], [fx + v * kF, y + 9], [fx, y + 9]], 'thin', true) + text(fx + v * kF + 2, y + 6.2, label, { size: 3, anchor: 'start' }), { x: fx, y, w: v * kF + 30, h: 9 });
  fz += fb(fy, D0.forces.F1, `F₁ = ${c(D0.forces.F1, 0)} N`, 'hatch', 'f12');
  fz += fb(fy + 13, D0.forces.F2, `F₂ = ${c(D0.forces.F2, 0)} N`, 'hatch3', 'f12');
  fz += fb(fy + 26, D0.forces.T0, `T₀ = ${c(D0.forces.T0, 0)} N`, 'hatch2', 't0');
  const lim = D0.euler * (D0.forces.F2 - D0.forces.Fc) + D0.forces.Fc;
  fz += note('euler', line(fx + lim * kF, fy - 4, fx + lim * kF, fy + 13, 'thick') + text(fx + lim * kF, fy - 5.5, T(`приплъзване при ${comma(lim, 0)} N`, `slip at ${lim.toFixed(0)} N`), { size: 2.9 }), { x: fx + lim * kF - 22, y: fy - 10, w: 44, h: 24 });
  s += fz;

  // The deflection test: the span with the force in the middle.
  const tx = 190;
  const ty = 200;
  const span = 120;
  let test = line(tx, ty, tx + span, ty, 'center') + polyline([[tx, ty], [tx + span / 2, ty + 7], [tx + span, ty]], 'thick');
  test += line(tx + span / 2, ty + 7, tx + span / 2, ty + 22, 'thin') + arrowHead(tx + span / 2, ty + 7.5, -Math.PI / 2, 3.2);
  test += text(tx + span / 2 + 3, ty + 20, `F = ${c(D0.testMin, 0)}–${c(D0.testMax, 0)} N`, { size: 3, anchor: 'start' });
  test += text(tx + span / 2, ty - 3, T(`клон ${comma(D0.span, 0)} mm, провисване ${comma(D0.deflection, 1)} mm`, `span ${D0.span.toFixed(0)} mm, deflection ${D0.deflection.toFixed(1)} mm`), { size: 3 });
  s += note('test', test, { x: tx, y: ty - 8, w: span, h: 32 });
  s += note('shaft', text(tx, ty + 36, T(`Сила върху валовете: ${comma(D0.forces.shaftMin, 0)}–${comma(D0.forces.shaftMax, 0)} N`, `Load on the shafts: ${D0.forces.shaftMin.toFixed(0)}–${D0.forces.shaftMax.toFixed(0)} N`), { size: 3.4, anchor: 'start', cls: 'label' }), { x: tx, y: ty + 30, w: 120, h: 8 });

  s += notesBlock(20, 196, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Данни за ремъка – от каталога на един производител по DIN 7753 / ISO 4184.', '1. Belt data – from one maker’s catalogue to DIN 7753 / ISO 4184.'), key: 'source' },
    { t: T('2. Сили в N на ремък, мощности в kW.', '2. Forces in N a belt, powers in kW.') },
  ], 150);
  s += titleBlock(410, 287, {
    name: T('Клиноремъчна предавка – изчисление', 'V-belt drive – design'),
    material: '—',
    scale: '—',
    number: 'MD-VB-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
