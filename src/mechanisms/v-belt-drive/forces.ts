/**
 * Forces in the V-belt drive. The motor pulley turns counter-clockwise (seen from the front) and pulls the belts in
 * along the lower strand: that one is tight (F₁ per belt), the upper one slack (F₂). Their difference F_u turns the fan
 * pulley; their sum – less the centrifugal part F_c, which the belt carries itself – pulls the two shafts towards
 * each other. On the fan shaft the pulley hangs out in front of the front pillow block, so that bearing carries more
 * than the whole pull, and the impeller hangs behind the rear one. The arrows are drawn in front of the pulleys.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { BEARING, IMPELLER, L10H_REQUIRED, MOTOR_LEVER, STRANDS, beltState, type V2 } from './loads';
import { BELT_Z, FAN, PILLOW_Z, PULLEY_W, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { tight: '#ff5a3c', slack: '#3fb6ff', shaft: '#b48cff', bearing: '#ffb020', weight: '#3ddc84' };
/** z of the arrows: just in front of the pulleys. */
const ZA = BELT_Z + PULLEY_W / 2 + 8;
/** How far outside the belts the strand arrows run, mm. */
const OUT = 26;

const v3 = (p: V2, z: number): Vec3 => [p[0], p[1], z];
const neg = (p: V2): V2 => [-p[0], -p[1]];
const mag = (p: V2): number => Math.hypot(p[0], p[1]);

