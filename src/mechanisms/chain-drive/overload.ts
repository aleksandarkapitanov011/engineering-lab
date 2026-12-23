/**
 * Overload of the roller chain drive: the torque at the small sprocket grows – the conveyor belt jammed by a lump
 * under a skirt, the drum caught by a stone between the belt and the drum – until something gives way. A chain
 * cannot slip like a belt, so nothing in the drive itself is a fuse: the only limit is the breakdown torque of the
 * gearmotor, and the inertia of its rotor and of the drum can carry a sudden jam past it in a blow. The keyways in
 * the sprocket hubs go first (the large sprocket carries twice the torque), then the keys, the keyways in the shafts,
 * the chain – it stretches for good before it breaks – and the shafts last. That is why chain drives of conveyors get
 * a shear pin or a friction torque limiter on a sprocket. All torques are given at the small sprocket (the drum side
 * carries T₂/T₁ times more). Static strengths of the materials named on the parts.
 */
import { keyEffectiveLength, keyedShaftWt } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { chainState } from './loads';
import { BORE, CHAIN, CHAIN_Z, DRUM, KEY_DRUM, KEY_OUT, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Yield strengths, MPa: the sprocket hubs C45+N, the gear unit output shaft C45+QT, the drum shaft C45+N, the keys C45+C. */
export const STRENGTH = { hub: 340, outShaft: 430, drumShaft: 340, key: 490 };
/** Breakdown torque of the gearmotor over its rated torque (a 7.5 kW four-pole motor). */
export const BREAKDOWN = 2.9;
/** Share of the breaking load at which a roller chain begins to stretch for good (estimated). */
export const CHAIN_YIELD = 0.5;

/** The torques at the small sprocket (N·m) at which the parts give way. */
export function failureTorques(d: Drive) {
  const s = chainState(d, d.cfg.power);
  const ratio = d.T2 / d.T1;
  const lw = (k: { L: number; b: number }): number => keyEffectiveLength(k.L, k.b, 'A');
  /** Torque at which a side of the keyway reaches `limit`: in the hub (h − t1 bears) or in the shaft (t1), N·m. */
  const hubSide = (dia: number, k: typeof KEY_OUT, limit: number): number => (limit * dia * (k.h - k.t1) * lw(k)) / 2000;
  const shaftSide = (dia: number, k: typeof KEY_OUT, limit: number): number => (limit * dia * k.t1 * lw(k)) / 2000;
  /** Torque at the small sprocket at which the tight side reaches the force F. */
  const chainAt = (F: number): number => ((F - s.F2) * d.d1) / 2000;
  return {
    motor: BREAKDOWN * d.T1,
    hub2: hubSide(BORE.drum, KEY_DRUM, STRENGTH.hub) / ratio,
    hub1: hubSide(BORE.out, KEY_OUT, STRENGTH.hub),
    key2: hubSide(BORE.drum, KEY_DRUM, STRENGTH.key) / ratio,
    key1: hubSide(BORE.out, KEY_OUT, STRENGTH.key),
    drumKeyway: shaftSide(BORE.drum, KEY_DRUM, STRENGTH.drumShaft) / ratio,
    outKeyway: shaftSide(BORE.out, KEY_OUT, STRENGTH.outShaft),
    chainYield: chainAt(CHAIN_YIELD * CHAIN.Fu),
    chainBreak: chainAt(CHAIN.Fu),
    drumShaft: (0.58 * STRENGTH.drumShaft * keyedShaftWt(BORE.drum, KEY_DRUM.b, KEY_DRUM.t1)) / 1000 / ratio,
    outShaft: (0.58 * STRENGTH.outShaft * keyedShaftWt(BORE.out, KEY_OUT.b, KEY_OUT.t1)) / 1000,
  };
}

export function createOverload(d: Drive): StudyDef {
  const f = failureTorques(d);
  const ratio = d.T2 / d.T1;
  const top = Math.max(...Object.values(f));
  const max = Math.ceil((1.08 * top) / 100) * 100;
  const k = (T: number): string => nb(T / d.T1, 1);
  return overloadStudy({
    title: L('Претоварване на предавката', 'Overloading the drive'),
    intro: L(
      `Моментът на малкото колело расте от номиналните ${nb(d.T1, 0)} N·m нагоре – например лентата на транспортьора е заклинена от буца под бордовете или камък е влязъл между лентата и барабана. Всички моменти са на малкото колело; на вала на барабана са ${nb(ratio, 2)} пъти по-големи. Гледай в какъв ред отказват частите.`,
      `The torque at the small sprocket grows from its nominal ${d.T1.toFixed(0)} N·m – as when the conveyor belt is jammed by a lump under its skirts or a stone has got between the belt and the drum. All torques are at the small sprocket; on the drum shaft they are ${ratio.toFixed(2)} times larger. Watch the order in which the parts give way.`,
    ),
    note: L(
      `Веригата не може да приплъзне като ремък – в предавката няма предпазител. Единствената граница е моментът на преобръщане на мотор-редуктора, ${k(f.motor)}·T, но при рязко заклинване инерцията на ротора и на барабана минава през него с удар. Тогава първи се смачкват каналите в главините на колелата (${k(f.hub2)}·T на голямото – то носи двойния момент), после шпонките; веригата се удължава трайно при ${k(f.chainYield)}·T и се къса при ${k(f.chainBreak)}·T. Затова верижните предавки на транспортьори получават срязващ щифт или фрикционен ограничител на момента на едно от колелата, настроен на около 1,5–2·T: той се превърта, преди нещо да се смачка. Удължена от претоварване, веригата се сменя, дори да не е скъсана.`,
      `A chain cannot slip like a belt – there is no fuse in the drive. The only limit is the breakdown torque of the gearmotor, ${k(f.motor)}·T, but a sudden jam lets the inertia of the rotor and of the drum pass it in a blow. Then the keyways in the sprocket hubs are crushed first (${k(f.hub2)}·T on the large one – it carries twice the torque), then the keys; the chain stretches for good at ${k(f.chainYield)}·T and breaks at ${k(f.chainBreak)}·T. That is why the chain drives of conveyors get a shear pin or a friction torque limiter on one of the sprockets, set to about 1.5–2·T: it slips before anything is crushed. Stretched by an overload, a chain is replaced even if it has not broken.`,
    ),
    load: { label: L('Момент на малкото колело T₁', 'Torque at the small sprocket T₁'), unit: 'N·m', nominal: d.T1, max, step: 10, decimals: 0 },
    view: { target: [DRUM.x / 2, DRUM.y / 2, CHAIN_Z - 60], dir: [0.3, 0.35, 1], radius: 480 },
    parts: ['motor', 'gearUnit', 'outShaft', 'key1', 'sprocket1', 'chain', 'sprocket2', 'key2', 'drumShaft'],
    modes: [
      {
        id: 'motor',
        label: L('Мотор-редукторът спира (момент на преобръщане)', 'The gearmotor stalls (breakdown torque)'),
        kind: 'function',
        parts: ['motor', 'gearUnit'],
        at: f.motor,
        formula: `T = ${nb(BREAKDOWN, 1)}·T_N`,
        explain: L(
          `асинхронният двигател не може да даде повече от около ${nb(BREAKDOWN, 1)}·T_N: оборотите падат, токът скача и защитата го изключва. Нататък се стига само с удар от инерцията на ротора и барабана – веригата не приплъзва и го предава целия.`,
          `an induction motor cannot give more than about ${BREAKDOWN.toFixed(1)}·T_N: the speed drops, the current jumps and the protection trips it. Beyond it only a blow from the inertia of the rotor and the drum gets through – the chain does not slip and passes all of it on.`,
        ),
      },
      {
        id: 'hub2',
        label: L('Каналът в главината на голямото колело се смачква', 'The keyway in the hub of the large sprocket is crushed'),
        kind: 'yield',
        parts: ['sprocket2'],
        at: f.hub2,
        formula: 'p = 2·T₂ / (d·(h − t₁)·l) = Re',
        explain: L(
          `голямото колело носи ${nb(ratio, 2)} пъти по-голям момент, а нормализираната му главина е по-мека от шпонката: страната на канала се смачква и колелото получава луфт по вала.`,
          `the large sprocket carries ${ratio.toFixed(2)} times the torque, and its normalised hub is softer than the key: the side of the keyway is crushed and the sprocket gets play on its shaft.`,
        ),
      },
      {
        id: 'hub1',
        label: L('Каналът в главината на малкото колело се смачква', 'The keyway in the hub of the small sprocket is crushed'),
        kind: 'yield',
        parts: ['sprocket1'],
        at: f.hub1,
        formula: 'p = 2·T₁ / (d·(h − t₁)·l) = Re',
        explain: L('и главината на малкото колело поддава.', 'the hub of the small sprocket gives way too.'),
      },
      {
        id: 'key2',
        label: L('Шпонката на барабана се смачква', 'The drum key is crushed'),
        kind: 'yield',
        parts: ['key2'],
        at: f.key2,
        formula: 'p = 2·T₂ / (d·(h − t₁)·l) = Re',
        explain: L('студенотеглената шпонка се смачква по страната към главината.', 'the cold-drawn key is crushed on the side towards the hub.'),
      },
      {
        id: 'drumKeyway',
        label: L('Каналът във вала на барабана се смачква', 'The keyway in the drum shaft is crushed'),
        kind: 'yield',
        parts: ['drumShaft'],
        at: f.drumKeyway,
        formula: 'p = 2·T₂ / (d·t₁·l) = Re',
        explain: L('нормализираният вал на барабана получава разширен канал – за ремонт.', 'the normalised drum shaft gets a widened keyway – to be repaired.'),
      },
      {
        id: 'key1',
        label: L('Шпонката на малкото колело се смачква', 'The key of the small sprocket is crushed'),
        kind: 'yield',
        parts: ['key1'],
        at: f.key1,
        formula: 'p = 2·T₁ / (d·(h − t₁)·l) = Re',
        explain: L('и шпонката на изходящия вал поддава.', 'the key on the output shaft gives way too.'),
      },
      {
        id: 'chainYield',
        label: L('Веригата се удължава трайно', 'The chain stretches for good'),
        kind: 'yield',
        parts: ['chain'],
        at: f.chainYield,
        formula: `F₁ ≈ ${nb(CHAIN_YIELD, 1)}·F_u`,
        explain: L(
          'пластините се провличат около отворите, а щифтовете се огъват: веригата е по-дълга и вече не ляга в гнездата. Сменя се, дори да изглежда цяла.',
          'the plates yield round their holes and the pins bend: the chain is longer and no longer sits in the seats. It is replaced even if it looks whole.',
        ),
      },
      {
        id: 'outKeyway',
        label: L('Каналът в изходящия вал на редуктора се смачква', 'The keyway in the output shaft of the gear unit is crushed'),
        kind: 'yield',
        parts: ['outShaft'],
        at: f.outKeyway,
        formula: 'p = 2·T₁ / (d·t₁·l) = Re',
        explain: L('подобреният вал на редуктора е по-твърд; поддаде ли, редукторът отива в ремонт.', 'the quenched and tempered shaft of the gear unit is harder; once it gives, the gear unit goes for repair.'),
      },
      {
        id: 'drumShaft',
        label: L(`Валът ø${BORE.drum} на барабана се усуква трайно`, `The ø${BORE.drum} drum shaft twists for good`),
        kind: 'yield',
        parts: ['drumShaft'],
        at: f.drumShaft,
        formula: 'τ = T₂ / Wt = 0,58·Re',
        explain: L('валът на барабана – дебел, но нормализиран и с двойния момент.', 'the drum shaft – thick, but normalised and carrying twice the torque.'),
      },
      {
        id: 'chainBreak',
        label: L('Веригата се къса', 'The chain breaks'),
        kind: 'fracture',
        parts: ['chain'],
        at: f.chainBreak,
        formula: `F₁ = F_u = ${nb(CHAIN.Fu / 1000, 1)} kN`,
        explain: L(
          'пластина се скъсва през отвора или щифт се среже: веригата отскача и плющи – затова тя върви винаги в затворен предпазител.',
          'a plate tears through its hole or a pin shears: the chain flies off and lashes – which is why it always runs in a closed guard.',
        ),
      },
      {
        id: 'outShaft',
        label: L(`Изходящият вал ø${BORE.out} се усуква трайно`, `The ø${BORE.out} output shaft twists for good`),
        kind: 'yield',
        parts: ['outShaft'],
        at: f.outShaft,
        formula: 'τ = T₁ / Wt = 0,58·Re',
        explain: L('изходящият вал е последен – далеч над всичко, което мотор-редукторът може да даде.', 'the output shaft is last – far above anything the gearmotor can give.'),
      },
    ],
  });
}
