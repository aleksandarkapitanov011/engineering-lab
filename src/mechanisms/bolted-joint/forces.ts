/**
 * Forces of the bolted joint in service: an axial load FA that pulls the plates apart and a shear load FQ that
 * slides them. The joint diagram splits FA between the bolt (Φ·FA) and the plates; the residual clamp force
 * keeps the plates together and carries FQ by friction. Checks (VDI 2230, simplified): the bolt against yield,
 * the thread against fatigue, the plate under the washer against crushing and the joint against slipping.
 * Units: N, mm, MPa.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { bearingPressure, boltedJointForces, threadFatigueLimit } from '../../core/engineering';
import { PLATE, type Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (v: number, d = 1): string => `${nb(v / 1000, d)} kN`;
const kNe = (v: number, d = 1): string => `${(v / 1000).toFixed(d)} kN`;

/** Friction between the plates (dry steel, as machined) and the limiting surface pressure of S235 (VDI 2230). */
export const MU_PLATES = 0.15;
export const PG_S235 = 490;
/** Required safety factors: yield, fatigue, surface pressure, slipping. */
export const REQUIRED = { yield: 1, fatigue: 1.2, pressure: 1, slip: 1.25 };
/** In service the torsion of the tightening relaxes: VDI 2230 keeps half of it. */
const K_TAU = 0.5;

export const COLORS = { bolt: '#ff5a3c', external: '#3c9dff', clamp: '#2fbf71', shear: '#ffb020' };

/** The joint under a working load FA (N): forces, stresses, the surface pressure and the friction it can carry. */
export function serviceOf(j: Joint, FA: number) {
  const f = boltedJointForces(j.preload, FA, j.phi);
  const sigma = f.FS / j.As;
  const sigmaRed = Math.sqrt(sigma ** 2 + 3 * (K_TAU * j.tau) ** 2);
  /** FA goes on and off: the bolt sees an amplitude of half its share. */
  const sigmaA = f.FSA / (2 * j.As);
  const sigmaASV = threadFatigueLimit(j.g.bolt.d);
  const pressure = bearingPressure(f.FS, j.g.washer.D, j.g.hole);
  const FK = Math.max(0, f.FK);
  const slipCapacity = FK * MU_PLATES;
  return { ...f, FK, sigma, sigmaRed, sigmaA, sigmaASV, pressure, slipCapacity };
}

