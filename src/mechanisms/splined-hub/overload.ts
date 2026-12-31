/**
 * Overload of the splined joint: the torque grows from its nominal value – the driven machine jams. The spline
 * gives way first in its function, not its strength: past the allowable pressure for shifting at a standstill the
 * flanks wear, past that of a fixed hub even a hub that never moves would. Long before the flanks are crushed the
 * gear teeth break at their root and the shaft yields at its bearing – the spline is not the weak link of the drive.
 *
 * The allowable pressures are textbook ranges and the form factor of the teeth is estimated (see params); the
 * strengths are the minimum values of EN 10083 / EN 10084.
 */
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { jointFields } from './stress';
import { GEAR_STEEL, P_ALLOW, SHAFT_STEEL, Z, type SplineJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** The torques (N·m) at which the joint gives way; the pressure, the tooth force and the shaft stresses grow with it. */
export function failureTorques(j: SplineJoint) {
  const T = j.Tpeak;
  const m = jointFields(j);
  return {
    idle: (T * P_ALLOW.idle.p) / j.p,
    fixed: (T * P_ALLOW.fixed.p) / j.p,
    tooth: (T * GEAR_STEEL.Rm) / j.rootStress,
    shaft: (T * SHAFT_STEEL.Re) / m.surface(Z.bearing),
    /** The end of the flanks towards the drive pressed to the yield of the gear's core: out of the slider's reach. */
    crush: (T * GEAR_STEEL.Re) / (m.K * j.p),
  };
}

export function createOverload(j: SplineJoint): StudyDef {
  const f = failureTorques(j);
  const T0 = j.Tpeak;
  const max = Math.ceil((1.12 * f.shaft) / 100) * 100;
  const k = (T: number): string => nb(T / T0, 1);
  const ke = (T: number): string => ne(T / T0, 1);
  return overloadStudy({
    title: L('Претоварване на съединението', 'Overloading the joint'),
    intro: L(
      `Моментът расте от номиналните ${nb(T0, 0)} N·m нагоре – работната машина се заклинва. С него растат натискът по фланговете, силата в зъбите и напреженията във вала.`,
      `The torque grows from its nominal ${ne(T0, 0)} N·m – the driven machine jams. The pressure on the flanks, the force in the teeth and the stresses in the shaft grow with it.`,
    ),
    note: L(
      `Шлиците първи спират да вършат работа, не да издържат: над ${k(f.idle)}·T фланговете се износват при превключване, над ${k(f.fixed)}·T – дори при неподвижна главина. Зъбите на колелото се чупят при ${k(f.tooth)}·T, валът се провлича при лагера при ${k(f.shaft)}·T, а фланговете биха се смачкали чак при ${k(f.crush)}·T. Допустимите натиски са ориентировъчни (учебникарски граници), YF – също; якостите са минималните по EN 10083 / EN 10084.`,
      `The spline first stops doing its job, not holding: past ${ke(f.idle)}·T the flanks wear when shifted, past ${ke(f.fixed)}·T even with a fixed hub. The gear teeth break at ${ke(f.tooth)}·T, the shaft yields at the bearing at ${ke(f.shaft)}·T, and the flanks would be crushed only at ${ke(f.crush)}·T. The allowable pressures are estimated (textbook ranges), so is YF; the strengths are the minimum values of EN 10083 / EN 10084.`,
    ),
    load: { label: L('Момент T', 'Torque T'), unit: 'N·m', nominal: T0, max, step: 10, decimals: 0 },
    view: { target: [20, 0, -40], dir: [0.9, 0.5, 0.75], radius: 170 },
    section: true,
    parts: ['gear', 'shaft'],
    modes: [
      {
        id: 'idle',
        label: L('Фланговете се износват при превключване', 'The flanks wear when shifted'),
        kind: 'function',
        parts: ['gear', 'shaft'],
        at: f.idle,
        formula: `p = ${P_ALLOW.idle.p} MPa`,
        explain: L(
          'при всяко превключване фланговете се плъзгат по-натиснати, отколкото маслото понася: износват се, луфтът по B расте и колелото започва да трака.',
          'at every shift the flanks slide pressed harder than the oil can stand: they wear, the play of B grows and the gear starts to rattle.',
        ),
      },
      {
        id: 'fixed',
        label: L('Фланговете се износват и неподвижни', 'The flanks wear even when fixed'),
        kind: 'function',
        parts: ['gear', 'shaft'],
        at: f.fixed,
        formula: `p = ${P_ALLOW.fixed.p} MPa`,
        explain: L(
          'и главина, която никога не се мести, трепти по фланговете с микрони при всеки оборот: появява се ръжда от триене и шлиците се изтъркват.',
          'even a hub that never moves rubs on its flanks by microns every turn: fretting rust appears and the spline wears away.',
        ),
      },
      {
        id: 'tooth',
        label: L('Зъб на колелото се чупи', 'A gear tooth breaks'),
        kind: 'fracture',
        parts: ['gear'],
        at: f.tooth,
        formula: 'σF = Ft·YF / (b·m) = Rm',
        explain: L(
          'силата в зъба е на делителния диаметър ø120 – 2,7 пъти по-далеч от фланговете на шлиците и с едно рамо на огъване: зъбът се отчупва в петата.',
          'the tooth force is on the ø120 pitch circle – 2.7 times further out than the spline flanks, with a lever that bends it: the tooth snaps off at its root.',
        ),
      },
      {
        id: 'shaft',
        label: L('Валът се провлича при лагера', 'The shaft yields at the bearing'),
        kind: 'yield',
        parts: ['shaft'],
        at: f.shaft,
        formula: 'σv = √(σb² + 3τ²) = Re',
        explain: L(
          'шийката ø40 е усукана от целия момент и огъната от силата в зъбите над лагера: валът остава крив, колелото започва да бие.',
          'the ø40 journal is twisted by the whole torque and bent by the tooth force over the bearing: the shaft stays bent and the gear starts to run out.',
        ),
      },
    ],
  });
}
