/**
 * Notebook pages of the shaft on two bearings: the loads (the tooth force, the reactions and the torque), the
 * bending moment diagram as the gear moves along the span, the equivalent stress against the diameter, the critical
 * speed, what gives way first and the fatigue of the gear seat. The figures are drawn with the shaft itself
 * (theoryFigs.ts, common/studyFigs.ts); every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { BEAM, D_MIN, DEFLECTION, DEFLECTION_ADM, F, GEAR_D, RPM, SIGMA_ADM, SIGMA_V, TOOTH, TORQUE, analyse, DEFAULT_CONFIG, POWER_KW } from './params';
import { failureTorques } from './overload';
import { BETA_KEYWAY, C45, SHAFT_K, SHAFT_ND, seatFatigue } from './fatigue';
import { ladderFig, wohlerFig } from '../common/studyFigs';
import { criticalFig, loadsFig, momentFig, stressFig } from './theoryFigs';
import { gearShaft } from './index';
import { cyclesText } from '../common/study';

const L = (bg: string, en: string): LText => ({ bg, en });
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';

// ------------------------------------------------------------------ Overload and fatigue

const J = analyse(DEFAULT_CONFIG);
const FT = failureTorques(J);
/** The seat under the gear at the model's power (turned, Rz 16) and at 75 kW with a rough surface (Rz 63). */
const SEAT = seatFatigue(J, POWER_KW, 16);
const HARD = seatFatigue(J, 75, 63);
const HARD_HOURS = HARD.N / RPM / 60;
const LADDER_MAX = Math.ceil((FT.tooth * 1.15) / 50) * 50;

