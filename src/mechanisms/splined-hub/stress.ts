/**
 * Stress view of the splined joint: analytical fields painted on the shaft and the sliding gear (bars, beams and
 * the textbook pressure of the flanks – not a finite element solution). Two pictures:
 *
 * - The flanks: the bearing pressure along the hub against what is allowed for the way it is shifted. The torque
 *   comes into the hub from the drive end and the shaft twists along it, so the flanks at that end carry the most
 *   and the far end of a long hub hardly any (estimated here as a straight fall with a peak of K·p, K growing with
 *   L / d). The mean is the textbook p = 2T / (dm·h′·L·z·φ).
 * - The strength: the shaft twisted by the torque up to the hub and handing it over along it, bent by the mesh
 *   force over its bearing (journal ø40); the gear with its loaded tooth bent at the root next to the mate.
 *
 * The scene gives the points in each body's frame without its turn: local z along the shaft (world x), local y up,
 * local x = −world z (towards the mate).
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck } from '../../core/types';
import { lt } from '../../i18n';
import { curvesPlot } from '../common/study';
import { X_MESH } from './forces';
import { MODE_NAME } from './lab';
import { BEARING, GEAR1, GEAR_STEEL, HUB_L, SHAFT_STEEL, SHOULDER_D, Z, analyse, type SplineJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');

/** Colour scales of the strength view: the steels at their yield over 1.2. */
export const ALLOW = { gear: GEAR_STEEL.Re / 1.2, shaft: SHAFT_STEEL.Re / 1.2 };

/** Peak of the flank pressure at the end the torque comes in, as a multiple of the mean (estimated, at most 2). */
export const peakFactor = (L: number, d: number): number => Math.min(2, 1 + (0.25 * L) / d);

/** Fields of one state of the joint, in the shaft's frame (z along it). */
export function jointFields(j: SplineJoint) {
  const L = j.cfg.hubL;
  const zA = Z.engaged - HUB_L / 2;
  const zB = zA + L;
  const K = peakFactor(L, j.spline.d);
  /** Flank pressure at z: a straight fall from K·p at the drive end to (2 − K)·p, mean p. */
  const pAt = (z: number): number => (z < zA || z > zB ? 0 : j.p * Math.max(0, K - (2 * (K - 1) * (z - zA)) / L));
  /** Share of the torque handed to the hub up to z (the integral of the pressure, 0 … 1). */
  const handed = (z: number): number => {
    const s = Math.min(1, Math.max(0, (z - zA) / L));
    return K * s - (K - 1) * s * s;
  };
  /** Torque left in the shaft at z, N·m. */
  const torque = (z: number): number => j.Tpeak * (1 - handed(z));
  /** Diameter of the shaft at z: the journal, the shoulder, the minor diameter of the spline. */
  const dAt = (z: number): number => (z < Z.shoulder0 ? BEARING.d : z < Z.splineStart ? SHOULDER_D : j.spline.d);
  const F = j.cfg.KA * Math.hypot(j.Ftooth, j.Fradial);
  /** Bending moment of the shaft at z, N·m: the mesh force over the bearing, then down to the drive end (a sketch). */
  const moment = (z: number): number => {
    if (z >= X_MESH) return 0;
    if (z >= Z.bearing) return (F * (X_MESH - z)) / 1000;
    return ((F * (X_MESH - Z.bearing)) / 1000) * Math.max(0, (z - Z.driveEnd) / (Z.bearing - Z.driveEnd));
  };
  const bending = (z: number): number => (32000 * moment(z)) / (Math.PI * dAt(z) ** 3);
  const torsion = (z: number): number => (16000 * torque(z)) / (Math.PI * dAt(z) ** 3);
  /** σv on the surface of the shaft at z (the fibre in the plane of the mesh force). */
  const surface = (z: number): number => Math.hypot(bending(z), Math.sqrt(3) * torsion(z));
  /** Direction of the mesh force on the shaft in its frame (−Fr towards the mate, −Ft down), unit. */
  const n = [-j.Fradial / Math.hypot(j.Ftooth, j.Fradial), -j.Ftooth / Math.hypot(j.Ftooth, j.Fradial)];
  return { zA, zB, K, pAt, handed, torque, dAt, F, moment, bending, torsion, surface, n };
}

