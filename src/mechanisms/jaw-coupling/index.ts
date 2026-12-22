/**
 * Jaw coupling: a flexible coupling with a polyurethane spider between a 7.5 kW motor at 1450 min⁻¹ and a
 * centrifugal pump on a common base plate. The first model of the couplings folder of Learn basics. Data module
 * only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { jawCouplingPreview } from './preview';
import { J0, X, type CouplingJoint } from './params';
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
  <path ${line} d="M8 32 H30 V48 H8 M100 32 H112 M100 48 H112"/>
  <path ${line} d="M30 18 H54 V62 H30 Z"/><path ${line} d="M66 18 H90 V62 H66 Z"/>
  <path ${line} d="M54 22 H62 V36 H54 M66 44 H58 V58 H66"/><path ${line} d="M90 32 H100 V48 H90"/>
</svg>`;

export function mechanismFor(j: CouplingJoint): Mechanism {
  return {
    kind: 'mechanism',
    id: 'jaw-coupling',
    category: 'couplings',
    title: L('Гърбичен съединител', 'Jaw coupling'),
    subtitle: L(
      'Еластична звезда между двигател и помпа: избор на размер, натиск по краката, несъосност',
      'An elastic spider between a motor and a pump: choosing the size, pressure on the legs, misalignment',
    ),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'motor',
      output: 'pump',
      bodies: [
        { id: 'motor', label: L('Двигател', 'Motor'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: (X.motorShoulder + X.hubA0) / 2, radius: 26 } },
        // The spider and the pump turn with the motor; the elastic twist (about 1°) is too small to draw.
        { id: 'spider', label: L('Звезда', 'Spider'), origin: [0, 0, 0], axis: [1, 0, 0] },
        { id: 'pump', label: L('Помпа', 'Pump'), origin: [0, 0, 0], axis: [1, 0, 0] },
      ],
      links: [
        { kind: 'coupling', from: 'motor', to: 'spider' },
        { kind: 'coupling', from: 'motor', to: 'pump' },
      ],
    },
    readouts: [
      { label: L('n', 'n'), value: (s) => fmt(Math.abs(s.get('motor') ?? 0)), sign: (s) => Math.sign(s.get('motor') ?? 0) },
      { label: L('T', 'T'), value: () => `${fmt(j.T, 1)} N·m` },
      { label: L('p крак', 'p leg'), value: () => `${fmt(j.p, 2)} MPa` },
      { label: L('φ', 'φ'), value: () => `${fmt((j.twist * 180) / Math.PI, 2)}°` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [0, -10, 0],
      views: {
        iso: [1, 0.65, 1.2],
        front: [0, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [0, 0, -1], constant: 0 },
    maxInputRpm: j.cfg.rpm,
    coverSketch,
    preview: jawCouplingPreview,
    forces: createForces(j),
    closeUp: createCloseUp(j),
    stress: createStress(j),
    mounting: createMounting(j),
    measure: createMeasure(),
    overload: createOverload(j),
    fatigue: createFatigue(j),
    motions: [createMotion(j)],
    toggles: [{ id: 'guard', label: L('Предпазител', 'Guard'), parts: ['guard'] }],
  };
}

export const jawCoupling: Mechanism = {
  ...mechanismFor(J0),
  lab: createLab(mechanismFor),
};
