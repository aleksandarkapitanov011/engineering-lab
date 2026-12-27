/**
 * Pressure relief valve: a direct-acting poppet valve of a small hydraulic power unit, held shut by a helical
 * compression spring and set with an adjusting screw. The first model of the springs folder of Learn basics. Data
 * module only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { reliefValvePreview } from './preview';
import { V0, Y, type Valve } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

export const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path ${line} d="M40 74 V58 H52 L60 50 L68 58 H80 V74"/>
  <path ${line} d="M48 46 H72 M50 42 L70 38 M50 34 L70 30 M50 26 L70 22 M50 18 L70 14 M48 10 H72"/>
  <path ${line} d="M60 10 V2"/>
</svg>`;

/** The whole mechanism for one setting of the valve. */
export function mechanismFor(v: Valve): Mechanism {
  return {
    kind: 'mechanism',
    id: 'relief-valve',
    category: 'springs',
    title: L('Предпазен клапан с пружина', 'Spring-loaded relief valve'),
    subtitle: L(
      'Конусен предпазен клапан на хидравличен агрегат: пружина, предварително сгъстяване, настройка, коравина, напрежение',
      'A poppet relief valve of a hydraulic power unit: spring, preload, setting, rate, stress',
    ),
    thumbnail,
    parts: makeParts(v),
    kinematics: {
      input: 'valve',
      output: 'valve',
      bodies: [{ id: 'valve', label: L('Работен цикъл', 'Working cycle'), origin: [0, 0, 0], axis: [0, 1, 0] }],
      links: [],
    },
    readouts: [
      { label: L('p настройка', 'p set'), value: () => `${fmt(v.cfg.setBar, 0)} bar` },
      { label: L('F₁ пружина', 'F₁ spring'), value: () => `${fmt(v.F1, 0)} N` },
      { label: L('R', 'R'), value: () => `${fmt(v.R, 1)} N/mm` },
      { label: L('τ₁', 'τ₁'), value: () => `${fmt(v.tau1, 0)} MPa` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [0, Y.bodyTop, 0],
      views: {
        iso: [0.85, 0.45, 1],
        front: [0, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [0, 0, -1], constant: 0 },
    maxInputRpm: 30,
    coverSketch,
    preview: reliefValvePreview,
  };
}

export const reliefValve: Mechanism = mechanismFor(V0);
