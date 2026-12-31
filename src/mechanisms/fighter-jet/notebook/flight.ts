/** The flight pages. Numbers: physics.ts and aero.ts; figures: forcesFig.ts and flightFigs.ts. */
import { ENERGY, LANDING } from '../landing';
import { G, MASS, V_BEST, WEIGHT, WING, level } from '../physics';
import { TRAVEL } from '../surfaces';
import { BEST_GLIDE, CHUTE, CL_FLAPS, CL_MAX, CORNER, MARGIN, N_MAX, SOUND, STALL, SWEEP, V_LIFT_OFF, angleFor, caught, doubling, downwash, dragParts, landingRun, lift, machAngle, rad, stallSpeed, takeOff, turning, vortexLift, wingLimit } from './aero';
import { controlsFig, dragFig, landingFig, liftFig, stabilityFig, stallFig, sweepFig, takeOffFig, turnFig, vortexFig, wavesFig } from './flightFigs';
import { forcesFig } from './forcesFig';
import { n, type Page } from './page';

const kN = (v: number): string => (v / 1000).toFixed(0);
const V = 700;
const at = level(V);
const drag = dragParts(V);
const slow = dragParts(300);
const plain = lift(STALL.plain, false);
const [soft, hard] = [turning(V, 5), turning(V, 9)];
const [hot, cold] = [true, false].map((reheat) => takeOff(reheat).at(-1)!);
const [chute, bare] = [true, false].map((c) => landingRun(c).at(-1)!);
const across = Math.cos(SWEEP * rad);

