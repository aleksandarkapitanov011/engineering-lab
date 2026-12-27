/**
 * Overload of the worm gearbox: the torque on the output shaft grows – the driven machine jammed – until something
 * gives way. The keyway in the normalised hub is crushed first, just below the breakdown torque of the motor, at
 * which the motor stalls; beyond it only the inertia of the rotor carries a sudden jam further, multiplied by the
 * ratio. Then the hub key, the bronze teeth bend for good and break, the keyways in the shaft are crushed, and the
 * wheel shaft twists last. All torques are at
 * the output; the worm sees T₂ / (i·η) of them.
 *
 * The strengths are the minimum values of the standards (EN 1982 for the centrifugally cast CuSn12Ni2: Rp0,2 180 MPa,
 * Rm 300 MPa; EN 10083 for the steels); the root stress of the bronze teeth follows DIN 3996 with estimated factors.
 */
import { keyEffectiveLength, keyedShaftWt } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { BREAKDOWN } from './loads';
import { HUB, HUB_KEY, OUT_KEY, WHEEL_SHAFT, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Yield and tensile strengths, MPa: the bronze rim, the hub C45+N, the wheel shaft 42CrMo4+QT, the keys C45+C. */
export const STRENGTH = { bronzeRp: 180, bronzeRm: 300, hub: 340, shaft: 650, key: 490 };
/** Root shear of the bronze teeth after DIN 3996: τ_F = F_t2 / (b₂·m)·Y_ε·Y_F, Y_ε·Y_F ≈ 0.75 (estimated). */
export const ROOT_FACTOR = 0.75;

const D_OUT = WHEEL_SHAFT[WHEEL_SHAFT.length - 1][2];

/** The output torques (N·m) at which the parts give way. */
export function failureTorques(d: WormDrive) {
  const P = d.pair;
  const lw = (k: { L: number; b: number }): number => keyEffectiveLength(k.L, k.b, 'A');
  // A side of a keyway reaches `limit`: in the hub (h − t1 bears) or in the shaft (t1).
  const hubSide = (dia: number, k: typeof HUB_KEY | typeof OUT_KEY, limit: number): number => (limit * dia * (k.h - k.t1) * lw(k)) / 2000;
  const shaftSide = (dia: number, k: typeof HUB_KEY | typeof OUT_KEY, limit: number): number => (limit * dia * k.t1 * lw(k)) / 2000;
  // The bronze teeth: the circumferential force at which the root shear reaches τ.
  const teethAt = (tau: number): number => ((tau * P.b2 * P.m) / ROOT_FACTOR) * (P.d2 / 2000);
  return {
    motor: BREAKDOWN * d.T2,
    hubKeyway: hubSide(HUB.bore, HUB_KEY, STRENGTH.hub),
    hubKey: hubSide(HUB.bore, HUB_KEY, STRENGTH.key),
    teethYield: teethAt(0.58 * STRENGTH.bronzeRp),
    shaftKeyway: shaftSide(HUB.bore, HUB_KEY, STRENGTH.shaft),
    outKeyway: shaftSide(D_OUT, OUT_KEY, STRENGTH.shaft),
    teethBreak: teethAt(0.6 * STRENGTH.bronzeRm),
    shaft: (0.58 * STRENGTH.shaft * keyedShaftWt(D_OUT, OUT_KEY.b, OUT_KEY.t1)) / 1000,
  };
}

export function createOverload(d: WormDrive): StudyDef {
  const f = failureTorques(d);
  const top = Math.max(...Object.values(f));
  const max = Math.ceil((1.08 * top) / 100) * 100;
  const k = (T: number): string => nb(T / d.T2, 1);
  return overloadStudy({
    title: L('Претоварване на редуктора', 'Overloading the gearbox'),
    intro: L(
      `Моментът на изходящия вал расте от номиналните ${nb(d.T2, 0)} N·m нагоре – задвижваната машина е заклинена. Червякът вижда T₂ / (i·η) от него, затова всичко по пътя на мощността след зацепването носи пълния момент. Плъзгачът показва кое поддава първо и с какво.`,
      `The torque on the output shaft grows from its nominal ${d.T2.toFixed(0)} N·m – the driven machine is jammed. The worm sees T₂ / (i·η) of it, so everything on the path of the power after the mesh carries the full torque. The slider shows what gives way first, and how.`,
    ),
    note: L(
      `Двигателят спира при ${k(f.motor)}·T₂ – асинхронният двигател не може да даде повече. Каналът в нормализираната главина обаче се смачква още при ${k(f.hubKeyway)}·T₂, малко преди това: главината е слабото място, а не бронзът. При внезапно заклинване роторът спира за миг и моментът от инерцията му, умножен по ${d.pair.i}, минава отвъд момента на преобръщане – затова на изхода на червячните редуктори често стои фрикционен ограничител на момента. Бронзовите зъби поддават при ${k(f.teethYield)}·T₂, преди стоманения вал. Якостите са минималните по стандартите; напрежението в основата на зъба е по DIN 3996 с оценени коефициенти. Призонните болтове на венеца (8 × M8) биха срязали едва при около ${nb((8 * 0.58 * 640 * Math.PI * 16 * HUB.boltR) / 1e6, 0)}·10³ N·m.`,
      `The motor stalls at ${k(f.motor).replace(',', '.')}·T₂ – an induction motor cannot give more. The keyway in the normalised hub, though, is crushed already at ${k(f.hubKeyway).replace(',', '.')}·T₂, just before that: the hub is the weak spot, not the bronze. In a sudden jam the rotor stops in an instant, and the torque of its inertia, multiplied by ${d.pair.i}, goes past the breakdown torque – which is why worm gearboxes often get a friction torque limiter at the output. The bronze teeth give way at ${k(f.teethYield).replace(',', '.')}·T₂, before the steel shaft. The strengths are the minimum values of the standards; the root stress of the teeth follows DIN 3996 with estimated factors. The fitted bolts of the rim (8 × M8) would shear only at about ${((8 * 0.58 * 640 * Math.PI * 16 * HUB.boltR) / 1e6).toFixed(0)}·10³ N·m.`,
    ),
    load: { label: L('Момент на изходящия вал T₂', 'Torque on the output shaft T₂'), unit: 'N·m', nominal: d.T2, max, step: 20, decimals: 0 },
    view: { target: [-40, 60, 0], dir: [0.6, 0.45, 1], radius: 330 },
    parts: ['motor', 'worm', 'rim', 'hub', 'hubKey', 'wheelShaft'],
    modes: [
      {
        id: 'motor',
        label: L('Двигателят спира (момент на преобръщане)', 'The motor stalls (breakdown torque)'),
        kind: 'function',
        parts: ['motor'],
        at: f.motor,
        formula: `T₂ = ${nb(BREAKDOWN, 1)}·T₂N`,
        explain: L(
          `асинхронният двигател не може да даде повече от около ${nb(BREAKDOWN, 1)}·T_N: оборотите падат, токът скача и защитата го изключва. Отвъд това стига само ударът от инерцията на ротора, умножена по предавателното число.`,
          `an induction motor cannot give more than about ${BREAKDOWN.toFixed(1)}·T_N: the speed drops, the current jumps and the protection trips it. Beyond it only a blow from the inertia of the rotor gets, multiplied by the ratio.`,
        ),
      },
      {
        id: 'hubKeyway',
        label: L('Каналът в главината се смачква', 'The keyway in the hub is crushed'),
        kind: 'yield',
        parts: ['hub'],
        at: f.hubKeyway,
        formula: 'p = 2·T₂ / (d·(h − t₁)·l) = Re',
        explain: L(
          'нормализираната главина е по-мека от шпонката: страната на канала се смачква и колелото получава хлабина на вала – още преди двигателят да спре. Главина от подобрена стомана или по-дълга шпонка би я преместила над момента на преобръщане.',
          'the normalised hub is softer than the key: the side of the keyway is crushed and the wheel gets play on its shaft – before the motor even stalls. A hub of quenched and tempered steel or a longer key would move it above the breakdown torque.',
        ),
      },
      {
        id: 'hubKey',
        label: L('Шпонката на главината се смачква', 'The hub key is crushed'),
        kind: 'yield',
        parts: ['hubKey'],
        at: f.hubKey,
        formula: 'p = 2·T₂ / (d·(h − t₁)·l) = Re',
        explain: L('студенотеглената шпонка се смачква по страната към главината.', 'the cold-drawn key is crushed on the side towards the hub.'),
      },
      {
        id: 'teethYield',
        label: L('Бронзовите зъби се огъват трайно', 'The bronze teeth bend for good'),
        kind: 'yield',
        parts: ['rim'],
        at: f.teethYield,
        formula: 'τ_F = F_t2/(b₂·m)·Y_ε·Y_F = 0,58·Rp0,2',
        explain: L(
          'зъбите на венеца се провличат в основата си: стъпката им се променя, червякът тропа по тях и венецът се сменя.',
          'the teeth of the rim yield at their roots: their pitch changes, the worm knocks on them and the rim is replaced.',
        ),
      },
      {
        id: 'shaftKeyway',
        label: L('Каналът във вала под главината се смачква', 'The keyway in the shaft under the hub is crushed'),
        kind: 'yield',
        parts: ['wheelShaft'],
        at: f.shaftKeyway,
        formula: 'p = 2·T₂ / (d·t₁·l) = Re',
        explain: L('подобреният вал е по-твърд от главината; поддаде ли и той, валът отива за ремонт.', 'the quenched and tempered shaft is harder than the hub; if it gives way too, the shaft goes for repair.'),
      },
      {
        id: 'outKeyway',
        label: L('Каналът на изходящия край се смачква', 'The keyway of the output end is crushed'),
        kind: 'yield',
        parts: ['wheelShaft'],
        at: f.outKeyway,
        formula: 'p = 2·T₂ / (d·t₁·l) = Re',
        explain: L('каналът на изходящия край ø50 се разширява – съединителят получава хлабина.', 'the keyway of the ø50 output end widens – the coupling gets play.'),
      },
      {
        id: 'teethBreak',
        label: L('Бронзовите зъби се чупят', 'The bronze teeth break'),
        kind: 'fracture',
        parts: ['rim'],
        at: f.teethBreak,
        formula: 'τ_F = 0,6·Rm',
        explain: L(
          'зъбите в зацепването се отчупват: колелото вече не държи – а при самозадържащ редуктор, който държи товар, товарът пада. Затова там винаги има спирачка.',
          'the teeth in the mesh break off: the wheel no longer holds – and in a self-locking gearbox holding a load, the load falls. That is why there is always a brake there.',
        ),
      },
      {
        id: 'shaft',
        label: L(`Изходящият вал ø${D_OUT} се усуква трайно`, `The ø${D_OUT} output shaft twists for good`),
        kind: 'yield',
        parts: ['wheelShaft'],
        at: f.shaft,
        formula: 'τ = T₂ / Wt = 0,58·Re',
        explain: L('валът е последен – далеч над всичко, което двигателят може да даде.', 'the shaft is last – far above anything the motor can give.'),
      },
    ],
  });
}
