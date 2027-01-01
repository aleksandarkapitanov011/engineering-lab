/** The notebook of the formula car. Figures: theoryFigs.ts; numbers: physics.ts. */
import type { TheoryPage } from '../../core/types';
import { C_DISC, CG, DRIVER, CL_A, G, MASS, MU, MU_PAD, P_MACHINE, V_WEIGHT, WEIGHT, beltForce, braking, corner, discMass, downforce, sideways, stop } from './physics';
import { PADDING, RECLINE } from './cockpit';
import { LOCK, STOP, TURN } from './motion';
import { WHEELBASE } from './params';
import { BAR, RACK, corner as suspension, steeringAxis, wheelRate } from './suspension';
import { brakeFig, cornerFig, rockerFig, seatFig, shareFig, steerFig, wheelFig } from './theoryFigs';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const kN = (n: number): string => (n / 1000).toFixed(1);
const RADIUS = 100;
const [slow, fast] = [corner(RADIUS, false), corner(RADIUS)];

const deg = (r: number): number => (r * 180) / Math.PI;
const bump = suspension('front', 10);
const rate = Math.round(wheelRate('front') / 10) * 10;

const [quick, low, down] = [braking(STOP.from), braking(STOP.to), stop(STOP.from, STOP.to)];
const pct = (k: number): string => (100 * k).toFixed(0);
const MJ = (j: number): string => (j / 1e6).toFixed(1);
/** Mean warming of a front disc in the stop, if it kept all the heat. */
const warm = Math.round(down.front / 2 / (discMass('front') * C_DISC) / 10) * 10;

/** Turn of the steering wheel for a turn of the front wheels. */
const ratio = TURN / ((LOCK.inner + LOCK.outer) / 2);

