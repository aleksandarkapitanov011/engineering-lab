/**
 * Parameter lab of the supercharger: the teeth of its pulley, the engine under it and its speed, and the gap between
 * the rotors. Every change is matched again with the engine; the checks look at what limits such a blower: boost
 * without an intercooler, air temperature, rotor and belt speed, and the life of the bearing behind the pulley.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { analyse, celsius, DEFAULT_CONFIG as D0, ENGINE, LIMIT, type Blower, type Config } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

export const PULLEYS = [32, 34, 36, 40, 44];

export function checksOf(b: Blower): LabWarning[] {
  const w: LabWarning[] = [];
  const t = celsius(b.outletK);
  const over = (v: number, limit: number, error: LText, near: LText): void => {
    if (v > limit) w.push({ level: 'error', text: error });
    else if (v > 0.92 * limit) w.push({ level: 'warn', text: near });
  };
  if (b.boostBar < 0.02)
    w.push({ level: 'warn', text: L('Двигателят поглъща всичкия въздух, който компресорът подава: налягане над атмосферното няма. Трябва по-малка шайба.', 'The engine takes all the air the supercharger delivers: there is no pressure above the atmosphere. It needs a smaller pulley.') });
  over(
    b.boostBar, LIMIT.boostBar,
    L(`Свръхналягането е ${nb(b.boostBar, 2)} bar. Без охлаждане на въздуха над около ${nb(LIMIT.boostBar, 1)} bar горивото започва да детонира и буталата се повреждат.`, `The boost is ${ne(b.boostBar, 2)} bar. Without an intercooler, above about ${ne(LIMIT.boostBar, 1)} bar the fuel starts to knock and the pistons are damaged.`),
    L(`Свръхналягането ${nb(b.boostBar, 2)} bar е близо до границата ${nb(LIMIT.boostBar, 1)} bar.`, `The boost of ${ne(b.boostBar, 2)} bar is close to the limit of ${ne(LIMIT.boostBar, 1)} bar.`),
  );
  over(
    t, LIMIT.outletC,
    L(`Въздухът излиза с ${nb(t)} °C. Роторите се разширяват от топлината и хлабината между тях изчезва.`, `The air leaves at ${ne(t)} °C. The rotors grow with the heat and the gap between them disappears.`),
    L(`Въздухът излиза с ${nb(t)} °C – близо до границата ${LIMIT.outletC} °C.`, `The air leaves at ${ne(t)} °C – close to the limit of ${LIMIT.outletC} °C.`),
  );
  over(
    b.n, LIMIT.blowerRpm,
    L(`Роторите се въртят с ${nb(b.n)} min⁻¹ при допустими ${LIMIT.blowerRpm}.`, `The rotors turn at ${ne(b.n)} min⁻¹, and ${LIMIT.blowerRpm} is allowed.`),
    L(`Роторите се въртят с ${nb(b.n)} min⁻¹ – близо до границата ${LIMIT.blowerRpm}.`, `The rotors turn at ${ne(b.n)} min⁻¹ – close to the limit of ${LIMIT.blowerRpm}.`),
  );
  over(
    b.beltV, LIMIT.beltMs,
    L(`Ремъкът се движи с ${nb(b.beltV)} m/s при допустими ${LIMIT.beltMs}.`, `The belt runs at ${ne(b.beltV)} m/s, and ${LIMIT.beltMs} is allowed.`),
    L(`Ремъкът се движи с ${nb(b.beltV)} m/s – близо до границата ${LIMIT.beltMs}.`, `The belt runs at ${ne(b.beltV)} m/s – close to the limit of ${LIMIT.beltMs}.`),
  );
  if (b.life.snoutB < LIMIT.lifeH)
    w.push({ level: 'warn', text: L(`Предният лагер в носача изкарва ${nb(b.life.snoutB)} часа при тези обороти: по-малката шайба значи и по-голям опън на ремъка.`, `The front bearing in the snout lasts ${ne(b.life.snoutB)} hours at this speed: a smaller pulley also means a stronger pull of the belt.`) });
  if (b.cfg.gap < 0.15)
    w.push({ level: 'warn', text: L('Под 0,15 mm хлабина роторите могат да се докоснат, когато се загреят.', 'With a gap below 0.15 mm the rotors can touch once they are hot.') });
  if (!w.length)
    w.push({ level: 'ok', text: L(`Двигателят получава ${nb(100 * (b.airGain - 1))} % повече въздух, а компресорът му взема ${nb(b.shaftKw, 1)} kW от коляновия вал.`, `The engine gets ${ne(100 * (b.airGain - 1))} % more air, and the supercharger takes ${ne(b.shaftKw, 1)} kW from its crankshaft.`) });
  return w;
}

export function valuesOf(b: Blower): { label: LText; value: string }[] {
  return [
    { label: L('Обороти на роторите', 'Rotor speed'), value: `${nb(b.n)} min⁻¹ (× ${nb(b.i, 2)})` },
    { label: L('Свръхналягане', 'Boost'), value: `${nb(b.boostBar, 2)} bar` },
    { label: L('Въздух след компресора', 'Air after the supercharger'), value: `${nb(celsius(b.outletK))} °C` },
    { label: L('Обемен к.п.д.', 'Volumetric efficiency'), value: `${nb(100 * b.etaV)} %` },
    { label: L('Въздух за двигателя', 'Air for the engine'), value: `${nb(1000 * b.airKgS)} g/s (+${nb(100 * (b.airGain - 1))} %)` },
    { label: L('Мощност и момент на шайбата', 'Power and torque at the pulley'), value: `${nb(b.shaftKw, 1)} kW, ${nb(b.T, 1)} N·m` },
    { label: L('Ремък: скорост и сила', 'Belt: speed and force'), value: `${nb(b.beltV)} m/s, ${nb(b.Fu)} N` },
    { label: L('Живот на лагера зад шайбата', 'Life of the bearing behind the pulley'), value: `${b.life.snoutB > 50000 ? '> 50 000' : nb(b.life.snoutB)} h` },
  ];
}

export function createLab(build: (b: Blower) => Mechanism): LabDef {
  const v = (c: Partial<Config>) => {
    const q = { ...D0, ...c };
    return { pulleyZ: q.pulleyZ, litres: q.litres, engineRpm: q.engineRpm, gap: q.gap };
  };
  return {
    title: L('Лаборатория: компресорът и двигателят', 'Lab: the supercharger and the engine'),
    intro: L(
      `Избери шайба, двигател и обороти. Шайбата на коляновия вал остава с ${ENGINE.crankZ} зъба. Долу се вижда какво налягане се получава, колко се загрява въздухът и каква мощност отива за компресора.`,
      `Choose a pulley, an engine and its speed. The pulley on the crankshaft keeps its ${ENGINE.crankZ} teeth. Below you see what pressure comes out, how warm the air gets and how much power the supercharger takes.`,
    ),
    params: [
      { id: 'pulleyZ', label: L('Зъби на шайбата', 'Teeth of the pulley'), kind: 'choice', options: PULLEYS, default: D0.pulleyZ, format: (x) => `${x}`, hint: L('По-малко зъби – по-бързи ротори', 'Fewer teeth – faster rotors') },
      { id: 'litres', label: L('Обем на двигателя', 'Engine size'), kind: 'range', min: 3, max: 6.5, step: 0.1, default: D0.litres, format: (x) => `${nb(x, 1)} l` },
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: 1500, max: ENGINE.maxRpm, step: 100, default: D0.engineRpm, format: (x) => `${nb(x)} min⁻¹` },
      { id: 'gap', label: L('Хлабина между роторите', 'Gap between the rotors'), kind: 'range', min: 0.1, max: 0.5, step: 0.05, default: D0.gap, format: (x) => `${nb(x, 2)} mm`, hint: L('Расте с износването на лагерите и колелата', 'Grows as the bearings and the gears wear') },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: v({}) },
      { label: L('Малка шайба: 32 зъба', 'Small pulley: 32 teeth'), values: v({ pulleyZ: 32 }) },
      { label: L('Ниски обороти: 2000', 'Low speed: 2000'), values: v({ engineRpm: 2000 }) },
      { label: L('По-голям двигател: 6 l', 'A bigger engine: 6 l'), values: v({ litres: 6 }) },
      { label: L('Износен: 0,4 mm', 'Worn: 0.4 mm'), values: v({ gap: 0.4 }) },
    ],
    evaluate(x) {
      const b = analyse({ pulleyZ: PULLEYS.includes(x.pulleyZ) ? x.pulleyZ : D0.pulleyZ, litres: x.litres, engineRpm: x.engineRpm, gap: x.gap, beltPull: D0.beltPull });
      return { values: valuesOf(b), warnings: checksOf(b), mechanism: build(b) };
    },
  };
}
