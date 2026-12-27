/** The notebook of the fighter jet. Figures: theoryFigs.ts; numbers: physics.ts. */
import type { TheoryPage } from '../../core/types';
import { G, MASS, V_BEST, WEIGHT, WING, level } from './physics';
import { forcesFig } from './theoryFigs';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const kN = (n: number): string => (n / 1000).toFixed(0);
const V = 700;
const at = level(V);

export const theory: TheoryPage[] = [
  {
    id: 'level',
    title: L('Четири сили в равновесие', 'Four forces in balance'),
    sentences: [
      L(
        'Когато самолетът лети ==хоризонтално с постоянна скорост==, силите върху него се уравновесяват по две: **подемната сила** носи **тежестта**, а **тягата** побеждава **съпротивлението**.',
        'When a jet flies ==level at a constant speed==, the forces on it balance in pairs: the **lift** carries the **weight**, and the **thrust** overcomes the **drag**.',
      ),
      L(
        `При маса ${MASS / 1000} t тежестта е m·g = ${MASS / 1000}·${G} ≈ ((${kN(WEIGHT)} kN)). Толкова трябва да е и подемната сила, __при всяка скорост__.`,
        `With a mass of ${MASS / 1000} t the weight is m·g = ${MASS / 1000}·${G} ≈ ((${kN(WEIGHT)} kN)). The lift has to be the same, __at every speed__.`,
      ),
      L(
        `Тя расте с квадрата на скоростта. Затова бързият самолет лети с малък ъгъл, а бавният вдига носа: при 300 km/h c_L = ${level(300).cl.toFixed(2)}, а при ${V} km/h само ${at.cl.toFixed(2)}.`,
        `It grows with the square of the speed. So a fast jet flies at a small angle and a slow one raises its nose: at 300 km/h c_L = ${level(300).cl.toFixed(2)}, at ${V} km/h only ${at.cl.toFixed(2)}.`,
      ),
      L(
        `Тягата, нужна при ${V} km/h, е само ${kN(at.drag)} kN: ==крилото носи ${(WEIGHT / at.drag).toFixed(0)} пъти повече==, отколкото двигателите бутат.`,
        `The thrust needed at ${V} km/h is only ${kN(at.drag)} kN: ==the wing carries ${(WEIGHT / at.drag).toFixed(0)} times more== than the engines push.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – силите при хоризонтален полет', 'fig. 1 – the forces in level flight'),
      formulaNote: L(`S = ${WING} m² – площ на крилото (приета)`, `S = ${WING} m² – wing area (assumed)`),
      sticky: L(
        `Най-малко съпротивление има при около ${Math.round(V_BEST / 10) * 10} km/h до земята. По-бавно също хаби гориво: вихрите от крилата стават по-силни.`,
        `The drag is least at about ${Math.round(V_BEST / 10) * 10} km/h near the ground. Flying slower wastes fuel too: the vortices off the wings grow stronger.`,
      ),
    },
    formula: 'L = ½ · ρ · v² · S · c_L = m · g',
    illustration: forcesFig,
  },
];
