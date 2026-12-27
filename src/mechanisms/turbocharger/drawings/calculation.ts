/** Calculation sheet of the turbocharger: boost and gas pressure against the engine speed for three turbine housings, and the numbers of the working point. */
import type { DrawingNote } from '../../../core/types';
import { circle, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { chart, comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { analyse, B0, BUSH, celsius, CWHEEL, DEFAULT_CONFIG, GAS, INLET, LIMIT, threshold, turboInput, type Turbo } from '../params';

const c0 = DEFAULT_CONFIG;
const i0 = turboInput(c0);
const SPEEDS = Array.from({ length: 23 }, (_, i) => 1000 + 250 * i);
export const THROATS = [330, c0.throat, 600];
const n0 = (v: number): string => comma(v, 0);

export const calculationNotes: Record<string, DrawingNote> = {
  boost: N(LT('Налягане', 'Boost'), LT('Под прага газът не стига, за да завърти колелото достатъчно бързо. Над прага клапанът държи налягането постоянно. С по-тесен турбинен корпус прагът идва по-рано.', 'Below the threshold there is not enough gas to spin the wheel fast enough. Above it the valve keeps the boost constant. With a narrower turbine housing the threshold comes sooner.')),
  gas: N(LT('Налягане пред турбината', 'Pressure before the turbine'), LT('Цената на тесния корпус: буталото изтласква отработилия газ срещу по-голямо налягане. Над прага клапанът я ограничава.', 'The price of a narrow housing: the pistons push the exhaust gas out against a higher pressure. Above the threshold the valve limits it.')),
  point: N(LT('Работна точка на модела', 'Working point of the model'), LT(`Двигател ${comma(c0.litres, 1)} l при ${c0.engineRpm} min⁻¹, клапанът отваря при ${comma(c0.gateBar, 1)} bar.`, `A ${c0.litres.toFixed(1)} l engine at ${c0.engineRpm} min⁻¹, the valve opens at ${c0.gateBar.toFixed(1)} bar.`)),
  shaft: N(LT('Вал', 'Shaft'), LT('Оборотите не се избират: те са тези, при които турбината дава толкова мощност, колкото компресорът взема.', 'The speed is not chosen: it is the one at which the turbine gives as much power as the compressor takes.')),
  air: N(LT('Въздух', 'Air'), LT(`Колелото дава на всеки килограм въздух работа ψ·U² (ψ = ${comma(i0.psi, 1)}). Част ${comma(i0.etaC, 2)} от нея става налягане, останалото е само топлина.`, `The wheel gives each kilogram of air the work ψ·U² (ψ = ${i0.psi}). A share of ${i0.etaC} of it becomes pressure, the rest is only heat.`)),
  turbine: N(LT('Турбина', 'Turbine'), LT(`Газът влиза с приети ${celsius(GAS.K)} °C. Частта, която минава през клапана, не върти колелото.`, `The gas comes in at an assumed ${celsius(GAS.K)} °C. The share that passes the valve does not turn the wheel.`)),
  force: N(LT('Сили и напрежения', 'Forces and stresses'), LT(`Двете колела теглят вала в противоположни посоки; осевият лагер държи разликата. Допустими: колело ${LIMIT.wheelMpa} MPa, вал ${LIMIT.shaftMpa} MPa.`, `The two wheels pull the shaft in opposite directions; the thrust bearing holds the difference. Allowed: wheel ${LIMIT.wheelMpa} MPa, shaft ${LIMIT.shaftMpa} MPa.`)),
  assume: N(LT('Приети стойности', 'Assumed values'), LT(`К.п.д.: компресор ${comma(i0.etaC, 2)}, турбина ${comma(i0.etaT, 2)}, лагери ${comma(i0.etaMech, 2)}; въздух към гориво ${i0.airFuel}; междинният охладител взема ${n0(100 * c0.cooler)} % от топлината.`, `Efficiencies: compressor ${i0.etaC}, turbine ${i0.etaT}, bearings ${i0.etaMech}; air to fuel ${i0.airFuel}; the intercooler takes ${n0(100 * c0.cooler)} % of the heat.`)),
  title: N(LT('Основен надпис', 'Title block'), LT('Лист с изчисления, 3 от 3.', 'Calculation sheet, 3 of 3.')),
};

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  const plot = (y: number, yr: [number, number], yt: number[], yn: string, key: string, title: string, f: (b: Turbo) => number, point: string): void => {
    const c = chart(38, y, 150, 78, [1000, 6500], yr, [1000, 2000, 3000, 4000, 5000, 6000], yt, T('двигател, min⁻¹', 'engine, min⁻¹'), yn);
    s += c.s;
    let g = '';
    THROATS.forEach((throat, i) => {
      const pts = SPEEDS.map((n): [number, number] => [c.X(n), c.Y(Math.min(yr[1], f(analyse({ ...c0, throat, engineRpm: n }))))]);
      g += polyline(pts, throat === c0.throat ? 'thick' : 'thin');
      const [x, yy] = key === 'boost' ? [c.X(threshold({ ...c0, throat })!), c.Y(1) - 2.5] : [c.X(6500) + 2, pts[pts.length - 1][1] + 1 + [-1.5, 0.5, 2.5][i]];
      g += text(x, yy, `${throat} mm²`, { size: 2.7, anchor: 'start' });
    });
    s += note(key, g, { x: c.X(1000), y: c.Y(yr[1]), w: 150, h: 78 });
    const [px, py] = [c.X(c0.engineRpm), c.Y(f(B0))];
    s += note('point', circle(px, py, 1.1, 'thick') + text(px - 1, py + (key === 'boost' ? 6 : -4), point, { size: 2.8, anchor: 'end' }), { x: px - 24, y: py - 8, w: 28, h: 16 });
    s += text(113, y - 9, title, { size: 3.4, cls: 'label' });
  };
  plot(36, [0, 1.2], [0, 0.2, 0.4, 0.6, 0.8, 1], 'Δp, bar', 'boost', T('налягане за три турбинни корпуса', 'boost with three turbine housings'), (b) => b.boostBar, `${comma(B0.boostBar, 2)} bar`);
  plot(152, [1, 3], [1, 1.5, 2, 2.5, 3], 'p, bar', 'gas', T('налягане на газа пред турбината (абсолютно)', 'gas pressure before the turbine (absolute)'), (b) => b.gasBar, `${comma(B0.gasBar, 2)} bar`);

  const cw = [96, 74];
  s += dataTable(236, 20, T('ВАЛ', 'SHAFT'), [
    [T('обороти', 'speed'), `${n0(B0.rpm).replace(/(?=\d{3}$)/, ' ')} min⁻¹`, 'shaft'],
    [T('скорост на ръба на колелото', 'speed of the wheel’s rim'), `${n0(B0.tip)} m/s`, 'shaft'],
    [T('пълно налягане от', 'full boost from'), `${threshold(c0) ?? '—'} min⁻¹`, 'boost'],
  ], cw);
  s += dataTable(236, 52, T('КОМПРЕСОР', 'COMPRESSOR'), [
    [T('степен на сгъстяване', 'pressure ratio'), comma(B0.pressureRatio, 2), 'boost'],
    [T('въздух за двигателя', 'air for the engine'), `${n0(1000 * B0.airKgS)} g/s (+${n0(100 * (B0.airGain - 1))} %)`, 'air'],
    [T('въздух: вход / изход', 'air: in / out'), `${celsius(INLET.K)} / ${n0(celsius(B0.outletK))} °C`, 'air'],
    [T('след охладителя', 'after the intercooler'), `${n0(celsius(B0.manifoldK))} °C`, 'assume'],
    [T('мощност', 'power'), `${comma(B0.powerKw, 1)} kW`, 'air'],
  ], cw);
  s += dataTable(236, 97, T('ТУРБИНА', 'TURBINE'), [
    [T('налягане на газа: преди / след', 'gas pressure: before / after'), `${comma(B0.gasBar, 2)} / ${comma(GAS.backBar, 2)} bar`, 'gas'],
    [T('газ: преди / след', 'gas: before / after'), `${celsius(GAS.K)} / ${n0(celsius(B0.gasOutK))} °C`, 'turbine'],
    [T('през клапана', 'past the wheel'), `${n0(100 * B0.bypass)} %`, 'turbine'],
  ], cw);
  s += dataTable(236, 129, T('СИЛИ И НАПРЕЖЕНИЯ', 'FORCES AND STRESSES'), [
    [T('въртящ момент във вала', 'torque in the shaft'), `${comma(B0.T, 2)} N·m`, 'force'],
    [T('усукване в тънката част', 'twisting in the neck'), `${comma(B0.tau, 1)} MPa`, 'force'],
    [T('опън в отвора на колелото', 'tension at the wheel’s bore'), `${n0(B0.sigma)} MPa`, 'force'],
    [T('осева сила: компресор / турбина', 'axial pull: compressor / turbine'), `${n0(B0.Fc)} / ${n0(B0.Ft)} N`, 'force'],
    [T('за осевия лагер', 'left for the thrust bearing'), `${n0(Math.abs(B0.Fa))} N`, 'force'],
    [T(`скорост на шийката ø${BUSH.d}`, `speed of the journal ø${BUSH.d}`), `${n0(B0.journal)} m/s`, 'force'],
  ], cw);
  s += dataTable(236, 181, T('РЕЗЕРВ ДО ГРАНИЦИТЕ', 'MARGIN TO THE LIMITS'), [
    [T('обороти', 'speed'), `${n0(B0.rpm / 1000)} / ${LIMIT.rpm / 1000} ×10³ min⁻¹`, 'shaft'],
    [T(`колело ø${CWHEEL.d2}`, `wheel ø${CWHEEL.d2}`), `${n0(B0.sigma)} / ${LIMIT.wheelMpa} MPa`, 'force'],
    [T('вал', 'shaft'), `${n0(B0.tau)} / ${LIMIT.shaftMpa} MPa`, 'force'],
  ], cw);
  s += notesBlock(38, 256, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. К.п.д., температурата на газа и охладителят са приети; останалото е сметнато.', '1. Efficiencies, gas temperature and the intercooler are assumed; the rest is calculated.'), key: 'assume' },
  ], 180);
  s += titleBlock(410, 287, { name: T('Турбокомпресор – изчисление', 'Turbocharger – calculation'), material: '—', scale: '—', number: 'MD-TC-003', author: 'Mechanical Design', date: '2026', sheet: '3/3', mass: '—' });
  return s + sheetEnd();
}
