/**
 * Bolted joint M10 – 8.8: two steel plates clamped by a hexagon head bolt, two washers and a nut. The first model
 * of the bolts and threads folder of Learn basics. Data module only – the app shell renders it like any other
 * mechanism; its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts, nutY } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { DEFAULT_CONFIG, analyse, type Joint } from './params';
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
  <path ${line} d="M18 30 H102 V44 H18 Z M18 44 H102 V58 H18 Z"/>
  <path ${line} d="M48 18 H72 V26 H48 Z M52 26 V70 M68 26 V70 M48 62 H72 V70 H48 Z"/>
  <path ${line} stroke-width="1.4" d="M52 50 L68 47 M52 55 L68 52 M52 60 L68 57"/>
</svg>`;

/** The whole mechanism for one joint (the model, and every variant of the lab). */
export function mechanismFor(j: Joint): Mechanism {
  return {
    kind: 'mechanism',
    id: 'bolted-joint',
    category: 'fasteners',
    title: L('Болтово съединение', 'Bolted joint'),
    subtitle: L('Болт M10 × 50 – 8.8, гайка и шайби: резба, затягане и предварителна сила', 'Bolt M10 × 50 – 8.8, nut and washers: thread, tightening and preload'),
    thumbnail,
    parts: makeParts(j),
    kinematics: {
      input: 'nut',
      output: 'nut',
      bodies: [{ id: 'nut', label: L('Гайка', 'Nut'), origin: [0, 0, 0], axis: [0, 1, 0], arrow: { z: nutY(j.g), radius: j.g.nut.s * 0.95 } }],
      links: [],
    },
    readouts: [
      { label: L('n гайка', 'n nut'), value: (s) => fmt(Math.abs(s.get('nut') ?? 0)), sign: (s) => Math.sign(s.get('nut') ?? 0) },
      { label: L('T затягане', 'T tightening'), value: () => `${fmt(j.cfg.torque, 0)} N·m` },
      { label: L('Fv', 'Fv'), value: () => `${fmt(j.preload / 1000, 1)} kN` },
      { label: L('Φ', 'Φ'), value: () => fmt(j.phi, 3) },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [0, -18, 0],
      views: {
        iso: [0.9, 0.28, 1],
        front: [0, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [0, 0, -1], constant: 0 },
    maxInputRpm: 60,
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

export const boltedJoint: Mechanism = {
  ...mechanismFor(analyse(DEFAULT_CONFIG)),
  lab: createLab(mechanismFor),
};
