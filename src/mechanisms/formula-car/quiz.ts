import type { QuizQuestion } from '../../core/types';
import { fmt } from '../../i18n';
import { V_WEIGHT, beltForce, braking, corner, downforce } from './physics';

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
  {
    q: L('Двете предни колела минават заедно през неравност. Коя част се свива?', 'Both front wheels go over a bump together. Which part is squeezed?'),
    options: [L('Общият елемент между двете кобилици', 'The heave element between the two rockers'), L('Стабилизиращата щанга', 'The anti-roll bar'), L('Кормилната рейка', 'The steering rack'), L('Горната вилица', 'The upper wishbone')],
    correct: 0,
    explain: L('Двете кобилици се завъртат една към друга и свиват елемента. Щангата се завърта цялата, без да се усуква: тя работи само когато едното колело се вдигне повече от другото.', 'The two rockers turn towards each other and squeeze the element. The anti-roll bar turns as a whole without being twisted: it works only when one wheel rises more than the other.'),
  },
  {
    q: L('Защо пружините на болида са в корпуса, а не до колелата?', 'Why are the springs of a formula car inside the body and not beside the wheels?'),
    options: [L('За да не пречат на въздуха около колата', 'So that they do not disturb the air round the car'), L('За да са на топло', 'To keep them warm'), L('За да се върти колелото по-бързо', 'So that the wheel can turn faster'), L('За да пазят пилота при удар', 'To protect the driver in a crash')],
    correct: 0,
    explain: L('Към дъното и крилата трябва да стига спокоен въздух. Навън остават само тънки пръти с форма на крило, а прътът и кобилицата предават движението навътре.', 'The floor and the wings need calm air. Only thin rods shaped like wings stay outside, and the pushrod and the rocker carry the movement inwards.'),
  },
  {
    q: L('Защо пилотът натиска спирачката най-силно в началото, а после я отпуска?', 'Why does the driver brake hardest at the start and then ease off?'),
    options: [
      L('С намаляването на скоростта въздухът притиска по-слабо и гумите държат по-малко', 'As the speed drops, the air presses less and the tyres hold less'),
      L('За да пести накладките', 'To save the pads'),
      L('Течността се нагрява и налягането пада само', 'The fluid gets hot and the pressure drops by itself'),
      L('За да изстинат дисковете', 'To let the discs cool'),
    ],
    correct: 0,
    explain: L(
      `Границата я поставят гумите: около ${fmt(braking(300).g, 1)} g при 300 km/h и само ${fmt(braking(80).g, 1)} g при 80 km/h. С еднакво силен натиск докрай колелата биха блокирали.`,
      `The tyres set the limit: about ${fmt(braking(300).g, 1)} g at 300 km/h and only ${fmt(braking(80).g, 1)} g at 80 km/h. Pressed equally hard to the end, the wheels would lock.`,
    ),
  },
  {
    q: L('Защо задните спирачки се управляват от компютър?', 'Why are the rear brakes controlled by a computer?'),
    options: [
      L('Отзад спира и електрическата машина и дисковете трябва да дадат само разликата', 'The electric machine brakes there too, and the discs must give only the difference'),
      L('Пилотът няма сила да натисне и двете помпи', 'The driver is not strong enough to press both cylinders'),
      L('За да не блокират колелата при никакво спиране', 'So that the wheels never lock'),
      L('Задните дискове са без течност', 'The rear discs have no fluid'),
    ],
    correct: 0,
    explain: L(
      'Моментът на машината се мени със скоростта. Компютърът нагласява налягането така, че педалът да действа винаги еднакво. Система против блокиране в този клас не е разрешена.',
      'The torque of the machine changes with the speed. The computer sets the pressure so that the pedal always works the same. An anti-lock system is not allowed in this class.',
    ),
  },
  {
    q: L('Защо два от коланите минават между краката?', 'Why do two of the belts pass between the legs?'),
    options: [
      L('Пилотът почти лежи и при спиране би се изхлузил под колана през таза', 'The driver almost lies down and would slip out under the lap belt when braking'),
      L('За да държат седалката за пода', 'To hold the seat to the floor'),
      L('За да не се мести пилотът настрани в завой', 'To keep the driver from moving sideways in a corner'),
      L('Резервни са, ако раменните се скъсат', 'They are spares in case the shoulder belts tear'),
    ],
    correct: 0,
    explain: L(
      `При ${fmt(braking(300).g, 1)} g тялото натиска коланите с около ${fmt(beltForce(300) / 1000, 1)} kN. Лентите между краката държат закопчалката долу, за да остане коланът върху таза.`,
      `At ${fmt(braking(300).g, 1)} g the body presses on the belts with about ${fmt(beltForce(300) / 1000, 1)} kN. The straps between the legs hold the buckle down, so that the belt stays on the hips.`,
    ),
  },
  {
    q: L('Къде е съединителят на болида?', 'Where is the clutch of the car?'),
    options: [
      L('Перо зад волана, под пръстите', 'A paddle behind the steering wheel, under the fingers'),
      L('Трети педал вляво', 'A third pedal on the left'),
      L('Няма съединител', 'There is no clutch'),
      L('Лост отстрани на седалката', 'A lever beside the seat'),
    ],
    correct: 0,
    explain: L(
      'Ползва се почти само при тръгване. Така за краката остават два педала: десният е газ, левият – спирачка.',
      'It is used almost only to set off. That leaves two pedals for the feet: the throttle on the right and the brake on the left.',
    ),
  },
];
