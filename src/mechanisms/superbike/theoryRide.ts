/**
 * Pages 18–23 of the superbike notebook (Bulgarian and English): how the grip is shared, how a bike is steered into a
 * turn, how the engine breathes in and out, and two machine elements that hold it all: a ball bearing and a bolt.
 * The numbers come from the model and from physicsRide.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { MU_TYRE, N_RED } from './physics';
import {
  AFR,
  AFR_EXACT,
  AIR_SHOT,
  BALL,
  BOLT,
  CAGE,
  FUEL_SHOT,
  GAS,
  P_BEARING,
  PHI,
  PIPE_LENGTH,
  USEFUL,
  V_CYL,
  airFlow,
  boltStress,
  gripLeft,
  gyroTorque,
  intakeTime,
  leanTorque,
  lifeKm,
  petrolPerMinute,
  preload,
  ramGain,
  soundSpeed,
  stretch,
  topBall,
  tunedSpeed,
  waveTime,
} from './physicsRide';
import { bearingFig, boltFig, counterFig, exhaustFig, gripFig, intakeFig } from './theoryFigs4';

const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const f = (v: number, d = 0): string => v.toFixed(d);
/** Rounded to `to`, thousands set apart by a thin space. */
const round = (v: number, to: number): string => `${Math.round(v / to) * to}`.replace(/(\d)(?=(\d{3})+$)/g, '$1 ');

const F0 = preload(BOLT.M);

