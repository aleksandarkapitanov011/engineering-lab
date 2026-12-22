/**
 * Overload of the shaft: the transmitted torque grows from its nominal value (the tooth force and the bending
 * grow with it) until the parts give way. The keys go first – the cheap, intended weak link – then the keyways
 * in the shaft and the dents in bearing A; the shaft itself yields in torsion at the thin coupling end only much
 * later and in bending at the gear later still. Static strengths of the materials named on the parts
 * (approximate, for the order of failure).
 */
import { keyedShaftWt } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { stressModel } from './stress';
import { COUPLING_KEY, DIA, type ShaftJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Strengths, MPa: shaft C45+QT, keys C45+C, gear 42CrMo4+QT; static load rating C0 of a 6207, N. */
export const STRENGTH = { shaft: { Re: 430, Rm: 700 }, key: { Re: 490 }, gear: { Rm: 1000 }, C0: 15300 };

/** The torques (N·m) at which the shaft and what it carries give way; every load grows with the torque. */
export function failureTorques(j: ShaftJoint) {
  const T = j.T;
  const m = stressModel(j, j.cfg.power, 1);
  const gk = j.g.gearKey;
  /** Pressure on the shaft side of a keyway (depth t1), MPa. */
  const pShaft = (d: number, t1: number, L: number): number => (2 * T * 1000) / (d * t1 * L);
  const endTau = (T * 1000) / keyedShaftWt(DIA.coupling, COUPLING_KEY.b, COUPLING_KEY.t1);
  return {
    keys: (T * STRENGTH.key.Re) / Math.max(j.couplingKeyP, j.gearKeyP),
    keyways: (T * STRENGTH.shaft.Re) / Math.max(pShaft(DIA.coupling, COUPLING_KEY.t1, COUPLING_KEY.L), pShaft(j.cfg.d, gk.t1, gk.L)),
    bearing: (T * STRENGTH.C0) / Math.max(j.RA, j.RB),
    endYield: (T * 0.58 * STRENGTH.shaft.Re) / endTau,
    tooth: (T * STRENGTH.gear.Rm) / m.rootStress,
    seatYield: (T * STRENGTH.shaft.Re) / j.sigmaV,
  };
}

export function createOverload(j: ShaftJoint): StudyDef {
  const f = failureTorques(j);
  const max = Math.ceil((1.15 * f.tooth) / 50) * 50;
  const loaded = j.RA >= j.RB ? 'bearingA' : 'bearingB';
  return overloadStudy({
    title: L('Претоварване на вала', 'Overloading the shaft'),
    intro: L(
      `Въртящият момент расте от номиналните ${nb(j.T, 1)} N·m нагоре – например когато машината се заклини. Силата на зъбите и огъването растат заедно с него. Гледай в какъв ред отказват частите: шпонките са евтиното слабо място, валът е най-здравата част на възела.`,
      `The torque grows from its nominal ${j.T.toFixed(1)} N·m – as when the machine jams. The tooth force and the bending grow with it. Watch the order in which the parts give way: the keys are the cheap weak link, the shaft is the strongest part of the assembly.`,
    ),
    note: L(
      'Лагерът получава вдлъбнатини в пътечките, когато натоварването му стигне статичната товароносимост C0 = 15,3 kN – от там нататък тече шумно. Зъбът се чупи в основата си. Валът ще се огъне трайно под колелото чак при много по-голям момент: той е оразмерен за коравина, не за якост.',
      'The bearing gets dents in its raceways once its load reaches the static load rating C0 = 15.3 kN – from then on it runs noisily. The tooth breaks at its root. The shaft would bend for good under the gear only at a far greater torque: it is sized for stiffness, not for strength.',
    ),
    load: { label: L('Въртящ момент T', 'Torque T'), unit: 'N·m', nominal: j.T, max, step: 5, decimals: 0 },
    section: true,
    parts: ['shaft', 'couplingKey', 'gearKey', 'gear', 'bearingA', 'bearingB'],
    modes: [
      {
        id: 'keys',
        label: L('Шпонките се смачкват', 'The keys are crushed'),
        kind: 'yield',
        parts: ['couplingKey', 'gearKey'],
        at: f.keys,
        formula: 'p = 2·T / (d·(h − t1)·l) = Re',
        explain: L(
          'страните им се смачкват, появява се луфт и при всяко потегляне те чукат. Шпонката се сменя лесно – затова е добре тя да поддаде първа.',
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
        explain: L('каналът се разширява и валът вече не държи нова шпонка плътно – валът е за смяна.', 'the keyway widens and the shaft no longer holds a new key snugly – the shaft must be replaced.'),
      },
      {
        id: 'bearing',
        label: L('Лагерът получава вдлъбнатини', 'The bearing is dented'),
        kind: 'yield',
        parts: [loaded],
        at: f.bearing,
        formula: 'P0 = C0',
        explain: L('сачмите оставят вдлъбнатини в пътечките – лагерът започва да шуми и бързо се износва.', 'the balls leave dents in the raceways – the bearing starts to rumble and wears out fast.'),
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
        label: L('Зъбът на колелото се чупи', 'A gear tooth breaks'),
        kind: 'fracture',
        parts: ['gear'],
        at: f.tooth,
        formula: 'σF = Ft·YF / (b·m) = Rm',
        explain: L('зъбът се отчупва в основата си, а парчето влиза между зъбите и чупи следващите.', 'the tooth snaps off at its root and the piece goes into the mesh and breaks the next ones.'),
      },
      {
        id: 'seatYield',
        label: L('Валът се огъва трайно под колелото', 'The shaft bends for good under the gear'),
        kind: 'yield',
        parts: ['shaft'],
        at: f.seatYield,
        formula: 'σv = √(σ² + 3·τ²) = Re',
        explain: L('валът остава огънат и колелото бие.', 'the shaft stays bent and the gear runs out.'),
      },
    ],
  });
}
