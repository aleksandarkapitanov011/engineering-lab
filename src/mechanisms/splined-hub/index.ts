/**
 * Splined joint: a sliding gear on a straight-sided spline 8 × 42 × 48 (ISO 14) of a two-shaft gearbox, shifted by
 * a fork between in mesh and neutral. The spline model of the keys and splines folder of Learn basics. Data module
 * only – its lesson (lesson.ts) fills the Theory tab at three levels; the Model tab has a lab, the forces, the
 * stresses, an overload study and the shifting as a motion.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { drawings } from './drawings';
import { theory } from './theory';
import { lesson } from './lesson';
import { coverSketch } from './coverSketch';
import { splinedHubPreview } from './preview';
import { createLab } from './lab';
import { createForces } from './forces';
import { createStress } from './stress';
import { createOverload } from './overload';
import { createMotion } from './motion';
import { A, GEAR1, GEAR2, J0, RPM, type SplineJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const thin = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M60 14 l5 0 l1 6 l6 2 l4 -4 l4 3 l-3 5 l3 5 l6 -1 l1 5 l-6 2 v6 l6 2 l-1 5 l-6 -1 l-3 5 l3 5 l-4 3 l-4 -4 l-6 2 l-1 6 h-10 l-1 -6 l-6 -2 l-4 4 l-4 -3 l3 -5 l-3 -5 l-6 1 l-1 -5 l6 -2 v-6 l-6 -2 l1 -5 l6 1 l3 -5 l-3 -5 l4 -3 l4 4 l6 -2 l1 -6 z"/>
  <path ${thin} d="M55 31 h10 v-3 h4 v3 l3 3 h3 v4 h-3 v4 h3 v4 h-3 l-3 3 v3 h-4 v-3 h-10 v3 h-4 v-3 l-3 -3 h-3 v-4 h3 v-4 h-3 v-4 h3 l3 -3 v-3 h4 z"/>
</svg>`;

export function mechanismFor(j: SplineJoint): Mechanism {
  return {
    kind: 'mechanism',
    id: 'splined-hub',
    category: 'shaft-hub',
    title: L('Шлицово съединение', 'Splined joint'),
    subtitle: L(
      'Плъзгащо се колело на шлици 8 × 42 × 48: натиск по фланговете, центриране, превключване с вилка',
      'A sliding gear on an 8 × 42 × 48 spline: flank pressure, centring, shifting with a fork',
    ),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'shaft',
      output: 'out',
      bodies: [
        { id: 'shaft', label: L('Шлицов вал', 'Splined shaft'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: -40, radius: 30 } },
        { id: 'hub', label: L('Плъзгащо се колело', 'Sliding gear'), origin: [0, 0, 0], axis: [1, 0, 0] },
        { id: 'out', label: L('Изходящ вал', 'Output shaft'), origin: [0, 0, -A], axis: [1, 0, 0], arrow: { z: -35, radius: 30 } },
      ],
      links: [
        { kind: 'coupling', from: 'shaft', to: 'hub' },
        { kind: 'external-gear', from: 'hub', to: 'out', zFrom: GEAR1.z, zTo: GEAR2.z },
      ],
    },
    readouts: [
      { label: L('n вал', 'n shaft'), value: (s) => fmt(Math.abs(s.get('shaft') ?? 0)), sign: (s) => Math.sign(s.get('shaft') ?? 0) },
      { label: L('n изход', 'n out'), value: (s) => fmt(Math.abs(s.get('out') ?? 0)), sign: (s) => Math.sign(s.get('out') ?? 0) },
      { label: L('T', 'T'), value: () => `${fmt(j.T, 0)} N·m` },
      { label: L('p фланг', 'p flank'), value: () => `${fmt(j.p, 1)} MPa` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [40, -10, -60],
      views: {
        iso: [0.9, 0.5, 0.75],
        front: [1, 0.02, 0.001],
        top: [0, 1, 0.001],
        side: [0.001, 0.02, 1],
      },
    },
    section: { normal: [0, 0, -1], constant: 0 },
    maxInputRpm: RPM,
    forces: createForces(j),
    stress: createStress(j),
    overload: createOverload(j),
    motions: [createMotion(j)],
    coverSketch,
    preview: splinedHubPreview,
  };
}

export const splinedHub: Mechanism = {
  ...mechanismFor(J0),
  lab: createLab(mechanismFor),
};
