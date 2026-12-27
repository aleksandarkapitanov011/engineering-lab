/**
 * Notebook pages of the keyed shaft–hub joint: how the key passes the torque, the bearing pressure against the key
 * length, the kinds of shaft–hub joints, why a spline carries more than a key, what gives way first and the fatigue
 * of the shaft. The figures are drawn with the joint itself (theoryFigs.ts, common/studyFigs.ts); every number comes
 * from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { D, KEY_PRESSURE, KEY_SHEAR, LW_CAST, TORQUE, analyse, DEFAULT_CONFIG, POWER_KW, RPM } from './params';
import { failureTorques } from './overload';
import { BETA, shaftFatigue } from './fatigue';
import { ladderFig, wohlerFig } from '../common/studyFigs';
import { kindsFig, pressureFig, splineFig, transferFig } from './theoryFigs';
import { keyedHub } from './index';
import { cyclesText } from '../common/study';

const L = (bg: string, en: string): LText => ({ bg, en });
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';

// ------------------------------------------------------------------ Overload and fatigue

const J = analyse(DEFAULT_CONFIG);
const FT = failureTorques(J);
/** The shaft at the model's power (turned surface, Rz 16) and at 22 kW. */
const FAT = shaftFatigue(J, POWER_KW, 16);
const OVER = shaftFatigue(J, 22, 16);
const C45_RE = 430;
const HOURS_22 = OVER.bearing.N / RPM / 60;

