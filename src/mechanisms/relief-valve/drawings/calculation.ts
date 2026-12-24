/**
 * The calculation sheet of the valve: the setting against the turns of the screw with the gap and the solid limits,
 * the p–Q characteristic, and tables of the valve, the spring, the stress and the stability checks. Every number
 * comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, circle, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { AREA, BAR, G_WIRE, E_WIRE, NU_GUIDED, OIL, RANGE_BAR, SCREW, SEAT, SPRING, V0, WIRE, flowPoint } from '../params';

const bar = (p: number): number => p / BAR;

export const calculationNotes: Record<string, DrawingNote> = {
  setLine: N(LT('Настройка по оборотите', 'Setting by the turns'), LT(`p = R·P_h·N / A: ${comma(V0.barPerTurn, 2)} bar на оборот. Правата спира на блоковата дължина.`, `p = R·P_h·N / A: ${V0.barPerTurn.toFixed(2)} bar a turn. The line stops at the solid length.`)),
  range: N(LT(`Обхват ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar`, `Range ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar`), LT('Обхватът, за който е изчислен клапанът с тази пружина. За по-високо налягане – по-корава пружина, не повече обороти.', 'The range the valve is designed for with this spring. For a higher pressure – a stiffer spring, not more turns.')),
  gapLimit: N(LT(`Граница на хлабините ${comma(V0.pGapLimit, 0)} bar`, `Gap limit ${V0.pGapLimit.toFixed(0)} bar`), LT('Над нея сумата от хлабините при пълен дебит пада под Sa.', 'Above it the sum of the gaps at full flow falls below Sa.')),
  solidLimit: N(LT(`Блок ${comma(bar(V0.pSolid), 0)} bar`, `Solid ${bar(V0.pSolid).toFixed(0)} bar`), LT('Тук пружината е на блок: клапанът вече не може да се отвори. Затова обхватът спира далеч под нея.', 'Here the spring is solid: the valve can no longer open. That is why the range stops well below it.')),
  pq: N(LT('Характеристика p–Q', 'p–Q characteristic'), LT('Налягането пред клапана расте с дебита, защото ходът сгъстява пружината още. Силата на струята е пренебрегната – истинската крива е по-стръмна.', 'The pressure before the valve grows with the flow, because the lift squeezes the spring further. The force of the jet is left out – the real curve is steeper.')),
  orifice: N(LT('Процеп на конуса', 'Gap at the cone'), LT(`Q = C_d·π·d_s·h·sin α·√(2Δp/ρ), C_d = ${OIL.cd}, ρ = ${OIL.rho} kg/m³ (ориентировъчно).`, `Q = C_d·π·d_s·h·sin α·√(2Δp/ρ), C_d = ${OIL.cd}, ρ = ${OIL.rho} kg/m³ (estimated).`)),
  valve: N(LT('Клапан', 'Valve'), LT('Площта на седлото и силата на пружината дават настройката; ходът и налягането при пълен дебит – от процепа.', 'The area of the seat and the force of the spring give the setting; the lift and the pressure at full flow come from the gap.')),
  heat: N(LT('Топлина', 'Heat'), LT('Целият дебит над клапана: P = p·Q / 60. Ако клапанът прелива дълго, агрегатът има нужда от охладител.', 'The whole flow over the valve: P = p·Q / 60. If the valve spills for long the power unit needs a cooler.')),
  spring: N(LT('Пружина', 'Spring'), LT('Коравина, работна дължина и запасът до блок. Lc + Sa е най-късата допустима работна дължина.', 'Rate, working length and the margin to solid. Lc + Sa is the shortest allowed working length.')),
  stress: N(LT('Напрежения', 'Stresses'), LT('Статична проверка по EN 13906-1: τ без коефициента k срещу 0,5·Rm. τk с k е върхът отвътре на навивката – за умора.', 'Static check by EN 13906-1: τ without the factor k against 0.5·Rm. τk with k is the peak inside the coil – for fatigue.')),
  rm: N(LT(`Rm = ${WIRE.Rm} MPa`, `Rm = ${WIRE.Rm} MPa`), LT(`Долната граница на якостта за тел ${WIRE.grade} ø${WIRE.d} по EN 10270-1 (горната е ${WIRE.RmMax}).`, `The lower limit of the strength of ${WIRE.grade} wire ø${WIRE.d} to EN 10270-1 (the upper is ${WIRE.RmMax}).`)),
  stability: N(LT('Устойчивост и трептения', 'Stability and vibration'), LT('Изкълчване по EN 13906-1 за трите случая на опиране и първата собствена честота на навивките.', 'Buckling by EN 13906-1 for the three seatings of the ends and the first natural frequency of the coils.')),
  assume: N(LT('Допускания', 'Assumptions'), LT('Силата на струята, триенето на конуса и инерцията са пренебрегнати; маслото е несвиваемо.', 'The jet force, the friction of the poppet and the inertia are left out; the oil is incompressible.')),
  units: N(LT('Единици', 'Units'), LT('Налягане в bar (1 bar = 0,1 MPa), сили в N, напрежения в MPa, размери в mm.', 'Pressure in bar (1 bar = 0.1 MPa), forces in N, stresses in MPa, sizes in mm.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист на клапана, лист 3 от 3.', 'The calculation sheet of the valve, sheet 3 of 3.')),
};

interface Chart {
  X(v: number): number;
  Y(v: number): number;
  s: string;
}

/** Axes with ticks for a small chart on the sheet (mm). */
function chart(x: number, y: number, w: number, h: number, xr: [number, number], yr: [number, number], xt: number[], yt: number[], xn: string, yn: string): Chart {
  const X = (v: number): number => x + ((v - xr[0]) / (xr[1] - xr[0])) * w;
  const Y = (v: number): number => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
  let s = line(x, y + h, x + w + 4, y + h, 'thick') + arrowHead(x + w + 4, y + h, 0, 3);
  s += line(x, y + h, x, y - 4, 'thick') + arrowHead(x, y - 4, -Math.PI / 2, 3);
  for (const v of xt) s += line(X(v), y + h, X(v), y + h + 1.5, 'thin') + text(X(v), y + h + 5, comma(v, Number.isInteger(v) ? 0 : 1), { size: 2.6 });
  for (const v of yt) s += line(x - 1.5, Y(v), x, Y(v), 'thin') + line(x, Y(v), x + w, Y(v), 'hidden-line') + text(x - 2.5, Y(v) + 1, comma(v, 0), { size: 2.6, anchor: 'end' });
  s += text(x + w + 4, y + h + 9, xn, { size: 2.9, anchor: 'end' }) + text(x + 2, y - 5, yn, { size: 2.9, anchor: 'start' });
  return { X, Y, s };
}

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  // 1. Setting against the turns of the screw.
  const nSolid = (SPRING.L0 - V0.Lc) / SCREW.pitch;
  const c1 = chart(34, 36, 150, 80, [0, 25], [0, 180], [0, 5, 10, 15, 20, 25], [0, 60, 120, 180], T('обороти N', 'turns N'), 'p, bar');
  s += c1.s;
  s += note('range', `<rect x="${c1.X(0)}" y="${c1.Y(RANGE_BAR[1])}" width="${c1.X(25) - c1.X(0)}" height="${c1.Y(RANGE_BAR[0]) - c1.Y(RANGE_BAR[1])}" class="hatch3" style="opacity:0.55"/>` + text(c1.X(0.5), c1.Y(RANGE_BAR[0]) - 2, T(`обхват ${RANGE_BAR[0]}…${RANGE_BAR[1]}`, `range ${RANGE_BAR[0]}…${RANGE_BAR[1]}`), { size: 2.7, anchor: 'start' }), { x: c1.X(0), y: c1.Y(RANGE_BAR[1]), w: 150, h: c1.Y(RANGE_BAR[0]) - c1.Y(RANGE_BAR[1]) });
  s += note('setLine', polyline([[c1.X(0), c1.Y(0)], [c1.X(nSolid), c1.Y(bar(V0.pSolid))]], 'thick') + circle(c1.X(V0.turns), c1.Y(V0.cfg.setBar), 1, 'thick') + text(c1.X(V0.turns) + 2, c1.Y(V0.cfg.setBar) + 4, `${comma(V0.turns, 1)} / ${V0.cfg.setBar} bar`, { size: 2.7, anchor: 'start' }), { x: c1.X(0), y: c1.Y(bar(V0.pSolid)), w: c1.X(nSolid) - c1.X(0), h: c1.Y(0) - c1.Y(bar(V0.pSolid)) });
  s += note('gapLimit', line(c1.X(0), c1.Y(V0.pGapLimit), c1.X(25), c1.Y(V0.pGapLimit), 'thin') + text(c1.X(25), c1.Y(V0.pGapLimit) - 1.5, `Lc + Sa: ${comma(V0.pGapLimit, 0)}`, { size: 2.7, anchor: 'end' }), { x: c1.X(12), y: c1.Y(V0.pGapLimit) - 5, w: 75, h: 6 });
  s += note('solidLimit', line(c1.X(0), c1.Y(bar(V0.pSolid)), c1.X(25), c1.Y(bar(V0.pSolid)), 'thick') + text(c1.X(25), c1.Y(bar(V0.pSolid)) - 1.5, T(`блок: ${comma(bar(V0.pSolid), 0)}`, `solid: ${bar(V0.pSolid).toFixed(0)}`), { size: 2.7, anchor: 'end' }), { x: c1.X(12), y: c1.Y(bar(V0.pSolid)) - 5, w: 75, h: 6 });
  s += text(109, 26, T('настройка с винта', 'setting with the screw'), { size: 3.4, cls: 'label' });

  // 2. The p–Q characteristic.
  const p0 = V0.cfg.setBar;
  const c2 = chart(34, 150, 150, 80, [0, 35], [p0 - 1, p0 + 3], [0, 10, 20, 30], [p0 - 1, p0, p0 + 1, p0 + 2, p0 + 3], 'Q, l/min', 'p, bar');
  s += c2.s;
  const pts: [number, number][] = Array.from({ length: 36 }, (_, i) => i).map((q) => [c2.X(q), c2.Y(bar(flowPoint(q, V0.F1, V0.R).p))]);
  s += note('pq', polyline(pts, 'thick') + circle(c2.X(V0.cfg.flow), c2.Y(bar(V0.pFull)), 1, 'thick') + text(c2.X(V0.cfg.flow) - 2, c2.Y(bar(V0.pFull)) - 3, `${comma(bar(V0.pFull), 2)} bar / ${V0.cfg.flow} l/min`, { size: 2.7, anchor: 'end' }), { x: c2.X(0), y: c2.Y(p0 + 2), w: 150, h: c2.Y(p0) - c2.Y(p0 + 2) + 4 });
  s += note('orifice', text(c2.X(1), c2.Y(p0 + 2.5), `h = ${comma(V0.lift, 3)} mm, α = ${SEAT.halfAngle}°`, { size: 2.8, anchor: 'start' }), { x: c2.X(1), y: c2.Y(p0 + 2.5) - 4, w: 60, h: 6 });
  s += text(109, 140, T('характеристика p–Q', 'p–Q characteristic'), { size: 3.4, cls: 'label' });

  // Tables.
  s += dataTable(232, 24, T('КЛАПАН', 'VALVE'), [
    [T('седло d_s / площ A', 'seat d_s / area A'), `ø${SEAT.d} / ${comma(AREA, 2)} mm²`, 'valve'],
    [T('настройка / F₁', 'setting / F₁'), `${V0.cfg.setBar} bar / ${comma(V0.F1, 1)} N`, 'valve'],
    [T('ход при Q', 'lift at Q'), `${comma(V0.lift, 3)} mm`, 'orifice'],
    [T('p при пълен дебит', 'p at full flow'), `${comma(bar(V0.pFull), 2)} bar (+${comma(100 * V0.override, 2)} %)`, 'pq'],
    [T('топлина при пълен дебит', 'heat at full flow'), `${comma(V0.heatKw, 2)} kW`, 'heat'],
  ], [74, 70]);
  s += dataTable(232, 68, T('ПРУЖИНА', 'SPRING'), [
    [T('коравина R', 'rate R'), `${comma(V0.R, 2)} N/mm`, 'spring'],
    [T('s₁ / L₁ / L₂', 's₁ / L₁ / L₂'), `${comma(V0.s1, 2)} / ${comma(V0.L1, 2)} / ${comma(V0.L2, 2)}`, 'spring'],
    [T('Lc + Sa', 'Lc + Sa'), `${V0.Lc} + ${comma(V0.Sa, 2)} = ${comma(V0.Lc + V0.Sa, 2)}`, 'spring'],
    [T('настройка на оборот', 'setting a turn'), `${comma(V0.barPerTurn, 2)} bar`, 'setLine'],
  ], [74, 70]);
  s += dataTable(232, 105, T('НАПРЕЖЕНИЯ', 'STRESSES'), [
    [T('w = D/d / k', 'w = D/d / k'), `${comma(V0.w, 2)} / ${comma(V0.k, 3)}`, 'stress'],
    [T('τ₁ / τ₁k (настройка)', 'τ₁ / τ₁k (setting)'), `${comma(V0.tau1, 0)} / ${comma(V0.tau1k, 0)} MPa`, 'stress'],
    [T('τ₂ (пълен дебит)', 'τ₂ (full flow)'), `${comma(V0.tau2, 0)} MPa`, 'stress'],
    [T('τc (блок)', 'τc (solid)'), `${comma(V0.tauC, 0)} MPa`, 'stress'],
    [T('допустимо 0,5·Rm', 'allowed 0.5·Rm'), `${comma(V0.allow, 0)} MPa`, 'rm'],
    [T('сигурност при τ₂', 'safety at τ₂'), comma(V0.safety, 2), 'stress'],
  ], [74, 70]);
  s += dataTable(232, 155, T('УСТОЙЧИВОСТ', 'STABILITY'), [
    [T('L₀ / D', 'L₀ / D'), comma(SPRING.L0 / SPRING.D, 2), 'stability'],
    [`ν = ${comma(NU_GUIDED, 1)}`, T('не се изкълчва', 'never buckles'), 'stability'],
    [`ν = 1 / ν = 2`, `s_K = ${comma(V0.buckleBalls, 1)} / ${comma(V0.buckleFree, 1)} mm`, 'stability'],
    [T('G / E', 'G / E'), comma(G_WIRE / E_WIRE, 3), 'stability'],
    [T('собствена честота', 'natural frequency'), `${comma(V0.surge, 0)} Hz`, 'stability'],
  ], [74, 70]);
  s += notesBlock(34, 252, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Без сила на струята, триене и инерция.', '1. No jet force, friction or inertia.'), key: 'assume' },
    { t: T('2. bar, N, MPa, mm.', '2. bar, N, MPa, mm.'), key: 'units' },
  ], 150);
  s += titleBlock(410, 287, {
    name: T('Клапан – изчисление', 'Valve – calculation'),
    material: '—',
    scale: '—',
    number: 'MD-RV-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
