/**
 * Forces on the shaft on two bearings: the torque comes in at the coupling end, the gear passes it on to a mating
 * gear behind the shaft (−z), so the tooth force on our gear is the tangential force Ft downwards and the radial
 * force Fr towards the axis. Their resultant F bends the shaft between the bearings, which push back with RA and RB.
 * World frame: the shaft axis is X (z = 0 of the shaft body is the middle of bearing A), Y up.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { toothForces, torqueFromPower } from '../../core/engineering';
import {
  BEARING,
  COUPLING_KEY,
  DIA,
  GEAR,
  GEAR_D,
  P_ALLOW_KEY,
  SIGMA_ADM,
  SPAN,
  TAU_ADM_END,
  Z,
  type ShaftJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (n: number): string => `${nb(n / 1000, 2)} kN`;

export const COLORS = { ft: '#ff5a3c', fr: '#ffb020', reaction: '#3fb6ff', torque: '#b48cff' };
/** Dynamic load rating of the 6207 bearing, N. */
export const C_6207 = 25500;

/** The loads for the power P (kW) and the service factor KA at the speed of the configuration. */
export function loadOf(j: ShaftJoint, power: number, KA: number) {
  const T = KA * (power > 0 ? torqueFromPower(power, j.cfg.rpm) : 0);
  const tooth = T > 0 ? toothForces(T, GEAR_D, GEAR.alphaDeg) : { Ft: 0, Fr: 0 };
  const F = Math.hypot(tooth.Ft, tooth.Fr);
  const a = j.cfg.a;
  const b = SPAN - a;
  const RA = (F * b) / SPAN;
  const RB = (F * a) / SPAN;
  const M = (F * a * b) / SPAN / 1000; // N·m
  const d = j.cfg.d;
  const sigmaB = (M * 1000 * 32) / (Math.PI * d ** 3);
  const tau = (T * 1000 * 16) / (Math.PI * d ** 3);
  const sigmaV = Math.sqrt(sigmaB ** 2 + 3 * tau ** 2);
  const tauEnd = (T * 1000 * 16) / (Math.PI * DIA.coupling ** 3);
  const gk = j.g.gearKey;
  const gearKeyP = (2 * T * 1000) / (d * (gk.h - gk.t1) * gk.L);
  const couplingKeyP = (2 * T * 1000) / (DIA.coupling * (COUPLING_KEY.h - COUPLING_KEY.t1) * COUPLING_KEY.L);
  /** Nominal life of a 6207 in hours, L10h = (C / P)³ · 10⁶ / (60·n). */
  const life = (R: number): number => (R > 0 ? ((C_6207 / R) ** 3 * 1e6) / (60 * j.cfg.rpm) : Infinity);
  return { T, Ft: tooth.Ft, Fr: tooth.Fr, F, RA, RB, M, sigmaB, tau, sigmaV, tauEnd, gearKeyP, couplingKeyP, lifeA: life(RA), lifeB: life(RB) };
}

