/**
 * Notebook pages of the jaw coupling: how the jaws and the spider pass the torque, how a size is chosen with the
 * operating and the temperature factor, the pressure on the legs and the twist of the spider, and the three kinds of
 * misalignment with the force they put on the bearings, what gives way first, the spider against vibration and the
 * fatigue of the pump shaft. The figures are drawn with the coupling itself (theoryFigs.ts, common/studyFigs.ts);
 * every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { ladderFig, wohlerFig } from '../common/studyFigs';
import { BLUE, GREEN, ORANGE } from '../common/notebook3d';
import { legFig, misalignFig, sizeFig, torqueFig, vibrationFig } from './theoryFigs';
import { jawCoupling } from './index';
import { BETA_KEYWAY, PUMP_STEEL, SHAFT_K, SHAFT_ND, TKW_SHARE, fatigueOf } from './fatigue';
import { failureTorques } from './overload';
import { ALLOW, BORE, COUPLING, C_RADIAL, J0, JAW_H, KA_PUMP, OVERLAP, POWER_KW, RM, RPM, START_RATIO, TEMP_C } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const deg = Math.PI / 180;

// ------------------------------------------------------------------ 5. Overload and fatigue

const FT = failureTorques(J0);
const LADDER_MAX = Math.ceil((FT.jaws * 1.08) / 100) * 100;
/** A piston pump with the allowed offset: at 20 °C (St = 1, the base the temperature scales) and at the model's 40 °C. */
const COLD = fatigueOf(J0, 2, ALLOW.radial, 20);
const PISTON = fatigueOf(J0, 2, ALLOW.radial, TEMP_C);
const PISTON_ALONE = fatigueOf(J0, 2, 0, TEMP_C);
const WIDE = fatigueOf(J0, 0, 0.4, TEMP_C);

