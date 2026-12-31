/**
 * Forces in the splined joint, drawn on the model at rest. The shaft is driven (+x turns the top towards +z) and
 * pushes the gear round with the leading flank of each of its eight teeth; the gear drives its mate at the mesh
 * between the shafts, whose tooth pushes back against the motion (Ft) and towards the axis (Fr). The flanks carry
 * the same torque at the mean diameter of the spline – 2.7 times nearer the axis than the pitch circle – so they
 * are pressed together that many times harder. The fork shows what that costs when the gear is shifted under load:
 * the friction of the flanks, μ·2T / dm, against a few newtons with the shaft stopped.
 *
 * Body frames (see params): local +Z along the shaft = world x, local +X = world −Z; a tooth of the spline at local
 * angle φ from local +X sits at world (y, z) = (r·sin φ, −r·cos φ).
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { gearMass } from './drawings/assembly';
import { FORK_X } from './parts';
import { A, FORK, GEAR1, GEAR_STEEL, HUB_L, HUB_Z, P_ALLOW, RAIL, SHAFT_STEEL, Z, analyse, type SplineJoint } from './params';
import { MODE_NAME, TAU_ALLOW } from './lab';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const kN = (v: number, d = 1): string => nb(v / 1000, d);
const kNe = (v: number, d = 1): string => ne(v / 1000, d);

export const COLORS = { tooth: '#ff5a3c', radial: '#ffb020', flank: '#3fb6ff', drive: '#3ddc84', shift: '#b48cff', friction: '#ff8fb3' };

/** The middle of the gear teeth along the shaft, where the mesh force acts (world x). */
export const X_MESH = Z.engaged + (HUB_Z.start + HUB_Z.teethEnd) / 2;
/** The collar end of the hub, seen from the iso view: the flank arrows are drawn there. */
const X_FACE = Z.engaged + HUB_L / 2;
/** The mesh point: on the line of centres, on the pitch circle of the sliding gear. */
const MESH: Vec3 = [X_MESH, 0, -GEAR1.d / 2];

/** A point at radius r and local angle φ round the first shaft, and the direction of its turn there. */
export const atPhi = (x: number, r: number, phi: number): Vec3 => [x, r * Math.sin(phi), -r * Math.cos(phi)];
export const turnAt = (phi: number): Vec3 => [0, Math.cos(phi), Math.sin(phi)];
const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]];

/** Local angles of the leading flanks of the shaft teeth (at the mean diameter): they push the hub round. */
export function flankAngles(j: SplineJoint): number[] {
  const step = (2 * Math.PI) / j.spline.N;
  const half = Math.asin(j.spline.B / 2 / (j.dm / 2));
  return Array.from({ length: j.spline.N }, (_, i) => i * step + half);
}

/** The axial force on the fork: under load the friction of the flanks, stopped the friction of the gear's weight. */
export function forkForce(j: SplineJoint, underLoad: boolean): number {
  return underLoad ? j.shiftForce : j.cfg.mu * gearMass() * 9.81;
}

