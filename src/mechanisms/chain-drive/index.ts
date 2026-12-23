/**
 * Roller chain drive: a gearmotor of 7.5 kW drives the head drum of a belt conveyor through a simplex roller chain
 * ISO 606 16A-1, sprockets of 19 and 38 teeth, the gearmotor on slide rails for the sag. The second model of the belt
 * and chain drives folder of Learn basics. Data module only – its lesson (lesson.ts) fills the Theory tab at three
 * levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { chainPreview } from './preview';
import { createLab } from './lab';
import { createForces } from './forces';
import { createCloseUp } from './closeup';
import { createStress } from './stress';
import { createMeasure } from './measure';
import { createMounting } from './mounting';
import { createOverload } from './overload';
import { createFatigue } from './fatigue';
import { createMotion } from './motion';
import { CHAIN, CHAIN_Z, D0, DRUM, Z1, Z2, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M22 56 L14 46 L16 33 L27 27 L38 31 L42 43 L36 54 Z"/><circle ${line} cx="28" cy="42" r="4"/>
  <path ${line} d="M84 14 L100 18 L108 32 L106 48 L94 58 L78 58 L66 48 L64 32 L70 20 Z"/><circle ${line} cx="86" cy="37" r="5"/>
  <path ${line} d="M24 27 L82 13 M32 56 Q56 66 84 59" stroke-dasharray="4 3"/>
</svg>`;

export function mechanismFor(d: Drive): Mechanism {
  // Section through both shaft axes: it keeps the half under the line of centres – the slack side.
  const ux = DRUM.x / d.a;
  const uy = DRUM.y / d.a;
  return {
    kind: 'mechanism',
    id: 'chain-drive',
    category: 'belt-chain',
    title: L('Верижна предавка', 'Roller chain drive'),
    subtitle: L(
      'Ролкова верига от мотор-редуктор към барабан на транспортьор: брой зъби, стъпка, мощност, провисване, полигонен ефект',
      'A roller chain from a gearmotor to a conveyor drum: teeth, pitch, rated power, sag, polygon effect',
    ),
    thumbnail,
    parts: makeParts(d),
    kinematics: {
      input: 'driver',
      output: 'drum',
      bodies: [
        { id: 'driver', label: L('Малко колело', 'Small sprocket'), origin: [0, 0, 0], axis: [0, 0, 1], arrow: { z: CHAIN_Z + 40, radius: 30 } },
        { id: 'drum', label: L('Барабан', 'Drum'), origin: [DRUM.x, DRUM.y, 0], axis: [0, 0, 1], arrow: { z: CHAIN_Z + 40, radius: 40 } },
      ],
      // A chain turns both sprockets the same way; the speeds go as the numbers of teeth – exactly, it cannot slip.
      links: [{ kind: 'internal-gear', from: 'driver', to: 'drum', zFrom: Z1, zTo: Z2 }],
    },
    readouts: [
      { label: L('n₁', 'n₁'), value: (s) => fmt(Math.abs(s.get('driver') ?? 0)), sign: (s) => Math.sign(s.get('driver') ?? 0) },
      { label: L('n₂', 'n₂'), value: (s) => fmt(Math.abs(s.get('drum') ?? 0)), sign: (s) => Math.sign(s.get('drum') ?? 0) },
      { label: L('v верига', 'v chain'), value: (s) => `${fmt((Z1 * CHAIN.p * Math.abs(s.get('driver') ?? 0)) / 60000, 2)} m/s` },
      { label: L('F', 'F'), value: () => `${fmt(d.forces.F, 0)} N` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [360, 40, -260],
      views: {
        iso: [0.75, 0.55, 1.1],
        front: [0, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [uy, -ux, 0], constant: 0 },
    // The input is the gear unit's output: the motor speed divided by the ratio.
    maxInputRpm: Math.round(d.n1),
    coverSketch,
    preview: chainPreview,
    forces: createForces(d),
    closeUp: createCloseUp(d),
    stress: createStress(d),
    mounting: createMounting(d),
    measure: createMeasure(),
    overload: createOverload(d),
    fatigue: createFatigue(d),
    motions: [createMotion(d)],
  };
}

export const chainDrive: Mechanism = {
  ...mechanismFor(D0),
  lab: createLab(mechanismFor),
};
