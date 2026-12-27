/**
 * Forces on the bearing arrangement. The mating gear sits under the pinion (−y), so the teeth of the helical
 * pinion take three forces at the bottom of the pitch circle: the tangential force Ft (+z, against the motion of
 * the teeth), the radial force Fr (+y, towards the pinion's axis) and the axial force Fa (−x, towards bearing A).
 * Bearing B takes the larger reaction against Ft and Fr, bearing A the smaller one pulling the other way; Fa
 * passes through the sleeve, the inner ring of B and the collar into the shaft, and through bearing A into cover A.
 * World frame: the shaft axis is X (x = 0 is the middle of bearing A), Y up.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { BEARING_A, DIA, LIFE_TARGET, P_ALLOW_KEY, PINION_D, SIGMA_ADM, SPAN, TAU_ADM_END, Z, analyse, type UnitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (n: number): string => `${nb(n / 1000, 2)} kN`;

export const COLORS = { ft: '#ff5a3c', fr: '#ffb020', fa: '#3ddc84', reaction: '#3fb6ff', torque: '#b48cff' };

/** The largest equivalent load a bearing can carry for the target life at speed n: P = C / (L10h·60·n / 10⁶)^(1/p). */
export function loadForLife(C: number, kind: 'ball' | 'roller', rpm: number, hours = LIFE_TARGET): number {
  return C / Math.pow((hours * 60 * rpm) / 1e6, kind === 'ball' ? 1 / 3 : 3 / 10);
}

/** The arrangement under the power P (kW) times the service factor KA, at the speed and overhang of the configuration. */
export function loadOf(j: UnitJoint, power: number, KA: number): UnitJoint {
  return analyse({ ...j.cfg, power: Math.max(0.01, power * KA) });
}

