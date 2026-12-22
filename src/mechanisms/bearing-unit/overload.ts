/**
 * Overload of the bearing arrangement: the transmitted torque grows from its nominal value (the tooth forces, the
 * reactions and the bending grow with it) until the parts give way. The keys go first – the cheap, intended weak
 * link – then the keyways; the bearings get dents once their static equivalent load reaches C0 (ISO 76), the
 * shaft yields at the ø40/ø35 step behind bearing B, where the moment of the overhang meets the thinner section,
 * and the ø30 end twists. Static strengths of the materials named on the parts (approximate, for the order).
 */
import { deepGrooveStaticLoad, keyedShaftWt, polarSectionModulus, axialSectionModulus } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { stressModel } from './stress';
import { BEARING_A, BEARING_B, COUPLING_KEY, DIA, PINION, PINION_KEY, zFor, type UnitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Strengths, MPa: shaft C45+QT, keys C45+C, pinion 18CrNiMo7-6 case hardened (the core). */
export const STRENGTH = { shaft: { Re: 430, Rm: 700 }, key: { Re: 490 }, pinion: { Rm: 1200 } };
/** Form factor of the pinion tooth (zn = z / cos³β ≈ 24) and the helix factor Yβ = 1 − β/120°. */
export const Y_FORM = 2.65;
export const Y_BETA = 1 - PINION.beta / 120;

/** The torques (N·m) at which the parts give way; every load grows in proportion to the torque. */
export function failureTorques(j: UnitJoint) {
  const T = j.T;
  const Z = zFor(j.cfg.c);
  const m = stressModel(j, j.cfg.power, 1);
  /** Pressure on the shaft side of a keyway (depth t1), MPa. */
  const pShaft = (d: number, t1: number, len: number): number => (2 * T * 1000) / (d * t1 * len);
  const endTau = (T * 1000) / keyedShaftWt(DIA.coupling, COUPLING_KEY.b, COUPLING_KEY.t1);
  // The step behind B: the nominal stresses (a ductile part yields on the nominal section, the notch only tires it).
  const sigmaStep = m.moment(Z.step5) / axialSectionModulus(DIA.end);
  const tauStep = (T * 1000) / polarSectionModulus(DIA.end);
  const vStep = Math.hypot(sigmaStep, Math.sqrt(3) * tauStep);
  const rootStress = (j.Ft * Y_FORM * Y_BETA) / (PINION.b * PINION.mn);
  const bSpec = j.cfg.bearingB === 'roller' ? BEARING_B : BEARING_A;
  return {
    keys: (T * STRENGTH.key.Re) / Math.max(j.couplingKeyP, j.pinionKeyP),
    keyways: (T * STRENGTH.shaft.Re) / Math.max(pShaft(DIA.coupling, COUPLING_KEY.t1, COUPLING_KEY.L), pShaft(DIA.end, PINION_KEY.t1, PINION_KEY.L)),
    bearingA: (T * BEARING_A.C0) / deepGrooveStaticLoad(j.RA, j.Fa),
    bearingB: (T * bSpec.C0) / j.RB,
    stepYield: (T * STRENGTH.shaft.Re) / vStep,
    endYield: (T * 0.58 * STRENGTH.shaft.Re) / endTau,
    tooth: (T * STRENGTH.pinion.Rm) / rootStress,
    rootStress,
  };
}

export function createOverload(j: UnitJoint): StudyDef {
  const f = failureTorques(j);
  const top = Math.max(f.keys, f.keyways, f.bearingA, f.bearingB, f.stepYield, f.endYield, f.tooth);
  const max = Math.ceil((1.12 * top) / 50) * 50;
  const ballB = j.cfg.bearingB === 'ball';
  return overloadStudy({
    title: L('Претоварване на лагерния възел', 'Overloading the bearing arrangement'),
    intro: L(
      `Въртящият момент расте от номиналните ${nb(j.T, 1)} N·m нагоре – например при заклинване или удар при пускане. Силите на зъбите, реакциите в лагерите и огъването растат заедно с него. Гледай в какъв ред отказват частите.`,
      `The torque grows from its nominal ${j.T.toFixed(1)} N·m – as at a jam or a shock at start-up. The tooth forces, the reactions in the bearings and the bending grow with it. Watch the order in which the parts give way.`,
    ),
    note: L(
      `Лагерът не се чупи: когато еквивалентният му статичен товар стигне C0 (${nb(BEARING_A.C0 / 1000, 0)} kN за 6208, ${nb((ballB ? BEARING_A.C0 : BEARING_B.C0) / 1000, 0)} kN за лагер B), търкалящите тела оставят трайни вдлъбнатини от около 1/10 000 от диаметъра си и оттам нататък той шуми и се изронва бързо. Валът отказва първо на стъпалото ø40/ø35 зад лагер B, не над самия лагер.`,
      `A bearing does not break: once its static equivalent load reaches C0 (${(BEARING_A.C0 / 1000).toFixed(0)} kN for the 6208, ${((ballB ? BEARING_A.C0 : BEARING_B.C0) / 1000).toFixed(0)} kN for bearing B), the rolling elements leave lasting dents of about 1/10 000 of their diameter, and from then on it is noisy and flakes fast. The shaft gives way first at the ø40/ø35 step behind bearing B, not over the bearing itself.`,
    ),
    load: { label: L('Въртящ момент T', 'Torque T'), unit: 'N·m', nominal: j.T, max, step: 10, decimals: 0 },
    section: true,
    parts: ['shaft', 'couplingKey', 'pinionKey', 'pinion', 'bearingA', 'bearingB', 'innerB'],
    modes: [
      {
        id: 'keys',
        label: L('Шпонките се смачкват', 'The keys are crushed'),
        kind: 'yield',
        parts: ['couplingKey', 'pinionKey'],
        at: f.keys,
        formula: 'p = 2·T / (d·(h − t1)·l) = Re',
        explain: L(
          'страните им се смачкват, появява се луфт и при всяко потегляне чукат. Шпонката се сменя лесно – затова е добре тя да поддаде първа.',
          'their sides are crushed, play appears and they knock at every start. A key is easy to replace – so it is good that it gives way first.',
        ),
      },
      {
        id: 'keyways',
        label: L('Каналите във вала се смачкват', 'The keyways in the shaft are crushed'),
        kind: 'yield',
        parts: ['shaft'],
        at: f.keyways,
        formula: 'p = 2·T / (d·t1·l) = Re',
        explain: L('каналът се разширява и вече не държи нова шпонка плътно – валът е за смяна.', 'the keyway widens and no longer holds a new key snugly – the shaft must be replaced.'),
      },
      {
        id: 'bearingB',
        label: L('Лагер B получава вдлъбнатини', 'Bearing B is dented'),
        kind: 'function',
        parts: ['bearingB', 'innerB'],
        at: f.bearingB,
        formula: 'P0 = Fr = C0',
        explain: L(
          ballB ? 'сачмите оставят вдлъбнатини в пътищата – лагерът шуми и бързо се изронва.' : 'ролките оставят вдлъбнатини по пътищата – лагерът шуми и бързо се изронва.',
          ballB ? 'the balls dent the raceways – the bearing is noisy and flakes fast.' : 'the rollers dent the raceways – the bearing is noisy and flakes fast.',
        ),
      },
      {
        id: 'bearingA',
        label: L('Лагер A получава вдлъбнатини', 'Bearing A is dented'),
        kind: 'function',
        parts: ['bearingA'],
        at: f.bearingA,
        formula: 'P0 = max(Fr, 0,6·Fr + 0,5·Fa) = C0',
        explain: L(
          'сачмите на неподвижния лагер носят и осовата сила – и те оставят вдлъбнатини в пътищата.',
          'the balls of the locating bearing also carry the axial force – they too dent the raceways.',
        ),
      },
      {
        id: 'stepYield',
        label: L('Валът се огъва трайно зад лагер B', 'The shaft bends for good behind bearing B'),
        kind: 'yield',
        parts: ['shaft'],
        at: f.stepYield,
        formula: 'σv = √(σ² + 3·τ²) = Re',
        explain: L(
          'на стъпалото ø40/ø35 моментът на конзолата е почти колкото над лагера, а сечението е по-тънко – валът остава огънат и колелото бие.',
          'at the ø40/ø35 step the moment of the overhang is nearly that over the bearing on a thinner section – the shaft stays bent and the pinion runs out.',
        ),
      },
      {
        id: 'endYield',
        label: L('Краят ø30 се усуква трайно', 'The ø30 end twists for good'),
        kind: 'yield',
        parts: ['shaft'],
        at: f.endYield,
        formula: 'τ = T / Wt = 0,58·Re',
        explain: L('най-тънкото място на вала се усуква пластично при канала на съединителя.', 'the thinnest part of the shaft twists plastically at the coupling keyway.'),
      },
      {
        id: 'tooth',
        label: L('Зъбът на колелото се чупи', 'A pinion tooth breaks'),
        kind: 'fracture',
        parts: ['pinion'],
        at: f.tooth,
        formula: 'σF = Ft·YF·Yβ / (b·mn) = Rm',
        explain: L(
          'циментираният зъб е твърд отвън и жилав отвътре – чупи се последен, в основата си.',
          'the case-hardened tooth is hard outside and tough inside – it breaks last, at its root.',
        ),
      },
    ],
  });
}
