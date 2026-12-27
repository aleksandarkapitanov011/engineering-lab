/**
 * Lesson on the turbocharger at three levels (docs/education-framework.md): the energy of the exhaust gas, speed that
 * becomes pressure, the turbine, the threshold and the wastegate, the bearings in oil, the stresses at 100 000 min⁻¹
 * and what goes wrong in service. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { compressorOutletK, compressorPowerKw, engineAirKgS, shaftTorsionStress, tipSpeed, torqueFromPower, turbineOutletK, wheelPressureRatio } from '../../core/engineering';
import { B0, celsius, CWHEEL, DEFAULT_CONFIG, ENGINE, GAS, INLET, LIMIT, SHAFT, threshold, TWHEEL, wheelStress } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const from = threshold(DEFAULT_CONFIG) ?? 0;

export const lesson: LessonDef = {
  sections: {
    what: [
      p('**Турбокомпресорът** е въздушна помпа, която се върти от отработилия газ на двигателя. Газът върти турбинно колело, а то – чрез общ вал – компресорно колело, което натъпква въздух в цилиндрите.', 'A **turbocharger** is an air pump turned by the engine’s exhaust gas. The gas turns a turbine wheel, and that – through a common shaft – a compressor wheel, which packs air into the cylinders.'),
      p(`Моделът е за бензинов двигател ${nb(ENGINE.litres, 1)} l: компресорно колело ø${CWHEEL.d2} mm, турбинно ø${TWHEEL.d2} mm, вграден предпазен клапан.`, `The model suits a ${ne(ENGINE.litres, 1)} l petrol engine: a compressor wheel of ø${CWHEEL.d2} mm, a turbine wheel of ø${TWHEEL.d2} mm, a built-in wastegate.`, 'intermediate'),
      p('И двете колела са радиални турбомашини: те работят със скоростта на газа, а не с обеми, затова налягането зависи от квадрата на оборотите. Това ги отличава от обемните компресори с ремък.', 'Both wheels are radial turbomachines: they work with the speed of the gas, not with volumes, so the pressure depends on the square of the speed. That sets them apart from belt-driven positive-displacement superchargers.', 'engineer'),
    ],
    purpose: [
      p('Повече въздух значи повече изгорено гориво и повече мощност от същия двигател. Малък двигател с турбо дърпа като голям, а при спокойно каране харчи като малък.', 'More air means more fuel burnt and more power from the same engine. A small engine with a turbo pulls like a large one, and in gentle driving burns as little as a small one.'),
      p(`В работната точка на модела двигателят получава ${nb(100 * (B0.airGain - 1))} % повече въздух при свръхналягане ${nb(B0.boostBar, 1)} bar.`, `At the working point of the model the engine gets ${ne(100 * (B0.airGain - 1))} % more air at a boost of ${ne(B0.boostBar, 1)} bar.`, 'intermediate'),
    ],
    components: [
      p('Две колела на общ вал, два корпуса с форма на охлюв, лагерен корпус с масло между тях, предпазен клапан със задвижка.', 'Two wheels on a common shaft, two housings shaped like a snail, a bearing housing with oil between them, a wastegate with its actuator.'),
      p(`Валът ø${SHAFT.d} mm плава в две бронзови втулки, а осев лагер го държи надлъжно. Уплътненията са разрязани пръстени като буталните. Тънък щит пази маслото от топлината на турбината.`, `The ø${SHAFT.d} mm shaft floats in two bronze bushes and a thrust bearing holds it lengthwise. The seals are split rings like those of a piston. A thin shield keeps the heat of the turbine away from the oil.`, 'intermediate'),
      p(`Турбинното колело е от никелова сплав, защото при 900 °C стоманата губи якостта си. Компресорното е от алуминий: по-леко, значи по-малко натоварено и по-бързо за развъртане.`, `The turbine wheel is of a nickel alloy, because steel loses its strength at 900 °C. The compressor wheel is aluminium: lighter, so less stressed and quicker to spin up.`, 'engineer'),
    ],
    principle: [
      p('Горещият газ минава навътре през турбинното колело и го бута. На другия край компресорното колело засмуква въздух по оста и го изхвърля встрани с голяма скорост. В охлюва въздухът се забавя и скоростта му става налягане.', 'The hot gas passes inwards through the turbine wheel and pushes it. At the other end the compressor wheel draws air in along the axis and throws it outwards at high speed. In the scroll the air slows down and its speed becomes pressure.'),
      p('Оборотите на вала не се задават отникъде. Те се наместват сами там, където мощността на турбината е равна на мощността, която компресорът взема.', 'Nothing sets the speed of the shaft. It settles by itself where the power of the turbine equals the power the compressor takes.', 'intermediate'),
      p('Колелото дава на всеки килограм въздух работа ψ·U². Идеалното сгъстяване би ползвало цялата; истинското превръща в налягане частта η, а останалото остава като излишна топлина. Затова T₂ расте по-бързо, отколкото иска самото налягане.', 'The wheel gives each kilogram of air the work ψ·U². Perfect compression would use all of it; the real one turns the share η into pressure and leaves the rest as extra heat. So T₂ rises faster than the pressure alone would need.', 'engineer'),
    ],
    sequence: [
      p('Водачът натиска педала, двигателят изпуска повече газ, турбината ускорява, налягането расте, двигателят получава повече въздух и гориво. Когато налягането стигне зададеното, клапанът се отваря и го задържа.', 'The driver presses the pedal, the engine lets out more gas, the turbine speeds up, the boost rises, the engine gets more air and fuel. When the boost reaches its setting the valve opens and keeps it there.'),
      p(`В модела пълното налягане идва от ${from} min⁻¹ на двигателя. Под този праг газът не стига. Закъснението е друго нещо: времето, за което валът се развърта след подаване на газ, дори когато оборотите са достатъчни.`, `In the model full boost comes from an engine speed of ${from} min⁻¹. Below that threshold there is not enough gas. The lag is another thing: the time the shaft needs to spin up after the pedal is pressed, even when the engine speed is high enough.`, 'intermediate'),
    ],
    applications: [
      p('Почти всички дизелови и повечето нови бензинови автомобили, камиони, трактори, кораби, влакове.', 'Almost all diesel and most new petrol cars, trucks, tractors, ships, trains.'),
      p('Дизеловите двигатели често имат завъртащи се лопатки около турбинното колело вместо клапан: при малко газ процепът се стеснява, при много се отваря.', 'Diesel engines often have turning vanes round the turbine wheel instead of a valve: with little gas the gap narrows, with much gas it opens.', 'intermediate'),
    ],
    advantages: [
      p('Ползва енергия, която иначе отива на вятъра. Лек и малък: побира се в две шепи.', 'It uses energy that would otherwise be lost. Light and small: it fits in two hands.'),
      p('Мощността му не минава през коляновия вал и няма ремък. При това уредът частично заглушава изпускането.', 'Its power does not pass through the crankshaft and there is no belt. It also muffles the exhaust a little.', 'intermediate'),
    ],
    disadvantages: [
      p('Под прага не помага, а след подаване на газ реагира с малко закъснение. Много се нагрява и иска чисто масло.', 'Below the threshold it does not help, and after the pedal is pressed it answers with a small delay. It gets very hot and needs clean oil.'),
      p(`Не е съвсем безплатен: пред турбината налягането се вдига до ${nb(B0.gasBar, 1)} bar и буталата изтласкват газа срещу него. По-тесен турбинен корпус дава по-ранно налягане, но и по-голямо противоналягане.`, `It is not quite free: the pressure before the turbine rises to ${ne(B0.gasBar, 1)} bar and the pistons push the gas out against it. A narrower turbine housing gives earlier boost, but also a higher back pressure.`, 'engineer'),
    ],
    failures: [
      p('Най-често го убива маслото: малко, мръсно или загоряло. Следват предмети, попаднали в колелата, и прегряване.', 'Oil kills it most often: too little, dirty or burnt. Then come objects that get into the wheels, and overheating.'),
      p('Ако двигателят се загаси веднага след силно каране, маслото спира, а турбината е нажежена. Маслото в задната втулка се превръща в кокс и запушва канала. Минута на празен ход го предпазва.', 'If the engine is switched off right after hard driving, the oil stops while the turbine still glows. The oil in the rear bush turns to coke and blocks the channel. A minute of idling prevents that.', 'intermediate'),
      p(`Заял затворен клапан оставя вала да се развърти. Напрежението в колелото расте с U²: при 20 % повече обороти е 1,44 пъти по-голямо. При малко въздух и високо налягане потокът се откъсва от лопатките и се връща на тласъци (помпаж), което разбива осевия лагер.`, `A wastegate stuck shut lets the shaft run away. The stress in the wheel grows with U²: at 20 % more speed it is 1.44 times higher. With little air at high boost the flow breaks away from the blades and comes back in bursts (surge), which hammers the thrust bearing.`, 'engineer'),
    ],
    diagnostics: [
      p('Свистене или вой, син дим и масло в тръбите към двигателя са знак, че турбото или връзките му имат проблем. Преди да се смени, се проверяват маркучите: спукан маркуч също сваля налягането.', 'Whistling or howling, blue smoke and oil in the pipes to the engine are signs of trouble in the turbo or its joints. Check the hoses before replacing it: a split hose lowers the boost too.'),
      p('При студен, спрян двигател валът се хваща с два пръста. Малък напречен луфт е нормален, защото втулките плават. Усеща ли се надлъжен луфт или закачат ли лопатките корпуса, уредът е за ремонт.', 'With the engine cold and stopped, hold the shaft with two fingers. A little sideways play is normal, because the bushes float. If you can feel play along the shaft, or the blades touch the housing, the unit needs repair.', 'intermediate'),
    ],
    maintenance: [
      p('Редовна смяна на маслото и филтрите, чист въздушен филтър, спокойно каране до загряване и кратък празен ход след натоварване.', 'Regular oil and filter changes, a clean air filter, gentle driving until warm and a short idle after a hard run.'),
      p('При смяна на уреда първо се намира причината за повредата. Каналите за масло се почистват, лагерите се пълнят с масло, а двигателят се завърта няколко секунди без палене, докато маслото стигне до тях.', 'When the unit is replaced, first find what broke it. The oil channels are cleaned, the bearings filled with oil, and the engine is cranked for a few seconds without starting until the oil reaches them.', 'intermediate'),
    ],
  },
  formulas: [
    {
      id: 'tip', name: L('Скорост на ръба', 'Speed of the rim'), expression: 'U = π · d · n / 60 000', level: 'beginner',
      symbols: [
        { symbol: 'U', meaning: L('скорост на външния ръб на колелото', 'speed of the wheel’s outer rim'), unit: 'm/s' },
        { symbol: 'd', meaning: L('диаметър на колелото', 'diameter of the wheel'), unit: 'mm' },
        { symbol: 'n', meaning: L('обороти на вала', 'speed of the shaft'), unit: 'min⁻¹' },
      ],
    },
    {
      id: 'engine-air', name: L('Въздух, който двигателят поглъща', 'Air the engine takes'), expression: 'm = V / 2000 · n / 60 · η · p · 10⁵ / (R · T)', level: 'intermediate',
      symbols: [
        { symbol: 'V', meaning: L('работен обем; цилиндрите се пълнят веднъж на два оборота', 'displacement; the cylinders fill once in two turns'), unit: 'l' },
        { symbol: 'η', meaning: L('обемен к.п.д.', 'volumetric efficiency'), unit: '–' },
        { symbol: 'p, T', meaning: L('абсолютно налягане и температура в колектора', 'absolute pressure and temperature in the manifold'), unit: 'bar, K' },
        { symbol: 'R', meaning: L('газова константа на въздуха, 287 J/(kg·K)', 'gas constant of air, 287 J/(kg·K)'), unit: 'J/(kg·K)' },
      ],
    },
    {
      id: 'power', name: L('Мощност и момент', 'Power and torque'), expression: 'P = m · cp · (T₂ − T₁),  T = 9549 · P / n', level: 'intermediate',
      symbols: [
        { symbol: 'm', meaning: L('въздух за секунда', 'air per second'), unit: 'kg/s' },
        { symbol: 'cp', meaning: L('топлоемкост на въздуха, 1005 J/(kg·K)', 'heat capacity of air, 1005 J/(kg·K)'), unit: 'J/(kg·K)' },
        { symbol: 'T₁, T₂', meaning: L('температура преди и след колелото', 'temperature before and after the wheel'), unit: 'K' },
        { symbol: 'P', meaning: L('мощност', 'power'), unit: 'kW' },
      ],
    },
    {
      id: 'ratio', name: L('Степен на сгъстяване', 'Pressure ratio'), expression: 'p₂/p₁ = (1 + η · ψ · U² / (cp · T₁))^3,5', level: 'engineer',
      symbols: [
        { symbol: 'ψ', meaning: L('коефициент на работа на колелото', 'work coefficient of the wheel'), unit: '–' },
        { symbol: 'η', meaning: L('к.п.д. на компресора', 'efficiency of the compressor'), unit: '–' },
      ],
    },
    {
      id: 'heat', name: L('Температура след компресора', 'Temperature behind the compressor'), expression: 'T₂ = T₁ · [1 + ((p₂/p₁)^0,2857 − 1) / η]', level: 'engineer',
      symbols: [
        { symbol: 'T₁', meaning: L('температура на входа', 'inlet temperature'), unit: 'K' },
        { symbol: 'p₂/p₁', meaning: L('степен на сгъстяване (абсолютни налягания)', 'pressure ratio (absolute pressures)'), unit: '–' },
      ],
    },
    {
      id: 'stress', name: L('Напрежение в колелото', 'Stress in the wheel'), expression: 'σ = 0,6 · 0,825 · ρ · U²', level: 'engineer',
      symbols: [
        { symbol: 'ρ', meaning: L('плътност на алуминия, 2700 kg/m³', 'density of aluminium, 2700 kg/m³'), unit: 'kg/m³' },
        { symbol: '0,825', meaning: L('плосък диск с малък отвор: (3 + ν)/4', 'flat disc with a small bore: (3 + ν)/4'), unit: '–' },
        { symbol: '0,6', meaning: L('приет дял за колело, изтънено към ръба', 'assumed share for a wheel tapered to its rim'), unit: '–' },
      ],
    },
  ],
  examples: [
    {
      id: 'tip-model', title: L('Колко бързо лети ръбът', 'How fast the rim flies'), level: 'beginner',
      given: [{ symbol: 'd', value: CWHEEL.d2, unit: 'mm' }, { symbol: 'n', value: 113300, unit: 'min⁻¹' }],
      steps: [L('U = π · 60 · 113 300 / 60 000 = 356 m/s.', 'U = π · 60 · 113 300 / 60 000 = 356 m/s.'), L('Звукът се движи с около 343 m/s: ръбът е по-бърз от него.', 'Sound travels at about 343 m/s: the rim is faster.')],
      answer: { symbol: 'U', value: 356, unit: 'm/s' },
      compute: (g) => tipSpeed(g.d, g.n),
    },
    {
      id: 'air-model', title: L('Въздухът за двигателя', 'The air for the engine'), level: 'intermediate',
      given: [{ symbol: 'V', value: 2, unit: 'l' }, { symbol: 'n', value: 5000, unit: 'min⁻¹' }, { symbol: 'η', value: 0.92, unit: '–' }, { symbol: 'p', value: 2, unit: 'bar' }, { symbol: 'T', value: 324, unit: 'K' }],
      steps: [L('Обем за секунда: 2 / 2000 · 5000 / 60 · 0,92 = 0,0767 m³.', 'Volume a second: 2 / 2000 · 5000 / 60 · 0.92 = 0.0767 m³.'), L('Плътност: 200 000 / (287 · 324) = 2,15 kg/m³.', 'Density: 200 000 / (287 · 324) = 2.15 kg/m³.'), L('m = 0,0767 · 2,15 = 0,165 kg/s – килограм въздух на всеки 6 секунди.', 'm = 0.0767 · 2.15 = 0.165 kg/s – a kilogram of air every 6 seconds.')],
      answer: { symbol: 'm', value: 0.165, unit: 'kg/s' },
      compute: (g) => engineAirKgS(g.V, g.n, g['η'], g.p, g.T),
    },
    {
      id: 'torque-model', title: L('Моментът във вала', 'The torque in the shaft'), level: 'intermediate',
      given: [{ symbol: 'P', value: 14.6, unit: 'kW' }, { symbol: 'n', value: 113300, unit: 'min⁻¹' }],
      steps: [L('T = 9549 · 14,6 / 113 300 = 1,23 N·m.', 'T = 9549 · 14.6 / 113 300 = 1.23 N·m.'), L('При обороти на двигателя (5000 min⁻¹) същата мощност иска 28 N·m. Високите обороти правят вала тънък.', 'At the engine’s speed (5000 min⁻¹) the same power needs 28 N·m. High speed is what makes the shaft thin.')],
      answer: { symbol: 'T', value: 1.23, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'ratio-model', title: L('От скорост към налягане', 'From speed to pressure'), level: 'engineer',
      given: [{ symbol: 'U', value: 356, unit: 'm/s' }, { symbol: 'ψ', value: 0.7, unit: '–' }, { symbol: 'η', value: 0.74, unit: '–' }, { symbol: 'T₁', value: INLET.K, unit: 'K' }],
      steps: [L('Работа за килограм: 0,7 · 356² = 88 700 J.', 'Work per kilogram: 0.7 · 356² = 88 700 J.'), L('0,74 · 88 700 / (1005 · 298) = 0,219.', '0.74 · 88 700 / (1005 · 298) = 0.219.'), L('p₂/p₁ = 1,219^3,5 = 2,0 – тоест 1 bar свръхналягане.', 'p₂/p₁ = 1.219^3.5 = 2.0 – that is a boost of 1 bar.')],
      answer: { symbol: 'p₂/p₁', value: 2, unit: '–' },
      compute: (g) => wheelPressureRatio(g.U, g['ψ'], g['η'], g['T₁']),
    },
    {
      id: 'heat-model', title: L('Колко се загрява въздухът', 'How warm the air gets'), level: 'engineer',
      given: [{ symbol: 'T₁', value: INLET.K, unit: 'K' }, { symbol: 'p₂/p₁', value: 2, unit: '–' }, { symbol: 'η', value: 0.74, unit: '–' }],
      steps: [L('Идеално: 298 · 2^0,2857 = 363 K, с 65 K повече.', 'Perfect: 298 · 2^0.2857 = 363 K, 65 K more.'), L('Наистина: 65 / 0,74 = 88 K. T₂ = 298 + 88 = 386 K = 113 °C.', 'In reality: 65 / 0.74 = 88 K. T₂ = 298 + 88 = 386 K = 113 °C.'), L(`Междинният охладител взема 70 % от това и остават ${nb(celsius(B0.manifoldK))} °C.`, `The intercooler takes 70 % of it and leaves ${ne(celsius(B0.manifoldK))} °C.`)],
      answer: { symbol: 'T₂', value: 386, unit: 'K' },
      compute: (g) => compressorOutletK(g['T₁'], g['p₂/p₁'], g['η']),
    },
    {
      id: 'neck-model', title: L('Усукване в тънката част на вала', 'Twisting in the thin part of the shaft'), level: 'engineer',
      given: [{ symbol: 'T', value: 1.23, unit: 'N·m' }, { symbol: 'd', value: SHAFT.neck, unit: 'mm' }],
      steps: [L('τ = 16 · T / (π · d³) = 16 · 1230 / (π · 5,5³).', 'τ = 16 · T / (π · d³) = 16 · 1230 / (π · 5.5³).'), L(`τ = 19 680 / 522,7 = 37,7 MPa от допустими ${LIMIT.shaftMpa} MPa.`, `τ = 19 680 / 522.7 = 37.7 MPa of an allowed ${LIMIT.shaftMpa} MPa.`)],
      answer: { symbol: 'τ', value: 37.7, unit: 'MPa' },
      compute: (g) => shaftTorsionStress(g.T, g.d),
    },
    {
      id: 'stress-model', title: L('Напрежението в колелото', 'The stress in the wheel'), level: 'engineer',
      given: [{ symbol: 'U', value: 356, unit: 'm/s' }],
      steps: [L('ρ · U² = 2700 · 356² = 342 MPa.', 'ρ · U² = 2700 · 356² = 342 MPa.'), L(`σ = 0,6 · 0,825 · 342 = 169 MPa от допустими ${LIMIT.wheelMpa} MPa.`, `σ = 0.6 · 0.825 · 342 = 169 MPa of an allowed ${LIMIT.wheelMpa} MPa.`), L('Размерът на колелото не участва: важна е само скоростта на ръба.', 'The size of the wheel does not appear: only the speed of its rim matters.')],
      answer: { symbol: 'σ', value: 169.4, unit: 'MPa' },
      compute: (g) => wheelStress(g.U),
    },
  ],
  exercises: [
    {
      id: 'tip-50', level: 'beginner',
      prompt: L('По-малък турбокомпресор има колело ø50 mm и се върти със 150 000 min⁻¹. Каква е скоростта на ръба?', 'A smaller turbocharger has a wheel of ø50 mm and turns at 150 000 min⁻¹. How fast is its rim?'),
      given: [{ symbol: 'd', value: 50, unit: 'mm' }, { symbol: 'n', value: 150000, unit: 'min⁻¹' }],
      answer: { symbol: 'U', unit: 'm/s' }, hint: L('U = π · d · n / 60 000', 'U = π · d · n / 60 000'),
      explain: L('π · 50 · 150 000 / 60 000 = 393 m/s.', 'π · 50 · 150 000 / 60 000 = 393 m/s.'), solve: (g) => tipSpeed(g.d, g.n),
    },
    {
      id: 'turns', level: 'beginner',
      prompt: L('Валът прави 120 000 оборота в минута. Колко са за една секунда?', 'The shaft makes 120 000 turns a minute. How many is that in one second?'),
      given: [{ symbol: 'n', value: 120000, unit: 'min⁻¹' }],
      answer: { symbol: 'f', unit: 's⁻¹' }, hint: L('В минутата има 60 секунди.', 'There are 60 seconds in a minute.'),
      explain: L('120 000 / 60 = 2000 оборота в секунда.', '120 000 / 60 = 2000 turns a second.'), solve: (g) => g.n / 60,
    },
    {
      id: 'air-16', level: 'intermediate',
      prompt: L('Двигател 1,6 l работи при 4000 min⁻¹ с обемен к.п.д. 0,9. В колектора има 1,8 bar (абсолютно) и 320 K. Колко въздух поглъща за секунда?', 'A 1.6 l engine runs at 4000 min⁻¹ with a volumetric efficiency of 0.9. The manifold holds 1.8 bar (absolute) at 320 K. How much air does it take a second?'),
      given: [{ symbol: 'V', value: 1.6, unit: 'l' }, { symbol: 'n', value: 4000, unit: 'min⁻¹' }, { symbol: 'η', value: 0.9, unit: '–' }, { symbol: 'p', value: 1.8, unit: 'bar' }, { symbol: 'T', value: 320, unit: 'K' }],
      answer: { symbol: 'm', unit: 'kg/s' }, hint: L('m = V / 2000 · n / 60 · η · p · 10⁵ / (287 · T)', 'm = V / 2000 · n / 60 · η · p · 10⁵ / (287 · T)'),
      explain: L('0,048 m³/s · 1,96 kg/m³ = 0,094 kg/s.', '0.048 m³/s · 1.96 kg/m³ = 0.094 kg/s.'), solve: (g) => engineAirKgS(g.V, g.n, g['η'], g.p, g.T),
    },
    {
      id: 'power-12', level: 'intermediate',
      prompt: L('Компресор подава 0,12 kg/s въздух от 293 K при степен на сгъстяване 1,8 и к.п.д. 0,72. Каква мощност взема?', 'A compressor delivers 0.12 kg/s of air from 293 K at a pressure ratio of 1.8 with an efficiency of 0.72. What power does it take?'),
      given: [{ symbol: 'm', value: 0.12, unit: 'kg/s' }, { symbol: 'T₁', value: 293, unit: 'K' }, { symbol: 'p₂/p₁', value: 1.8, unit: '–' }, { symbol: 'η', value: 0.72, unit: '–' }],
      answer: { symbol: 'P', unit: 'kW' }, hint: L('Първо ΔT = T₁ · ((p₂/p₁)^0,2857 − 1) / η, после P = m · 1,005 · ΔT', 'First ΔT = T₁ · ((p₂/p₁)^0.2857 − 1) / η, then P = m · 1.005 · ΔT'),
      explain: L('ΔT = 293 · 0,183 / 0,72 = 74,4 K; P = 0,12 · 1,005 · 74,4 = 9,0 kW.', 'ΔT = 293 · 0.183 / 0.72 = 74.4 K; P = 0.12 · 1.005 · 74.4 = 9.0 kW.'), solve: (g) => compressorPowerKw(g.m, g['T₁'], g['p₂/p₁'], g['η']),
    },
    {
      id: 'heat-25', level: 'engineer',
      prompt: L('Състезателен двигател иска степен на сгъстяване 2,5 при вход 293 K и к.п.д. 0,70. Каква е температурата след компресора?', 'A racing engine needs a pressure ratio of 2.5 with air at 293 K and an efficiency of 0.70. What is the temperature behind the compressor?'),
      given: [{ symbol: 'T₁', value: 293, unit: 'K' }, { symbol: 'p₂/p₁', value: 2.5, unit: '–' }, { symbol: 'η', value: 0.7, unit: '–' }],
      answer: { symbol: 'T₂', unit: 'K' }, hint: L('T₂ = T₁ · [1 + ((p₂/p₁)^0,2857 − 1) / η]', 'T₂ = T₁ · [1 + ((p₂/p₁)^0.2857 − 1) / η]'),
      explain: L('293 · (1 + 0,299 / 0,70) = 418 K = 145 °C – без охладител двигателят ще детонира.', '293 · (1 + 0.299 / 0.70) = 418 K = 145 °C – without an intercooler the engine will knock.'), solve: (g) => compressorOutletK(g['T₁'], g['p₂/p₁'], g['η']),
    },
    {
      id: 'gas-out', level: 'engineer',
      prompt: L('Газ с 1173 K се разширява в турбината 1,9 пъти при к.п.д. 0,68. С каква температура излиза?', 'Gas at 1173 K expands 1.9 times in the turbine with an efficiency of 0.68. At what temperature does it leave?'),
      given: [{ symbol: 'T₃', value: GAS.K, unit: 'K' }, { symbol: 'p₃/p₄', value: 1.9, unit: '–' }, { symbol: 'η', value: 0.68, unit: '–' }],
      answer: { symbol: 'T₄', unit: 'K' }, hint: L('T₄ = T₃ · [1 − η · (1 − (p₃/p₄)^−0,248)]', 'T₄ = T₃ · [1 − η · (1 − (p₃/p₄)^−0.248)]'),
      explain: L('1,9^−0,248 = 0,853; T₄ = 1173 · (1 − 0,68 · 0,147) = 1056 K = 783 °C.', '1.9^−0.248 = 0.853; T₄ = 1173 · (1 − 0.68 · 0.147) = 1056 K = 783 °C.'), solve: (g) => turbineOutletK(g['T₃'], g['p₃/p₄'], g['η']),
    },
  ],
  quiz: [
    {
      level: 'beginner', q: L('Кое върти турбокомпресора?', 'What turns the turbocharger?'),
      options: [L('Отработилият газ', 'The exhaust gas'), L('Ремък от коляновия вал', 'A belt from the crankshaft'), L('Електромотор', 'An electric motor')], correct: 0,
      explain: L('Газът излиза с голяма скорост и температура и върти турбинното колело. С ремък се върти другият вид компресор.', 'The gas leaves fast and hot and turns the turbine wheel. It is the other kind of supercharger that has a belt.'),
    },
    {
      level: 'beginner', q: L('Смесват ли се въздухът и отработилият газ в турбото?', 'Do the air and the exhaust gas mix in the turbo?'),
      options: [L('Не, свързва ги само валът', 'No, only the shaft joins them'), L('Да, затова мощността расте', 'Yes, that is why the power rises'), L('Само при високи обороти', 'Only at high speed')], correct: 0,
      explain: L('Всяко колело е в свой корпус. Между тях са лагерният корпус и уплътненията.', 'Each wheel has a housing of its own. The bearing housing and the seals lie between them.'),
    },
    {
      level: 'beginner', q: L('Защо след силно каране се оставя двигателят да поработи на празен ход?', 'Why let the engine idle after hard driving?'),
      options: [L('За да охлади маслото лагерите на нажеженото турбо', 'So that the oil cools the bearings of the hot turbo'), L('За да се напълни акумулаторът', 'To charge the battery'), L('За да изгори останалото гориво', 'To burn the rest of the fuel')], correct: 0,
      explain: L('Спре ли маслото веднага, остатъкът в задната втулка загаря и запушва канала.', 'If the oil stops at once, what is left in the rear bush burns and blocks the channel.'),
    },
    {
      level: 'intermediate', q: L('Какво прави предпазният клапан (wastegate)?', 'What does the wastegate do?'),
      options: [L('Пуска част от газа покрай турбинното колело', 'It lets part of the gas past the turbine wheel'), L('Изпуска сгъстен въздух навън', 'It lets compressed air out'), L('Спира маслото', 'It stops the oil')], correct: 0,
      explain: L('По-малко газ през колелото значи по-малка мощност на вала, затова налягането остава колкото е зададено.', 'Less gas through the wheel means less power on the shaft, so the boost stays at its setting.'),
    },
    {
      level: 'intermediate', q: L('Къде скоростта на въздуха става налягане?', 'Where does the speed of the air become pressure?'),
      options: [L('В процепа след колелото и в охлюва, където въздухът се забавя', 'In the gap behind the wheel and in the scroll, where the air slows down'), L('Във въздушния филтър', 'In the air filter'), L('В цилиндрите', 'In the cylinders')], correct: 0,
      explain: L('Охлювът се разширява към изхода. Въздухът се забавя и налягането му расте.', 'The scroll widens towards its outlet. The air slows down and its pressure rises.'),
    },
    {
      level: 'intermediate', q: L('Валът има лек напречен луфт, но лопатките не закачат. Какво значи това?', 'The shaft has a little sideways play, but the blades do not touch. What does it mean?'),
      options: [L('Нормално е: без налягане на маслото втулките имат хлабина', 'It is normal: without oil pressure the bushes have clearance'), L('Лагерите са счупени', 'The bearings are broken'), L('Гайката се е развила', 'The nut has come loose')], correct: 0,
      explain: L('Плаващите втулки имат по няколко стотни хлабина от двете страни, а колелата висят извън тях. Опасен е надлъжният луфт.', 'Floating bushes have a few hundredths of clearance on both sides, and the wheels hang outside them. It is play along the shaft that is dangerous.'),
    },
    {
      level: 'engineer', q: L('Турбинният корпус се сменя с по-тесен. Какво става?', 'The turbine housing is changed for a narrower one. What happens?'),
      options: [L('Налягането идва по-рано, но при високи обороти газът излиза по-трудно', 'The boost comes earlier, but at high speed the gas leaves with more difficulty'), L('Налягането идва по-късно', 'The boost comes later'), L('Нищо, важен е само компресорът', 'Nothing, only the compressor matters')], correct: 0,
      explain: L('Тесният корпус ускорява и малкото газ. При много газ обаче вдига противоналягането пред турбината.', 'A narrow housing speeds up even a little gas. With much gas, though, it raises the back pressure before the turbine.'),
    },
    {
      level: 'engineer', q: L('Оборотите на вала растат с 20 %. Колко расте напрежението в колелото?', 'The speed of the shaft grows by 20 %. How much does the stress in the wheel grow?'),
      options: [L('С 44 %', 'By 44 %'), L('С 20 %', 'By 20 %'), L('Не се променя', 'It stays the same')], correct: 0,
      explain: L('Напрежението е пропорционално на квадрата на скоростта: 1,2² = 1,44.', 'The stress goes with the square of the speed: 1.2² = 1.44.'),
    },
    {
      level: 'engineer', q: L('Защо осевата сила върху лагера е малка, въпреки че всяко колело тегли вала силно?', 'Why is the axial force on the bearing small, although each wheel pulls the shaft hard?'),
      options: [L('Двете колела теглят в противоположни посоки и почти се уравновесяват', 'The two wheels pull in opposite directions and nearly balance'), L('Маслото ги смазва', 'The oil lubricates them'), L('Валът е тънък', 'The shaft is thin')], correct: 0,
      explain: L(`В модела компресорното колело тегли с ${nb(B0.Fc)} N, турбинното с ${nb(B0.Ft)} N; за лагера остават ${nb(Math.abs(B0.Fa))} N.`, `In the model the compressor wheel pulls with ${ne(B0.Fc)} N and the turbine wheel with ${ne(B0.Ft)} N; ${ne(Math.abs(B0.Fa))} N are left for the bearing.`),
    },
  ],
};
