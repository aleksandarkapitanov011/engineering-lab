/** The notebook of the formula car's engine. Figures: theoryFigs.ts; numbers: physics.ts, params.ts. */
import type { TheoryPage } from '../../core/types';
import { SQUEEZED } from './motion';
import * as P from './params';
import { RPM } from './params';
import { ASSUMED, ELECTRIC, airFlow, fuelFlow, fuelPower, ideal, intakeBar, pistonAcceleration, pistonSpeed, power, torque } from './physics';
import { crankFig, cycleFig, fuelFig, machineFig, ratioFig, turboFig, valveFig } from './theoryFigs';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
/** A round number with its thousands apart, in both languages. */
const big = (n: number): [string, string] => {
  const s = String(Math.round(n));
  return s.length < 5 ? [s, s] : [s.replace(/(?=(\d{3})+$)/g, ' ').trim(), s.replace(/(?=(\d{3})+$)/g, ',').replace(/^,/, '')];
};
const n = RPM.best;
const [bestBg, bestEn] = big(n);
const [turboBg, turboEn] = big(P.TURBO.maxRpm);
const [machineBg, machineEn] = big(P.MACHINE_RATIO * RPM.max);
const pc = (v: number): string => (100 * v).toFixed(0);
const g = Math.round(pistonAcceleration(n, P.ROD) / 9.81 / 100) * 100;
/** Force on the pin at top dead centre from the mass of the piston set (0.35 kg), tonnes-force. */
const pull = (0.35 * g) / 1000;

