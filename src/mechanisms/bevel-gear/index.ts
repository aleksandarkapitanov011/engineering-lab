/**
 * Straight bevel gear pair, Σ = 90°, i = 2,5: an overhung pinion shaft and a gear on the output shaft,
 * on a base with four pillow supports. Data module only – the app shell renders it like any other mechanism.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt, registerDictionary } from '../../i18n';
import en from './en.json';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory, quiz } from './theory';
import { drawings } from './drawings';
import { createForces } from './forces';
import { createCloseUp } from './closeup';
import { createMounting } from './mounting';
import { createStress } from './stress';
import { createMeasure } from './measure';
import { coverSketch } from './coverSketch';
import { createLab } from './lab';
import { DEFAULT_LAYOUT, type BevelLayout } from './layout';

// English for the plain Bulgarian strings of the shared sheets (see tests/i18n.test.ts).
registerDictionary(en);

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M20 62 L56 26 L56 62 Z" fill="#4d82b3" fill-opacity="0.35"/><path ${line} d="M56 26 L100 26 L56 62" fill="#c4913f" fill-opacity="0.35"/>
  <path ${line} d="M28 54 L50 54 M34 48 L50 48 M40 42 L50 42"/><path ${line} d="M64 34 L90 34 M64 40 L80 40"/>
  <path ${line} stroke-dasharray="6 3 1.5 3" d="M8 62 L56 62 M56 70 L56 10"/>
</svg>`;

/** Builds the full mechanism for one design (the default one and every design of the lab). */
export function mechanismFor(Lay: BevelLayout): Mechanism {
  const { axisY: AXIS_Y, i: I, m: M, z1: Z1, z2: Z2 } = Lay;
  const mm = String(M).replace('.', ',');
  return {
    kind: 'mechanism',
    id: 'bevel-gear',
    category: 'gears',
    title: L('Конична предавка', 'Bevel gear pair'),
    subtitle: L(`Прави зъби, m = ${mm}, z₁ = ${Z1}, z₂ = ${Z2}, оси под 90°`, `Straight teeth, m = ${M}, z₁ = ${Z1}, z₂ = ${Z2}, axes at 90°`),
    thumbnail,
    parts: makeParts(Lay),
    kinematics: {
      input: 's1',
      output: 's2',
      bodies: [
        { id: 's1', label: L('Вал 1 (входящ)', 'Shaft 1 (input)'), origin: [0, AXIS_Y, 0], axis: [-1, 0, 0], arrow: { z: 152, radius: 14 } },
        { id: 's2', label: L('Вал 2 (изходящ)', 'Shaft 2 (output)'), origin: [0, AXIS_Y, 0], axis: [0, 0, 1], arrow: { z: 152, radius: 16 } },
      ],
      // Both axes point away from the apex, so the mesh follows the external-gear sign rule.
      links: [{ kind: 'external-gear', from: 's1', to: 's2', zFrom: Z1, zTo: Z2 }],
    },
    readouts: [
      { label: L('n₁', 'n₁'), value: (s) => fmt(Math.abs(s.get('s1') ?? 0)), sign: (s) => Math.sign(s.get('s1') ?? 0) },
      { label: L('n₂', 'n₂'), value: (s) => fmt(Math.abs(s.get('s2') ?? 0)) },
      { label: L('i = z₂/z₁', 'i = z₂/z₁'), value: () => fmt(I, 2) },
    ],
    assembly,
    forces: createForces(Lay),
    closeUp: createCloseUp(Lay),
    mounting: createMounting(Lay),
    stress: createStress(Lay),
    measure: createMeasure(Lay),
    drawings,
    theory,
    quiz,
    camera: {
      target: [-42, AXIS_Y - 18, 40],
      views: {
        iso: [0.85, 0.8, -0.85],
        front: [0, 0.02, -1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [0, -1, 0], constant: AXIS_Y },
    maxInputRpm: 3000,
    coverSketch,
  };
}

export const bevelGearPair: Mechanism = {
  ...mechanismFor(DEFAULT_LAYOUT),
  lab: createLab(mechanismFor),
};
