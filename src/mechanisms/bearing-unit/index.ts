/**
 * Bearing arrangement: a shaft in a cast housing on a locating deep groove ball bearing 6208 and a floating
 * cylindrical roller bearing NU 208, with a helical pinion on the overhang. The first model of the bearings folder
 * of Learn basics. Data module only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { DEFAULT_CONFIG, RPM, analyse, type UnitJoint } from './params';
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
  <circle ${line} cx="40" cy="40" r="26"/><circle ${line} cx="40" cy="40" r="12"/>
  <circle ${line} cx="40" cy="21" r="5"/><circle ${line} cx="59" cy="40" r="5"/><circle ${line} cx="40" cy="59" r="5"/><circle ${line} cx="21" cy="40" r="5"/>
  <path ${line} d="M78 18 H106 V62 H78 Z M78 28 H106 M78 52 H106"/><path ${line} d="M84 32 H100 V48 H84 Z"/>
</svg>`;

/** Hours in a readout: “31 500 h”, or “∞” past a million. */
const hours = (h: number): string => (h > 1e6 ? '∞' : `${fmt(Math.round(h / 100) * 100)} h`);

export function mechanismFor(j: UnitJoint): Mechanism {
  return {
    kind: 'mechanism',
    id: 'bearing-unit',
    category: 'bearings',
    title: L('Лагерен възел', 'Bearing arrangement'),
    subtitle: L(
      'Неподвижен сачмен и плаващ ролков лагер под косозъбо колело: товари, живот, сглобки',
      'A locating ball bearing and a floating roller bearing under a helical pinion: loads, life, fits',
    ),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'shaft',
      output: 'pinion',
      bodies: [
        { id: 'shaft', label: L('Вал', 'Shaft'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: -60, radius: 22 } },
        // The pinion turns with the shaft on its key, but can be shown loose along it (mounting errors).
        { id: 'pinion', label: L('Колело', 'Pinion'), origin: [0, 0, 0], axis: [1, 0, 0] },
      ],
      links: [{ kind: 'coupling', from: 'shaft', to: 'pinion' }],
    },
    readouts: [
      { label: L('n вал', 'n shaft'), value: (s) => fmt(Math.abs(s.get('shaft') ?? 0)), sign: (s) => Math.sign(s.get('shaft') ?? 0) },
      { label: L('Fa', 'Fa'), value: () => `${fmt(j.Fa, 0)} N` },
      { label: L('L10h A', 'L10h A'), value: () => hours(j.A.L10h) },
      { label: L('L10h B', 'L10h B'), value: () => hours(j.B.L10h) },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [60, -15, 0],
      views: {
        iso: [1, 0.6, 1.15],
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
    motions: [createMotion(j)],
  };
}

export const bearingUnit: Mechanism = {
  ...mechanismFor(analyse(DEFAULT_CONFIG)),
  lab: createLab(mechanismFor),
};
