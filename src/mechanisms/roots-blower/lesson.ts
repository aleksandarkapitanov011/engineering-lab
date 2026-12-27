/**
 * Lesson on the engine-driven supercharger at three levels (docs/education-framework.md): why an engine is fed air under
 * pressure, the pockets of the lobe rotors, the timing gears, the balance with the engine, the heat of compression
 * outside the machine, the power, the forces on the bearings and what goes wrong in service. Every worked problem is
 * recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { bearingL10h, beltSpeed, blowerFlowM3Min, blowerPowerKw, isentropicOutletK, lobeOutletK, torqueFromPower } from '../../core/engineering';
import { A, B0, BRG_FRONT, celsius, DISPLACEMENT, ENGINE, GAP, GEAR, INLET, PULLEY, PULLEY_PD, ROTOR } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const g3 = (v: number, d = 0): [string, string] => [nb(v, d), ne(v, d)];
const [boostBg, boostEn] = g3(B0.boostBar, 2);
const [volBg, volEn] = g3(DISPLACEMENT, 2);

export const lesson: LessonDef = {
  sections: {
    what: [
      p('**Компресорът** (на английски supercharger) е въздушна помпа, която двигателят върти сам, обикновено с ремък. Той подава в цилиндрите повече въздух, отколкото те биха поели от атмосферата.', 'A **supercharger** is an air pump that the engine turns itself, usually with a belt. It feeds the cylinders more air than they would take from the atmosphere.'),
      p(`Моделът е от вида с гърбични ротори (тип Рутс): два ротора с по ${ROTOR.lobes} усукани гърбици в общ корпус. За един оборот те преместват ${volBg} l въздух.`, `The model is of the lobe-rotor (Roots) type: two rotors with ${ROTOR.lobes} twisted lobes each in one casing. In one turn they move ${volEn} l of air.`, 'intermediate'),
      p('Има и други видове: с винтови ротори, които сгъстяват въздуха вътре в себе си, и центробежни – с бързо въртящо се колело като в турбокомпресор. Гърбичният е обемна машина без вътрешно сгъстяване.', 'There are other kinds: screw rotors, which compress the air inside the machine, and centrifugal ones with a fast wheel as in a turbocharger. The lobe type is a positive-displacement machine without internal compression.', 'engineer'),
    ],
    purpose: [
      p('Повече въздух значи повече изгорено гориво и повече мощност от същия двигател. Помощта идва веднага, още от ниски обороти.', 'More air means more fuel burnt and more power from the same engine. The help comes at once, from low speed.'),
      p(`В работната точка на модела двигателят от ${nb(ENGINE.litres, 1)} l получава ${nb(100 * (B0.airGain - 1))} % повече въздух при свръхналягане ${boostBg} bar.`, `At the working point of the model the ${ne(ENGINE.litres, 1)} l engine gets ${ne(100 * (B0.airGain - 1))} % more air at a boost of ${boostEn} bar.`, 'intermediate'),
    ],
    components: [
      p('Корпус с два отвора, два ротора, две еднакви зъбни колела, лагери и уплътнения, входящ вал с шайба за ремъка, а отгоре – въздухозаборник с дроселни клапи.', 'A casing with two bores, two rotors, two equal gears, bearings and seals, an input shaft with the belt pulley, and on top a scoop with throttles.'),
      p(`Зъбните колела са с модул ${GEAR.m} и ${GEAR.z} зъба, на междуосово разстояние ${A} mm. Предните лагери 6205 държат роторите и надлъжно; задните 6204 са плаващи, за да може роторът да се удължи, когато се загрее.`, `The gears have module ${GEAR.m} and ${GEAR.z} teeth, at a centre distance of ${A} mm. The front bearings 6205 also hold the rotors lengthwise; the rear ones 6204 float, so that a rotor can grow as it warms up.`, 'intermediate'),
    ],
    principle: [
      p('Въздухът влиза отгоре и попада в джоб между две гърбици. Роторът го пренася по външната стена и го изкарва отдолу. Между двата ротора въздух не минава: там гърбиците се зацепват.', 'The air comes in at the top and falls into a pocket between two lobes. The rotor carries it along the outer wall and lets it out below. No air passes between the two rotors: there the lobes mesh.'),
      p('Самият компресор не сгъстява въздуха, а само го мести. Налягането расте в колектора, защото пристига повече въздух, отколкото двигателят поглъща. Щом двете се изравнят, налягането спира да расте.', 'The supercharger itself does not compress the air, it only moves it. The pressure rises in the manifold because more air arrives than the engine takes. Once the two are equal the pressure stops rising.', 'intermediate'),
      p('Когато джобът се отвори към колектора, въздухът под налягане нахлува обратно в него и го изравнява скокообразно. После роторът избутва целия обем срещу пълната разлика в налягането: работата е Vd·Δp, а не по-малката работа на постепенното сгъстяване.', 'When a pocket opens to the manifold, the air under pressure rushes back and equalises it in one jump. Then the rotor pushes the whole volume out against the full pressure difference: the work is Vd·Δp, not the smaller work of gradual compression.', 'engineer'),
    ],
    sequence: [
      p('Педалът отваря клапите. Ремъкът върти шайбата, шайбата – входящия вал и водещия ротор. Зъбните колела въртят втория ротор обратно. Джобовете се пълнят отгоре и се изпразват отдолу, шест пъти за оборот.', 'The pedal opens the throttles. The belt turns the pulley, the pulley turns the input shaft and the drive rotor. The gears turn the second rotor the other way. The pockets fill at the top and empty below, six times a turn.'),
      p('Когато педалът се пусне, обходен клапан в колектора свързва изхода с входа. Налягането пада и компресорът почти не товари двигателя.', 'When the pedal is released, a bypass valve in the manifold joins the outlet to the inlet. The pressure drops and the supercharger hardly loads the engine.', 'intermediate'),
    ],
    applications: [
      p('Спортни и състезателни автомобили, по-стари дизелови камиони и автобуси.', 'Sports and racing cars, older diesel trucks and buses.'),
      p('Същите машини работят и в промишлеността: подават въздух в пречиствателни станции, пренасят прахове по тръби, помагат на вакуумни помпи.', 'The same machines work in industry too: they blow air into water treatment plants, carry powders through pipes and help vacuum pumps.', 'intermediate'),
    ],
    advantages: [
      p('Помага веднага, без забавяне. Проста и здрава машина: роторите не се допират и не се износват.', 'It helps at once, without delay. A simple and tough machine: the rotors do not touch and do not wear.'),
      p('Подаденият обем е почти пропорционален на оборотите, затова налягането е почти едно и също в широк обхват и двигателят дърпа равномерно.', 'The volume it delivers is nearly proportional to the speed, so the pressure is much the same over a wide range and the engine pulls evenly.', 'intermediate'),
    ],
    disadvantages: [
      p('Взема мощност от двигателя, тежи, заема място отгоре и шуми.', 'It takes power from the engine, it is heavy, it takes up space on top and it is noisy.'),
      p(`Загрява въздуха повече от другите видове: тук до ${nb(celsius(B0.outletK))} °C вместо ${nb(celsius(B0.isentropicK))} °C при идеално сгъстяване. Затова се ползва за малко налягане, обикновено под 0,8 bar без охладител.`, `It heats the air more than the other kinds: here to ${ne(celsius(B0.outletK))} °C instead of ${ne(celsius(B0.isentropicK))} °C with perfect compression. So it is used for low pressure, usually below 0.8 bar without a cooler.`, 'engineer'),
    ],
    failures: [
      p('Скъсан или прескачащ ремък, изтекло масло от зъбните колела, износени лагери, които шумят.', 'A broken or jumping belt, oil lost from the gears, worn bearings that rumble.'),
      p('Когато лагерите се износят, хлабината между роторите се мести и гърбиците се докосват: чува се остъргване, а по въздуха излиза алуминиев прах. Малко камъче, минало през входа, прави същото за секунда.', 'When the bearings wear, the gap between the rotors shifts and the lobes touch: there is a scraping noise and aluminium dust in the air. A small stone through the inlet does the same in a second.', 'intermediate'),
      p('Прекалено малка шайба вдига едновременно оборотите, налягането, температурата и опъна на ремъка. Животът на лагера зад шайбата пада с третата степен на товара.', 'Too small a pulley raises the speed, the pressure, the temperature and the belt tension all at once. The life of the bearing behind the pulley falls with the cube of the load.', 'engineer'),
    ],
    diagnostics: [
      p('Манометърът на колектора показва дали компресорът дава обичайното си налягане. По-ниско: приплъзва ремъкът, отворен е обходният клапан или нещо изпуска.', 'The gauge on the manifold shows whether the supercharger gives its usual pressure. Lower: the belt slips, the bypass valve is open or something leaks.'),
      p(`При спрян двигател и свален ремък шайбата се върти на ръка – леко и без остъргване. Хлабината между гърбиците се мери с луфтомер: около ${nb(GAP, 1)} mm от двете страни.`, `With the engine stopped and the belt off, the pulley turns by hand – easily and without scraping. The gap between the lobes is measured with feeler gauges: about ${ne(GAP, 1)} mm on both sides.`, 'intermediate'),
    ],
    maintenance: [
      p('Проверява се нивото на маслото в капака през прозорчето, опънът и състоянието на ремъка, и дали въздушният филтър е чист.', 'Check the oil level in the cover through the glass, the tension and condition of the belt, and that the air filter is clean.'),
      p('Маслото се сменя по предписанието на производителя на уреда. При всяко отваряне се сменят уплътненията, а зъбните колела се сглобяват по старите си белези, за да не се размести хлабината.', 'The oil is changed as the maker of the unit prescribes. Each time it is opened the seals are replaced, and the gears go back on their old marks so that the gap does not shift.', 'intermediate'),
    ],
  },
  formulas: [
    {
      id: 'speed', name: L('Обороти на роторите', 'Rotor speed'), expression: 'n₂ = n₁ · z₁ / z₂', level: 'beginner',
      symbols: [
        { symbol: 'n₁', meaning: L('обороти на двигателя', 'engine speed'), unit: 'min⁻¹' },
        { symbol: 'z₁', meaning: L('зъби на шайбата на двигателя', 'teeth of the engine pulley'), unit: '–' },
        { symbol: 'z₂', meaning: L('зъби на шайбата на компресора', 'teeth of the supercharger pulley'), unit: '–' },
      ],
    },
    {
      id: 'flow', name: L('Изметен обем за минута', 'Volume swept a minute'), expression: 'Q = Vd · n / 1000', level: 'beginner',
      symbols: [
        { symbol: 'Vd', meaning: L('обем за един оборот', 'volume in one turn'), unit: 'l' },
        { symbol: 'n', meaning: L('обороти на роторите', 'rotor speed'), unit: 'min⁻¹' },
        { symbol: 'Q', meaning: L('изметен обем', 'swept volume'), unit: 'm³/min' },
      ],
    },
    {
      id: 'power', name: L('Мощност за преместване на въздуха', 'Power to move the air'), expression: 'P = Vd · n / 60 · Δp / 10', level: 'intermediate',
      symbols: [
        { symbol: 'Δp', meaning: L('свръхналягане', 'boost'), unit: 'bar' },
        { symbol: 'P', meaning: L('мощност, предадена на въздуха', 'power given to the air'), unit: 'kW' },
      ],
    },
    {
      id: 'torque', name: L('Момент и сила на ремъка', 'Torque and belt force'), expression: 'T = 9549 · P / n,  Fu = 2000 · T / d', level: 'intermediate',
      symbols: [
        { symbol: 'T', meaning: L('момент на шайбата', 'torque at the pulley'), unit: 'N·m' },
        { symbol: 'd', meaning: L('делителен диаметър на шайбата', 'pitch diameter of the pulley'), unit: 'mm' },
        { symbol: 'Fu', meaning: L('въртяща сила на ремъка', 'turning force of the belt'), unit: 'N' },
      ],
    },
    {
      id: 'heat', name: L('Температура на изхода', 'Outlet temperature'), expression: 'T₂ = T₁ · [1 + (γ − 1)/γ · (p₂/p₁ − 1) / ηv]', level: 'engineer',
      symbols: [
        { symbol: 'T₁, T₂', meaning: L('температура преди и след компресора', 'temperature before and after the supercharger'), unit: 'K' },
        { symbol: 'γ', meaning: L('показател на адиабатата за въздух, 1,4', 'heat capacity ratio of air, 1.4'), unit: '–' },
        { symbol: 'p₂/p₁', meaning: L('степен на повишаване на налягането', 'pressure ratio'), unit: '–' },
        { symbol: 'ηv', meaning: L('обемен к.п.д.', 'volumetric efficiency'), unit: '–' },
      ],
    },
    {
      id: 'rotor-force', name: L('Сила от налягането върху ротора', 'Pressure force on a rotor'), expression: 'F = Δp / 10 · D · L', level: 'engineer',
      symbols: [
        { symbol: 'D', meaning: L('външен диаметър на ротора', 'outside diameter of the rotor'), unit: 'mm' },
        { symbol: 'L', meaning: L('дължина на ротора', 'length of the rotor'), unit: 'mm' },
        { symbol: 'F', meaning: L('сила, която лагерите държат', 'force held by the bearings'), unit: 'N' },
      ],
    },
    {
      id: 'life', name: L('Живот на лагер', 'Bearing life'), expression: 'L10h = 10⁶ / (60 · n) · (C / P)³', level: 'engineer', source: 'ISO 281',
      symbols: [
        { symbol: 'C', meaning: L('динамично товарно число от каталога', 'dynamic load rating from the catalogue'), unit: 'N' },
        { symbol: 'P', meaning: L('товар върху лагера', 'load on the bearing'), unit: 'N' },
      ],
    },
  ],
  examples: [
    {
      id: 'speed-model', title: L('Колко бързо се въртят роторите', 'How fast the rotors turn'), level: 'beginner',
      given: [{ symbol: 'n₁', value: 5000, unit: 'min⁻¹' }, { symbol: 'z₁', value: ENGINE.crankZ, unit: '–' }, { symbol: 'z₂', value: PULLEY.z, unit: '–' }],
      steps: [L('Отношението е 60 / 36 = 1,667.', 'The ratio is 60 / 36 = 1.667.'), L('n₂ = 5000 · 1,667 = 8333 min⁻¹ – почти 139 оборота в секунда.', 'n₂ = 5000 · 1.667 = 8333 min⁻¹ – almost 139 turns a second.')],
      answer: { symbol: 'n₂', value: 8333, unit: 'min⁻¹' },
      compute: (g) => (g['n₁'] * g['z₁']) / g['z₂'],
    },
    {
      id: 'flow-model', title: L('Колко въздух мести компресорът', 'How much air the supercharger moves'), level: 'beginner',
      given: [{ symbol: 'Vd', value: 1.86, unit: 'l' }, { symbol: 'n', value: 8333, unit: 'min⁻¹' }],
      steps: [L('Q = 1,86 · 8333 = 15 500 l за минута.', 'Q = 1.86 · 8333 = 15 500 l a minute.'), L('Това са 15,5 m³ – въздухът в малка баня за минута.', 'That is 15.5 m³ – the air of a small bathroom every minute.')],
      answer: { symbol: 'Q', value: 15.5, unit: 'm³/min' },
      compute: (g) => blowerFlowM3Min(g.Vd, g.n),
    },
    {
      id: 'power-model', title: L('Мощност, предадена на въздуха', 'Power given to the air'), level: 'intermediate',
      given: [{ symbol: 'Vd', value: 1.86, unit: 'l' }, { symbol: 'n', value: 8333, unit: 'min⁻¹' }, { symbol: 'Δp', value: 0.57, unit: 'bar' }],
      steps: [L('За секунда: 1,86 · 8333 / 60 = 258,3 l = 0,2583 m³.', 'In a second: 1.86 · 8333 / 60 = 258.3 l = 0.2583 m³.'), L('0,57 bar = 57 kPa. P = 0,2583 · 57 = 14,7 kW.', '0.57 bar = 57 kPa. P = 0.2583 · 57 = 14.7 kW.'), L('С к.п.д. 0,9 на лагерите, колелата и ремъка от коляновия вал се вземат 16,4 kW.', 'With an efficiency of 0.9 for the bearings, gears and belt, 16.4 kW comes from the crankshaft.')],
      answer: { symbol: 'P', value: 14.72, unit: 'kW' },
      compute: (g) => blowerPowerKw(g.Vd, g.n, g['Δp']),
    },
    {
      id: 'belt-model', title: L('Момент и сила на ремъка', 'Torque and belt force'), level: 'intermediate',
      given: [{ symbol: 'P', value: 16.4, unit: 'kW' }, { symbol: 'n', value: 8333, unit: 'min⁻¹' }, { symbol: 'd', value: 91.67, unit: 'mm' }],
      steps: [L('T = 9549 · 16,4 / 8333 = 18,8 N·m.', 'T = 9549 · 16.4 / 8333 = 18.8 N·m.'), L('Fu = 2000 · 18,8 / 91,67 = 410 N. С предварителния опън валът носи около 1,5 пъти повече.', 'Fu = 2000 · 18.8 / 91.67 = 410 N. With the pretension the shaft carries about 1.5 times as much.')],
      answer: { symbol: 'Fu', value: 410, unit: 'N' },
      compute: (g) => (2000 * torqueFromPower(g.P, g.n)) / g.d,
    },
    {
      id: 'heat-model', title: L('Колко се загрява въздухът', 'How warm the air gets'), level: 'engineer',
      given: [{ symbol: 'T₁', value: INLET.K, unit: 'K' }, { symbol: 'p₂/p₁', value: 1.56, unit: '–' }, { symbol: 'ηv', value: 0.88, unit: '–' }],
      steps: [L('(γ − 1)/γ = 0,4 / 1,4 = 0,2857.', '(γ − 1)/γ = 0.4 / 1.4 = 0.2857.'), L('T₂ = 293 · (1 + 0,2857 · 0,56 / 0,88) = 293 · 1,182 = 346 K, тоест 73 °C.', 'T₂ = 293 · (1 + 0.2857 · 0.56 / 0.88) = 293 · 1.182 = 346 K, that is 73 °C.'), L('Идеално: 293 · 1,56^0,2857 = 333 K = 60 °C. Излишните 13 °C са от избутването срещу пълното налягане и от върнатия въздух.', 'Perfect: 293 · 1.56^0.2857 = 333 K = 60 °C. The extra 13 °C come from pushing against the full pressure and from the air that leaks back.')],
      answer: { symbol: 'T₂', value: 346.3, unit: 'K' },
      compute: (g) => lobeOutletK(g['T₁'], g['p₂/p₁'], g['ηv']),
    },
    {
      id: 'force-model', title: L('Силата под ротора', 'The force under a rotor'), level: 'engineer',
      given: [{ symbol: 'Δp', value: 0.57, unit: 'bar' }, { symbol: 'D', value: 119.8, unit: 'mm' }, { symbol: 'L', value: ROTOR.L, unit: 'mm' }],
      steps: [L('0,57 bar = 0,057 N/mm².', '0.57 bar = 0.057 N/mm².'), L('Площта, гледана отдолу: 119,8 · 200 = 23 960 mm².', 'The area seen from below: 119.8 · 200 = 23 960 mm².'), L('F = 0,057 · 23 960 = 1366 N. Делят си я предният и задният лагер.', 'F = 0.057 · 23 960 = 1366 N. The front and the rear bearing share it.')],
      answer: { symbol: 'F', value: 1366, unit: 'N' },
      compute: (g) => (g['Δp'] / 10) * g.D * g.L,
    },
    {
      id: 'life-model', title: L('Живот на лагера зад шайбата', 'Life of the bearing behind the pulley'), level: 'engineer',
      given: [{ symbol: 'C', value: BRG_FRONT.C, unit: 'N' }, { symbol: 'P', value: 1040, unit: 'N' }, { symbol: 'n', value: 8333, unit: 'min⁻¹' }],
      steps: [L('C / P = 14 800 / 1040 = 14,23; на трета степен – 2882.', 'C / P = 14 800 / 1040 = 14.23; cubed – 2882.'), L('L10h = 2882 · 10⁶ / (60 · 8333) = 5764 h при постоянно пълно налягане.', 'L10h = 2882 · 10⁶ / (60 · 8333) = 5764 h at full pressure all the time.'), L('На пътя пълното налягане е малка част от времето, затова реалният живот е по-дълъг.', 'On the road full pressure is a small part of the time, so the real life is longer.')],
      answer: { symbol: 'L10h', value: 5764, unit: 'h' },
      compute: (g) => bearingL10h(g.C, g.P, 'ball', g.n),
    },
  ],
  exercises: [
    {
      id: 'speed-40', level: 'beginner',
      prompt: L('Шайбата на компресора се сменя с по-голяма, с 40 зъба. Двигателят е на 4500 min⁻¹, шайбата му има 60 зъба. Колко се въртят роторите?', 'The pulley of the supercharger is changed for a larger one with 40 teeth. The engine runs at 4500 min⁻¹ and its pulley has 60 teeth. How fast do the rotors turn?'),
      given: [{ symbol: 'n₁', value: 4500, unit: 'min⁻¹' }, { symbol: 'z₁', value: 60, unit: '–' }, { symbol: 'z₂', value: 40, unit: '–' }],
      answer: { symbol: 'n₂', unit: 'min⁻¹' }, hint: L('n₂ = n₁ · z₁ / z₂', 'n₂ = n₁ · z₁ / z₂'),
      explain: L('4500 · 60 / 40 = 6750 min⁻¹.', '4500 · 60 / 40 = 6750 min⁻¹.'), solve: (g) => (g['n₁'] * g['z₁']) / g['z₂'],
    },
    {
      id: 'flow-12', level: 'beginner',
      prompt: L('По-малък компресор мести 1,2 l на оборот и се върти с 9000 min⁻¹. Колко кубични метра въздух измества за минута?', 'A smaller supercharger moves 1.2 l a turn and runs at 9000 min⁻¹. How many cubic metres of air does it sweep a minute?'),
      given: [{ symbol: 'Vd', value: 1.2, unit: 'l' }, { symbol: 'n', value: 9000, unit: 'min⁻¹' }],
      answer: { symbol: 'Q', unit: 'm³/min' }, hint: L('1 m³ = 1000 l', '1 m³ = 1000 l'),
      explain: L('1,2 · 9000 / 1000 = 10,8 m³/min.', '1.2 · 9000 / 1000 = 10.8 m³/min.'), solve: (g) => blowerFlowM3Min(g.Vd, g.n),
    },
    {
      id: 'power-12', level: 'intermediate',
      prompt: L('Същият компресор (1,2 l, 9000 min⁻¹) поддържа 0,5 bar свръхналягане. Каква мощност предава на въздуха?', 'The same supercharger (1.2 l, 9000 min⁻¹) keeps up a boost of 0.5 bar. What power does it give to the air?'),
      given: [{ symbol: 'Vd', value: 1.2, unit: 'l' }, { symbol: 'n', value: 9000, unit: 'min⁻¹' }, { symbol: 'Δp', value: 0.5, unit: 'bar' }],
      answer: { symbol: 'P', unit: 'kW' }, hint: L('P = Vd · n / 60 · Δp / 10', 'P = Vd · n / 60 · Δp / 10'),
      explain: L('180 l/s · 0,05 = 9 kW.', '180 l/s · 0.05 = 9 kW.'), solve: (g) => blowerPowerKw(g.Vd, g.n, g['Δp']),
    },
    {
      id: 'belt-speed', level: 'intermediate',
      prompt: L(`Шайбата е с делителен диаметър ${nb(PULLEY_PD, 2)} mm и се върти с 10 000 min⁻¹. С каква скорост се движи ремъкът?`, `The pulley has a pitch diameter of ${ne(PULLEY_PD, 2)} mm and turns at 10 000 min⁻¹. How fast does the belt run?`),
      given: [{ symbol: 'd', value: 91.67, unit: 'mm' }, { symbol: 'n', value: 10000, unit: 'min⁻¹' }],
      answer: { symbol: 'v', unit: 'm/s' }, hint: L('v = π · d · n / 60 000', 'v = π · d · n / 60 000'),
      explain: L('π · 91,67 · 10 000 / 60 000 = 48 m/s – близо до границата от 50 m/s, приета в модела.', 'π · 91.67 · 10 000 / 60 000 = 48 m/s – close to the 50 m/s limit assumed in the model.'), solve: (g) => beltSpeed(g.d, g.n),
    },
    {
      id: 'heat-18', level: 'engineer',
      prompt: L('Въздух от 293 K се вдига до 1,8 пъти по-високо налягане с обемен к.п.д. 0,85. Каква е температурата на изхода?', 'Air at 293 K is raised to 1.8 times its pressure with a volumetric efficiency of 0.85. What is the outlet temperature?'),
      given: [{ symbol: 'T₁', value: 293, unit: 'K' }, { symbol: 'p₂/p₁', value: 1.8, unit: '–' }, { symbol: 'ηv', value: 0.85, unit: '–' }],
      answer: { symbol: 'T₂', unit: 'K' }, hint: L('T₂ = T₁ · [1 + 0,2857 · (p₂/p₁ − 1) / ηv]', 'T₂ = T₁ · [1 + 0.2857 · (p₂/p₁ − 1) / ηv]'),
      explain: L('293 · (1 + 0,2857 · 0,8 / 0,85) = 372 K, тоест 99 °C – тук вече трябва охладител.', '293 · (1 + 0.2857 · 0.8 / 0.85) = 372 K, that is 99 °C – a cooler is needed here.'), solve: (g) => lobeOutletK(g['T₁'], g['p₂/p₁'], g['ηv']),
    },
    {
      id: 'ideal-18', level: 'engineer',
      prompt: L('А каква би била температурата при идеално (адиабатно) сгъстяване до същото налягане?', 'And what would the temperature be with perfect (isentropic) compression to the same pressure?'),
      given: [{ symbol: 'T₁', value: 293, unit: 'K' }, { symbol: 'p₂/p₁', value: 1.8, unit: '–' }],
      answer: { symbol: 'T₂', unit: 'K' }, hint: L('T₂ = T₁ · (p₂/p₁)^0,2857', 'T₂ = T₁ · (p₂/p₁)^0.2857'),
      explain: L('293 · 1,8^0,2857 = 347 K = 74 °C: с 25 °C по-малко.', '293 · 1.8^0.2857 = 347 K = 74 °C: 25 °C less.'), solve: (g) => isentropicOutletK(g['T₁'], g['p₂/p₁']),
    },
  ],
  quiz: [
    {
      level: 'beginner', q: L('Кое върти компресора?', 'What turns the supercharger?'),
      options: [L('Двигателят, с ремък от коляновия вал', 'The engine, with a belt from the crankshaft'), L('Изгорелите газове', 'The exhaust gas'), L('Вятърът от движението', 'The wind of driving')], correct: 0,
      explain: L('С изгорелите газове се върти турбокомпресорът. Този компресор е свързан направо с двигателя, затова помага веднага.', 'It is the turbocharger that the exhaust turns. This supercharger is tied directly to the engine, so it helps at once.'),
    },
    {
      level: 'beginner', q: L('Откъде минава въздухът?', 'Which way does the air go?'),
      options: [L('По външните стени, в джобовете между гърбиците', 'Along the outer walls, in the pockets between the lobes'), L('През средата, между двата ротора', 'Through the middle, between the two rotors'), L('През валовете', 'Through the shafts')], correct: 0,
      explain: L('В средата гърбиците се зацепват и не оставят място. Въздухът се пренася отвън.', 'In the middle the lobes mesh and leave no room. The air is carried round the outside.'),
    },
    {
      level: 'beginner', q: L('Как се получава по-високо налягане?', 'How do you get a higher pressure?'),
      options: [L('С по-малка шайба на компресора', 'With a smaller pulley on the supercharger'), L('С по-голяма шайба на компресора', 'With a larger pulley on the supercharger'), L('С по-дълъг ремък', 'With a longer belt')], correct: 0,
      explain: L('По-малката шайба прави повече обороти за един оборот на двигателя: роторите подават повече въздух.', 'The smaller pulley makes more turns for one turn of the engine: the rotors deliver more air.'),
    },
    {
      level: 'intermediate', q: L('За какво служат двете еднакви зъбни колела?', 'What are the two equal gears for?'),
      options: [L('Държат роторите в такт, за да не се допират', 'They keep the rotors in time so that they never touch'), L('Увеличават оборотите', 'They raise the speed'), L('Изпомпват масло към роторите', 'They pump oil to the rotors')], correct: 0,
      explain: L('Колелата са еднакви, значи отношението е 1:1. Тяхната работа е да пазят хлабината.', 'The gears are equal, so the ratio is 1:1. Their job is to keep the gap.'),
    },
    {
      level: 'intermediate', q: L('Къде расте налягането?', 'Where does the pressure rise?'),
      options: [L('В колектора, след компресора', 'In the manifold, after the supercharger'), L('В джоба, докато пътува', 'In the pocket on its way'), L('Във въздухозаборника', 'In the scoop')], correct: 0,
      explain: L('Обемът на джоба не се променя. Въздухът се трупа след компресора, защото двигателят не успява да го погълне.', 'The volume of the pocket does not change. The air piles up after the supercharger because the engine cannot take it all.'),
    },
    {
      level: 'intermediate', q: L('Защо задните лагери се оставят да се плъзгат в отворите си?', 'Why may the rear bearings slide in their bores?'),
      options: [L('За да може роторът да се удължи, когато се загрее', 'So that the rotor can grow longer when it warms up'), L('За да се сменят по-лесно', 'To make them easier to replace'), L('За да намалят шума', 'To make less noise')], correct: 0,
      explain: L('Алуминиевият ротор се удължава с десети от милиметъра. Ако и двата края бяха закрепени, той щеше да опре в плочата.', 'The aluminium rotor grows by tenths of a millimetre. If both ends were held, it would run into the plate.'),
    },
    {
      level: 'engineer', q: L('Защо този компресор загрява въздуха повече от винтовия?', 'Why does this supercharger heat the air more than a screw type?'),
      options: [L('Избутва целия обем срещу пълното налягане, без да го е сгъстил преди това', 'It pushes the whole volume out against the full pressure without compressing it first'), L('Роторите му се трият един в друг', 'Its rotors rub on each other'), L('Върти се по-бързо', 'It turns faster')], correct: 0,
      explain: L('Работата е Vd·Δp. При вътрешно сгъстяване налягането расте постепенно и работата е по-малка.', 'The work is Vd·Δp. With internal compression the pressure rises gradually and the work is smaller.'),
    },
    {
      level: 'engineer', q: L('Хлабината между роторите се удвоява от износване. Кога се усеща най-много?', 'Wear doubles the gap between the rotors. When is it felt most?'),
      options: [L('При ниски обороти', 'At low speed'), L('При високи обороти', 'At high speed'), L('Еднакво навсякъде', 'The same everywhere')], correct: 0,
      explain: L('Изтичането зависи от налягането, а не от оборотите. При ниски обороти подаденият въздух е малко и загубата е по-голяма част от него.', 'The leakage depends on the pressure, not on the speed. At low speed little air is delivered, so the loss is a larger share of it.'),
    },
    {
      level: 'engineer', q: L('Товарът върху лагера зад шайбата расте с 26 %. Какво става с живота му?', 'The load on the bearing behind the pulley grows by 26 %. What happens to its life?'),
      options: [L('Намалява наполовина', 'It halves'), L('Намалява с 26 %', 'It drops by 26 %'), L('Не се променя', 'It stays the same')], correct: 0,
      explain: L('Животът на сачмен лагер е обратен на третата степен на товара: 1,26³ = 2.', 'The life of a ball bearing goes with the inverse cube of the load: 1.26³ = 2.'),
    },
  ],
};
