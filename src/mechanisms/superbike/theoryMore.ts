/**
 * Pages 12–17 of the superbike notebook (Bulgarian and English): what goes on inside the brakes, the ABS, the gear
 * change, the pistons, the cooling and the oil film. The numbers come from the model and from physicsMore.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { TONE } from './abs';
import { CRANK_R, ROD } from './engine';
import { DRUM_GEARS, GEARS, SLIDE } from './gearbox';
import { F_TYRE } from './params';
import { N_RED } from './physics';
import {
  A_MASTER,
  A_PAD,
  BEARING,
  BRAKE,
  COOL,
  M_DISC,
  M_PISTON,
  S_BEST,
  WET,
  afterUpshift,
  brakeChain,
  discHeat,
  emergencyStop,
  filmThickness,
  frontShare,
  grip,
  journalSpeed,
  kinetic,
  meanPistonSpeed,
  piston,
  waterFlow,
  waterHeat,
} from './physicsMore';
import { absFig, coolingFig, hydraulicsFig, oilFig, pistonFig, shiftFig } from './theoryFigs3';

const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const f = (v: number, d = 0): string => v.toFixed(d);
/** Rounded to `to`, thousands set apart by a thin space. */
const round = (v: number, to: number): string => `${Math.round(v / to) * to}`.replace(/(\d)(?=(\d{3})+$)/g, '$1 ');

const B = brakeChain(1);
const withAbs = emergencyStop(100, true);
const locked = emergencyStop(100, false);
const top = piston(0, N_RED).acc;
const pulses = (v: number): number => (TONE.front.n * (v / 3.6)) / (2 * Math.PI * (F_TYRE / 1000));

