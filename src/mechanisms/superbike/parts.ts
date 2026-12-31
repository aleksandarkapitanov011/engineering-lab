/**
 * Parts of the superbike, cut out of the detailed model (glb.ts). The wheels and the front sprocket turn on
 * their kinematic bodies; the fairings come off with the "Fairings" button.
 */
import * as THREE from 'three';
import type { PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { bikePart } from './glb';
import { LINKS, SAG, chain, driveChain, frontSprocket, rearSprocket } from './chain';
import { chainFin, chainGuard, sprocketCover } from './guards';
import { PIVOT, rearCaliper, swingarmArms } from './swingarm';
import { frontBrakes, frontHub } from './brakes';
import { rearLineArm, rearMaster, splitPedal } from './rearBrake';
import { gearSensorHarness } from './wiring';
import { harness } from './harness';
import { gearCase } from './gearCase';
import { airbox } from './airbox';
import { fuelRails } from './fuelRail';
import { fuelCell } from './fuelCell';
import { cylinderBlocks } from './cylinderBlock';
import { portFlanges } from './portFlanges';
import { bellyTray } from './bellyTray';
import { splitGearLever } from './gearLever';
import { fenderMounts, fork } from './fork';
import { cockpitPart, driveDash } from './cockpit';
import { seatPart } from './seat';
import { frameArms } from './frameArms';
import { undertailExhaust } from './silencer';
import { tailLights } from './taillights';
import { fuelCap, gripPads, headCover } from './tank';
import { oilParts } from './oil';
import { driveThrottles, throttles } from './throttle';
import { frontWheelSensor, rearWheelSensor, TONE, toneRing } from './abs';
import { rearAxleBush, tyreValve, VALVES } from './wheelAxle';
import { SHOCK_LEN, SHOCK_STROKE, isStockShock, rearShock } from './shock';
import { shockLinkage } from './linkage';
import { radiatorPack, overflowBottle, waterOutlet } from './radiator';
import { FRONT_TYRE, REAR_TYRE, fitTyre } from './tyres';
import { CRANK_R, ROD, crankshaft, cylinders, drivePistons, driveValvetrain, pistons, valvetrain } from './engine';
import { GENERATOR, STARTER_GEARS, driveGenerator, driveStarter, generator, starter } from './electrics';
import { ELECTRIC } from './physicsCurrent';
import { COUNTER_SPIN, GEARS, Z_IDLER, clutch, countershaft, idler, mainShaft, shifter } from './gearbox';
import { CRANK, PRIMARY, RAKE_DEG, RW, R_TYRE, F_TYRE, S, Z_F, Z_R } from './params';
import { headlights } from './headlights';
import { withLivery } from './livery';
import { fairingScrews } from './fairing';

const L = (bg: string, en: string) => ({ bg, en });
const sc = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];

const meta = (name: [string, string], material: [string, string], func: [string, string], dims: [string, string, string][], label?: [string, string]): PartMeta => ({
  name: L(...name),
  label: label ? L(...label) : undefined,
  material: L(...material),
  func: L(...func),
  dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })),
});

/** A static part straight from the model. */
const fixedPart = (id: string) => (c: PartBuildContext): THREE.Object3D => bikePart(id, c);
/** A part that turns on its body: centred on the body axis. */
const turningPart = (id: string) => (c: PartBuildContext): THREE.Object3D => bikePart(id, c, new THREE.Vector2());