/** The painted fields: the flank pressure (view 1) or the strength of the steel (view 2). */
export function jointStressFields(j: SplineJoint, strength: boolean): StressField[] {
  const m = jointFields(j);
  const a = j.spline.d / 2;
  const b = j.spline.D / 2;
  const rf = GEAR1.df / 2;
  const ra = GEAR1.da / 2;
  if (!strength)
    return [
      { partId: 'shaft', allowable: j.pAllow, stress: (q) => (Math.hypot(q[0], q[1]) > a - 0.3 ? m.pAt(q[2]) : 0) },
      // The gear: the bore, fading into the hub (so that its long end-face triangles do not smear the colour).
      { partId: 'gear', allowable: j.pAllow, stress: (q) => Math.max(0.3, m.pAt(q[2]) * Math.exp(-Math.max(0, Math.hypot(q[0], q[1]) - b - 0.6) / 4)) },
    ];
  return [
    {
      partId: 'shaft',
      allowable: ALLOW.shaft,
      stress: (q) => {
        const z = q[2];
        const R = Math.min(m.dAt(z) / 2, a);
        const rho = Math.hypot(q[0], q[1]);
        const fibre = Math.min(1, Math.abs(q[0] * m.n[0] + q[1] * m.n[1]) / R);
        // (At least a little: the free end beyond the hub carries nothing, but it is worked out.)
        return Math.max(0.5, Math.hypot(m.bending(z) * fibre, Math.sqrt(3) * m.torsion(z) * Math.min(1, rho / R)));
      },
    },
    {
      partId: 'gear',
      allowable: ALLOW.gear,
      stress: (q) => {
        const rho = Math.hypot(q[0], q[1]);
        // The loaded tooth next to the mate (local +x), bent at its root.
        if (rho > rf - 4) {
          const th = Math.atan2(q[1], q[0]);
          return Math.max(2, j.rootStress * Math.exp(-((th / 0.06) ** 2)) * Math.max(0.15, 1 - Math.max(0, rho - rf) / (ra - rf)));
        }
        // The bore: the flanks pressed with p.
        return Math.max(2, m.pAt(q[2]) * Math.exp(-Math.max(0, rho - b) / 3));
      },
    },
  ];
}

function plots(j: SplineJoint, strength: boolean): StressPlot[] {
  const m = jointFields(j);
  const along = curvesPlot(
    L('По вала: σv на повърхността', 'Along the shaft: σv on the surface'),
    Z.driveEnd,
    Z.splineEnd,
    [
      { fn: m.surface, color: '#ffb020', name: L('σv', 'σv') },
      { fn: m.bending, color: '#ff5a3c', name: L('огъване', 'bending'), dash: true },
      { fn: (z) => Math.sqrt(3) * m.torsion(z), color: '#3ddc84', name: L('√3·τ', '√3·τ'), dash: true },
    ],
    {
      allow: ALLOW.shaft,
      xName: L('по оста, mm', 'along the axis, mm'),
      yName: L('MPa', 'MPa'),
      marks: [
        [Z.bearing, L('лагер', 'bearing')],
        [X_MESH, L('зъби', 'teeth')],
      ],
      shade: [m.zA, m.zB],
    },
  );
  const flanks = curvesPlot(
    L('По главината: натискът на фланговете', 'Along the hub: the pressure of the flanks'),
    m.zA,
    m.zB,
    [
      { fn: m.pAt, color: '#3fb6ff', name: L('p(z)', 'p(z)') },
      { fn: () => j.p, color: '#ffb020', name: L('средно p', 'mean p'), dash: true },
    ],
    {
      allow: j.pAllow,
      xName: L('по оста, mm', 'along the axis, mm'),
      yName: L('MPa', 'MPa'),
      marks: [
        [m.zA, L('от вала', 'from the shaft')],
        [m.zB, L('края', 'the end')],
      ],
    },
  );
  return strength ? [along, flanks] : [flanks, along];
}