export const theory: TheoryPage[] = [
  {
    id: 'cycle',
    title: L('Четири такта, шест цилиндъра', 'Four strokes, six cylinders'),
    sentences: [
      L('Всеки цилиндър повтаря четири хода: ((всмукване, сгъстяване, работен ход, изпускане)). Те траят ==два оборота на коляновия вал==, а само работният ход дава енергия.', 'Every cylinder repeats four strokes: ((intake, compression, power, exhaust)). They take ==two turns of the crankshaft==, and only the power stroke gives energy.'),
      L(`Редът на запалване тук е **${P.FIRING.join('–')}**. Двете редици са под 90°, а по два цилиндъра делят обща шийка, затова запалванията идват ту след 90°, ту след 150°.`, `The firing order here is **${P.FIRING.join('–')}**. The two banks stand at 90° and two cylinders share each crank pin, so the firings come after 90° and 150° in turn.`),
      L(`При ${bestBg} оборота в минута целият цикъл трае само **${(120000 / n).toFixed(1)} ms**. За това време горивото трябва да се впръска, смеси и изгори.`, `At ${bestEn} revolutions per minute the whole cycle takes just **${(120000 / n).toFixed(1)} ms**. In that time the fuel has to be sprayed in, mixed and burnt.`),
    ],
    annotations: {
      caption: L('фиг. 1 – жълто-червено: гори; кафяво: излиза; синьо: въздух', 'fig. 1 – yellow to red: burning; brown: leaving; blue: air'),
      formulaNote: L('V – работен обем, D – диаметър, s – ход, z – брой цилиндри', 'V – displacement, D – bore, s – stroke, z – number of cylinders'),
      sticky: L('Неравните интервали дават на такъв двигател характерния му дрезгав звук.', 'The uneven gaps give such an engine its hoarse sound.'),
    },
    formula: `V = z · π·D²/4 · s = 6 · 50.27 · 5.3 ≈ ${P.VOLUME.toFixed(0)} cm³`,
    illustration: cycleFig,
  },
  {
    id: 'ratio',
    title: L('Колкото по-силно се свие, толкова повече работа', 'The harder the squeeze, the more work'),
    sentences: [
      L(`**Степента на сгъстяване** показва колко пъти се свива газът. Тук тя е ${P.RATIO}: от ${(P.SWEPT + P.CHAMBER).toFixed(0)} cm³ остават ==${P.CHAMBER.toFixed(1)} cm³== – малко повече от супена лъжица.`, `The **compression ratio** says how many times the gas is squeezed. Here it is ${P.RATIO}: ${(P.SWEPT + P.CHAMBER).toFixed(0)} cm³ become ==${P.CHAMBER.toFixed(1)} cm³==, a little more than a tablespoon.`),
      L(`След горенето газът се разширява също толкова пъти и отдава повече от топлината си. Идеалната граница расте от ${pc(ideal(10))} % при 10 до **${pc(ideal(P.RATIO))} %** при ${P.RATIO}.`, `After burning, the gas expands as many times and gives up more of its heat. The ideal limit rises from ${pc(ideal(10))} % at 10 to **${pc(ideal(P.RATIO))} %** at ${P.RATIO}.`),
      L(`Цената: въздухът се нагрява до около ${SQUEEZED.celsius} °C още преди искрата. Ако сместа ((пламне сама)), налягането скача рязко и чука по буталото – това е __детонация__. Към всеки цилиндър има датчик, който я чува.`, `The price: the air heats up to about ${SQUEEZED.celsius} °C before the spark. If the mixture ((lights by itself)), the pressure jumps and hammers the piston – this is __knock__. A sensor at every cylinder listens for it.`),
    ],
    annotations: {
      caption: L('фиг. 2 – идеалният цикъл с въздух', 'fig. 2 – the ideal cycle with air'),
      formulaNote: L('ε – степен на сгъстяване, κ = 1.4 за въздух', 'ε – compression ratio, κ = 1.4 for air'),
      sticky: L(`Истинският двигател губи топлина през стените и с газа. Тук е прието, че до вала стигат ${pc(ASSUMED.share)} %.`, `A real engine loses heat through its walls and with the gas. Here ${pc(ASSUMED.share)} % is assumed to reach the shaft.`),
    },
    formula: 'η = 1 − 1 / ε^(κ−1)',
    illustration: ratioFig,
  },
  {
    id: 'crank',
    title: L('Бутало, което тежи повече от тон', 'A piston that weighs over a tonne'),
    sentences: [
      L(`Буталото спира и тръгва обратно ==два пъти на оборот==. При ${bestBg} min⁻¹ средната му скорост е ${pistonSpeed(n).toFixed(1)} m/s.`, `The piston stops and turns back ==twice in every revolution==. At ${bestEn} min⁻¹ its mean speed is ${pistonSpeed(n).toFixed(1)} m/s.`),
      L(`В горната точка ускорението е около **${g} пъти земното**. Бутало с болт и пръстени от 350 g дърпа мотовилката, сякаш тежи ${pull.toFixed(1)} тона.`, `At the top its acceleration is about **${g} times that of gravity**. A piston of 350 g with its pin and rings pulls at the rod as if it weighed ${pull.toFixed(1)} tonnes.`),
      L('Долу ускорението е по-малко, защото наклонената мотовилка ((удължава спирането)). Затова кривата не е еднаква горе и долу.', 'At the bottom the acceleration is smaller, because the leaning rod ((draws the stop out)). That is why the curve is not the same at the top and at the bottom.'),
      L('Силата расте с __квадрата на оборотите__. Затова ходът е къс, а мотовилката е от титан.', 'The force grows with __the square of the speed__. So the stroke is short and the rod is of titanium.'),
    ],
    annotations: {
      caption: L(`фиг. 3 – ускорение при ${bestBg} min⁻¹`, `fig. 3 – acceleration at ${bestEn} min⁻¹`),
      formulaNote: L('r – половината ход, l – дължина на мотовилката, ω – ъглова скорост', 'r – half the stroke, l – length of the rod, ω – angular speed'),
      sticky: L('Най-опасният миг за мотовилката не е взривът, а горната точка без газ отгоре: тогава нищо не помага да спре буталото.', 'The worst moment for the rod is not the burning but the top with no gas above: then nothing helps it to stop the piston.'),
    },
    formula: 'a = r · ω² · (1 + r / l)',
    illustration: crankFig,
  },
  {
    id: 'valves',
    title: L('Клапани на въздушни пружини', 'Valves on air springs'),
    sentences: [
      L(`Гърбицата натиска **кобилицата**, а тя – клапана. Разпределителният вал прави ==половин оборот за един на коляновия==, защото всеки клапан се отваря веднъж на два оборота.`, `The cam presses the **finger follower**, and that one the valve. The camshaft makes ==half a turn to one of the crankshaft==, because each valve opens once in two turns.`),
      L(`При ${bestBg} min⁻¹ клапанът се отваря и затваря ${(n / 120).toFixed(0)} пъти в секунда. Навита стоманена пружина започва да ((трепти сама)) и клапанът отскача от гърбицата.`, `At ${bestEn} min⁻¹ a valve opens and shuts ${(n / 120).toFixed(0)} times a second. A coiled steel spring starts to ((shake by itself)), and the valve jumps off its cam.`),
      L('Затова тук го връща ==въздух под налягане== в малко цилиндърче около стъблото. Въздухът почти няма маса и не трепти.', 'So here ==compressed air== in a small cylinder round the stem pushes it back. Air has almost no mass and does not shake.'),
      L('Около горната точка след изпускането двата вида клапани са __отворени заедно__ за 26° от въртенето: излизащият газ помага на пресния въздух да влезе.', 'Round the top after the exhaust stroke both kinds of valves are __open together__ for 26° of the turn: the leaving gas helps the fresh air in.'),
    ],
    annotations: {
      caption: L('фиг. 4 – цилиндър 1, забавено', 'fig. 4 – cylinder 1, slowed down'),
      formulaNote: L('зъби: колянов вал 40, средно колело 80 и 50, разпределителен вал 50', 'teeth: crankshaft 40, centre gear 80 and 50, camshaft 50'),
      sticky: L('Ако въздухът изтече, клапаните остават отворени и буталата ги удрят. Затова се носи и резерв от сгъстен въздух.', 'If the air leaks out, the valves stay open and the pistons hit them. So a reserve of compressed air is carried, too.'),
    },
    formula: 'i = (40 / 80) · (50 / 50) = 1 / 2',
    illustration: valveFig,
  },
  {
    id: 'fuel',
    title: L('Ограничено е горивото, не въздухът', 'The fuel is limited, not the air'),
    sentences: [
      L(`Правилникът позволява горивото да внася най-много **3000 MJ на час** – ${fuelPower(n).toFixed(0)} kW топлина. Границата расте с оборотите и ==спира да расте при ${bestBg} min⁻¹==.`, `The rules let the fuel bring in **3000 MJ an hour** at most – ${fuelPower(n).toFixed(0)} kW of heat. The limit grows with the engine speed and ==levels off at ${bestEn} min⁻¹==.`),
      L(`До вала стигат около ${pc(ASSUMED.share)} %: ${power(n).toFixed(0)} kW и ${torque(n).toFixed(0)} N·m. Над ${bestBg} min⁻¹ горивото е същото, а триенето расте – затова ((по-високи обороти не помагат)).`, `About ${pc(ASSUMED.share)} % reach the shaft: ${power(n).toFixed(0)} kW and ${torque(n).toFixed(0)} N·m. Above ${bestEn} min⁻¹ the fuel stays the same while the friction grows – so ((higher speed does not help)).`),
      L(`За да изгорят ${fuelFlow(n).toFixed(1)} g гориво в секунда, трябват ${airFlow(n).toFixed(2)} kg въздух. В 1.6 литра той се побира само ако е сгъстен до около __${intakeBar(n).toFixed(1)} bar__.`, `Burning ${fuelFlow(n).toFixed(1)} g of fuel a second takes ${airFlow(n).toFixed(2)} kg of air. It fits into 1.6 litres only when compressed to about __${intakeBar(n).toFixed(1)} bar__.`),
    ],
    annotations: {
      caption: L('фиг. 5 – само двигателят, без електрическата машина', 'fig. 5 – the engine alone, without the electric machine'),
      formulaNote: L('n – обороти в минута; E – енергия на горивото, MJ/h', 'n – revolutions per minute; E – energy of the fuel, MJ/h'),
      sticky: L('Който извлече повече работа от същото гориво, печели. Затова тези двигатели са сред най-икономичните бензинови.', 'Whoever gets more work from the same fuel wins. That is why these engines are among the most efficient petrol ones.'),
    },
    formula: 'E = 0.27 · n + 165 ≤ 3000',
    illustration: fuelFig,
  },
  {
    id: 'turbo',
    title: L('Газът, който тръгва да се изхвърля', 'Gas on its way out'),
    sentences: [
      L('Газът напуска цилиндрите горещ и под налягане. **Турбината** взема част от тази енергия и през общ вал върти **компресора**, който сгъстява въздуха.', 'The gas leaves the cylinders hot and under pressure. The **turbine** takes part of that energy and, through a shared shaft, turns the **compressor**, which squeezes the air.'),
      L(`Валът прави до ==${turboBg} min⁻¹==. Ръбът на компресорното колело с диаметър ${2 * P.TURBO.compressor.r} mm се движи с ${((Math.PI * 2 * P.TURBO.compressor.r * P.TURBO.maxRpm) / 6e7).toFixed(0)} m/s – над два пъти по-бързо от звука.`, `The shaft makes up to ==${turboEn} min⁻¹==. The rim of the ${2 * P.TURBO.compressor.r} mm compressor wheel moves at ${((Math.PI * 2 * P.TURBO.compressor.r * P.TURBO.maxRpm) / 6e7).toFixed(0)} m/s – more than twice the speed of sound.`),
      L('Сгъстеният въздух е горещ. ((Охладителят)) в колектора го охлажда: студеният въздух е по-плътен и детонацията идва по-трудно.', 'Compressed air is hot. The ((charge cooler)) in the plenum cools it: cold air is denser and makes knock less likely.'),
      L('Когато налягането стигне нужното, __двата предпазни клапана__ пускат излишния газ покрай турбината.', 'When the pressure reaches its target, __the two wastegates__ let the spare gas past the turbine.'),
    ],
    annotations: {
      caption: L('фиг. 6 – валът с двете колела, забавен хиляди пъти', 'fig. 6 – the shaft with its two wheels, slowed down thousands of times'),
      formulaNote: L('u – скорост на ръба, D – диаметър, n – обороти в минута', 'u – speed of the rim, D – diameter, n – revolutions per minute'),
      sticky: L('Когато пилотът натисне газта, колелата първо трябва да се развъртят. Това закъснение го запълва електрическата машина.', 'When the driver presses the throttle, the wheels must first speed up. The electric machine fills that gap.'),
    },
    formula: 'u = π · D · n / 60',
    illustration: turboFig,
  },
  {
    id: 'machine',
    title: L('Втори двигател до първия', 'A second engine beside the first'),
    sentences: [
      L(`Електрическата машина е закачена през зъбни колела за предния край на вала и добавя до **${ELECTRIC} kW** – почти колкото самия двигател.`, `The electric machine is geared to the front end of the shaft and adds up to **${ELECTRIC} kW** – almost as much as the engine itself.`),
      L(`Тя се върти ${P.MACHINE_RATIO.toFixed(1)} пъти по-бързо от вала, до ${machineBg} min⁻¹. ==Мощността е момент по обороти==, затова бързата машина може да е малка.`, `It turns ${P.MACHINE_RATIO.toFixed(1)} times faster than the shaft, up to ${machineEn} min⁻¹. ==Power is torque times speed==, so a fast machine can be small.`),
      L('При спиране ролите се сменят: ((колелата въртят машината)), тя става генератор и пълни батерията. Така част от енергията за следващото ускорение идва от предишния завой.', 'Under braking the roles are swapped: ((the wheels turn the machine)), which becomes a generator and charges the battery. So part of the energy for the next straight comes from the last corner.'),
    ],
    annotations: {
      caption: L('фиг. 7 – колянов вал, междинно колело и ротор', 'fig. 7 – crankshaft, idler and rotor'),
      formulaNote: L(`зъби: ${P.FRONT.machine.crank} на вала, ${P.FRONT.machine.pinion} на машината; T при ${machineBg} min⁻¹`, `teeth: ${P.FRONT.machine.crank} on the shaft, ${P.FRONT.machine.pinion} on the machine; T at ${machineEn} min⁻¹`),
      sticky: L('Електрическият мотор дава най-големия си момент веднага, а турбокомпресорът – чак след миг. Двата се допълват.', 'The electric motor gives its greatest torque at once, the turbocharger only after a moment. The two complete each other.'),
    },
    formula: `T = P / ω = ${ELECTRIC} kW / ${((2 * Math.PI * P.MACHINE_RATIO * RPM.max) / 60).toFixed(0)} rad/s ≈ ${((ELECTRIC * 1000 * 60) / (2 * Math.PI * P.MACHINE_RATIO * RPM.max)).toFixed(0)} N·m`,
    illustration: machineFig,
  },
];
