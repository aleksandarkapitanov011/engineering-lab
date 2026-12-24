/**
 * Notebook pages of the bearing arrangement: the loads of the overhung pinion on the two bearings, the equivalent
 * load of the ball bearing as the axial force grows, the life of the two bearings against the load, the locating
 * and the floating bearing when the shaft warms up, what gives way first, the reliability and the fatigue of the
 * shaft. The figures are drawn with the arrangement itself (theoryFigs.ts, common/studyFigs.ts); every number comes
 * from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { reliabilityFactor } from '../../core/engineering';
import { fmt, lt } from '../../i18n';
import { cyclesText } from '../common/study';
import { ladderFig, wohlerFig } from '../common/studyFigs';
import { equivalentFig, floatFig, lifeFig, loadsFig, reliabilityFig } from './theoryFigs';
import { bearingUnit } from './index';
import { BETA_SHOULDER, C45, SHAFT_K, SHAFT_ND, fatigueOf } from './fatigue';
import { failureTorques } from './overload';
import { BEARING_B, DELTA_T, J0, LIFE_TARGET, OVERHANG, PINION, POWER_KW, RPM, analyse, DEFAULT_CONFIG } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const RED = '#d24a3a';

/** Bearing B as a second ball bearing 6208 instead of the roller bearing: the case the lesson warns about. */
const BALL_B = analyse({ ...DEFAULT_CONFIG, bearingB: 'ball' });

// ------------------------------------------------------------------ 5. Overload, reliability and fatigue

const FT = failureTorques(J0);
const LADDER_MAX = Math.ceil((FT.tooth * 1.12) / 50) * 50;
const MODEL = fatigueOf(J0, J0.cfg.power, 90);
const SURE = fatigueOf(J0, J0.cfg.power, 99);
const HARD = fatigueOf(J0, 5 * J0.cfg.power, 90);
const HARD_HOURS = HARD.step.N / RPM / 60;
/** Lives to the hundred, thousands grouped. */
const h100 = (h: number): string => fmt(Math.round(h / 100) * 100);

