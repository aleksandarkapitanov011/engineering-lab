import type { QuizQuestion } from '../../core/types';
import { fmt } from '../../i18n';
import { MASS, WEIGHT, level } from './physics';

const L = (bg: string, en: string) => ({ bg, en });
const kN = (n: number): string => `${fmt(n / 1000)} kN`;
const same = (s: string) => L(s, s);

export const quiz: QuizQuestion[] = [
  {
    q: L(`Самолет с маса ${fmt(MASS)} kg лети хоризонтално с постоянна скорост. Колко е подемната сила?`, `A jet of ${fmt(MASS)} kg flies level at a constant speed. How large is the lift?`),
    options: [same(kN(WEIGHT)), same(kN(2 * WEIGHT)), L('Колкото тягата', 'As large as the thrust'), L('Зависи от скоростта', 'It depends on the speed')],
    correct: 0,
    explain: L(`Самолетът нито се вдига, нито пада, значи подемната сила е равна на тежестта: L = m·g = ${kN(WEIGHT)}. Скоростта променя само ъгъла, под който се дава.`, `The jet neither rises nor falls, so the lift equals the weight: L = m·g = ${kN(WEIGHT)}. The speed only changes the angle at which it is given.`),
  },
  {
    q: L('Скоростта става два пъти по-голяма, а полетът остава хоризонтален. Какво става с нужния коефициент на подемна сила?', 'The speed doubles and the flight stays level. What happens to the lift coefficient needed?'),
    options: [L('Намалява четири пъти', 'It falls to a quarter'), L('Намалява два пъти', 'It falls to a half'), L('Не се променя', 'It stays the same'), L('Расте четири пъти', 'It grows four times')],
    correct: 0,
    explain: L('Подемната сила расте с v². Щом трябва да остане равна на тежестта, c_L пада с v²: крилото застава под по-малък ъгъл.', 'The lift grows with v². As it has to stay equal to the weight, c_L falls with v²: the wing meets the air at a smaller angle.'),
  },
  {
    q: L('Защо при много бавен полет съпротивлението отново расте?', 'Why does the drag grow again in very slow flight?'),
    options: [L('Крилото работи под голям ъгъл и оставя силни вихри', 'The wing works at a high angle and leaves strong vortices'), L('Въздухът става по-гъст', 'The air becomes denser'), L('Самолетът става по-тежък', 'The jet becomes heavier'), L('Двигателят спира', 'The engine stops')],
    correct: 0,
    explain: L(`За да носи същата тежест с по-малко скорост, крилото иска по-голям c_L (${fmt(level(300).cl, 2)} при 300 km/h срещу ${fmt(level(700).cl, 2)} при 700 km/h). Индуктивното съпротивление расте с квадрата му.`, `To carry the same weight at less speed the wing needs a larger c_L (${fmt(level(300).cl, 2)} at 300 km/h against ${fmt(level(700).cl, 2)} at 700 km/h). The induced drag grows with its square.`),
  },
];
