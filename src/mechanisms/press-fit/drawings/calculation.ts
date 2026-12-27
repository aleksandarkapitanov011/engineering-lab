/**
 * The calculation sheet of the shrink-fitted gear: the tolerance zones of the bore H7 and of the shaft zones n6 to u6
 * on ø50 with the smallest shaft the torque needs, the stresses across the hub wall and in the shaft at the largest
 * interference (Lamé), and tables of the fit, the pressure, the torque, the stresses and the mounting. Every number
 * comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { hubStressAt } from '../../../core/engineering';
import { arrowHead, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { D, DEFAULT_CONFIG, GEAR_STEEL, HEAT_MAX, HUB_D, J0, L_EFF, MU_PRESS, MU_SLIP, RZ, SHAFT_STEEL, S_SLIP_REQUIRED, UM_PER_MPA, ZONES, analyse } from '../params';

const nb = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const heat = Math.round(J0.heat / 10) * 10;
/** The smallest shaft (µm over the nominal size) that holds the torque with the asked safety, in the largest bore. */
const shaftNeeded = J0.hole.upper + J0.measuredNeeded;

export const calculationNotes: Record<string, DrawingNote> = {
  zones: N(
    LT('Полета на допуските', 'Tolerance zones'),
    LT(
      'Отворът H7 е общ; валът решава сглобката. Колкото по-високо е полето на вала, толкова по-голяма е стегнатостта – и най-малката, и най-голямата.',
      'The bore H7 is the same for all; the shaft decides the fit. The higher the shaft zone, the larger the interference – both the smallest and the largest.',
    ),
  ),
  needed: N(
    LT(`Нужен вал ≥ +${comma(shaftNeeded, 1)} µm`, `Shaft needed ≥ +${shaftNeeded.toFixed(1)} µm`),
    LT(
      `За да предаде ${comma(J0.T, 0)} N·m с ${comma(S_SLIP_REQUIRED, 1)} сигурност дори при най-малката стегнатост, валът трябва да е поне ${comma(J0.measuredNeeded, 1)} µm над най-големия отвор. s6 (от +${J0.shaft.lower}) е най-лекото поле, което стига.`,
      `To pass ${J0.T.toFixed(0)} N·m with a safety of ${S_SLIP_REQUIRED.toFixed(1)} even at the smallest interference, the shaft must be at least ${J0.measuredNeeded.toFixed(1)} µm over the largest bore. s6 (from +${J0.shaft.lower}) is the lightest zone that makes it.`,
    ),
  ),
  s6: N(LT('s6 – избраното поле', 's6 – the zone chosen'), LT(`Стегнатост ${J0.fit.min} … ${J0.fit.max} µm, натиск ${comma(J0.pMin, 1)} … ${comma(J0.pMax, 1)} MPa.`, `Interference ${J0.fit.min} … ${J0.fit.max} µm, pressure ${J0.pMin.toFixed(1)} … ${J0.pMax.toFixed(1)} MPa.`)),
  u6: (() => {
    const u = analyse({ ...DEFAULT_CONFIG, zone: 'u' });
    return N(
      LT('u6 – по-тежко', 'u6 – heavier'),
      LT(
        `Държи ${comma(u.Tslip, 0)} N·m, но главината стига ${comma(u.hub.tresca, 0)} MPa (сигурност ${comma(u.Shub, 2)}) и трябва да се нагрее до ${comma(u.heat, 0)} °C – над ${HEAT_MAX} °C.`,
        `It holds ${u.Tslip.toFixed(0)} N·m, but the hub reaches ${u.hub.tresca.toFixed(0)} MPa (safety ${u.Shub.toFixed(2)}) and has to be heated to ${u.heat.toFixed(0)} °C – over ${HEAT_MAX} °C.`,
      ),
    );
  })(),
  lame: N(
    LT('Напреженията по Ламе', 'The Lamé stresses'),
    LT(
      'В главината опънът по обиколката σt е най-голям при отвора и намалява навън; радиалният натиск σr е −p при отвора и 0 отвън. В плътния вал и двете са −p навсякъде.',
      'In the hub the hoop tension σt is largest at the bore and falls outwards; the radial stress σr is −p at the bore and 0 outside. In a solid shaft both are −p everywhere.',
    ),
  ),
  tresca: N(
    LT('Еквивалентно напрежение', 'Equivalent stress'),
    LT(
      `При отвора σ_екв = σt − σr = 2p / (1 − Q²) = ${comma(J0.hub.tresca, 0)} MPa (Треска, както в DIN 7190). Срещу Re = ${GEAR_STEEL.Re} MPa: сигурност ${comma(J0.Shub, 2)}.`,
      `At the bore σ_eq = σt − σr = 2p / (1 − Q²) = ${J0.hub.tresca.toFixed(0)} MPa (Tresca, as in DIN 7190). Against Re = ${GEAR_STEEL.Re} MPa: safety ${J0.Shub.toFixed(2)}.`,
    ),
  ),
  fit: N(LT('Сглобка', 'Fit'), LT('Граничните отклонения по ISO 286 и загубата от изглаждане по DIN 7190-1.', 'The limit deviations to ISO 286 and the loss on smoothing to DIN 7190-1.')),
  pressure: N(LT('Натиск', 'Pressure'), LT(`p = δ / K, K = d·2 / (E·(1 − Q²)) за еднакви стомани и плътен вал: ${comma(UM_PER_MPA, 3)} µm на MPa.`, `p = δ / K, K = d·2 / (E·(1 − Q²)) for equal steels and a solid shaft: ${UM_PER_MPA.toFixed(3)} µm per MPa.`)),
  torque: N(LT('Момент', 'Torque'), LT(`T = μ·p·π·d²·L / 2 с μ = ${comma(MU_SLIP, 2)} и L = ${L_EFF} mm (без канала за маслото).`, `T = μ·p·π·d²·L / 2 with μ = ${MU_SLIP.toFixed(2)} and L = ${L_EFF} mm (less the oil groove).`)),
  stress: N(LT('Напрежения', 'Stresses'), LT('При най-голямата стегнатост – най-лошият случай за главината.', 'At the largest interference – the worst case for the hub.')),
  mount: N(
    LT('Монтаж и демонтаж', 'Fitting and removal'),
    LT(
      `Нагряване: ϑ = 20 + (δmax + d/1000) / (α·d) = ${comma(J0.heat, 0)} °C. Студено пресоване с μ = ${comma(MU_PRESS, 2)}: ${comma(J0.pressForce / 1000, 0)} kN. Маслото за демонтаж – над най-големия контактен натиск.`,
      `Heating: ϑ = 20 + (δmax + d/1000) / (α·d) = ${J0.heat.toFixed(0)} °C. Pressing on cold with μ = ${MU_PRESS.toFixed(2)}: ${(J0.pressForce / 1000).toFixed(0)} kN. The oil for removal – above the largest contact pressure.`,
    ),
  ),
  assume: N(
    LT('Допускания', 'Assumptions'),
    LT('Еластични, дълги цилиндри (равнинно напрегнато състояние), равномерен натиск по дължината; триенето и грапавините – ориентировъчни.', 'Elastic, long cylinders (plane stress), the pressure even along the length; the friction and the roughness – estimated.'),
  ),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист на сглобката, лист 3 от 3.', 'The calculation sheet of the fit, sheet 3 of 3.')),
};

