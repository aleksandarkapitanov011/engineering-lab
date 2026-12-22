/**
 * Keyed shaft–hub joint: a ø30 shaft in a bearing pedestal carries a V-belt pulley on a parallel key
 * B 8 × 7 × 40, held axially by the shaft shoulder, an end washer and a bolt. The first model of the keys and
 * splines folder of Learn basics. Data module only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { DEFAULT_CONFIG, RPM, analyse, type KeyJoint } from './params';
import { createLab } from './lab';
import { createForces } from './forces';
import { createCloseUp } from './closeup';
import { createStress } from './stress';
import { createMounting } from './mounting';
import { createMeasure } from './measure';
import { createOverload } from './overload';
import { createFatigue } from './fatigue';
import { createMotion } from './motion';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <circle ${line} cx="60" cy="42" r="28"/><circle ${line} cx="60" cy="42" r="15"/>
  <path ${line} d="M55 29 V20 H65 V29"/>
</svg>`;

/** The whole mechanism for one joint (the model, and every variant of the lab). */
export function mechanismFor(j: KeyJoint): Mechanism {
  return {
    kind: 'mechanism',
    id: 'keyed-hub',
    category: 'shaft-hub',
    title: L('Шпонково съединение', 'Keyed shaft–hub joint'),
    subtitle: L('Вал ø30, призматична шпонка B 8 × 7 × 40 и ремъчна шайба: натиск, дължина, сглобки', 'Shaft ø30, parallel key B 8 × 7 × 40 and a pulley: pressure, length, fits'),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'shaft',
      output: 'shaft',
      bodies: [
        { id: 'shaft', label: L('Вал', 'Shaft'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: 52, radius: 26 } },
        // The pulley with its washer and bolt: turns with the shaft, but can be shown loose on it (mounting errors).
        { id: 'hub', label: L('Главина', 'Hub'), origin: [0, 0, 0], axis: [1, 0, 0] },
      ],
      links: [{ kind: 'coupling', from: 'shaft', to: 'hub' }],
    },
    readouts: [
      { label: L('n вал', 'n shaft'), value: (s) => fmt(Math.abs(s.get('shaft') ?? 0)), sign: (s) => Math.sign(s.get('shaft') ?? 0) },
      { label: L('T', 'T'), value: () => `${fmt(j.T, 0)} N·m` },
      { label: L('p шпонка', 'p key'), value: () => `${fmt(j.p, 1)} MPa` },
      { label: L('S натиск', 'S pressure'), value: () => fmt(j.safety, 2) },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [-15, -5, 0],
      views: {
        iso: [1, 0.45, 0.9],
        front: [0, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [0, 0, -1], constant: 0 },
    maxInputRpm: RPM,
    coverSketch,
    forces: createForces(j),
    closeUp: createCloseUp(j),
    stress: createStress(j),
    mounting: createMounting(j),
    measure: createMeasure(j),
    overload: createOverload(j),
    fatigue: createFatigue(j),
    motions: [createMotion(j)],
  };
}

export const keyedHub: Mechanism = {
  ...mechanismFor(analyse(DEFAULT_CONFIG)),
  lab: createLab(mechanismFor),
};
