/**
 * Forces in the turbocharger: the pressure pushes each wheel towards its own open end, the thrust bearing holds the
 * difference; the gas turns the shaft and the compressor wheel holds back; and the rim of the wheels pulls outwards
 * with the speed. World frame as in params.ts; the arrows are drawn on the model at rest.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { analyse, CWHEEL, ENGINE, LIMIT, THRUST, TWHEEL, type Turbo } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { air: '#3fb6ff', gas: '#ff5a3c', bearing: '#3ddc84', spin: '#ffb020' };
/** Pull of a blade of the compressor on the hub, N: its mass (assumed 0.9 g) at the middle of its height. */
const BLADE = { kg: 0.0009, r: 0.0175 };
export const bladePull = (rpm: number): number => BLADE.kg * BLADE.r * ((rpm * Math.PI) / 30) ** 2;

export function createForces(base: Turbo): ForcesDef {
  return {
    title: L('Сили в турбокомпресора', 'Forces in the turbocharger'),
    intro: L(
      'Зад всяко колело налягането е по-високо, отколкото в отворения му край, затова двете колела теглят вала в противоположни посоки. Осевият лагер държи само разликата. Най-тежко е за самите колела: при тези обороти всяка лопатка тегли навън с тежестта на стотици килограми.',
      'Behind each wheel the pressure is higher than at its open end, so the two wheels pull the shaft in opposite directions. The thrust bearing holds only the difference. The hardest part falls to the wheels themselves: at this speed each blade pulls outwards with the weight of hundreds of kilograms.',
    ),
    legend: [
      { color: COLORS.air, label: L('Въздухът върху компресорното колело', 'The air on the compressor wheel') },
      { color: COLORS.gas, label: L('Газът върху турбинното колело', 'The gas on the turbine wheel') },
      { color: COLORS.bearing, label: L('Осевият лагер държи', 'The thrust bearing holds') },
      { color: COLORS.spin, label: L('Лопатка тегли навън', 'A blade pulls outwards') },
    ],
    groups: [
      { id: 'axial', label: L('По вала', 'Along the shaft'), focus: ['shaft', 'compressorWheel', 'collar', 'thrustBearing', 'nut'], view: { target: [0, 0, -5], dir: [1, 0.25, 0.25], radius: 75 } },
      { id: 'torque', label: L('Въртене', 'Turning'), focus: ['shaft', 'compressorWheel', 'nut'], view: { target: [0, 0, -5], dir: [0.8, 0.45, 0.8], radius: 75 } },
      { id: 'spin', label: L('Центробежни', 'Centrifugal'), focus: ['compressorWheel', 'nut'], view: { target: [0, 0, 25], dir: [0.35, 0.25, 1], radius: 60 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: ENGINE.idle, max: ENGINE.maxRpm, step: 100, default: base.cfg.engineRpm, format: (v) => `${nb(v)} min⁻¹` },
      { id: 'gateBar', label: L('Клапанът отваря при', 'Wastegate opens at'), kind: 'range', min: 0.4, max: 2, step: 0.1, default: base.cfg.gateBar, format: (v) => `${nb(v, 1)} bar` },
    ],
    evaluate(v) {
      const b = analyse({ ...base.cfg, engineRpm: v.engineRpm, gateBar: v.gateBar });
      const checks: StrengthCheck[] = [
        { label: L('Компресорно колело, опън при отвора', 'Compressor wheel, tension at the bore'), formula: 'σ = 0,6 · 0,825 · ρ · U²', stress: b.sigma, limit: LIMIT.wheelMpa, unit: 'MPa', safety: LIMIT.wheelMpa / Math.max(b.sigma, 1e-6), required: 1.5, note: L(`U = ${nb(b.tip)} m/s; 0,6 е приет дял спрямо плосък диск`, `U = ${b.tip.toFixed(0)} m/s; 0.6 is an assumed share against a flat disc`) },
        { label: L('Вал при шийката, усукване', 'Neck of the shaft, torsion'), formula: 'τ = 16·T / (π·d³)', stress: b.tau, limit: LIMIT.shaftMpa, unit: 'MPa', safety: LIMIT.shaftMpa / Math.max(b.tau, 1e-6), required: 2 },
        { label: L('Осев лагер, налягане', 'Thrust bearing, pressure'), formula: 'p = |Fa| / A', stress: b.thrustMpa, limit: LIMIT.thrustMpa, unit: 'MPa', safety: LIMIT.thrustMpa / Math.max(b.thrustMpa, 1e-6), required: 2, note: L('Средна сила; на пулсациите на газа е нужен запас', 'Mean force; the pulses of the gas need a margin') },
        { label: L('Обороти на вала', 'Speed of the shaft'), formula: 'n ≤ n max', stress: b.rpm, limit: LIMIT.rpm, unit: 'min⁻¹', safety: LIMIT.rpm / Math.max(b.rpm, 1), required: 1 },
      ];
      const warnings: LabWarning[] = checks.filter((c) => c.safety < c.required).map((c) => ({ level: 'error', text: L(`${c.label.bg}: запасът е ${nb(c.safety, 2)}, а трябва поне ${nb(c.required, 1)}.`, `${c.label.en}: the safety factor is ${c.safety.toFixed(2)}, and at least ${c.required.toFixed(1)} is needed.`) }));
      if (!warnings.length) warnings.push({ level: 'ok', text: L('Всички проверки минават. Валът е слабо натоварен – малък момент при огромни обороти; колелата носят най-много.', 'Every check passes. The shaft is lightly loaded – a small torque at an enormous speed; the wheels carry the most.') });
      const pull = bladePull(b.rpm);
      const zb = (THRUST.z0 + THRUST.z1) / 2;
      const Fut = (1000 * b.T) / 23;
      const side = b.Fa >= 0 ? 1 : -1;
      const arrows: ForceArrow[] = [
        { at: [0, 0, CWHEEL.nose + 8], dir: [0, 0, 1], magnitude: b.Fc, label: `${nb(b.Fc)} N`, color: COLORS.air, group: 'axial' },
        { at: [0, 0, TWHEEL.nose - 4], dir: [0, 0, -1], magnitude: b.Ft, label: `${nb(b.Ft)} N`, color: COLORS.gas, group: 'axial' },
        ...[12, -12].map((y): ForceArrow => ({ at: [0, y, zb + side * 2], dir: [0, 0, -side], magnitude: Math.abs(b.Fa) / 2, label: y > 0 ? `Fa = ${nb(Math.abs(b.Fa))} N` : '', color: COLORS.bearing, mode: 'to', labelAt: 0, group: 'axial' })),
        // Clockwise from the front: at the top to the right (+x). The gas pushes the turbine, the air holds the compressor back.
        { at: [0, 23, (TWHEEL.z2 + TWHEEL.z1) / 2], dir: [1, 0, 0], magnitude: Fut / 2, label: `T = ${nb(b.T, 2)} N·m`, color: COLORS.gas, group: 'torque' },
        { at: [0, -23, (TWHEEL.z2 + TWHEEL.z1) / 2], dir: [-1, 0, 0], magnitude: Fut / 2, label: '', color: COLORS.gas, group: 'torque' },
        { at: [0, 23, 26], dir: [-1, 0, 0], magnitude: Fut / 2, label: `T = ${nb(b.T, 2)} N·m`, color: COLORS.air, group: 'torque' },
        { at: [0, -23, 26], dir: [1, 0, 0], magnitude: Fut / 2, label: '', color: COLORS.air, group: 'torque' },
        ...Array.from({ length: 6 }, (_, i): ForceArrow => {
          const a = (i * Math.PI) / 3 + 0.3;
          return { at: [26 * Math.cos(a), 26 * Math.sin(a), 24], dir: [Math.cos(a), Math.sin(a), 0], magnitude: pull, label: i === 1 ? `${nb(pull)} N` : '', color: COLORS.spin, group: 'spin' };
        }),
      ];
      return {
        values: [
          { label: L('Обороти на вала', 'Shaft speed'), value: `${Math.round(b.rpm / 1000)} 000 min⁻¹` },
          { label: L('Свръхналягане', 'Boost'), value: `${nb(b.boostBar, 2)} bar` },
          { label: L('Скорост на ръба на колелото', 'Speed of the wheel’s rim'), value: `${nb(b.tip)} m/s` },
          { label: L('Момент във вала', 'Torque in the shaft'), value: `${nb(b.T, 2)} N·m` },
          { label: L('Мощност през вала', 'Power through the shaft'), value: `${nb(b.powerKw, 1)} kW` },
          { label: L('Осева сила върху лагера', 'Axial force on the bearing'), value: `${nb(Math.abs(b.Fa))} N` },
          { label: L('Една лопатка тегли с', 'One blade pulls with'), value: `${nb(pull)} N` },
        ],
        checks,
        arrows: arrows.filter((a) => a.magnitude > 0.5),
        warnings,
      };
    },
    arrowScale: 0.75,
    still: true,
  };
}