export const theoryMore: TheoryPage[] = [
  {
    id: 'hydraulics',
    title: L('Спирачките – сила през течност', 'The brakes – force through a fluid'),
    sentences: [
      L(
        'Течността почти не се свива, затова налягането е ==еднакво навсякъде== – от помпата при ръката до апарата при колелото. Малко бутало прави налягането, **голямо бутало го превръща в сила**.',
        'A fluid hardly shrinks, so the pressure is ==the same everywhere== – from the pump at the hand to the caliper at the wheel. A small piston makes the pressure, **a big one turns it into force**.',
      ),
      L(
        `За спиране с 1 g пръстите дърпат с около ${f(B.finger / 10)}0 N. Лостът умножава по ${BRAKE.lever}, налягането става ((${f(B.p / 1e5)} bar)), а всяка накладка притиска диска с ${f(B.pad / 1000, 1)} kN.`,
        `To brake at 1 g the fingers pull with about ${f(B.finger / 10)}0 N. The lever multiplies it by ${BRAKE.lever}, the pressure becomes ((${f(B.p / 1e5)} bar)), and each pad presses the disc with ${f(B.pad / 1000, 1)} kN.`,
      ),
      L(
        `Накладките хващат диска __от двете страни__: M = 2·μ·N·r = 2·${f(BRAKE.mu, 2)}·${f(B.pad / 10)}0·${f(BRAKE.r, 3)} ≈ **${f(B.torque)} N·m** на диск, а дисковете отпред са два.`,
        `The pads grip the disc __from both sides__: M = 2·μ·N·r = 2·${f(BRAKE.mu, 2)}·${f(B.pad / 10)}0·${f(BRAKE.r, 3)} ≈ **${f(B.torque)} N·m** per disc, and there are two discs at the front.`,
      ),
      L(
        `Движението не изчезва – ==става топлина==. Едно спиране от 200 km/h е ${f(kinetic(200) / 1000)} kJ; ${f(frontShare(1) * 100)} % отиват отпред и загряват двата пръстена (по ${f(M_DISC, 1)} kg) с около ((${f(discHeat(200) / 10)}0 °C)).`,
        `The motion does not vanish – ==it becomes heat==. One stop from 200 km/h is ${f(kinetic(200) / 1000)} kJ; ${f(frontShare(1) * 100)} % goes to the front and heats the two rings (${f(M_DISC, 1)} kg each) by about ((${f(discHeat(200) / 10)}0 °C)).`,
      ),
    ],
    annotations: {
      caption: L('фиг. 12 – предният апарат в разрез: буталата стискат диска', 'fig. 12 – the front caliper seen through: the pistons squeeze the disc'),
      formulaNote: L(`площите са ${f(A_PAD / A_MASTER, 1)} пъти различни – толкова расте и силата`, `the areas differ ${f(A_PAD / A_MASTER, 1)} times – and so do the forces`),
      sticky: L(
        'Стоманеният пръстен е захванат за алуминиевата звезда с плаващи втулки: когато се нагорещи, може да се разшири, без да се изкриви.',
        'The steel ring sits on the aluminium carrier through floating bobbins: when it gets hot it can grow without warping.',
      ),
      warning: L('Въздух в маркуча се свива – лостът „потъва“!', 'Air in the hose does shrink – the lever goes soft!'),
    },
    formula: 'p = F₁ / A₁ = F₂ / A₂',
    illustration: hydraulicsFig,
  },
  {
    id: 'abs',
    title: L('ABS – колелото не бива да спре да се върти', 'ABS – the wheel must keep turning'),
    sentences: [
      L(
        'Гума, която спира, винаги малко ==приплъзва==: колелото се върти по-бавно, отколкото се движи моторът. Приплъзване 0 % е свободно търкаляне, 100 % е **блокирано колело**.',
        'A braking tyre always ==slips a little==: the wheel turns slower than the bike moves. A slip of 0 % is free rolling, 100 % is a **locked wheel**.',
      ),
      L(
        `Най-добро сцепление има при около ((${f(S_BEST * 100)} %)) приплъзване. На мокро там μ = ${f(WET.peak, 1)}, а при блокирано колело пада до ${f(grip(1), 2)} – и моторът __губи равновесие__.`,
        `The grip is best at about ((${f(S_BEST * 100)} %)) slip. In the wet μ = ${f(WET.peak, 1)} there, and with a locked wheel it falls to ${f(grip(1), 2)} – and the bike __loses its balance__.`,
      ),
      L(
        `Датчик брои прозорчетата на пръстена с ${TONE.front.n} отвора: при 100 km/h минават ${round(pulses(100), 10)} в секунда. Забави ли се рязко колелото, ABS ==отпуска налягането за миг== и пак го вдига.`,
        `A sensor counts the windows of a ring with ${TONE.front.n} openings: at 100 km/h ${round(pulses(100), 10)} of them pass every second. If the wheel slows down sharply, the ABS ==lets the pressure go for a moment== and builds it up again.`,
      ),
      L(
        `Сметката за мокър път от 100 km/h: с ABS **${f(withAbs.distance)} m**, с блокирано колело ${f(locked.distance)} m. По-важното е, че колелото се върти и __моторът може да се управлява__.`,
        `The sum for a wet road from 100 km/h: **${f(withAbs.distance)} m** with ABS, ${f(locked.distance)} m with a locked wheel. What matters more: the wheel turns and __the bike can be steered__.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 13 – пръстенът с прозорчетата, датчикът и едно спиране на мокро', 'fig. 13 – the ring with its windows, the sensor and one stop in the wet'),
      formulaNote: L('ω·r – скоростта на гумата по обиколката', 'ω·r – the speed of the tyre’s tread'),
      sticky: L(
        'Когато ABS работи, лостът пулсира под пръстите. Това е нормално – не отпускай, стискай докрай.',
        'When the ABS works the lever pulses under the fingers. That is normal – do not let go, keep squeezing.',
      ),
      warning: L('ABS не отменя физиката: на лед μ е пак малко!', 'ABS does not cancel physics: on ice μ is still small!'),
    },
    formula: 's = (v − ω·r) / v',
    illustration: absFig,
  },
  {
    id: 'shifting',
    title: L('Какво става, когато сменяш предавка', 'What happens when you change gear'),
    sentences: [
      L(
        'Шестте двойки колела са ==постоянно зацепени==. Нито едно не се мести към друго – на изходящия вал те се въртят **свободно** и само едно от тях е свързано с вала.',
        'The six pairs of gears are ==always in mesh==. None of them moves into another – on the output shaft they turn **freely** and only one of them is joined to the shaft.',
      ),
      L(
        `Свързва ги пръстен с __кулачета__: плъзга се по каналите на вала само ${f(SLIDE, 1)} mm и кулачетата му влизат в гнездата на съседното колело. Пръстените са три, за по две предавки всеки.`,
        `A ring with __dogs__ joins them: it slides just ${f(SLIDE, 1)} mm along the shaft's splines and its dogs drop into the pockets of the gear beside it. There are three rings, two gears each.`,
      ),
      L(
        `Педалът завърта **барабана** с една стъпка (360°/${DRUM_GEARS.length} ≈ ${f(360 / DRUM_GEARS.length)}°). Криволичещите му канали местят вилките, а вилките – пръстените. Затова редът е винаги 1–N–2–…–${GEARS.length}.`,
        `The pedal turns the **drum** one step (360°/${DRUM_GEARS.length} ≈ ${f(360 / DRUM_GEARS.length)}°). Its winding grooves move the forks, and the forks move the rings. That is why the order is always 1–N–2–…–${GEARS.length}.`,
      ),
      L(
        `Скоростта не се променя за миг, затова ==оборотите падат==: от 1-ва на 2-ра ${N_RED} → ${round(afterUpshift(N_RED, 0), 100)}, от 5-а на 6-а само до ((${round(afterUpshift(N_RED, 4), 100)})) min⁻¹. Горните предавки са по-близо една до друга.`,
        `The road speed cannot change in an instant, so ==the revs drop==: from 1st to 2nd ${N_RED} → ${round(afterUpshift(N_RED, 0), 100)}, from 5th to 6th only to ((${round(afterUpshift(N_RED, 4), 100)})) rpm. The upper gears are closer together.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 14 – барабанът, вилките и пръстените с кулачета', 'fig. 14 – the drum, the forks and the dog rings'),
      formulaNote: L('i₁ – старата предавка, i₂ – новата', 'i₁ – the old gear, i₂ – the new one'),
      sticky: L(
        'Quickshifter: датчик усеща натиска на крака и прекъсва искрата за стотни от секундата. Кулачетата се разтоварват и излизат без съединител.',
        'Quickshifter: a sensor feels the foot and cuts the spark for hundredths of a second. The dogs are unloaded and slide out without the clutch.',
      ),
      warning: L('Половин ход на педала = изскочила предавка!', 'Half a push on the pedal = a gear that jumps out!'),
    },
    formula: 'n₂ = n₁ · i₂ / i₁',
    illustration: shiftFig,
  },
  {
    id: 'piston',
    title: L(`Буталото – спира и тръгва ${f(N_RED / 30)} пъти в секунда`, `The piston – stopping and starting ${f(N_RED / 30)} times a second`),
    sentences: [
      L(
        `При ${N_RED} min⁻¹ буталото изминава ${f(4 * CRANK_R)} mm на оборот, средно ((${f(meanPistonSpeed(N_RED))} m/s)). В двата края на хода то __спира напълно__ и тръгва обратно.`,
        `At ${N_RED} rpm the piston covers ${f(4 * CRANK_R)} mm every turn, on average ((${f(meanPistonSpeed(N_RED))} m/s)). At both ends of the stroke it __stops completely__ and starts back.`,
      ),
      L(
        `За да го обърне в горната мъртва точка, мотовилката му дава ускорение ${round(top, 1000)} m/s² – ==${round(top / 9.81, 100)} пъти земното==. Буталото с болта е само ${f(M_PISTON * 1000)} g, но силата е **${f((M_PISTON * top) / 1000)} kN**: колкото тежат два тона.`,
        `To turn it round at top dead centre the con rod gives it ${round(top, 1000)} m/s² – ==${round(top / 9.81, 100)} times gravity==. The piston with its pin is only ${f(M_PISTON * 1000)} g, but the force is **${f((M_PISTON * top) / 1000)} kN**: the weight of two tonnes.`,
      ),
      L(
        `Мотовилката не е безкрайно дълга (l = ${ROD} mm), затова горе ускорението е по-голямо, отколкото долу: ${f(top / 1000)} срещу ${f(-piston(180, N_RED).acc / 1000)} хиляди m/s². Кривата __не е чиста синусоида__.`,
        `The con rod is not endlessly long (l = ${ROD} mm), so the acceleration is larger at the top than at the bottom: ${f(top / 1000)} against ${f(-piston(180, N_RED).acc / 1000)} thousand m/s². The curve __is not a pure sine__.`,
      ),
      L(
        'Силата расте с ==квадрата на оборотите==: двойно по-бързо значи четири пъти по-голяма сила. Затова състезателният двигател има **къс ход**, леки бутала и червена черта.',
        'The force grows with the ==square of the revs==: twice as fast means four times the force. That is why a racing engine has a **short stroke**, light pistons and a red line.',
      ),
    ],
    annotations: {
      caption: L('фиг. 15 – цилиндър 1: скорост и ускорение за един оборот', 'fig. 15 – cylinder 1: speed and acceleration over one turn'),
      formulaNote: L('r – радиус на коляното, l – дължина на мотовилката', 'r – crank radius, l – con rod length'),
      sticky: L(
        'Най-опасно е горе между изпускането и всмукването: няма газ, който да натиска отгоре, и мотовилката се опъва с цялата сила.',
        'The worst moment is the top between exhaust and intake: there is no gas pressing from above, and the rod is stretched by the whole force.',
      ),
      warning: L('Прескочена предавка надолу = обороти над червеното!', 'A missed downshift = revs past the red line!'),
    },
    formula: 'a = r · ω² · (1 + r/l)',
    illustration: pistonFig,
  },
  {
    id: 'cooling',
    title: L('Охлаждане – накъде отива топлината', 'Cooling – where the heat goes'),
    sentences: [
      L(
        'От енергията в бензина само около ==една трета== стига до колелото. Останалото е топлина: част излита през ауспуха, а горе-долу колкото полезната мощност трябва да отнесе **водата**.',
        'Only about ==a third== of the energy in the petrol gets to the wheel. The rest is heat: part leaves through the exhaust, and roughly as much as the useful power has to be carried off by the **water**.',
      ),
      L(
        `При 130 km/h това са около ${f(waterHeat(130) / 1000)} kW – колкото седем електрически печки. Водата влиза в радиатора само с ${COOL.dT} °C по-топла, отколкото излиза, затова помпата върти ((${f(waterFlow(130))} l/min)).`,
        `At 130 km/h that is about ${f(waterHeat(130) / 1000)} kW – like seven electric heaters. The water enters the radiator only ${COOL.dT} °C hotter than it leaves, so the pump moves ((${f(waterFlow(130))} l/min)).`,
      ),
      L(
        `Студеният двигател се износва бързо. Затова **термостатът** държи пътя към радиатора затворен до около ${COOL.open} °C и го отваря докрай при ${COOL.full} °C.`,
        `A cold engine wears fast. So the **thermostat** keeps the way to the radiator closed up to about ${COOL.open} °C and opens it fully at ${COOL.full} °C.`,
      ),
      L(
        `В движение вятърът стига и остава. На светофара няма вятър – водата се качва и при ${COOL.fanOn} °C __се включват вентилаторите__. Под налягане тя завира чак при около ${COOL.boil} °C.`,
        `On the move the wind is more than enough. At a red light there is no wind – the water heats up and at ${COOL.fanOn} °C __the fans come on__. Under pressure it boils only at about ${COOL.boil} °C.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 16 – пътят на водата: двигател, термостат, радиатор', 'fig. 16 – the way of the water: engine, thermostat, radiator'),
      formulaNote: L('ṁ – колко вода минава за секунда', 'ṁ – how much water passes each second'),
      sticky: L(
        'Тънките ребра между тръбичките увеличават площта, която вятърът докосва, десетки пъти. Кал и насекоми между тях греят двигателя.',
        'The thin fins between the tubes make the area the wind touches dozens of times larger. Mud and insects between them heat the engine.',
      ),
      warning: L('Никога не отваряй капачката на горещ двигател!', 'Never open the cap of a hot engine!'),
    },
    formula: 'Q = ṁ · c · ΔT',
    illustration: coolingFig,
  },
  {
    id: 'oil',
    title: L('Маслото – валът плува', 'The oil – a shaft that floats'),
    sentences: [
      L(
        `Коляновият вал не лежи върху метал. Между шийката и лагера има хлабина само ${f(BEARING.c * 1000)} µm, пълна с масло – ==по-тънка от човешки косъм==.`,
        `The crankshaft does not lie on metal. Between the journal and the bearing there is a gap of only ${f(BEARING.c * 1000)} µm, full of oil – ==thinner than a human hair==.`,
      ),
      L(
        `Въртящата се шийка увлича маслото в стесняващия се __клин__ отдолу. Там налягането скача и **повдига вала**: при ${N_RED} min⁻¹ повърхността ѝ се движи с ${f(journalSpeed(N_RED))} m/s.`,
        `The turning journal drags the oil into the narrowing __wedge__ below it. The pressure jumps there and **lifts the shaft**: at ${N_RED} rpm its surface moves at ${f(journalSpeed(N_RED))} m/s.`,
      ),
      L(
        `Колкото по-бързо, толкова по-дебел е филмът: около ${f(filmThickness(1200), 1)} µm на празен ход и ((${f(filmThickness(N_RED), 1)} µm)) на червената черта при един и същ товар.`,
        `The faster it turns, the thicker the film: about ${f(filmThickness(1200), 1)} µm at idle and ((${f(filmThickness(N_RED), 1)} µm)) at the red line under the same load.`,
      ),
      L(
        'При спрял двигател филма го няма и валът ==ляга върху лагера==. Затова най-много износване има в **първите секунди** след палене, преди помпата да напълни каналите.',
        'With the engine stopped there is no film and the shaft ==rests on the bearing==. So most of the wear happens in the **first seconds** after starting, before the pump has filled the passages.',
      ),
    ],
    annotations: {
      caption: L('фиг. 17 – основен лагер на коляновия вал (хлабината е силно увеличена)', 'fig. 17 – a main bearing of the crankshaft (the gap is hugely enlarged)'),
      formulaNote: L('c – хлабина, ε – колко е изместен валът (0 до 1)', 'c – clearance, ε – how far the shaft has moved (0 to 1)'),
      sticky: L(
        'Помпата не държи вала – тя само доставя маслото. Налягането, което го носи, го прави самото въртене.',
        'The pump does not hold the shaft up – it only delivers the oil. The pressure that carries it is made by the turning itself.',
      ),
      warning: L('Свети лампата за масло? Гаси веднага!', 'The oil light is on? Stop the engine at once!'),
    },
    formula: 'h = c · (1 − ε)',
    illustration: oilFig,
  },
];