const overloadPage = ladderFig({
  model: () => keyedHub,
  name: 'T',
  view: { target: [2, 4, 0], dir: [0.4, 0.35, 1], radius: 70 },
  rungs: [
    { label: L('Каналът в главината се смачква', 'The hub keyway crushes'), at: FT.hub, kind: 'function' },
    { label: L('Шпонката се смачква', 'The key crushes'), at: FT.key, kind: 'function' },
    { label: L('Каналът във вала се смачква', 'The shaft keyway crushes'), at: FT.shaftFlank, kind: 'function' },
    { label: L('Валът се провлачва', 'The shaft yields'), at: FT.shaftYield, kind: 'yield' },
    { label: L('Шпонката се срязва', 'The key shears'), at: FT.keyShear, kind: 'fracture' },
  ],
  nominal: TORQUE,
  max: 1500,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

const fatiguePage = wohlerFig({
  model: () => keyedHub,
  stress: { power: POWER_KW, KA: 1 },
  parts: ['shaft'],
  rpm: 20,
  curves: [
    { label: L('седло на лагера', 'bearing seat'), sigmaD: FAT.bearing.sigmaD, ND: 1e6, k: 5, sigmaMax: C45_RE, color: BLUE },
    { label: L('край на канала', 'keyway end'), sigmaD: FAT.keyway.sigmaD, ND: 1e6, k: 5, sigmaMax: C45_RE, color: '#9a6bd8', dashed: true },
  ],
  spots: [
    { label: L(`седло, ${fmt(POWER_KW, 0)} kW`, `seat, ${fmt(POWER_KW, 0)} kW`), sigmaA: FAT.bearing.sigmaA, color: GREEN, curve: 0 },
    { label: L('седло, 22 kW', 'seat, 22 kW'), sigmaA: OVER.bearing.sigmaA, color: '#d24a3a', curve: 0 },
    { label: L('канал', 'keyway'), sigmaA: FAT.keyway.sigmaA, color: '#9a6bd8', curve: 1 },
  ],
  caption: L('двете опасни места на вала', 'the two dangerous spots of the shaft'),
});

export const theory: TheoryPage[] = [
  {
    id: 'transfer',
    title: L('Как шпонката предава момента', 'How a key passes the torque'),
    sentences: [
      L('Шпонката е **стоманено блокче**, наполовина в канала на вала и наполовина в канала на главината.', 'A key is a **steel block**, half in the shaft’s keyway and half in the hub’s.'),
      L('Валът натиска шпонката с едната ѝ страна, главината – с другата: моментът минава като ==натиск по страните==.', 'The shaft presses one side of the key, the hub the other: the torque passes as ==pressure on the sides==.'),
      L(`Силата е F = 2·T/d: за ${fmt(TORQUE, 0)} N·m на вал ø${D} тя е **${fmt((2 * TORQUE) / D, 2)} kN**.`, `The force is F = 2·T/d: for ${fmt(TORQUE, 0)} N·m on a ø${D} shaft it is **${fmt((2 * TORQUE) / D, 2)} kN**.`),
      L('Отгоре между шпонката и главината има малка хлабина – __призматичната шпонка не клинова__, тя не стяга.', 'On top there is a small gap between the key and the hub – __a parallel key is not a wedge__, it does not clamp.'),
    ],
    annotations: {
      caption: L('фиг. 1 – разрез през шпонката: валът (синьо) я бута, главината (зелено) я държи', 'fig. 1 – a cut through the key: the shaft (blue) pushes it, the hub (green) holds it back'),
      formulaNote: L('d в mm, T в N·m → F в kN', 'd in mm, T in N·m → F in kN'),
      sticky: L('Шпонката не държи главината **по оста** – за това има рамо и челна шайба.', 'The key does not hold the hub **along the axis** – the shoulder and the end washer do.'),
    },
    formula: 'F = 2 · T / d',
    illustration: transferFig,
  },
  {
    id: 'pressure',
    title: L('Натиск и дължина на шпонката', 'Pressure and key length'),
    sentences: [
      L('Шпонката се проверява на ==смачкване== – натискът по страната ѝ в главината, където височината е само h − t1.', 'A key is checked for ==bearing pressure== – the pressure on its side in the hub, where the height is only h − t1.'),
      L(`За модела: p = ${fmt(KEY_PRESSURE, 1)} MPa при допустими 100 MPa за стоманена главина.`, `For the model: p = ${fmt(KEY_PRESSURE, 1)} MPa against an allowed 100 MPa for a steel hub.`),
      L(`Чугунената главина издържа около 55 MPa – тогава са нужни ${fmt(LW_CAST, 0)} mm, повече от цялата главина.`, `A cast iron hub takes about 55 MPa – then ${fmt(LW_CAST, 0)} mm are needed, more than the whole hub.`),
      L(`Срязването рядко решава: τ = ${fmt(KEY_SHEAR, 1)} MPa е далеч под границата.`, `Shear rarely decides: τ = ${fmt(KEY_SHEAR, 1)} MPa is far below the limit.`),
    ],
    annotations: {
      caption: L('фиг. 2 – натиск спрямо работната дължина на шпонката', 'fig. 2 – pressure against the working length of the key'),
      formulaNote: L('форма A: lw = L − b; форма B: lw = L', 'form A: lw = L − b; form B: lw = L'),
      warning: L('Шпонка по-дълга от **1,5·d** не помага – моментът минава главно по първата ѝ част.', 'A key longer than **1.5·d** does not help – the torque passes mostly through its first part.'),
    },
    formula: 'p = 2·T / (d · (h − t<sub>1</sub>) · l<sub>w</sub>) ≤ p<sub>adm</sub>',
    illustration: pressureFig,
  },
  {
    id: 'kinds',
    title: L('Видове съединения вал – главина', 'Kinds of shaft–hub joints'),
    sentences: [
      L('**Призматична шпонка** – най-честата; лесно се сглобява и разглобява.', '**Parallel key** – the most common; easy to put together and take apart.'),
      L('**Сегментна шпонка** – за малки моменти и конусни краища на валове; дълбокият канал отслабва вала.', '**Woodruff key** – for small torques and tapered shaft ends; its deep slot weakens the shaft.'),
      L('**Шлицове** – много „шпонки“ от едно цяло с вала; ==главината може да се плъзга== по тях (скоростни кутии).', '**Spline** – many “keys” made in one piece with the shaft; ==the hub can slide== along them (gearboxes).'),
      L('**Пресова сглобка** – без канал, моментът минава с триене; най-здрава, но трудна за разглобяване.', '**Press fit** – no slot, the torque passes by friction; the strongest, but hard to take apart.'),
    ],
    annotations: {
      caption: L('фиг. 3 – четири начина да се свърже главина с вал', 'fig. 3 – four ways to join a hub to a shaft'),
      sticky: L('Канал = **концентратор на напрежения**: валът се чупи от умора в края му.', 'A keyway is a **stress raiser**: a shaft breaks in fatigue at its end.'),
    },
    formula: 'T = F · d / 2',
    illustration: kindsFig,
  },
  {
    id: 'spline',
    title: L('Шпонка или шлицове', 'Key or spline'),
    sentences: [
      L('При шлицовете товарът се дели на ==много зъби==, а средният им диаметър е близо до външния.', 'In a spline the load is shared by ==many teeth==, and their mean diameter is close to the outside.'),
      L('Не всички зъби носят еднакво: смята се, че работят **75 %** от тях.', 'Not every tooth bears equally: about **75 %** of them are counted as working.'),
      L('Две шпонки на 180° носят само **1,5 пъти** повече от една – никога не лягат еднакво.', 'Two keys at 180° carry only **1.5 times** more than one – they never bear equally.'),
      L('Шлицовете центрират главината по-точно и не отслабват вала с един дълбок канал.', 'A spline centres the hub more precisely and does not weaken the shaft with one deep slot.'),
    ],
    annotations: {
      caption: L('фиг. 4 – момент, който всяко съединение предава на една и съща дължина', 'fig. 4 – the torque each joint carries on the same length'),
      formulaNote: L('dm = (D + d)/2, h′ = (D − d)/2 − 2·c', 'dm = (D + d)/2, h′ = (D − d)/2 − 2·c'),
    },
    formula: 'p = 2·T / (d<sub>m</sub> · h′ · L · z · 0,75)',
    illustration: splineFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Моментът расте, докато нещо поддаде. Първа ==се смачква стената на канала в главината== – при ${fmt(FT.hub, 0)} N·m, ${fmt(FT.hub / TORQUE, 1)} пъти над номиналния.`, `The torque grows until something gives way. First ==the wall of the hub keyway crushes== – at ${fmt(FT.hub, 0)} N·m, ${fmt(FT.hub / TORQUE, 1)} times the nominal one.`),
      L(`Следват шпонката (${fmt(FT.key, 0)} N·m) и каналът във вала (${fmt(FT.shaftFlank, 0)} N·m); валът се провлачва при ${fmt(FT.shaftYield, 0)} N·m.`, `Then the key (${fmt(FT.key, 0)} N·m) and the shaft keyway (${fmt(FT.shaftFlank, 0)} N·m); the shaft yields at ${fmt(FT.shaftYield, 0)} N·m.`),
      L(`Шпонката се срязва чак при ${fmt(FT.keyShear, 0)} N·m – затова тя се проверява на **смачкване**, не на срязване.`, `The key shears only at ${fmt(FT.keyShear, 0)} N·m – that is why it is checked for **crushing**, not for shear.`),
      L('Смачканият канал разхлабва главината и тя започва да __чука__ при всяко потегляне.', 'A crushed keyway loosens the hub, and it starts to __knock__ at every start.'),
    ],
    annotations: {
      caption: L('фиг. 5 – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. 5 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('k = h − t₁ – колко стърчи шпонката в главината', 'k = h − t₁ – how far the key stands into the hub'),
      sticky: L('Инструментът **Претоварване** в Модел оцветява частите в 3D.', 'The **Overload** tool in Model colours the parts in 3D.'),
    },
    formula: 'T = p · k · l · d / 2',
    illustration: overloadPage,
  },
  {
    id: 'fatigue',
    title: L('Умората на вала', 'Fatigue of the shaft'),
    sentences: [
      L(`Ремъците дърпат шайбата с Fr = ${fmt(FAT.Fr / 1000, 1)} kN, а валът се върти през огъването: ==въртящо се огъване==, един цикъл на оборот.`, `The belts pull the pulley with Fr = ${fmt(FAT.Fr / 1000, 1)} kN, and the shaft turns through the bending: ==rotating bending==, one cycle a turn.`),
      L(`Моментът расте към лагера: в седлото σa = ${fmt(FAT.bearing.sigmaA, 0)} MPa, а в края на канала – само ${fmt(FAT.keyway.sigmaA, 0)} MPa.`, `The moment grows towards the bearing: at the seat σa = ${fmt(FAT.bearing.sigmaA, 0)} MPa, at the keyway end only ${fmt(FAT.keyway.sigmaA, 0)} MPa.`),
      L(`Пресованият пръстен на лагера е концентратор (βk ≈ ${fmt(BETA.pressFit, 1)}): σD = ${fmt(FAT.bearing.sigmaD, 0)} MPa и S = ${fmt(FAT.bearing.S, 2)} – **под** нужните 1,5.`, `The pressed-on bearing ring is a stress raiser (βk ≈ ${fmt(BETA.pressFit, 1)}): σD = ${fmt(FAT.bearing.sigmaD, 0)} MPa and S = ${fmt(FAT.bearing.S, 2)} – **below** the required 1.5.`),
      L(`При 22 kW σa надхвърля σD: валът се чупи след ${lt(cyclesText(OVER.bearing.N))} оборота – __под ${fmt(Math.ceil(HOURS_22), 0)} часа__ работа.`, `At 22 kW σa exceeds σD: the shaft breaks after ${lt(cyclesText(OVER.bearing.N))} turns – __under ${fmt(Math.ceil(HOURS_22), 0)} hours__ of running.`),
    ],
    annotations: {
      caption: L('фиг. 6 – наклонената част: всеки цикъл над σD изяжда част от живота', 'fig. 6 – the sloped part: every cycle above σD uses up part of the life'),
      formulaNote: L('ND = 10⁶, k = 5 за детайл с концентратор', 'ND = 10⁶, k = 5 for a notched part'),
      warning: L('Опасното място е там, където **моментът** е голям, не непременно там, където е каналът.', 'The dangerous spot is where the **moment** is large, not necessarily where the keyway is.'),
    },
    formula: 'N = N<sub>D</sub> · (σ<sub>D</sub> / σ<sub>a</sub>)<sup>k</sup>',
    illustration: fatiguePage,
  },
];
