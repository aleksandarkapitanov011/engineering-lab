/**
 * Parameter lab of the turbocharger: the engine and its speed, the boost at which the wastegate opens, the size of the
 * turbine housing and the intercooler. Every change is matched again; the checks look at what limits a turbocharger:
 * the speed and stress of the wheels, the flow the compressor takes, the gas pressure before the turbine, the heat.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { analyse, celsius, DEFAULT_CONFIG as D0, ENGINE, LIMIT, surgePhi, threshold, type Config, type Turbo } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const k = (v: number): string => `${Math.round(v / 1000)} 000`;

export function checksOf(b: Turbo): LabWarning[] {
  const w: LabWarning[] = [];
  const add = (level: LabWarning['level'], bg: string, en: string): void => void w.push({ level, text: L(bg, en) });
  if (b.bypass === 0)
    add('info', `Газът още не стига: налягането е ${nb(b.boostBar, 2)} bar вместо зададените ${nb(b.cfg.gateBar, 1)}. Клапанът е затворен и турбината взема всичко.`, `There is not enough gas yet: the boost is ${ne(b.boostBar, 2)} bar instead of the ${ne(b.cfg.gateBar, 1)} set. The valve is shut and the turbine takes all of it.`);
  if (b.rpm > LIMIT.rpm) add('error', `Валът прави ${k(b.rpm)} min⁻¹ при допустими ${k(LIMIT.rpm)}. Колелото може да се пръсне.`, `The shaft makes ${k(b.rpm)} min⁻¹, and ${k(LIMIT.rpm)} is allowed. The wheel can burst.`);
  else if (b.rpm > 0.95 * LIMIT.rpm) add('warn', `Валът прави ${k(b.rpm)} min⁻¹ – близо до границата ${k(LIMIT.rpm)}.`, `The shaft makes ${k(b.rpm)} min⁻¹ – close to the limit of ${k(LIMIT.rpm)}.`);
  if (b.phi > LIMIT.choke) add('warn', 'Двигателят иска повече въздух, отколкото минава през колелото: компресорът се задушава. Трябва по-голям.', 'The engine wants more air than passes through the wheel: the compressor chokes. It needs a bigger one.');
  if (b.phi < surgePhi(b.boostBar)) add('warn', 'Въздухът е твърде малко за това налягане: потокът се откъсва от лопатките и се връща на тласъци (помпаж).', 'There is too little air for this pressure: the flow breaks away from the blades and surges back in bursts.');
  if (b.gasBar > LIMIT.gasBar) add('warn', `Пред турбината налягането е ${nb(b.gasBar, 1)} bar – изгорелият газ трудно излиза от цилиндрите. По-голям турбинен корпус би помогнал.`, `The pressure before the turbine is ${ne(b.gasBar, 1)} bar – the burnt gas has a hard way out of the cylinders. A larger turbine housing would help.`);
  if (celsius(b.outletK) > LIMIT.outletC) add('warn', `Въздухът излиза с ${nb(celsius(b.outletK))} °C: горещ е и за гумените връзки, и за алуминиевото колело.`, `The air leaves at ${ne(celsius(b.outletK))} °C: too hot for the rubber joints and for the aluminium wheel.`);
  if (celsius(b.manifoldK) > 75) add('warn', `В двигателя влиза въздух с ${nb(celsius(b.manifoldK))} °C. Горивото може да детонира – нужен е по-добър охладител.`, `Air at ${ne(celsius(b.manifoldK))} °C goes into the engine. The fuel may knock – it needs a better intercooler.`);
  if (!w.length) add('ok', `Двигателят получава ${nb(100 * (b.airGain - 1))} % повече въздух, а през клапана минава ${nb(100 * b.bypass)} % от газа.`, `The engine gets ${ne(100 * (b.airGain - 1))} % more air, and ${ne(100 * b.bypass)} % of the gas goes through the wastegate.`);
  return w;
}

export function valuesOf(b: Turbo): { label: LText; value: string }[] {
  const from = threshold(b.cfg);
  return [
    { label: L('Обороти на вала', 'Shaft speed'), value: `${k(b.rpm)} min⁻¹` },
    { label: L('Свръхналягане', 'Boost'), value: `${nb(b.boostBar, 2)} bar` },
    { label: L('Пълно налягане от', 'Full boost from'), value: from ? `${from} min⁻¹` : '–' },
    { label: L('Въздух след компресора', 'Air after the compressor'), value: `${nb(celsius(b.outletK))} °C` },
    { label: L('Въздух след охладителя', 'Air after the intercooler'), value: `${nb(celsius(b.manifoldK))} °C` },
    { label: L('Въздух за двигателя', 'Air for the engine'), value: `${nb(1000 * b.airKgS)} g/s (+${nb(100 * (b.airGain - 1))} %)` },
    { label: L('Мощност през вала', 'Power through the shaft'), value: `${nb(b.powerKw, 1)} kW` },
    { label: L('Газ пред турбината', 'Gas before the turbine'), value: `${nb(b.gasBar, 2)} bar (abs)` },
    { label: L('Газ през клапана', 'Gas through the wastegate'), value: `${nb(100 * b.bypass)} %` },
  ];
}

export function createLab(build: (b: Turbo) => Mechanism): LabDef {
  const v = (c: Partial<Config>): Record<string, number> => ({ ...D0, ...c });
  return {
    title: L('Лаборатория: турбото и двигателят', 'Lab: the turbocharger and the engine'),
    intro: L(
      'Същото турбо, друг двигател или други настройки. Долу се вижда докъде стига налягането, колко бързо се върти валът и колко газ минава през клапана.',
      'The same turbocharger on another engine or with other settings. Below you see how far the boost gets, how fast the shaft turns and how much gas goes through the wastegate.',
    ),
    params: [
      { id: 'litres', label: L('Обем на двигателя', 'Engine size'), kind: 'range', min: 1, max: 3.5, step: 0.1, default: D0.litres, format: (x) => `${nb(x, 1)} l` },
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: ENGINE.idle, max: ENGINE.maxRpm, step: 100, default: D0.engineRpm, format: (x) => `${nb(x)} min⁻¹` },
      { id: 'gateBar', label: L('Клапанът отваря при', 'Wastegate opens at'), kind: 'range', min: 0.4, max: 2, step: 0.1, default: D0.gateBar, format: (x) => `${nb(x, 1)} bar`, hint: L('Определя го пружината в задвижката', 'Set by the spring in the actuator') },
      { id: 'throat', label: L('Гърло на турбинния корпус', 'Throat of the turbine housing'), kind: 'range', min: 300, max: 700, step: 10, default: D0.throat, format: (x) => `${nb(x)} mm²`, hint: L('По-малко гърло – по-рано налягане, но по-трудно излиза газът', 'A smaller throat – boost earlier, but the gas gets out harder') },
      { id: 'cooler', label: L('Охладител на въздуха', 'Intercooler'), kind: 'range', min: 0, max: 0.9, step: 0.05, default: D0.cooler, format: (x) => `${nb(100 * x)} %`, hint: L('Каква част от загряването отнема; 0 – няма охладител', 'The share of the heating it takes away; 0 – no intercooler') },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: v({}) },
      { label: L('Ниски обороти: 1500', 'Low speed: 1500'), values: v({ engineRpm: 1500 }) },
      { label: L('Малко гърло: 330 mm²', 'Small throat: 330 mm²'), values: v({ throat: 330 }) },
      { label: L('Високо налягане: 1,8 bar', 'High boost: 1.8 bar'), values: v({ gateBar: 1.8 }) },
      { label: L('Без охладител', 'No intercooler'), values: v({ cooler: 0 }) },
    ],
    evaluate(x) {
      const b = analyse({ litres: x.litres, engineRpm: x.engineRpm, gateBar: x.gateBar, throat: x.throat, cooler: x.cooler });
      return { values: valuesOf(b), warnings: checksOf(b), mechanism: build(b) };
    },
  };
}
