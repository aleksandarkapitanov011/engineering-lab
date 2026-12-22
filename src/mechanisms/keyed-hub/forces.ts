/**
 * Forces of the keyed joint in service. The belts pull the pulley with a tight and a slack side; their difference
 * times the radius is the torque. The hub passes it to the key by pressing on the upper part of one flank, and
 * the shaft holds the key on the lower part of the other flank: the force on each is F = 2·T / d. The arrows are
 * drawn on the model at rest (the key on top), with world X along the shaft and the shaft turning about +X.
 * Units: N, mm, MPa.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { keyBearingPressure, keyShearStress, torqueFromPower } from '../../core/engineering';
import { BELT, D, KEY, PULLEY, P_ALLOW, Z, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (v: number, d = 2): string => `${nb(v / 1000, d)} kN`;

/** Allowed shear stress of a C45 key under a pulsating load (MPa). */
export const TAU_ALLOW_KEY = 90;
export const COLORS = { hub: '#ff5a3c', shaft: '#2fbf71', tight: '#3c9dff', slack: '#8fc6ff', radial: '#ffb020' };

/** The joint carrying the power P (kW) with the service factor KA. */
export function loadOf(j: KeyJoint, power: number, KA: number) {
  const T = KA * torqueFromPower(Math.max(power, 1e-6), j.cfg.rpm);
  const F = (2 * T * 1000) / D;
  const p = keyBearingPressure(T, D, KEY.h, KEY.t1, j.lw);
  const pShaft = (2 * T * 1000) / (D * KEY.t1 * j.lw);
  const tau = keyShearStress(T, D, KEY.b, j.lw);
  // Belts: F1 − F2 = Ft at the pitch radius, F1 / F2 = BELT.ratio.
  const Ft = (2 * T * 1000) / BELT.dw;
  const F2 = Ft / (BELT.ratio - 1);
  const F1 = Ft + F2;
  return { T, F, p, pShaft, tau, Ft, F1, F2, Fr: F1 + F2 };
}

