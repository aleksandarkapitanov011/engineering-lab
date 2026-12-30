/**
 * Shrink-fitted gear: a spur gear shrunk onto a ø50 shaft with the interference fit H7/s6, passing 420 N·m by
 * friction alone, with an oil duct in the shaft for taking it off. The interference-fit model of the keys and
 * splines folder of Learn basics. Data module only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { drawings } from './drawings';
import { theory } from './theory';
import { lesson } from './lesson';
import { coverSketch } from './coverSketch';
import { pressFitPreview } from './preview';
import { createLab } from './lab';
import { createForces } from './forces';
import { createStress } from './stress';
import { createOverload } from './overload';
import { createMotion } from './motion';
import { J0, RPM, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const thin = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <circle ${line} cx="60" cy="40" r="30"/><circle ${line} cx="60" cy="40" r="14"/><circle ${line} cx="60" cy="40" r="9"/>
  <path ${thin} d="M60 26 V20 M60 54 V60 M46 40 H40 M74 40 H80 M50 30 L46 26 M70 50 L74 54 M70 30 L74 26 M50 50 L46 54"/>
</svg>`;

/** The gear on its shaft for one configuration: the hub diameter rebuilds the gear, the rest the readouts. */
export function mechanismFor(j: FitJoint): Mechanism {
  return {
  kind: 'mechanism',
  id: 'press-fit',
  category: 'shaft-hub',
  title: L('Горещо набито колело', 'Shrink-fitted gear'),
  subtitle: L(
    'Колело на вал ø50 H7/s6 без шпонка: стегнатост, формулите на Ламе, момент от триене, нагряване, демонтаж с масло',
    'A gear on a ø50 H7/s6 shaft with no key: interference, the Lamé equations, torque by friction, heating, removal with oil',
  ),
  thumbnail,
  parts: makeParts(j),
  kinematics: {
    input: 'shaft',
    output: 'shaft',
    bodies: [
      { id: 'shaft', label: L('Вал', 'Shaft'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: -60, radius: 36 } },
      // The gear: turns with the shaft, but a tool can show it slipping on the seat.
      { id: 'hub', label: L('Колело', 'Gear'), origin: [0, 0, 0], axis: [1, 0, 0] },
    ],
    links: [{ kind: 'coupling', from: 'shaft', to: 'hub' }],
  },
  readouts: [
    { label: L('n вал', 'n shaft'), value: (s) => fmt(Math.abs(s.get('shaft') ?? 0)), sign: (s) => Math.sign(s.get('shaft') ?? 0) },
    { label: L('T', 'T'), value: () => `${fmt(j.T, 0)} N·m` },
    { label: L('p мин', 'p min'), value: () => `${fmt(j.pMin, 1)} MPa` },
    { label: L('S приплъзване', 'S slip'), value: () => fmt(j.Sslip, 2) },
  ],
  assembly,
  drawings,
  theory,
  lesson,
  quiz: lesson.quiz,
  camera: {
    target: [-40, -10, 0],
    views: {
      iso: [0.9, 0.45, 1],
      front: [0, 0.02, 1],
      top: [0, 1, 0.001],
      side: [1, 0.02, 0],
    },
  },
  section: { normal: [0, 0, -1], constant: 0 },
  maxInputRpm: RPM,
  forces: createForces(j),
  stress: createStress(j),
  overload: createOverload(j),
  motions: [createMotion(j)],
  coverSketch,
  preview: pressFitPreview,
  };
}

export const pressFit: Mechanism = {
  ...mechanismFor(J0),
  lab: createLab(mechanismFor),
};