export function createForces(d: Drive): ForcesDef {
  const { tight, slack } = STRANDS;
  const mid: Vec3 = [FAN.x / 2, FAN.y / 2, BELT_Z];
  return {
    title: L('Сили в ремъчната предавка', 'Forces in the belt drive'),
    intro: L(
      'Двигателят върти шайбата обратно на часовника и прибира ремъците по долния клон – той е опънатият (F₁), горният е отпуснатият (F₂). Разликата им F_u върти вентилатора, а сборът им дърпа двата вала един към друг – много повече, отколкото е самата обиколна сила. Голямата шайба виси пред предния лагер, затова той носи повече от цялата сила на ремъците. Задай мощността и колко са опънати ремъците.',
      'The motor turns its pulley counter-clockwise and pulls the belts in along the lower strand – that one is tight (F₁), the upper one slack (F₂). Their difference F_u turns the fan, and their sum pulls the two shafts towards each other – much more than the pull itself. The large pulley hangs in front of the front bearing, so that bearing carries more than the whole pull of the belts. Set the power and how tight the belts are.',
    ),
    legend: [
      { color: COLORS.tight, label: L('Опънат клон F₁', 'Tight strand F₁') },
      { color: COLORS.slack, label: L('Отпуснат клон F₂', 'Slack strand F₂') },
      { color: COLORS.shaft, label: L('Сила върху вала', 'Load on the shaft') },
      { color: COLORS.bearing, label: L('Реакции на лагерите', 'Reactions of the bearings') },
      { color: COLORS.weight, label: L('Тегло на колелото', 'Weight of the impeller') },
    ],
    groups: [
      { id: 'strands', label: L('Клоновете', 'The strands'), focus: ['pulley1', 'pulley2', 'belts', 'bush1', 'bush2'], view: { target: mid, dir: [0, 0.05, 1], radius: 330 } },
      { id: 'shafts', label: L('Валовете', 'The shafts'), focus: ['motorShaft', 'pulley1', 'fanShaft', 'pulley2'], view: { target: mid, dir: [0.2, 0.25, 1], radius: 330 } },
      {
        id: 'bearings',
        label: L('Лагерите', 'The bearings'),
        focus: ['fanShaft', 'rings', 'pillows', 'pulley2', 'impeller'],
        view: { target: [FAN.x, FAN.y, -250], dir: [1, 0.35, 0.35], radius: 480 },
      },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 15, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW`, hint: L(`При ${d.cfg.rpm} min⁻¹`, `At ${d.cfg.rpm} min⁻¹`) },
      {
        id: 'k',
        label: L('Опъване T / T₀', 'Tension T / T₀'),
        kind: 'range',
        min: 0.5,
        max: 2,
        step: 0.05,
        default: 1,
        format: (v) => `${nb(v, 2)}·T₀`,
        hint: L(`T₀ = ${nb(d.forces.T0, 0)} N на ремък по чертеж`, `T₀ = ${d.forces.T0.toFixed(0)} N per belt on the drawing`),
      },
    ],
    evaluate(v) {
      const s = beltState(d, v.power, v.k);
      const z = s.z;
      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, note?: LText, required = 1): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(stress, 1e-9),
        required,
        ...(note ? { note } : {}),
      });
      const checks: StrengthCheck[] = [
        check(
          L('Ремъците срещу приплъзване', 'The belts against slip'),
          'F_u ≤ 2·(T_m − F_c)·(e^μ′β − 1)/(e^μ′β + 1)',
          s.Fu,
          s.FuMax,
          'N',
          L(`e^μ′β = ${nb(s.e, 2)} при β₁ = ${nb((d.beta1 * 180) / Math.PI, 0)}°`, `e^μ′β = ${s.e.toFixed(2)} at β₁ = ${((d.beta1 * 180) / Math.PI).toFixed(0)}°`),
        ),
        check(
          L('Краят на вала на двигателя', 'The motor shaft end'),
          'F_r ≤ F_r,max(x)',
          s.shaftLoad,
          s.motorFrAllowed,
          'N',
          L(`На ${nb(MOTOR_LEVER, 1)} mm от рамото`, `At ${MOTOR_LEVER.toFixed(1)} mm from the shoulder`),
        ),
        check(
          L(`Преден лагер ${BEARING.name}: живот`, `Front bearing ${BEARING.name}: life`),
          'L10h = (C / P)³·10⁶ / (60·n₂)',
          L10H_REQUIRED,
          s.lifeFront,
          'h',
          L(`C = ${nb(BEARING.C / 1000, 1)} kN, P = ${nb(s.front, 0)} N`, `C = ${(BEARING.C / 1000).toFixed(1)} kN, P = ${s.front.toFixed(0)} N`),
        ),
      ];
      const on = v.power > 0;
      const warnings: LabWarning[] = [];
      if (on && s.slipSafety < 0.99)
        warnings.push({
          level: 'error',
          text: L(
            `Ремъците приплъзват: трябва да дърпат ${nb(s.Fu, 0)} N, а при ${nb(v.k, 2)}·T₀ могат ${nb(s.FuMax, 0)} N. Отпуснатият клон пада почти до нула.`,
            `The belts slip: they must pull ${s.Fu.toFixed(0)} N, and at ${v.k.toFixed(2)}·T₀ they can pull ${s.FuMax.toFixed(0)} N. The slack strand falls almost to nothing.`,
          ),
        });
      for (const c of checks.slice(1))
        if (c.safety < c.required)
          warnings.push({
            level: 'error',
            text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
          });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Ремъците въртят вентилатора с F_u = ${nb(z * s.Fu, 0)} N, а дърпат валовете с ${nb(s.shaftLoad, 0)} N – ${on ? `${nb(s.shaftLoad / Math.max(z * s.Fu, 1e-9), 1)} пъти повече` : 'и в покой'}: така клинът държи, без да приплъзва. Предният лагер носи ${nb(s.front, 0)} N, задният ${nb(s.rear, 0)} N.`,
            `The belts turn the fan with F_u = ${(z * s.Fu).toFixed(0)} N and pull the shafts with ${s.shaftLoad.toFixed(0)} N – ${on ? `${(s.shaftLoad / Math.max(z * s.Fu, 1e-9)).toFixed(1)} times more` : 'at rest too'}: that is how the wedge grips without slipping. The front bearing carries ${s.front.toFixed(0)} N, the rear one ${s.rear.toFixed(0)} N.`,
          ),
        });
      const values = [
        { label: L('Момент на двигателя / на вентилатора', 'Torque of the motor / of the fan'), value: `${nb(s.T1, 1)} / ${nb(s.T2, 1)} N·m` },
        { label: L('Обиколна сила на ремък F_u = 1000·P / (z·v)', 'Pull per belt F_u = 1000·P / (z·v)'), value: `${nb(s.Fu, 0)} N` },
        { label: L('Центробежна сила F_c = m′·v²', 'Centrifugal force F_c = m′·v²'), value: `${nb(s.Fc, 1)} N` },
        { label: L('Средно опъване при работа T_m = T / 0,9', 'Mean tension running T_m = T / 0.9'), value: `${nb(s.Tm, 0)} N` },
        { label: L('F₁ = T_m + F_u/2 / F₂ = T_m − F_u/2', 'F₁ = T_m + F_u/2 / F₂ = T_m − F_u/2'), value: `${nb(s.F1, 0)} / ${nb(s.F2, 0)} N` },
        { label: L('Сила по валовете (всички ремъци)', 'Load on the shafts (all belts)'), value: `${nb(s.shaftLoad, 0)} N` },
        { label: L('Огъващ момент: вал на двигателя / вентилатора', 'Bending moment: motor / fan shaft'), value: `${nb(s.motorMoment / 1000, 1)} / ${nb(s.fanMoment / 1000, 1)} N·m` },
        { label: L('Лагери: преден / заден', 'Bearings: front / rear'), value: `${nb(s.front, 0)} / ${nb(s.rear, 0)} N` },
      ];
      const arrows: ForceArrow[] = [];
      const pull = (F: number): number => z * Math.max(0, F - s.Fc);
      // The strands at both pulleys: each pulls its pulley along the strand, towards the other one (drawn a little
      // outside the belts, so they do not hide in them).
      const out = (p: V2, n: V2): V2 => [p[0] + OUT * n[0], p[1] + OUT * n[1]];
      arrows.push(
        { at: v3(out(tight.atMotor, tight.n), ZA), dir: v3(tight.dir, 0), magnitude: pull(s.F1), label: `z·F₁ = ${nb(z * s.F1, 0)} N`, color: COLORS.tight, group: 'strands' },
        { at: v3(out(slack.atMotor, slack.n), ZA), dir: v3(slack.dir, 0), magnitude: pull(s.F2), label: `z·F₂ = ${nb(z * s.F2, 0)} N`, color: COLORS.slack, group: 'strands' },
        { at: v3(out(tight.atFan, tight.n), ZA), dir: v3(neg(tight.dir), 0), magnitude: pull(s.F1), label: '', color: COLORS.tight, group: 'strands' },
        { at: v3(out(slack.atFan, slack.n), ZA), dir: v3(neg(slack.dir), 0), magnitude: pull(s.F2), label: '', color: COLORS.slack, group: 'strands' },
      );
      // Their sum on each shaft, at the middle of the pulley.
      arrows.push(
        { at: [0, 0, ZA], dir: v3(s.onMotor, 0), magnitude: s.shaftLoad, label: `${nb(s.shaftLoad, 0)} N`, color: COLORS.shaft, group: 'shafts' },
        { at: [FAN.x, FAN.y, ZA], dir: v3(s.onFan, 0), magnitude: s.shaftLoad, label: `${nb(s.shaftLoad, 0)} N`, color: COLORS.shaft, group: 'shafts' },
      );
      // The fan shaft: the pull at the pulley, the weight of the impeller, the two bearings holding it.
      arrows.push(
        { at: [FAN.x, FAN.y, BELT_Z], dir: v3(s.onFan, 0), magnitude: s.shaftLoad, label: `${nb(s.shaftLoad, 0)} N`, color: COLORS.shaft, group: 'bearings' },
        { at: [FAN.x, FAN.y, IMPELLER.z], dir: [0, -1, 0], magnitude: mag(s.W), label: `G = ${nb(mag(s.W), 0)} N`, color: COLORS.weight, group: 'bearings' },
        { at: [FAN.x, FAN.y, PILLOW_Z[0]], dir: v3(s.RA, 0), magnitude: s.front, label: `${nb(s.front, 0)} N`, color: COLORS.bearing, mode: 'to', gap: 22, group: 'bearings' },
        { at: [FAN.x, FAN.y, PILLOW_Z[1]], dir: v3(s.RB, 0), magnitude: s.rear, label: `${nb(s.rear, 0)} N`, color: COLORS.bearing, mode: 'to', gap: 22, group: 'bearings' },
      );
      return { values, checks, arrows, warnings };
    },
    arrowScale: 3.2,
  };
}