export const flight: Page[] = [
  {
    id: 'level',
    title: ['Четири сили в равновесие', 'Four forces in balance'],
    text: [
      [
        'Когато самолетът лети ==хоризонтално с постоянна скорост==, силите върху него се уравновесяват по две: **подемната сила** носи **тежестта**, а **тягата** побеждава **съпротивлението**.',
        'When a jet flies ==level at a constant speed==, the forces on it balance in pairs: the **lift** carries the **weight**, and the **thrust** overcomes the **drag**.',
      ],
      [
        `При маса ${MASS / 1000} t тежестта е m·g = ${MASS / 1000}·${G} ≈ ((${kN(WEIGHT)} kN)). Толкова трябва да е и подемната сила, __при всяка скорост__.`,
        `With a mass of ${MASS / 1000} t the weight is m·g = ${MASS / 1000}·${G} ≈ ((${kN(WEIGHT)} kN)). The lift has to be the same, __at every speed__.`,
      ],
      [
        `Тя расте с квадрата на скоростта. Затова бързият самолет лети с малък ъгъл, а бавният вдига носа: при 300 km/h c_L = ${level(300).cl.toFixed(2)}, а при ${V} km/h само ${at.cl.toFixed(2)}.`,
        `It grows with the square of the speed. So a fast jet flies at a small angle and a slow one raises its nose: at 300 km/h c_L = ${level(300).cl.toFixed(2)}, at ${V} km/h only ${at.cl.toFixed(2)}.`,
      ],
      [
        `Тягата, нужна при ${V} km/h, е само ${kN(at.drag)} kN: ==крилото носи ${(WEIGHT / at.drag).toFixed(0)} пъти повече==, отколкото двигателите бутат.`,
        `The thrust needed at ${V} km/h is only ${kN(at.drag)} kN: ==the wing carries ${(WEIGHT / at.drag).toFixed(0)} times more== than the engines push.`,
      ],
    ],
    caption: ['силите при хоризонтален полет', 'the forces in level flight'],
    formula: 'L = ½·ρ·v²·S·c<sub>L</sub> = m·g',
    note: [`S = ${WING} m² – площ на крилото (приета)`, `S = ${WING} m² – wing area (assumed)`],
    sticky: ['Ако подемната сила стане по-голяма от тежестта, самолетът не лети просто по-високо: пътят му започва да се извива нагоре.', 'If the lift grows larger than the weight, the jet does not just fly higher: its path begins to curve upwards.'],
    figure: forcesFig,
  },
  {
    id: 'lift',
    title: ['Как крилото носи', 'How a wing carries'],
    text: [
      ['Крилото среща въздуха леко наклонено и го ==завива надолу==. Щом то бута въздуха надолу, въздухът бута крилото **нагоре** – със същата сила.', 'The wing meets the air a little tilted and ==turns it downwards==. As it pushes the air down, the air pushes the wing **up**, just as hard.'],
      ['Над крилото въздухът минава __по-бързо__ и налягането му е по-ниско, а отдолу е по-високо. Това е същата подемна сила, видяна отблизо.', 'Over the wing the air goes __faster__ and its pressure is lower; below it is higher. This is the same lift, seen from close by.'],
      [`При ${V} km/h за всяка секунда крилото хваща около ((${(caught(V) / 1000).toFixed(0)} t въздух)) и го изпраща надолу само с ${downwash(V).toFixed(0)} m/s.`, `At ${V} km/h the wing takes hold of about ((${(caught(V) / 1000).toFixed(0)} t of air)) every second and sends it down at only ${downwash(V).toFixed(0)} m/s.`],
      [`При 300 km/h въздухът е по-малко и трябва да тръгне надолу с ${downwash(300).toFixed(0)} m/s. Затова ==носът е по-високо==: ъгълът расте от ${angleFor(at.cl).toFixed(0)}° на ${angleFor(level(300).cl).toFixed(0)}°.`, `At 300 km/h there is less air, and it has to leave at ${downwash(300).toFixed(0)} m/s. So ==the nose is higher==: the angle grows from ${angleFor(at.cl).toFixed(0)}° to ${angleFor(level(300).cl).toFixed(0)}°.`],
    ],
    caption: ['въздухът около крилото', 'the air round the wing'],
    formula: 'L = ṁ · w',
    note: ['ṁ – въздух за секунда, w – скоростта му надолу', 'ṁ – air per second, w – its speed downwards'],
    sticky: ['Погрешно е, че въздухът отгоре „бърза“, за да настигне този отдолу. Гледай точките: горните излизат по-рано и не чакат никого.', 'It is wrong that the air on top hurries to catch up with the air below. Watch the dots: the upper ones leave earlier and wait for nobody.'],
    figure: liftFig,
  },
  {
    id: 'drag',
    title: ['Съпротивление и поляра', 'Drag and the polar'],
    text: [
      ['Съпротивлението има ==две части==. Едната идва от формата и триенето и расте с v². Другата е цената на подемната сила: **вихрите** зад крилото.', 'The drag has ==two parts==. One comes from the shape and the friction and grows with v². The other is the price of the lift: the **vortices** behind the wing.'],
      [`При 300 km/h вихрите струват ((${kN(slow.vortices)} kN)), а формата само ${kN(slow.shape)} kN. При ${V} km/h е обратно: ${kN(drag.vortices)} kN и ${kN(drag.shape)} kN.`, `At 300 km/h the vortices cost ((${kN(slow.vortices)} kN)), the shape only ${kN(slow.shape)} kN. At ${V} km/h it is the other way round: ${kN(drag.vortices)} kN and ${kN(drag.shape)} kN.`],
      [`Сборът е най-малък при около ${n(V_BEST, 10)} km/h, където двете части са равни. Тогава крилото дава __${BEST_GLIDE.toFixed(0)} N подемна сила за 1 N съпротивление__.`, `The sum is least at about ${n(V_BEST, 10)} km/h, where the two parts are equal. There the wing gives __${BEST_GLIDE.toFixed(0)} N of lift for 1 N of drag__.`],
      [`Кривата c_D(c_L) се нарича **поляра**. Дългите тесни крила на планерите имат малки вихри; късите крила на изтребителя са избрани заради ==високата скорост==.`, 'The curve c_D(c_L) is called the **polar**. The long narrow wings of gliders have small vortices; the short wings of a fighter are chosen for ==high speed==.'],
    ],
    caption: ['двете части на съпротивлението', 'the two parts of the drag'],
    formula: 'c<sub>D</sub> = c<sub>D0</sub> + c<sub>L</sub>² / (π·A·e)',
    note: ['A = b²/S; c_D0 и e са приети за класа', 'A = b²/S; c_D0 and e are assumed for the class'],
    sticky: ['По-бавно от най-изгодната скорост трябва повече тяга, а не по-малко. Пилотите наричат това „обратната страна на кривата“.', 'Slower than the best speed you need more thrust, not less. Pilots call this “the back side of the curve”.'],
    figure: dragFig,
  },
  {
    id: 'stall',
    title: ['Срив', 'The stall'],
    text: [
      ['Докато ъгълът расте, расте и подемната сила. Но ==не безкрайно==: в един момент въздухът вече не може да завие покрай горната страна и се **откъсва**.', 'As the angle grows, so does the lift. But ==not for ever==: at some point the air can no longer turn along the upper side, and it **breaks away**.'],
      [`Подемната сила пада, съпротивлението скача – това е срив. Тук е прието, че става при ((${STALL.vortices}°)) и най-голям c_L = ${CL_MAX.toFixed(1)}.`, `The lift falls and the drag jumps up: this is a stall. Here it is assumed to come at ((${STALL.vortices}°)), with a largest c_L of ${CL_MAX.toFixed(1)}.`],
      [`Оттук идва и най-малката скорост за хоризонтален полет: около ${n(stallSpeed(), 5)} km/h. Със спуснати задкрилки и предкрилници тя пада на ${n(stallSpeed(MASS, CL_FLAPS), 5)} km/h.`, `This also sets the slowest speed for level flight: about ${n(stallSpeed(), 5)} km/h. With the flaps and slats out it falls to ${n(stallSpeed(MASS, CL_FLAPS), 5)} km/h.`],
      ['Сривът идва от __ъгъла__, а не от скоростта. При рязък завой самолетът може да се срине и на 500 km/h.', 'A stall comes from the __angle__, not from the speed. In a hard turn a jet can stall at 500 km/h as well.'],
    ],
    caption: ['ъгълът расте, докато въздухът се откъсне', 'the angle grows until the air breaks away'],
    formula: 'v² = 2·m·g / (ρ·S·c<sub>L</sub>)',
    note: ['най-малката скорост: при най-големия c_L', 'the slowest speed: at the largest c_L'],
    warning: ['Изходът от срив е носът надолу. Дърпането на лоста само увеличава ъгъла.', 'The way out of a stall is nose down. Pulling the stick only makes the angle larger.'],
    figure: stallFig,
  },
  {
    id: 'vortices',
    title: ['Вихрите от корените на крилото', 'The vortices of the wing roots'],
    text: [
      ['Пред крилото тялото има дълъг ==остър ръб==. При вдигнат нос въздухът не може да го заобиколи гладко и се навива на **два вихъра** над крилото.', 'Ahead of the wing the body has a long ==sharp edge==. With the nose high the air cannot go round it smoothly and rolls up into **two vortices** over the wing.'],
      ['В средата на вихъра налягането е ниско и той дърпа крилото нагоре. Освен това хвърля бърз въздух по горната му страна и ==пази струите да не се откъснат==.', 'The pressure in the middle of a vortex is low, and it pulls the wing up. It also throws fast air along the upper side and ==keeps the flow from breaking away==.'],
      [`При ${STALL.vortices}° вихрите дават ((${((100 * vortexLift(STALL.vortices)) / CL_MAX).toFixed(0)} %)) от подемната сила. При 5° почти ги няма.`, `At ${STALL.vortices}° the vortices give ((${((100 * vortexLift(STALL.vortices)) / CL_MAX).toFixed(0)}%)) of the lift. At 5° there is hardly anything of them.`],
      [`Без тях крилото би спряло да носи още при ${STALL.plain}° (c_L = ${plain.toFixed(1)}) и най-малката скорост щеше да е __${n(stallSpeed(MASS, plain), 5)} km/h вместо ${n(stallSpeed(), 5)}__.`, `Without them the wing would give up at ${STALL.plain}° (c_L = ${plain.toFixed(1)}), and the slowest speed would be __${n(stallSpeed(MASS, plain), 5)} km/h in place of ${n(stallSpeed(), 5)}__.`],
    ],
    caption: ['вихрите над корените при вдигнат нос', 'the vortices over the roots with the nose high'],
    formula: 'c<sub>L</sub> = K<sub>p</sub>·s·c² + K<sub>v</sub>·c·s²',
    note: ['поток + вихри (по Полхамус); s = sin α, c = cos α; Kp и Kv са приети', 'flow + vortices (after Polhamus); s = sin α, c = cos α; Kp and Kv are assumed'],
    sticky: ['Във влажен въздух средата на вихъра се охлажда и в нея се появява тънка бяла мъгла.', 'In damp air the middle of the vortex cools down, and a thin white mist appears in it.'],
    figure: vortexFig,
  },
  {
    id: 'stability',
    title: ['Устойчивост и център на тежестта', 'Stability and the centre of gravity'],
    text: [
      ['Порив вдига носа и крилото получава **добавена подемна сила**. Важното е ==къде действа тя== спрямо центъра на тежестта.', 'A gust lifts the nose and the wing gets some **added lift**. What matters is ==where it acts==, ahead of the centre of gravity or behind it.'],
      [`Ако е **зад** него, сваля носа обратно: самолетът сам се връща. Тук разстоянието е ${(100 * MARGIN).toFixed(0)} % от средната дължина на крилото.`, `If it is **behind**, it brings the nose back down: the jet returns by itself. Here the distance is ${(100 * MARGIN).toFixed(0)}% of the mean chord of the wing.`],
      [`Ако е **отпред**, тя вдига носа още повече. При ${V} km/h отклонението се удвоява за ((${doubling(-MARGIN).toFixed(1)} s)). Такъв самолет лети само с компютър, който поправя непрекъснато.`, `If it is **ahead**, it lifts the nose even more. At ${V} km/h the error doubles in ((${doubling(-MARGIN).toFixed(1)} s)). Such a jet flies only with a computer that corrects it all the time.`],
      ['Много устойчивият самолет е __тромав__: връща се сам и когато пилотът иска да завие. Затова при изтребителите запасът е малък.', 'A very stable jet is __sluggish__: it also comes back by itself when the pilot wants to turn. So fighters are given only a small margin.'],
    ],
    caption: ['порив при два центъра на тежестта (отклоненията са увеличени)', 'a gust with two centres of gravity (the swings are enlarged)'],
    formula: 'ΔM = – ΔL · x',
    note: ['x – колко назад от тежестта действа ΔL', 'x – how far behind the weight ΔL acts'],
    sticky: ['Горивото е тежко. Ако се харчи от грешен резервоар, центърът на тежестта се мести. Затова редът на резервоарите се следи автоматично.', 'Fuel is heavy. Drawn from the wrong tank, it moves the centre of gravity. So the order of the tanks is watched automatically.'],
    figure: stabilityFig,
  },
  {
    id: 'controls',
    title: ['Управление около три оси', 'Control about three axes'],
    text: [
      [`**Наклон**: елероните се движат обратно един на друг, до ${TRAVEL.aileron}°. Едното крило носи повече, другото по-малко. ==Стабилизаторите помагат== с по ${TRAVEL.stab.roll}°.`, `**Roll**: the ailerons move in opposite ways, by up to ${TRAVEL.aileron}°. One wing carries more, the other less. ==The stabilisers help== by ${TRAVEL.stab.roll}° each.`],
      [`**Нос нагоре и надолу**: двата стабилизатора се въртят __цели__, до ${TRAVEL.stab.up}° нагоре и ${TRAVEL.stab.down}° надолу. Малка сила далеч от центъра на тежестта дава голям момент.`, `**Nose up and down**: both stabilisers turn __as a whole__, up to ${TRAVEL.stab.up}° up and ${TRAVEL.stab.down}° down. A small force far from the centre of gravity gives a large moment.`],
      [`**Посока**: педалите движат кормилата на двата кила, до ${TRAVEL.rudder}°. С тях се държи ==носът направо==, а не се завива.`, `**Heading**: the pedals move the rudders on both fins, by up to ${TRAVEL.rudder}°. They keep ==the nose straight==; they are not for turning.`],
      ['Киловете са два, защото при вдигнат нос тялото закрива въздуха по средата. Отстрани единият винаги работи в бърз поток.', 'There are two fins because with the nose high the body shades the air in the middle. Out at the sides one of them always works in a fast stream.'],
    ],
    caption: ['кормилата и какво прави самолетът', 'the surfaces, and what the jet does'],
    formula: 'M = F · l',
    note: ['l – рамото от кормилото до центъра на тежестта', 'l – the arm from the surface to the centre of gravity'],
    sticky: ['Над скоростта на звука промяната зад шарнира не стига напред по крилото и малкото кормило губи сила. Затова стабилизаторът се върти целият.', 'Above the speed of sound a change behind the hinge does not reach forwards, and a small elevator loses its power. So the whole stabiliser turns.'],
    figure: controlsFig,
  },
  {
    id: 'turn',
    title: ['Завой и претоварване', 'The turn and the load factor'],
    text: [
      ['Самолетът завива, като ==накланя подемната си сила==. Частта нагоре пак трябва да носи тежестта, а частта встрани завива пътя.', 'A jet turns by ==tilting its lift==. The part that points up still has to carry the weight; the part that points sideways bends the path.'],
      [`Колкото е по-голям наклонът, толкова по-голяма трябва да е цялата сила. Отношението й към тежестта е **претоварването n**: при 60° n = 2, при ${soft.bank.toFixed(0)}° n = 5.`, `The more it banks, the larger the whole force has to be. Its ratio to the weight is the **load factor n**: at 60° n = 2, at ${soft.bank.toFixed(0)}° n = 5.`],
      [`При ${V} km/h и n = 5 радиусът е ${n(soft.radius, 10)} m, а при n = 9 – ((${n(hard.radius, 10)} m)). Тогава пилот от 80 kg тежи колкото ${80 * N_MAX} kg.`, `At ${V} km/h and n = 5 the radius is ${n(soft.radius, 10)} m, at n = 9 it is ((${n(hard.radius, 10)} m)). A pilot of 80 kg then weighs as much as ${80 * N_MAX} kg.`],
      [`При 500 km/h крилото стига срив още при n = ${wingLimit(500).toFixed(1)}. ==От ${n(CORNER, 10)} km/h нагоре== може да даде n = ${N_MAX}, а повече не позволява якостта.`, `At 500 km/h the wing stalls at n = ${wingLimit(500).toFixed(1)}. ==From ${n(CORNER, 10)} km/h up== it can give n = ${N_MAX}; the strength does not allow more.`],
    ],
    caption: ['завой, видян отзад', 'a turn seen from behind'],
    formula: 'n = 1 / cos φ<br>R = v² / (g·√(n² – 1))',
    note: [`границата n = ${N_MAX} е приета, обичайна за класа`, `the limit n = ${N_MAX} is assumed, usual for the class`],
    sticky: ['Най-тесният бърз завой е точно на тази скорост. По-бавно ограничава крилото, по-бързо – якостта на самолета и на пилота.', 'The tightest quick turn is at just this speed. Slower, the wing sets the limit; faster, the strength of the jet and of the pilot.'],
    figure: turnFig,
  },
  {
    id: 'takeoff',
    title: ['Излитане', 'Take-off'],
    text: [
      ['На пистата тягата прави три неща: ==ускорява== самолета, побеждава съпротивлението и търкалянето на гумите. В началото почти цялата отива за ускорение.', 'On the runway the thrust does three things: it ==speeds the jet up==, overcomes the drag, and the rolling of the tyres. At first nearly all of it goes into speed.'],
      [`Отлепването е при около ${n(V_LIFT_OFF, 5)} km/h – с 15 % над скоростта на срив. Задкрилките и предкрилниците са спуснати, за да дойде __по-рано__.`, `Lift-off is at about ${n(V_LIFT_OFF, 5)} km/h, 15% above the stalling speed. The flaps and slats are out to bring it on __earlier__.`],
      [`С форсаж на двата двигателя пробегът е около ((${n(hot.x, 10)} m)) и ${hot.t.toFixed(0)} s. Без форсаж – ${n(cold.x, 10)} m и ${cold.t.toFixed(0)} s.`, `With both afterburners the run is about ((${n(hot.x, 10)} m)) and ${hot.t.toFixed(0)} s. Without them it is ${n(cold.x, 10)} m and ${cold.t.toFixed(0)} s.`],
      ['Пробегът расте с ==квадрата на скоростта==. По-тежък самолет се отлепя по-бързо и ускорява по-бавно, затова масата се плаща двойно.', 'The run grows with the ==square of the speed==. A heavier jet has to go faster and gains speed more slowly, so its mass is paid for twice.'],
    ],
    caption: ['пробегът при излитане (сметнат, в реално време)', 'the take-off run (calculated, in true time)'],
    formula: 'x ≈ m·v² / (2·(F – D – μ·N))',
    note: ['сметнато при равнището на морето, без вятър', 'worked out at sea level, with no wind'],
    warning: ['Това е чистият пробег. Пистата трябва да стига и за спиране, ако единият двигател откаже.', 'This is the bare run. The runway has to be long enough to stop as well, should an engine fail.'],
    figure: takeOffFig,
  },
  {
    id: 'landing',
    title: ['Кацане', 'Landing'],
    text: [
      [`Самолетът допира с около ${LANDING.speed} km/h и с маса ${(LANDING.mass / 1000).toFixed(1)} t. Енергията на движението му е ((${ENERGY.toFixed(0)} MJ)) и цялата трябва да стане на **топлина**.`, `The jet touches down at about ${LANDING.speed} km/h with a mass of ${(LANDING.mass / 1000).toFixed(1)} t. The energy of its motion is ((${ENERGY.toFixed(0)} MJ)), and all of it has to turn into **heat**.`],
      ['Докато е бърз, работи ==въздухът==: вдигнатият нос, въздушните спирачки и парашутът. Силата им пада с v², затова се отварят веднага.', 'While it is fast, ==the air== does the work: the raised nose, the air brakes and the parachute. Their force falls with v², so they open at once.'],
      [`После спират колелата. Те поемат най-много – около ${chute.brakes.toFixed(0)} MJ, а дисковете им се нагряват до стотици градуси.`, `Then the wheels brake. They take the most, about ${chute.brakes.toFixed(0)} MJ, and their discs reach hundreds of degrees.`],
      [`С парашута пробегът е около ${n(chute.x, 10)} m, а без него __${n(bare.x, 10)} m__ и спирачките поемат с ${(bare.brakes - chute.brakes).toFixed(0)} MJ повече.`, `With the parachute the run is about ${n(chute.x, 10)} m, without it __${n(bare.x, 10)} m__, and the brakes take ${(bare.brakes - chute.brakes).toFixed(0)} MJ more.`],
    ],
    caption: ['кой поема енергията след допиране', 'who takes the energy after touch-down'],
    formula: 'E = ½ · m · v²',
    note: [`парашутът: c·S = ${CHUTE} m²; триенето на гумите 0.3 (приети)`, `the parachute: c·S = ${CHUTE} m²; tyre friction 0.3 (assumed)`],
    sticky: ['С 10 % по-висока скорост при допиране енергията е с 21 % повече. Затова се каца бавно, с вдигнат нос.', 'With 10% more speed at touch-down there is 21% more energy. So jets land slowly, with the nose high.'],
    figure: landingFig,
  },
  {
    id: 'sweep',
    title: ['Стреловидно крило и число на Мах', 'Swept wing and Mach number'],
    text: [
      [`**Числото на Мах** е скоростта спрямо скоростта на звука. До земята звукът се движи с ${n(SOUND.low * 3.6, 5)} km/h, а на 11 km височина, в студа, с ${n(SOUND.high * 3.6, 5)} km/h.`, `The **Mach number** is the speed compared with that of sound. Near the ground sound travels at ${n(SOUND.low * 3.6, 5)} km/h, at 11 km, in the cold, at ${n(SOUND.high * 3.6, 5)} km/h.`],
      ['Над крилото въздухът е по-бърз от самолета. Затова още ==преди М 1== там се появяват места с вълни и съпротивлението скача.', 'Over the wing the air is faster than the jet. So ==already before M 1== there are places with shock waves, and the drag jumps up.'],
      [`Предният ръб на това крило е наклонен назад с ((${SWEEP.toFixed(0)}°)). Профилът „усеща“ само въздуха __напречно__ на ръба: при M 0.9 това е M ${(0.9 * across).toFixed(2)}.`, `The front edge of this wing leans back by ((${SWEEP.toFixed(0)}°)). The section only “feels” the air __across__ the edge: at M 0.9 that is M ${(0.9 * across).toFixed(2)}.`],
      [`Така вълните идват по-късно и са по-слаби. Цената: при ==бавен полет== крилото носи по-малко. Затова му трябват предкрилници, задкрилки и вихрите от корените.`, 'So the shocks come later and are weaker. The price: in ==slow flight== the wing carries less. That is why it needs slats, flaps and the vortices of the roots.'],
    ],
    caption: ['въздухът напречно на предния ръб', 'the air across the front edge'],
    formula: 'M = v / a<br>M<sub>⊥</sub> = M·cos Λ',
    note: ['Λ – стреловидност, измерена на модела; a – скорост на звука', 'Λ – sweep, measured on the model; a – speed of sound'],
    sticky: ['Скоростта на звука зависи само от температурата: a = √(k·R·T). Затова „М 2“ не е една и съща скорост навсякъде.', 'The speed of sound depends only on the temperature: a = √(k·R·T). So “M 2” is not the same speed everywhere.'],
    figure: sweepFig,
  },
  {
    id: 'shock',
    title: ['Ударни вълни', 'Shock waves'],
    text: [
      ['Самолетът непрекъснато бута въздуха и всеки тласък тръгва във всички посоки ==със скоростта на звука==. Под М 1 въздухът отпред е „предупреден“ и се отмества плавно.', 'A jet pushes the air all the time, and each push runs out in all directions ==at the speed of sound==. Below M 1 the air ahead is “warned” and moves aside smoothly.'],
      ['Над М 1 самолетът изпреварва тласъците си. Те се натрупват в тънка граница, **ударна вълна**, където налягането скача __изведнъж__.', 'Above M 1 the jet outruns its own pushes. They pile up into a thin border, a **shock wave**, where the pressure jumps __all at once__.'],
      [`Вълните образуват конус. При M 1.5 ъгълът му е ${machAngle(1.5).toFixed(0)}°, при M 2 – ((${machAngle(2).toFixed(0)}°)): колкото по-бързо, толкова по-остър.`, `The waves form a cone. At M 1.5 its angle is ${machAngle(1.5).toFixed(0)}°, at M 2 it is ((${machAngle(2).toFixed(0)}°)): the faster, the sharper.`],
      ['На земята чуваме гръм, когато ==конусът мине през нас==, а не когато самолетът „пробива бариерата“. Той носи гърма със себе си през целия полет.', 'On the ground we hear a boom when ==the cone passes over us==, not when the jet “breaks the barrier”. It carries the boom along for the whole flight.'],
    ],
    caption: ['звукът около самолет от M 0.5 до M 2', 'the sound round a jet from M 0.5 to M 2'],
    formula: 'sin μ = 1 / M',
    note: ['μ – ъгълът между конуса и пътя', 'μ – the angle between the cone and the path'],
    sticky: ['Гърмовете са два, един след друг: от носа и от опашката.', 'There are two booms, one after the other: from the nose and from the tail.'],
    figure: wavesFig,
  },
];
