/**
 * Forces in the jaw coupling. The motor turns the drive about +X (seen from the pump, counterclockwise): the three
 * jaws of hub A push the three spider legs in front of them (at 0°, 120° and 240° of the body frame), and those
 * push the jaws of hub B. The torque goes 1:1 from the motor shaft through key A, hub A, the spider, hub B and key B
 * into the pump shaft; a radial offset of the shafts adds a force that loads the bearings of both machines.
 * World frame: x along the shafts (x = 0 in the middle of the spider), y up; a body angle θ sits at
 * (y, z) = (r·sin θ, −r·cos θ) and turns towards +θ. The arrows are drawn on the model at rest.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { BORE, COUPLING, KEY_MOTOR, KEY_PUMP, P_ALLOW_KEY, RM, X, analyse, type CouplingJoint } from './params';
import { LEGS } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { leg: '#ff5a3c', jawB: '#3fb6ff', torque: '#b48cff', key: '#ffb020', misalign: '#3ddc84' };

/** Point at body angle θ and radius r, axial position x. */
const at = (x: number, r: number, th: number): Vec3 => [x, r * Math.sin(th), -r * Math.cos(th)];
/** Direction of turning (+θ) at body angle θ. */
const tangent = (th: number): Vec3 => [0, Math.cos(th), Math.sin(th)];
/** The legs that carry when the motor turns forwards: the one just ahead of each jaw of hub A. */
export const LOADED_LEGS = LEGS.filter((_, i) => i % 2 === 0);

/** The coupling under the power P (kW) times KA, with a radial offset (mm). */
export function loadOf(j: CouplingJoint, power: number, KA: number, radial: number): CouplingJoint {
  return analyse({ ...j.cfg, power: Math.max(0.01, power * KA), KA: 1, radial });
}

