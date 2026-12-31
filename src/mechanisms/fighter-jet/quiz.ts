import type { QuizQuestion } from '../../core/types';
import { DRY, REHEAT } from './cycle';
import { STALL, SWEEP, machAngle, rad, takeOff, turning } from './notebook/aero';
import { AIR_BURNT, AIR_EXACT, METAL, STAGES, STAGE_RATIO, celsius, normalShock, rampsAt, recovery } from './notebook/gas';
import { SERVO } from './notebook/oil';
import { L, n } from './notebook/page';
import { MASS, WEIGHT, level } from './physics';

/** The quiz is written once for both languages, so its numbers keep the point; `L` makes it a comma in Bulgarian. */
const fmt = (v: number, digits = 0): string => (digits ? v.toFixed(digits) : n(v));
const kN = (v: number): string => `${fmt(v / 1000)} kN`;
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
  {
    q: L('Какво дърпа крилото нагоре?', 'What pulls the wing up?'),
    options: [L('То завива въздуха надолу, а въздухът го бута нагоре', 'It turns the air downwards, and the air pushes it up'), L('Въздухът отгоре бърза, за да настигне този отдолу', 'The air on top hurries to catch up with the air below'), L('Въздухът е по-лек от крилото', 'The air is lighter than the wing'), L('Тягата на двигателите го вдига', 'The thrust of the engines lifts it')],
    correct: 0,
    explain: L('Действие и противодействие: колкото въздух бъде изпратен надолу за секунда и колкото по-бързо, толкова по-голяма е силата нагоре. Двете струи не са длъжни да се срещнат зад крилото и не се срещат.', 'Action and reaction: the more air is sent down in a second and the faster, the larger the force upwards. The two streams do not have to meet again behind the wing, and they do not.'),
  },
  {
    q: L('Самолетът изпада в срив. Какво трябва да направи пилотът първо?', 'The jet stalls. What must the pilot do first?'),
    options: [L('Да свали носа, за да намали ъгъла', 'Lower the nose to make the angle smaller'), L('Да дръпне лоста назад', 'Pull the stick back'), L('Да прибере колесника', 'Raise the landing gear'), L('Да отвори въздушните спирачки', 'Open the air brakes')],
    correct: 0,
    explain: L(`Сривът идва от прекалено голям ъгъл (тук е приет ${STALL.vortices}°), не от самата скорост. Когато ъгълът намалее, въздухът пак ще прилегне към крилото.`, `A stall comes from too large an angle (here assumed to be ${STALL.vortices}°), not from the speed itself. When the angle falls, the air follows the wing again.`),
  },
  {
    q: L('Какво правят острите ръбове пред корените на крилото при вдигнат нос?', 'What do the sharp edges ahead of the wing roots do with the nose high?'),
    options: [L('Навиват вихри, които задържат въздуха по крилото', 'They roll up vortices that keep the air on the wing'), L('Охлаждат кабината', 'They cool the cockpit'), L('Намаляват тежестта', 'They reduce the weight'), L('Насочват въздуха към колелата', 'They lead air to the wheels')],
    correct: 0,
    explain: L(`В средата на вихрите налягането е ниско, а въртенето им изпраща бърз въздух по горната страна. Така крилото носи до ${STALL.vortices}° вместо до ${STALL.plain}°.`, `The pressure in the middle of the vortices is low, and their turning sends fast air along the upper side. So the wing carries up to ${STALL.vortices}° in place of ${STALL.plain}°.`),
  },
  {
    q: L('Центърът на тежестта е зад мястото, където действа добавената подемна сила. Какво става след порив?', 'The centre of gravity lies behind the place where the added lift acts. What happens after a gust?'),
    options: [L('Носът се отклонява все повече, ако никой не го поправи', 'The nose swings further and further unless something corrects it'), L('Самолетът сам се връща', 'The jet comes back by itself'), L('Нищо, силите се уравновесяват', 'Nothing, the forces balance'), L('Скоростта се удвоява', 'The speed doubles')],
    correct: 0,
    explain: L('Добавената сила е пред тежестта и вдига носа още повече. Така силата пак расте. Такъв самолет се управлява от компютър, който поправя непрекъснато.', 'The added force lies ahead of the weight and lifts the nose more, so the force grows again. Such a jet is flown by a computer that corrects it all the time.'),
  },
  {
    q: L('Самолет завива хоризонтално с наклон 60°. Колко е претоварването?', 'A jet makes a level turn banked at 60°. What is the load factor?'),
    options: [L('n = 2: всичко тежи два пъти повече', 'n = 2: everything weighs twice as much'), L('n = 1: нищо не се променя', 'n = 1: nothing changes'), L('n = 0.5', 'n = 0.5'), L('n = 6', 'n = 6')],
    correct: 0,
    explain: L(`Само частта нагоре носи тежестта: L·cos 60° = G, значи L = 2·G. При n = 5 и 700 km/h радиусът е ${fmt(Math.round(turning(700, 5).radius / 10) * 10)} m.`, `Only the part that points up carries the weight: L·cos 60° = G, so L = 2·G. At n = 5 and 700 km/h the radius is ${fmt(Math.round(turning(700, 5).radius / 10) * 10)} m.`),
  },
  {
    q: L('С колко расте енергията, която спирачките и въздухът трябва да поемат, ако самолетът допре с 10 % по-бързо?', 'How much more energy must the brakes and the air take if the jet touches down 10% faster?'),
    options: [L('С около 21 %', 'About 21% more'), L('С 10 %', '10% more'), L('С 5 %', '5% more'), L('Не се променя', 'It stays the same')],
    correct: 0,
    explain: L('E = ½·m·v²: 1,1² = 1,21. Затова пробегът и нагряването на дисковете растат по-бързо от самата скорост.', 'E = ½·m·v²: 1.1² = 1.21. So the run and the heating of the discs grow faster than the speed itself.'),
  },
  {
    q: L(`Предният ръб на крилото е наклонен назад с ${fmt(SWEEP)}°. Какво „усеща“ профилът при M 0,9?`, `The front edge of the wing leans back by ${fmt(SWEEP)}°. What does the wing section “feel” at M 0.9?`),
    options: [L(`Около M ${fmt(0.9 * Math.cos(SWEEP * rad), 2)}`, `About M ${fmt(0.9 * Math.cos(SWEEP * rad), 2)}`), L('Точно M 0,9', 'Exactly M 0.9'), L('Повече от M 1', 'More than M 1'), L('M 0', 'M 0')],
    correct: 0,
    explain: L(`Само въздухът напречно на ръба минава през профила: M · cos ${fmt(SWEEP)}°. Затова ударните вълни се появяват по-късно и са по-слаби.`, `Only the air across the edge goes over the section: M · cos ${fmt(SWEEP)}°. So the shock waves appear later and are weaker.`),
  },
  {
    q: L('Самолет лети над теб с M 2. Кога ще чуеш гърма?', 'A jet flies over you at M 2. When do you hear the boom?'),
    options: [L('Когато конусът на вълните мине през теб, след самолета', 'When the cone of the waves passes over you, after the jet'), L('Преди самолетът да се появи', 'Before the jet appears'), L('Само в мига, в който премине M 1', 'Only at the moment it passes M 1'), L('Никога, звукът остава зад него', 'Never, the sound stays behind it')],
    correct: 0,
    explain: L(`Свръхзвуковият самолет носи конуса със себе си през целия полет. При M 2 ъгълът му е ${fmt(machAngle(2))}°. Който е извън конуса, още не чува нищо.`, `A supersonic jet carries the cone along for the whole flight. At M 2 its angle is ${fmt(machAngle(2))}°. Whoever is outside it hears nothing yet.`),
  },
  {
    q: L('Откъде идва тягата на реактивния двигател?', 'Where does the thrust of a jet engine come from?'),
    options: [L('От това, че изхвърля газа по-бързо, отколкото го поема', 'From throwing the gas out faster than it takes it in'), L('Струята се опира на въздуха отзад', 'The jet of gas pushes against the air behind'), L('Горещият въздух се издига', 'Hot air rises'), L('От въртенето на вала', 'From the turning of the shaft')],
    correct: 0,
    explain: L(`F = ṁ·(w – v). При пълна тяга ${fmt(DRY.st['2'].m, 1)} kg въздух в секунда излизат с ${fmt(Math.round(DRY.jet / 10) * 10)} m/s: ${kN(DRY.thrust)}. Във вакуум струя би бутала дори по-силно.`, `F = ṁ·(w – v). At full thrust ${fmt(DRY.st['2'].m, 1)} kg of air a second leave at ${fmt(Math.round(DRY.jet / 10) * 10)} m/s: ${kN(DRY.thrust)}. With no air behind it a jet of gas would push even harder.`),
  },
  {
    q: L(`Едно стъпало на компресора вдига налягането средно ${fmt(STAGE_RATIO, 2)} пъти. Колко правят ${STAGES} стъпала?`, `One stage of the compressor raises the pressure ${fmt(STAGE_RATIO, 2)} times on average. What do ${STAGES} stages do?`),
    options: [L(`${fmt(STAGE_RATIO ** STAGES, 1)} пъти`, `${fmt(STAGE_RATIO ** STAGES, 1)} times`), L(`${fmt(1 + STAGES * (STAGE_RATIO - 1), 1)} пъти`, `${fmt(1 + STAGES * (STAGE_RATIO - 1), 1)} times`), L(`${fmt(STAGES)} пъти`, `${fmt(STAGES)} times`), L(`${fmt(STAGE_RATIO, 2)} пъти`, `${fmt(STAGE_RATIO, 2)} times`)],
    correct: 0,
    explain: L('Стъпалата се умножават, не се събират: всяко сгъстява вече сгъстения въздух от предното.', 'Stages multiply, they do not add up: each one squeezes the air that the one before has already squeezed.'),
  },
  {
    q: L('Кога компресорът е най-близо до помпаж?', 'When is the compressor nearest to surge?'),
    options: [L('Когато горивото се добави твърде бързо', 'When fuel is added too quickly'), L('Когато самолетът стои с изгасен двигател', 'When the jet stands with its engine off'), L('При равномерен полет', 'In steady flight'), L('Когато горивото свършва', 'When the fuel runs out')],
    correct: 0,
    explain: L('Повечето топлина разширява газа и запушва турбината, а роторът още не се върти по-бързо. Налягането зад лопатките расте, потокът намалява и те изпадат в срив.', 'More heat expands the gas and chokes the turbine, while the spool does not turn faster yet. The pressure behind the blades grows, the flow falls, and they stall.'),
  },
  {
    q: L(`В камерата влизат ${fmt(AIR_BURNT)} kg въздух за 1 kg гориво, а за горенето трябват ${fmt(AIR_EXACT, 1)} kg. Защо е останалото?`, `${fmt(AIR_BURNT)} kg of air enter the chamber for 1 kg of fuel, and burning takes ${fmt(AIR_EXACT, 1)} kg. What is the rest for?`),
    options: [L('Пази стената и охлажда газа преди турбината', 'It protects the wall and cools the gas before the turbine'), L('За да е по-тежък двигателят', 'To make the engine heavier'), L('Изтича по грешка', 'It leaks by mistake'), L('За дишане на пилота', 'For the pilot to breathe')],
    correct: 0,
    explain: L(`Чистият пламък е около 2000 °C. Смесен с останалия въздух, газът стига до турбината с около ${fmt(Math.round(celsius(DRY.st['4'].t) / 10) * 10)} °C.`, `The bare flame is at about 2000 °C. Mixed with the rest of the air, the gas reaches the turbine at about ${fmt(Math.round(celsius(DRY.st['4'].t) / 10) * 10)} °C.`),
  },
  {
    q: L('Газът пред турбината е по-горещ от точката на топене на лопатките. Защо те не се топят?', 'The gas before the turbine is hotter than the melting point of the blades. Why do they not melt?'),
    options: [L('Кухи са и по-студен въздух тече през тях и по повърхността им', 'They are hollow, and cooler air flows through them and over their surface'), L('Газът минава твърде бързо, за да ги нагрее', 'The gas passes too fast to heat them'), L('Направени са от дърво', 'They are made of wood'), L('Турбината не се докосва до газа', 'The turbine does not touch the gas')],
    correct: 0,
    explain: L(`Въздухът за охлаждане е ${fmt(Math.round(celsius(DRY.st['3'].t) / 5) * 5)} °C – „студен“ само спрямо газа. Той държи метала при около ${fmt(METAL.hot)} °C (прието).`, `The cooling air is at ${fmt(Math.round(celsius(DRY.st['3'].t) / 5) * 5)} °C, “cold” only next to the gas. It keeps the metal at about ${fmt(METAL.hot)} °C (assumed).`),
  },
  {
    q: L(`Форсажът дава ${fmt(REHEAT.thrust / DRY.thrust, 1)} пъти повече тяга. Колко пъти повече гориво иска?`, `The afterburner gives ${fmt(REHEAT.thrust / DRY.thrust, 1)} times more thrust. How many times more fuel does it take?`),
    options: [L(`Около ${fmt(REHEAT.fuel / DRY.fuel, 1)} пъти`, `About ${fmt(REHEAT.fuel / DRY.fuel, 1)} times`), L(`${fmt(REHEAT.thrust / DRY.thrust, 1)} пъти`, `${fmt(REHEAT.thrust / DRY.thrust, 1)} times`), L('Същото количество', 'The same amount'), L('Наполовина', 'Half as much')],
    correct: 0,
    explain: L(`Горивото се гори при ниско налягане и голяма част от топлината излиза навън. При излитане обаче си струва: пробегът е ${fmt(Math.round(takeOff(true).at(-1)!.x / 10) * 10)} m вместо ${fmt(Math.round(takeOff(false).at(-1)!.x / 10) * 10)} m.`, `The fuel burns at a low pressure and much of its heat leaves with the gas. At take-off it is worth it, though: the run is ${fmt(Math.round(takeOff(true).at(-1)!.x / 10) * 10)} m in place of ${fmt(Math.round(takeOff(false).at(-1)!.x / 10) * 10)} m.`),
  },
  {
    q: L('Защо свръхзвуковият въздухозаборник има наклонени рампи?', 'Why has a supersonic intake slanting ramps?'),
    options: [L('Няколко слаби вълни губят по-малко налягане от една силна', 'Several weak shocks waste less pressure than a single strong one'), L('За да влиза по-бърз въздух във вентилатора', 'To let faster air into the fan'), L('За да се оттича дъждът', 'To let the rain run off'), L('Само за красота', 'Only for looks')],
    correct: 0,
    explain: L(`При M 2 една силна вълна запазва ${fmt(100 * normalShock(2).total)} %, а две наклонени и една слаба права – ${fmt(100 * recovery(2, rampsAt(2)))} % от налягането.`, `At M 2 one strong shock keeps ${fmt(100 * normalShock(2).total)}%, two slanting ones and a weak square one keep ${fmt(100 * recovery(2, rampsAt(2)))}% of the pressure.`),
  },
  {
    q: L(`Маслото е под ${fmt(SERVO.pressure)} MPa, а буталото има ${fmt(SERVO.area)} cm² площ. Колко е силата?`, `The oil is under ${fmt(SERVO.pressure)} MPa and the piston has an area of ${fmt(SERVO.area)} cm². How large is the force?`),
    options: [same(`${fmt(SERVO.force)} kN`), same(`${fmt(SERVO.force / 10, 1)} kN`), same(`${fmt(SERVO.force * 10)} kN`), same(`${fmt(SERVO.pressure)} kN`)],
    correct: 0,
    explain: L(`F = p·A: 1 MPa върху 1 cm² е 100 N, значи ${fmt(SERVO.pressure)} · ${fmt(SERVO.area, 1)} · 100 N ≈ ${fmt(SERVO.force)} kN. Толкова тежат няколко леки коли.`, `F = p·A: 1 MPa on 1 cm² is 100 N, so ${fmt(SERVO.pressure)} · ${fmt(SERVO.area, 1)} · 100 N ≈ ${fmt(SERVO.force)} kN. That is the weight of a few cars.`),
  },
  {
    q: L('Какво прави маслото в амортисьора на колесника?', 'What does the oil in the landing gear strut do?'),
    options: [L('Превръща удара в топлина и не дава на самолета да подскочи', 'It turns the blow into heat and keeps the jet from bouncing'), L('Носи самолета, когато стои', 'It carries the jet when it stands'), L('Смазва гумите', 'It greases the tyres'), L('Охлажда спирачките', 'It cools the brakes')],
    correct: 0,
    explain: L('Тежестта се носи от сгъстения газ, той е пружината. Маслото се промушва през малък отвор: така отнема енергията, вместо да я върне.', 'The weight is carried by the compressed gas, the spring. The oil squeezes through a small hole and so takes the energy away instead of giving it back.'),
  },
];
