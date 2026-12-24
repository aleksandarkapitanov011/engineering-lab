/**
 * V-belt drive: two narrow V-belts SPA carry 7.5 kW from a motor at 1450 min⁻¹ to a radial fan, ø140 to ø200 on
 * taper bushes, the motor on slide rails for the tension. The first model of the belt and chain drives folder of
 * Learn basics. Data module only – its lesson (lesson.ts) fills the Theory tab at three levels.
 */
import type { LText, Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { assembly } from './assembly';
import { theory } from './theory';
import { lesson } from './lesson';
import { drawings } from './drawings';
import { coverSketch } from './coverSketch';
import { vBeltPreview } from './preview';
import { BELT_Z, D0, D1, D2, FAN, IDLER, IDLER_C, type Drive } from './params';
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
  <circle ${line} cx="34" cy="28" r="18"/><circle ${line} cx="34" cy="28" r="5"/>
  <circle ${line} cx="88" cy="54" r="12"/><circle ${line} cx="88" cy="54" r="4"/>
  <path ${line} d="M27 11 L84 42.5 M41 45 L93 65.5"/>
</svg>`;

export function mechanismFor(d: Drive): Mechanism {
  // Section through both shaft axes: it keeps the half under the line of centres – the tight strand side.
  const ux = FAN.x / d.a;
  const uy = FAN.y / d.a;
  return {
    kind: 'mechanism',
    id: 'v-belt-drive',
    category: 'belt-chain',
    title: L('Клиноремъчна предавка', 'V-belt drive'),
    subtitle: L(
      'Два тесни клинови ремъка от двигател към вентилатор: предавателно отношение, брой ремъци, опъване, сили по валовете',
      'Two narrow V-belts from a motor to a fan: ratio, number of belts, tension, loads on the shafts',
    ),
    thumbnail,
    parts: makeParts(d),
    kinematics: {
      input: 'motor',
      output: 'fan',
      bodies: [
        { id: 'motor', label: L('Двигател', 'Motor'), origin: [0, 0, 0], axis: [0, 0, 1], arrow: { z: BELT_Z + 40, radius: 26 } },
        { id: 'fan', label: L('Вентилатор', 'Fan'), origin: [FAN.x, FAN.y, 0], axis: [0, 0, 1], arrow: { z: BELT_Z + 40, radius: 30 } },
        { id: 'idler', label: L('Обтегач', 'Idler'), origin: [IDLER_C[0], IDLER_C[1], 0], axis: [0, 0, 1] },
      ],
      // A belt turns both pulleys the same way; the speeds go as the datum diameters (the 1 % slip is left out).
      // The idler runs inside the loop on the same face of the belts, so it turns the same way too.
      links: [
        { kind: 'internal-gear', from: 'motor', to: 'fan', zFrom: D1, zTo: D2 },
        { kind: 'internal-gear', from: 'motor', to: 'idler', zFrom: D1, zTo: IDLER.d },
      ],
    },
    readouts: [
      { label: L('n₁', 'n₁'), value: (s) => fmt(Math.abs(s.get('motor') ?? 0)), sign: (s) => Math.sign(s.get('motor') ?? 0) },
      { label: L('n₂', 'n₂'), value: (s) => fmt(Math.abs(s.get('fan') ?? 0)), sign: (s) => Math.sign(s.get('fan') ?? 0) },
      { label: L('v ремък', 'v belt'), value: (s) => `${fmt((Math.PI * D1 * Math.abs(s.get('motor') ?? 0)) / 60000, 1)} m/s` },
      { label: L('F₁ / F₂', 'F₁ / F₂'), value: () => `${fmt(d.forces.F1, 0)} / ${fmt(d.forces.F2, 0)} N` },
    ],
    assembly,
    drawings,
    theory,
    lesson,
    quiz: lesson.quiz,
    camera: {
      target: [-230, 60, -200],
      views: {
        iso: [0.75, 0.55, 1.1],
        front: [0, 0.02, 1],
        top: [0, 1, 0.001],
        side: [1, 0.02, 0],
      },
    },
    section: { normal: [uy, -ux, 0], constant: 0 },
    maxInputRpm: d.cfg.rpm,
    coverSketch,
    preview: vBeltPreview,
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

export const vBeltDrive: Mechanism = {
  ...mechanismFor(D0),
  lab: createLab(mechanismFor),
};
