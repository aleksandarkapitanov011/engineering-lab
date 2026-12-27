/**
 * Notebook pages of the supercharger: why an engine is fed air under pressure and which way it goes, the pockets, the
 * timing gears, where the pressure comes from, the heat, and the forces with the power. The figures (theoryFigs.ts)
 * are drawn with the model itself; every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { B0, celsius, CLOSED_HALF, DEFAULT_CONFIG, DISPLACEMENT, ENGINE, GAP, GEAR, INLET, POCKET_L, ROTOR } from './params';
import { airFig, boostFig, heatFig, pocketFig, powerFig, timingFig } from './theoryFigs';

const L = (bg: string, en: string): LText => ({ bg, en });
const n0 = fmt(DEFAULT_CONFIG.engineRpm);
const gain = fmt(100 * (B0.airGain - 1));
const closed = fmt((2 * CLOSED_HALF * 180) / Math.PI);

export const theory: TheoryPage[] = [
  {
    id: 'air',
    title: L('Повече въздух – повече мощност', 'More air – more power'),
    sentences: [
      L('Двигателят изгаря толкова гориво, за колкото има **въздух**. Без помощ цилиндрите се пълнят само от атмосферното налягане.', 'An engine burns only as much fuel as it has **air** for. Without help the cylinders are filled by atmospheric pressure alone.'),
      L('Компресорът натъпква в тях повече. Той се върти ==от самия двигател== с ремък – затова помага веднага, още от ниски обороти.', 'A supercharger packs more into them. It is turned ==by the engine itself== with a belt – so it helps at once, from low speed.'),
      L(`В модела въздухът влиза през дроселните клапи, минава покрай двата ротора и излиза отдолу. При ${n0} min⁻¹ двигателят получава __${gain} % повече__ въздух.`, `In the model the air comes in through the throttles, goes round the two rotors and leaves below. At ${n0} min⁻¹ the engine gets __${gain} % more__ air.`),
    ],
    annotations: {
      caption: L('фиг. 1 – от въздухозаборника до колектора', 'fig. 1 – from the scoop to the manifold'),
      formulaNote: L('p, T – налягане и температура (в келвини) след компресора', 'p, T – pressure and temperature (in kelvin) after the supercharger'),
      sticky: L('Турбокомпресорът прави същото, но се върти от изгорелите газове.', 'A turbocharger does the same, but is turned by the exhaust gas.'),
    },
    formula: 'm / m<sub>0</sub> = (p / p<sub>0</sub>) · (T<sub>0</sub> / T)',
    illustration: airFig,
  },
  {
    id: 'pockets',
    title: L('Въздухът минава отвън', 'The air goes round the outside'),
    sentences: [
      L('Въздухът **не** минава между роторите. Той се хваща в джоб между две гърбици и стената и се пренася ==по външната страна==.', 'The air does **not** pass between the rotors. It is caught in a pocket between two lobes and the wall and carried ==round the outside==.'),
      L(`Всеки ротор има ${ROTOR.lobes} гърбици, значи ${2 * ROTOR.lobes} джоба за оборот по ${fmt(POCKET_L, 2)} l: общо __${fmt(DISPLACEMENT, 2)} l на оборот__.`, `Each rotor has ${ROTOR.lobes} lobes, so ${2 * ROTOR.lobes} pockets a turn of ${fmt(POCKET_L, 2)} l each: __${fmt(DISPLACEMENT, 2)} l a turn__ in all.`),
      L(`По пътя джобът е затворен от двете страни само за ${closed}° – колкото въздухът да не може да се върне направо.`, `On its way a pocket is shut on both sides for only ${closed}° – just enough that the air cannot run straight back.`),
      L('Обемът на джоба **не** се променя. Компресорът само мести въздух.', 'The volume of the pocket does **not** change. The supercharger only moves air.'),
    ],
    annotations: {
      caption: L('фиг. 2 – джобовете, гледани отпред', 'fig. 2 – the pockets seen from the front'),
      formulaNote: L('A – площта между гърбиците и стената на един ротор', 'A – the area between the lobes and the wall of one rotor'),
      sticky: L('Гърбиците са усукани, за да се отваря джобът постепенно: така компресорът е по-тих.', 'The lobes are twisted so that a pocket opens gradually: that makes the supercharger quieter.'),
    },
    formula: 'V<sub>d</sub> = 2 · A · L,  Q = V<sub>d</sub> · n',
    illustration: pocketFig,
  },
  {
    id: 'timing',
    title: L('Роторите не се допират', 'The rotors never touch'),
    sentences: [
      L(`Между двата ротора остават около ((${fmt(GAP, 1)} mm)). Няма триене и няма нужда от масло във въздуха.`, `About ((${fmt(GAP, 1)} mm)) stays between the two rotors. There is no friction, and no oil is needed in the air.`),
      L(`Разделени ги държат две ==еднакви зъбни колела== с по ${GEAR.z} зъба. Те въртят роторите с еднаква скорост в обратни посоки.`, `Two ==equal gears== of ${GEAR.z} teeth keep them apart. They turn the rotors at the same speed in opposite directions.`),
      L(`Луфтът между зъбите е ${fmt(GEAR.backlash, 2)} mm – по-малък от хлабината между роторите. Ако беше обратното, гърбиците щяха да се удрят.`, `The play between the teeth is ${fmt(GEAR.backlash, 2)} mm – less than the gap between the rotors. The other way round, the lobes would hit each other.`),
      L('През хлабината част от въздуха се връща назад. При ниски обороти това се усеща най-силно.', 'Some of the air leaks back through the gap. It is felt most at low speed.'),
    ],
    annotations: {
      caption: L('фиг. 3 – зъбните колела пред роторите', 'fig. 3 – the gears in front of the rotors'),
      formulaNote: L('a – междуосово разстояние', 'a – centre distance'),
      warning: L('Без масло зъбните колела изгарят и роторите се удрят.', 'Without oil the gears burn out and the rotors collide.'),
    },
    formula: `a = m · z = ${GEAR.m} · ${GEAR.z} = ${GEAR.m * GEAR.z} mm`,
    illustration: timingFig,
  },
  {
    id: 'boost',
    title: L('Откъде идва налягането', 'Where the pressure comes from'),
    sentences: [
      L(`Шайбата на двигателя има ${ENGINE.crankZ} зъба, тази на компресора – ${DEFAULT_CONFIG.pulleyZ}. Затова роторите се въртят ((${fmt(B0.i, 2)} пъти)) по-бързо.`, `The pulley of the engine has ${ENGINE.crankZ} teeth, that of the supercharger ${DEFAULT_CONFIG.pulleyZ}. So the rotors turn ((${fmt(B0.i, 2)} times)) faster.`),
      L(`При ${n0} min⁻¹ те изместват ${fmt(B0.sweptM3Min, 1)} m³ за минута – повече, отколкото двигателят може да погълне при атмосферно налягане.`, `At ${n0} min⁻¹ they sweep ${fmt(B0.sweptM3Min, 1)} m³ a minute – more than the engine can take at atmospheric pressure.`),
      L('Излишъкът се трупа в колектора и ==налягането расте==. С него расте и това, което двигателят поглъща.', 'The surplus piles up in the manifold and ==the pressure rises==. With it rises what the engine takes.'),
      L(`Когато двете се изравнят, налягането спира: __${fmt(B0.boostBar, 2)} bar__ над атмосферното.`, `When the two are equal the pressure stops: __${fmt(B0.boostBar, 2)} bar__ above the atmosphere.`),
    ],
    annotations: {
      caption: L('фиг. 4 – двете линии се срещат в работната точка', 'fig. 4 – the two lines meet at the working point'),
      formulaNote: L('z – зъбите на шайбите', 'z – the teeth of the pulleys'),
      sticky: L('Искаш повече налягане? Слага се по-малка шайба на компресора.', 'Want more pressure? A smaller pulley goes on the supercharger.'),
    },
    formula: 'n<sub>rotor</sub> = n<sub>engine</sub> · z<sub>1</sub> / z<sub>2</sub>',
    illustration: boostFig,
  },
  {
    id: 'heat',
    title: L('Защо въздухът излиза топъл', 'Why the air comes out warm'),
    sentences: [
      L('Когато джобът се отвори към колектора, въздухът под налягане нахлува обратно в него. Роторът трябва да го избута още веднъж – срещу ==пълното налягане==.', 'When a pocket opens to the manifold, the air under pressure rushes back into it. The rotor has to push it out once more – against the ==full pressure==.'),
      L(`Цялата тази работа остава във въздуха като топлина: от ${fmt(celsius(INLET.K))} °C той става __${fmt(celsius(B0.outletK))} °C__.`, `All this work stays in the air as heat: from ${fmt(celsius(INLET.K))} °C it goes to __${fmt(celsius(B0.outletK))} °C__.`),
      L(`При идеално сгъстяване щеше да е ${fmt(celsius(B0.isentropicK))} °C. Разликата е цената на простата конструкция.`, `Perfect compression would give ${fmt(celsius(B0.isentropicK))} °C. The difference is the price of the simple design.`),
      L('Топлият въздух е **по-рядък**. Затова при по-високо налягане между компресора и двигателя се слага охладител.', 'Warm air is **thinner**. That is why at higher pressure a cooler is put between the supercharger and the engine.'),
    ],
    annotations: {
      caption: L('фиг. 5 – температурата расте с налягането', 'fig. 5 – the temperature rises with the pressure'),
      formulaNote: L('k = 0,286 за въздух; T₁ в келвини; ηv – каква част от въздуха не се връща', 'k = 0.286 for air; T₁ in kelvin; ηv – the share of the air that does not leak back'),
      warning: L('Прегретият въздух кара горивото да детонира и поврежда буталата.', 'Overheated air makes the fuel knock and damages the pistons.'),
    },
    formula: 'ΔT = k · T<sub>1</sub> · Δp / (p<sub>1</sub> · η<sub>v</sub>)',
    illustration: heatFig,
  },
  {
    id: 'power',
    title: L('Силите и цената', 'The forces and the price'),
    sentences: [
      L(`Под роторите налягането е по-високо, отколкото над тях. То ги бута нагоре с ==${fmt(B0.Fp)} N== всеки – колкото тежат ${fmt(B0.Fp / 9.81)} kg. Държат ги лагерите.`, `The pressure below the rotors is higher than above. It pushes each of them up with ==${fmt(B0.Fp)} N== – the weight of ${fmt(B0.Fp / 9.81)} kg. The bearings hold them.`),
      L(`За да се върти срещу налягането, компресорът иска __${fmt(B0.shaftKw, 0)} kW__ от коляновия вал. Това е момент ${fmt(B0.T, 0)} N·m на шайбата.`, `To turn against the pressure the supercharger needs __${fmt(B0.shaftKw, 0)} kW__ from the crankshaft. That is a torque of ${fmt(B0.T, 0)} N·m at the pulley.`),
      L('Допълнителният въздух дава на двигателя няколко пъти повече. Но мощността за компресора се плаща винаги, когато има налягане.', 'The extra air gives the engine several times more. But the power for the supercharger is paid whenever there is pressure.'),
      L('При спокойно каране един обходен клапан пуска въздуха обратно към входа: налягането пада и роторите се въртят почти на празно.', 'In gentle driving a bypass valve lets the air back to the inlet: the pressure drops and the rotors turn almost idle.'),
    ],
    annotations: {
      caption: L('фиг. 6 – силите растат с оборотите', 'fig. 6 – the forces grow with the speed'),
      formulaNote: L('Vd·n – изметеният обем за секунда; η = 0,9 – приет к.п.д.', 'Vd·n – the volume swept a second; η = 0.9 – an assumed efficiency'),
      sticky: L('Моделът е без обходен клапан: той стои в колектора.', 'The model has no bypass valve: it sits in the manifold.'),
    },
    formula: 'P = V<sub>d</sub> · n · Δp / η',
    illustration: powerFig,
  },
];
