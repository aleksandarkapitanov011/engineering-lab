/** The notebook of the formula car. Figures: theoryFigs.ts; numbers: physics.ts. */
import type { TheoryPage } from '../../core/types';
import { CL_A, G, MASS, MU, V_WEIGHT, WEIGHT, corner, downforce, sideways } from './physics';
import { LOCK } from './motion';
import { WHEELBASE } from './params';
import { BAR, RACK, corner as suspension, steeringAxis, wheelRate } from './suspension';
import { cornerFig, rockerFig, steerFig } from './theoryFigs';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const kN = (n: number): string => (n / 1000).toFixed(1);
const RADIUS = 100;
const [slow, fast] = [corner(RADIUS, false), corner(RADIUS)];

const deg = (r: number): number => (r * 180) / Math.PI;
const bump = suspension('front', 10);
const rate = Math.round(wheelRate('front') / 10) * 10;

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
];
