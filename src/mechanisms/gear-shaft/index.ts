/**
 * Shaft on two bearings: a stepped C45 shaft in two split pedestals carries a spur gear between its ball bearings
 * and takes its torque from a coupling. The first model of the shafts folder of Learn basics. Data module only –
 * its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { DEFAULT_CONFIG, RPM, analyse, type ShaftJoint } from './params';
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
  <path ${line} d="M10 36 H110 V44 H10 Z"/><path ${line} d="M42 18 H56 V62 H42 Z"/>
  <path ${line} d="M24 44 L18 56 H30 Z"/><path ${line} d="M96 44 L90 56 H102 Z"/>
</svg>`;

export function mechanismFor(j: ShaftJoint): Mechanism {
  return {
    kind: 'mechanism',
    id: 'gear-shaft',
    category: 'shafts',
    title: L('Вал на две опори', 'Shaft on two bearings'),
    subtitle: L('Стъпаловиден вал със зъбно колело и лагери 6207: реакции, огъване, диаметър, коравина', 'A stepped shaft with a gear and 6207 bearings: reactions, bending, diameter, stiffness'),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'shaft',
      output: 'shaft',
      bodies: [
        { id: 'shaft', label: L('Вал', 'Shaft'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: -60, radius: 22 } },
        // The gear turns with the shaft on its key, but can be shown loose along it (mounting errors).
        { id: 'gear', label: L('Колело', 'Gear'), origin: [0, 0, 0], axis: [1, 0, 0] },
      ],
      links: [{ kind: 'coupling', from: 'shaft', to: 'gear' }],
    },
    readouts: [
      { label: L('n вал', 'n shaft'), value: (s) => fmt(Math.abs(s.get('shaft') ?? 0)), sign: (s) => Math.sign(s.get('shaft') ?? 0) },
      { label: L('T', 'T'), value: () => `${fmt(j.T, 1)} N·m` },
      { label: L('M огъване', 'M bending'), value: () => `${fmt(j.Mmax, 1)} N·m` },
      { label: L('S якост', 'S strength'), value: () => fmt(j.safety, 1) },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [35, -10, 0],
      views: {
        iso: [1, 0.55, 1.1],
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
    measure: createMeasure(),
    overload: createOverload(j),
    fatigue: createFatigue(j),
    motions: [createMotion()],
  };
}

export const gearShaft: Mechanism = {
  ...mechanismFor(analyse(DEFAULT_CONFIG)),
  lab: createLab(mechanismFor),
};
