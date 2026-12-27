/**
 * Notebook pages of the turbocharger: two streams on one shaft, the compressor that turns speed into pressure, the
 * turbine, the threshold and the wastegate, the bearings in oil, and what limits the speed. The figures
 * (theoryFigs.ts) are drawn with the model itself; every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { bladePull } from './forces';
import { B0, BUSH, celsius, COMP, CWHEEL, DEFAULT_CONFIG, GAS, LIMIT, threshold, TURB, TWHEEL } from './params';
import { compressorFig, gateFig, limitFig, oilFig, streamsFig, turbineFig } from './theoryFigs';

/** (The texts are made before the language is known: numbers are written with a point, and a comma in Bulgarian.) */
const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const fmt = (v: number, digits = 0): string => v.toFixed(digits);
const n0 = fmt(DEFAULT_CONFIG.engineRpm);
const gain = fmt(100 * (B0.airGain - 1));
const shaft = fmt(Math.round(B0.rpm / 1000));
const from = fmt(threshold(DEFAULT_CONFIG) ?? 0);

export const theory: TheoryPage[] = [
  {
    id: 'streams',
    title: L('Мощност от изгорелия газ', 'Power from the exhaust gas'),
    sentences: [
      L('Двигателят изгаря толкова гориво, за колкото има **въздух**. Турбокомпресорът натъпква в цилиндрите повече.', 'An engine burns only as much fuel as it has **air** for. A turbocharger packs more into the cylinders.'),
      L('Силата за това идва от ==отработилия газ==, който иначе излита неизползван. Той върти турбинното колело.', 'The power for that comes from the ==exhaust gas==, which would otherwise be lost. It turns the turbine wheel.'),
      L('На другия край на **същия вал** стои компресорното колело. Въздухът и газът никога не се срещат.', 'At the other end of the **same shaft** sits the compressor wheel. The air and the gas never meet.'),
      L(`В модела при ${n0} min⁻¹ двигателят получава __${gain} % повече__ въздух.`, `In the model the engine gets __${gain} % more__ air at ${n0} min⁻¹.`),
    ],
    annotations: {
      caption: L('фиг. 1 – студеният и горещият поток', 'fig. 1 – the cold stream and the hot one'),
      formulaNote: L('p, T – налягане и температура (в келвини) в колектора', 'p, T – pressure and temperature (in kelvin) in the manifold'),
      sticky: L('Компресорът с ремък прави същото, но взема мощност от коляновия вал.', 'A belt-driven supercharger does the same, but takes its power from the crankshaft.'),
    },
    formula: 'm / m<sub>0</sub> = (p / p<sub>0</sub>) · (T<sub>0</sub> / T)',
    illustration: streamsFig,
  },
  {
    id: 'compressor',
    title: L('Скоростта става налягане', 'Speed becomes pressure'),
    sentences: [
      L('Колелото засмуква въздуха по оста и го ==изхвърля встрани==. Ръбът му лети с ' + `((${fmt(B0.tip)} m/s)) – по-бързо от звука.`, `The wheel draws the air in along the axis and ==throws it outwards==. Its rim flies at ((${fmt(B0.tip)} m/s)) – faster than sound.`),
      L('После въздухът се забавя: първо в тесния процеп, после в разширяващия се охлюв. ==Скоростта му става налягане.==', 'Then the air slows down: first in the narrow gap, then in the widening scroll. ==Its speed becomes pressure.=='),
      L('Налягането расте с **квадрата** на оборотите. При половин обороти то е около четири пъти по-малко.', 'The pressure grows with the **square** of the speed. At half the speed it is about four times lower.'),
      L(`Сгъстеният въздух излиза с ${fmt(celsius(B0.outletK))} °C. Междинният охладител го сваля до ${fmt(celsius(B0.manifoldK))} °C, за да стане по-плътен.`, `The compressed air comes out at ${fmt(celsius(B0.outletK))} °C. The intercooler brings it down to ${fmt(celsius(B0.manifoldK))} °C to make it denser.`),
    ],
    annotations: {
      caption: L('фиг. 2 – налягането срещу оборотите на вала', 'fig. 2 – the boost against the speed of the shaft'),
      formulaNote: L('U – скорост на ръба; ψ – каква работа върши колелото; cp – топлоемкост на въздуха; к = 0,286', 'U – speed of the rim; ψ – the work the wheel does; cp – heat capacity of air; k = 0.286'),
      sticky: L('Перките не бутат въздуха като вентилатор – те го развъртат.', 'The blades do not push the air like a fan – they spin it up.'),
    },
    formula: 'p<sub>2</sub> / p<sub>1</sub> = (1 + η · ψ · U<sup>2</sup> / (c<sub>p</sub> · T<sub>1</sub>))<sup>1/k</sup>',
    illustration: compressorFig,
  },
  {
    id: 'turbine',
    title: L('Турбината', 'The turbine'),
    sentences: [
      L('Турбинният корпус е охлюв, който се **стеснява**. В него газът се ускорява и се завърта около колелото.', 'The turbine housing is a scroll that **narrows**. In it the gas speeds up and swirls round the wheel.'),
      L(`Между ${TWHEEL.main}-те лопатки газът върви ==навътре== и излиза по оста. Лопатките го връщат назад, а той ги бута напред.`, `Between the ${TWHEEL.main} blades the gas passes ==inwards== and leaves along the axis. The blades turn it back, and it pushes them forwards.`),
      L(`Газът влиза с около ${fmt(celsius(GAS.K))} °C и излиза с ${fmt(celsius(B0.gasOutK))} °C. Разликата е станала работа: __${fmt(B0.powerKw, 1)} kW__.`, `The gas comes in at about ${fmt(celsius(GAS.K))} °C and leaves at ${fmt(celsius(B0.gasOutK))} °C. The difference has become work: __${fmt(B0.powerKw, 1)} kW__.`),
      L(`Това не е съвсем безплатно: пред турбината налягането се вдига до ${fmt(B0.gasBar, 1)} bar и буталата изтласкват газа по-трудно.`, `It is not quite free: the pressure before the turbine rises to ${fmt(B0.gasBar, 1)} bar and the pistons have to push the gas out harder.`),
    ],
    annotations: {
      caption: L('фиг. 3 – газът минава навътре през колелото', 'fig. 3 – the gas passes inwards through the wheel'),
      formulaNote: L('ηт, ηм – к.п.д. на турбината и на лагерите; m – газът, който минава през колелото', 'ηt, ηm – efficiency of the turbine and of the bearings; m – the gas that passes through the wheel'),
      warning: L('След дълго каране с газ турбината е нажежена. Оставете двигателя да поработи минута на празен ход.', 'After hard driving the turbine glows. Let the engine idle for a minute.'),
    },
    formula: 'P = η<sub>m</sub> · m · c<sub>p</sub> · (T<sub>3</sub> − T<sub>4</sub>)',
    illustration: turbineFig,
  },
  {
    id: 'wastegate',
    title: L('Прагът и клапанът', 'The threshold and the valve'),
    sentences: [
      L(`При ниски обороти газът е малко и турбината се върти бавно. Пълното налягане идва чак от ==${from} min⁻¹==.`, `At low engine speed there is little gas and the turbine turns slowly. Full boost comes only from ==${from} min⁻¹==.`),
      L('Повече газ значи повече въздух, а повече въздух – още повече газ. Без спирачка валът би се развъртял, докато се счупи.', 'More gas means more air, and more air still more gas. Left alone the shaft would speed up until it broke.'),
      L(`Затова има **предпазен клапан** (wastegate). При ${fmt(DEFAULT_CONFIG.gateBar, 1)} bar налягането надвива пружината и пръчката го отваря.`, `That is what the **wastegate** is for. At ${fmt(DEFAULT_CONFIG.gateBar, 1)} bar the pressure beats the spring and the rod opens it.`),
      L(`В модела при ${n0} min⁻¹ през него минават __${fmt(100 * B0.bypass)} %__ от газа – право към изхода.`, `In the model __${fmt(100 * B0.bypass)} %__ of the gas passes through it at ${n0} min⁻¹ – straight to the outlet.`),
    ],
    annotations: {
      caption: L('фиг. 4 – клапанът се отваря, налягането остава същото', 'fig. 4 – the valve opens, the boost stays the same'),
      formulaNote: L('x – частта от газа, която минава покрай колелото', 'x – the share of the gas that goes past the wheel'),
      sticky: L('Закъснението след подаване на газ е друго: тогава валът трябва време, за да се развърти.', 'The delay after pressing the pedal is another thing: the shaft needs time to spin up.'),
    },
    formula: 'P<sub>turbine</sub> · (1 − x) = P<sub>compressor</sub>',
    illustration: gateFig,
  },
  {
    id: 'oil',
    title: L('Вал, който плава', 'A shaft that floats'),
    sentences: [
      L('При такива обороти обикновен лагер не издържа дълго. Тук валът се върти в две ==плаващи втулки==.', 'At such a speed an ordinary bearing does not last long. Here the shaft turns in two ==floating bushes==.'),
      L(`Между вала и втулката има ((${fmt(BUSH.gapIn, 2)} mm)) масло, а между втулката и корпуса – още ((${fmt(BUSH.gapOut, 2)} mm)). Метал до метал **не** се допира.`, `There are ((${fmt(BUSH.gapIn, 2)} mm)) of oil between the shaft and the bush and another ((${fmt(BUSH.gapOut, 2)} mm)) between the bush and the housing. Metal does **not** touch metal.`),
      L('Самата втулка също се върти, но по-бавно. Така плъзгането се разделя на две и маслото се грее по-малко.', 'The bush turns too, but slower. So the sliding is shared between two films and the oil heats up less.'),
      L(`Двата маслени слоя и гасят трептенията. Затова пръстът усеща лек луфт на вала – __това е нормално__.`, `The two films also damp vibration. That is why a finger feels a little play in the shaft – __that is normal__.`),
    ],
    annotations: {
      caption: L('фиг. 5 – маслото влиза отгоре и изтича долу', 'fig. 5 – oil comes in on top and runs out below'),
      formulaNote: L('v – скорост на повърхността на шийката', 'v – speed of the surface of the journal'),
      warning: L('Само няколко секунди без масло стигат, за да се повредят втулките.', 'A few seconds without oil are enough to ruin the bushes.'),
    },
    formula: `v = π · d · n = ${fmt(B0.journal)} m/s`,
    illustration: oilFig,
  },
  {
    id: 'limit',
    title: L('Какво спира оборотите', 'What limits the speed'),
    sentences: [
      L(`Валът предава ${fmt(B0.powerKw, 1)} kW с момент само ==${fmt(B0.T, 1)} N·m== – колкото с два пръста. Това е цената на високите обороти: силата е малка.`, `The shaft carries ${fmt(B0.powerKw, 1)} kW with a torque of only ==${fmt(B0.T, 1)} N·m== – as much as two fingers. High speed keeps the force small.`),
      L(`Трудното е за колелата. При ${shaft} 000 min⁻¹ лопатка от 0,9 g тегли навън с __${fmt(bladePull(B0.rpm))} N__.`, `The wheels have the hard part. At ${shaft} 000 min⁻¹ a blade of 0.9 g pulls outwards with __${fmt(bladePull(B0.rpm))} N__.`),
      L(`Напрежението расте с **квадрата** на оборотите: тук то е ${fmt(B0.sigma)} от допустими ${LIMIT.wheelMpa} MPa.`, `The stress grows with the **square** of the speed: here it is ${fmt(B0.sigma)} of an allowed ${LIMIT.wheelMpa} MPa.`),
      L(`Хлабината до корпуса е ((${fmt(COMP.gap, 1)} mm)) при компресора и ((${fmt(TURB.gap, 2)} mm)) при турбината. Изкривен вал или прашинка – и лопатките закачат.`, `The gap to the housing is ((${fmt(COMP.gap, 1)} mm)) at the compressor and ((${fmt(TURB.gap, 2)} mm)) at the turbine. A bent shaft or a grain of dirt, and the blades touch.`),
    ],
    annotations: {
      caption: L('фиг. 6 – лопатките теглят навън', 'fig. 6 – the blades pull outwards'),
      formulaNote: L('ρ – плътност на алуминия; половината – приет дял за изтънено към ръба колело', 'ρ – density of aluminium; the half – an assumed share for a wheel tapered to its rim'),
      sticky: L(`Колелото е ø${CWHEEL.d2} mm – побира се в шепа.`, `The wheel is ø${CWHEEL.d2} mm – it fits in the palm of a hand.`),
    },
    formula: 'σ ≈ ρ · U<sup>2</sup> / 2',
    illustration: limitFig,
  },
];