export function makeParts(): PartDef[] {
  return [
    {
      id: 'frame',
      meta: meta(['Рама', 'Frame'], ['Алуминиева сплав', 'Aluminium alloy'], ['Предна рама (monocoque): свързва главата на кормилото с двигателя, който сам е носещ елемент. Върху нея под резервоара е въздушната кутия: тя затваря отгоре четирите дроселни тела. Вътре на всеки отвор стои полирана фуния, а под карбоновия капак е плисиран памучен филтър. Въздухът влиза отпред през къс отвор под главата на кормилото. По рамата вдясно зад двигателя минават два проводника от датчика за положението на коляновия вал, стегнати с две кабелни връзки, до конектор, а от него – кабел до датчика за предавката.', 'Front frame (monocoque): links the steering head to the engine, which is itself a stressed member. On it, under the tank, sits the airbox, closing the four throttle bodies in from above: a polished velocity stack on each bore inside, a pleated cotton filter under its carbon lid, the air coming in from the front through a short snorkel under the steering head. Along the frame on the right behind the engine run two wires from the crank position sensor, held by two cable ties, to a connector, and from it a cable to the gear position sensor.'], [['Маса', 'Mass', '≈ 4 kg'], ['Ъгъл на кормилото', 'Rake', `${RAKE_DEG}°`]]),
      build: (c) => fixedPart('frame')(c).add(frameArms(c.materials), gearSensorHarness(c.materials), airbox(c.materials)),
      position: [0, 0, 0],
      explode: { offset: [0, 0, 0], order: 0 },
      fixed: true,
    },
    {
      id: 'engine',
      meta: meta(['Двигател (картер и глави)', 'Engine (crankcase and heads)'], ['Алуминиев картер, магнезиеви капаци', 'Aluminium crankcase, magnesium covers'], ['V-образен четирицилиндров (90°), четиритактов, течно охлаждане. Всеки ред цилиндри е в собствен отлят блок, закръглен около крайните цилиндри, с ребра за болтовете на главата и фланец отгоре, на който стои главата. Краищата на главите са затворени с лети капаци с болтове. Коляновият вал се върти назад – срещу колелата, за по-лесно накланяне. Във V-то, под всмукателните фунии, са четирите дроселни тела: месинговите клапи в тях се отварят с оборотите – почти затворени на празен ход, широко отворени към червената зона. Горивото идва по две червени рейки – зад задните и пред предните дросели. От тях четири дюзи го впръскват надолу във всеки отвор под клапата. Маркуч отляво свързва рейките, а регулатор на задната държи налягането. Маслото се налива през червената капачка отгоре на капака на съединителя и се прецежда от филтъра, завинтен отпред на картера под предните цилиндри. Скоростната кутия е затворена в картера зад цилиндрите: отгоре с отлят капак с ребра, вдясно – със страничен капак до капака на съединителя, а отзад – с лята стена с ребра, на която стои датчикът за предавката; всички са завинтени по ръба. Картерът е затворен навсякъде с лети стени – отстрани, отпред и отдолу, под коляновия вал и под скоростната кутия. Главите стоят на лята основа и са затворени отстрани, отгоре и по краищата. Отляво кутията е затворена със стена с уплътнение около вторичния вал, а съединителят е обиколен от лята стена.', 'Four-cylinder 90° V, four-stroke, liquid-cooled. Each bank of cylinders is its own casting, rounded round its end bores, with the bosses of the head bolts as ribs down its side and a deck flange the head sits on; the ends of the heads are closed by cast covers, screwed round their edge. The crankshaft turns backwards – against the wheels – so the bike leans in more easily. In the vee, under the intake trumpets, sit the four throttle bodies: the brass butterflies in them open with the engine speed – nearly shut at idle, wide open towards the red line. Fuel comes along two red rails, behind the rear throttle bodies and in front of the front ones; from them four injectors spray it down into each bore under the butterfly. A hose on the left joins the rails, and a regulator on the rear one holds the pressure. Oil goes in through the red cap on top of the clutch cover and is cleaned by the spin-on filter on the front of the crankcase, under the front cylinders. The gearbox is closed in the case behind the cylinders: a ribbed cast lid on top, a side cover on the right next to the clutch cover and a ribbed cast back wall that carries the gear sensor, all bolted round their edges. The case is closed all round by cast walls – at the sides, at the front and underneath, under the crankshaft and under the gearbox. The heads sit on a cast base and are closed at their sides, on top and at their ends. On the left the gearbox is closed by a wall with a seal round the countershaft, and a cast wall runs round the clutch.'], [['Работен обем', 'Displacement', '1103 cm³'], ['Мощност', 'Power', '≈ 158 kW'], ['Диаметър × ход', 'Bore × stroke', '81 × 53.5 mm']]),
      build: (c) => fixedPart('engine')(c).add(oilParts(c.materials), throttles(c.materials), gearCase(c.materials), fuelRails(c.materials), cylinderBlocks(c.materials)),
      drive: driveThrottles, // the throttle butterflies follow the engine speed
      position: [0, 0, 0],
      explode: { offset: sc(30, -660, 40), order: 4 },
    },
    {
      id: 'crankshaft',
      meta: meta(['Колянов вал', 'Crankshaft'], ['Кована стомана, азотирана', 'Forged steel, nitrided'], ['Превръща движението на буталата във въртене. Двете шийки са на 70° една от друга („twin pulse“): запалванията идват на 0°, 90°, 290° и 380° – като при V-образен двуцилиндров. Върти се назад, срещу колелата.', 'Turns the motion of the pistons into rotation. The two crank pins are 70° apart ("twin pulse"): the cylinders fire at 0°, 90°, 290° and 380° – like a V-twin. It turns backwards, against the wheels.'], [['Ход', 'Stroke', `${2 * CRANK_R} mm`], ['Шийки', 'Crank pins', '2 × 70°']]),
      build: (c) => crankshaft(c.materials),
      body: 'crank',
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(-10, -460, -590), order: 4 },
    },
    {
      id: 'generator',
      meta: meta(['Генератор', 'Generator'], ['Стоманена чаша с магнити, медни бобини', 'Steel cup with magnets, copper coils'], ['Прави тока за мотора, докато двигателят работи. Чашата с магнитите стои на левия край на коляновия вал и се върти с него. Медните бобини вътре в нея не се движат. Всеки магнит, който минава покрай бобина, движи ток в жицата ѝ. По трите оранжеви кабела токът отива в регулатора, а оттам – към акумулатора.', 'Makes the bike’s current while the engine runs. The cup with the magnets sits on the left end of the crankshaft and turns with it. The copper coils inside it stand still. Every magnet that passes a coil drives a current in its wire. Along the three orange cables the current goes to the regulator, and from there to the battery.'], [['Магнити', 'Magnets', `${GENERATOR.magnets}`], ['Бобини', 'Coils', `${GENERATOR.coils}`], ['След регулатора', 'After the regulator', `≈ ${Math.round(ELECTRIC.regulated)} V`]]),
      build: (c) => generator(c.materials),
      body: 'crank',
      drive: driveGenerator, // the cup turns, the coils stand still
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(-10, -460, -800), order: 4 },
    },
    {
      id: 'pistons',
      meta: meta(['Бутала и мотовилки', 'Pistons and con rods'], ['Кован алуминий, титанови мотовилки', 'Forged aluminium, titanium con rods'], ['Налягането на горенето бута буталата; мотовилките предават силата на шийките на коляновия вал. Две мотовилки (преден и заден цилиндър) седят една до друга на обща шийка.', 'The combustion pressure pushes the pistons; the con rods pass the force to the crank pins. Two rods (front and rear cylinder) sit side by side on one pin.'], [['Диаметър', 'Bore', '81 mm'], ['Мотовилка', 'Con rod', `${ROD} mm`]], ['Бутала', 'Pistons']),
      build: (c) => pistons(c.materials),
      body: 'crank',
      drive: drivePistons,
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(20, -250, -410), order: 4 },
    },
    {
      id: 'cylinders',
      meta: meta(['Цилиндри', 'Cylinders'], ['Алуминий, покритие никасил', 'Aluminium, Nikasil coating'], ['Два реда по два цилиндъра под 90° (V4). Целият двигател е завъртян назад с 42°: предният ред е по-изправен, а тежестта отива към средата на мотора.', 'Two banks of two cylinders at 90° (V4). The whole engine is turned back by 42°: the front bank stands up more and the weight moves towards the middle of the bike.'], [['Ъгъл между редовете', 'Bank angle', '90°'], ['Наклон назад', 'Rotated back', '42°']]),
      build: (c) => cylinders(c.materials),
      castShadow: false, // inside the engine
      position: [CRANK.x * S, CRANK.y * S, 0],
      explode: { offset: sc(0, -250, -630), order: 4 },
    },
    {
      id: 'valvetrain',
      meta: meta(['Разпределителен механизъм', 'Valve train'], ['Стомана, закалени гърбици', 'Steel, hardened cams'], ['Два разпределителни вала във всяка глава се въртят с половината от оборотите на коляновия вал и отварят по 4 клапана на цилиндър. Всмукателните са откъм средата на V-то, изпускателните – навън. Свещта е в средата.', 'Two camshafts in each head turn at half the crank speed and open 4 valves per cylinder. The intake valves face the middle of the V, the exhaust valves face out. The spark plug is in the middle.'], [['Клапани', 'Valves', '16'], ['Обороти на валовете', 'Camshaft speed', '½ n']], ['Клапани', 'Valves']),
      build: (c) => valvetrain(c.materials),
      body: 'crank',
      drive: driveValvetrain,
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(0, -60, -820), order: 4 },
    },
    {
      id: 'idler',
      meta: meta(['Междинно зъбно колело', 'Idler gear'], ['Закалена стомана', 'Hardened steel'], ['Коляновият вал се върти назад, затова първичната предавка минава през междинно колело: така съединителят и първичният вал се въртят напред, както трябва за колелото.', 'The crankshaft turns backwards, so the primary drive goes through an idler: the clutch and the input shaft then turn forwards, as the wheel needs.'], [['Зъби', 'Teeth', `${Z_IDLER}`], ['Предавателно число на първичната', 'Primary ratio', `${PRIMARY.z2}/${PRIMARY.z1}`]]),
      build: (c) => idler(c.materials),
      body: 'idler',
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(0, -200, 460), order: 4 },
    },
    {
      id: 'clutch',
      meta: meta(['Съединител', 'Clutch'], ['Алуминиев кош, фрикционни и стоманени дискове', 'Aluminium basket, friction and steel plates'], ['Многодисков, в масло. Зъбното колело на коша получава въртенето от двигателя; пружините притискат дисковете и то минава към първичния вал. Ръчката на съединителя отделя дисковете – за тръгване и превключване.', 'Multi-plate, in oil. The gear of the basket takes the drive from the engine; the springs press the plates together and it passes to the input shaft. The clutch lever pulls the plates apart – to move off and to change gear.'], [['Дискове', 'Plates', '7 + 6'], ['Зъби на коша', 'Basket gear', `${PRIMARY.z2}`]]),
      build: (c) => clutch(c.materials),
      body: 'main',
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(0, -120, 520), order: 4 },
    },
    {
      id: 'starter',
      meta: meta(['Стартер', 'Starter motor'], ['Електромотор, стоманени зъбни колела', 'Electric motor, steel gears'], ['Електромотор, който завърта двигателя, за да запали. Стои напречно под задните цилиндри. Малкото му зъбно колело върти едно двойно, то – коша на съединителя, а оттам се завърта и коляновият вал. В двойното колело има свободен ход: щом двигателят запали, външната му половина се върти сама с него, а стартерът спира.', 'The electric motor that turns the engine over so that it can fire. It lies across the bike under the rear cylinders. Its small gear turns a double wheel, that one the clutch basket, and from there the crankshaft turns too. There is a freewheel in the double wheel: once the engine fires, its outer half runs on with the engine by itself, and the starter stops.'], [['Напрежение', 'Voltage', `${ELECTRIC.battery} V`], ['Ток', 'Current', `≈ ${ELECTRIC.starter} A`], ['Зъби', 'Teeth', `${STARTER_GEARS.pinion} · ${STARTER_GEARS.inner}/${STARTER_GEARS.outer} · ${PRIMARY.z2}`]], ['Стартер', 'Starter']),
      build: (c) => starter(c.materials),
      body: 'main',
      drive: driveStarter, // only the wheel in mesh with the clutch turns: the freewheel lets the motor stand
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(130, -150, 230), order: 4 },
    },
    {
      id: 'mainshaft',
      meta: meta(['Първичен вал', 'Input shaft'], ['Хромоникелова стомана, закалена', 'Case-hardened nickel-chrome steel'], ['Носи съединителя и шестте зъбни колела на входа на скоростната кутия. Всички двойки колела са винаги зацепени; включената предавка се избира с пръстени с кулачета на изходящия вал.', 'Carries the clutch and the six gears at the input of the gearbox. All the pairs are always in mesh; the gear in use is chosen by dog rings on the output shaft.'], [['Предавки', 'Gears', '6'], ['Зъби (1-ва … 6-та)', 'Teeth (1st … 6th)', GEARS.map((g) => g.z1).join(' · ')]]),
      build: (c) => mainShaft(c.materials),
      body: 'main',
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(0, -360, 580), order: 4 },
    },
    {
      id: 'countershaft',
      meta: meta(['Вторичен (изходящ) вал', 'Output shaft (countershaft)'], ['Хромоникелова стомана, закалена', 'Case-hardened nickel-chrome steel'], ['Колелата му се въртят свободно, всяко със своята скорост; трите пръстена с кулачета се въртят с вала и, плъзнати встрани, заключват едно от колелата за него (в покой – 6-та). Предното зъбно колело на веригата е на края му.', 'Its gears turn freely, each at its own speed; the three dog rings turn with the shaft and, slid sideways, lock one of the gears to it (6th at rest). The front sprocket of the chain sits on its end.'], [['Предавателни числа', 'Ratios', GEARS.map((g) => (g.z2 / g.z1).toFixed(2)).join(' · ')]]),
      build: (c) => countershaft(c.materials),
      body: 'cs',
      spin: COUNTER_SPIN,
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(0, -640, 360), order: 4 },
    },
    {
      id: 'shifter',
      meta: meta(['Механизъм за превключване', 'Gear selector'], ['Стомана, вилки с бронзово покритие', 'Steel, bronze-coated forks'], ['Педалът завърта барабана с една стъпка; трите канала в него местят вилките, а те плъзгат пръстените с кулачета по изходящия вал. Така се сменя предавката. Лостът на лявата стъпенка е свързан с вала на механизма чрез щанга със сферични накрайници: надолу – по-ниска предавка, нагоре – по-висока.', 'The pedal turns the drum by one step; its three grooves move the forks, and they slide the dog rings along the output shaft. That is how the gear is changed. The lever on the left footrest works the selector shaft through a rod with ball-joint ends: down for a lower gear, up for a higher one.'], [['Вилки', 'Forks', '3'], ['Схема', 'Pattern', '1 – N – 2 – 3 – 4 – 5 – 6']], ['Превключване', 'Selector']),
      build: (c) => shifter(c.materials),
      castShadow: false, // inside the engine
      position: [0, 0, 0],
      explode: { offset: sc(0, -720, 250), order: 4 },
    },
    {
      id: 'sprocketF',
      meta: meta(['Предно зъбно колело', 'Front sprocket'], ['Закалена стомана', 'Hardened steel'], [`Задвижващото колело на веригата, на изходящия вал на скоростната кутия (z = ${Z_F}).`, `The driving sprocket of the chain, on the gearbox output shaft (z = ${Z_F}).`], [['Зъби', 'Teeth', `${Z_F}`], ['Верига', 'Chain', '520']], ['Пиньон', 'Front sprocket']),
      build: (c) => frontSprocket(c.materials),
      body: 'cs',
      position: [0, 0, 0],
      explode: { offset: sc(-10, -30, -260), order: 2 },
    },
    {
      id: 'radiator',
      meta: meta(['Радиатор', 'Radiator'], ['Алуминий, неръждаема мрежа, силикон', 'Aluminium, stainless mesh, silicone'], ['Охлажда течността на двигателя с въздуха, който минава през него; сините силиконови маркучи я водят до двигателя и обратно. Отпред мрежа от неръждаема тел в полирана рамка пази тънките ребра от камъчета, без да спира въздуха. Когато течността се загрее и разшири, капачката на радиатора пуска излишъка по тънък маркуч в прозрачното разширително шишенце зад радиатора (с черти MIN и MAX), а при изстиване я връща обратно.', 'Cools the engine coolant with the air flowing through it; the blue silicone hoses carry it to the engine and back. In front, a stainless wire mesh in a polished frame keeps stones off the thin fins without stopping the air. As the coolant warms and swells, the radiator cap lets the surplus out through a thin hose into the translucent overflow bottle behind the radiator (marked MIN and MAX), and draws it back as it cools.'], [['Челна площ', 'Frontal area', '≈ 0.11 m²']]),
      build: (c) => fixedPart('radiator')(c).add(radiatorPack(c.materials), waterOutlet(c.materials), overflowBottle(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(630, -60, 20), order: 2 },
    },
    {
      id: 'exhaust',
      meta: meta(['Ауспух', 'Exhaust'], ['Стомана и титан, карбонови заглушители', 'Steel and titanium, carbon silencers'], ['Двата задни колектора минават зад двигателя и продължават един до друг нагоре пред задната гума – всеки до свой шестостенен карбонов заглушител под опашката, с титанови пръстени, стоманени нитове и мрежичка в изхода. Предните колектори излизат от главата през общ стоманен фланец, завинтен с три шпилки и гайки, слизат пред двигателя и се събират в колектор „2 в 1“; оттам една тръба минава под двигателя, през редукция, и се влива отдолу в десния колектор. Серийното гърне с катализатора под двигателя го няма – както на състезателна система. Всяка връзка е заварена TIG, с цветни петна от топлината около шева. Нищо не стърчи отстрани.', 'The two rear headers sweep back behind the engine and climb on side by side in front of the rear tyre, each to its own hexagonal carbon silencer under the tail, with titanium bands, steel rivets and a mesh in the outlet. The front headers leave the head through one stainless twin-port flange held by three studs and nuts, come down in front of the engine into a two-into-one collector; from there one pipe runs under the engine, through a reducer, and joins the right header from below. The stock catalyst box under the engine is gone, as on a race system. Every joint is TIG-welded, with the heat colours round the seam. Nothing stands out at the side.'], [['Колектори', 'Headers', '4 → 2'], ['Заглушители', 'Silencers', '2 × 90 mm']]),
      build: (c) => fixedPart('exhaust')(c).add(undertailExhaust(c.materials), rearMaster(c.materials), portFlanges(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, -300, 400), order: 3 },
    },
    {
      id: 'swingarm',
      meta: meta(['Махало', 'Swingarm'], ['Лята и заварена алуминиева сплав', 'Cast and welded aluminium alloy'], ['Двустранно махало: двете рамена хващат оста на задното колело от двете страни и се люлеят около оста зад двигателя, така колелото следва неравностите. Рамената са кутиеобразни греди, най-високи в средата, където огъването е най-голямо; лявото минава през веригата, между двата ѝ клона, с пластмасов плъзгач отгоре. Веригата се опъва с болтовете в краищата, които дърпат оста назад. Отстрани на рамената са завинтени две червени ролки: на тях се закачва стойката, която вдига задното колело в бокса.', 'Double-sided swingarm: its two arms hold the rear axle from both sides and swing about the pivot behind the engine, so the wheel follows the road. The arms are box beams, deepest in the middle where the bending is largest; the left one passes through the chain loop, between its two runs, with a plastic slider on top. The chain is tensioned by the bolts at the arm ends, which pull the axle back. Two red spools are screwed to the sides of the arms: the paddock stand hooks under them to lift the rear wheel.'], [['Дължина', 'Length', `${Math.round(Math.hypot(PIVOT.x - RW.x, PIVOT.y - RW.y))} mm`], ['Провис на веригата', 'Chain sag', `${SAG} mm`]]),
      build: (c) => {
        const g = bikePart('swingarm', c);
        g.add(swingarmArms(c.materials));
        return g;
      },
      position: [0, 0, 0],
      explode: { offset: sc(-330, -40, -280), order: 3 },
    },
    {
      id: 'shock',
      meta: meta(['Заден амортисьор', 'Rear shock'], ['Стомана, алуминий, газ азот', 'Steel, aluminium, nitrogen gas'], ['Пружината носи тежестта, а хидравликата гаси люлеенето. Отгоре е черната глава и позлатеното тяло с резбата, по която червената гайка с черната контрагайка задава предварителното натягане на жълтата пружина; до пружината е златният резервоар с азот и синьото копче за компресията. Отдолу хромираният прът влиза в тялото, гумен ограничител спира удара в края на хода, а червеното копче до долното око регулира отскока. Горе амортисьорът е закрепен със скоба за гърба на двигателя, долу – за коромисло на махалото; тяга от коромислото до картера го завърта и прави окачването прогресивно.', 'The spring carries the weight and the damper stops the bouncing. At the top are the black head and the gold anodised body with the thread on which the red collar and its black lock ring set the preload of the yellow spring; beside the spring sits the gold nitrogen reservoir with the blue compression knob. Below, the chrome shaft slides into the body, a rubber bump stop takes the end of the stroke, and the red knob by the bottom eye sets the rebound. At the top a bracket holds the shock to the back of the engine, at the bottom a rocker on the swingarm; a tie rod from the rocker to the crankcase turns it and makes the suspension progressive.'], [['Ход на колелото', 'Wheel travel', '130 mm'], ['Дължина между очите', 'Eye to eye', `${Math.round(SHOCK_LEN)} mm`], ['Ход на амортисьора', 'Shock stroke', `${SHOCK_STROKE} mm`]], ['Амортисьор', 'Shock']),
      build: (c) => {
        const g = fixedPart('shock')(c);
        g.children.filter((m) => isStockShock(m as THREE.Mesh)).forEach((m) => m.removeFromParent());
        return g.add(rearShock(c.materials), shockLinkage(c.materials));
      },
      position: [0, 0, 0],
      explode: { offset: sc(-60, 470, 0), order: 3 },
    },
    {
      id: 'wheelR',
      meta: meta(['Задно колело', 'Rear wheel'], ['Кована алуминиева джанта, гума 200/60 ZR17, зъбно колело, диск', 'Forged aluminium rim, 200/60 ZR17 tyre, sprocket, disc'], [`Предава тягата на пътя. На главината са задното зъбно колело (z = ${Z_R}) и спирачният диск. Гумата е безкамерна: въздухът се помпа през метален вентил в канала на джантата, между спиците, затворен с червена капачка. На главината отдясно е пръстенът на ABS, а датчикът му минава през носача на спирачния апарат.`, `Puts the drive onto the road. The rear sprocket (z = ${Z_R}) and the brake disc sit on its hub. The tyre is tubeless: it is pumped up through a metal valve in the rim well, between the spokes, closed by a red cap. The ABS tone ring sits on the right of the hub; its sensor goes through the brake caliper's carrier.`], [['Гума', 'Tyre', '200/60 ZR17'], ['Радиус', 'Radius', `${R_TYRE} mm`]]),
      build: (c) => {
        const g = turningPart('wheelR')(c);
        fitTyre(g, c.materials, REAR_TYRE);
        g.add(rearAxleBush(c.materials), tyreValve(c.materials, VALVES.rear), toneRing(c.materials, TONE.rear));
        return g;
      },
      body: 'wheelR',
      position: [0, 0, 0],
      explode: { offset: sc(-440, 0, 40), order: 2 },
    },
    {
      id: 'brakeR',
      meta: meta(['Задна спирачка', 'Rear brake'], ['Двубутален апарат от анодиран алуминий, стоманен диск', 'Two-piston anodised aluminium caliper, steel disc'], ['Апаратът стиска диска на задното колело с две накладки. Седи на носач, надянат на оста: така следва колелото, когато веригата се опъва, а ограничител на махалото не го оставя да се завърти с диска. Натискът идва от педала: рамо на оста му бута буталце в помпата до стъпенката, а оплетен стоманен маркуч води течността покрай оста на махалото и по рамото му до апарата.', 'The caliper squeezes the rear wheel disc between two pads. It sits on a carrier that fits on the axle, so it follows the wheel when the chain is adjusted, and a stop on the swingarm keeps it from turning with the disc. The pressure comes from the pedal: a crank on its shaft pushes a rod into the master cylinder by the footrest, and a braided steel line takes the fluid past the swingarm pivot and along the arm to the caliper.'], [['Бутала', 'Pistons', '2 × Ø 34 mm']], ['Спирачка', 'Brake']),
      build: (c) => new THREE.Group().add(rearCaliper(c.materials), rearLineArm(c.materials), rearWheelSensor(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(-120, -160, 260), order: 1 },
    },
    {
      id: 'sprocketR',
      meta: meta(['Задно зъбно колело', 'Rear sprocket'], ['Ергал (алуминий 7075), анодиран', 'Ergal (aluminium 7075), anodised'], [`Задвижваното колело на веригата (z = ${Z_R}); i = ${Z_R}/${Z_F}. Олекотено с прозорци между рамената.`, `The driven sprocket of the chain (z = ${Z_R}); i = ${Z_R}/${Z_F}. Lightened with windows between the arms.`], [['Зъби', 'Teeth', `${Z_R}`]], ['Венец', 'Rear sprocket']),
      build: (c) => rearSprocket(c.materials),
      body: 'wheelR',
      position: [0, 0, 0],
      explode: { offset: sc(-530, 0, -230), order: 2 },
    },
    {
      id: 'chain',
      meta: meta(['Верига', 'Chain'], ['Стомана, O-пръстени', 'Steel, O-rings'], [`Ролкова верига: предава въртенето от предното към задното зъбно колело, i = ${Z_R}/${Z_F}.`, `Roller chain: carries the rotation from the front to the rear sprocket, i = ${Z_R}/${Z_F}.`], [['Размер', 'Size', '520'], ['Стъпка', 'Pitch', '15.875 mm'], ['Звена', 'Links', `${LINKS}`]]),
      build: (c) => chain(c.materials),
      body: 'wheelR',
      drive: driveChain,
      position: [0, 0, 0],
      explode: { offset: sc(-210, -220, -280), order: 2 },
    },
    {
      id: 'sprocketCover',
      meta: meta(['Капак на предното зъбно колело', 'Front sprocket cover'], ['Въглеродни влакна (кепрова плетка 2×2) в епоксидна смола', 'Carbon fibre (2×2 twill) in epoxy'], ['Затваря предното зъбно колело и веригата там, където тя го обвива; отзад е отворен за двата клона. Пази обувката на ездача и не пуска мръсотия и пръски масло към двигателя.', 'Closes the front sprocket and the chain where it wraps round it; open at the back for the two runs. Guards the rider’s boot and keeps dirt and oil spray off the engine.'], [['Закрепване', 'Fixing', '3 × M6']], ['Капак', 'Cover']),
      build: (c) => sprocketCover(c.materials),
      position: sc(RW.x, RW.y, 0),
      explode: { offset: sc(-60, -40, -330), order: 1 },
    },
    {
      id: 'chainGuard',
      meta: meta(['Предпазител на веригата', 'Chain guard'], ['Лята пластмаса, черен гланц', 'Moulded plastic, gloss black'], ['Покрива горния (опънат) клон и върха на задното зъбно колело: покрив над веригата, който на външния ръб се заобля надолу в пола отстрани на веригата. Две езичета от полата слизат до рамото на вилката и се закрепват с по един винт. Държи настрана обувката, опашката и гумата и спира маслото, което веригата хвърля.', 'Covers the upper (tight) run and the top of the rear sprocket: a roof over the chain that rounds over at its outer edge into a skirt down the outside of the chain. Two tabs from the skirt reach down to the swingarm, a screw through each. Keeps the boot, the tail and the tyre clear and stops the oil the chain throws off.'], [['Дължина', 'Length', '≈ 400 mm']], ['Предпазител', 'Guard']),
      build: (c) => chainGuard(c.materials),
      position: sc(RW.x, RW.y, 0),
      explode: { offset: sc(-60, 220, -260), order: 1 },
    },
    {
      id: 'chainFin',
      meta: meta(['Водач на веригата („перка“)', 'Chain guide ("shark fin")'], ['Полиамид', 'Nylon'], [`Канал около долния (свободния) клон точно преди задното зъбно колело. Ако веригата подскочи, я връща върху зъбите; пази и пролуката между верига и колело. Долният клон виси свободно – провис ≈ ${SAG} mm.`, `A channel round the lower (slack) run just before the rear sprocket. Should the chain lift, it guides it back onto the teeth; it also closes the gap between chain and sprocket. The lower run hangs free – sag ≈ ${SAG} mm.`], [['Провис на веригата', 'Chain sag', `${SAG} mm`]], ['Водач', 'Guide']),
      build: (c) => chainFin(c.materials),
      position: sc(RW.x, RW.y, 0),
      explode: { offset: sc(40, -220, -320), order: 1 },
    },
    {
      id: 'fork',
      meta: meta(['Предна вилка', 'Front fork'], ['Анодиран алуминий, вътрешни тръби с DLC покритие', 'Anodised aluminium, DLC-coated inner tubes'], ['Обърната (USD) телескопична вилка. Дебелата външна тръба е горе, в стягите, където огъването е най-голямо; тънката вътрешна тръба е долу и се плъзга нагоре в нея на втулки, зад маслено уплътнение и прахоуловител. Така по-малко маса се движи с колелото. Пружината и маслото вътре поемат ударите; капачките отгоре регулират предварителното натягане и връщането. Двете стяги свързват краката с кормилната ос. Горната е фрезована от цял алуминиев блок: с джобове отгоре за олекотяване, всеки пръстен е разцепен към ухото си и се затяга с болт отзад, а гайката на кормилната ос е в средата. Спирачните апарати се захващат радиално за ушите, излети заедно с краката.', 'Upside-down (USD) telescopic fork. The thick outer tube is on top, in the clamps, where the bending is largest; the thin inner tube is below and slides up into it on bushes, behind an oil seal and a dust wiper. That way less mass moves with the wheel. The spring and the oil inside take the bumps; the caps on top adjust the preload and the rebound. The two clamps join the legs to the steering stem. The top one is machined from a billet of aluminium: pockets in its top lighten it, each ring is split out to its ear and closed by a bolt from behind, and the stem nut sits in the middle. The brake calipers bolt radially to ears cast with the feet.'], [['Тръби', 'Tubes', 'ø 55 / ø 43 mm'], ['Ход', 'Travel', '120 mm'], ['Изнесеност', 'Offset', '30 mm']]),
      build: (c) => {
        const g = bikePart('fork', c);
        g.add(fork(c.materials));
        g.getObjectByName('fork-lower')?.add(frontWheelSensor(c.materials)); // rides on the left foot
        return g;
      },
      position: [0, 0, 0],
      explode: { offset: sc(360, 410, 270), order: 3 },
    },
    {
      id: 'wheelF',
      meta: meta(['Предно колело', 'Front wheel'], ['Кована алуминиева джанта, гума 120/70 ZR17', 'Forged aluminium rim, 120/70 ZR17 tyre'], ['Управлява мотора и поема по-голямата част от спирачната сила – затова отпред има два диска. Гумата се помпа през металния вентил в канала на джантата (с червената капачка). На левия диск е захванат назъбен пръстен на ABS: датчикът на лапата на вилката брои прозорчетата му и така системата следи скоростта на колелото – ако то започне да блокира при спиране, ABS за миг отпуска спирачката.', 'Steers the bike and takes most of the braking force – that is why there are two discs at the front. The tyre is pumped up through the metal valve in the rim well (with the red cap). An ABS tone ring is clamped on the left disc: the sensor on the fork foot counts its windows, so the system knows how fast the wheel turns – if it starts to lock under braking, the ABS eases the brake for a moment.'], [['Гума', 'Tyre', '120/70 ZR17'], ['Радиус', 'Radius', `${F_TYRE} mm`]]),
      build: (c) => {
        const g = turningPart('wheelF')(c);
        fitTyre(g, c.materials, FRONT_TYRE);
        g.add(frontHub(c.materials), tyreValve(c.materials, VALVES.front), toneRing(c.materials, TONE.front)); // the hub between the spokes and the disc flanges
        return g;
      },
      body: 'wheelF',
      position: [0, 0, 0],
      explode: { offset: sc(650, -40, 10), order: 2 },
    },
    {
      id: 'brakeF',
      meta: meta(['Предни спирачки', 'Front brakes'], ['Монолитни апарати от анодиран алуминий, плаващи стоманени дискове', 'Monoblock anodised aluminium calipers, floating steel discs'], ['Два апарата с по четири бутала стискат двата диска. Монтирани са радиално: болтовете минават по радиуса на диска, затова апаратът не се усуква при силно спиране. Маркучите с метална оплетка водят налягането от помпата на кормилото. При спиране предната спирачка поема около 70 % от работата.', 'Two four-piston calipers squeeze the two discs. They are mounted radially: the bolts run along the disc’s radius, so the caliper does not twist under hard braking. Braided hoses bring the pressure from the master cylinder on the bar. In a hard stop the front brake does about 70 % of the work.'], [['Дискове', 'Discs', '2 × Ø 330 mm'], ['Бутала', 'Pistons', '2 × 4']], ['Спирачки', 'Brakes']),
      build: (c) => frontBrakes(c.materials),
      position: [0, 0, 0],
      explode: { offset: sc(180, -150, 340), order: 1 },
    },
    {
      id: 'fender',
      meta: meta(['Преден калник', 'Front mudguard'], ['Въглеродни влакна (кепрова плетка 2×2) в епоксидна смола', 'Carbon fibre (2×2 twill) in epoxy'], ['Пази вилката и радиатора от камъчета и вода от гумата. Карбонът е около два пъти по-лек от пластмасата при същата коравина – по-малко маса, която подскача с колелото.', 'Keeps stones and water from the tyre off the fork and radiator. Carbon is about half the mass of plastic for the same stiffness – less mass bouncing with the wheel.'], [['Маса', 'Mass', '0.2 kg']], ['Калник', 'Mudguard']),
      build: (c) => fixedPart('fender')(c).add(fenderMounts(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(330, 80, -240), order: 1 },
    },
    {
      id: 'bars',
      meta: meta(['Кормило и табло', 'Handlebars and dash'], ['Кован алуминий, гумени ръкохватки, TFT дисплей 5″', 'Forged aluminium, rubber grips, 5″ TFT display'], ['Ниски полукормила (clip-on), стегнати на тръбите на вилката под горната стяга: ездачът е наведен напред, над предното колело. Вдясно са газта, бутоните за стоп и старт и радиалната помпа на предната спирачка с опушения резервоар ниско до нея на къса скоба и оплетения маркуч към апаратите; вляво – съединителят и бутоните за мигачи, светлини, клаксон и меню. Лостовете са ковани, с колелце за разстоянието до ръкохватката; в левия край на кормилото има тежест срещу вибрациите, а в десния – предпазител на спирачния лост: извита дъга пред върха му, за да не се натисне спирачката при падане или допир с друг мотор. Напречно зад горната стяга е амортисьорът на кормилото: при завиване прътът му влиза и излиза, а маслото, прецеждано през клапаните, гаси резките удари на кормилото (tank slapper), без да спъва бавното завиване; червеното колелце настройва силата. Отпред, зад слюдата, цветното табло показва оборотите, скоростта и предавката; малко преди момента за следващата предавка цялата скала на оборотите мига в синьо (shift light).', 'Low clip-on bars clamped on the fork tubes under the top clamp: the rider leans forward over the front wheel. On the right are the throttle, the kill and starter switches and the radial front brake master cylinder with its smoked fluid pot low beside it on a short bracket and the braided line down to the calipers; on the left the clutch and the switches for indicators, lights, horn and menu. The levers are forged, with a wheel that sets their reach to the grip; a weight in the left bar end damps the vibration, and the right one carries a brake lever guard: a bent arm in front of the tip of the lever, so a fall or a touch from another bike cannot pull the brake. Across behind the top clamp lies the steering damper: as the bars turn its rod goes in and out, and the oil forced through its valves kills sudden kicks of the bars (a tank slapper) while leaving slow steering free; the red wheel sets how hard. In front, behind the screen, the colour dash shows the engine speed, road speed and gear; just before it is time for the next gear the whole rev bar flashes blue (the shift light).'], [['Ширина', 'Width', '≈ 720 mm'], ['Табло', 'Dash', 'TFT 5″']], ['Кормило', 'Bars']),
      build: (c) => {
        const g = cockpitPart(c.materials);
        g.add(bikePart('bars', c)); // the steering head nut and the plate under the top clamp
        return g;
      },
      body: 'wheelR',
      drive: driveDash,
      position: [0, 0, 0],
      explode: { offset: sc(100, 390, 0), order: 1 },
    },
    {
      id: 'rearsets',
      meta: meta(['Стъпенки', 'Rearsets'], ['Алуминий', 'Aluminium'], ['Стъпенки със скоростен (ляво) и спирачен (дясно) лост, високо и назад – за наклон в завой. В щангата към скоростния вал е вграден quickshifter: тензодатчик усеща натиска на крака и за няколко милисекунди прекъсва запалването, така че предавката се сменя без съединител и без да се затваря газта (на таблото светва QS). Само към и от неутрална ездачът стиска съединителя – в движението „Предавки“ ръчката му вляво се прибира към ръкохватката.', 'Footrests with the gear lever (left) and brake lever (right), high and back for leaning. A quickshifter sits in the rod to the shift shaft: a load cell feels the push of the foot and cuts the ignition for a few milliseconds, so the gear changes without the clutch and without closing the throttle (QS lights on the dash). Only into and out of neutral does the rider pull the clutch – in the Gears motion its lever on the left comes in to the grip.'], [['Наклон до допир', 'Lean angle', '≈ 58°']]),
      build: (c) => {
        const g = fixedPart('rearsets')(c);
        splitPedal(g, c.materials);
        splitGearLever(g, c.materials);
        return g;
      },
      position: [0, 0, 0],
      explode: { offset: sc(-190, -530, 50), order: 2 },
    },
    {
      id: 'wiring',
      meta: meta(
        ['Окабеляване', 'Wiring'],
        ['Медни жила в пластмасова изолация, месингови накрайници', 'Copper cores in plastic insulation, brass connectors'],
        [
          'Акумулаторът и предпазителите са под седалката. Отдясно е компютърът на двигателя: той чете датчиците и решава кога да даде искра и колко гориво да впръска. Отляво регулаторът прави от тока на генератора прав ток за зареждане; ребрата го охлаждат. Оранжевите кабели носят тока, сините – сигналите, черните затварят веригата. Кабелите към ръкохватките и датчиците на колелата имат хлабина: огъват се при завиване и при работа на окачването.',
          'The battery and the fuses are under the seat. On the right is the engine computer: it reads the sensors and decides when to spark and how much fuel to inject. On the left the regulator turns the generator’s current into direct current for charging; its fins cool it. The orange cables carry the power, the blue ones the signals, the black ones close the circuit. The leads to the grips and to the wheel sensors have some slack: they bend as the bars turn and the suspension works.',
        ],
        [['Напрежение', 'Voltage', '12 V']],
      ),
      build: (c) => harness(c.materials),
      position: [0, 0, 0],
      explode: { offset: sc(0, 1050, 0), order: 2 },
    },
    {
      id: 'tank',
      meta: meta(['Резервоар', 'Fuel tank'], ['Алуминий', 'Aluminium'], ['16 литра гориво над центъра на тежестта; ездачът се притиска с колене в него – отзад отстрани са залепени гумени накладки с релефна шарка, за да не се плъзгат коленете при спиране и в завой. Отгоре е състезателна („аеро“) капачка: фрезован алуминиев фланец, завинтен с десет титанови болта около гърлото, с полиран ръб, който се спуска плавно в боята. В него е черен анодиран капак с лъскав ръб с прорези за захващане, на панта отпред. През капака лежи червен лост: вдигаш го, завърташ ключа в опашката му и капакът се отваря. Всичко е почти наравно с резервоара, за да не пречи на ездача, легнал върху него. Отпред, между резервоара и кормилната глава, карбонов капак покрива рамата; той е под кормилото дори при пълно завъртане, предните му ъгли са широко закръглени, за да минава горният мост на вилката покрай тях, а за конзолата на амортисьора на кормилото има изрез. Боядисаният резервоар е само обвивка: под нея е заварен алуминиев резервоар, който следва обвивката отвътре. Над въздушната кутия дъното му е равно, а отзад между тръбите на рамата слиза тясно корито почти до задните цилиндри. В разреза се вижда горивото с равната му повърхност. Помпата е завинтена отдолу в предния край, а маркучът ѝ слиза до входа на предната горивна рейка.', '16 litres of fuel above the centre of mass; the rider grips it with the knees: textured rubber pads are stuck on its sides at the back, so the knees do not slide under braking and in corners. On top sits an aero racing filler: a machined aluminium flange screwed round the neck with ten titanium bolts, its polished bezel faired down into the paint, and in it a black anodised lid with a bright edge cut by grip slots, hinged at its front. A red lever lies across the lid: lift it, turn the key in its tail, and the lid opens. All of it is nearly flush with the tank, so it does not get in the way of a rider lying on it. In front, between the tank and the steering head, a carbon cover closes over the frame, low enough to clear the bars at full lock, its front corners rounded wide so the top clamp swings past them, with a notch for the steering damper bracket. The painted tank is only a skin: under it sits a welded aluminium fuel cell that follows the skin from inside, flat-bottomed over the airbox, with a narrow sump at the back between the frame rails reaching down nearly to the rear cylinders. The section view shows the fuel in it with its level surface. The pump is screwed into its floor at the front, and its hose goes down to the inlet of the front fuel rail.'], [['Обем', 'Capacity', '16 l']]),
      build: (c) => {
        const g = withLivery('tank', fixedPart('tank')(c), c.materials);
        return g.add(gripPads(c.materials, g), fuelCap(c.materials, g), headCover(c.materials), fuelCell(c.materials, g));
      },
      position: [0, 0, 0],
      explode: { offset: sc(50, 390, 0), order: 1 },
    },
    {
      id: 'seat',
      meta: meta(['Седалка', 'Seat'], ['Пяна, перфорирана алкантара, изкуствена кожа', 'Foam, perforated Alcantara, synthetic leather'], ['Тънка и висока: ездачът се мести лесно в завой. В средата е перфорирана алкантара, която държи ездача при спиране и ускорение; страните са от гладка изкуствена кожа, за да се плъзга бедрото при преместване. Шевът е двоен, с бие между двата материала.', 'Thin and high: the rider moves easily in bends. The middle is perforated Alcantara that holds the rider under braking and acceleration; the sides are smooth synthetic leather, so the thigh slides across when moving over. Double-stitched, with piping between the two materials.'], [['Височина', 'Height', '≈ 850 mm']]),
      build: (c) => seatPart(c),
      position: [0, 0, 0],
      explode: { offset: sc(-80, 660, 0), order: 1 },
    },
    {
      id: 'tail',
      meta: meta(['Опашка', 'Tail'], ['Пластмаса, LED стоп', 'Plastic, LED tail light'], ['Покрива задната подрамка; двата С-образни LED стопа светят около отворите, през които излиза въздухът. Без стойка за номер – като на писта; отдолу висят заглушителите.', 'Covers the rear subframe; the two C-shaped LED tail lights glow round the outlets the air leaves through. No plate hanger – as on the track; the silencers hang underneath.'], [['Стоп', 'Tail light', 'LED']]),
      build: (c) => tailLights(withLivery('tail', fixedPart('tail')(c), c.materials), c.materials),
      position: [0, 0, 0],
      explode: { offset: sc(-280, 320, 0), order: 1 },
    },
    {
      id: 'nose',
      meta: meta(['Преден обтекател', 'Front fairing'], ['Пластмаса, LED фарове', 'Plastic, LED headlights'], ['Разцепва въздуха пред ездача и носи фаровете; отпред влиза въздухът за въздушната кутия (ram air). Очите са тесни тъмни процепи: горе свети дневната LED лента, в средата върху черен панел е тънката наклонена LED лента на късите светлини в хромирана рамка, а под нея – дълга LED лента в черен канал под прозрачен капак.', 'Parts the air in front of the rider and carries the headlights; the air for the airbox enters at the front (ram air). The eyes are slim dark slits: the LED daytime light runs along the top, a slim slanted low-beam LED strip in a chrome frame sits on a gloss black bezel in the middle, and under it a long LED bar glows in a black channel under a clear cover.'], [['Фарове', 'Headlights', 'LED']], ['Нос', 'Nose']),
      build: (c) => withLivery('nose', fixedPart('nose')(c), c.materials).add(headlights(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(360, 150, -140), order: 0 },
    },
    {
      id: 'screen',
      meta: meta(['Слюда', 'Windscreen'], ['Поликарбонат', 'Polycarbonate'], ['Отклонява въздуха над каската на наведения ездач.', 'Deflects the air over the helmet of the tucked-in rider.'], [['Дебелина', 'Thickness', '3 mm']]),
      build: fixedPart('screen'),
      position: [0, 0, 0],
      explode: { offset: sc(310, 440, -20), order: 0 },
    },
    {
      id: 'sideL',
      meta: meta(['Ляв страничен обтекател', 'Left side fairing'], ['Пластмаса', 'Plastic'], ['Покрива двигателя и насочва въздуха през радиатора и покрай ездача. Държи се с пет алуминиеви винта с полусферична глава и шайби – към предния обтекател, към долното корито и към скобите отвътре; за сваляне се развиват само те.', 'Covers the engine and guides the air through the radiator and past the rider. Five aluminium button-head screws with washers hold it – to the nose, to the belly pan and to the brackets inside; only they come out to take it off.'], [['Маса', 'Mass', '≈ 1.2 kg']], ['Обтекател Л', 'Fairing L']),
      build: (c) => {
        const g = withLivery('sideL', fixedPart('sideL')(c), c.materials);
        return g.add(fairingScrews(c.materials, g, -1));
      },
      position: [0, 0, 0],
      explode: { offset: sc(-320, 130, -460), order: 0 },
    },
    {
      id: 'sideR',
      meta: meta(['Десен страничен обтекател', 'Right side fairing'], ['Пластмаса', 'Plastic'], ['Покрива двигателя и насочва въздуха през радиатора и покрай ездача. Държи се с пет алуминиеви винта с полусферична глава и шайби – към предния обтекател, към долното корито и към скобите отвътре; за сваляне се развиват само те.', 'Covers the engine and guides the air through the radiator and past the rider. Five aluminium button-head screws with washers hold it – to the nose, to the belly pan and to the brackets inside; only they come out to take it off.'], [['Маса', 'Mass', '≈ 1.2 kg']], ['Обтекател Д', 'Fairing R']),
      build: (c) => {
        const g = withLivery('sideR', fixedPart('sideR')(c), c.materials);
        return g.add(fairingScrews(c.materials, g, 1));
      },
      position: [0, 0, 0],
      explode: { offset: sc(-320, 130, 460), order: 0 },
    },
    {
      id: 'belly',
      meta: meta(['Долен обтекател', 'Belly pan'], ['Пластмаса', 'Plastic'], ['Затваря долу двигателя и ауспуха и насочва въздуха под мотора. Отзад продължава като лята вана под картера до зад двигателя, откъдето излиза тръбата на ауспуха.', 'Closes off the engine and exhaust from below and guides the air under the bike. At the back it carries on as a moulded tray under the crankcase to behind the engine, where the exhaust pipe comes out.'], [['Маса', 'Mass', '≈ 1.1 kg']], ['Корито', 'Belly pan']),
      build: (c) => {
        const g = withLivery('belly', fixedPart('belly')(c), c.materials);
        // The tray under the engine in the pan's own black paint.
        const paint = g.getObjectByName('belly:body_black_paint') as THREE.Mesh | undefined;
        return paint ? g.add(bellyTray(paint.material as THREE.Material)) : g;
      },
      position: [0, 0, 0],
      explode: { offset: sc(50, -300, -330), order: 0 },
    },
  ];
}

export const FAIRINGS = ['nose', 'screen', 'sideL', 'sideR', 'belly'];
/** Covers of the final drive: see-through or off with their own button, to watch the sprockets. */
export const CHAIN_COVERS = ['sprocketCover', 'chainGuard', 'chainFin'];
