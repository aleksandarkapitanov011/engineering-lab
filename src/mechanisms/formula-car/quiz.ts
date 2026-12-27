import type { QuizQuestion } from '../../core/types';
import { fmt } from '../../i18n';
import { V_WEIGHT, corner, downforce } from './physics';

const L = (bg: string, en: string) => ({ bg, en });
const kN = (v: number): string => `${fmt(downforce(v) / 1000, 1)} kN`;

export const quiz: QuizQuestion[] = [
  {
    q: L('Скоростта става два пъти по-голяма. Какво става с притискащата сила?', 'The speed doubles. What happens to the downforce?'),
    options: [L('Става четири пъти по-голяма', 'It becomes four times as large'), L('Става два пъти по-голяма', 'It becomes twice as large'), L('Не се променя', 'It stays the same'), L('Намалява наполовина', 'It falls to a half')],
    correct: 0,
    explain: L(`Силата на въздуха расте с квадрата на скоростта: при 100 km/h тя е ${kN(100)}, а при 200 km/h – ${kN(200)}.`, `The force of the air grows with the square of the speed: ${kN(100)} at 100 km/h and ${kN(200)} at 200 km/h.`),
  },
  {
    q: L('Защо болидът минава бързия завой по-бързо от кола без крила със същите гуми?', 'Why does a formula car take a fast corner quicker than a car without wings on the same tyres?'),
    options: [
      L('Въздухът притиска гумите към пътя, без да прави колата по-тежка', 'The air presses the tyres onto the road without making the car heavier'),
      L('Крилата завиват колата вместо гумите', 'The wings turn the car instead of the tyres'),
      L('Центробежната сила е по-малка при висока скорост', 'The centrifugal force is smaller at high speed'),
      L('Гумите са по-меки при висока скорост', 'The tyres are softer at high speed'),
    ],
    correct: 0,
    explain: L(
      `Сцеплението расте с натиска върху гумите, а масата, която трябва да завие, остава същата. В завой с радиус 100 m границата се вдига от ${fmt(corner(100, false))} на ${fmt(corner(100))} km/h.`,
      `The grip grows with the force on the tyres, while the mass that has to be turned stays the same. In a corner of 100 m radius the limit rises from ${fmt(corner(100, false))} to ${fmt(corner(100))} km/h.`,
    ),
  },
  {
    q: L('Какво пази дървената дъска под дъното?', 'What is the wooden plank under the floor for?'),
    options: [L('Не позволява колата да е твърде ниско: ако се изтърка, личи', 'It keeps the car from running too low: if it wears down, it shows'), L('Топли гумите', 'It warms the tyres'), L('Държи двигателя', 'It holds the engine'), L('Намалява шума', 'It cuts the noise')],
    correct: 0,
    explain: L(`Колкото по-ниско е дъното, толкова по-силно засмуква. Дъската опира първа в пътя и по дебелината ѝ след състезанието се вижда дали колата е карана твърде ниско. При ${fmt(V_WEIGHT)} km/h притискащата сила вече е колкото теглото.`, `The lower the floor, the harder it is sucked down. The plank touches the road first, and its thickness after the race shows whether the car ran too low. At ${fmt(V_WEIGHT)} km/h the downforce already equals the weight.`),
  },
];
