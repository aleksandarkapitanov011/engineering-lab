/**
 * Forces in the worm gearbox. At the mesh the tooth force splits into three, and the worm and the wheel swap them:
 * the circumferential force of the worm F_t1 is the axial force of the wheel F_a2, the axial force of the worm F_a1
 * is the circumferential force of the wheel F_t2 – about four times larger with a lead angle of 11°. So the worm
 * bearings carry a large thrust, and the thrust r₁ above the worm axis also tilts the worm and loads its two
 * bearings unequally. Turning the other way changes every sign and hands the thrust to the other bearing.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { L10H_REQUIRED, MESH, WHEEL_BRG_AT, WORM_BRG_AT, wormLoads } from './loads';
import { BRG_30208, BRG_30211, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

export const COLORS = { tangential: '#ff5a3c', axial: '#3fb6ff', radial: '#3ddc84', bearing: '#ffb020', thrust: '#b48cff' };

const WORM_PARTS = ['worm', 'wormBrgIn', 'wormBrgOut', 'fan'];
const WHEEL_PARTS = ['wheelShaft', 'wheelBrgB', 'wheelBrgA', 'hubKey', 'hub', 'rim'];

const add = (p: Vec3, q: Vec3, k = 1): Vec3 => [p[0] + k * q[0], p[1] + k * q[1], p[2] + k * q[2]];

export function createForces(d: WormDrive): ForcesDef {
  return {
    title: L('Сили в червячната предавка', 'Forces in the worm drive'),
    intro: L(
      'В зацепването силата върху зъба се разлага на три, а червякът и колелото си ги разменят: обиколната сила на червяка F_t1 е осова за колелото F_a2, а осовата сила на червяка F_a1 е обиколна за колелото F_t2 – при ъгъл на подема 11° около четири пъти по-голяма. Затова лагерите на червяка носят голяма осова сила, а тя, приложена r₁ над оста, накланя червяка и товари двата лагера различно. Обърни посоката – всички сили сменят знака и осовата отива в другия лагер.',
      'At the mesh the tooth force splits into three, and the worm and the wheel swap them: the circumferential force of the worm F_t1 is the axial force of the wheel F_a2, and the axial force of the worm F_a1 is the circumferential force of the wheel F_t2 – about four times larger with an 11° lead angle. So the worm bearings carry a large thrust, and that thrust, acting r₁ above the axis, tilts the worm and loads its two bearings unequally. Reverse the direction – every force changes its sign and the thrust goes into the other bearing.',
    ),
    legend: [
      { color: COLORS.tangential, label: L('Обиколна сила F_t (момент)', 'Circumferential force F_t (torque)') },
      { color: COLORS.axial, label: L('Осова сила F_a', 'Axial force F_a') },
      { color: COLORS.radial, label: L('Радиална сила F_r', 'Radial force F_r') },
      { color: COLORS.bearing, label: L('Радиални реакции на лагерите', 'Radial reactions of the bearings') },
      { color: COLORS.thrust, label: L('Осова реакция на лагера', 'Axial reaction of the bearing') },
    ],
    groups: [
      { id: 'worm', label: L('На червяка', 'On the worm'), focus: WORM_PARTS, view: { target: [0, 10, 0], dir: [0.3, 0.5, 1], radius: 330 } },
      { id: 'wheel', label: L('На колелото', 'On the wheel'), focus: WHEEL_PARTS, view: { target: [0, 80, 0], dir: [1, 0.35, 0.6], radius: 330 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'power', label: L('Мощност на двигателя P', 'Motor power P'), kind: 'range', min: 0.5, max: 11, step: 0.25, default: d.cfg.power, format: (v) => `${nb(v, 2)} kW` },
      {
        id: 'dir',
        label: L('Посока', 'Direction'),
        kind: 'choice',
        options: [1, -1],
        default: 1,
        format: (v) => (v > 0 ? '→ +x' : '← −x'),
        hint: L('Обратно – двигателят се върти наобратно и осовата сила отива в другия лагер', 'Reverse – the motor runs the other way and the thrust goes into the other bearing'),
      },
    ],
    evaluate(v) {
      const reverse = (v.dir ?? 1) < 0;
      const s = wormLoads(d.cfg, v.power ?? d.cfg.power, reverse);
      const f = s.forces;
      const k = reverse ? -1 : 1;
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
      const life = (name: string, where: LText, i: 0 | 1, shaft: typeof s.worm, brg: typeof BRG_30211): StrengthCheck =>
        check(
          L(`Лагер ${name} ${where.bg}: живот`, `Bearing ${name} ${where.en}: life`),
          'L10h = (C / P)^(10/3)·10⁶ / (60·n)',
          L10H_REQUIRED,
          shaft.L10h[i],
          'h',
          L(
            `F_r = ${nb(shaft.Fr[i], 0)} N, F_a = ${nb(shaft.Fa[i], 0)} N → P = ${nb(shaft.P[i], 0)} N; C = ${nb(brg.C / 1000, 1)} kN`,
            `F_r = ${ne(shaft.Fr[i], 0)} N, F_a = ${ne(shaft.Fa[i], 0)} N → P = ${ne(shaft.P[i], 0)} N; C = ${ne(brg.C / 1000, 1)} kN`,
          ),
        );
      const checks: StrengthCheck[] = [
        life('30211', L('на червяка до двигателя', 'of the worm at the motor'), 0, s.worm, BRG_30211),
        life('30208', L('на червяка до вентилатора', 'of the worm at the fan'), 1, s.worm, BRG_30208),
        life('30211', L('B на колелото', 'B of the wheel'), 0, s.wheel, BRG_30211),
        life('30211', L('A на колелото', 'A of the wheel'), 1, s.wheel, BRG_30211),
      ];
      const warnings: LabWarning[] = [];
      for (const c of checks)
        if (c.safety < 1)
          warnings.push({
            level: c.safety < 0.5 ? 'error' : 'warn',
            text: L(`${c.label.bg}: ${nb(c.limit, 0)} h < ${nb(L10H_REQUIRED, 0)} h.`, `${c.label.en}: ${ne(c.limit, 0)} h < ${ne(L10H_REQUIRED, 0)} h.`),
          });
      const takes = reverse ? L('лагерът 30208 до вентилатора', 'the 30208 at the fan') : L('лагерът 30211 до двигателя', 'the 30211 at the motor');
      warnings.push({
        level: warnings.length ? 'info' : 'ok',
        text: L(
          `F_a1 = ${nb(f.Fa1, 0)} N е ${nb(f.Fa1 / f.Ft1, 1)} пъти F_t1 = ${nb(f.Ft1, 0)} N – отношението е 1 / tg(γ + ρ′). Осовата сила поема ${takes.bg}, а моментът ѝ r₁·F_a1 = ${nb((f.Fa1 * d.pair.d1) / 2000, 0)} N·m разпределя F_r неравно: ${nb(s.worm.Fr[0], 0)} N до двигателя, ${nb(s.worm.Fr[1], 0)} N до вентилатора.`,
          `F_a1 = ${ne(f.Fa1, 0)} N is ${ne(f.Fa1 / f.Ft1, 1)} times F_t1 = ${ne(f.Ft1, 0)} N – the ratio is 1 / tan(γ + ρ′). The thrust goes into ${takes.en}, and its moment r₁·F_a1 = ${ne((f.Fa1 * d.pair.d1) / 2000, 0)} N·m shares F_r unequally: ${ne(s.worm.Fr[0], 0)} N at the motor, ${ne(s.worm.Fr[1], 0)} N at the fan.`,
        ),
      });
      const values = [
        { label: L('Моменти T₁ / T₂', 'Torques T₁ / T₂'), value: `${nb(s.T1, 1)} / ${nb(s.T2, 0)} N·m` },
        { label: L('F_t1 = F_a2 = 2·T₁ / d₁', 'F_t1 = F_a2 = 2·T₁ / d₁'), value: `${nb(f.Ft1, 0)} N` },
        { label: L('F_a1 = F_t2 = 2·T₂ / d₂', 'F_a1 = F_t2 = 2·T₂ / d₂'), value: `${nb(f.Fa1, 0)} N` },
        { label: L('F_r = F_t2·tg α_n / cos γ', 'F_r = F_t2·tan α_n / cos γ'), value: `${nb(f.Fr, 0)} N` },
        { label: L('Червяк: лагер до двигателя / до вентилатора', 'Worm: bearing at the motor / at the fan'), value: `${nb(s.worm.Fr[0], 0)} / ${nb(s.worm.Fr[1], 0)} N` },
        { label: L('Червяк: осова сила в лагерите', 'Worm: axial load in the bearings'), value: `${nb(s.worm.Fa[0], 0)} / ${nb(s.worm.Fa[1], 0)} N` },
        { label: L('Колело: лагер B / A', 'Wheel: bearing B / A'), value: `${nb(s.wheel.Fr[0], 0)} / ${nb(s.wheel.Fr[1], 0)} N` },
        { label: L('Колело: осова сила в лагерите', 'Wheel: axial load in the bearings'), value: `${nb(s.wheel.Fa[0], 0)} / ${nb(s.wheel.Fa[1], 0)} N` },
        { label: L('Огъващ момент: червяк / вал на колелото', 'Bending moment: worm / wheel shaft'), value: `${nb(s.worm.M, 0)} / ${nb(s.wheel.M, 0)} N·m` },
      ];
      const arrows: ForceArrow[] = [];
      // On the worm at the mesh: F_a1 along the axis, F_t1 against its turn, F_r pushing it away from the wheel.
      arrows.push(
        { at: MESH, dir: [k, 0, 0], magnitude: f.Fa1, label: `F_a1 = ${nb(f.Fa1, 0)} N`, color: COLORS.axial, group: 'worm' },
        { at: MESH, dir: [0, 0, -k], magnitude: f.Ft1, label: `F_t1 = ${nb(f.Ft1, 0)} N`, color: COLORS.tangential, group: 'worm' },
        { at: MESH, dir: [0, -1, 0], magnitude: f.Fr, label: `F_r = ${nb(f.Fr, 0)} N`, color: COLORS.radial, mode: 'to', group: 'worm' },
      );
      // The worm bearings: radial reactions and the thrust of the one that takes it.
      for (const i of [0, 1] as const) {
        const R = s.worm.R[i];
        arrows.push({ at: WORM_BRG_AT[i], dir: R, magnitude: s.worm.Fr[i], label: `${nb(s.worm.Fr[i], 0)} N`, color: COLORS.bearing, mode: 'to', gap: 55, group: 'worm' });
      }
      const tw = reverse ? 1 : 0;
      arrows.push({
        at: add(WORM_BRG_AT[tw], [0, 40, 0]),
        dir: [-k, 0, 0],
        magnitude: s.worm.Fa[tw],
        label: `${nb(s.worm.Fa[tw], 0)} N`,
        color: COLORS.thrust,
        group: 'worm',
      });
      // On the wheel at the mesh: the same three the other way.
      arrows.push(
        { at: MESH, dir: [-k, 0, 0], magnitude: f.Ft2, label: `F_t2 = ${nb(f.Ft2, 0)} N`, color: COLORS.tangential, group: 'wheel' },
        { at: MESH, dir: [0, 0, k], magnitude: f.Fa2, label: `F_a2 = ${nb(f.Fa2, 0)} N`, color: COLORS.axial, group: 'wheel' },
        { at: MESH, dir: [0, 1, 0], magnitude: f.Fr, label: `F_r = ${nb(f.Fr, 0)} N`, color: COLORS.radial, mode: 'to', group: 'wheel' },
      );
      for (const i of [0, 1] as const) {
        const R = s.wheel.R[i];
        arrows.push({ at: WHEEL_BRG_AT[i], dir: R, magnitude: s.wheel.Fr[i], label: `${nb(s.wheel.Fr[i], 0)} N`, color: COLORS.bearing, mode: 'to', gap: 55, group: 'wheel' });
      }
      const th = reverse ? 1 : 0;
      arrows.push({
        at: add(WHEEL_BRG_AT[th], [0, 55, 0]),
        dir: [0, 0, -k],
        magnitude: s.wheel.Fa[th],
        label: `${nb(s.wheel.Fa[th], 0)} N`,
        color: COLORS.thrust,
        group: 'wheel',
      });
      return { values, checks, arrows, warnings };
    },
    arrowScale: 2.6,
  };
}
