/**
 * Overload of the shrink-fitted gear: the torque grows from its nominal value – the driven machine jams. The
 * loosest pair out of the tolerance zones slips first, long before anything breaks; even the tightest pair slips
 * before the shaft yields at the bearing or a tooth breaks. A shrink fit is thus a rough torque limiter – but a bad
 * one: a slipping seat galls, and the gear has to come off and the seat be reground. The hub is loaded by the fit
 * itself and does not feel the torque at all.
 *
 * Minimum strengths of EN 10083: the gear 42CrMo4+QT (Rm 900 MPa), the shaft C45+QT (Re 430 MPa); the form
 * factor of the tooth and the friction are estimated (see params).
 */
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { fitFields } from './stress';
import { GEAR_STEEL, SHAFT_STEEL, Z, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** The torques (N·m) at which the joint gives way; the tooth force, the bending and the torsion grow with it. */
export function failureTorques(j: FitJoint) {
  const T = j.Tpeak;
  const m = fitFields(j, j.pMin);
  return {
    slipMin: j.Tslip,
    slipMax: j.TslipMax,
    shaft: (T * SHAFT_STEEL.Re) / m.surface(Z.bearing),
    tooth: (T * GEAR_STEEL.Rm) / j.rootStress,
  };
}

export function createOverload(j: FitJoint): StudyDef {
  const f = failureTorques(j);
  const T0 = j.Tpeak;
  const max = Math.ceil((1.12 * f.tooth) / 100) * 100;
  const k = (T: number): string => nb(T / T0, 1);
  const ke = (T: number): string => ne(T / T0, 1);
  return overloadStudy({
    title: L('Претоварване на сглобката', 'Overloading the joint'),
    intro: L(
      `Моментът расте от номиналните ${nb(T0, 0)} N·m нагоре – работната машина се заклинва. Силата в зъба, огъването и усукването на вала растат с него. Налягането в седлото не расте: то зависи само от стегнатостта.`,
      `The torque grows from its nominal ${ne(T0, 0)} N·m – the driven machine jams. The tooth force, the bending and the torsion of the shaft grow with it. The pressure in the seat does not: it depends on the interference alone.`,
    ),
    note: L(
      `Най-хлабавата двойка се превърта при ${k(f.slipMin)}·T, а дори най-здравата – при ${k(f.slipMax)}·T, преди валът да се провлече (${k(f.shaft)}·T) или зъбът да се счупи (${k(f.tooth)}·T). Пресовата сглобка е груб ограничител на момента, но лош: превъртяното седло се надира и колелото трябва да се свали, а валът да се шлифова. Главината не усеща момента – тя е натоварена от стегнатостта (σt − σr = ${nb(j.hub.tresca, 0)} MPa) през цялото време. Якостите са минималните по EN 10083; триенето и коефициентът на формата на зъба са ориентировъчни.`,
      `The loosest pair slips at ${ke(f.slipMin)}·T, and even the tightest at ${ke(f.slipMax)}·T, before the shaft yields (${ke(f.shaft)}·T) or a tooth breaks (${ke(f.tooth)}·T). An interference fit is a rough torque limiter, but a bad one: the slipped seat galls, the gear has to come off and the shaft be ground. The hub does not feel the torque – it is loaded by the interference (σt − σr = ${ne(j.hub.tresca, 0)} MPa) all the time. The strengths are the minimum values of EN 10083; the friction and the form factor of the tooth are estimated.`,
    ),
    load: { label: L('Момент T', 'Torque T'), unit: 'N·m', nominal: T0, max, step: 10, decimals: 0 },
    view: { target: [-30, 10, 0], dir: [0.9, 0.45, 1], radius: 190 },
    section: true,
    parts: ['gear', 'shaft'],
    modes: [
      {
        id: 'slipMin',
        label: L(`Най-хлабавата двойка се превърта (δ ${j.fit.min} µm)`, `The loosest pair slips (δ ${j.fit.min} µm)`),
        kind: 'function',
        parts: ['gear', 'shaft'],
        at: f.slipMin,
        formula: 'T = μ·p_min·π·d²·L / 2',
        explain: L(
          'триенето в седлото вече не стига: колелото спира с машината, а валът се върти в него. Стоманата по стомана задира – седлото се надира и след това държи още по-слабо.',
          'the friction in the seat is no longer enough: the gear stops with the machine and the shaft turns inside it. Steel on steel galls – the seat is scored and then holds even less.',
        ),
      },
      {
        id: 'slipMax',
        label: L(`И най-здравата двойка се превърта (δ ${j.fit.max} µm)`, `Even the tightest pair slips (δ ${j.fit.max} µm)`),
        kind: 'function',
        parts: ['gear', 'shaft'],
        at: f.slipMax,
        formula: 'T = μ·p_max·π·d²·L / 2',
        explain: L(
          `разсейването на допуските е голямо: една и съща сглобка държи между ${nb(f.slipMin, 0)} и ${nb(f.slipMax, 0)} N·m. Затова за ограничител се слага фрикционен съединител, не пресова сглобка.`,
          `the spread of the tolerances is wide: the same fit holds between ${ne(f.slipMin, 0)} and ${ne(f.slipMax, 0)} N·m. That is why a torque limiter is a friction clutch, not an interference fit.`,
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
          'силата в зъба огъва конзолата над лагера, моментът я усуква: валът остава крив и колелото започва да бие.',
          'the tooth force bends the overhang over the bearing and the torque twists it: the shaft stays bent and the gear starts to run out.',
        ),
      },
      {
        id: 'tooth',
        label: L('Зъбът се чупи', 'A tooth breaks'),
        kind: 'fracture',
        parts: ['gear'],
        at: f.tooth,
        formula: 'σF = Ft·YF / (b·m) = Rm',
        explain: L('зъбът се отчупва в петата си – само ако седлото не се е превъртяло преди това.', 'the tooth snaps off at its root – only if the seat has not slipped before.'),
      },
    ],
  });
}
