/**
 * Overload of the V-belt drive: the torque of the motor grows – an impeller blocked by a rag sucked into the inlet,
 * a damper slammed shut while starting – until something gives way. The belts go first, far below everything else:
 * past the grip of the Euler–Eytelwein limit they slip, squeal and burn, but the steel behind them is spared – a
 * V-belt drive is its own slipping clutch. The motor itself cannot give more than its breakdown torque. Only if the
 * belts were tensioned far too hard (or replaced by a toothed belt) would the torque reach the taper bushes, which
 * then slip on their shafts; the keys take the torque only after that, and the steel goes last. All torques are
 * given at the motor shaft (the fan side carries i times more). Static strengths of the materials named on the parts.
 */
import { keyEffectiveLength, keyedShaftWt } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { beltState, bushGrip } from './loads';
import { BELT_Z, BORE, BUSH, FAN, KEY_FAN, KEY_MOTOR, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Yield strengths, MPa: the motor shaft C45+N, the fan shaft C45+QT, the keys C45+C. */
export const STRENGTH = { motorShaft: 340, fanShaft: 430, key: 490 };
/** Breakdown torque of the motor over its rated torque (catalogue of a 7.5 kW four-pole motor). */
export const BREAKDOWN = 2.9;

/** The motor torques (N·m) at which the parts give way. */
export function failureTorques(d: Drive) {
  const s = beltState(d, d.cfg.power, 1);
  const lw = (k: { L: number; b: number }): number => keyEffectiveLength(k.L, k.b, 'A');
  /** Torque on a shaft at which the shaft side of its keyway (depth t1) reaches the stress `limit`, N·m. */
  const keyway = (dia: number, k: typeof KEY_MOTOR, limit: number): number => (limit * dia * k.t1 * lw(k)) / 2000;
  const bush1 = bushGrip(BUSH.screwTorque, BORE.motor).T;
  const bush2 = bushGrip(BUSH.screwTorque, BORE.fan).T / d.i;
  return {
    belts: s.Tgrip,
    motor: BREAKDOWN * d.T1,
    bush2,
    bush1,
    // A key in a taper bush takes the torque only after the bush has slipped.
    fanKeyway: Math.max(bush2, keyway(BORE.fan, KEY_FAN, STRENGTH.fanShaft) / d.i),
    motorKeyway: Math.max(bush1, keyway(BORE.motor, KEY_MOTOR, STRENGTH.motorShaft)),
    fanKey: Math.max(bush2, keyway(BORE.fan, KEY_FAN, STRENGTH.key) / d.i),
    motorKey: Math.max(bush1, keyway(BORE.motor, KEY_MOTOR, STRENGTH.key)),
    fanShaft: (0.58 * STRENGTH.fanShaft * keyedShaftWt(BORE.fan, KEY_FAN.b, KEY_FAN.t1)) / 1000 / d.i,
    motorShaft: (0.58 * STRENGTH.motorShaft * keyedShaftWt(BORE.motor, KEY_MOTOR.b, KEY_MOTOR.t1)) / 1000,
  };
}

export function createOverload(d: Drive): StudyDef {
  const f = failureTorques(d);
  const top = Math.max(...Object.values(f));
  const max = Math.ceil((1.08 * top) / 100) * 100;
  return overloadStudy({
    title: L('Претоварване на предавката', 'Overloading the drive'),
    intro: L(
      `Моментът на двигателя расте от номиналните ${nb(d.T1, 1)} N·m нагоре – например парцал, засмукан във входа на вентилатора, или клапа, затворена рязко при пускане. Всички моменти са на вала на двигателя; на вала на вентилатора са ${nb(d.i, 2)} пъти по-големи. Гледай в какъв ред отказват частите.`,
      `The motor torque grows from its nominal ${d.T1.toFixed(1)} N·m – as with a rag sucked into the fan inlet, or a damper slammed shut at start. All torques are at the motor shaft; on the fan shaft they are ${d.i.toFixed(2)} times larger. Watch the order in which the parts give way.`,
    ),
    note: L(
      `Ремъците приплъзват далеч преди всичко друго – при ${nb(f.belts, 0)} N·m, едва ${nb((100 * f.belts) / d.T1 - 100, 0)} % над номинала, а стоманата издържа десетки пъти повече. Клиноремъчната предавка е сама на себе си предпазен съединител: при задръстване ремъците свирят, загряват и се изтриват, но валовете, шпонките и лагерите остават цели. Затова ремъците не се опъват „за всеки случай“ над T₀ – така предпазителят изчезва, а лагерите и валовете поемат удара. При пускане моментът на двигателя е ${nb(d.Tstart, 0)} N·m – над сцеплението – и докато вентилаторът набере обороти, ремъците за миг приплъзват: краткото изсвирване при пускане е нормално, продължителното – не.`,
      `The belts slip long before anything else – at ${f.belts.toFixed(0)} N·m, only ${((100 * f.belts) / d.T1 - 100).toFixed(0)} % above the nominal, while the steel holds tens of times more. A V-belt drive is its own slipping clutch: when the fan jams, the belts squeal, heat up and wear, but the shafts, the keys and the bearings stay whole. That is why belts are not tensioned above T₀ “just in case” – the fuse is gone, and the bearings and shafts take the shock. At start the motor gives ${d.Tstart.toFixed(0)} N·m – above the grip – and until the fan is up to speed the belts slip for a moment: a short squeal at start is normal, a long one is not.`,
    ),
    load: { label: L('Момент на двигателя T₁', 'Motor torque T₁'), unit: 'N·m', nominal: d.T1, max, step: 10, decimals: 0 },
    view: { target: [FAN.x / 2, FAN.y / 2, BELT_Z - 40], dir: [0.3, 0.35, 1], radius: 360 },
    parts: ['motor', 'motorShaft', 'keyMotor', 'bush1', 'pulley1', 'belts', 'pulley2', 'bush2', 'keyFan', 'fanShaft'],
    modes: [
      {
        id: 'belts',
        label: L('Ремъците приплъзват', 'The belts slip'),
        kind: 'function',
        parts: ['belts'],
        at: f.belts,
        formula: 'F_u = 2·(T − F_c)·(e^(μ′β) − 1)/(e^(μ′β) + 1)',
        explain: L(
          'работната дъга запълва цялата дъга на малката шайба: ремъците се плъзгат по нея, свирят и се нагряват. Вентилаторът забавя, но нищо не се чупи – това е предпазителят на веригата.',
          'the active arc fills the whole arc of the small pulley: the belts slide over it, squeal and heat up. The fan slows down, but nothing breaks – this is the fuse of the chain.',
        ),
      },
      {
        id: 'motor',
        label: L('Двигателят спира (момент на преобръщане)', 'The motor stalls (breakdown torque)'),
        kind: 'function',
        parts: ['motor'],
        at: f.motor,
        formula: `T = ${nb(BREAKDOWN, 1)}·T_N`,
        explain: L(
          `асинхронният двигател не може да даде повече от около ${nb(BREAKDOWN, 1)}·T_N: оборотите падат, токът скача и защитата го изключва. Всичко нататък по веригата може да бъде стигнато само с удар от инерцията на ротора.`,
          `an induction motor cannot give more than about ${BREAKDOWN.toFixed(1)}·T_N: the speed drops, the current jumps and the protection trips it. Everything further along the chain can only be reached by a shock from the inertia of the rotor.`,
        ),
      },
      {
        id: 'bush2',
        label: L('Втулката на вентилатора се превърта', 'The fan bush slips on its shaft'),
        kind: 'function',
        parts: ['bush2'],
        at: f.bush2,
        formula: 'T·i = μ·N·d/2',
        explain: L(
          `конусната втулка държи с триене (${BUSH.screwTorque} N·m на винтовете); на вала на вентилатора моментът е ${nb(d.i, 2)} пъти по-голям, затова тя поддава първа. Оттук нататък целият момент минава през шпонката.`,
          `the taper bush grips by friction (${BUSH.screwTorque} N·m on its screws); on the fan shaft the torque is ${d.i.toFixed(2)} times larger, so it gives way first. From here on the whole torque goes through the key.`,
        ),
      },
      {
        id: 'bush1',
        label: L('Втулката на двигателя се превърта', 'The motor bush slips on its shaft'),
        kind: 'function',
        parts: ['bush1'],
        at: f.bush1,
        formula: 'T = μ·N·d/2',
        explain: L('и втулката на по-малкия момент се превърта; шпонката поема всичко.', 'the bush on the smaller torque slips too; the key takes it all.'),
      },
      {
        id: 'fanKeyway',
        label: L('Каналът във вала на вентилатора се смачква', 'The keyway in the fan shaft is crushed'),
        kind: 'yield',
        parts: ['fanShaft'],
        at: f.fanKeyway,
        formula: 'p = 2·T·i / (d·t1·lw) = Re',
        explain: L(
          `късата шпонка (${KEY_FAN.L} mm, колкото втулката) носи целия момент: страната на канала във вала се смачква и втулката получава луфт.`,
          `the short key (${KEY_FAN.L} mm, as long as the bush) carries the whole torque: the side of the keyway in the shaft is crushed and the bush gets play.`,
        ),
      },
      {
        id: 'fanKey',
        label: L('Шпонката на вентилатора се смачква', 'The fan key is crushed'),
        kind: 'yield',
        parts: ['keyFan'],
        at: f.fanKey,
        formula: 'p = 2·T·i / (d·t1·lw) = Re',
        explain: L('и студенотеглената шпонка се смачква по страните си.', 'the cold-drawn key is crushed along its sides too.'),
      },
      {
        id: 'motorKeyway',
        label: L('Каналът във вала на двигателя се смачква', 'The keyway in the motor shaft is crushed'),
        kind: 'yield',
        parts: ['motorShaft'],
        at: f.motorKeyway,
        formula: 'p = 2·T / (d·t1·lw) = Re',
        explain: L('нормализираният вал на двигателя е по-мек: каналът му се разширява – валът на двигателя е за ремонт.', 'the normalised motor shaft is softer: its keyway widens – the motor shaft must be repaired.'),
      },
      {
        id: 'motorKey',
        label: L('Шпонката на двигателя се смачква', 'The motor key is crushed'),
        kind: 'yield',
        parts: ['keyMotor'],
        at: f.motorKey,
        formula: 'p = 2·T / (d·t1·lw) = Re',
        explain: L('и последната шпонка поддава.', 'the last key gives way too.'),
      },
      {
        id: 'fanShaft',
        label: L(`Валът ø${BORE.fan} на вентилатора се усуква трайно`, `The ø${BORE.fan} fan shaft twists for good`),
        kind: 'yield',
        parts: ['fanShaft'],
        at: f.fanShaft,
        formula: 'τ = T·i / Wt = 0,58·Re',
        explain: L(`и валът на вентилатора – по-дебел и подобрен (C45+QT), макар да носи ${nb(d.i, 2)} пъти повече момент.`, `the fan shaft too – thicker and quenched and tempered (C45+QT), though it carries ${d.i.toFixed(2)} times more torque.`),
      },
      {
        id: 'motorShaft',
        label: L(`Валът ø${BORE.motor} на двигателя се усуква трайно`, `The ø${BORE.motor} motor shaft twists for good`),
        kind: 'yield',
        parts: ['motorShaft'],
        at: f.motorShaft,
        formula: 'τ = T / Wt = 0,58·Re',
        explain: L('валовете са последни – десетки пъти над момента, при който ремъците приплъзват.', 'the shafts are last – tens of times above the torque at which the belts slip.'),
      },
    ],
  });
}
