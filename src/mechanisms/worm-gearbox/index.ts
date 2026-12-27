/**
 * Worm gearbox: a 5.5 kW flange motor drives a two-start worm under a 40-tooth bronze wheel, i = 20, the shafts
 * crossed at 90°. The first model of the worm gears in the gears folder of Learn basics: self-locking, efficiency
 * against the lead angle, the heat and the fan, the axial force on the worm bearings, the contact stress of the bronze.
 * Data module only.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { drawings } from './drawings';
import { theory } from './theory';
import { lesson } from './lesson';
import { wormPreview } from './preview';
import { createLab } from './lab';
import { createForces } from './forces';
import { createCloseUp } from './closeup';
import { createStress } from './stress';
import { createMounting } from './mounting';
import { createMeasure } from './measure';
import { createOverload } from './overload';
import { createFatigue } from './fatigue';
import { createMotion } from './motion';
import { coverSketch } from './coverSketch';
import { A, D0, WORM_BRG, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const thin = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <circle ${line} cx="60" cy="30" r="24"/><circle ${thin} cx="60" cy="30" r="6"/>
  <path ${thin} d="M60 6 V12 M60 48 V54 M36 30 H42 M78 30 H84 M43 13 L47 17 M77 13 L73 17 M43 47 L47 43 M77 47 L73 43"/>
  <rect ${line} x="30" y="56" width="60" height="16" rx="3"/>
  <path ${thin} d="M38 56 L44 72 M48 56 L54 72 M58 56 L64 72 M68 56 L74 72 M78 56 L84 72"/>
  <path ${line} stroke-dasharray="5 3 1.5 3" d="M8 64 H112"/>
</svg>`;

/** The gearbox for a design: the starts of the worm change the thread, the wheel teeth and the readouts. */
export function mechanismFor(d: WormDrive): Mechanism {
  const P = d.pair;
  const starts = P.z1 === 1 ? L('Еднозаходен', 'A single-start') : P.z1 === 4 ? L('Четиризаходен', 'A four-start') : L('Двузаходен', 'A two-start');
  return {
  kind: 'mechanism',
  id: 'worm-gearbox',
  category: 'gears',
  title: L('Червячен редуктор', 'Worm gearbox'),
  subtitle: L(
    `${starts.bg} червяк и бронзово колело, i = ${P.i}: самозадържане, к.п.д., загряване, осова сила`,
    `${starts.en} worm and a bronze wheel, i = ${P.i}: self-locking, efficiency, heat, axial force`,
  ),
  thumbnail,
  parts: makeParts(d),
  kinematics: {
    input: 'worm',
    output: 'wheel',
    bodies: [
      { id: 'worm', label: L('Червяк', 'Worm'), origin: [0, 0, 0], axis: [1, 0, 0], arrow: { z: WORM_BRG.out + 20, radius: 34 } },
      { id: 'wheel', label: L('Колело', 'Wheel'), origin: [0, A, 0], axis: [0, 0, 1], arrow: { z: 150, radius: 34 } },
    ],
    // A right-hand worm turning about +x moves its thread at the mesh towards −x: the wheel turns about −z.
    links: [{ kind: 'external-gear', from: 'worm', to: 'wheel', zFrom: P.z1, zTo: P.z2 }],
  },
  readouts: [
    { label: L('n₁', 'n₁'), value: (s) => fmt(Math.abs(s.get('worm') ?? 0)), sign: (s) => Math.sign(s.get('worm') ?? 0) },
    { label: L('n₂', 'n₂'), value: (s) => fmt(Math.abs(s.get('wheel') ?? 0), 1), sign: (s) => Math.sign(s.get('wheel') ?? 0) },
    { label: L('i = z₂/z₁', 'i = z₂/z₁'), value: () => fmt(P.i, 0) },
    { label: L('η', 'η'), value: () => fmt(d.eta, 2) },
  ],
  assembly,
  drawings,
  theory,
  lesson,
  quiz: lesson.quiz,
  camera: {
    target: [-60, 70, 0],
    views: {
      iso: [0.8, 0.5, 1.2],
      front: [0, 0.02, 1],
      top: [0, 1, 0.001],
      side: [1, 0.02, 0],
    },
  },
  // The plane of the wheel’s middle and the worm axis: it shows the thread in the tooth spaces.
  section: { normal: [0, 0, -1], constant: 0 },
  forces: createForces(d),
  closeUp: createCloseUp(d),
  stress: createStress(d),
  mounting: createMounting(d),
  measure: createMeasure(),
  overload: createOverload(d),
  fatigue: createFatigue(d),
  motions: [createMotion(d)],
  coverSketch,
  maxInputRpm: d.cfg.rpm,
  preview: wormPreview,
  };
}

export const wormGearbox: Mechanism = {
  ...mechanismFor(D0),
  lab: createLab(mechanismFor),
};
