/**
 * Screw jack: a hand jack for 30 kN with a trapezoidal power screw Tr 32 × 6 in a bronze nut, turned by a lever
 * and carrying the load on a cap that does not turn. The power-screw model of the bolts and threads folder of Learn
 * basics. Data module only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { screwJackPreview } from './preview';
import { D0, LOAD, Y } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const thin = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M38 76 H82 M42 76 L52 46 H68 L78 76"/>
  <path ${line} d="M55 46 V18 M65 46 V18 M50 18 H70 V8 H50 Z"/>
  <path ${thin} d="M55 40 L65 37 M55 34 L65 31 M55 28 L65 25"/>
  <path ${line} d="M70 13 H108"/>
</svg>`;

export const screwJack: Mechanism = {
  kind: 'mechanism',
  id: 'screw-jack',
  category: 'fasteners',
  title: L('Винтов крик', 'Screw jack'),
  subtitle: L(
    'Ходов винт с трапецовидна резба: клин, момент, самоспиране, КПД, налягане в гайката, изкълчване',
    'A power screw with a trapezoidal thread: wedge, torque, self-locking, efficiency, nut pressure, buckling',
  ),
  thumbnail,
  parts: makeParts(),
  kinematics: {
    input: 'screw',
    output: 'screw',
    bodies: [{ id: 'screw', label: L('Винт', 'Screw'), origin: [0, 0, 0], axis: [0, 1, 0] }],
    links: [],
  },
  readouts: [
    { label: L('F товар', 'F load'), value: () => `${fmt(LOAD / 1000, 0)} kN` },
    { label: L('T момент', 'T torque'), value: () => `${fmt(D0.Traise, 1)} N·m` },
    { label: L('F ръка', 'F hand'), value: () => `${fmt(D0.hand, 0)} N` },
    { label: L('η крик', 'η jack'), value: () => `${fmt(100 * D0.eta, 1)} %` },
  ],
  assembly,
  drawings,
  theory,
  lesson,
  quiz: lesson.quiz,
  camera: {
    target: [0, Y.collar / 2 + 40, 0],
    views: {
      iso: [0.85, 0.45, 1],
      front: [0, 0.02, 1],
      top: [0, 1, 0.001],
      side: [1, 0.02, 0],
    },
  },
  section: { normal: [0, 0, -1], constant: 0 },
  maxInputRpm: 120,
  coverSketch,
  preview: screwJackPreview,
};