export const theory: TheoryPage[] = [
  {
    id: 'downforce',
    title: L('Въздухът като тежест', 'Air instead of weight'),
    sentences: [
      L(
        'В завой колата я държи само **триенето на гумите**. То расте със силата, която ги ==притиска към пътя==. По-тежка кола има повече триене, но и по-голяма маса за завиване, затова тежестта не помага.',
        'In a corner only the **friction of the tyres** holds the car. It grows with the force that ==presses them onto the road==. A heavier car has more friction but also more mass to turn, so weight does not help.',
      ),
      L(
        `Крилата и дъното притискат колата ==без да ѝ добавят маса==. Силата расте с ((квадрата на скоростта)): ${kN(downforce(100))} kN при 100 km/h, ${kN(downforce(200))} kN при 200 km/h и ${kN(downforce(300))} kN при 300 km/h.`,
        `The wings and the floor press the car down ==without adding mass==. The force grows with ((the square of the speed)): ${kN(downforce(100))} kN at 100 km/h, ${kN(downforce(200))} kN at 200 km/h and ${kN(downforce(300))} kN at 300 km/h.`,
      ),
      L(
        `Теглото е m·g = ${MASS}·${G} ≈ ${kN(WEIGHT)} kN. При около ${V_WEIGHT.toFixed(0)} km/h __въздухът притиска толкова, колкото и теглото__.`,
        `The weight is m·g = ${MASS}·${G} ≈ ${kN(WEIGHT)} kN. At about ${V_WEIGHT.toFixed(0)} km/h __the air presses as hard as the weight__.`,
      ),
      L(
        `Завой с радиус ${RADIUS} m без крила се минава с най-много ${slow.toFixed(0)} km/h. С крила – с **${fast.toFixed(0)} km/h**, а пилотът усеща ${sideways(fast).toFixed(1)} пъти собственото си тегло настрани.`,
        `Without wings a corner of ${RADIUS} m radius can be taken at ${slow.toFixed(0)} km/h at most. With wings it is **${fast.toFixed(0)} km/h**, and the driver feels ${sideways(fast).toFixed(1)} times their own weight sideways.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – тегло и притискаща сила при различна скорост', 'fig. 1 – weight and downforce at different speeds'),
      formulaNote: L(`приети: c·A = ${CL_A} m², μ = ${MU}, r – радиус на завоя`, `assumed: c·A = ${CL_A} m², μ = ${MU}, r – radius of the corner`),
      sticky: L(
        'Затова бавният завой е труден: без скорост няма притискане. Ако пилотът отнеме газта в бърз завой, губи и сцепление.',
        'That is why a slow corner is hard: without speed there is no downforce. A driver who lifts off in a fast corner loses grip, too.',
      ),
    },
    formula: 'm · v² / r = μ · (m · g + ½ · ρ · v² · c · A)',
    illustration: cornerFig,
  },
  {
    id: 'rockers',
    title: L('Пружини, скрити в корпуса', 'Springs hidden in the body'),
    sentences: [
      L(
        'Пружина до колелото би стояла във въздушния поток. Затова наклонен **тласкащ прът** предава движението навътре, а **кобилицата** обръща посоката му.',
        'A spring beside the wheel would stand in the stream of air. So a sloping **pushrod** carries the movement inwards, and the **rocker** turns its direction.',
      ),
      L(
        `Пружината е стоманена ос, която се ==усуква==. Когато колелото се вдигне с 10 mm, кобилицата се завърта с ${deg(bump.rockerTurn).toFixed(1)}°. Така ос с дебелина ${BAR.d} mm пружинира при колелото с около ${rate} N/mm.`,
        `The spring is a steel bar that is ==twisted==. When the wheel rises by 10 mm, the rocker turns by ${deg(bump.rockerTurn).toFixed(1)}°. So a bar ${BAR.d} mm thick gives about ${rate} N/mm at the wheel.`,
      ),
      L(
        'Ако ((двете колела се вдигнат заедно)), кобилиците се приближават и свиват __общия елемент__ между тях. Той поема натиска на въздуха, който иначе би долепил дъното до пътя.',
        'If ((both wheels rise together)), the rockers come closer and squeeze the __heave element__ between them. It takes the downforce that would otherwise press the floor onto the road.',
      ),
      L(
        'Ако колата ((се накланя в завой)), едното колело се вдига, а другото слиза. Общият елемент само се мести настрани, а __стабилизиращата щанга__ се усуква и пречи на наклона. Така двете движения се настройват поотделно.',
        'If the car ((rolls in a corner)), one wheel rises and the other drops. The heave element only shifts sideways, while the __anti-roll bar__ is twisted and resists the roll. So the two movements are tuned separately.',
      ),
    ],
    annotations: {
      caption: L('фиг. 2 – предните кобилици: вдигане на двете колела и накланяне', 'fig. 2 – the front rockers: both wheels rising, and roll'),
      formulaNote: L('k – коравина при колелото, kₜ – на усукване, φ/z – завъртане на кобилицата за единица ход', 'k – rate at the wheel, kₜ – torsional rate, φ/z – turn of the rocker per unit of travel'),
      sticky: L('Размерът на пружината е приет за този модел, а не взет от истинска кола. Коравината е пресметната от него и от местата на шарнирите.', 'The size of the spring is assumed for this model, not taken from a real car. The rate is calculated from it and from the places of the joints.'),
    },
    formula: 'k = kₜ · (φ / z)²,  kₜ = π · d⁴ · G / (32 · l)',
    illustration: rockerFig,
  },
  {
    id: 'steering',
    title: L('От волана до гумата', 'From the steering wheel to the tyre'),
    sentences: [
      L(
        `Воланът върти вал със ==зъбно колело== в края. То мести **рейката** настрани с най-много ${RACK} mm, а два пръта завъртат шенкелите. Колелата завиват до около ${LOCK.inner.toFixed(0)}° – много по-малко от лека кола.`,
        `The steering wheel turns a shaft with a ==pinion== at its end. It moves the **rack** sideways by up to ${RACK} mm, and two rods turn the uprights. The wheels steer up to about ${LOCK.inner.toFixed(0)}°, much less than on a road car.`,
      ),
      L(
        `Радиусът на завоя следва от базата и ъгъла: ${(WHEELBASE / 1000).toFixed(2)} m / tan ${((LOCK.inner + LOCK.outer) / 2).toFixed(1)}° ≈ **${LOCK.radius.toFixed(0)} m**. За обикновена улица това е широк завой, за писта стига.`,
        `The radius of the corner follows from the wheelbase and the angle: ${(WHEELBASE / 1000).toFixed(2)} m / tan ${((LOCK.inner + LOCK.outer) / 2).toFixed(1)}° ≈ **${LOCK.radius.toFixed(0)} m**. That is a wide turn for an ordinary street, but enough for a track.`,
      ),
      L(
        `Колелото завива около ((правата през двата шарнира)) на шенкела. Тя е наклонена назад с ${deg(steeringAxis().caster).toFixed(1)}°. Затова завитото колело се накланя навътре в завоя и __гумата стъпва по-пълно__.`,
        `The wheel is steered about ((the line through the two ball joints)) of the upright. It leans back by ${deg(steeringAxis().caster).toFixed(1)}°. So a steered wheel tilts into the corner and __the tyre stands more squarely__.`,
      ),
      L(
        'Рейката е на такава височина, че при неравност прътът и вилиците описват почти еднакви дъги. Иначе колелата щяха да ==завиват сами== при всяко подскачане.',
        'The rack stands at a height where, over a bump, the rod and the wishbones swing through almost the same arc. Otherwise the wheels would ==steer by themselves== at every bump.',
      ),
    ],
    annotations: {
      caption: L('фиг. 3 – рейката мести прътите, а те завъртат колелата', 'fig. 3 – the rack moves the rods, and they turn the wheels'),
      formulaNote: L('R – радиус на завоя, L – база, δ – среден ъгъл на предните колела', 'R – radius of the corner, L – wheelbase, δ – mean angle of the front wheels'),
      sticky: L('Сметката важи за бавно движение. При висока скорост гумите се плъзгат леко встрани и радиусът е друг.', 'This holds for slow driving. At high speed the tyres slip a little sideways, and the radius is different.'),
    },
    formula: 'R = L / tan δ',
    illustration: steerFig,
  },
  {
    id: 'braking',
    title: L('Спиране: колкото държат гумите', 'Braking: as much as the tyres hold'),
    sentences: [
      L(
        `Накладките стискат диска, но колата я спира ((пътят)): гумата го избутва напред. При ${STOP.from} km/h въздухът притиска колата силно и тя може да забави с **${quick.g.toFixed(1)} g**; при ${STOP.to} km/h – само с ${low.g.toFixed(1)} g.`,
        `The pads squeeze the disc, but it is ((the road)) that stops the car: the tyre pushes it forwards. At ${STOP.from} km/h the air presses hard and the car can slow at **${quick.g.toFixed(1)} g**; at ${STOP.to} km/h at only ${low.g.toFixed(1)} g.`,
      ),
      L(
        `Затова пилотът удря педала силно и после го ==отпуска постепенно==: от около ${quick.bar.front.toFixed(0)} до ${low.bar.front.toFixed(0)} bar в предните апарати. Ако закъснее, колелото __блокира__ и гумата се плъзга.`,
        `So the driver hits the pedal hard and then ==eases off gradually==: from about ${quick.bar.front.toFixed(0)} to ${low.bar.front.toFixed(0)} bar in the front calipers. If they are late, the wheel __locks__ and the tyre slides.`,
      ),
      L(
        `При спиране тежестта се прехвърля напред. Предните колела поемат около ${pct(quick.front)}% от силата, затова ((предните дискове са по-големи)) и имат шест бутала вместо четири.`,
        `Under braking the load shifts forwards. The front wheels take about ${pct(quick.front)}% of the force, so ((the front discs are larger)) and have six pistons instead of four.`,
      ),
      L(
        `От ${STOP.from} до ${STOP.to} km/h се отнемат ${MJ(down.energy)} MJ. Само това спиране загрява целия преден диск средно с около ${warm} °C, а повърхността му – много повече. Въглеродът издържа, стоманата би омекнала.`,
        `From ${STOP.from} to ${STOP.to} km/h ${MJ(down.energy)} MJ are taken away. This one stop warms the whole front disc by about ${warm} °C on average, and its surface by far more. Carbon withstands that; steel would soften.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 4 – дясната предна спирачка: натискане, нагряване, отпускане', 'fig. 4 – the right front brake: pressed, hot, let go'),
      formulaNote: L(`M – момент на диска, p – налягане, A – площ на буталата от едната страна, r – радиус на натиска; прието триене μ = ${MU_PAD}`, `M – torque on the disc, p – pressure, A – piston area on one side, r – radius of the push; assumed friction μ = ${MU_PAD}`),
      sticky: L(
        `Приети са и височината на центъра на тежестта (${CG.h} mm), и делът на предната ос (${pct(CG.front)}%). Съпротивлението на въздуха не е добавено: истинската кола спира още по-рязко.`,
        `The height of the centre of mass (${CG.h} mm) and the share of the front axle (${pct(CG.front)}%) are assumed too. The drag of the air is left out: a real car stops even harder.`,
      ),
    },
    formula: 'M = 2 · μ · p · A · r',
    illustration: brakeFig,
  },
  {
    id: 'by-wire',
    title: L('Отзад спират двама', 'Two brakes at the back'),
    sentences: [
      L(
        `Задните колела ги спира и **електрическата машина**: работи като генератор и зарежда батерията. Мощността ѝ е най-много ${P_MACHINE / 1000} kW, а ==мощност е момент по скорост==.`,
        `The rear wheels are also slowed by the **electric machine**: it works as a generator and charges the battery. Its power is at most ${P_MACHINE / 1000} kW, and ==power is torque times speed==.`,
      ),
      L(
        `Затова при ${STOP.from} km/h тя дава само ${pct(quick.machine / quick.torque.rear)}% от нужния момент, а при 100 km/h може да поеме ((целия)). Дисковете трябва да дадат точно разликата.`,
        `So at ${STOP.from} km/h it gives only ${pct(quick.machine / quick.torque.rear)}% of the torque that is needed, while at 100 km/h it can take ((all of it)). The discs have to give exactly the difference.`,
      ),
      L(
        'Крак не може да следи това. Налягането от педала само ==казва колко да се спира==, а блок с електрически клапани нагласява налягането в задните апарати много пъти в секундата.',
        'A foot cannot follow that. The pressure from the pedal only ==tells how hard to brake==, and a block with electric valves sets the pressure in the rear calipers many times a second.',
      ),
      L(
        'Ако управлението откаже, клапаните свързват педала __направо__ със задните апарати. Предната верига е отделна и винаги работи само от крака на пилота.',
        'If the control fails, the valves connect the pedal __directly__ to the rear calipers. The front circuit is separate and always works from the driver’s foot alone.',
      ),
    ],
    annotations: {
      caption: L('фиг. 5 – момент на всяко задно колело при спиране до границата', 'fig. 5 – torque on each rear wheel, braking at the limit'),
      formulaNote: L('M – момент на едно задно колело, P – мощност на машината, ω – ъглова скорост на колелото', 'M – torque on one rear wheel, P – power of the machine, ω – angular speed of the wheel'),
      sticky: L('Сметката приема, че батерията има място за цялата енергия. Ако е пълна, спират само дисковете.', 'This assumes that the battery has room for all the energy. When it is full, only the discs brake.'),
    },
    formula: 'M = P / (2 · ω)',
    illustration: shareFig,
  },
  {
    id: 'driver',
    title: L('Пилотът лежи', 'The driver lies down'),
    sentences: [
      L(
        `Гърбът е на ${RECLINE.toFixed(0)}° спрямо пътя, а петите са почти колкото раменете. Така ==тежестта е ниско== и над колата стърчи само каската.`,
        `The back is at ${RECLINE.toFixed(0)}° to the road, and the heels lie almost as high as the shoulders. So ==the weight is low== and only the helmet stands out of the car.`,
      ),
      L(
        `Когато колата спира с ${quick.g.toFixed(1)} g, пилотът продължава напред. Спират го ((коланите)): при ${DRIVER} kg това са **${kN(beltForce(STOP.from))} kN**, колкото да държиш ${Math.round(beltForce(STOP.from) / G / 10) * 10} kg.`,
        `When the car slows at ${quick.g.toFixed(1)} g, the driver keeps going forwards. ((The belts)) stop them: at ${DRIVER} kg that takes **${kN(beltForce(STOP.from))} kN**, as much as holding ${Math.round(beltForce(STOP.from) / G / 10) * 10} kg.`,
      ),
      L(
        'Лентите са шест, защото всяка има своя работа: над раменете, през таза и ((между краката)). Без последните две лежащото тяло би се __изхлузило__ напред под колана.',
        'There are six straps because each has its own job: over the shoulders, over the hips and ((between the legs)). Without the last two the lying body would __slip out__ forwards under the belt.',
      ),
      L(
        `Седалката е по тялото на един човек и се вади ==заедно с него==. Около краката има поне ${PADDING} mm пяна. Сам пилотът трябва да може да излезе за 7 секунди.`,
        `The seat fits one person’s body and comes out ==together with them==. There are at least ${PADDING} mm of foam round the legs. On their own, the driver must be able to get out within 7 seconds.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 6 – мястото на пилота отстрани, докато кракът натиска спирачката', 'fig. 6 – the driver’s place from the side while the foot presses the brake'),
      formulaNote: L('F – сила върху коланите, m – маса на пилота, a – забавяне', 'F – force on the belts, m – mass of the driver, a – deceleration'),
      sticky: L(`Масата ${DRIVER} kg е приета. Част от силата поемат и краката на педалите, затова коланите носят малко по-малко.`, `The mass of ${DRIVER} kg is assumed. The legs on the pedals take part of the force, so the belts carry a little less.`),
    },
    formula: 'F = m · a',
    illustration: seatFig,
  },
  {
    id: 'steering-wheel',
    title: L('Волан вместо табло', 'A steering wheel for a dashboard'),
    sentences: [
      L(
        `За да завият предните колела докрай, воланът се завърта на ${TURN.toFixed(0)}°, а те – само на ${((LOCK.inner + LOCK.outer) / 2).toFixed(1)}°. ==Предавката е около ${ratio.toFixed(0)} : 1==. В повечето завои стига малка част от това и ръцете не се местят.`,
        `To steer the front wheels fully, the steering wheel turns by ${TURN.toFixed(0)}° and they by only ${((LOCK.inner + LOCK.outer) / 2).toFixed(1)}°. ==The ratio is about ${ratio.toFixed(0)} : 1==. Most corners need a small part of that, and the hands stay where they are.`,
      ),
      L(
        'Затова воланът ((не е кръгъл)) и на него има всичко: предавки, съединител, настройки, екран. Връзката с колелата е само **механична** – вал, зъбно колело и рейка.',
        'That is why it ((is not round)) and carries everything: gears, clutch, settings, a display. The link to the wheels is purely **mechanical**: a shaft, a pinion and a rack.',
      ),
      L(
        'Оборотите растат по-бързо, отколкото човек чете числа. Затова над екрана светват лампички и при последната пилотът ==дърпа дясното перо==. Лявото връща предавката.',
        'The revs rise faster than anyone can read numbers. So lights come on above the display, and at the last one the driver ==pulls the right paddle==. The left one goes back down.',
      ),
      L(
        'Педалите са само два. Съединителят трябва __само при тръгване__ и затова е перо под пръстите. Педалът за газ не дърпа нищо: датчиците му само казват какво иска кракът.',
        'There are only two pedals. The clutch is needed __only to set off__, so it is a paddle under the fingers. The throttle pedal pulls nothing: its sensors only tell what the foot wants.',
      ),
    ],
    annotations: {
      caption: L('фиг. 7 – лампичките светват една след друга, после се сменя предавката', 'fig. 7 – the lights come on one after the other, then the gear changes'),
      formulaNote: L('i – предавка на кормилото, φ – завъртане на волана, δ – среден ъгъл на предните колела', 'i – steering ratio, φ – turn of the steering wheel, δ – mean angle of the front wheels'),
      sticky: L('Скоростите, при които се сменя, са примерни. За всяка писта се избира друго.', 'The speeds at which the gears change are an example. They are chosen anew for every track.'),
    },
    formula: 'i = φ / δ',
    illustration: wheelFig,
  },
];
