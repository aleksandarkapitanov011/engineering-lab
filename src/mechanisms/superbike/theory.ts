/**
 * Theory notebook of the superbike (Bulgarian and English): the drive from the crank to the wheel, the V4
 * engine, the gearbox and tractive force, the steering geometry, braking, air drag, and then the parts: the
 * clutch, the valve train, the chain, the suspension and leaning into a turn; theoryMore.ts and theoryRide.ts go on from there.
 * The numbers come from the model (params.ts) and from physics.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { GEARS, Z_IDLER } from './gearbox';
import { FORK_OFFSET, I_FINAL, I_PRIMARY, I_SIXTH, I_TOTAL, PRIMARY, RAKE_DEG, SIXTH, TRAIL, WHEELBASE, Z_F, Z_R } from './params';
import {
  BORE,
  CDA,
  DISPLACEMENT,
  ETA,
  H_CG,
  MASS,
  M_PEAK,
  N_PEAK_TORQUE,
  N_RED,
  PEAK,
  RHO,
  STOPPIE_G,
  STROKE,
  V_POWER,
  V_REV,
  WHEELIE_G,
  CHAIN_STRENGTH,
  CLUTCH,
  CLUTCH_F,
  CLUTCH_RM,
  CLUTCH_T,
  CLUTCH_Z,
  F_NAT,
  MU_TYRE,
  OVERLAP,
  SAG,
  SUSP,
  VALVES,
  chainPull,
  chainSpeed,
  leanBike,
  leanIdeal,
  polygonEffect,
  valveAccel,
  vCorner,
  wheelRate,
  powerNeeded,
  totalRatio,
  tractive,
  wheelLoads,
} from './physics';
import { aeroFig, brakingFig, driveFig, engineFig, steeringFig, tractionFig } from './theoryFigs';
import { chainFig, clutchFig, leanFig, suspensionFig, valveFig } from './theoryFigs2';
import { theoryMore } from './theoryMore';
import { theoryRide } from './theoryRide';
import { theoryCurrent } from './theoryCurrent';

/** Bulgarian text uses a decimal comma: numbers formatted with a point are converted here. */
const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const f = (v: number, d = 0): string => v.toFixed(d);
const OFFSET = FORK_OFFSET;
const LAST = GEARS.length - 1;
const frontAt1g = (wheelLoads(-1).front / (MASS * 9.81)) * 100;