const overloadPage = ladderFig({
  model: () => gearShaft,
  name: 'T',
  rungs: [
    { label: L('Шпонките се смачкват', 'The keys crush'), at: FT.keys, kind: 'function' },
    { label: L('Каналите се смачкват', 'The keyways crush'), at: FT.keyways, kind: 'function' },
    { label: L('Лагерът се вдлъбва (C0)', 'The bearing dents (C0)'), at: FT.bearing, kind: 'function' },
    { label: L('Краят на вала се провлачва', 'The shaft end yields'), at: FT.endYield, kind: 'yield' },
    { label: L('Зъбът се чупи', 'A tooth breaks'), at: FT.tooth, kind: 'fracture' },
    { label: L('Седлото се провлачва', 'The seat yields'), at: FT.seatYield, kind: 'yield' },
  ],
  nominal: TORQUE,
  max: LADDER_MAX,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

const fatiguePage = wohlerFig({
  model: () => gearShaft,
  stress: { power: POWER_KW, KA: 1 },
  parts: ['shaft'],
  rpm: 20,
  curves: [
    { label: L('гладък образец', 'smooth specimen'), sigmaD: C45.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#8a96a3', dashed: true },
    { label: L('седло, струговано', 'seat, turned'), sigmaD: SEAT.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: BLUE },
    { label: L('седло, грубо, 75 kW', 'seat, rough, 75 kW'), sigmaD: HARD.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#d24a3a' },
  ],
  spots: [
    { label: L(`${fmt(POWER_KW, 1)} kW`, `${fmt(POWER_KW, 1)} kW`), sigmaA: SEAT.sigmaA, color: GREEN, curve: 1 },
    { label: L('75 kW', '75 kW'), sigmaA: HARD.sigmaA, color: '#d24a3a', curve: 2 },
  ],
  caption: L('каналът, размерът и грапавината свалят кривата', 'the keyway, the size and the roughness lower the curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'loads',
    title: L('Какво носи валът', 'What a shaft carries'),
    sentences: [
      L(`Моментът **T = ${fmt(TORQUE, 1)} N·m** влиза от съединителя и излиза през колелото – между тях валът се ==усуква==.`, `The torque **T = ${fmt(TORQUE, 1)} N·m** comes in at the coupling and goes out through the gear – between them the shaft ==twists==.`),
      L(`Зъбите на колелото ø${GEAR_D} получават сила Ft = 2·T/d = ${fmt(TOOTH.Ft, 0)} N и радиална Fr = ${fmt(TOOTH.Fr, 0)} N.`, `The teeth of the ø${GEAR_D} gear get a force Ft = 2·T/d = ${fmt(TOOTH.Ft, 0)} N and a radial Fr = ${fmt(TOOTH.Fr, 0)} N.`),
      L(`Заедно те дават **F = ${fmt(F, 0)} N**, която ==огъва== вала между лагерите.`, `Together they make **F = ${fmt(F, 0)} N**, which ==bends== the shaft between the bearings.`),
      L(`Лагерите я делят обратно на разстоянията: по-близкият A носи ${fmt(BEAM.RA, 0)} N, B – само ${fmt(BEAM.RB, 0)} N.`, `The bearings share it inversely to their distances: the nearer A carries ${fmt(BEAM.RA, 0)} N, B only ${fmt(BEAM.RB, 0)} N.`),
    ],
    annotations: {
      caption: L('фиг. 1 – валът като греда на две опори', 'fig. 1 – the shaft as a beam on two supports'),
      formulaNote: L('a + b = L; RA + RB = F', 'a + b = L; RA + RB = F'),
      sticky: L('Ос само се огъва, **валът** се огъва и усуква.', 'An axle only bends, a **shaft** bends and twists.'),
    },
    formula: 'R<sub>A</sub> = F · b / L,  R<sub>B</sub> = F · a / L',
    illustration: loadsFig,
  },
  {
    id: 'moment',
    title: L('Огъващ момент по дължината', 'Bending moment along the shaft'),
    sentences: [
      L('В лагерите огъващият момент е нула; към силата расте ==линейно== и е най-голям под нея.', 'At the bearings the bending moment is zero; towards the force it grows ==linearly== and is largest under it.'),
      L(`В модела M = F·a·b/L = **${fmt(BEAM.Mmax, 1)} N·m** под колелото.`, `In the model M = F·a·b/L = **${fmt(BEAM.Mmax, 1)} N·m** under the gear.`),
      L('Колкото по-близо до лагер е колелото, толкова по-малък е моментът – най-лошо е по средата: F·L/4.', 'The nearer the gear is to a bearing, the smaller the moment – the worst is in the middle: F·L/4.'),
      L('Затова колелата се слагат __близо до лагерите__, а лагерите – близо едно до друго.', 'That is why gears are put __close to the bearings__, and the bearings close together.'),
    ],
    annotations: {
      caption: L('фиг. 2 – диаграмата на момента следва силата', 'fig. 2 – the moment diagram follows the force'),
      formulaNote: L('M в N·mm, когато F е в N, а a, b, L в mm', 'M in N·mm when F is in N and a, b, L in mm'),
    },
    formula: 'M<sub>max</sub> = F · a · b / L',
    illustration: momentFig,
  },
  {
    id: 'stress',
    title: L('Огъване и усукване заедно', 'Bending and torsion together'),
    sentences: [
      L('Огъването дава σ = 32·M/(π·d³), усукването τ = 16·T/(π·d³); заедно – ==еквивалентно напрежение== σv = √(σ² + 3τ²).', 'Bending gives σ = 32·M/(π·d³), torsion τ = 16·T/(π·d³); together – an ==equivalent stress== σv = √(σ² + 3τ²).'),
      L(`Напрежението пада с **куба** на диаметъра: валът ø${fmt(D_MIN, 1)} би стигнал допустимите ${SIGMA_ADM} MPa.`, `The stress drops with the **cube** of the diameter: a ø${fmt(D_MIN, 1)} shaft would reach the allowed ${SIGMA_ADM} MPa.`),
      L(`Под колелото валът е ø40 и работи само при ${fmt(SIGMA_V, 1)} MPa – диаметрите идват от лагерите и рамото.`, `Under the gear the shaft is ø40 and works at only ${fmt(SIGMA_V, 1)} MPa – the diameters come from the bearings and the collar.`),
      L('Допустимото напрежение е ниско, защото покрива __умората__ и концентрацията при рамото и канала.', 'The allowed stress is low because it covers __fatigue__ and the stress raisers at the collar and the keyway.'),
    ],
    annotations: {
      caption: L('фиг. 3 – еквивалентно напрежение под колелото според диаметъра', 'fig. 3 – the equivalent stress under the gear against the diameter'),
      warning: L('Рамо с остър ъгъл удвоява напрежението – закръгление **r ≥ 1 mm**.', 'A sharp-cornered shoulder doubles the stress – a fillet **r ≥ 1 mm**.'),
    },
    formula: 'd ≥ ∛(32 · √(M² + 0,75·T²) / (π · σ<sub>adm</sub>))',
    illustration: stressFig,
  },
  {
    id: 'critical',
    title: L('Коравина и критични обороти', 'Stiffness and critical speed'),
    sentences: [
      L(`Валът провисва под колелото само с **${fmt(DEFLECTION * 1000, 1)} µm** – допустимите за зацепването са ${fmt(DEFLECTION_ADM * 1000, 0)} µm.`, `The shaft sags under the gear by only **${fmt(DEFLECTION * 1000, 1)} µm** – the mesh allows ${fmt(DEFLECTION_ADM * 1000, 0)} µm.`),
      L('Всеки вал с маса е пружина: при ==критичните обороти== той резонира и провисването расте без граница.', 'Every shaft with a mass is a spring: at the ==critical speed== it resonates and the sag grows without limit.'),
      L('Критичните обороти идват от провисването под собственото тегло: колкото по-мек е валът, толкова по-ниски са.', 'The critical speed follows from the sag under the own weight: the softer the shaft, the lower it is.'),
      L(`Моделът е къс и дебел – работи при ${RPM} min⁻¹, далеч под критичните. Дълги тънки валове (вентилатори) трябва да се проверяват.`, `The model is short and thick – it runs at ${RPM} min⁻¹, far below the critical speed. Long thin shafts (fans) must be checked.`),
    ],
    annotations: {
      caption: L('фиг. 4 – провисване при въртене спрямо n / n_cr', 'fig. 4 – sag while turning against n / n_cr'),
      formulaNote: L('g = 9810 mm/s², y в mm → n в min⁻¹', 'g = 9810 mm/s², y in mm → n in min⁻¹'),
      sticky: L('Работи се **под 0,75** или **над 1,3** от критичните – през резонанса се минава бързо.', 'Run **below 0.75** or **above 1.3** of the critical speed – pass through resonance quickly.'),
    },
    formula: 'n<sub>cr</sub> = (30/π) · √(g / y)',
    illustration: criticalFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(TORQUE, 1)} N·m. Първи отказват ==шпонките== – при ${fmt(FT.keys, 0)} N·m, над ${fmt(Math.floor(FT.keys / TORQUE), 0)} пъти повече.`, `The nominal torque is ${fmt(TORQUE, 1)} N·m. The ==keys== give way first – at ${fmt(FT.keys, 0)} N·m, over ${fmt(Math.floor(FT.keys / TORQUE), 0)} times as much.`),
      L(`Следват каналите (${fmt(FT.keyways, 0)}), лагерът – статичната му товароносимост C0 (${fmt(FT.bearing, 0)}), краят на вала (${fmt(FT.endYield, 0)}) и зъбът (${fmt(FT.tooth, 0)} N·m).`, `Then the keyways (${fmt(FT.keyways, 0)}), the bearing – its static load rating C0 (${fmt(FT.bearing, 0)}), the shaft end (${fmt(FT.endYield, 0)}) and the tooth (${fmt(FT.tooth, 0)} N·m).`),
      L(`Седлото под колелото издържа до ${fmt(FT.seatYield, 0)} N·m: валът е оразмерен за **коравина**, не за якост.`, `The seat under the gear holds up to ${fmt(FT.seatYield, 0)} N·m: the shaft is sized for **stiffness**, not for strength.`),
      L('Слабото звено е евтиното и лесно сменяемо: __шпонката__.', 'The weak link is the cheap one that is easy to replace: __the key__.'),
    ],
    annotations: {
      caption: L('фиг. 5 – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. 5 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('резерв до всеки отказ', 'the reserve to each failure'),
      sticky: L('Инструментът **Претоварване** в Модел оцветява частите в 3D.', 'The **Overload** tool in Model colours the parts in 3D.'),
    },
    formula: 'S = T<sub>fail</sub> / T<sub>nom</sub>',
    illustration: overloadPage,
  },
  {
    id: 'fatigue',
    title: L('Умората на седлото', 'Fatigue of the seat'),
    sentences: [
      L('Огъването под колелото стои, валът се върти през него: всяка точка минава ==от опън в натиск== веднъж на оборот.', 'The bending under the gear stands still and the shaft turns through it: every point goes ==from tension to compression== once a turn.'),
      L(`Гладкият образец от C45 издържа σbW = ${C45.sigmaBW} MPa. Каналът (βk = ${fmt(BETA_KEYWAY, 2)}), ø${fmt(J.cfg.d, 0)} и грапавината го свалят до σD ≈ ${fmt(SEAT.sigmaD, 0)} MPa.`, `A smooth C45 specimen withstands σbW = ${C45.sigmaBW} MPa. The keyway (βk = ${fmt(BETA_KEYWAY, 2)}), ø${fmt(J.cfg.d, 0)} and the roughness bring it down to σD ≈ ${fmt(SEAT.sigmaD, 0)} MPa.`),
      L(`При ${fmt(POWER_KW, 1)} kW σa = ${fmt(SEAT.sigmaA, 1)} MPa – S = ${fmt(SEAT.S, 1)}: коравият вал живее **вечно**.`, `At ${fmt(POWER_KW, 1)} kW σa = ${fmt(SEAT.sigmaA, 1)} MPa – S = ${fmt(SEAT.S, 1)}: the stiff shaft lasts **for ever**.`),
      L(`При 75 kW и грубо струговане седлото се чупи след ${lt(cyclesText(HARD.N))} оборота – __около ${fmt(Math.round(HARD_HOURS), 0)} часа__.`, `At 75 kW with a rough surface the seat breaks after ${lt(cyclesText(HARD.N))} turns – __about ${fmt(Math.round(HARD_HOURS), 0)} hours__.`),
    ],
    annotations: {
      caption: L('фиг. 6 – пунктир: гладкият образец, плътно: седлото с канал', 'fig. 6 – dashed: the smooth specimen, solid: the seat with its keyway'),
      formulaNote: L('DIN 743: концентратор, размер, повърхност', 'DIN 743: notch, size, surface'),
      warning: L('Шлифоването на седлото вдига трайната якост – грапавината я сваля.', 'Grinding the seat raises the endurance limit – roughness lowers it.'),
    },
    formula: 'σ<sub>D</sub> = σ<sub>bW</sub> / (β<sub>k</sub>/K<sub>2</sub> + 1/K<sub>F</sub> − 1)',
    illustration: fatiguePage,
  },
];
