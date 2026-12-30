/**
 * Turbocharger of a two-litre petrol engine: a turbine wheel in the exhaust gas and a compressor wheel in the fresh air
 * on one shaft, floating bushes in oil, a wastegate. Data module only – its lesson (lesson.ts) fills the Theory tab at
 * three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { tipSpeed } from '../../core/engineering';
import { fmt } from '../../i18n';
import { assembly } from './assembly';
import { closeUp } from './closeup';
import { coverSketch } from './coverSketch';
import { drawings } from './drawings';
import { createFatigue } from './fatigue';
import { createForces } from './forces';
import { CREDIT, loadTurbo } from './glb';
import { createLab } from './lab';
import { lesson } from './lesson';
import { kinematics } from './model';
import { createMeasure } from './measure';
import { motions } from './motion';
import { createMounting } from './mounting';
import { createOverload } from './overload';
import { B0, boostAt, celsius, CWHEEL, heatingAt, INLET, LIMIT, SLOWER, type Turbo } from './params';
import { makeParts } from './parts';
import { turboPreview } from './preview';
import { createStress } from './stress';
import { theory } from './theory';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M60 40 m-26 4 a26 26 0 1 1 26 24 H26 V54 H40"/>
  <circle ${line} cx="60" cy="42" r="14"/>
  <path ${line} d="M60 42 L60 30 M60 42 L70.4 36 M60 42 L70.4 48 M60 42 L60 54 M60 42 L49.6 48 M60 42 L49.6 36"/>
  <path ${line} d="M96 24 a22 22 0 0 1 -2 34 M100 50 L93 59 L104 61"/>
</svg>`;

/** The shaft's true speed, from the slider (see model.ts). */
const speed = (s: Map<string, number>): number => Math.abs(s.get('shaft') ?? 0);

/** The whole mechanism for one engine and setting. */
export function mechanismFor(b: Turbo): Mechanism {
  return {
    kind: 'mechanism',
    id: 'turbocharger',
    category: 'car-parts',
    title: L('Турбокомпресор', 'Turbocharger'),
    subtitle: L(
      'Отработилият газ върти турбина, а тя – компресор: обороти над 100 000, налягане, температура, предпазен клапан',
      'The exhaust gas turns a turbine and that a compressor: over 100,000 min⁻¹, boost, temperature, wastegate',
    ),
    thumbnail,
    parts: makeParts(),
    preload: loadTurbo,
    loadingTips: [
      L('Валът на турбото прави над 100 000 оборота в минута – около 20 пъти повече от двигателя.', 'The shaft of a turbocharger makes over 100,000 turns a minute – about 20 times as many as the engine.'),
      L('Газът пред турбината е около 900 °C, а въздухът от другата страна на вала влиза студен.', 'The gas before the turbine is at about 900 °C, while the air at the other end of the shaft comes in cold.'),
      L('Лагерите нямат сачми: валът плава в масло.', 'The bearings have no balls: the shaft floats in oil.'),
    ],
    kinematics,
    motions,
    inputDisplay: { label: L(`Вал · показан още ×${SLOWER} по-бавно`, `Shaft · shown another ×${SLOWER} slower`), unit: L('min⁻¹', 'min⁻¹'), value: (rpm) => rpm },
    readouts: [
      { label: L('Ръб на колелото', 'Rim of the wheel'), value: (s) => `${fmt(tipSpeed(CWHEEL.d2, speed(s)))} m/s` },
      { label: L('Налягане', 'Boost'), value: (s) => `${fmt(boostAt(speed(s)), 2)} bar` },
      { label: L('Въздух след колелото', 'Air behind the wheel'), value: (s) => `${fmt(celsius(INLET.K + heatingAt(speed(s))))} °C` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [-10, -10, -8],
      views: { iso: [-0.75, 0.4, 1], front: [0, 0.02, 1], top: [0, 1, 0.001], side: [-1, 0.02, 0] },
    },
    // (open towards the default view and the side view)
    section: { normal: [1, 0, 0], constant: 0 },
    maxInputRpm: LIMIT.rpm,
    coverSketch,
    preview: turboPreview,
    credit: { text: L(`Корпуси от 3D модел на ${CREDIT.author}, ${CREDIT.license}, с промени`, `Housings from a 3D model by ${CREDIT.author}, ${CREDIT.license}, modified`), href: CREDIT.source },
    lab: createLab(mechanismFor),
    forces: createForces(b),
    closeUp,
    stress: createStress(b),
    mounting: createMounting(b),
    measure: createMeasure(),
    overload: createOverload(b),
    fatigue: createFatigue(b),
  };
}

export const turbocharger: Mechanism = mechanismFor(B0);