export function createStress(j0: SplineJoint): StressDef {
  return {
    title: L('Напрежения в съединението', 'Stresses in the joint'),
    intro: L(
      'Две картини. „Фланговете“: натискът по дължината на главината спрямо допустимия за начина на превключване – моментът влиза откъм задвижването и валът се усуква по главината, затова фланговете в този край носят най-много. „Якостта“: валът е усукан до главината и предава момента по дължината ѝ, огънат е от силата в зъбите над лагера; в колелото зъбът до насрещното е огънат в петата.',
      'Two pictures. “The flanks”: the pressure along the hub against what is allowed for the way it is shifted – the torque comes in from the drive end and the shaft twists along the hub, so the flanks at that end carry the most. “The strength”: the shaft is twisted up to the hub and hands the torque over along it, bent by the mesh force over its bearing; in the gear the tooth next to the mate is bent at its root.',
    ),
    plotsTitle: L('По главината и по вала', 'Along the hub and along the shaft'),
    note: L(
      'Аналитични полета (греди, средният натиск от учебника), не метод на крайните елементи. Разпределението по главината – права линия с връх K·p, K = 1 + 0,25·L / d – е ориентировъчно. Огъването отвъд лагера е до вала извън картината – схематично.',
      'Analytical fields (beams, the textbook mean pressure), not a finite element solution. The spread along the hub – a straight line with a peak of K·p, K = 1 + 0.25·L / d – is estimated. The bending beyond the bearing runs to the shaft out of the picture – a sketch.',
    ),
    params: [
      {
        id: 'view',
        label: L('Какво е оцветено', 'What is coloured'),
        kind: 'choice',
        options: [1, 2],
        default: 1,
        format: (v) => lt(v < 1.5 ? L('фланговете: p / p доп.', 'the flanks: p / p allowed') : L('якостта: σ / (Re / 1,2)', 'the strength: σ / (Re / 1.2)')),
      },
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1, max: 30, step: 0.5, default: j0.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'hubL', label: L('Дължина на главината L', 'Length of the hub L'), kind: 'range', min: 24, max: 90, step: 6, default: j0.cfg.hubL, format: (v) => `${nb(v, 0)} mm` },
    ],
    evaluate(v) {
      const j = analyse({ ...j0.cfg, power: Math.min(30, Math.max(1, v.power ?? j0.cfg.power)), hubL: Math.min(90, Math.max(24, v.hubL ?? j0.cfg.hubL)) });
      const strength = (v.view ?? 1) >= 1.5;
      const m = jointFields(j);
      const check = (label: LText, formula: string, stress: number, limit: number, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit: 'MPa',
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const peak = m.K * j.p;
      const checks: StrengthCheck[] = [
        check(L('Фланговете: средният натиск', 'The flanks: the mean pressure'), 'p = 2T / (dm·h′·L·z·φ)', j.p, j.pAllow, 1, MODE_NAME[j.cfg.mode]),
        check(L('Фланговете: краят откъм вала', 'The flanks: the end towards the drive'), `p_max = K·p, K = ${nb(m.K, 2)}`, peak, j.pAllow, 1, L('ориентировъчно', 'estimated')),
        check(L(`Валът при лагера (ø${BEARING.d})`, `The shaft at the bearing (ø${BEARING.d})`), 'σv = √(σb² + 3τ²)', m.surface(Z.bearing), SHAFT_STEEL.Re, 1.5),
        check(L('Зъбите на колелото: петата', 'The gear teeth: the root'), 'σF = Ft·YF / (b·m)', j.rootStress, GEAR_STEEL.Re, 2),
      ];
      const values = [
        { label: L('Натиск: средно / в края', 'Pressure: mean / at the end'), value: `${nb(j.p, 1)} / ${nb(peak, 1)} MPa` },
        { label: L('Последната трета на главината носи', 'The last third of the hub carries'), value: `${nb(100 * (1 - m.handed(m.zA + (2 * j.cfg.hubL) / 3)), 0)} %` },
        { label: L('Огъващ момент при лагера', 'Bending moment at the bearing'), value: `${nb(m.moment(Z.bearing), 0)} N·m` },
        { label: L('Усукване при лагера / при d', 'Torsion at the bearing / at d'), value: `${nb(m.torsion(Z.bearing), 1)} / ${nb(j.tauShaft, 1)} MPa` },
        { label: L('σv при лагера', 'σv at the bearing'), value: `${nb(m.surface(Z.bearing), 0)} MPa` },
        { label: L('Петата на зъба', 'The root of the tooth'), value: `${nb(j.rootStress, 0)} MPa` },
      ];
      const warnings: LabWarning[] = [
        {
          level: 'info',
          text: L(
            `При L ${j.cfg.hubL} mm краят откъм вала носи ${nb(m.K, 2)} пъти средния натиск, а последната трета – само ${nb(100 * (1 - m.handed(m.zA + (2 * j.cfg.hubL) / 3)), 0)} % от момента. Затова по-дълга главина помага все по-малко: над 1,5·D допълнителната дължина почти не носи.`,
            `With L ${j.cfg.hubL} mm the end towards the drive carries ${ne(m.K, 2)} times the mean pressure, and the last third only ${ne(100 * (1 - m.handed(m.zA + (2 * j.cfg.hubL) / 3)), 0)} % of the torque. That is why a longer hub helps less and less: beyond 1.5·D the extra length hardly carries.`,
          ),
        },
        {
          level: 'info',
          text: L(
            `Валът носи най-много при лагера – ${nb(m.surface(Z.bearing), 0)} MPa на шийката ø${BEARING.d}, а не при шлиците: там диаметърът е по-голям, а моментът намалява по главината.`,
            `The shaft is worked hardest at the bearing – ${ne(m.surface(Z.bearing), 0)} MPa on the ø${BEARING.d} journal, not at the spline: the diameter is larger there and the torque falls along the hub.`,
          ),
        },
      ];
      if (peak > j.pAllow)
        warnings.push({
          level: j.p > j.pAllow ? 'error' : 'warn',
          text: L(
            `Краят откъм вала е натиснат с ${nb(peak, 1)} MPa при ${j.pAllow} MPa допустими – там фланговете се износват първи.`,
            `The end towards the drive is pressed with ${ne(peak, 1)} MPa against ${j.pAllow} MPa allowed – the flanks wear there first.`,
          ),
        });
      return { fields: jointStressFields(j, strength), checks, plots: plots(j, strength), values, warnings };
    },
  };
}