export function createForces(j: ShaftJoint): ForcesDef {
  const a = j.cfg.a;
  const R = GEAR_D / 2;
  const xEnd = (Z.couplingKey0 + Z.couplingKey1) / 2;
  const rEnd = DIA.coupling / 2;
  return {
    title: L('Сили по вала', 'Forces on the shaft'),
    intro: L(
      'Съединителят вкарва момента в левия край, а колелото го предава на насрещно колело зад вала. Зъбите му натискат нашето колело надолу с обиколната сила Ft и към оста с радиалната Fr. Тяхната сума F огъва вала, а двата лагера го държат с реакциите R_A и R_B. Задай мощността и коефициента на натоварване KA.',
      'The coupling brings the torque in at the left end, and the gear passes it on to a mating gear behind the shaft. Its teeth press our gear down with the tangential force Ft and towards the axis with the radial force Fr. Their sum F bends the shaft, and the two bearings hold it with the reactions R_A and R_B. Set the power and the service factor KA.',
    ),
    legend: [
      { color: COLORS.ft, label: L('Обиколна сила Ft', 'Tangential force Ft') },
      { color: COLORS.fr, label: L('Радиална сила Fr', 'Radial force Fr') },
      { color: COLORS.reaction, label: L('Реакции на лагерите', 'Bearing reactions') },
      { color: COLORS.torque, label: L('Моментът от съединителя', 'The torque from the coupling') },
    ],
    groups: [
      { id: 'gear', label: L('Колелото', 'The gear'), focus: ['gear', 'shaft', 'gearKey'], view: { target: [a, -12, -20], dir: [1, 0.25, -0.35], radius: 55 } },
      {
        id: 'bearings',
        label: L('Лагерите', 'The bearings'),
        focus: ['shaft', 'gear', 'bearingA', 'bearingB'],
        view: { target: [SPAN / 2 - 10, -10, 0], dir: [0.1, 0.12, 1], radius: 95 },
      },
      { id: 'torque', label: L('Моментът', 'The torque'), focus: ['shaft', 'couplingKey'], view: { target: [xEnd, 0, 0], dir: [-1, 0.35, 0.6], radius: 45 } },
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
        label: L('Коефициент на натоварване KA', 'Service factor KA'),
        kind: 'range',
        min: 1,
        max: 2,
        step: 0.05,
        default: 1,
        format: (v) => nb(v, 2),
        hint: L('1 – равномерно (вентилатор), 1,25 – умерени удари, 1,75 – силни удари (трошачка)', '1 – uniform (fan), 1.25 – moderate shocks, 1.75 – heavy shocks (crusher)'),
      },
    ],
    evaluate(v) {
      const s = loadOf(j, v.power, v.KA);
      const checks: StrengthCheck[] = [
        {
          label: L('Валът при колелото (огъване и усукване)', 'The shaft at the gear (bending and torsion)'),
          formula: 'σv = √(σb² + 3·τ²)',
          stress: s.sigmaV,
          limit: SIGMA_ADM,
          unit: 'MPa',
          safety: SIGMA_ADM / Math.max(s.sigmaV, 1e-9),
          required: 1,
          note: L('C45: σ_доп = 60 MPa за предварително оразмеряване', 'C45: σ_allow = 60 MPa for a preliminary sizing'),
        },
        {
          label: L('Краят ø30 (само усукване)', 'The ø30 end (torsion only)'),
          formula: 'τ = 16·T / (π·d³)',
          stress: s.tauEnd,
          limit: TAU_ADM_END,
          unit: 'MPa',
          safety: TAU_ADM_END / Math.max(s.tauEnd, 1e-9),
          required: 1,
        },
        {
          label: L('Шпонката на колелото (натиск)', 'The gear key (pressure)'),
          formula: 'p = 2·T / (d·(h − t1)·l)',
          stress: s.gearKeyP,
          limit: P_ALLOW_KEY,
          unit: 'MPa',
          safety: P_ALLOW_KEY / Math.max(s.gearKeyP, 1e-9),
          required: 1,
        },
        {
          label: L('Шпонката на съединителя (натиск)', 'The coupling key (pressure)'),
          formula: 'p = 2·T / (d·(h − t1)·l)',
          stress: s.couplingKeyP,
          limit: P_ALLOW_KEY,
          unit: 'MPa',
          safety: P_ALLOW_KEY / Math.max(s.couplingKeyP, 1e-9),
          required: 1,
        },
      ];
      const warnings: LabWarning[] = [];
      for (const c of checks) {
        if (c.safety < c.required) {
          warnings.push({
            level: 'error',
            text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
          });
        }
      }
      if (!warnings.length && s.T > 0) {
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Лагер ${s.RA >= s.RB ? 'A' : 'B'} е по-близо до колелото и носи повече – ${kN(Math.max(s.RA, s.RB))}; номиналният му живот е ${nb(Math.min(s.lifeA, s.lifeB), 0)} часа.`,
            `Every check passes. Bearing ${s.RA >= s.RB ? 'A' : 'B'} is closer to the gear and carries more – ${(Math.max(s.RA, s.RB) / 1000).toFixed(2)} kN; its nominal life is ${Math.min(s.lifeA, s.lifeB).toFixed(0)} hours.`,
          ),
        });
      }
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
        { label: L('Обиколна сила Ft = 2T / d_w', 'Tangential force Ft = 2T / d_w'), value: kN(s.Ft) },
        { label: L('Радиална сила Fr = Ft·tg 20°', 'Radial force Fr = Ft·tan 20°'), value: kN(s.Fr) },
        { label: L('Огъваща сила F = √(Ft² + Fr²)', 'Bending force F = √(Ft² + Fr²)'), value: kN(s.F) },
        { label: L('Реакции R_A = F·b / L, R_B = F·a / L', 'Reactions R_A = F·b / L, R_B = F·a / L'), value: `${kN(s.RA)} / ${kN(s.RB)}` },
        { label: L('Огъващ момент при колелото', 'Bending moment at the gear'), value: `${nb(s.M, 1)} N·m` },
        { label: L('Живот на лагерите L10h (A / B)', 'Bearing life L10h (A / B)'), value: Number.isFinite(s.lifeA) ? `${nb(s.lifeA / 1000, 0)} / ${nb(s.lifeB / 1000, 0)} ×1000 h` : '–' },
      ];
      const arrows: ForceArrow[] = [];
      if (s.T > 0.01) {
        const u: [number, number, number] = [0, s.Ft / s.F, -s.Fr / s.F]; // the reactions: against F
        arrows.push(
          // The mating gear sits behind the shaft (−z): its teeth press ours down and towards our axis.
          { at: [a, 0, -R], dir: [0, -1, 0], magnitude: s.Ft, label: `Ft = ${kN(s.Ft)}`, color: COLORS.ft, group: 'gear' },
          { at: [a, 0, -R], dir: [0, 0, 1], magnitude: s.Fr, label: `Fr = ${kN(s.Fr)}`, color: COLORS.fr, mode: 'to', gap: 0, group: 'gear' },
          { at: [0, 0, 0], dir: u, magnitude: s.RA, label: `R_A = ${kN(s.RA)}`, color: COLORS.reaction, mode: 'to', gap: BEARING.D / 2 + 2, group: 'bearings' },
          { at: [SPAN, 0, 0], dir: u, magnitude: s.RB, label: `R_B = ${kN(s.RB)}`, color: COLORS.reaction, mode: 'to', gap: BEARING.D / 2 + 2, group: 'bearings' },
          { at: [a, 0, 0], dir: [0, -s.Ft / s.F, s.Fr / s.F], magnitude: s.F, label: `F = ${kN(s.F)}`, color: COLORS.ft, mode: 'from', group: 'bearings' },
          // The coupling turns the shaft about +X: forwards (+z) on top, backwards underneath.
          { at: [xEnd, rEnd + 2, 0], dir: [0, 0, 1], magnitude: (s.T * 1000) / (2 * rEnd), label: `T = ${nb(s.T, 1)} N·m`, color: COLORS.torque, group: 'torque' },
          { at: [xEnd, -rEnd - 2, 0], dir: [0, 0, -1], magnitude: (s.T * 1000) / (2 * rEnd), label: '', color: COLORS.torque, group: 'torque' },
        );
      }
      return { values, checks, arrows, warnings };
    },
    arrowScale: 0.8,
  };
}