const overloadPage = ladderFig({
  model: () => jawCoupling,
  name: 'T',
  rungs: [
    { label: L('Краката на звездата се смачкват', 'The spider legs crush'), at: FT.spider, kind: 'function' },
    { label: L('Каналът в главина B', 'The keyway in hub B'), at: FT.hubKeywayB, kind: 'yield' },
    { label: L('Каналът в главина A', 'The keyway in hub A'), at: FT.hubKeywayA, kind: 'yield' },
    { label: L('Шпонка B се смачква', 'Key B crushes'), at: FT.keyB, kind: 'yield' },
    { label: L('Шпонка A се смачква', 'Key A crushes'), at: FT.keyA, kind: 'yield' },
    { label: L('Каналът във вала на двигателя', 'The keyway in the motor shaft'), at: FT.shaftKeywayA, kind: 'yield' },
    { label: L(`Валът ø${BORE.pump} се усуква`, `The ø${BORE.pump} shaft twists`), at: FT.pumpShaft, kind: 'yield' },
    { label: L('Гърбиците се огъват', 'The jaws bend'), at: FT.jaws, kind: 'yield' },
  ],
  nominal: J0.T,
  max: LADDER_MAX,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

const shaftPage = wohlerFig({
  model: () => jawCoupling,
  stress: { power: POWER_KW, KA: 1, radial: ALLOW.radial },
  parts: ['pumpShaft'],
  rpm: 20,
  view: { target: [45, 0, 0], dir: [0.35, 0.4, 1], radius: 75 },
  curves: [
    { label: L('гладък образец', 'smooth specimen'), sigmaD: PUMP_STEEL.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 500, color: '#8a96a3', dashed: true },
    { label: L('краят на канала', 'the end of the keyway'), sigmaD: PISTON.shaft.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 500, color: BLUE },
  ],
  spots: [
    { label: L(`${fmt(ALLOW.radial, 2)} mm`, `${fmt(ALLOW.radial, 2)} mm`), sigmaA: PISTON.shaft.sigmaA, color: GREEN, curve: 1 },
    { label: L(`${fmt(0.4, 1)} mm`, `${fmt(0.4, 1)} mm`), sigmaA: WIDE.shaft.sigmaA, color: ORANGE, curve: 1 },
  ],
  caption: L('каналът, размерът и струговането свалят кривата', 'the keyway, the size and the turning lower the curve'),
});

export const theory: TheoryPage[] = [
  {
    id: 'torque',
    title: L('Как минава моментът', 'How the torque gets across'),
    sentences: [
      L(`Двигателят дава ${fmt(POWER_KW, 1)} kW при ${RPM} min⁻¹: T = 9550·P/n = **${fmt(J0.T, 1)} N·m**.`, `The motor gives ${fmt(POWER_KW, 1)} kW at ${RPM} min⁻¹: T = 9550·P/n = **${fmt(J0.T, 1)} N·m**.`),
      L('Всяка главина има по ==три гърбици==. Между тях стоят шестте крака на еластичната звезда.', 'Each hub has ==three jaws==. The six legs of the elastic spider stand between them.'),
      L('Гърбиците на A бутат трите крака пред себе си, а те – гърбиците на B. При обратно въртене работят другите три крака.', 'The jaws of A push the three legs in front of them, and those push the jaws of B. When it turns the other way, the other three legs work.'),
      L('Двете главини никъде не се допират: звездата __гаси ударите__ и позволява малка несъосност.', 'The two hubs touch nowhere: the spider __damps shocks__ and allows a small misalignment.'),
    ],
    annotations: {
      caption: L('фиг. 1 – разрез през звездата: пуск, работа, удар и спиране', 'fig. 1 – a cut through the spider: start, running, a shock and a stop'),
      formulaNote: L('P в kW, n в min⁻¹ → T в N·m', 'P in kW, n in min⁻¹ → T in N·m'),
      sticky: L('Без звездата гърбиците пак въртят – съединителят е **fail-safe**, но чука.', 'Without the spider the jaws still drive – the coupling is **fail-safe**, but it knocks.'),
    },
    formula: 'T = 9550 · P / n',
    illustration: torqueFig,
  },
  {
    id: 'size',
    title: L('Избор на размера', 'Choosing the size'),
    sentences: [
      L(`Съединителят се избира по ==номиналния си момент T_KN==, не по T на двигателя. Помпата е лек режим: KA = ${fmt(KA_PUMP, 2)}.`, `A coupling is chosen by its ==rated torque T_KN==, not by the motor’s T. A pump is an easy duty: KA = ${fmt(KA_PUMP, 2)}.`),
      L(`Около съединителя е ${TEMP_C} °C – полиуретанът е по-мек и St = ${fmt(J0.St, 1)}. Нужни са T·KA·St = **${fmt(J0.Treq, 0)} N·m**.`, `Round the coupling it is ${TEMP_C} °C – the polyurethane is softer and St = ${fmt(J0.St, 1)}. T·KA·St = **${fmt(J0.Treq, 0)} N·m** is needed.`),
      L(`При пускане двигателят дава ${fmt(START_RATIO, 1)} пъти T – ${fmt(J0.Tstart, 0)} N·m; срещу него стои максималният момент T_Kmax = ${COUPLING.TKmax} N·m.`, `At start the motor gives ${fmt(START_RATIO, 1)} times T – ${fmt(J0.Tstart, 0)} N·m; the maximum torque T_Kmax = ${COUPLING.TKmax} N·m stands against it.`),
      L(`Размерът с T_KN = ${COUPLING.TKN} N·m стига с резерв ${fmt(J0.safety, 1)} – той е избран заради __отвора ø38__ на двигателя, не заради момента.`, `The size with T_KN = ${COUPLING.TKN} N·m is enough with a margin of ${fmt(J0.safety, 1)} – it was chosen for the motor’s __ø38 bore__, not for the torque.`),
    ],
    annotations: {
      caption: L('фиг. 2 – от момента на двигателя до нужния T_KN, докато звездата загрява', 'fig. 2 – from the motor torque to the T_KN needed, as the spider warms up'),
      formulaNote: L('KA: 1,0–1,25 за помпи и вентилатори, 1,5–2 за трошачки и бутални машини', 'KA: 1.0–1.25 for pumps and fans, 1.5–2 for crushers and piston machines'),
      warning: L('Над **80 °C** полиуретановата звезда не е за употреба.', 'Above **80 °C** a polyurethane spider must not be used.'),
    },
    formula: 'T<sub>KN</sub> ≥ T · K<sub>A</sub> · S<sub>t</sub>',
    illustration: sizeFig,
  },
  {
    id: 'legs',
    title: L('Натиск по краката и усукване', 'Pressure on the legs and twist'),
    sentences: [
      L(`Трите натоварени крака са на среден радиус Rm = ${fmt(RM, 0)} mm. Всеки носи F = T/(3·Rm) = **${fmt(J0.legF, 0)} N**.`, `The three loaded legs sit on a mean radius Rm = ${fmt(RM, 0)} mm. Each carries F = T/(3·Rm) = **${fmt(J0.legF, 0)} N**.`),
      L(`Лицето на крака е ${fmt(JAW_H, 0)} × ${fmt(OVERLAP, 0)} mm: натискът е p = ${fmt(J0.p, 2)} MPa. При T_KN той би бил ${fmt(J0.pRated, 1)} MPa – за толкова е направена звездата.`, `The face of a leg is ${fmt(JAW_H, 0)} × ${fmt(OVERLAP, 0)} mm: the pressure is p = ${fmt(J0.p, 2)} MPa. At T_KN it would be ${fmt(J0.pRated, 1)} MPa – what the spider is made for.`),
      L(`Полиуретанът се ==свива==: краката поддават с ${fmt(J0.squeeze, 2)} mm и главините се завъртат една спрямо друга с ${fmt(J0.twist / deg, 2)}°.`, `The polyurethane ==gives==: the legs are squeezed by ${fmt(J0.squeeze, 2)} mm and the hubs turn against each other by ${fmt(J0.twist / deg, 2)}°.`),
      L(`Коравината C_T ≈ ${fmt(J0.CT, 0)} N·m/rad е __пружина__ между двигателя и помпата – тя смекчава ударите при пускане.`, `The stiffness C_T ≈ ${fmt(J0.CT, 0)} N·m/rad is a __spring__ between the motor and the pump – it softens the shocks at start.`),
    ],
    annotations: {
      caption: L('фиг. 3 – един крак между две гърбици, моментът расте до пусковия', 'fig. 3 – one leg between two jaws, the torque rising to the starting one'),
      formulaNote: L('z = 3 натоварени крака, h × l – лицето на крака', 'z = 3 loaded legs, h × l – the face of a leg'),
      sticky: L('По-твърда звезда (98 Shore A) носи повече, но **гаси по-малко**.', 'A harder spider (98 Shore A) carries more, but **damps less**.'),
    },
    formula: 'p = T / (z · R<sub>m</sub> · h · l),  φ = T / C<sub>T</sub>',
    illustration: legFig,
  },
  {
    id: 'misalign',
    title: L('Несъосност', 'Misalignment'),
    sentences: [
      L('Двете оси никога не са точно на една линия. Има три вида разминаване: ==радиално==, ==ъглово== и ==осово==.', 'The two axes are never exactly in line. There are three kinds of offset: ==radial==, ==angular== and ==axial==.'),
      L(`Звездата поема ${fmt(ALLOW.radial, 2)} mm радиално и ${fmt(ALLOW.angularDeg, 1)}° ъглово – но не безплатно: краката се огъват при всеки оборот и загряват.`, `The spider takes ${fmt(ALLOW.radial, 2)} mm radially and ${fmt(ALLOW.angularDeg, 1)}° angularly – but not for free: the legs flex every turn and warm up.`),
      L(`Радиалното разминаване дава сила Fr = C_r·ΔKr, която се върти с вала: при ${fmt(ALLOW.radial, 2)} mm това са **${fmt(C_RADIAL * ALLOW.radial, 0)} N** в лагерите на двигателя и помпата.`, `A radial offset gives a force Fr = C_r·ΔKr that turns with the shaft: at ${fmt(ALLOW.radial, 2)} mm that is **${fmt(C_RADIAL * ALLOW.radial, 0)} N** on the bearings of the motor and the pump.`),
      L('Затова машините се __центрират__ с индикатор или лазер – еластичният съединител не е извинение за лош монтаж.', 'That is why the machines are __lined up__ with a dial gauge or a laser – a flexible coupling is no excuse for poor fitting.'),
    ],
    annotations: {
      caption: L('фиг. 4 – трите вида несъосност (преувеличени)', 'fig. 4 – the three kinds of misalignment (exaggerated)'),
      formulaNote: L(`C_r ≈ ${fmt(C_RADIAL, 0)} N/mm за този размер`, `C_r ≈ ${fmt(C_RADIAL, 0)} N/mm for this size`),
      warning: L('Допуснатите стойности са за 1500 min⁻¹; при по-високи обороти те **падат**.', 'The allowed values are for 1500 min⁻¹; at higher speeds they **fall**.'),
    },
    formula: 'F<sub>r</sub> = C<sub>r</sub> · ΔK<sub>r</sub>',
    illustration: misalignFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(J0.T, 1)} N·m. Първа поддава ==звездата== – при T_Kmax / St = ${fmt(FT.spider, 0)} N·m, около ${fmt(FT.spider / J0.T, 1)} пъти повече.`, `The nominal torque is ${fmt(J0.T, 1)} N·m. The ==spider== gives way first – at T_Kmax / St = ${fmt(FT.spider, 0)} N·m, about ${fmt(FT.spider / J0.T, 1)} times as much.`),
      L('Тогава гърбиците опират метал в метал и пак въртят: съединителят е **fail-safe** – чука, но помпата не спира изведнъж.', 'Then the jaws meet metal on metal and still drive: the coupling is **fail-safe** – it knocks, but the pump does not stop at once.'),
      L(`После каналът в главина B на тънкия вал ø${BORE.pump} (${fmt(FT.hubKeywayB, 0)} N·m) – нормализираната главина е по-мека от шпонката – и шпонките (${fmt(FT.keyB, 0)} и ${fmt(FT.keyA, 0)} N·m).`, `Then the keyway in hub B on the thin ø${BORE.pump} shaft (${fmt(FT.hubKeywayB, 0)} N·m) – the normalised hub is softer than the key – and the keys (${fmt(FT.keyB, 0)} and ${fmt(FT.keyA, 0)} N·m).`),
      L(`Последни се огъват късите дебели гърбици – при ${fmt(FT.jaws, 0)} N·m. Слабото звено е евтиното и лесно сменяемо: __звездата__.`, `The short thick jaws bend last – at ${fmt(FT.jaws, 0)} N·m. The weak link is the cheap one that is easy to replace: __the spider__.`),
    ],
    annotations: {
      caption: L('фиг. 5 – синьо: спира да работи, оранжево: провлачва се', 'fig. 5 – blue: stops working, orange: yields'),
      formulaNote: L('St – температурата сваля и максималния момент', 'St – the temperature lowers the maximum torque too'),
      warning: L('По-твърдата звезда (98 Shore A) държи повече от канала в главина B – тогава **първа поддава стомана**.', 'The harder spider (98 Shore A) holds more than the keyway in hub B – then **steel gives way first**.'),
    },
    formula: 'T<sub>fail</sub> = T<sub>Kmax</sub> / S<sub>t</sub>,  p = 2·T / (d·(h − t<sub>1</sub>)·l<sub>w</sub>) = R<sub>e</sub>',
    illustration: overloadPage,
  },
  {
    id: 'vibration',
    title: L('Трептения и звездата', 'Vibration and the spider'),
    sentences: [
      L('Моментът на помпата не е гладък: лопатките, зъбите или буталата го ==пулсират== няколко пъти на оборот. Несъосността мачка и отпуска всеки крак веднъж на оборот.', 'The torque of a pump is not smooth: the vanes, the teeth or the pistons make it ==pulse== a few times a turn. An offset squeezes and lets go every leg once a turn.'),
      L(`Полиуретанът превръща част от всеки цикъл в топлина. Затова каталогът дава трайна амплитуда T_KW ≈ ${fmt(100 * TKW_SHARE, 0)} % от T_KN при 10 Hz – тук ${fmt(COLD.TKW, 0)} N·m.`, `Polyurethane turns part of each cycle into heat. So the catalogue gives a vibratory torque T_KW ≈ ${fmt(100 * TKW_SHARE, 0)} % of T_KN at 10 Hz – here ${fmt(COLD.TKW, 0)} N·m.`),
      L('Амплитудата се умножава с **St** (топлината) и със **Sf = √(f/10)** (честотата): бързото трептене грее повече.', 'The amplitude is multiplied by **St** (the heat) and by **Sf = √(f/10)** (the frequency): a fast vibration warms more.'),
      L(`Буталната помпа сама е ${fmt(100 * PISTON_ALONE.spider.use, 0)} %, несъосност ${fmt(ALLOW.radial, 2)} mm – ${fmt(100 * PISTON.spider.useOffset, 0)} %. Двете се събират: __${fmt(100 * PISTON.spider.use, 0)} %__ – звездата се напуква.`, `The piston pump alone is ${fmt(100 * PISTON_ALONE.spider.use, 0)} %, a ${fmt(ALLOW.radial, 2)} mm offset ${fmt(100 * PISTON.spider.useOffset, 0)} %. The two add up: __${fmt(100 * PISTON.spider.use, 0)} %__ – the spider cracks.`),
    ],
    annotations: {
      caption: L('фиг. 6 – звездата загрява от 20 до 80 °C и кривата пада', 'fig. 6 – the spider warms from 20 to 80 °C and the curve falls'),
      formulaNote: L('DIN 740-2; Sf = 1 до 10 Hz', 'DIN 740-2; Sf = 1 up to 10 Hz'),
      sticky: L('При бутална помпа центровката се прави **по-точно** от допуска в каталога.', 'With a piston pump the alignment is made **finer** than the catalogue allows.'),
    },
    formula: 'Σ T<sub>W</sub> · S<sub>t</sub> · S<sub>f</sub> ≤ T<sub>KW</sub>,  S<sub>f</sub> = √(f / 10)',
    illustration: vibrationFig,
  },
  {
    id: 'shaft-fatigue',
    title: L('Валът и несъосността', 'The shaft and the offset'),
    sentences: [
      L('Силата на несъосността стои, валът на помпата се върти през нея: всяко влакно в края на канала минава ==от опън в натиск== веднъж на оборот.', 'The force of the offset stands still and the pump shaft turns through it: every fibre at the end of the keyway goes ==from tension to compression== once a turn.'),
      L(`Гладкият образец от 1.4021 издържа σbW = ${PUMP_STEEL.sigmaBW} MPa. Краят на канала (βk = ${fmt(BETA_KEYWAY, 1)}), ø${BORE.pump} и струговането го свалят до σD ≈ ${fmt(PISTON.shaft.sigmaD, 0)} MPa.`, `A smooth 1.4021 specimen takes σbW = ${PUMP_STEEL.sigmaBW} MPa. The end of the keyway (βk = ${fmt(BETA_KEYWAY, 1)}), ø${BORE.pump} and the turning bring it down to σD ≈ ${fmt(PISTON.shaft.sigmaD, 0)} MPa.`),
      L(`При ${fmt(ALLOW.radial, 2)} mm σa = ${fmt(PISTON.shaft.sigmaA, 1)} MPa, при 0,4 mm – ${fmt(WIDE.shaft.sigmaA, 1)} MPa: валът е **десетки пъти** под трайната си якост.`, `At ${fmt(ALLOW.radial, 2)} mm σa = ${fmt(PISTON.shaft.sigmaA, 1)} MPa, at 0.4 mm ${fmt(WIDE.shaft.sigmaA, 1)} MPa: the shaft is **tens of times** below its endurance limit.`),
      L(`Несъосността не чупи стоманата – тя __изяжда звездата и лагерите__: при 0,4 mm в тях влизат ${fmt(WIDE.shaft.Fmis, 0)} N при всеки оборот.`, `An offset does not break the steel – it __eats the spider and the bearings__: at 0.4 mm ${fmt(WIDE.shaft.Fmis, 0)} N go into them every turn.`),
    ],
    annotations: {
      caption: L('фиг. 7 – пунктир: гладкият образец, плътно: краят на канала', 'fig. 7 – dashed: the smooth specimen, solid: the end of the keyway'),
      formulaNote: L('DIN 743: концентратор, размер, повърхност', 'DIN 743: notch, size, surface'),
      sticky: L('Инструментът **Умора** в Модел показва звездата и вала един до друг.', 'The **Fatigue** tool in Model shows the spider and the shaft side by side.'),
    },
    formula: 'σ<sub>a</sub> = M / W ≤ σ<sub>D</sub> = σ<sub>bW</sub> / (β<sub>k</sub>/K<sub>2</sub> + 1/K<sub>F</sub> − 1)',
    illustration: shaftPage,
  },
];