export function createForces(j: CouplingJoint): ForcesDef {
  const halfLeg = (Math.PI / 3 - (COUPLING.jawDeg * Math.PI) / 180) / 2;
  const rA = BORE.motor / 2;
  const rB = BORE.pump / 2;
  return {
    title: L('Сили в съединителя', 'Forces in the coupling'),
    intro: L(
      'Двигателят върти напред: всяка гърбица на главина A бута крака пред себе си, а кракът бута гърбицата на главина B. Носят три от шестте крака, на среден радиус Rm. Моментът минава 1:1 – през шпонка A, звездата и шпонка B – до вала на помпата. Ако осите са разминати, звездата дърпа двата вала един към друг. Задай мощността, коефициента KA и разминаването.',
      'The motor turns forwards: each jaw of hub A pushes the leg in front of it, and the leg pushes the jaw of hub B. Three of the six legs carry, on the mean radius Rm. The torque goes across 1:1 – through key A, the spider and key B – to the pump shaft. If the axes are out of line, the spider pulls the two shafts towards each other. Set the power, the factor KA and the offset.',
    ),
    legend: [
      { color: COLORS.leg, label: L('Гърбица A натиска крака', 'Jaw A presses the leg') },
      { color: COLORS.jawB, label: L('Кракът натиска гърбица B', 'The leg presses jaw B') },
      { color: COLORS.torque, label: L('Момент на валовете', 'Torque in the shafts') },
      { color: COLORS.key, label: L('Сила по шпонките', 'Force on the keys') },
      { color: COLORS.misalign, label: L('Сила от несъосност', 'Force from the offset') },
    ],
    groups: [
      { id: 'legs', label: L('Краката', 'The legs'), focus: ['spider', 'hubA', 'hubB'], view: { target: [0, 0, 0], dir: [1, 0.2, 0.25], radius: 55 } },
      { id: 'torque', label: L('Моментът', 'The torque'), focus: ['motorShaft', 'hubA', 'spider', 'hubB', 'pumpShaft'], view: { target: [-5, 0, 0], dir: [0.15, 0.4, 1], radius: 85 } },
      { id: 'keys', label: L('Шпонките', 'The keys'), focus: ['motorShaft', 'keyA', 'pumpShaft', 'keyB'], view: { target: [0, 18, -18], dir: [0.15, 1, 0.9], radius: 50 } },
      { id: 'misalign', label: L('Несъосността', 'The offset'), focus: ['motorShaft', 'hubA', 'spider', 'hubB', 'pumpShaft'], view: { target: [0, 0, 0], dir: [0, 0.1, 1], radius: 85 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      {
        id: 'power',
        label: L('Предавана мощност P', 'Power carried P'),
        kind: 'range',
        min: 0,
        max: 22,
        step: 0.5,
        default: j.cfg.power,
        format: (v) => `${nb(v, 1)} kW`,
        hint: L(`При ${j.cfg.rpm} min⁻¹`, `At ${j.cfg.rpm} min⁻¹`),
      },
      {
        id: 'KA',
        label: L('Коефициент на режима KA', 'Operating factor KA'),
        kind: 'range',
        min: 1,
        max: 2,
        step: 0.05,
        default: 1,
        format: (v) => nb(v, 2),
        hint: L('1 – равномерно (вентилатор), 1,25 – помпа, 2 – трошачка', '1 – uniform (fan), 1.25 – pump, 2 – crusher'),
      },
      {
        id: 'radial',
        label: L('Радиално разминаване ΔKr', 'Radial offset ΔKr'),
        kind: 'range',
        min: 0,
        max: 0.4,
        step: 0.01,
        default: j.cfg.radial,
        format: (v) => `${nb(v, 2)} mm`,
      },
    ],
    evaluate(v) {
      const s = loadOf(j, v.power, v.KA, v.radial);
      const on = v.power > 0;
      const g = s.grade;
      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(stress, 1e-9),
        required: 1,
        ...(note ? { note } : {}),
      });
      const checks: StrengthCheck[] = [
        check(
          L(`Звезда ${s.cfg.shore} Shore A: момент`, `Spider ${s.cfg.shore} Shore A: torque`),
          'KA·T·St ≤ T_KN',
          s.Treq,
          g.TKN,
          'N·m',
          L(`St = ${nb(s.St, 2)} при ${s.cfg.tempC} °C`, `St = ${s.St.toFixed(2)} at ${s.cfg.tempC} °C`),
        ),
        check(L('Шпонка A (двигател), натиск', 'Key A (motor), pressure'), 'p = 2·T / (d·(h − t1)·lw)', s.keyMotorP, P_ALLOW_KEY, 'MPa'),
        check(L('Шпонка B (помпа), натиск', 'Key B (pump), pressure'), 'p = 2·T / (d·(h − t1)·lw)', s.keyPumpP, P_ALLOW_KEY, 'MPa'),
        check(
          L('Радиално разминаване', 'Radial offset'),
          'ΔKr ≤ ΔKr,1500·√(1500/n)',
          s.cfg.radial,
          s.allowRadial,
          'mm',
          L(`Допустимото при ${s.cfg.rpm} min⁻¹`, `Allowed at ${s.cfg.rpm} min⁻¹`),
        ),
      ];
      const warnings: LabWarning[] = [];
      if (on)
        for (const c of checks)
          if (c.safety < c.required)
            warnings.push({
              level: 'error',
              text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
            });
      if (!warnings.length && on)
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Трите крака носят по ${nb(s.legF, 0)} N, а шпонките – по ${nb((2 * s.T * 1000) / BORE.motor, 0)} и ${nb((2 * s.T * 1000) / BORE.pump, 0)} N: колкото по-малък е радиусът, толкова по-голяма е силата за същия момент.`,
            `Every check passes. The three legs carry ${s.legF.toFixed(0)} N each, and the keys ${((2 * s.T * 1000) / BORE.motor).toFixed(0)} and ${((2 * s.T * 1000) / BORE.pump).toFixed(0)} N: the smaller the radius, the larger the force for the same torque.`,
          ),
        });
      const fKeyA = (2 * s.T * 1000) / BORE.motor;
      const fKeyB = (2 * s.T * 1000) / BORE.pump;
      const values = on
        ? [
            { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
            { label: L('Сила на крак F = T / (3·Rm)', 'Force per leg F = T / (3·Rm)'), value: `${nb(s.legF, 0)} N` },
            { label: L('Натиск по крака p = F / (h·l)', 'Pressure on a leg p = F / (h·l)'), value: `${nb(s.p, 2)} MPa` },
            { label: L('Усукване на звездата φ', 'Twist of the spider φ'), value: `${nb((s.twist * 180) / Math.PI, 2)}°` },
            { label: L('Шпонка A: F = 2T / d', 'Key A: F = 2T / d'), value: `${nb(fKeyA, 0)} N` },
            { label: L('Шпонка B: F = 2T / d', 'Key B: F = 2T / d'), value: `${nb(fKeyB, 0)} N` },
            { label: L('Сила от несъосност Fr = C_r·ΔKr', 'Force from the offset Fr = C_r·ΔKr'), value: `${nb(s.Fmis, 0)} N` },
          ]
        : [{ label: L('Момент', 'Torque'), value: '0 N·m' }];
      const arrows: ForceArrow[] = [];
      if (on) {
        for (const th of LOADED_LEGS) {
          // Jaw A presses the back face of the leg forwards; the front face presses jaw B forwards.
          arrows.push(
            { at: at(-4, RM, th - halfLeg), dir: tangent(th), magnitude: s.legF, label: th === LOADED_LEGS[1] ? `F = ${nb(s.legF, 0)} N` : '', color: COLORS.leg, mode: 'to', gap: 0, group: 'legs' },
            { at: at(4, RM, th + halfLeg), dir: tangent(th), magnitude: s.legF, label: '', color: COLORS.jawB, mode: 'from', group: 'legs' },
          );
        }
        // The same torque in both shafts: a couple on the motor shaft and on the pump shaft.
        const couple = (x: number, r: number, first: boolean): ForceArrow[] => [
          { at: [x, r + 2, 0], dir: [0, 0, 1], magnitude: (s.T * 1000) / (2 * r), label: first ? `T = ${nb(s.T, 1)} N·m` : '', color: COLORS.torque, group: 'torque' },
          { at: [x, -r - 2, 0], dir: [0, 0, -1], magnitude: (s.T * 1000) / (2 * r), label: '', color: COLORS.torque, group: 'torque' },
        ];
        arrows.push(...couple((X.motorShoulder + X.hubA0) / 2, rA, true), ...couple(X.hubB1 + 10, rB, false));
        // The keys at the top of the shafts: the motor shaft pushes hub A forwards, hub B pushes the pump shaft.
        arrows.push(
          { at: [X.keyA, rA + KEY_MOTOR.t2 / 2, 0], dir: [0, 0, 1], magnitude: fKeyA, label: `${nb(fKeyA, 0)} N`, color: COLORS.key, mode: 'to', gap: KEY_MOTOR.b / 2, group: 'keys' },
          { at: [X.keyB, rB + KEY_PUMP.t2 / 2, 0], dir: [0, 0, 1], magnitude: fKeyB, label: `${nb(fKeyB, 0)} N`, color: COLORS.key, mode: 'to', gap: KEY_PUMP.b / 2, group: 'keys' },
        );
        // The offset: the pump shaft is taken to sit high, so the spider pulls it down and the motor shaft up.
        if (s.Fmis > 0)
          arrows.push(
            { at: [X.hubA0 - 10, rA, 0], dir: [0, 1, 0], magnitude: s.Fmis, label: `Fr = ${nb(s.Fmis, 0)} N`, color: COLORS.misalign, mode: 'from', group: 'misalign' },
            { at: [X.hubB1 + 10, -rB, 0], dir: [0, -1, 0], magnitude: s.Fmis, label: `${nb(s.Fmis, 0)} N`, color: COLORS.misalign, mode: 'from', group: 'misalign' },
          );
      }
      return { values, checks, arrows, warnings };
    },
    arrowScale: 0.7,
    still: true,
  };
}