export function createForces(j: UnitJoint): ForcesDef {
  const xG = SPAN + j.cfg.c;
  const R = PINION_D / 2;
  const xEnd = (Z.couplingKey0 + Z.couplingKey1) / 2;
  const rEnd = DIA.coupling / 2;
  const rB = BEARING_A.D / 2;
  return {
    title: L('Сили в лагерния възел', 'Forces in the bearing arrangement'),
    intro: L(
      'Насрещното колело е под нашето. Косите зъби дават три сили: обиколна Ft, радиална Fr и осова Fa = Ft·tg β. Колелото е на конзола, затова лагер B носи повече от цялата сила на зъбите, а лагер A я дърпа обратно. Осовата сила минава през втулката и вала до неподвижния лагер A и капака му. Задай мощността и коефициента на натоварване KA.',
      'The mating gear is under ours. The helical teeth give three forces: the tangential Ft, the radial Fr and the axial Fa = Ft·tan β. The pinion is overhung, so bearing B carries more than the whole tooth force, and bearing A pulls the other way. The axial force goes through the sleeve and the shaft to the locating bearing A and its cover. Set the power and the service factor KA.',
    ),
    legend: [
      { color: COLORS.ft, label: L('Обиколна сила Ft', 'Tangential force Ft') },
      { color: COLORS.fr, label: L('Радиална сила Fr', 'Radial force Fr') },
      { color: COLORS.fa, label: L('Осова сила Fa', 'Axial force Fa') },
      { color: COLORS.reaction, label: L('Реакции на лагерите', 'Bearing reactions') },
      { color: COLORS.torque, label: L('Моментът от съединителя', 'The torque from the coupling') },
    ],
    groups: [
      { id: 'pinion', label: L('Колелото', 'The pinion'), focus: ['pinion', 'shaft', 'pinionKey'], view: { target: [xG - 15, -25, 15], dir: [0.8, 0.22, 0.8], radius: 50 } },
      {
        id: 'bearings',
        label: L('Лагерите', 'The bearings'),
        focus: ['shaft', 'pinion', 'bearingA', 'bearingB', 'innerB'],
        view: { target: [(SPAN + xG) / 2 - 20, 0, 0], dir: [0.3, 1, -0.32], radius: 90 },
      },
      {
        id: 'axial',
        label: L('Осовата сила', 'The axial force'),
        focus: ['shaft', 'pinion', 'sleeve', 'innerB', 'bearingA', 'coverA', 'circlip'],
        view: { target: [SPAN / 2, 20, 0], dir: [0, 0.55, 1], radius: 90 },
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
      const on = v.power > 0;
      const PA = loadForLife(BEARING_A.C, 'ball', s.cfg.rpm);
      const PB = loadForLife(s.B.spec.C, s.B.spec.kind, s.cfg.rpm);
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
          L('Лагер A (6208): еквивалентен товар', 'Bearing A (6208): equivalent load'),
          'P = X·Fr + Y·Fa',
          s.A.P / 1000,
          PA / 1000,
          'kN',
          L(`Границата е товарът, при който животът е ${LIFE_TARGET} h`, `The limit is the load that gives a life of ${LIFE_TARGET} h`),
        ),
        check(L(`Лагер B (${s.B.spec.designation}): радиален товар`, `Bearing B (${s.B.spec.designation}): radial load`), 'P = Fr', s.B.P / 1000, PB / 1000, 'kN'),
        check(L('Валът над лагер B (огъване и усукване)', 'The shaft over bearing B (bending and torsion)'), 'σv = √(σb² + 3·τ²)', s.sigmaV, SIGMA_ADM, 'MPa'),
        check(L('Краят ø30 (само усукване)', 'The ø30 end (torsion only)'), 'τ = 16·T / (π·d³)', s.tauEnd, TAU_ADM_END, 'MPa'),
        check(L('Шпонката на колелото (натиск)', 'The pinion key (pressure)'), 'p = 2·T / (d·(h − t1)·l)', s.pinionKeyP, P_ALLOW_KEY, 'MPa'),
        check(L('Шпонката на съединителя (натиск)', 'The coupling key (pressure)'), 'p = 2·T / (d·(h − t1)·l)', s.couplingKeyP, P_ALLOW_KEY, 'MPa'),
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
            `Всички проверки минават. Лагер B носи ${kN(s.RB)} – ${nb(s.RB / s.F, 2)} пъти силата на зъбите, лагер A само ${kN(s.RA)}, но заедно с цялата осова сила ${kN(s.Fa)}.`,
            `Every check passes. Bearing B carries ${(s.RB / 1000).toFixed(2)} kN – ${(s.RB / s.F).toFixed(2)} times the tooth force, bearing A only ${(s.RA / 1000).toFixed(2)} kN, but with the whole axial force ${(s.Fa / 1000).toFixed(2)} kN.`,
          ),
        });
      const values = on
        ? [
            { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
            { label: L('Обиколна сила Ft = 2T / d', 'Tangential force Ft = 2T / d'), value: kN(s.Ft) },
            { label: L('Радиална сила Fr = Ft·tg αn / cos β', 'Radial force Fr = Ft·tan αn / cos β'), value: kN(s.Fr) },
            { label: L('Осова сила Fa = Ft·tg β', 'Axial force Fa = Ft·tan β'), value: kN(s.Fa) },
            { label: L('R_B: тангенциална / радиална равнина', 'R_B: tangential / radial plane'), value: `${kN(s.RBt)} / ${kN(s.RBr)}` },
            { label: L('R_A: тангенциална / радиална равнина', 'R_A: tangential / radial plane'), value: `${kN(s.RAt)} / ${kN(s.RAr)}` },
            { label: L('Реакции R_A / R_B', 'Reactions R_A / R_B'), value: `${kN(s.RA)} / ${kN(s.RB)}` },
            { label: L('Двойка от осовата сила Fa·d/2', 'Couple of the axial force Fa·d/2'), value: `${nb((s.Fa * R) / 1000, 1)} N·m` },
            { label: L('Живот L10h A / B', 'Life L10h A / B'), value: `${nb(s.A.L10h / 1000, 1)} / ${nb(s.B.L10h / 1000, 1)} ×1000 h` },
          ]
        : [{ label: L('Момент', 'Torque'), value: '0 N·m' }];
      const arrows: ForceArrow[] = [];
      if (on) {
        // Reactions in both planes together: A with (RAr up, RAt forwards), B against both (down and backwards).
        const uA: [number, number, number] = [0, s.RAr / s.RA, s.RAt / s.RA];
        const uB: [number, number, number] = [0, -s.RBr / s.RB, -s.RBt / s.RB];
        arrows.push(
          { at: [xG, -R, 0], dir: [0, 0, 1], magnitude: s.Ft, label: `Ft = ${kN(s.Ft)}`, color: COLORS.ft, group: 'pinion' },
          { at: [xG, -R, 0], dir: [0, 1, 0], magnitude: s.Fr, label: `Fr = ${kN(s.Fr)}`, color: COLORS.fr, mode: 'to', gap: 0, group: 'pinion' },
          { at: [xG, -R, 0], dir: [-1, 0, 0], magnitude: s.Fa, label: `Fa = ${kN(s.Fa)}`, color: COLORS.fa, group: 'pinion' },
          { at: [0, 0, 0], dir: uA, magnitude: s.RA, label: `R_A = ${kN(s.RA)}`, color: COLORS.reaction, mode: 'to', gap: rB + 2, group: 'bearings' },
          { at: [SPAN, 0, 0], dir: uB, magnitude: s.RB, label: `R_B = ${kN(s.RB)}`, color: COLORS.reaction, mode: 'to', gap: rB + 2, group: 'bearings' },
          { at: [xG, 0, 0], dir: [0, s.Fr / s.F, s.Ft / s.F], magnitude: s.F, label: `F = ${kN(s.F)}`, color: COLORS.ft, mode: 'from', group: 'bearings' },
          // The axial path: the pinion pushes the shaft towards A, bearing A pushes back through cover A.
          { at: [xG - 15, 30, 0], dir: [-1, 0, 0], magnitude: s.Fa, label: `Fa = ${kN(s.Fa)}`, color: COLORS.fa, mode: 'from', group: 'axial' },
          { at: [-BEARING_A.B / 2, rB - 6, 0], dir: [1, 0, 0], magnitude: s.Fa, label: `F_a,A = ${kN(s.Fa)}`, color: COLORS.reaction, mode: 'to', gap: 0, group: 'axial' },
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