export const theory: TheoryPage[] = [
  {
    id: 'drive',
    title: L('От двигателя до колелото', 'From the engine to the wheel'),
    sentences: [
      L(
        'Двигателят се върти бързо, но с малък момент; задното колело трябва да се върти ==много по-бавно и с много по-голям момент==. Затова между тях има **три предавки** една след друга.',
        'The engine turns fast but with little torque; the rear wheel has to turn ==much slower and with much more torque==. So there are **three drives** one after the other.',
      ),
      L(
        `__Първична предавка__ от коляновия вал към съединителя (${PRIMARY.z2}/${PRIMARY.z1} = ${f(I_PRIMARY, 2)}), **скоростна кутия** (в 6-та ${SIXTH.z2}/${SIXTH.z1} = ${f(I_SIXTH, 2)}) и **верига** (${Z_R}/${Z_F} = ${f(I_FINAL, 2)}).`,
        `The __primary drive__ from the crankshaft to the clutch (${PRIMARY.z2}/${PRIMARY.z1} = ${f(I_PRIMARY, 2)}), the **gearbox** (in 6th ${SIXTH.z2}/${SIXTH.z1} = ${f(I_SIXTH, 2)}) and the **chain** (${Z_R}/${Z_F} = ${f(I_FINAL, 2)}).`,
      ),
      L(
        `Общото предавателно отношение е ==произведението== им: i = ${f(I_PRIMARY, 2)}·${f(I_SIXTH, 2)}·${f(I_FINAL, 2)} ≈ ((${f(I_TOTAL, 2)})).`,
        `The overall ratio is their ==product==: i = ${f(I_PRIMARY, 2)}·${f(I_SIXTH, 2)}·${f(I_FINAL, 2)} ≈ ((${f(I_TOTAL, 2)})).`,
      ),
      L(
        `Междинното колело (z = ${Z_IDLER}) __не променя i__ – то само обръща посоката. Затова коляновият вал на този V4 се върти **назад**, срещу колелата.`,
        `The idler gear (z = ${Z_IDLER}) __does not change i__ – it only reverses the direction. That is why the crankshaft of this V4 turns **backwards**, against the wheels.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – задвижването, погледнато отдясно', 'fig. 1 – the drive, seen from the right'),
      formulaNote: L('z на междинното колело се съкращава', 'the idler’s z cancels out'),
      sticky: L(
        'Коляновият вал, който се върти назад, гаси част от жироскопичния ефект на колелата – моторът ляга по-лесно в завой.',
        'A crankshaft turning backwards cancels part of the wheels’ gyroscopic effect – the bike leans into a turn more easily.',
      ),
    },
    formula: `i = (${PRIMARY.z2}/${PRIMARY.z1}) · (${SIXTH.z2}/${SIXTH.z1}) · (${Z_R}/${Z_F}) = ${f(I_TOTAL, 2).replace('.', ',')}`,
    illustration: driveFig,
  },
  {
    id: 'engine',
    title: L('V4 двигател – четири такта', 'The V4 engine – four strokes'),
    sentences: [
      L(
        'Всеки цилиндър работи в ==четири такта==: всмукване, сгъстяване, **работен ход** и изпускане. Цикълът трае два оборота на коляновия вал – 720°.',
        'Every cylinder works in ==four strokes==: intake, compression, **power** and exhaust. The cycle takes two turns of the crankshaft – 720°.',
      ),
      L(
        'Цилиндрите са в два реда под **90°**. Двете мотовилки от двата реда лягат __на обща шийка__, а двете шийки на вала са разместени на 70°.',
        'The cylinders stand in two banks at **90°**. The two con rods of a front and a rear cylinder share __one crank pin__, and the two pins are 70° apart.',
      ),
      L(
        'Затова запалванията не са на равни интервали: 0° · 90° · 290° · 380°. Два бързи тласъка, после пауза – ((twin pulse)). Паузите помагат на задната гума да ==сцепи по-добре==.',
        'So the cylinders do not fire at even intervals: 0° · 90° · 290° · 380°. Two quick pulses, then a pause – ((twin pulse)). The pauses help the rear tyre ==grip better==.',
      ),
      L(
        `Работният обем е V = π/4·D²·s·z = π/4·${f(BORE)}²·${f(STROKE, 1)}·4 ≈ **${f(DISPLACEMENT)} cm³**. Ходът е къс (s < D), затова двигателят може да върти до ${N_RED} min⁻¹.`,
        `The swept volume is V = π/4·D²·s·z = π/4·${f(BORE)}²·${f(STROKE, 1)}·4 ≈ **${f(DISPLACEMENT)} cm³**. The stroke is short (s < D), so the engine can rev to ${N_RED} min⁻¹.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 2 – цилиндри 1 и 2 на обща шийка и работните ходове на четирите', 'fig. 2 – cylinders 1 and 2 on one pin, and the power strokes of all four'),
      formulaNote: L('z – брой цилиндри', 'z – number of cylinders'),
      sticky: L('Искрата пали сместа малко преди горната мъртва точка; газовете бутат буталото и мотовилката въртят вала.', 'The spark lights the mixture just before top dead centre; the gas pushes the piston and the con rod turns the crank.'),
      warning: L('Работен ход – само ½ оборот от всеки два!', 'Power – only ½ a turn out of every two!'),
    },
    formula: `V = π/4 · D² · s · z = ${f(DISPLACEMENT)} cm³`,
    illustration: engineFig,
  },
  {
    id: 'gearbox',
    title: L('Скоростна кутия и теглителна сила', 'Gearbox and tractive force'),
    sentences: [
      L(
        `Двигателят дава силен момент само в ==тесен диапазон== обороти (тук около ${M_PEAK} N·m при ${N_PEAK_TORQUE} min⁻¹). Шестте предавки „разтягат“ този диапазон върху всички скорости – от тръгване до ${f(V_REV)} km/h.`,
        `The engine gives strong torque only in a ==narrow band== of speeds (here about ${M_PEAK} N·m at ${N_PEAK_TORQUE} min⁻¹). The six gears “stretch” that band over every road speed – from pulling away to ${f(V_REV)} km/h.`,
      ),
      L(
        `Теглителната сила на гумата е **F = M·i·η/r**: в 1-ва (i ≈ ${f(totalRatio(0), 1)}) тя е до ${f(Math.round(tractive(N_PEAK_TORQUE, 0) / 10) * 10)} N, в 6-та (i ≈ ${f(totalRatio(LAST), 1)}) – около ${f(Math.round(tractive(N_PEAK_TORQUE, LAST) / 10) * 10)} N.`,
        `The tractive force of the tyre is **F = M·i·η/r**: in 1st (i ≈ ${f(totalRatio(0), 1)}) it reaches ${f(Math.round(tractive(N_PEAK_TORQUE, 0) / 10) * 10)} N, in 6th (i ≈ ${f(totalRatio(LAST), 1)}) about ${f(Math.round(tractive(N_PEAK_TORQUE, LAST) / 10) * 10)} N.`,
      ),
      L(
        'При всяко превключване оборотите __падат__ и двигателят продължава от средата на диапазона. Добре подбраните предавки следват ==линията на постоянна мощност== (пунктира).',
        'At every upshift the engine speed __drops__ and the engine carries on from the middle of its band. Well chosen gears follow the ==line of constant power== (dashed).',
      ),
      L(
        `В 1-ва и 2-ра силата е по-голяма, отколкото позволява ((предното колело)): над ${f(WHEELIE_G, 2)} g то се вдига. Затова електрониката дозира газта (anti-wheelie).`,
        `In 1st and 2nd the force is more than ((the front wheel)) allows: above ${f(WHEELIE_G, 2)} g it lifts. That is why the electronics meter the throttle (anti-wheelie).`,
      ),
    ],
    annotations: {
      caption: L('фиг. 3 – теглителна сила във всяка предавка', 'fig. 3 – tractive force in every gear'),
      formulaNote: L(`η ≈ ${f(ETA, 2)} – загуби в зъбните колела и веригата`, `η ≈ ${f(ETA, 2)} – losses in the gears and the chain`),
      sticky: L(
        'Шестте двойки колела са винаги зацепени. Превключва се с палци, които заключват едно колело към вала.',
        'The six gear pairs are always in mesh. Shifting moves dogs that lock one gear to its shaft.',
      ),
      warning: L('Над червената линия предното колело се вдига!', 'Above the red line the front wheel lifts!'),
    },
    formula: 'F = M · i · η / r',
    illustration: tractionFig,
  },
  {
    id: 'steering',
    title: L('Геометрия на кормилото', 'Steering geometry'),
    sentences: [
      L(
        `Оста на кормилото е наклонена назад под ъгъл ε = ${RAKE_DEG}°. Продължена надолу, тя ==пресича пътя пред допира на гумата==.`,
        `The steering axis leans back at an angle ε = ${RAKE_DEG}° (rake). Carried down, it ==meets the road ahead of the tyre contact==.`,
      ),
      L(
        `Разстоянието между двете точки е __следата__ t ≈ ${f(TRAIL)} mm. Допирът ((следва)) оста – като колелцето на количка за пазаруване, и колелото само се изправя.`,
        `The distance between the two points is the __trail__ t ≈ ${f(TRAIL)} mm. The contact ((trails)) the axis – like a shopping trolley castor – so the wheel straightens itself.`,
      ),
      L(
        'По-голям ъгъл и по-дълга следа → **по-стабилно** на права, но по-бавно влизане в завой. Спортните мотори имат малък ε и къса следа.',
        'A larger angle and a longer trail → **steadier** in a straight line, but slower into a turn. Sports bikes have a small ε and a short trail.',
      ),
      L(
        `Отместването на вилката пред оста (e ≈ ${f(OFFSET)} mm) ==скъсява следата==; R е радиусът на предната гума.`,
        `The fork offset ahead of the axis (e ≈ ${f(OFFSET)} mm) ==shortens the trail==; R is the radius of the front tyre.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 4 – ъгъл на вилката и следа', 'fig. 4 – rake and trail'),
      formulaNote: L('R – радиус на гумата, e – отместване', 'R – tyre radius, e – offset'),
      sticky: L(
        'Обърнатата (USD) вилка държи дебелите тръби горе, в стягите, където огъването е най-голямо.',
        'The upside-down (USD) fork keeps the thick tubes at the top, in the clamps, where the bending is largest.',
      ),
      warning: L('Отрицателна следа = кормилото не се изправя само!', 'Negative trail = the steering will not straighten itself!'),
    },
    formula: 't = (R · sin ε − e) / cos ε',
    illustration: steeringFig,
  },
  {
    id: 'braking',
    title: L('Спиране и пренос на тежестта', 'Braking and load transfer'),
    sentences: [
      L(
        'При спиране инерцията ==бута масата напред== в центъра на тежестта (ЦТ), който е на височина h над пътя.',
        'When braking, inertia ==pushes the mass forwards== at the centre of gravity (CG), which is a height h above the road.',
      ),
      L(
        `Натоварването преминава от задното към предното колело: __ΔN = m·a·h/L__. При 1 g предното колело носи ${f(frontAt1g)}% от тежестта.`,
        `Load moves from the rear wheel to the front: __ΔN = m·a·h/L__. At 1 g the front wheel carries ${f(frontAt1g)}% of the weight.`,
      ),
      L(
        'Затова **предната спирачка** върши основната работа – два диска 330 mm с радиални апарати, а задната е един малък диск.',
        'That is why the **front brake** does most of the work – two 330 mm discs with radial calipers – while the rear has one small disc.',
      ),
      L(
        `Над a = g·(L − b)/h ≈ ((${f(STOPPIE_G, 2)} g)) задното колело се вдига („stoppie“). Сцеплението на гумата (μ ≈ 1,1) е почти на същата граница.`,
        `Above a = g·(L − b)/h ≈ ((${f(STOPPIE_G, 2)} g)) the rear wheel lifts (a “stoppie”). The tyre grip (μ ≈ 1.1) is almost at the same limit.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 5 – сили при спиране', 'fig. 5 – forces when braking'),
      formulaNote: L(`h – височина на ЦТ, L = ${f(WHEELBASE)} mm`, `h – CG height, L = ${f(WHEELBASE)} mm`),
      sticky: L(`Приемаме m = ${MASS} kg (мотор и водач), h = ${H_CG} mm, b – ЦТ пред задната ос.`, `We take m = ${MASS} kg (bike and rider), h = ${H_CG} mm, b – the CG ahead of the rear axle.`),
      warning: L('Олекналото задно колело блокира лесно!', 'A light rear wheel locks easily!'),
    },
    formula: 'ΔN = m · a · h / L',
    illustration: brakingFig,
  },
  {
    id: 'aero',
    title: L('Въздух и максимална скорост', 'Air drag and top speed'),
    sentences: [
      L(
        'Въздухът спира мотора със сила F = ½·ρ·c·A·v², а мощността, нужна да я преодолееш, расте с ==куба на скоростта==.',
        'The air holds the bike back with a force F = ½·ρ·c·A·v², and the power needed to overcome it grows with the ==cube of the speed==.',
      ),
      L(
        `При 150 km/h са нужни около ${f(powerNeeded(150) / 1000)} kW, при 300 km/h – около ${f(powerNeeded(300) / 1000)} kW: двойно по-бързо → почти **8 пъти** повече мощност.`,
        `At 150 km/h it takes about ${f(powerNeeded(150) / 1000)} kW, at 300 km/h about ${f(powerNeeded(300) / 1000)} kW: twice as fast → almost **8 times** the power.`,
      ),
      L(
        'Водачът, легнал зад слюдата, намалява c·A – ==обтекателите и позата== решават максималната скорост повече от няколко киловата.',
        'A rider tucked in behind the screen lowers c·A – ==the fairings and the riding position== decide the top speed more than a few kilowatts.',
      ),
      V_POWER > V_REV
        ? L(
            `С ${f(PEAK.p / 1000)} kW мощността би стигнала за ≈ ${f(V_POWER)} km/h, но в 6-та двигателят опира в ((ограничителя)) при ≈ ${f(V_REV)} km/h.`,
            `With ${f(PEAK.p / 1000)} kW the power would reach ≈ ${f(V_POWER)} km/h, but in 6th the engine hits the ((rev limiter)) at ≈ ${f(V_REV)} km/h.`,
          )
        : L(
            `Максималната скорост е там, където двете линии се пресичат: ≈ ((${f(V_POWER)} km/h)).`,
            `The top speed is where the two lines cross: ≈ ((${f(V_POWER)} km/h)).`,
          ),
    ],
    annotations: {
      caption: L('фиг. 6 – нужна и налична мощност', 'fig. 6 – power needed and power available'),
      formulaNote: L(`c·A ≈ ${f(CDA, 2)} m² – приета стойност`, `c·A ≈ ${f(CDA, 2)} m² – an assumed value`),
      sticky: L(
        `Търкалящото съпротивление на гумите е малко – около ${f((powerNeeded(300) - 0.5 * RHO * CDA * (300 / 3.6) ** 3) / 1000, 1)} kW при 300 km/h.`,
        `The rolling resistance of the tyres is small – about ${f((powerNeeded(300) - 0.5 * RHO * CDA * (300 / 3.6) ** 3) / 1000, 1)} kW at 300 km/h.`,
      ),
    },
    formula: 'P = ½ · ρ · c·A · v³ + f · m · g · v',
    illustration: aeroFig,
  },
  {
    id: 'clutch',
    title: L('Съединителят – много дискове в масло', 'The clutch – many plates in oil'),
    sentences: [
      L(
        'Съединителят свързва двигателя с кутията и ги ==разделя при потегляне и смяна на предавка==. Кошът се върти с първичната предавка, главината – с вала на кутията.',
        'The clutch joins the engine to the gearbox and ==separates them to pull away and to change gear==. The basket turns with the primary drive, the hub with the gearbox shaft.',
      ),
      L(
        `Между тях са **${CLUTCH.plates} фрикционни** и стоманени диска, редувани един след друг. Пружините ги притискат със сила около ${f(CLUTCH_F / 100) }00 N и триенето предава момента.`,
        `Between them sit **${CLUTCH.plates} friction** and steel plates, one after the other. The springs press them together with about ${f(CLUTCH_F / 100)}00 N and friction carries the torque.`,
      ),
      L(
        `Всеки фрикционен диск трие от ==двете си страни==, затова повърхнините са z = ${CLUTCH_Z}. Много малки дискове предават толкова, колкото един огромен – и се събират в мотора.`,
        `Every friction plate rubs on ==both its faces==, so there are z = ${CLUTCH_Z} surfaces. Many small plates carry as much as one huge one – and they fit in the engine.`,
      ),
      L(
        `Нужни са ${f(CLUTCH_T)} N·m; при μ = ${f(CLUTCH.mu, 2)} в масло и rₘ = ${f(CLUTCH_RM * 1000)} mm съединителят държи с ((30 % резерв)). Когато се приплъзва, дисковете се __загряват__.`,
        `It has to carry ${f(CLUTCH_T)} N·m; with μ = ${f(CLUTCH.mu, 2)} in oil and rₘ = ${f(CLUTCH_RM * 1000)} mm the clutch holds with ((30 % reserve)). While it slips the plates __heat up__.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 7 – съединителят на първичния вал', 'fig. 7 – the clutch on the input shaft'),
      formulaNote: L('z – брой триещи се повърхнини', 'z – the number of friction faces'),
      sticky: L(
        'Анти-хопинг (slipper) съединителят се отваря сам, когато задното колело тика двигателя при рязко намаляване – колелото не подскача.',
        'A slipper clutch opens by itself when the rear wheel drives the engine on a hard downshift – the wheel does not hop.',
      ),
      warning: L('Дълго приплъзване изгаря дисковете!', 'Long slipping burns the plates!'),
    },
    formula: 'M = μ · F · z · rₘ',
    illustration: clutchFig,
  },
  {
    id: 'valves',
    title: L('Газоразпределение – гърбици и клапани', 'Valve train – cams and valves'),
    sentences: [
      L(
        'Всеки цилиндър има ==четири клапана==: два за свежата смес и два за изгорелите газове. Отварят ги **гърбици** на два разпределителни вала над тях (DOHC).',
        'Every cylinder has ==four valves==: two for the fresh charge and two for the burnt gas. They are opened by **cams** on two camshafts above them (DOHC).',
      ),
      L(
        'Разпределителният вал се върти ==два пъти по-бавно== от коляновия: клапанът се отваря веднъж на цикъл, а цикълът е два оборота.',
        'The camshaft turns ==at half the speed== of the crankshaft: a valve opens once a cycle, and a cycle is two turns.',
      ),
      L(
        `Клапаните се отварят по-рано и затварят по-късно от мъртвите точки – газът има инерция. Около ГМТ двата са отворени заедно ((${f(OVERLAP)}°)) – __застъпване__.`,
        `The valves open earlier and close later than the dead centres – the gas has inertia. Round TDC both are open together ((${f(OVERLAP)}°)) – the __overlap__.`,
      ),
      L(
        `При 14000 min⁻¹ всмукателният клапан се отваря ${f(14000 / 120)} пъти в секунда и ускорява с около **${f(Math.round(valveAccel(14000) / 9.81 / 100) * 100)} g**. Пружините трябва да го върнат навреме.`,
        `At 14000 rpm the intake valve opens ${f(14000 / 120)} times a second and accelerates at about **${f(Math.round(valveAccel(14000) / 9.81 / 100) * 100)} g**. The springs have to bring it back in time.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 8 – клапаните и ходът им за 720°', 'fig. 8 – the valves and their lift over 720°'),
      formulaNote: L(`ход: всм. ${f(VALVES.intake.lift, 1)} mm, изп. ${f(VALVES.exhaust.lift, 1)} mm`, `lift: intake ${f(VALVES.intake.lift, 1)} mm, exhaust ${f(VALVES.exhaust.lift, 1)} mm`),
      sticky: L(
        'Ако пружината не смогне, клапанът „плава“ и може да удари буталото – затова оборотите са ограничени.',
        'If the spring cannot keep up the valve “floats” and may hit the piston – that is why the revs are limited.',
      ),
    },
    formula: 'n_cam = n / 2',
    illustration: valveFig,
  },
  {
    id: 'chain',
    title: L('Веригата и полигоналният ефект', 'The chain and the polygon effect'),
    sentences: [
      L(
        'Веригата не обвива зъбното колело като ремък по окръжност, а ==като многоъгълник== – звената са твърди и се огъват само в шарнирите.',
        'A chain does not wrap the sprocket round a circle like a belt but ==like a polygon== – the links are rigid and bend only at the joints.',
      ),
      L(
        'Затова клонът ѝ ==се повдига и спуска== с всеки зъб и скоростта ѝ пулсира, дори двигателят да се върти равномерно.',
        'So its run ==rises and falls== with every tooth and its speed pulses, even when the engine turns evenly.',
      ),
      L(
        `Колебанието е 1 − cos(180°/z): при предното колело z = ${Z_F} – ((${f(polygonEffect(Z_F) * 100, 1)} %)), при задното z = ${Z_R} – само ${f(polygonEffect(Z_R) * 100, 1)} %. **Малките зъбни колела** вибрират и износват веригата повече.`,
        `The variation is 1 − cos(180°/z): at the front sprocket z = ${Z_F} it is ((${f(polygonEffect(Z_F) * 100, 1)} %)), at the rear z = ${Z_R} only ${f(polygonEffect(Z_R) * 100, 1)} %. **Small sprockets** vibrate and wear the chain more.`,
      ),
      L(
        `В 1-ва при максимален момент веригата тегли с около ${f(chainPull(0) / 1000, 1)} kN – близо до __половината__ от якостта ѝ (${f(CHAIN_STRENGTH / 1000)} kN). В 6-та при ограничителя се движи с ${f(chainSpeed(14000, 5), 1)} m/s.`,
        `In 1st at peak torque the chain pulls with about ${f(chainPull(0) / 1000, 1)} kN – close to __half__ its strength (${f(CHAIN_STRENGTH / 1000)} kN). In 6th at the limiter it runs at ${f(chainSpeed(14000, 5), 1)} m/s.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 9 – предното зъбно колело и клонът на веригата', 'fig. 9 – the front sprocket and the chain run'),
      formulaNote: L('z – брой зъби, p – стъпка 15,875 mm', 'z – number of teeth, p – pitch 15.875 mm'),
      sticky: L(
        'Веригата се разтяга от износване на шарнирите. Колелото се мести назад, за да се опъне – и се сменя, когато стане 1–2 % по-дълга.',
        'The chain stretches as the joints wear. The wheel is moved back to tension it – and it is replaced once it grows 1–2 % longer.',
      ),
    },
    formula: 'Δv / v = 1 − cos(180° / z)',
    illustration: chainFig,
  },
  {
    id: 'suspension',
    title: L('Окачване – пружина и демпфер', 'Suspension – spring and damper'),
    sentences: [
      L(
        '**Пружината** носи тежестта и поема удара от неравността. Сама тя обаче ==люлее== мотора нагоре-надолу дълго след това.',
        'The **spring** carries the weight and absorbs the bump. On its own, though, it ==bounces== the bike up and down long afterwards.',
      ),
      L(
        '**Демпферът** (амортисьорът) прекарва масло през малки отвори и превръща движението в топлина – люлеенето ==спира за едно-две трептения==.',
        'The **damper** pushes oil through small holes and turns the motion into heat – the bouncing ==stops within one or two swings==.',
      ),
      L(
        `Задният амортисьор е свързан с махалото през ==лостов механизъм==: ходът на колелото е ${f(SUSP.lrTop, 1)} пъти по-голям от този на пружината в началото и ${f(SUSP.lrBottom, 1)} пъти в края – окачването става __по-твърдо__ към края на хода.`,
        `The rear shock is connected to the swingarm through a ==linkage==: the wheel travels ${f(SUSP.lrTop, 1)} times as far as the spring at first and ${f(SUSP.lrBottom, 1)} times at the end – the suspension gets __stiffer__ towards the end of its travel.`,
      ),
      L(
        `Твърдост на колелото k ≈ ${f(wheelRate(SAG) / 1000)} N/mm при ${SUSP.ms} kg отзад: собствената честота е ((${f(F_NAT, 1)} Hz)) – типична за спортен мотор.`,
        `Wheel rate k ≈ ${f(wheelRate(SAG) / 1000)} N/mm with ${SUSP.ms} kg at the rear: the natural frequency is ((${f(F_NAT, 1)} Hz)) – typical of a sports bike.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 10 – задното колело минава през неравност', 'fig. 10 – the rear wheel rides over a bump'),
      formulaNote: L('k – твърдост на колелото, m – подресорена маса', 'k – wheel rate, m – sprung mass'),
      sticky: L(
        `Без предварително натягане пружината би слегнала ${f(SAG)} mm. С натягане хлътването се настройва на 30–35 mm – колелото може и да падне в дупка, и да поеме удар.`,
        `Without preload the spring would sag ${f(SAG)} mm. With preload the sag is set to 30–35 mm – the wheel can drop into a hole as well as take a bump.`,
      ),
    },
    formula: 'f = (1/2π) · √(k / m)',
    illustration: suspensionFig,
  },
  {
    id: 'lean',
    title: L('Наклон в завой', 'Leaning into a turn'),
    sentences: [
      L(
        'В завой гумата трябва да даде ==центростремителна сила== m·v²/R. Моторът се накланя, докато сумата от нея и теглото ==мине през допира на гумата== – тогава не пада.',
        'In a turn the tyre has to supply the ==centripetal force== m·v²/R. The bike leans until the sum of that and its weight ==passes through the tyre contact== – then it does not fall.',
      ),
      L(
        'Наклонът зависи само от скоростта и радиуса: tan φ₀ = v²/(g·R). Тежък или лек, моторът се накланя еднакво.',
        'The lean depends only on the speed and the radius: tan φ₀ = v²/(g·R). Heavy or light, the bike leans the same.',
      ),
      L(
        `Гумата обаче е **кръгла в профил**: допирът се изнася встрани и моторът трябва да легне ==повече==. При 90 km/h в завой R = 60 m: φ₀ = ${f(leanIdeal(25, 60) / (Math.PI / 180))}°, а моторът – ${f(leanBike(25, 60) / (Math.PI / 180))}°.`,
        `But the tyre is **round in section**: the contact moves out to the side and the bike has to lean ==further==. At 90 km/h on a 60 m radius: φ₀ = ${f(leanIdeal(25, 60) / (Math.PI / 180))}°, the bike ${f(leanBike(25, 60) / (Math.PI / 180))}°.`,
      ),
      L(
        `Границата е сцеплението: tan φ₀ ≤ μ. С μ ≈ ${f(MU_TYRE, 1)} в този завой – най-много ((${f(vCorner(60) * 3.6)} km/h)).`,
        `The limit is grip: tan φ₀ ≤ μ. With μ ≈ ${f(MU_TYRE, 1)} on this turn – at most ((${f(vCorner(60) * 3.6)} km/h)).`,
      ),
    ],
    annotations: {
      caption: L('фиг. 11 – моторът отзад в завой наляво', 'fig. 11 – the bike from behind in a left turn'),
      formulaNote: L('φ₀ – наклон на линията допир–ЦТ', 'φ₀ – lean of the line contact–CG'),
      sticky: L(
        'Водачът, който се изнася навътре от мотора, премества ЦТ – моторът може да е по-изправен при същата скорост.',
        'A rider hanging off to the inside moves the CG – the bike can stay more upright at the same speed.',
      ),
      warning: L('Газ или спирачка в наклон изяждат от сцеплението за завоя!', 'Throttle or brake while leaned eat into the grip for the turn!'),
    },
    formula: 'tan φ₀ = v² / (g · R)',
    illustration: leanFig,
  },
  ...theoryMore,
  ...theoryRide,
  ...theoryCurrent,
];
