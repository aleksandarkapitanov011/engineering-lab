/**
 * Belt-driven supercharger: a lobe blower with two three-lobe rotors on top of a V8, belt-driven from the crankshaft.
 * The first model of the car parts folder of Learn basics. Data module only – its lesson (lesson.ts) fills the Theory
 * tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { assembly } from './assembly';
import { createCloseUp } from './closeup';
import { coverSketch } from './coverSketch';
import { drawings } from './drawings';
import { createFatigue } from './fatigue';
import { createForces } from './forces';
import { createLab } from './lab';
import { lesson } from './lesson';
import { createMeasure } from './measure';
import { kinematics } from './model';
import { createMounting } from './mounting';
import { createOverload } from './overload';
import { analyse, B0, LIMIT, X_DRIVE, type Blower } from './params';
import { makeParts } from './parts';
import { rootsBlowerPreview } from './preview';
import { createStress } from './stress';
import { theory } from './theory';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M46 14 H42 A28 28 0 0 0 42 70 H46 M74 14 H78 A28 28 0 0 1 78 70 H74"/>
  <path ${line} d="M42 20 C50 26 46 36 56 42 C48 48 50 60 40 62 C38 52 26 50 22 40 C32 38 34 24 42 20 Z"/>
  <path ${line} d="M80 20 C82 30 94 32 98 42 C88 44 86 58 78 62 C70 56 74 46 64 42 C72 36 70 24 80 20 Z"/>
  <path ${line} d="M60 4 V14 M56 10 L60 14 L64 10 M60 66 V76 M56 72 L60 76 L64 72"/>
</svg>`;

/** The whole mechanism for one pulley, engine and speed. */
export function mechanismFor(b: Blower): Mechanism {
  /** The supercharger at a rotor speed of the slider. */
  const at = (s: Map<string, number>): Blower | null => {
    const n = Math.abs(s.get('drive') ?? 0);
    return n > 1 ? analyse({ ...b.cfg, engineRpm: n / b.i }) : null;
  };
  return {
    kind: 'mechanism',
    id: 'roots-blower',
    category: 'car-parts',
    title: L('Компресор с ремък', 'Belt-driven supercharger'),
    subtitle: L(
      'Два ротора с по три гърбици, въртени с ремък: обем на оборот, свръхналягане, температура, мощност',
      'Two three-lobe rotors turned by a belt: volume a turn, boost, temperature, power',
    ),
    thumbnail,
    parts: makeParts(b.cfg.pulleyZ),
    kinematics,
    readouts: [
      { label: L('Двигател', 'Engine'), value: (s) => fmt((s.get('drive') ?? 0) / b.i) },
      { label: L('Ротори', 'Rotors'), value: (s) => fmt(Math.abs(s.get('drive') ?? 0)) },
      { label: L('Налягане', 'Boost'), value: (s) => `${fmt(at(s)?.boostBar ?? 0, 2)} bar` },
      { label: L('Мощност', 'Power'), value: (s) => `${fmt(at(s)?.shaftKw ?? 0, 1)} kW` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [0, 10, 70],
      views: { iso: [0.85, 0.5, 1], front: [0, 0.02, 1], top: [0, 1, 0.001], side: [1, 0.02, 0] },
    },
    section: { normal: [-1, 0, 0], constant: X_DRIVE },
    maxInputRpm: Math.floor(LIMIT.blowerRpm / 1000) * 1000 - 1000,
    coverSketch,
    preview: rootsBlowerPreview,
    lab: createLab(mechanismFor),
    forces: createForces(b),
    closeUp: createCloseUp(b),
    stress: createStress(b),
    mounting: createMounting(b),
    measure: createMeasure(),
    overload: createOverload(b),
    fatigue: createFatigue(b),
  };
}

export const rootsBlower: Mechanism = mechanismFor(B0);
