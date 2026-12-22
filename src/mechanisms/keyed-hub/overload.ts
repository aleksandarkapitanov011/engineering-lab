/**
 * Overload of the keyed joint: the torque grows from its nominal value until the joint gives way. The flanks of
 * the keyway in the hub give way first (the hub is the weakest and the key bears on it over the smallest height
 * h − t1), then the shaft keyway and the key itself; the key shears and the shaft yields in torsion only much
 * later. Static strengths of the materials named on the parts (approximate, for the order of failure).
 */
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy, type FailureMode } from '../common/study';
import { D, KEY, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Yield (Re) and tensile (Rm) strengths, MPa: shaft C45+QT, key C45+C, hub C45+N or grey cast iron. */
export const STRENGTH = {
  shaft: { Re: 430, Rm: 700 },
  key: { Re: 490, Rm: 650 },
  hubSteel: { Re: 340, Rm: 620 },
  /** EN-GJL-250 has no yield: the 0.1 % proof stress in compression, after which the edge crumbles. */
  hubCastIron: { Re: 290, Rm: 250 },
};

/** Torsion section modulus of a shaft with one keyway, mm³: π·d³/16 − b·t1·(d − t1)² / (2·d). */
export const keyedShaftWt = (d: number, b: number, t1: number): number => (Math.PI * d ** 3) / 16 - (b * t1 * (d - t1) ** 2) / (2 * d);

/** The torques (N·m) at which the joint gives way; the stresses grow in step with the torque. */
export function failureTorques(j: KeyJoint) {
  const hub = j.cfg.hub === 'steel' ? STRENGTH.hubSteel : STRENGTH.hubCastIron;
  const shaftTau = (j.T * 1000) / keyedShaftWt(D, KEY.b, KEY.t1);
  return {
    hub: (j.T * hub.Re) / j.p,
    key: (j.T * STRENGTH.key.Re) / j.p,
    shaftFlank: (j.T * STRENGTH.shaft.Re) / j.pShaft,
    keyShear: (j.T * 0.58 * STRENGTH.key.Re) / j.tau,
    shaftYield: (j.T * 0.58 * STRENGTH.shaft.Re) / shaftTau,
    keyBreak: (j.T * 0.8 * STRENGTH.key.Rm) / j.tau,
  };
}

export function createOverload(j: KeyJoint): StudyDef {
  const f = failureTorques(j);
  const castIron = j.cfg.hub === 'castIron';
  const max = Math.ceil((1.15 * Math.max(f.keyShear, f.shaftYield)) / 50) * 50;
  const modes: FailureMode[] = [
    {
      id: 'hub',
      label: castIron ? L('Каналът в чугунената главина се рони', 'The keyway in the cast iron hub crumbles') : L('Каналът в главината се смачква', 'The keyway in the hub is crushed'),
      kind: castIron ? 'fracture' : 'yield',
      parts: ['pulley'],
      at: f.hub,
      formula: 'p = 2·T / (d·(h − t1)·lw) = Re',
      explain: castIron
        ? L('сивият чугун не се провлича: ръбът на канала се рони, появява се луфт и ударите го разбиват, докато главината се пукне.', 'grey cast iron does not yield: the edge of the keyway crumbles, play appears and the knocks widen it until the hub cracks.')
        : L('стената на канала се огъва трайно, шпонката получава луфт и при всяко потегляне чука – връзката се разбива.', 'the wall of the keyway is pressed out for good, the key gets play and knocks at every start – the joint wears itself out.'),
    },
    {
      id: 'key',
      label: L('Шпонката се смачква', 'The key is crushed'),
      kind: 'yield',
      parts: ['key'],
      at: f.key,
      formula: 'p = 2·T / (d·(h − t1)·lw) = Re',
      explain: L('страните на шпонката се смачкват и тя хлабавее в каналите.', 'the sides of the key are crushed and it works loose in the keyways.'),
    },
    {
      id: 'shaftFlank',
      label: L('Каналът във вала се смачква', 'The keyway in the shaft is crushed'),
      kind: 'yield',
      parts: ['shaft'],
      at: f.shaftFlank,
      formula: 'p = 2·T / (d·t1·lw) = Re',
      explain: L('каналът във вала се разширява – валът вече не може да вземе нова шпонка плътно.', 'the shaft keyway widens – the shaft can no longer take a new key snugly.'),
    },
    {
      id: 'keyShear',
      label: L('Шпонката се срязва (провлачване)', 'The key yields in shear'),
      kind: 'yield',
      parts: ['key'],
      at: f.keyShear,
      formula: 'τ = 2·T / (d·b·lw) = 0,58·Re',
      explain: L('шпонката се изкривява в равнината между вала и главината.', 'the key is skewed in the plane between the shaft and the hub.'),
    },
    {
      id: 'shaftYield',
      label: L('Валът се усуква трайно', 'The shaft twists for good'),
      kind: 'yield',
      parts: ['shaft'],
      at: f.shaftYield,
      formula: 'τ = T / Wt = 0,58·Re',
      explain: L('валът се усуква пластично в отслабеното от канала сечение.', 'the shaft twists plastically in the section weakened by the keyway.'),
    },
    {
      id: 'keyBreak',
      label: L('Шпонката се срязва', 'The key shears off'),
      kind: 'fracture',
      parts: ['key'],
      at: f.keyBreak,
      formula: 'τ = 0,8·Rm',
      explain: L('шпонката се срязва и шайбата спира да се върти.', 'the key shears and the pulley stops turning.'),
    },
  ];
  return overloadStudy({
    title: L('Претоварване на шпонката', 'Overloading the key'),
    intro: L(
      `Въртящият момент расте от номиналните ${nb(j.T, 0)} N·m нагоре – например при блокиране на машината. Шпонката предава момента със страните си, затова първо отказват страните на каналите, а не самата шпонка. Гледай кой канал поддава пръв и колко далеч е срязването.`,
      `The torque grows from its nominal ${j.T.toFixed(0)} N·m – as when the machine jams. The key passes the torque on with its sides, so the flanks of the keyways give way first, not the key itself. Watch which keyway gives way first and how far off the shearing is.`,
    ),
    note: L(
      'Главината поддава първа: шпонката опира в нея само на височина h − t1 = 3 mm, а материалът ѝ е най-мек. Сивият чугун няма граница на провлачване – вместо да се смачка, ръбът му се рони и пука. Затова за чугунена главина допустимото налягане е почти два пъти по-ниско.',
      'The hub gives way first: the key bears on it over a height of only h − t1 = 3 mm, and its material is the softest. Grey cast iron has no yield point – instead of being crushed, its edge crumbles and cracks. That is why the allowable pressure of a cast iron hub is almost half as high.',
    ),
    load: { label: L('Въртящ момент T', 'Torque T'), unit: 'N·m', nominal: j.T, max, step: 5, decimals: 0 },
    section: true,
    view: { target: [12, 8, 0], dir: [0.3, 0.3, 1], radius: 42 },
    parts: ['shaft', 'key', 'pulley'],
    modes,
  });
}
