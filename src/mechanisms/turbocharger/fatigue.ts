/**
 * Fatigue of the compressor wheel. The blades and the hub are not bent to and fro as a shaft is: the wheel is stretched
 * once each time the driver accelerates and let go again. So the counted cycle is one full acceleration, from
 * standstill (nearly) to full speed: amplitude and mean stress are both half of the peak at the bore. A cast wheel
 * has pores, a milled one has not – that is why the high boosts of today need milled wheels.
 */
import { goodmanAmplitude, surfaceFactor, wohlerAmplitude, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StudyDef } from '../../core/types';
import { lt } from '../../i18n';
import { cyclesText, FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { boostAt, LIMIT, type Turbo } from './params';
import { ALU, COLD, peakStress } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Endurance limit of smooth aluminium specimens at 120 °C (usual values, at 10⁷ cycles), and the wheel's roughness Rz. */
export const WHEELS = [
  { id: 1, name: L('Фрезовано', 'Milled'), sigmaW: 120, Rm: ALU.Rm, Rz: 6, k: 8 },
  { id: 2, name: L('Лято', 'Cast'), sigmaW: 65, Rm: 280, Rz: 25, k: 6 },
];
export const ND = 1e7;
/** Hours of driving the wheel should last, and the margin on the stress. */
export const LIFE_H = 8000;
export const REQUIRED = 1.2;

export function fatigueOf(rpm: number, perHour: number, wheel: number) {
  const m = WHEELS.find((x) => x.id === wheel) ?? WHEELS[0];
  const peak = peakStress(COLD, rpm);
  const sigmaA = peak / 2;
  const KF = surfaceFactor(m.Rz, m.Rm);
  const sigmaD = goodmanAmplitude(m.sigmaW * KF, peak / 2, m.Rm);
  const N = sigmaD > 0 ? wohlerLife(sigmaA, sigmaD, ND, m.k) : 1;
  const need = perHour * LIFE_H;
  const allowed = sigmaD > 0 ? wohlerAmplitude(need, sigmaD, ND, m.k, m.Rm / 2) : 1e-6;
  return { m, peak, sigmaA, KF, sigmaD, N, need, allowed, S: allowed / Math.max(sigmaA, 1e-9), hours: N / perHour };
}

export function createFatigue(b: Turbo): StudyDef {
  const nominal = Math.round(b.rpm / 1000);
  return {
    title: L('Умора на компресорното колело', 'Fatigue of the compressor wheel'),
    intro: L(
      'При всяко ускоряване колелото се опъва, после се отпуска. Едно ускоряване е един цикъл. Градски автобус прави стотици на ден, кола на магистрала – само няколко. Затова едно и също турбо живее различно дълго.',
      'With every acceleration the wheel is stretched and then let go. One acceleration is one cycle. A city bus makes hundreds a day, a car on the motorway only a few. So the same turbocharger lives for a different time in each.',
    ),
    plotsTitle: L('Крива на Wöhler за отвора на колелото', 'Wöhler curve for the bore of the wheel'),
    note: L(
      `Опънът е от нула до върха, затова средното напрежение е колкото амплитудата и сваля границата (Goodman). Алуминият няма истинска трайна якост: кривата е пречупена при 10⁷ цикъла по приетите данни. Целта е ${LIFE_H} часа каране.`,
      `The stress goes from zero to its peak, so the mean equals the amplitude and lowers the limit (Goodman). Aluminium has no true endurance limit: the curve bends at 10⁷ cycles by the assumed data. The target is ${LIFE_H} hours of driving.`,
    ),
    view: { target: [0, 0, 22], dir: [-0.5, 0.35, 1], radius: 45 },
    params: [
      { id: 'rpm', label: L('Обороти при пълна газ', 'Speed at full throttle'), kind: 'range', min: 60, max: 160, step: 1, default: nominal, format: (v) => `${nb(v)} 000 min⁻¹` },
      { id: 'perHour', label: L('Ускорявания на час', 'Accelerations an hour'), kind: 'range', min: 5, max: 200, step: 5, default: 30, format: (v) => nb(v) },
      { id: 'wheel', label: L('Колело', 'Wheel'), kind: 'choice', options: WHEELS.map((x) => x.id), default: 1, format: (v) => lt((WHEELS.find((x) => x.id === v) ?? WHEELS[0]).name) },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { rpm: nominal, perHour: 30, wheel: 1 } },
      { label: L('Същото, но лято', 'The same, but cast'), values: { rpm: nominal, perHour: 30, wheel: 2 } },
      { label: L('Градски автобус', 'City bus'), values: { rpm: nominal, perHour: 120, wheel: 1 } },
      { label: L('Вдигнато налягане', 'Raised boost'), values: { rpm: 145, perHour: 30, wheel: 1 } },
    ],
    evaluate(v) {
      const rpm = 1000 * (v.rpm ?? nominal);
      const f = fatigueOf(rpm, v.perHour ?? 30, v.wheel ?? 1);
      const color = f.S < 1 ? FAILURE_COLORS.fracture : f.S < REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      const life = Number.isFinite(f.N) ? L(`около ${nb(f.hours, f.hours < 10 ? 1 : 0)} часа`, `about ${f.hours.toFixed(f.hours < 10 ? 1 : 0)} hours`) : L('над границата на кривата', 'beyond the end of the curve');
      const warnings: LabWarning[] = [];
      if (f.S < 1) warnings.push({ level: 'error', text: L(`Пукнатина тръгва от отвора и колелото се пръска след ${lt(cyclesText(f.N))} ускорявания – ${life.bg} каране вместо ${LIFE_H}.`, `A crack starts at the bore and the wheel bursts after ${lt(cyclesText(f.N))} accelerations – ${life.en} of driving instead of ${LIFE_H}.`) });
      else if (f.S < REQUIRED) warnings.push({ level: 'warn', text: L(`Издържа ${LIFE_H} часа, но запасът е само ${nb(f.S, 2)}, а трябва ${nb(REQUIRED, 1)}. Малко повече налягане и колелото няма да стигне.`, `It lasts ${LIFE_H} hours, but the margin is only ${f.S.toFixed(2)} where ${REQUIRED.toFixed(1)} is needed. A little more boost and the wheel will not get there.`) });
      else warnings.push({ level: 'ok', text: L(`Колелото издържа ${LIFE_H} часа със запас ${nb(f.S, 2)}.`, `The wheel lasts ${LIFE_H} hours with a margin of ${f.S.toFixed(2)}.`) });
      if (rpm > LIMIT.rpm) warnings.push({ level: 'warn', text: L(`Оборотите са над допустимите ${LIMIT.rpm / 1000} 000 min⁻¹.`, `The speed is above the allowed ${LIMIT.rpm / 1000} 000 min⁻¹.`) });
      return {
        warnings,
        checks: [{ label: L(`Отворът на колелото за ${nb(f.need / 1000)} хиляди цикъла`, `Bore of the wheel for ${(f.need / 1000).toFixed(0)} thousand cycles`), formula: 'σa = σ / 2 ≤ σD · (ND / N)^(1/k)', stress: f.sigmaA, limit: f.allowed, unit: 'MPa', safety: f.S, required: REQUIRED }],
        values: [
          { label: L('Налягане при тези обороти', 'Boost at this speed'), value: `${nb(boostAt(rpm), 2)} bar` },
          { label: L('Опън при отвора, връх', 'Tension at the bore, peak'), value: `${nb(f.peak)} MPa` },
          { label: L('Амплитуда = средно', 'Amplitude = mean'), value: `${nb(f.sigmaA)} MPa` },
          { label: L('Гладък образец σW', 'Smooth specimen σW'), value: `${f.m.sigmaW} MPa` },
          { label: L('Граница на колелото σD', 'Limit of the wheel σD'), value: `${nb(f.sigmaD)} MPa` },
          { label: L('Ускорявания до счупване', 'Accelerations to fracture'), value: lt(cyclesText(f.N)) },
        ],
        plots: [wohlerPlot(
          L('Компресорно колело: σa – N', 'Compressor wheel: σa – N'),
          [
            { label: L('гладък образец', 'smooth specimen'), sigmaD: f.m.sigmaW, ND, k: f.m.k, sigmaMax: f.m.Rm / 2, color: '#9aa6b2', dashed: true },
            { label: f.m.name, sigmaD: Math.max(f.sigmaD, 1), ND, k: f.m.k, sigmaMax: f.m.Rm / 2, color: '#3c9dff' },
          ],
          [{ label: L('отворът', 'the bore'), sigmaA: f.sigmaA, color, curve: 1 }],
        )],
        marks: [{ partId: 'compressorWheel', color }],
      };
    },
  };
}