export function createForces(j: Joint): ForcesDef {
  const { y, washer } = j.g;
  const x = PLATE.w / 2;
  const front = PLATE.depth / 2 + 1;
  return {
    title: L('Сили в съединението', 'Forces in the joint'),
    intro: L(
      'Болтът е затегнат с предварителната сила Fv. Задай работната сила FA, която дърпа плочите една от друга, и напречната сила FQ, която ги плъзга. Диаграмата на съединението дели FA между болта и плочите, а остатъчната сила на стягане FK държи плочите заедно и предава FQ чрез триене.',
      'The bolt is tightened to the preload Fv. Set the working load FA that pulls the plates apart and the shear load FQ that slides them. The joint diagram splits FA between the bolt and the plates, and the residual clamp force FK keeps the plates together and carries FQ by friction.',
    ),
    legend: [
      { color: COLORS.bolt, label: L('Сила в болта FS', 'Bolt force FS') },
      { color: COLORS.external, label: L('Работна сила FA', 'Working load FA') },
      { color: COLORS.clamp, label: L('Стягане на плочите FK', 'Clamp force FK') },
      { color: COLORS.shear, label: L('Напречна сила FQ', 'Shear load FQ') },
    ],
    groups: [
      {
        id: 'bolt',
        label: L('Болтът', 'The bolt'),
        focus: ['bolt', 'nut', 'washerTop', 'washerBottom'],
        view: { target: [0, (y.headTop + y.tip) / 2, 0], dir: [1, 0.25, 0.9], radius: 95 },
      },
      {
        id: 'plates',
        label: L('Плочите', 'The plates'),
        focus: ['plateTop', 'plateBottom'],
        view: { target: [0, y.joint, 0], dir: [0.8, 0.45, 1], radius: 150 },
      },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      {
        id: 'FA',
        label: L('Работна сила FA (по оста)', 'Working load FA (along the axis)'),
        kind: 'range',
        min: 0,
        max: 40000,
        step: 500,
        default: 10000,
        format: (v) => kN(v),
        hint: L('Дърпа плочите една от друга; включва се и изключва при всеки цикъл', 'Pulls the plates apart; comes on and off in every cycle'),
      },
      {
        id: 'FQ',
        label: L('Напречна сила FQ', 'Shear load FQ'),
        kind: 'range',
        min: 0,
        max: 6000,
        step: 100,
        default: 0,
        format: (v) => kN(v),
        hint: L(`Предава се чрез триене между плочите, μ = ${nb(MU_PLATES, 2)}`, `Carried by friction between the plates, μ = ${MU_PLATES}`),
      },
    ],
    evaluate(v) {
      const FA = v.FA;
      const FQ = v.FQ;
      const s = serviceOf(j, FA);
      const Re = j.strength.Re;
      const checks: StrengthCheck[] = [
        {
          label: L('Болтът срещу провлачване', 'The bolt against yielding'),
          formula: 'σred = √((FS/As)² + 3·(0,5·τ)²)',
          stress: s.sigmaRed,
          limit: Re,
          unit: 'MPa',
          safety: Re / s.sigmaRed,
          required: REQUIRED.yield,
        },
        {
          label: L('Плочата под шайбата (смачкване)', 'The plate under the washer (crushing)'),
          formula: 'p = FS / (π/4·(dw² − dh²))',
          stress: s.pressure,
          limit: PG_S235,
          unit: 'MPa',
          safety: PG_S235 / s.pressure,
          required: REQUIRED.pressure,
          note: L('S235: допустим натиск pG = 490 MPa', 'S235: limiting pressure pG = 490 MPa'),
        },
      ];
      if (FA > 0) {
        checks.push({
          label: L('Резбата срещу умора', 'The thread against fatigue'),
          formula: 'σa = Φ·FA / (2·As) ≤ σASV',
          stress: s.sigmaA,
          limit: s.sigmaASV,
          unit: 'MPa',
          safety: s.sigmaASV / s.sigmaA,
          required: REQUIRED.fatigue,
          note: L('Валцувана резба: σASV = 0,85·(150/d + 45)', 'Rolled thread: σASV = 0.85·(150/d + 45)'),
        });
      }
      if (FQ > 0) {
        checks.push({
          label: L('Плочите срещу приплъзване', 'The plates against slipping'),
          formula: 'FQ ≤ FK·μ',
          stress: FQ / 1000,
          limit: s.slipCapacity / 1000,
          unit: 'kN',
          safety: s.slipCapacity / FQ,
          required: REQUIRED.slip,
        });
      }

      const warnings: LabWarning[] = [];
      if (s.opens) {
        warnings.push({
          level: 'error',
          text: L(
            `Плочите се отделят: FA = ${kN(FA)} е повече от Fv / (1 − Φ) = ${kN(j.preload / (1 - j.phi))}. Отвъд тази сила всяко увеличение на FA минава изцяло през болта.`,
            `The plates separate: FA = ${kNe(FA)} is more than Fv / (1 − Φ) = ${kNe(j.preload / (1 - j.phi))}. Beyond it every rise of FA goes wholly through the bolt.`,
          ),
        });
      }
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
            `Всички проверки минават. Болтът поема само Φ = ${nb(j.phi * 100, 1)} % от FA (${kN(s.FSA, 2)}); останалото само отпуска плочите.`,
            `Every check passes. The bolt takes only Φ = ${(j.phi * 100).toFixed(1)} % of FA (${kNe(s.FSA, 2)}); the rest just unloads the plates.`,
          ),
        });
      }

      const values = [
        { label: L('Предварителна сила Fv', 'Preload Fv'), value: kN(j.preload) },
        { label: L('Фактор на натоварване Φ', 'Load factor Φ'), value: nb(j.phi, 3) },
        { label: L('Добавка в болта FSA = Φ·FA', 'Extra bolt force FSA = Φ·FA'), value: kN(s.FSA, 2) },
        { label: L('Сила в болта FS = Fv + FSA', 'Bolt force FS = Fv + FSA'), value: kN(s.FS) },
        { label: L('Остатъчно стягане FK', 'Residual clamp force FK'), value: kN(s.FK) },
        { label: L('Опън в болта FS / As', 'Bolt tension FS / As'), value: `${Math.round(s.sigma)} MPa` },
        { label: L('Амплитуда σa / граница σASV', 'Amplitude σa / limit σASV'), value: `${nb(s.sigmaA, 1)} / ${nb(s.sigmaASV, 1)} MPa` },
        { label: L('Натиск под шайбата p', 'Pressure under the washer p'), value: `${Math.round(s.pressure)} MPa` },
        { label: L('Триене между плочите FK·μ', 'Friction between the plates FK·μ'), value: kN(s.slipCapacity) },
      ];

      const arrows: ForceArrow[] = [
        // The bolt is pulled at the head and at the nut.
        { at: [0, y.headTop, 0], dir: [0, 1, 0], magnitude: s.FS, label: `FS = ${kN(s.FS)}`, color: COLORS.bolt, group: 'bolt' },
        { at: [0, y.tip, 0], dir: [0, -1, 0], magnitude: s.FS, label: 'FS', color: COLORS.bolt, group: 'bolt' },
        // The head and the nut press the plates together through the washers.
        { at: [washer.D / 2 + 3, y.plateTop, 0], dir: [0, -1, 0], magnitude: s.FS, label: 'FS', color: COLORS.bolt, mode: 'to', gap: 0.5, group: 'bolt' },
        { at: [washer.D / 2 + 3, y.plateBottom, 0], dir: [0, 1, 0], magnitude: s.FS, label: 'FS', color: COLORS.bolt, mode: 'to', gap: 0.5, group: 'bolt' },
        // What still presses the plates together at the joint face (seen at the front edge).
        { at: [0, y.joint, front], dir: [0, -1, 0], magnitude: s.FK, label: `FK = ${kN(s.FK)}`, color: COLORS.clamp, mode: 'to', gap: 0.4, group: 'plates' },
        { at: [0, y.joint, front], dir: [0, 1, 0], magnitude: s.FK, label: 'FK', color: COLORS.clamp, mode: 'to', gap: 0.4, labelAt: 0.4, group: 'plates' },
      ];
      if (FA > 0) {
        for (const sx of [-1, 1]) {
          arrows.push(
            { at: [sx * (x - 8), y.plateTop, 0], dir: [0, 1, 0], magnitude: FA / 2, label: sx > 0 ? `FA/2 = ${kN(FA / 2)}` : 'FA/2', color: COLORS.external, group: 'plates' },
            { at: [sx * (x - 8), y.plateBottom, 0], dir: [0, -1, 0], magnitude: FA / 2, label: 'FA/2', color: COLORS.external, group: 'plates' },
          );
        }
      }
      if (FQ > 0) {
        arrows.push(
          { at: [-x, (y.plateTop + y.joint) / 2, 0], dir: [1, 0, 0], magnitude: FQ, label: `FQ = ${kN(FQ)}`, color: COLORS.shear, mode: 'to', gap: 0.5, group: 'plates' },
          { at: [x, (y.joint + y.plateBottom) / 2, 0], dir: [-1, 0, 0], magnitude: FQ, label: 'FQ', color: COLORS.shear, mode: 'to', gap: 0.5, group: 'plates' },
        );
      }
      return { values, checks, arrows, warnings };
    },
    arrowScale: 0.7,
  };
}