interface Chart {
  X(v: number): number;
  Y(v: number): number;
  s: string;
}

/** Axes with ticks for a small chart on the sheet (mm). */
function chart(x: number, y: number, w: number, h: number, xr: [number, number], yr: [number, number], xt: number[], yt: number[], xn: string, yn: string, xLabels = true): Chart {
  const X = (v: number): number => x + ((v - xr[0]) / (xr[1] - xr[0])) * w;
  const Y = (v: number): number => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
  const y0 = Y(Math.max(yr[0], Math.min(yr[1], 0)));
  let s = line(x, y0, x + w + 4, y0, 'thick') + arrowHead(x + w + 4, y0, 0, 3);
  s += line(x, y + h, x, y - 4, 'thick') + arrowHead(x, y - 4, -Math.PI / 2, 3);
  if (xLabels) for (const v of xt) s += line(X(v), y0, X(v), y0 + 1.5, 'thin') + text(X(v), y + h + 5, comma(v, 0), { size: 2.6 });
  for (const v of yt) s += line(x - 1.5, Y(v), x, Y(v), 'thin') + line(x, Y(v), x + w, Y(v), 'hidden-line') + text(x - 2.5, Y(v) + 1, comma(v, 0), { size: 2.6, anchor: 'end' });
  s += text(x + w + 4, y + h + 9, xn, { size: 2.9, anchor: 'end' }) + text(x + 2, y - 5, yn, { size: 2.9, anchor: 'start' });
  return { X, Y, s };
}

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  // 1. Tolerance zones on ø50: H7 and the shaft zones n6 … u6.
  const c1 = chart(34, 34, 160, 84, [0, 6], [0, 90], [], [0, 15, 30, 45, 60, 75, 90], '', T('отклонение, µm', 'deviation, µm'), false);
  s += c1.s;
  const box = (i: number, lo: number, hi: number, label: string, cls: string): string =>
    `<rect x="${c1.X(i + 0.2)}" y="${c1.Y(hi)}" width="${c1.X(i + 0.8) - c1.X(i + 0.2)}" height="${c1.Y(lo) - c1.Y(hi)}" class="${cls}"/>` +
    `<rect x="${c1.X(i + 0.2)}" y="${c1.Y(hi)}" width="${c1.X(i + 0.8) - c1.X(i + 0.2)}" height="${c1.Y(lo) - c1.Y(hi)}" class="thick" style="fill:none"/>` +
    text(c1.X(i + 0.5), c1.Y(0) + 5, label, { size: 3 }) + text(c1.X(i + 0.5), c1.Y(hi) - 1.5, `+${hi}`, { size: 2.5 }) + text(c1.X(i + 0.5), c1.Y(lo) + (lo > 0 ? 3.6 : -1), lo > 0 ? `+${lo}` : '', { size: 2.5 });
  s += note('zones', box(0, J0.hole.lower, J0.hole.upper, 'H7', 'hatch'), { x: c1.X(0.2), y: c1.Y(J0.hole.upper), w: c1.X(0.8) - c1.X(0.2), h: c1.Y(0) - c1.Y(J0.hole.upper) });
  ZONES.forEach((z, i) => {
    const a = analyse({ ...DEFAULT_CONFIG, zone: z });
    const key = z === 's' ? 's6' : z === 'u' ? 'u6' : 'zones';
    s += note(key, box(i + 1, a.shaft.lower, a.shaft.upper, `${z}6`, z === 's' ? 'hatch2' : 'hatch3'), { x: c1.X(i + 1.2), y: c1.Y(a.shaft.upper), w: c1.X(1.8) - c1.X(1.2), h: c1.Y(a.shaft.lower) - c1.Y(a.shaft.upper) });
  });
  s += note('needed', line(c1.X(0), c1.Y(shaftNeeded), c1.X(6), c1.Y(shaftNeeded), 'thick') + text(c1.X(0.1), c1.Y(shaftNeeded) + 4, T(`${comma(S_SLIP_REQUIRED, 1)}·T: ≥ +${comma(shaftNeeded, 1)}`, `${S_SLIP_REQUIRED.toFixed(1)}·T: ≥ +${shaftNeeded.toFixed(1)}`), { size: 2.7, anchor: 'start' }), { x: c1.X(0), y: c1.Y(shaftNeeded) - 2, w: 160, h: 8 });
  s += text(114, 24, T(`полета на допуските на ø${D} (ISO 286)`, `tolerance zones on ø${D} (ISO 286)`), { size: 3.4, cls: 'label' });

  // 2. Stresses across the shaft and the hub at the largest interference.
  const c2 = chart(34, 152, 160, 86, [0, 45], [-100, 250], [0, 10, 25, 40], [-100, -50, 0, 50, 100, 150, 200, 250], T('радиус r, mm', 'radius r, mm'), 'σ, MPa');
  s += c2.s;
  const p = J0.pMax;
  const rb = D / 2;
  const rh = HUB_D / 2;
  const pts = (fn: (r: number) => number): [number, number][] => Array.from({ length: 31 }, (_, i) => rb + ((rh - rb) * i) / 30).map((r) => [c2.X(r), c2.Y(fn(r))]);
  let lame = polyline(pts((r) => hubStressAt(p, D, HUB_D, r).hoop), 'thick') + polyline(pts((r) => hubStressAt(p, D, HUB_D, r).radial), 'thick');
  lame += polyline([[c2.X(0), c2.Y(-p)], [c2.X(rb), c2.Y(-p)]], 'thick');
  lame += line(c2.X(rb), c2.Y(-100), c2.X(rb), c2.Y(250), 'center') + line(c2.X(rh), c2.Y(-100), c2.X(rh), c2.Y(250), 'center');
  lame += text(c2.X(rb + 1), c2.Y(J0.hub.hoopBore) - 1.5, `σt = ${nb(J0.hub.hoopBore, 0)}`, { size: 2.7, anchor: 'start' });
  lame += text(c2.X(rb + 1), c2.Y(-p) + 4.5, `σr = −${nb(p, 0)}`, { size: 2.7, anchor: 'start' });
  lame += text(c2.X(rb / 2), c2.Y(-p) - 2, T(`вал: σt = σr = −${comma(p, 0)}`, `shaft: σt = σr = −${p.toFixed(0)}`), { size: 2.7 });
  lame += text(c2.X(rb / 2), c2.Y(205), T('вал', 'shaft'), { size: 2.8, cls: 'label' }) + text(c2.X((rb + rh) / 2) + 10, c2.Y(205), T('главина', 'hub'), { size: 2.8, cls: 'label' });
  s += note('lame', lame, { x: c2.X(0), y: c2.Y(250), w: 160, h: c2.Y(-100) - c2.Y(250) });
  s += note('tresca', line(c2.X(rb - 1), c2.Y(J0.hub.tresca), c2.X(rb + 3), c2.Y(J0.hub.tresca), 'thick') + text(c2.X(rb + 4), c2.Y(J0.hub.tresca) + 1, T(`σ_екв = ${comma(J0.hub.tresca, 0)}`, `σ_eq = ${J0.hub.tresca.toFixed(0)}`), { size: 2.7, anchor: 'start' }), { x: c2.X(rb), y: c2.Y(J0.hub.tresca) - 5, w: 40, h: 8 });
  s += text(114, 140, T(`напрежения при δmax = ${J0.fit.max} µm (p = ${comma(p, 1)} MPa)`, `stresses at δmax = ${J0.fit.max} µm (p = ${p.toFixed(1)} MPa)`), { size: 3.4, cls: 'label' });

  // 3. The torque the fit holds against the measured interference: a straight line from the smoothing loss.
  const c3 = chart(242, 186, 128, 46, [0, 60], [0, 2800], [0, 15, 30, 45, 60], [0, 700, 1400, 2100, 2800], T('стегнатост δ, µm', 'interference δ, µm'), 'T, N·m');
  s += c3.s;
  const tOf = (d: number): number => Math.max(0, (J0.Tslip * (d - J0.loss)) / (J0.fit.min - J0.loss));
  let t3 = `<rect x="${c3.X(J0.fit.min)}" y="${c3.Y(2800)}" width="${c3.X(J0.fit.max) - c3.X(J0.fit.min)}" height="${c3.Y(0) - c3.Y(2800)}" class="hatch3" style="opacity:0.55"/>`;
  t3 += polyline([0, J0.loss, 60].map((d) => [c3.X(d), c3.Y(Math.min(2800, tOf(d)))] as [number, number]), 'thick');
  t3 += line(c3.X(0), c3.Y(J0.T), c3.X(60), c3.Y(J0.T), 'thin') + text(c3.X(59), c3.Y(J0.T) - 1.2, `T = ${nb(J0.T, 0)}`, { size: 2.5, anchor: 'end' });
  t3 += line(c3.X(0), c3.Y(S_SLIP_REQUIRED * J0.T), c3.X(60), c3.Y(S_SLIP_REQUIRED * J0.T), 'hidden-line');
  t3 += text(c3.X((J0.fit.min + J0.fit.max) / 2), c3.Y(2500), 's6', { size: 2.8, cls: 'label' });
  s += note('torque', t3, { x: c3.X(0), y: c3.Y(2800), w: 128, h: 46 });
  s += text(306, 176, T('момент срещу стегнатостта', 'torque against the interference'), { size: 3.2, cls: 'label' });

  // Tables.
  s += dataTable(232, 24, T('СГЛОБКА', 'FIT'), [
    [T(`отвор ø${D} H7 / вал s6`, `bore ø${D} H7 / shaft s6`), `0…+${J0.hole.upper} / +${J0.shaft.lower}…+${J0.shaft.upper} µm`, 'fit'],
    [T('стегнатост мин / макс', 'interference min / max'), `${J0.fit.min} / ${J0.fit.max} µm`, 'fit'],
    [T(`изглаждане 0,4·(${RZ.shaft} + ${comma(RZ.bore, 1)})`, `smoothing 0.4·(${RZ.shaft} + ${RZ.bore})`), `${nb(J0.loss, 1)} µm`, 'fit'],
    [T('ефективна мин / макс', 'effective min / max'), `${nb(J0.effMin, 1)} / ${nb(J0.effMax, 1)} µm`, 'fit'],
  ], [80, 64]);
  s += dataTable(232, 63, T('НАТИСК И МОМЕНТ', 'PRESSURE AND TORQUE'), [
    [T(`Q = ${D}/${HUB_D}, K`, `Q = ${D}/${HUB_D}, K`), `${nb(D / HUB_D, 3)}, ${nb(UM_PER_MPA, 3)} µm/MPa`, 'pressure'],
    [T('натиск p мин / макс', 'pressure p min / max'), `${nb(J0.pMin, 1)} / ${nb(J0.pMax, 1)} MPa`, 'pressure'],
    [T(`момент T (${DEFAULT_CONFIG.power} kW, ${DEFAULT_CONFIG.rpm} min⁻¹)`, `torque T (${DEFAULT_CONFIG.power} kW, ${DEFAULT_CONFIG.rpm} min⁻¹)`), `${nb(J0.T, 0)} N·m`, 'torque'],
    [T('приплъзва при (p мин)', 'slips at (p min)'), `${nb(J0.Tslip, 0)} N·m, S = ${nb(J0.Sslip, 2)}`, 'torque'],
  ], [80, 64]);
  s += dataTable(232, 102, T('НАПРЕЖЕНИЯ (δ МАКС)', 'STRESSES (δ MAX)'), [
    [T('главина σt / σr при отвора', 'hub σt / σr at the bore'), `${nb(J0.hub.hoopBore, 0)} / −${nb(J0.pMax, 0)} MPa`, 'stress'],
    [T(`главина σ_екв / сигурност (Re ${GEAR_STEEL.Re})`, `hub σ_eq / safety (Re ${GEAR_STEEL.Re})`), `${nb(J0.hub.tresca, 0)} MPa / ${nb(J0.Shub, 2)}`, 'tresca'],
    [T(`вал σ_екв / сигурност (Re ${SHAFT_STEEL.Re})`, `shaft σ_eq / safety (Re ${SHAFT_STEEL.Re})`), `${nb(J0.pMax, 0)} MPa / ${nb(J0.Sshaft, 2)}`, 'stress'],
  ], [80, 64]);
  s += dataTable(232, 134, T('МОНТАЖ', 'FITTING'), [
    [T('нагряване на колелото', 'heating the gear'), `${nb(J0.heat, 0)} °C (≤ ${HEAT_MAX})`, 'mount'],
    [T('студено пресоване (δ макс)', 'pressing on cold (δ max)'), `${nb(J0.pressForce / 1000, 0)} kN`, 'mount'],
    [T('държи по оста (δ мин)', 'holds axially (δ min)'), `${nb(J0.holdForce / 1000, 1)} kN`, 'mount'],
    [T('масло за демонтаж', 'oil for removal'), `${J0.oilPressure} MPa`, 'mount'],
  ], [80, 64]);
  s += notesBlock(34, 252, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T(`1. Стомана E = 210 GPa, ν = 0,3, α = 11·10⁻⁶ 1/K; μ ${comma(MU_SLIP, 2)} в работа, ${comma(MU_PRESS, 2)} при пресоване (ориентировъчно).`, `1. Steel E = 210 GPa, ν = 0.3, α = 11·10⁻⁶ 1/K; μ ${MU_SLIP.toFixed(2)} in service, ${MU_PRESS.toFixed(2)} pressing on (estimated).`), key: 'assume' },
    { t: T(`2. Нагряване до ${heat} °C – индукционен нагревател или пещ.`, `2. Heating to ${heat} °C – an induction heater or an oven.`), key: 'mount' },
  ], 175);
  s += titleBlock(410, 287, {
    name: T('Набито колело – изчисление', 'Shrink-fitted gear – calculation'),
    material: '—',
    scale: '—',
    number: 'MD-PF-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
