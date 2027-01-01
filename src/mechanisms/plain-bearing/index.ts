/**
 * Plain bearing: a plummer block with an oil ring, a hydrodynamic journal bearing ø80 × 60 under 10 kN at
 * 1000 min⁻¹. The plain-bearing model of the bearings folder of Learn basics. Data module only – its lesson
 * (lesson.ts) fills the Theory tab at three levels, its notebook (theory.ts) is drawn with the model; the Model tab
 * has a lab, the forces, the pressure of the film, an overload study and the start and stop as a motion.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { drawings } from './drawings';
import { theory } from './theory';
import { lesson } from './lesson';
import { coverSketch } from './coverSketch';
import { plainBearingPreview } from './preview';
import { createLab } from './lab';
import { createForces } from './forces';
import { createStress } from './stress';
import { createOverload } from './overload';
import { createMotion } from './motion';
import { D, J0, RING, RING_DROP, type PlainBearing } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const thin = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M22 70 H98 M30 70 V58 H90 V70 M36 58 V40 A24 24 0 0 1 84 40 V58"/>
  <path ${line} d="M44 40 H32 M88 40 H76 M28 36 H44 M76 36 H92 M28 44 H44 M76 44 H92"/>
  <circle ${line} cx="60" cy="40" r="12"/>
  <circle ${thin} cx="60" cy="45" r="16"/>
  <path ${thin} d="M40 54 H80"/>
</svg>`;

export function mechanismFor(j: PlainBearing): Mechanism {
  return {
    kind: 'mechanism',
    id: 'plain-bearing',
    category: 'bearings',
    title: L('Плъзгащ лагер', 'Plain bearing'),
    subtitle: L(
      `Корпусен лагер ø${D} с маслен пръстен: маслен клин, число на Зомерфелд, топлинен баланс`,
      `A plummer block ø${D} with an oil ring: the oil wedge, the Sommerfeld number, the heat balance`,
    ),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'shaft',
      output: 'shaft',
      bodies: [
        { id: 'shaft', label: L('Вал', 'Shaft'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: -150, radius: 30 } },
        { id: 'ring', label: L('Маслен пръстен', 'Oil ring'), origin: [0, -RING_DROP, 0], axis: [1, 0, 0] },
      ],
      // The ring is driven on its bore by the top of the shaft, both turning the same way; the ratio includes its slip.
      links: [{ kind: 'internal-gear', from: 'shaft', to: 'ring', zFrom: D / 2, zTo: RING.innerD }],
    },
    readouts: [
      { label: L('n вал', 'n shaft'), value: (s) => fmt(Math.abs(s.get('shaft') ?? 0)), sign: (s) => Math.sign(s.get('shaft') ?? 0) },
      { label: L('n пръстен', 'n ring'), value: (s) => fmt(Math.abs(s.get('ring') ?? 0)), sign: (s) => Math.sign(s.get('ring') ?? 0) },
      { label: L('h₀', 'h₀'), value: () => `${fmt(j.point.h0, 1)} µm` },
      { label: L('T масло', 'T oil'), value: () => `${fmt(j.point.T, 0)} °C` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [0, -20, 0],
      views: {
        iso: [0.85, 0.55, 0.8],
        front: [0.001, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0.001],
      },
    },
    section: { normal: [0, 0, -1], constant: 0 },
    maxInputRpm: j.cfg.rpm,
    forces: createForces(j),
    stress: createStress(j),
    overload: createOverload(j),
    motions: [createMotion(j)],
    coverSketch,
    preview: plainBearingPreview,
  };
}

export const plainBearing: Mechanism = {
  ...mechanismFor(J0),
  lab: createLab(mechanismFor),
};
