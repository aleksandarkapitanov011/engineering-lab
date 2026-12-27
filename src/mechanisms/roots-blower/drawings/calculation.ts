/** Calculation sheet of the supercharger: boost and power against the engine speed for three pulleys, and the numbers of the working point. */
import type { DrawingNote } from '../../../core/types';
import { circle, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { chart, comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { analyse, B0, celsius, DEFAULT_CONFIG, DISPLACEMENT, ENGINE, ETA_MECH, INLET, LIMIT } from '../params';

const c0 = DEFAULT_CONFIG;
const SPEEDS = Array.from({ length: 19 }, (_, i) => 1500 + 250 * i);

export const calculationNotes: Record<string, DrawingNote> = {
  boost: N(LT('Свръхналягане', 'Boost'), LT('Компресорът подава повече въздух, отколкото двигателят поглъща. Налягането расте, докато двете количества се изравнят. При ниски обороти хлабините изпускат по-голям дял, затова линията се навежда.', 'The supercharger delivers more air than the engine takes. The pressure rises until the two are equal. At low speed the gaps leak a larger share, so the line bends down.')),
  power: N(LT('Мощност за компресора', 'Power for the supercharger'), LT('P = Vд·n·Δp/η. Взема се от коляновия вал, но допълнителният въздух дава на двигателя няколко пъти повече.', 'P = Vd·n·Δp/η. It comes from the crankshaft, but the extra air gives the engine several times more.')),
  point: N(LT('Работна точка на модела', 'Working point of the model'), LT(`Двигател ${comma(c0.litres, 1)} l при ${c0.engineRpm} min⁻¹, шайба с ${c0.pulleyZ} зъба.`, `A ${c0.litres} l engine at ${c0.engineRpm} min⁻¹, a pulley with ${c0.pulleyZ} teeth.`)),
  drive: N(LT('Задвижване', 'Drive'), LT(`i = ${ENGINE.crankZ}/${c0.pulleyZ}: за един оборот на двигателя роторите правят ${comma(B0.i, 2)}.`, `i = ${ENGINE.crankZ}/${c0.pulleyZ}: for one turn of the engine the rotors make ${B0.i.toFixed(2)}.`)),
  air: N(LT('Въздух', 'Air'), LT('Обемът на оборот е сметнат от профила на роторите. Утечките растат с корен от налягането – приет закон.', 'The volume per turn is calculated from the profile of the rotors. The leakage grows with the square root of the pressure – an assumed law.')),
  heat: N(LT('Температура', 'Temperature'), LT('Компресорът не сгъстява въздуха вътре в себе си, а го избутва срещу налягането. Затова го загрява повече от идеалното сгъстяване.', 'The supercharger does not compress the air inside, it pushes it out against the pressure. So it heats it more than perfect compression would.')),
  force: N(LT('Сили и лагери', 'Forces and bearings'), LT(`Живот по ISO 281 с ротори, които винаги работят на пълно налягане; на пътя това е малка част от времето. Изискване: ${LIMIT.lifeH} h.`, `Life to ISO 281 with the rotors always at full pressure; on the road that is a small part of the time. Required: ${LIMIT.lifeH} h.`)),
  assume: N(LT('Приети стойности', 'Assumed values'), LT(`Обемен к.п.д. на двигателя ${comma(ENGINE.etaV, 1)}, механичен к.п.д. ${comma(ETA_MECH, 1)}, утечки ${comma(B0.slipRpm, 0)} min⁻¹ в работната точка. Товарните числа на лагерите са каталожни.`, `Volumetric efficiency of the engine ${ENGINE.etaV}, mechanical efficiency ${ETA_MECH}, leakage ${B0.slipRpm.toFixed(0)} min⁻¹ at the working point. The bearing ratings are published.`)),
  title: N(LT('Основен надпис', 'Title block'), LT('Лист с изчисления, 3 от 3.', 'Calculation sheet, 3 of 3.')),
};

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  const xt = [1500, 3000, 4500, 6000];
  const plot = (y: number, yMax: number, yt: number[], yn: string, key: string, title: string, f: (b: typeof B0) => number, point: string): void => {
    const c = chart(38, y, 150, 78, [1500, 6000], [0, yMax], xt, yt, T('двигател, min⁻¹', 'engine, min⁻¹'), yn);
    s += c.s;
    let g = '';
    for (const z of [32, 36, 40]) {
      const pts = SPEEDS.map((n): [number, number] => [c.X(n), c.Y(f(analyse({ ...c0, pulleyZ: z, engineRpm: n })))]);
      g += polyline(pts, z === c0.pulleyZ ? 'thick' : 'thin') + text(c.X(6000) + 2, pts[pts.length - 1][1] + 1, `z = ${z}`, { size: 2.7, anchor: 'start' });
    }
    s += note(key, g, { x: c.X(1500), y: c.Y(yMax), w: 150, h: 78 });
    const [px, py] = [c.X(c0.engineRpm), c.Y(f(B0))];
    s += note('point', circle(px, py, 1.1, 'thick') + text(px + 1, py + 6, point, { size: 2.8, anchor: 'start' }), { x: px - 3, y: py - 3, w: 34, h: 11 });
    s += text(113, y - 9, title, { size: 3.4, cls: 'label' });
  };
  plot(36, 1.2, [0, 0.2, 0.4, 0.6, 0.8, 1], 'Δp, bar', 'boost', T('свръхналягане', 'boost'), (b) => b.boostBar, `${comma(B0.boostBar, 2)} bar`);
  plot(152, 40, [0, 10, 20, 30, 40], 'P, kW', 'power', T('мощност на шайбата', 'power at the pulley'), (b) => b.shaftKw, `${comma(B0.shaftKw, 1)} kW`);

  const cw = [88, 72];
  s += dataTable(240, 22, T('ЗАДВИЖВАНЕ', 'DRIVE'), [
    [T('шайби: двигател / компресор', 'pulleys: engine / blower'), `${ENGINE.crankZ} / ${c0.pulleyZ}`, 'drive'],
    [T('обороти на роторите', 'rotor speed'), `${comma(B0.n, 0)} min⁻¹`, 'drive'],
    [T('скорост на ремъка', 'belt speed'), `${comma(B0.beltV, 0)} m/s`, 'drive'],
  ], cw);
  s += dataTable(240, 54, T('ВЪЗДУХ', 'AIR'), [
    [T('обем на оборот', 'volume a turn'), `${comma(DISPLACEMENT, 2)} l`, 'air'],
    [T('изметен обем', 'swept volume'), `${comma(B0.sweptM3Min, 1)} m³/min`, 'air'],
    [T('обемен к.п.д.', 'volumetric efficiency'), `${comma(100 * B0.etaV, 0)} %`, 'air'],
    [T('свръхналягане', 'boost'), `${comma(B0.boostBar, 2)} bar`, 'boost'],
    [T('въздух за двигателя', 'air for the engine'), `${comma(1000 * B0.airKgS, 0)} g/s (+${comma(100 * (B0.airGain - 1), 0)} %)`, 'air'],
  ], cw);
  s += dataTable(240, 99, T('ТЕМПЕРАТУРА', 'TEMPERATURE'), [
    [T('на входа', 'at the inlet'), `${comma(celsius(INLET.K), 0)} °C`, 'heat'],
    [T('на изхода', 'at the outlet'), `${comma(celsius(B0.outletK), 0)} °C`, 'heat'],
    [T('при идеално сгъстяване', 'with perfect compression'), `${comma(celsius(B0.isentropicK), 0)} °C`, 'heat'],
  ], cw);
  s += dataTable(240, 131, T('МОЩНОСТ И СИЛИ', 'POWER AND FORCES'), [
    [T('мощност / момент', 'power / torque'), `${comma(B0.shaftKw, 1)} kW / ${comma(B0.T, 1)} N·m`, 'power'],
    [T('въртяща сила на ремъка', 'turning force of the belt'), `${comma(B0.Fu, 0)} N`, 'force'],
    [T('налягане върху ротор', 'pressure on a rotor'), `${comma(B0.Fp, 0)} N`, 'force'],
    [T('между зъбите Ft / Fr', 'between the teeth Ft / Fr'), `${comma(B0.Ft, 0)} / ${comma(B0.Fr, 0)} N`, 'force'],
  ], cw);
  s += dataTable(240, 170, T('ЛАГЕРИ: ТОВАР / ЖИВОТ', 'BEARINGS: LOAD / LIFE'), [
    [T('зад шайбата 6205', 'behind the pulley 6205'), `${comma(B0.load.snoutB, 0)} N / ${comma(B0.life.snoutB, 0)} h`, 'force'],
    [T('преден на ротора 6205', 'front of the rotor 6205'), `${comma(B0.load.front, 0)} N / ${comma(B0.life.front, 0)} h`, 'force'],
    [T('заден на ротора 6204', 'rear of the rotor 6204'), `${comma(B0.load.rear, 0)} N / ${comma(B0.life.rear, 0)} h`, 'force'],
  ], cw);
  s += notesBlock(38, 256, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Утечките и к.п.д. са приети; обемът е сметнат от профила.', '1. Leakage and efficiencies are assumed; the volume comes from the profile.'), key: 'assume' },
  ], 180);
  s += titleBlock(410, 287, { name: T('Компресор – изчисление', 'Supercharger – calculation'), material: '—', scale: '—', number: 'MD-RB-003', author: 'Mechanical Design', date: '2026', sheet: '3/3', mass: '—' });
  return s + sheetEnd();
}