const overloadPage = ladderFig({
  model: () => bearingUnit,
  name: 'T',
  rungs: [
    { label: L('Шпонките се смачкват', 'The keys crush'), at: FT.keys, kind: 'yield' },
    { label: L('Каналите се смачкват', 'The keyways crush'), at: FT.keyways, kind: 'yield' },
    { label: L('Стъпалото зад B се провлачва', 'The step behind B yields'), at: FT.stepYield, kind: 'yield' },
    { label: L('Лагер A се вдлъбва (C0)', 'Bearing A dents (C0)'), at: FT.bearingA, kind: 'function' },
    { label: L('Лагер B се вдлъбва (C0)', 'Bearing B dents (C0)'), at: FT.bearingB, kind: 'function' },
    { label: L('Краят ø30 се усуква', 'The ø30 end twists'), at: FT.endYield, kind: 'yield' },
    { label: L('Зъбът се чупи', 'A tooth breaks'), at: FT.tooth, kind: 'fracture' },
  ],
  nominal: J0.T,
  max: LADDER_MAX,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

/** The life that R per cent of the bearings reach, as R sweeps from 90 to 99 % and back. */
const fatiguePage = wohlerFig({
  model: () => bearingUnit,
  stress: { power: POWER_KW, KA: 1 },
  parts: ['shaft'],
  rpm: 20,
  curves: [
    { label: L('гладък образец', 'smooth specimen'), sigmaD: C45.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#8a96a3', dashed: true },
    { label: L('стъпалото зад B', 'the step behind B'), sigmaD: MODEL.step.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: BLUE },
  ],
  spots: [
    { label: L(`${fmt(J0.cfg.power)} kW`, `${fmt(J0.cfg.power)} kW`), sigmaA: MODEL.step.sigmaA, color: GREEN, curve: 1 },
    { label: L(`${fmt(5 * J0.cfg.power)} kW`, `${fmt(5 * J0.cfg.power)} kW`), sigmaA: HARD.step.sigmaA, color: RED, curve: 1 },
  ],
  caption: L('рамото, размерът и струговането свалят кривата', 'the shoulder, the size and the turning lower the curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'loads',
    title: L('Какво носят лагерите', 'What the bearings carry'),
    sentences: [
      L(`Косите зъби на колелото дават три сили: Ft = ${fmt(J0.Ft, 0)} N, Fr = ${fmt(J0.Fr, 0)} N и ==осова== Fa = Ft·tan ${PINION.beta}° = ${fmt(J0.Fa, 0)} N.`, `The helical teeth give three forces: Ft = ${fmt(J0.Ft, 0)} N, Fr = ${fmt(J0.Fr, 0)} N and an ==axial== Fa = Ft·tan ${PINION.beta}° = ${fmt(J0.Fa, 0)} N.`),
      L(`Колелото е на конзола, ${OVERHANG} mm зад лагер B. Затова B носи **${fmt(J0.RB, 0)} N** – повече от цялата сила на зъбите ${fmt(J0.F, 0)} N.`, `The pinion is overhung, ${OVERHANG} mm beyond bearing B. That is why B carries **${fmt(J0.RB, 0)} N** – more than the whole tooth force of ${fmt(J0.F, 0)} N.`),
      L(`Лагер A е ==дърпан на обратно== с ${fmt(J0.RA, 0)} N: валът е лост, който се върти около B.`, `Bearing A is ==pulled the other way== with ${fmt(J0.RA, 0)} N: the shaft is a lever turning about B.`),
      L('Осовата сила отива __само в неподвижния лагер A__ – плаващият B не може да я поеме.', 'The axial force goes __only into the locating bearing A__ – the floating B cannot take it.'),
    ],
    annotations: {
      caption: L('фиг. 1 – вал с колело на конзола', 'fig. 1 – a shaft with an overhung pinion'),
      formulaNote: L('RB − RA = F', 'RB − RA = F'),
      sticky: L('Конзолата е **лост**: колкото е по-дълга, толкова повече товари лагерите.', 'An overhang is a **lever**: the longer it is, the more it loads the bearings.'),
    },
    formula: 'R<sub>B</sub> = F · (L + c) / L,  R<sub>A</sub> = F · c / L',
    illustration: loadsFig,
  },
  {
    id: 'equivalent',
    title: L('Еквивалентен товар', 'Equivalent load'),
    sentences: [
      L('Животът на лагера е изчислен за чисто радиален товар. Радиалната и осовата сила се сливат в един ==еквивалентен товар== P.', 'Bearing life is rated for a purely radial load. The radial and the axial force are merged into one ==equivalent load== P.'),
      L(`Докато Fa/Fr ≤ e (тук e = ${fmt(J0.A.e, 2)}), осовата сила не се брои: P = Fr.`, `While Fa/Fr ≤ e (here e = ${fmt(J0.A.e, 2)}), the axial force does not count: P = Fr.`),
      L(`Над това P = 0,56·Fr + Y·Fa. При лагер A Fa/Fr = ${fmt(J0.Fa / J0.RA, 2)} и **P = ${fmt(J0.A.P, 0)} N** – с ${fmt((J0.A.P / J0.RA - 1) * 100, 0)} % повече от Fr.`, `Above it P = 0.56·Fr + Y·Fa. At bearing A Fa/Fr = ${fmt(J0.Fa / J0.RA, 2)} and **P = ${fmt(J0.A.P, 0)} N** – ${fmt((J0.A.P / J0.RA - 1) * 100, 0)} % more than Fr.`),
      L('Y и e идват от таблицата на ISO 281 според Fa/C0: колкото по-малък е лагерът, толкова по-силно му действа осовата сила.', 'Y and e come from the ISO 281 table by Fa/C0: the smaller the bearing, the harder the axial force hits it.'),
    ],
    annotations: {
      caption: L('фиг. 2 – P на лагер A, докато осовата сила расте', 'fig. 2 – P of bearing A as the axial force grows'),
      formulaNote: L('X = 1, Y = 0 при Fa/Fr ≤ e; иначе X = 0,56', 'X = 1, Y = 0 for Fa/Fr ≤ e; else X = 0.56'),
    },
    formula: 'P = X · F<sub>r</sub> + Y · F<sub>a</sub>',
    illustration: equivalentFig,
  },
  {
    id: 'life',
    title: L('Живот на лагера', 'Bearing life'),
    sentences: [
      L('Лагерът не се чупи изведнъж: пътеките му се ==изронват от умора==. L10 е животът, който 90 % от еднаквите лагери надживяват.', 'A bearing does not break at once: its raceways ==flake from fatigue==. L10 is the life that 90 % of identical bearings outlive.'),
      L(`Животът пада с **куба** на товара при сачмите (p = 3): два пъти по-голям товар – осем пъти по-кратък живот.`, `The life falls with the **cube** of the load for balls (p = 3): twice the load – an eighth of the life.`),
      L(`При ${RPM} min⁻¹: лагер A – ${fmt(Math.round(J0.A.L10h / 100) * 100)} h, ролковият B – ${fmt(Math.round(J0.B.L10h / 100) * 100)} h. И двата са над целта ${fmt(LIFE_TARGET)} h.`, `At ${RPM} min⁻¹: bearing A – ${fmt(Math.round(J0.A.L10h / 100) * 100)} h, the roller bearing B – ${fmt(Math.round(J0.B.L10h / 100) * 100)} h. Both are above the target of ${fmt(LIFE_TARGET)} h.`),
      L(`Сачмен 6208 на място B би живял само __${fmt(Math.round(BALL_B.B.L10h / 100) * 100)} h__: ролките се допират по линия и носят почти двойно повече.`, `A 6208 ball bearing at B would last only __${fmt(Math.round(BALL_B.B.L10h / 100) * 100)} h__: rollers touch along a line and carry nearly twice as much.`),
    ],
    annotations: {
      caption: L('фиг. 3 – живот при 960 min⁻¹ според товара', 'fig. 3 – life at 960 min⁻¹ against the load'),
      formulaNote: L('p = 3 за сачми, 10/3 за ролки', 'p = 3 for balls, 10/3 for rollers'),
      sticky: L('**C** е товарът, при който лагерът живее точно 10⁶ оборота.', '**C** is the load at which a bearing lasts exactly 10⁶ revolutions.'),
    },
    formula: 'L<sub>10h</sub> = 10⁶ / (60 · n) · (C / P)<sup>p</sup>',
    illustration: lifeFig,
  },
  {
    id: 'float',
    title: L('Неподвижна и плаваща опора', 'Locating and floating bearing'),
    sentences: [
      L(`Валът работи с около ${DELTA_T} K по-топъл от корпуса и се удължава между лагерите с **${fmt(J0.growth * 1000, 0)} µm**.`, `The shaft runs about ${DELTA_T} K warmer than the housing and grows between the bearings by **${fmt(J0.growth * 1000, 0)} µm**.`),
      L('Ако двата лагера държат вала по оста, това удължение ги ==натоварва осово== – лагерите загряват още повече и умират рано.', 'If both bearings held the shaft axially, that growth would ==load them axially== – they warm up even more and die early.'),
      L('Затова само A е __неподвижен__: държи вала в двете посоки и поема Fa. B е __плаващ__ и оставя вала да се удължава.', 'That is why only A is __locating__: it holds the shaft both ways and takes Fa. B is __floating__ and lets the shaft grow.'),
      L(`При NU 208 плаването е вътре в лагера: вътрешният пръстен без бордове се плъзга под ролките с до ±${fmt(BEARING_B.axialPlay, 1)} mm, а двата пръстена са хванати плътно.`, `In the NU 208 the float is inside the bearing: the inner ring without lips slides under the rollers by up to ±${fmt(BEARING_B.axialPlay, 1)} mm, while both rings are held tight.`),
    ],
    annotations: {
      caption: L('фиг. 4 – удължение при загряване (преувеличено)', 'fig. 4 – growth as it warms up (exaggerated)'),
      formulaNote: L(`α = 11,5·10⁻⁶ 1/K за стомана`, `α = 11.5·10⁻⁶ 1/K for steel`),
      warning: L('Плаващ сачмен лагер плъзга **външния** си пръстен в отвора – той трябва да е с хлабава сглобка H7.', 'A floating ball bearing slides its **outer** ring in the bore – that needs a loose H7 fit.'),
    },
    formula: 'ΔL = α · L · ΔT',
    illustration: floatFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(J0.T, 1)} N·m. Първи отказват ==шпонките== – при ${fmt(FT.keys, 0)} N·m, близо ${fmt(Math.floor(FT.keys / J0.T))} пъти повече.`, `The nominal torque is ${fmt(J0.T, 1)} N·m. The ==keys== give way first – at ${fmt(FT.keys, 0)} N·m, nearly ${fmt(Math.floor(FT.keys / J0.T))} times as much.`),
      L(`После каналите (${fmt(FT.keyways, 0)}) и стъпалото ø40/ø35 зад лагер B (${fmt(FT.stepYield, 0)} N·m): там моментът на конзолата среща по-тънкото сечение.`, `Then the keyways (${fmt(FT.keyways, 0)}) and the ø40/ø35 step behind bearing B (${fmt(FT.stepYield, 0)} N·m): there the moment of the overhang meets the thinner section.`),
      L(`Лагерите не се чупят: при еквивалентен статичен товар **C0** търкалящите тела оставят вдлъбнатини – A при ${fmt(FT.bearingA, 0)}, B при ${fmt(FT.bearingB, 0)} N·m.`, `The bearings do not break: at a static equivalent load of **C0** the rolling elements leave dents – A at ${fmt(FT.bearingA, 0)}, B at ${fmt(FT.bearingB, 0)} N·m.`),
      L('Последен се чупи циментираният зъб. Слабото звено е евтиното и лесно сменяемо: __шпонката__.', 'The case-hardened tooth breaks last. The weak link is the cheap one that is easy to replace: __the key__.'),
    ],
    annotations: {
      caption: L('фиг. 5 – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. 5 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('вдлъбнатина при C0 ≈ 1/10 000 от диаметъра на тялото', 'a dent at C0 ≈ 1/10 000 of the element diameter'),
      sticky: L('Инструментът **Претоварване** в Модел оцветява частите в 3D.', 'The **Overload** tool in Model colours the parts in 3D.'),
    },
    formula: 'S = T<sub>fail</sub> / T<sub>nom</sub>,  P<sub>0</sub> = C<sub>0</sub>',
    illustration: overloadPage,
  },
  {
    id: 'reliability',
    title: L('Умора на пътищата и надеждност', 'Raceway fatigue and reliability'),
    sentences: [
      L('Пътищата в лагера се изронват от умора, но ==без трайна якост==: при всеки товар животът е краен и пада с (C/P)^p.', 'The raceways of a bearing flake from fatigue, but ==with no endurance limit==: at any load the life is finite and falls with (C/P)^p.'),
      L('Животите на еднаквите лагери се разпръсват много: L10 е животът, който 90 % от тях надживяват – някои изкарват пет пъти повече.', 'The lives of identical bearings scatter widely: L10 is the life that 90 % of them outlive – some last five times as long.'),
      L(`За по-голяма надеждност животът се умножава с **a1**: ${fmt(reliabilityFactor(95), 2)} при 95 %, ${fmt(reliabilityFactor(99), 2)} при 99 %.`, `For a higher reliability the life is multiplied by **a1**: ${fmt(reliabilityFactor(95), 2)} at 95 %, ${fmt(reliabilityFactor(99), 2)} at 99 %.`),
      L(`В модела при 99 % лагер A стига само __${h100(SURE.bearings[0].Ln)} h__, B – ${h100(SURE.bearings[1].Ln)} h: и двата под целта ${fmt(LIFE_TARGET)} h.`, `In the model at 99 % bearing A reaches only __${h100(SURE.bearings[0].Ln)} h__, B ${h100(SURE.bearings[1].Ln)} h: both below the ${fmt(LIFE_TARGET)} h target.`),
    ],
    annotations: {
      caption: L('фиг. 6 – пунктир: L10, плътно: животът при дадената надеждност', 'fig. 6 – dashed: L10, solid: the life at the given reliability'),
      formulaNote: L('ISO 281: a1 от разпределението на Weibull', 'ISO 281: a1 from the Weibull spread'),
      warning: L('За машини, чийто отказ е скъп, се смята с **95–99 %**, не с L10.', 'For machines whose failure is costly, reckon with **95–99 %**, not with L10.'),
    },
    formula: 'L<sub>n</sub> = a<sub>1</sub> · L<sub>10</sub>',
    illustration: reliabilityFig,
  },
  {
    id: 'fatigue',
    title: L('Умората на вала', 'Fatigue of the shaft'),
    sentences: [
      L('Огъването от колелото стои, валът се върти през него: всяко влакно на стъпалото минава ==от опън в натиск== веднъж на оборот.', 'The bending from the pinion stands still and the shaft turns through it: every fibre of the step goes ==from tension to compression== once a turn.'),
      L(`Гладкият образец от C45 издържа σbW = ${C45.sigmaBW} MPa. Рамото (βk = ${fmt(BETA_SHOULDER, 2)}), ø35 и струговането го свалят до σD ≈ ${fmt(MODEL.step.sigmaD, 0)} MPa.`, `A smooth C45 specimen takes σbW = ${C45.sigmaBW} MPa. The shoulder (βk = ${fmt(BETA_SHOULDER, 2)}), ø35 and the turning bring it down to σD ≈ ${fmt(MODEL.step.sigmaD, 0)} MPa.`),
      L(`При ${fmt(J0.cfg.power)} kW σa = ${fmt(MODEL.step.sigmaA, 1)} MPa – S = ${fmt(MODEL.step.S, 1)}: под трайната якост валът живее **вечно**, сменят се лагерите.`, `At ${fmt(J0.cfg.power)} kW σa = ${fmt(MODEL.step.sigmaA, 1)} MPa – S = ${fmt(MODEL.step.S, 1)}: below the endurance limit the shaft lasts **for ever**, the bearings are replaced.`),
      L(`При ${fmt(5 * J0.cfg.power)} kW стъпалото се чупи след ${lt(cyclesText(HARD.step.N))} оборота – __около ${fmt(Math.max(1, Math.round(HARD_HOURS)))} часа__.`, `At ${fmt(5 * J0.cfg.power)} kW the step breaks after ${lt(cyclesText(HARD.step.N))} turns – __about ${fmt(Math.max(1, Math.round(HARD_HOURS)))} hours__.`),
    ],
    annotations: {
      caption: L('фиг. 7 – пунктир: гладкият образец, плътно: стъпалото', 'fig. 7 – dashed: the smooth specimen, solid: the step'),
      formulaNote: L('DIN 743: концентратор, размер, повърхност', 'DIN 743: notch, size, surface'),
      warning: L('По-голямо закръгление на рамото сваля βk и вдига трайната якост.', 'A larger fillet at the shoulder lowers βk and raises the endurance limit.'),
    },
    formula: 'σ<sub>D</sub> = σ<sub>bW</sub> / (β<sub>k</sub>/K<sub>2</sub> + 1/K<sub>F</sub> − 1)',
    illustration: fatiguePage,
  },
];