export const theoryRide: TheoryPage[] = [
  {
    id: 'grip',
    title: L('Кръгът на сцеплението', 'The circle of grip'),
    sentences: [
      L(
        'Гумата има ==едно сцепление за всичко==: спиране, газ и завой го делят помежду си. Ако похарчиш всичкото за завиване, за спиране **не остава нищо**.',
        'A tyre has ==one grip for everything==: braking, throttle and cornering share it. Spend all of it on cornering and there is **nothing left** for braking.',
      ),
      L(
        `Силите се събират __като стрелки__, не като числа. При μ = ${f(MU_TYRE, 1)} и завой с 1 g остават ((${f(gripLeft(1), 2)} g)) за спиране, а не ${f(MU_TYRE - 1, 1)} g.`,
        `The forces add up __as arrows__, not as numbers. With μ = ${f(MU_TYRE, 1)} and a 1 g corner, ((${f(gripLeft(1), 2)} g)) is left for braking, not ${f(MU_TYRE - 1, 1)} g.`,
      ),
      L(
        'Затова пилотът пуска спирачката **постепенно**, докато накланя: стрелката се плъзга ==по ръба на кръга==, вместо да мине през средата.',
        'So a racer lets the brake go **little by little** while leaning in: the arrow slides ==along the edge of the circle== instead of passing through the middle.',
      ),
      L(
        'На изхода е обратното: мотоциклетът се изправя и чак тогава газта се отваря докрай. __Рязка газ в пълен наклон__ изкарва стрелката навън и задната гума тръгва встрани.',
        'On the way out it is the reverse: the bike stands up and only then does the throttle open fully. __Sudden throttle at full lean__ takes the arrow outside, and the rear tyre slides away.',
      ),
    ],
    annotations: {
      caption: L('фиг. 18 – един завой: стрелката обикаля по кръга', 'fig. 18 – one corner: the arrow goes round the circle'),
      formulaNote: L('aₓ – спиране или газ, aᵧ – завиване, в g', 'aₓ – braking or throttle, aᵧ – cornering, in g'),
      sticky: L(
        'На мокро кръгът се свива приблизително наполовина. Движенията остават същите, само че по-малки и по-плавни.',
        'In the wet the circle shrinks to about half. The moves stay the same, only smaller and smoother.',
      ),
      warning: L('Първо спирай, после завивай!', 'Brake first, turn after!'),
    },
    formula: 'aₓ² + aᵧ² ≤ (μ · g)²',
    illustration: gripFig,
  },
  {
    id: 'countersteer',
    title: L('Контразавиване – наляво, за да идеш надясно', 'Countersteering – left to go right'),
    sentences: [
      L(
        'За да завие надясно, мотоциклетът първо трябва да се ==наклони надясно==. А се накланя, като гумите излязат **изпод** него на другата страна.',
        'To turn right, a bike first has to ==lean right==. And it leans by its tyres moving out **from under** it to the other side.',
      ),
      L(
        'Затова пилотът __бута десния край на кормилото__. Колелото сочи за миг наляво, гумите тръгват наляво, а тежестта остава и мотоциклетът пада надясно.',
        'So the rider __pushes the right end of the handlebar__. The wheel points left for a moment, the tyres go left, the weight stays behind, and the bike falls to the right.',
      ),
      L(
        `Ъгълът е съвсем малък. При 100 km/h само ((1°)) дава ${round(leanTorque(1, 100), 100)} N·m, които накланят. Жироскопът на предното колело помага с около ${f(gyroTorque(20, 100))} N·m – **почти нищо**.`,
        `The angle is tiny. At 100 km/h just ((1°)) gives ${round(leanTorque(1, 100), 100)} N·m of leaning torque. The front wheel's gyroscope helps with about ${f(gyroTorque(20, 100))} N·m – **next to nothing**.`,
      ),
      L(
        'Щом наклонът е достатъчен, колелото само се обръща ==към завоя== и го задържа. Така прави всеки колоездач, повечето без да знаят.',
        'Once the lean is enough, the wheel turns by itself ==into the corner== and holds it. Every cyclist does this, most without knowing.',
      ),
    ],
    annotations: {
      caption: L('фиг. 19 – влизане в десен завой при 100 km/h (кормилото е показано 12 пъти по-завъртяно)', 'fig. 19 – into a right turn at 100 km/h (the steering is drawn 12 times larger)'),
      formulaNote: L('δ – ъгъл на кормилото, L – междуосие', 'δ – steering angle, L – wheelbase'),
      sticky: L(
        'Опитай на велосипед на празна площадка: бутни леко десния край на кормилото напред и виж накъде тръгва.',
        'Try it on a bicycle in an empty yard: push the right end of the handlebar gently forwards and see where it goes.',
      ),
      warning: L('Не стигаш завоя? Бутни още от вътрешната страна!', 'Running wide? Push the inside bar more!'),
    },
    formula: 'a = v² · tan δ / L',
    illustration: counterFig,
  },
  {
    id: 'intake',
    title: L('Въздух и бензин – една глътка', 'Air and petrol – one gulp'),
    sentences: [
      L(
        `Един цилиндър има обем ${f(V_CYL)} cm³ и поема ${f(AIR_SHOT / 10)}0 mg въздух. За него дюзата впръсква само ((${f(FUEL_SHOT)} mg)) бензин – ==по-малко от една капка==.`,
        `One cylinder holds ${f(V_CYL)} cm³ and takes in ${f(AIR_SHOT / 10)}0 mg of air. For that the injector sprays only ((${f(FUEL_SHOT)} mg)) of petrol – ==less than one drop==.`,
      ),
      L(
        `При точно ${f(AFR_EXACT, 1)} части въздух на 1 част бензин изгаря всичко. За пълна мощност сместа е малко __по-богата__ – около ${AFR} към 1, защото така гори по-бързо и охлажда.`,
        `At exactly ${f(AFR_EXACT, 1)} parts of air to 1 part of petrol everything burns. For full power the mixture is a little __richer__ – about ${AFR} to 1, because it burns faster and cools.`,
      ),
      L(
        `При ${N_RED} min⁻¹ клапанът е отворен само **${f(intakeTime(N_RED), 1)} ms**. Двигателят гълта ${f(airFlow(N_RED))} литра въздух в секунда и около ${f(petrolPerMinute(N_RED))} литър бензин в минута.`,
        `At ${N_RED} rpm the valve is open for only **${f(intakeTime(N_RED), 1)} ms**. The engine swallows ${f(airFlow(N_RED))} litres of air a second and about ${f(petrolPerMinute(N_RED))} litre of petrol a minute.`,
      ),
      L(
        `Фуниите в кутията пускат въздуха ==плавно, без вихри==. Отворът в носа помага при скорост: при 300 km/h вятърът добавя около ${f(ramGain(300) * 100)} % налягане.`,
        `The trumpets in the box let the air in ==smoothly, without eddies==. The opening in the nose helps at speed: at 300 km/h the wind adds about ${f(ramGain(300) * 100)} % of pressure.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 20 – въздухът минава през фуниите и клапите, дюзите добавят бензин', 'fig. 20 – the air goes through the trumpets and butterflies, the injectors add petrol'),
      formulaNote: L('mₐ – въздух, mᵦ – бензин, L₀ = 14.7; λ под 1 – богата смес', 'mₐ – air, mᵦ – petrol, L₀ = 14.7; λ below 1 – a rich mixture'),
      sticky: L(
        'Ръчката на газта не пуска бензин, а въздух. Компютърът мери колко е влязъл и чак тогава решава колко бензин да впръска.',
        'The throttle grip does not let in petrol but air. The computer measures how much went in and only then decides how much petrol to spray.',
      ),
      warning: L('Мръсен филтър = по-малко въздух = по-малко мощност!', 'A dirty filter = less air = less power!'),
    },
    formula: 'λ = mₐ / (L₀ · mᵦ)',
    illustration: intakeFig,
  },
  {
    id: 'exhaust',
    title: L('Ауспухът – вълна, която се връща', 'The exhaust – a wave that comes back'),
    sentences: [
      L(
        `Щом изпускателният клапан се отвори, по тръбата тръгва ==вълна на налягане==. В газове с около ${f((GAS.T - 273) / 10)}0 °C тя лети с ${f(soundSpeed(GAS.T) / 10)}0 m/s – много по-бързо от самите газове.`,
        `As soon as the exhaust valve opens, a ==pressure wave== sets off down the pipe. In gas at about ${f((GAS.T - 273) / 10)}0 °C it flies at ${f(soundSpeed(GAS.T) / 10)}0 m/s – much faster than the gas itself.`,
      ),
      L(
        'Където тръбата се разширява, вълната се отразява и се връща __обърната__: вместо да бута, вече **засмуква**.',
        'Where the pipe widens, the wave is reflected and comes back __upside down__: instead of pushing, it now **sucks**.',
      ),
      L(
        `Пътят е около ${f(PIPE_LENGTH, 2)} m в едната посока, а отиването и връщането отнемат ${f(waveTime() * 1000, 1)} ms. Върне ли се, докато двата клапана са ==едновременно отворени==, тя изтегля остатъка и вкарва пресен въздух.`,
        `The way is about ${f(PIPE_LENGTH, 2)} m one way, and there and back takes ${f(waveTime() * 1000, 1)} ms. If it returns while both valves are ==open together==, it pulls out what is left and draws fresh air in.`,
      ),
      L(
        `По тази опростена сметка става точно при ((${round(tunedSpeed(), 100)} min⁻¹)). __По-къса тръба__ мести помощта към по-високи обороти, по-дълга – към по-ниски.`,
        `By this simple sum it is just right at ((${round(tunedSpeed(), 100)} rpm)). A __shorter pipe__ moves the help to higher revs, a longer one to lower revs.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 21 – вълната тръгва от предния цилиндър и се връща обърната', 'fig. 21 – the wave leaves a front cylinder and comes back upside down'),
      formulaNote: L('l – дължина на тръбата, c – скорост на звука в газовете', 'l – length of the pipe, c – speed of sound in the gas'),
      sticky: L(
        'Цветовете на тръбите не са боя: нагорещеният метал се покрива с тънък окисен слой, който изглежда златист или син според температурата.',
        'The colours of the pipes are not paint: hot metal grows a thin oxide layer that looks golden or blue depending on the temperature.',
      ),
      warning: L('Горещ дълго след спиране – не пипай!', 'Hot long after stopping – do not touch!'),
    },
    formula: 't = 2 · l / c',
    illustration: exhaustFig,
  },
  {
    id: 'bearing',
    title: L('Лагерът – търкаляне вместо триене', 'The bearing – rolling, not rubbing'),
    sentences: [
      L(
        `Оста на предното колело стои на място, а колелото се върти около нея върху ==два сачмени лагера== ${BALL.bore}×${BALL.outer}×${BALL.width} mm. Сачмите се **търкалят**, вместо да се плъзгат, и почти не съпротивляват.`,
        `The front wheel's axle stands still, and the wheel turns round it on ==two ball bearings== ${BALL.bore}×${BALL.outer}×${BALL.width} mm. The balls **roll** instead of sliding and hardly resist.`,
      ),
      L(
        `Товарът не се дели поравно: носят само __долните сачми__. От ${f(P_BEARING / 10)}0 N на лагер най-натоварената поема ((${f(topBall() / 10)}0 N)), а горните си почиват.`,
        `The load is not shared equally: only the __lower balls__ carry. Of ${f(P_BEARING / 10)}0 N per bearing the most loaded one takes ((${f(topBall() / 10)}0 N)), while the upper ones rest.`,
      ),
      L(
        `Сачмите обикалят **по-бавно** от колелото: за един негов оборот – само ${f(CAGE, 2)} оборота. Сепараторът ги държи на равни разстояния, за да не се трият една в друга.`,
        `The balls go round **more slowly** than the wheel: only ${f(CAGE, 2)} of a turn for each of its turns. The cage keeps them evenly apart, so that they do not rub on each other.`,
      ),
      L(
        `Животът пада ==с куба на товара==: два пъти по-голям товар значи 8 пъти по-кратък живот. При удари, средно 3 пъти над спокойното каране, сметката дава около ${round(lifeKm(3), 10000)} km.`,
        `Life falls ==with the cube of the load==: twice the load means 8 times shorter life. With knocks that average 3 times the smooth-road load, the sum gives about ${round(lifeKm(3), 10000)} km.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 22 – лагер в главината на предното колело: червените сачми носят', 'fig. 22 – a bearing in the hub of the front wheel: the red balls carry'),
      formulaNote: L('C – товароносимост от каталога, P – товар; L₁₀ е в милиони обороти', 'C – rating from the catalogue, P – load; L₁₀ is in millions of turns'),
      sticky: L(
        'L₁₀ значи: 90 от 100 лагера издържат поне толкова. Останалите 10 се развалят по-рано.',
        'L₁₀ means: 90 out of 100 bearings last at least that long. The other 10 fail sooner.',
      ),
      warning: L('Не насочвай водоструйка към лагерите!', 'Never aim a pressure washer at the bearings!'),
    },
    formula: 'L₁₀ = (C / P)³',
    illustration: bearingFig,
  },
  {
    id: 'bolt',
    title: L('Болтът е пружина', 'A bolt is a spring'),
    sentences: [
      L(
        `Затягането ==разтяга болта== като много твърда пружина и той притиска частите. M${BOLT.d} на спирачния апарат, затегнат с ${BOLT.M} N·m, се удължава само с ${f(stretch(F0), 2)} mm, но стиска с ((${f(F0 / 1000)} kN)).`,
        `Tightening ==stretches the bolt== like a very stiff spring, and it presses the parts together. An M${BOLT.d} caliper bolt tightened to ${BOLT.M} N·m grows by only ${f(stretch(F0), 2)} mm but squeezes with ((${f(F0 / 1000)} kN)).`,
      ),
      L(
        `Само около ${f(USEFUL * 100)} % от усилието на ключа разтягат болта. Останалото отива за __триене__ под главата и в резбата, затова смазана резба при същия момент се **презатяга**.`,
        `Only about ${f(USEFUL * 100)} % of the effort at the wrench stretches the bolt. The rest goes into __friction__ under the head and in the thread, so an oiled thread at the same torque gets **over-tightened**.`,
      ),
      L(
        `Дръпне ли нещо частите с 10 kN, добре затегнатият болт усеща само ((${f(PHI * 10)} kN)) отгоре. Останалото просто ==намалява притискането== между частите.`,
        `When something pulls the parts with 10 kN, a well-tightened bolt feels only ((${f(PHI * 10)} kN)) extra. The rest just ==eases the squeeze== between the parts.`,
      ),
      L(
        'Хлабавият болт поема **целия** товар при всяко дърпане, отново и отново. Така се появява пукнатина от __умора__ и той се къса при сила, която иначе лесно би издържал.',
        'A loose bolt takes the **whole** load at every pull, again and again. That starts a __fatigue__ crack, and it breaks under a force it would otherwise bear with ease.',
      ),
    ],
    annotations: {
      caption: L('фиг. 23 – същият товар при затегнат и при хлабав болт (разтягането е силно увеличено)', 'fig. 23 – the same load on a tight and on a loose bolt (the stretch is hugely enlarged)'),
      formulaNote: L('K – триенето (около 0.17), d – диаметър на болта', 'K – the friction (about 0.17), d – diameter of the bolt'),
      sticky: L(
        `10.9 на главата значи: къса се при 1000 MPa, а започва да се разтяга трайно при ${BOLT.Rp}. Тук напрежението е ${f(boltStress(F0) / 10)}0 MPa.`,
        `10.9 on the head means: it breaks at 1000 MPa and starts to stretch for good at ${BOLT.Rp}. Here the stress is ${f(boltStress(F0) / 10)}0 MPa.`,
      ),
      warning: L('Спирачните болтове – само с динамометричен ключ!', 'Brake bolts – only with a torque wrench!'),
    },
    formula: 'F = M / (K · d)',
    illustration: boltFig,
  },
];