export function createForces(j: KeyJoint): ForcesDef {
  const { z0, z1 } = j.keyway;
  const xm = (z0 + z1) / 2;
  const yHub = D / 2 + (KEY.h - KEY.t1) / 2; // middle of the part of the key in the hub
  const yShaft = D / 2 - KEY.t1 / 2; // middle of the part in the shaft
  const xHub = (Z.hub0 + Z.hub1) / 2;
  const R = BELT.dw / 2;
  return {
    title: L('Сили в шпонковото съединение', 'Forces in the keyed joint'),
    intro: L(
      'Ремъците дърпат шайбата с опънат и отпуснат клон; разликата им по радиуса е моментът. Главината натиска горната част на шпонката от едната страна, а валът я задържа с долната част от другата: силата е F = 2T / d. Задай мощността и коефициента на натоварване KA (удари при работа).',
      'The belts pull the pulley with a tight and a slack side; their difference times the radius is the torque. The hub presses the upper part of the key on one side, and the shaft holds it with the lower part on the other: the force is F = 2T / d. Set the power and the service factor KA (shocks in service).',
    ),
    legend: [
      { color: COLORS.hub, label: L('Главината натиска шпонката', 'The hub presses the key') },
      { color: COLORS.shaft, label: L('Валът задържа шпонката', 'The shaft holds the key') },
      { color: COLORS.tight, label: L('Опънат клон F1', 'Tight side F1') },
      { color: COLORS.slack, label: L('Отпуснат клон F2', 'Slack side F2') },
      { color: COLORS.radial, label: L('Радиална сила на вала Fr', 'Radial load on the shaft Fr') },
    ],
    groups: [
      {
        id: 'key',
        label: L('Шпонката', 'The key'),
        focus: ['key', 'shaft'],
        view: { target: [xm, yShaft + 2, 0], dir: [0.35, 0.55, 1], radius: 95 },
      },
      {
        id: 'belt',
        label: L('Ремъците', 'The belts'),
        focus: ['pulley', 'shaft'],
        view: { target: [xHub, -40, 0], dir: [1, 0.15, 0.45], radius: 320 },
      },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      {
        id: 'power',
        label: L('Предавана мощност P', 'Power carried P'),
        kind: 'range',
        min: 0,
        max: 30,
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
    still: true,
    evaluate(v) {
      const s = loadOf(j, v.power, v.KA);
      const pAllowShaft = P_ALLOW.steel;
      const checks: StrengthCheck[] = [
        {
          label: L('Шпонката в главината (натиск)', 'The key in the hub (pressure)'),
          formula: 'p = 2·KA·T / (d·(h − t1)·lw)',
          stress: s.p,
          limit: j.pAllow,
          unit: 'MPa',
          safety: j.pAllow / s.p,
          required: 1,
          note: j.cfg.hub === 'steel' ? L('Стоманена главина: p_доп = 100 MPa', 'Steel hub: p_allow = 100 MPa') : L('Чугунена главина: p_доп = 55 MPa', 'Cast iron hub: p_allow = 55 MPa'),
        },
        {
          label: L('Шпонката във вала (натиск)', 'The key in the shaft (pressure)'),
          formula: 'p = 2·KA·T / (d·t1·lw)',
          stress: s.pShaft,
          limit: pAllowShaft,
          unit: 'MPa',
          safety: pAllowShaft / s.pShaft,
          required: 1,
        },
        {
          label: L('Шпонката на срязване', 'The key in shear'),
          formula: 'τ = 2·KA·T / (d·b·lw)',
          stress: s.tau,
          limit: TAU_ALLOW_KEY,
          unit: 'MPa',
          safety: TAU_ALLOW_KEY / s.tau,
          required: 1,
          note: L('C45: τ_доп ≈ 90 MPa', 'C45: τ_allow ≈ 90 MPa'),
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
      if (!warnings.length) {
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Решава натискът в главината: там шпонката стърчи само ${nb(KEY.h - KEY.t1, 0)} mm, а във вала е ${KEY.t1} mm.`,
            `Every check passes. The pressure in the hub decides: there the key stands out only ${KEY.h - KEY.t1} mm, in the shaft it is ${KEY.t1} mm deep.`,
          ),
        });
      }
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
        { label: L('Сила по шпонката F = 2T / d', 'Force on the key F = 2T / d'), value: kN(s.F) },
        { label: L('Натиск в главината p', 'Pressure in the hub p'), value: `${nb(s.p, 1)} MPa` },
        { label: L('Натиск във вала', 'Pressure in the shaft'), value: `${nb(s.pShaft, 1)} MPa` },
        { label: L('Срязване на шпонката τ', 'Shear of the key τ'), value: `${nb(s.tau, 1)} MPa` },
        { label: L('Обиколна сила на ремъците Ft', 'Belt force Ft'), value: kN(s.Ft) },
        { label: L('Опънат / отпуснат клон', 'Tight / slack side'), value: `${nb(s.F1 / 1000, 2)} / ${nb(s.F2 / 1000, 2)} kN` },
        { label: L('Радиална сила на вала Fr', 'Radial load on the shaft Fr'), value: kN(s.Fr) },
      ];

      const arrows: ForceArrow[] = [];
      if (s.T > 0.01) {
        arrows.push(
          // The hub pushes the upper part of the key forwards (+Z at the top for a turn about +X) …
          { at: [xm, yHub, -KEY.b / 2], dir: [0, 0, 1], magnitude: s.F, label: `F = ${kN(s.F)}`, color: COLORS.hub, mode: 'to', gap: 0.3, group: 'key' },
          // … and the shaft holds its lower part on the other flank.
          { at: [xm, yShaft, KEY.b / 2], dir: [0, 0, -1], magnitude: s.F, label: 'F', color: COLORS.shaft, mode: 'to', gap: 0.3, group: 'key' },
          // The belts run down to the motor; the tight side is where the rim moves down.
          { at: [xHub, 0, R], dir: [0, -1, 0], magnitude: s.F1, label: `F1 = ${kN(s.F1)}`, color: COLORS.tight, group: 'belt' },
          { at: [xHub, 0, -R], dir: [0, -1, 0], magnitude: s.F2, label: `F2 = ${kN(s.F2)}`, color: COLORS.slack, group: 'belt' },
          { at: [xHub, -PULLEY.hubD / 2, 0], dir: [0, -1, 0], magnitude: s.Fr, label: `Fr = ${kN(s.Fr)}`, color: COLORS.radial, group: 'belt' },
        );
      }
      return { values, checks, arrows, warnings };
    },
    arrowScale: 0.8,
  };
}
