/**
 * Overload of the jaw coupling: the torque grows from its nominal value – a pump blocked by a stone, a motor started
 * across the line into a stuck impeller – until the parts give way. The spider goes first: past T_Kmax (lowered by
 * the temperature factor St) its legs are crushed and the jaws cut into them. The coupling is fail-safe, though –
 * the jaws then meet metal on metal and still drive, so the steel parts follow in their own order: the keyways in
 * the hubs (normalised C45, softer than the keys), the keys, the keyways in the shafts, the shafts in torsion and
 * last the jaws themselves. Static strengths of the materials named on the parts (approximate, for the order).
 */
import { keyEffectiveLength, keyedShaftWt } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { overloadStudy } from '../common/study';
import { JAW } from './stress';
import { BORE, JAW_H, KEY_MOTOR, KEY_PUMP, RM, type CouplingJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Yield strengths, MPa: hubs and the motor shaft C45+N, the pump shaft 1.4021+QT700, the keys C45+C. */
export const STRENGTH = { hub: 340, motorShaft: 340, pumpShaft: 500, key: 490 };

/** The torques (N·m) at which the parts give way; every load grows in proportion to the torque. */
export function failureTorques(j: CouplingJoint) {
  const T = j.T;
  const lw = (k: { L: number; b: number }): number => keyEffectiveLength(k.L, k.b, 'A');
  /** Pressure on the shaft side of a keyway (depth t1) at the torque T, MPa. */
  const pShaft = (d: number, k: typeof KEY_MOTOR): number => (2 * T * 1000) / (d * k.t1 * lw(k));
  /** Nominal bending at the root of a jaw: a ductile part yields on the nominal section, the notch only tires it. */
  const jawSigma = ((T * 1000) / (3 * RM)) * JAW.arm / ((JAW_H * JAW.thickness ** 2) / 6);
  return {
    /** Past T_Kmax the legs are crushed; the temperature lowers it by St. */
    spider: j.grade.TKmax / j.St,
    hubKeywayB: (T * STRENGTH.hub) / j.keyPumpP,
    hubKeywayA: (T * STRENGTH.hub) / j.keyMotorP,
    keyB: (T * STRENGTH.key) / j.keyPumpP,
    keyA: (T * STRENGTH.key) / j.keyMotorP,
    shaftKeywayB: (T * STRENGTH.pumpShaft) / pShaft(BORE.pump, KEY_PUMP),
    shaftKeywayA: (T * STRENGTH.motorShaft) / pShaft(BORE.motor, KEY_MOTOR),
    pumpShaft: (0.58 * STRENGTH.pumpShaft * keyedShaftWt(BORE.pump, KEY_PUMP.b, KEY_PUMP.t1)) / 1000,
    motorShaft: (0.58 * STRENGTH.motorShaft * keyedShaftWt(BORE.motor, KEY_MOTOR.b, KEY_MOTOR.t1)) / 1000,
    jaws: (T * STRENGTH.hub) / jawSigma,
    jawSigma,
  };
}

export function createOverload(j: CouplingJoint): StudyDef {
  const f = failureTorques(j);
  const top = Math.max(f.spider, f.hubKeywayA, f.hubKeywayB, f.keyA, f.keyB, f.shaftKeywayA, f.shaftKeywayB, f.pumpShaft, f.motorShaft, f.jaws);
  const max = Math.ceil((1.1 * top) / 100) * 100;
  return overloadStudy({
    title: L('Претоварване на съединителя', 'Overloading the coupling'),
    intro: L(
      `Въртящият момент расте от номиналните ${nb(j.T, 1)} N·m нагоре – например камък в помпата или пускане директно в заклинено работно колело. Силата на краката, натискът по шпонките и усукването на валовете растат заедно с него. Гледай в какъв ред отказват частите.`,
      `The torque grows from its nominal ${j.T.toFixed(1)} N·m – as with a stone in the pump or a direct start into a stuck impeller. The force on the legs, the pressure on the keys and the twist of the shafts grow with it. Watch the order in which the parts give way.`,
    ),
    note: f.spider > f.hubKeywayB ? L(
      `Със звезда ${j.cfg.shore} Shore A редът се обръща: тя държи до ${nb(f.spider, 0)} N·m, а каналът в главина B се смачква още при ${nb(f.hubKeywayB, 0)} N·m. По-твърдата звезда носи повече, но вече не е предпазителят на веригата – при удар първо поддава стоманена част, която се сменя трудно. Затова 98 Shore A се избира само когато размерът наистина не стига, и тогава се проверяват шпонките.`,
      `With a ${j.cfg.shore} Shore A spider the order turns round: it holds up to ${f.spider.toFixed(0)} N·m, while the keyway in hub B is crushed already at ${f.hubKeywayB.toFixed(0)} N·m. The harder spider carries more, but it is no longer the fuse of the chain – at a shock a steel part gives way first, and that is hard to replace. So 98 Shore A is chosen only when the size really falls short, and then the keys are checked.`,
    ) : L(
      `Звездата поддава първа: над T_Kmax / St = ${nb(j.grade.TKmax, 0)} / ${nb(j.St, 2)} = ${nb(f.spider, 0)} N·m краката ѝ се смачкват и гърбиците ги срязват. Съединителят е „безопасен при отказ“: гърбиците опират метал в метал и продължават да въртят помпата – без еластичност, с удари, но без да спре изведнъж. Затова звездата се сменя при първия преглед, а не когато вече чука. Стоманата е C45 нормализирана (главините и валът на двигателя), 1.4021 за вала на помпата.`,
      `The spider gives way first: past T_Kmax / St = ${j.grade.TKmax.toFixed(0)} / ${j.St.toFixed(2)} = ${f.spider.toFixed(0)} N·m its legs are crushed and the jaws cut through them. The coupling is fail-safe: the jaws meet metal on metal and keep turning the pump – with no elasticity, with knocks, but without stopping at once. So the spider is changed at the first inspection, not when it already knocks. The steel is normalised C45 (the hubs and the motor shaft) and 1.4021 for the pump shaft.`,
    ),
    load: { label: L('Въртящ момент T', 'Torque T'), unit: 'N·m', nominal: j.T, max, step: 10, decimals: 0 },
    section: true,
    view: { target: [-5, 0, 0], dir: [0.15, 0.4, 1], radius: 85 },
    parts: ['motorShaft', 'keyA', 'hubA', 'spider', 'hubB', 'keyB', 'pumpShaft'],
    modes: [
      {
        id: 'spider',
        label: L('Краката на звездата се смачкват', 'The spider legs are crushed'),
        kind: 'function',
        parts: ['spider'],
        at: f.spider,
        formula: 'T·St = T_Kmax',
        explain: L(
          'полиуретанът се смачква трайно, гърбиците срязват краката и започват да опират метал в метал – съединителят още върти, но вече чука.',
          'the polyurethane is crushed for good, the jaws cut through the legs and begin to meet metal on metal – the coupling still turns, but it knocks.',
        ),
      },
      {
        id: 'hubKeywayB',
        label: L('Каналът в главина B се смачква', 'The keyway in hub B is crushed'),
        kind: 'yield',
        parts: ['hubB'],
        at: f.hubKeywayB,
        formula: 'p = 2·T / (d·(h − t1)·lw) = Re',
        explain: L(
          `нормализираната главина (Re ≈ ${STRENGTH.hub} MPa) е по-мека от шпонката: страната на канала ѝ върху тънкия вал ø${BORE.pump} се смачква първа и главината получава луфт.`,
          `the normalised hub (Re ≈ ${STRENGTH.hub} MPa) is softer than the key: the side of its keyway on the thin ø${BORE.pump} shaft is crushed first and the hub gets play.`,
        ),
      },
      {
        id: 'hubKeywayA',
        label: L('Каналът в главина A се смачква', 'The keyway in hub A is crushed'),
        kind: 'yield',
        parts: ['hubA'],
        at: f.hubKeywayA,
        formula: 'p = 2·T / (d·(h − t1)·lw) = Re',
        explain: L(`на вала ø${BORE.motor} същата шпонка носи по-малко – каналът в главина A издържа повече.`, `on the ø${BORE.motor} shaft the same key carries less – the keyway in hub A holds out longer.`),
      },
      {
        id: 'keyB',
        label: L('Шпонката на помпата се смачква', 'The pump key is crushed'),
        kind: 'yield',
        parts: ['keyB'],
        at: f.keyB,
        formula: 'p = 2·T / (d·(h − t1)·lw) = Re',
        explain: L('страните на шпонката се смачкват, появява се луфт и при всяко потегляне чука.', 'the sides of the key are crushed, play appears and it knocks at every start.'),
      },
      {
        id: 'keyA',
        label: L('Шпонката на двигателя се смачква', 'The motor key is crushed'),
        kind: 'yield',
        parts: ['keyA'],
        at: f.keyA,
        formula: 'p = 2·T / (d·(h − t1)·lw) = Re',
        explain: L('и шпонката на по-дебелия вал поддава.', 'the key of the thicker shaft gives way too.'),
      },
      {
        id: 'shaftKeywayA',
        label: L('Каналът във вала на двигателя се смачква', 'The keyway in the motor shaft is crushed'),
        kind: 'yield',
        parts: ['motorShaft'],
        at: f.shaftKeywayA,
        formula: 'p = 2·T / (d·t1·lw) = Re',
        explain: L('каналът във вала се разширява и вече не държи нова шпонка плътно – валът на двигателя е за ремонт.', 'the keyway in the shaft widens and no longer holds a new key snugly – the motor shaft must be repaired.'),
      },
      {
        id: 'shaftKeywayB',
        label: L('Каналът във вала на помпата се смачква', 'The keyway in the pump shaft is crushed'),
        kind: 'yield',
        parts: ['pumpShaft'],
        at: f.shaftKeywayB,
        formula: 'p = 2·T / (d·t1·lw) = Re',
        explain: L('неръждаемият вал на помпата е по-здрав от главината си – каналът му поддава след нейния.', 'the stainless pump shaft is stronger than its hub – its keyway gives way after the hub’s.'),
      },
      {
        id: 'pumpShaft',
        label: L(`Валът ø${BORE.pump} на помпата се усуква трайно`, `The ø${BORE.pump} pump shaft twists for good`),
        kind: 'yield',
        parts: ['pumpShaft'],
        at: f.pumpShaft,
        formula: 'τ = T / Wt = 0,58·Re',
        explain: L('най-тънкият вал на веригата се усуква пластично при канала.', 'the thinnest shaft of the chain twists plastically at the keyway.'),
      },
      {
        id: 'motorShaft',
        label: L(`Валът ø${BORE.motor} на двигателя се усуква трайно`, `The ø${BORE.motor} motor shaft twists for good`),
        kind: 'yield',
        parts: ['motorShaft'],
        at: f.motorShaft,
        formula: 'τ = T / Wt = 0,58·Re',
        explain: L('и по-дебелият вал се усуква.', 'the thicker shaft twists too.'),
      },
      {
        id: 'jaws',
        label: L('Гърбиците се огъват', 'The jaws bend'),
        kind: 'yield',
        parts: ['hubA', 'hubB'],
        at: f.jaws,
        formula: 'σ = F·a / (h·t²/6) = Re',
        explain: L(
          'късите дебели гърбици са последни: дотогава всичко друго във веригата вече е поддало.',
          'the short thick jaws are last: by then everything else in the chain has already given way.',
        ),
      },
    ],
  });
}