export function createForces(j0: SplineJoint): ForcesDef {
  return {
    title: L('Сили в съединението', 'Forces in the joint'),
    intro: L(
      'Валът е задвижван и бута колелото напред с предния фланг на всеки от осемте си зъба; колелото върти насрещното между двата вала, чийто зъб бута назад срещу движението (Ft) и към оста (Fr). Фланговете носят същия момент на средния диаметър на шлиците – 2,7 пъти по-близо до оста от делителната окръжност, затова се натискат 2,7 пъти по-силно. Вилката показва колко струва превключването под товар.',
      'The shaft is driven and pushes the gear round with the leading flank of each of its eight teeth; the gear turns its mate between the shafts, whose tooth pushes back against the motion (Ft) and towards the axis (Fr). The flanks carry the same torque at the mean diameter of the spline – 2.7 times nearer the axis than the pitch circle – so they are pressed 2.7 times harder. The fork shows what shifting under load costs.',
    ),
    legend: [
      { color: COLORS.tooth, label: L('Обиколна сила в зъба Ft', 'Tangential tooth force Ft') },
      { color: COLORS.radial, label: L('Радиална сила в зъба Fr', 'Radial tooth force Fr') },
      { color: COLORS.flank, label: L('Сили по фланговете на шлиците', 'Forces on the spline flanks') },
      { color: COLORS.drive, label: L('Задвижване на вала', 'Drive of the shaft') },
      { color: COLORS.shift, label: L('Сила на вилката', 'Force on the fork') },
      { color: COLORS.friction, label: L('Триене по фланговете', 'Friction on the flanks') },
    ],
    groups: [
      { id: 'gear', label: L('На колелото', 'On the gear'), focus: ['gear'], view: { target: [X_FACE - 20, 0, -25], dir: [1, 0.45, 0.6], radius: 105 } },
      { id: 'shaft', label: L('На вала', 'On the shaft'), focus: ['shaft'], view: { target: [20, 0, 0], dir: [0.9, 0.5, 0.75], radius: 120 } },
      { id: 'fork', label: L('Превключване', 'Shifting'), focus: ['gear', 'fork'], view: { target: [Z.engaged + 10, 30, 0], dir: [0.5, 0.55, 1], radius: 100 } },
      { id: 'out', label: L('На насрещното', 'On the mate'), focus: ['gear2', 'shaft2'], view: { target: [X_MESH, 0, -A + 30], dir: [0.8, 0.5, 0.7], radius: 120 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1, max: 30, step: 0.5, default: j0.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      {
        id: 'KA',
        label: L('Коефициент на натоварване KA', 'Service factor KA'),
        kind: 'range',
        min: 1,
        max: 2.5,
        step: 0.25,
        default: j0.cfg.KA,
        format: (v) => nb(v, 2),
        hint: L('1 – равномерно, 2 – силни удари', '1 – uniform, 2 – heavy shocks'),
      },
      {
        id: 'load',
        label: L('Превключване', 'Shifting'),
        kind: 'choice',
        options: [0, 1],
        default: 0,
        format: (v) => lt(v ? L('под товар', 'under load') : L('на спрял вал', 'with the shaft stopped')),
      },
    ],
    evaluate(v) {
      const under = (v.load ?? 0) >= 0.5;
      const j = analyse({
        ...j0.cfg,
        mode: under ? 'load' : 'idle',
        power: Math.min(30, Math.max(1, v.power ?? j0.cfg.power)),
        KA: Math.min(2.5, Math.max(1, v.KA ?? j0.cfg.KA)),
      });
      const Ft = j.cfg.KA * j.Ftooth;
      const Fr = j.cfg.KA * j.Fradial;
      const rm = j.dm / 2;
      const each = j.Fm / j.spline.N;
      const arrows: ForceArrow[] = [];
      // On the gear: the mate's tooth at the mesh (it moves up there), the shaft's flanks round the bore.
      arrows.push(
        { at: MESH, dir: [0, -1, 0], magnitude: Ft, label: `Ft = ${kN(Ft, 2)} kN`, color: COLORS.tooth, group: 'gear' },
        { at: MESH, dir: [0, 0, 1], magnitude: Fr, label: `Fr = ${kN(Fr, 2)} kN`, color: COLORS.radial, mode: 'to', group: 'gear' },
      );
      flankAngles(j).forEach((phi, i) => {
        const p = atPhi(X_FACE + 0.5, rm, phi);
        const label = i === 1 ? lt(L(`${j.spline.N} × ${kN(each, 2)} kN`, `${j.spline.N} × ${kNe(each, 2)} kN`)) : '';
        arrows.push({ at: p, dir: turnAt(phi), magnitude: each, label, color: COLORS.flank, group: 'gear' });
        arrows.push({ at: p, dir: neg(turnAt(phi)), magnitude: each, label, color: COLORS.flank, group: 'shaft' });
      });
      // On the shaft: the motor's couple at the drive end, and the tooth force handed over by the spline.
      const xDrive = Z.driveEnd + 14;
      const r = 20;
      const couple = (1000 * j.Tpeak) / (2 * r);
      arrows.push(
        { at: atPhi(xDrive, r, Math.PI / 2), dir: turnAt(Math.PI / 2), magnitude: couple, label: `T = ${nb(j.Tpeak, 0)} N·m`, color: COLORS.drive, group: 'shaft' },
        { at: atPhi(xDrive, r, -Math.PI / 2), dir: turnAt(-Math.PI / 2), magnitude: couple, label: '', color: COLORS.drive, group: 'shaft' },
        { at: [X_MESH, 0, -j.spline.d / 2], dir: [0, -1, 0], magnitude: Ft, label: 'Ft', color: COLORS.tooth, group: 'shaft' },
        { at: [X_MESH, 0, -j.spline.d / 2], dir: [0, 0, 1], magnitude: Fr, label: 'Fr', color: COLORS.radial, mode: 'to', group: 'shaft' },
      );
      // Shifting out to neutral: the lever pushes the fork on its rail (the fork the groove), the flanks hold it back.
      const push = forkForce(j, under);
      arrows.push({
        at: [FORK_X - FORK.bossL / 2, RAIL.y, 0],
        dir: [1, 0, 0],
        magnitude: push,
        label: under ? `F = μ·2T / dm = ${kN(push, 2)} kN` : `F ≈ ${nb(push, 0)} N`,
        color: COLORS.shift,
        mode: 'to',
        group: 'fork',
      });
      flankAngles(j).forEach((phi, i) =>
        arrows.push({
          at: atPhi(X_FACE + 0.5, rm, phi),
          dir: [-1, 0, 0],
          magnitude: push / j.spline.N,
          label: i === 1 ? lt(L(`триене ${j.spline.N} × ${kN(push / j.spline.N, 2)} kN`, `friction ${j.spline.N} × ${kNe(push / j.spline.N, 2)} kN`)) : '',
          color: COLORS.friction,
          group: 'fork',
        }),
      );
      // On the mate: the same tooth force, the other way (it is driven up at the mesh) and towards its own axis.
      arrows.push(
        { at: MESH, dir: [0, 1, 0], magnitude: Ft, label: `Ft = ${kN(Ft, 2)} kN`, color: COLORS.tooth, group: 'out' },
        { at: MESH, dir: [0, 0, -1], magnitude: Fr, label: `Fr = ${kN(Fr, 2)} kN`, color: COLORS.radial, mode: 'to', group: 'out' },
      );

      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(
          L('Натиск по фланговете', 'Pressure on the flanks'),
          'p = 2T / (dm·h′·L·z·φ)',
          j.p,
          j.pAllow,
          'MPa',
          1,
          L(`${lt(MODE_NAME[j.cfg.mode])}, ориентировъчно`, `${MODE_NAME[j.cfg.mode].en}, estimated`),
        ),
        check(L('Срязване на шлиците', 'Shear of the splines'), 'τ = 2T / (dm·B·L·z·φ)', j.tau, SHAFT_STEEL.Re / Math.sqrt(3), 'MPa', 2),
        check(L('Усукване на вала при d', 'Torsion of the shaft at d'), 'τ = 16T / (π·d³)', j.tauShaft, 2 * TAU_ALLOW, 'MPa', 2, L('статично; умората – отделно', 'static; fatigue apart')),
        check(L('Зъбите на колелото: петата', 'The gear teeth: the root'), 'σF = Ft·YF / (b·m)', j.rootStress, GEAR_STEEL.Re, 'MPa', 2, L('статично, YF ориентировъчно', 'static, YF estimated')),
      ];
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(j.Tpeak, 0)} N·m` },
        { label: L(`Зъб: Ft / Fr на ø${GEAR1.d}`, `Tooth: Ft / Fr on ø${GEAR1.d}`), value: `${kN(Ft, 2)} / ${kN(Fr, 2)} kN` },
        { label: L(`Флангове: 2T / dm на ø${nb(j.dm, 0)}`, `Flanks: 2T / dm on ø${ne(j.dm, 0)}`), value: `${kN(j.Fm)} kN` },
        { label: L('На един носещ фланг', 'On one bearing flank'), value: `${kN(j.Fflank, 2)} kN` },
        { label: L('Натиск p', 'Pressure p'), value: `${nb(j.p, 1)} MPa` },
        { label: L('Сила на вилката', 'Force on the fork'), value: under ? `${kN(push, 2)} kN` : `≈ ${nb(push, 0)} N` },
        { label: L('Изходящ вал: n / T', 'Output shaft: n / T'), value: `${nb(j.n2, 0)} min⁻¹ / ${nb(j.cfg.KA * j.T2, 0)} N·m` },
      ];
      const warnings: LabWarning[] = [
        {
          level: 'info',
          text: L(
            `Силата в зъба ${kN(Ft, 2)} kN е на r ${GEAR1.d / 2}, фланговете – на r ${nb(rm, 1)}: те се натискат ${nb(GEAR1.d / j.dm, 1)} пъти по-силно (${kN(j.Fm)} kN общо). Но се делят на ${j.spline.N} – по ${kN(each, 2)} kN на фланг, а с неравномерното носене (φ = 0,75) – ${kN(j.Fflank, 2)} kN.`,
            `The tooth force of ${kNe(Ft, 2)} kN is at r ${GEAR1.d / 2}, the flanks at r ${ne(rm, 1)}: they are pressed ${ne(GEAR1.d / j.dm, 1)} times harder (${kNe(j.Fm)} kN in all). But they share it by ${j.spline.N} – ${kNe(each, 2)} kN a flank, and with the uneven bearing (φ = 0.75) ${kNe(j.Fflank, 2)} kN.`,
          ),
        },
        under
          ? {
              level: 'warn',
              text: L(
                `Под товар фланговете се плъзгат притиснати с ${kN(j.Fm)} kN: вилката бута с ${kN(push, 2)} kN, а натискът ${nb(j.p, 1)} MPa е ${nb(j.p / P_ALLOW.load.p, 1)} пъти над допустимите ${P_ALLOW.load.p} MPa за плъзгане под товар – фланговете се надират.`,
                `Under load the flanks slide pressed together with ${kNe(j.Fm)} kN: the fork pushes with ${kNe(push, 2)} kN, and the pressure of ${ne(j.p, 1)} MPa is ${ne(j.p / P_ALLOW.load.p, 1)} times the ${P_ALLOW.load.p} MPa allowed for sliding under load – the flanks gall.`,
              ),
            }
          : {
              level: 'info',
              text: L(
                `На спрял вал фланговете не са притиснати: вилката плъзга само колелото (${nb(gearMass(), 1)} kg) – около ${nb(push, 0)} N. Затова правите шлици се превключват на спряло.`,
                `With the shaft stopped the flanks are not pressed: the fork slides only the gear (${ne(gearMass(), 1)} kg) – about ${ne(push, 0)} N. That is why straight splines are shifted at a standstill.`,
              ),
            },
      ];
      if (j.S < 1 && !under)
        warnings.push({
          level: 'error',
          text: L(
            `Натискът ${nb(j.p, 1)} MPa е над допустимите ${j.pAllow} MPa: фланговете ще се износят.`,
            `The pressure of ${ne(j.p, 1)} MPa is over the ${j.pAllow} MPa allowed: the flanks will wear.`,
          ),
        });
      return { values, checks, arrows, warnings };
    },
    still: true,
  };
}
