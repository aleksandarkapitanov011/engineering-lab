/** The notebook of the formula car. Figures: theoryFigs.ts; numbers: physics.ts. */
import type { TheoryPage } from '../../core/types';
import { CL_A, G, MASS, MU, V_WEIGHT, WEIGHT, corner, downforce, sideways } from './physics';
import { cornerFig } from './theoryFigs';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const kN = (n: number): string => (n / 1000).toFixed(1);
const RADIUS = 100;
const [slow, fast] = [corner(RADIUS, false), corner(RADIUS)];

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
];
