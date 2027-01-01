/** Parts of the formula car: the bodywork comes from the 3D model (glb.ts); wheels (wheels.ts) and what the suspension needs besides its arms (suspensionParts.ts) are built here. */
import type * as THREE from 'three';
import type { PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { engine, fuelBay } from './engineBay';
import { bodywork } from './glb';
import { CLEARANCE, HEIGHT, LENGTH, R_TYRE, S, WHEELBASE, WHEELS, WIDTH, type Axle, type Side } from './params';
import { BRAKES, GAP, PEDAL, RATIO, brakeDisc, brakeHose, brakeLines, brakePedal, caliper, masterCylinders, pads, rearBrakeControl } from './brakes';
import { PADDING, RECLINE, STEER, cockpitFloor, extinguisher, harness, heelRest, legPadding, seat, steeringWheel, throttlePedal } from './cockpit';
import { discMass, pistonArea } from './physics';
import { BAR } from './suspension';
import { arm, driveShaft, frontMounts, gearCase, heaveElement, hub, pushrod, rocker, rollBar, steeringColumn, steeringRack, toeLink, trackRod, upright } from './suspensionParts';
import { brakeDrum, wheel } from './wheels';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
type Pair = [string, string];
type Dim = [string, string, string];
type Offset = [number, number, number];
const sc = ([x, y, z]: Offset): Vec3 => [x * S, y * S, z * S];

const CARBON: Pair = ['Въглеродни нишки в епоксидна смола', 'Carbon fibre in epoxy resin'];
const TITANIUM: Pair = ['Титанова сплав', 'Titanium alloy'];
const SANDWICH: Pair = ['Два слоя въглеродни нишки с алуминиева пчелна пита между тях', 'Two skins of carbon fibre with an aluminium honeycomb between them'];

function meta(name: Pair, material: Pair, func: Pair, dims: Dim[] = []): PartMeta {
  return { name: L(...name), material: L(...material), func: L(...func), dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })) };
}
function part(id: string, nodes: string[], data: PartMeta, offset: Offset, order: number, more: Partial<PartDef> = {}): PartDef {
  return { id, meta: data, build: (c: PartBuildContext) => bodywork(nodes, c), position: [0, 0, 0], explode: { offset: sc(offset), order }, ...more };
}
type Genus = 'm' | 'f' | 'n' | 'p';
const SIDE: Record<Genus, Pair> = { m: ['Десен', 'Ляв'], f: ['Дясна', 'Лява'], n: ['Дясно', 'Ляво'], p: ['Десни', 'Леви'] };
/** What is already on the car when the assembly begins, on the left side: the right one shows how it goes together. */
const LEFT_DONE = (s: Side): Partial<PartDef> => (s === 'L' ? { fixed: true } : {});
/** A part of the suspension on each side, with its own builder. */
function twins(id: string, genus: Genus, name: Pair, material: Pair, func: Pair, offset: Offset, order: number, build: (s: Side, c: PartBuildContext) => THREE.Object3D, dims: Dim[] = []): PartDef[] {
  return (['R', 'L'] as const).map((s, i): PartDef => ({
    id: id + s,
    meta: meta([`${SIDE[genus][i]} ${name[0]}`, `${i ? 'Left' : 'Right'} ${name[1]}`], material, func, dims),
    build: (c) => build(s, c),
    position: [0, 0, 0],
    explode: { offset: sc([offset[0], offset[1], i ? -offset[2] : offset[2]]), order },
    ...LEFT_DONE(s),
  }));
}
/** A part that turns with a wheel (`body`: whose), in the frame of that body, whose axis points to the left. */
function turning(id: string, name: Pair, material: Pair, func: Pair, out: number, order: number, body: (s: Side) => string, build: (s: Side, c: PartBuildContext) => THREE.Object3D, dims: Dim[] = []): PartDef[] {
  return twins(id, 'f', name, material, func, [0, 0, 0], order, build, dims).map((p, i) => ({ ...p, body: body(i ? 'L' : 'R'), explode: { offset: sc([0, 0, i ? out : -out]), order } }));
}
/** One part of code in the middle of the car. */
function single(id: string, data: PartMeta, offset: Offset, order: number, build: (c: PartBuildContext) => THREE.Object3D, more: Partial<PartDef> = {}): PartDef {
  return { id, meta: data, build, position: [0, 0, 0], explode: { offset: sc(offset), order }, ...more };
}
/** The right part and the left one: „Десен / Ляв“ is put before the name, the way out is mirrored. */
function pair(id: string, genus: Genus, name: Pair, material: Pair, func: Pair, offset: Offset, order: number, dims: Dim[] = [], more: Partial<PartDef> = {}): PartDef[] {
  return (['R', 'L'] as const).map((s, i) =>
    part(id + s, [id + s], meta([`${SIDE[genus][i]} ${name[0]}`, `${i ? 'Left' : 'Right'} ${name[1]}`], material, func, dims), [offset[0], offset[1], i ? -offset[2] : offset[2]], order, more),
  );
}

const m = (mm: number): string => `${(mm / 1000).toFixed(2)} m`;

function wheels(axle: Axle, name: Pair, func: Pair): PartDef[] {
  const { width, tread } = WHEELS[axle];
  return (['R', 'L'] as const).map((s, i): PartDef => ({
    id: `${axle}Wheel${s}`,
    body: `${axle}Wheel${s}`,
    meta: meta([`${SIDE.n[i]} ${name[0]}`, `${i ? 'Left' : 'Right'} ${name[1]}`], ['Гума без шарки върху джанта от кована магнезиева сплав, една гайка', 'Slick tyre on a rim of forged magnesium alloy, one nut'], func, [
      ['Радиус на търкаляне', 'Rolling radius', `${R_TYRE.toFixed(0)} mm`],
      ['Диаметър на джантата', 'Rim diameter', '462,6 mm'.replace(',', '.')],
      ['Ширина на джантата', 'Rim width', `${width} mm`],
      ['Ширина на протектора', 'Tread width', `${tread} mm`],
    ]),
    build: (c) => wheel(axle, s, c),
    position: [0, 0, 0],
    // In the body's frame, whose axis points to the left.
    explode: { offset: sc([0, 0, i ? 900 : -900]), order: 1 },
  }));
}
function drums(axle: Axle, name: Pair): PartDef[] {
  return (['R', 'L'] as const).map((s, i): PartDef => ({
    id: `${axle}Drum${s}`,
    meta: meta([`${SIDE.m[i]} ${name[0]}`, `${i ? 'Left' : 'Right'} ${name[1]}`], CARBON, [
      'Обвива спирачката и я отделя от джантата. Горещият въздух не стига направо до гумата, а минава, откъдето трябва.',
      'Wraps the brake and keeps it apart from the rim. The hot air does not reach the tyre directly but leaves where it should.',
    ]),
    build: (c) => brakeDrum(axle, s, c),
    position: [0, 0, 0],
    explode: { offset: sc([0, 0, i ? -640 : 640]), order: 2 },
    ...LEFT_DONE(s),
  }));
}

const STEEL: Pair = ['Легирана стомана с висока якост', 'High-strength alloy steel'];
const ALLOY: Pair = ['Високояка алуминиева сплав', 'High-strength aluminium alloy'];
const CASTING: Pair = ['Алуминиево-литиева сплав, фрезована от един къс', 'Aluminium-lithium alloy, milled from one block'];

function suspension(): PartDef[] {
  const upperArm: Pair = ['Горната от двете вилици, които водят колелото. Къса и дълга вилица заедно накланят гумата така, че в завой да стъпва с цялата си ширина. Сечението е като на крило, за да не пречи на въздуха.', 'The upper of the two wishbones that guide the wheel. Together they tilt the tyre so that it stands on its whole width in a corner. Their section is that of a wing, to disturb the air as little as possible.'];
  const lowerArm: Pair = ['Долната вилица поема повечето от страничната сила в завоя и тягата или спирането. Двата ѝ края към колата са опорите, около които се люлее.', 'The lower wishbone takes most of the sideways force in a corner and the thrust or the braking. Its two ends at the car are the hinges about which it swings.'];
  const push: Pair = ['Когато колелото се вдигне, прътът тласка кобилицата в корпуса. Затова пружините могат да стоят вътре, а не във въздушния поток.', 'When the wheel rises, the rod pushes the rocker inside the body. So the springs can sit inside and not in the stream of air.'];
  const rock: Pair = ['Обръща посоката: прътът тласка навътре, а кобилицата усуква пружината и мести елемента и щангата. Оцветеният прът е торсионна пружина – стоманена ос, която пружинира на усукване.', 'Changes the direction: the rod pushes inwards, and the rocker twists the spring and moves the heave element and the anti-roll bar. The coloured rod is a torsion spring: a steel bar that springs by twisting.'];
  const heave: Pair = ['Стои между двете кобилици. Свива се само когато двете колела се вдигнат заедно, например под натиска на въздуха; при наклон в завой само се мести настрани.', 'Stands between the two rockers. It is squeezed only when both wheels rise together, for example under the downforce; when the car rolls in a corner it only shifts sideways.'];
  const roll: Pair = ['Свързва двете кобилици. Ако колелата се движат заедно, се завърта свободно; ако едното се вдигне повече, щангата се усуква и пречи на колата да се наклони.', 'Joins the two rockers. If the wheels move together it turns freely; if one rises more, the bar is twisted and resists the roll of the car.'];
  const up: Pair = ['Носи лагера на колелото и събира в себе си четири шарнира: двете вилици, кормилния или задния напречен прът и тласкащия прът. Движи се заедно с колелото, но не се върти.', 'Carries the bearing of the wheel and gathers four joints: the two wishbones, the track rod or toe link and the pushrod. It moves with the wheel but does not turn.'];
  const spin: Pair = ['Кухият вал на колелото. Щифтовете му влизат в джантата и предават въртенето, а гайката само я притиска.', 'The hollow shaft of the wheel. Its pins fit into the rim and carry the torque; the nut only clamps it.'];
  const ducts = { front: ['предни въздуховоди', 'front brake ducts'] as Pair, rear: ['задни въздуховоди', 'rear brake ducts'] as Pair };
  const bar: Dim = ['Торсионна пружина', 'Torsion spring', `⌀${BAR.d} × ${BAR.l} mm`];
  return [
    ...twins('frontUpperArm', 'f', ['предна горна вилица', 'front upper wishbone'], CARBON, upperArm, [0, 130, 330], 5, (s, c) => arm('front', 'upper', s, c)),
    ...twins('frontLowerArm', 'f', ['предна долна вилица', 'front lower wishbone'], CARBON, lowerArm, [0, -130, 330], 5, (s, c) => arm('front', 'lower', s, c)),
    ...twins('trackRod', 'm', ['кормилен прът', 'track rod'], CARBON, ['Рейката го бута или дърпа, а той завърта шенкела около двата му шарнира и така колелото завива.', 'The rack pushes or pulls it, and it turns the upright about its two ball joints: so the wheel is steered.'], [260, 0, 330], 5, (s, c) => trackRod(s, c)),
    ...twins('frontPushrod', 'm', ['преден тласкащ прът', 'front pushrod'], CARBON, push, [-260, 60, 330], 5, (s, c) => pushrod('front', s, c)),
    ...twins('frontRocker', 'f', ['предна кобилица', 'front rocker'], ALLOY, rock, [0, 420, 90], 4, (s, c) => rocker('front', s, c), [bar]),
    single('frontHeave', meta(['Преден общ елемент', 'Front heave element'], STEEL, heave), [0, 620, 0], 3, (c) => heaveElement('front', c)),
    single('frontRollBar', meta(['Предна стабилизираща щанга', 'Front anti-roll bar'], STEEL, roll), [160, 520, 0], 3, (c) => rollBar('front', c)),
    single('frontMounts', meta(['Опори на предните кобилици', 'Front rocker mounts'], ALLOY, ['Държат кобилиците, далечния край на торсионните пружини и щангата към стените на носещото тяло.', 'Hold the rockers, the far ends of the torsion springs and the anti-roll bar to the walls of the survival cell.']), [0, 300, 0], 5, frontMounts, { fixed: true }),
    single('steeringRack', meta(['Кормилна рейка', 'Steering rack'], ['Стоманена рейка в алуминиев корпус', 'Steel rack in an aluminium case'], ['Зъбно колело на кормилния вал мести рейката наляво и надясно. На истинска кола помага и хидравличен усилвател.', 'A pinion on the steering shaft moves the rack left and right. On a real car a hydraulic booster helps.']), [420, 330, 0], 4, steeringRack),
    single('steeringColumn', meta(['Кормилен вал', 'Steering column'], ['Въглеродна тръба със стоманени краища', 'Carbon tube with steel ends'], ['Носи въртенето от волана до рейката. Воланът се надява на шлиците в края и се сваля, за да влезе и излезе пилотът.', 'Carries the turn from the steering wheel to the rack. The wheel is pushed onto the splines at the end and comes off to let the driver in and out.']), [-120, 380, 0], 3, steeringColumn),
    ...twins('frontUpright', 'm', ['преден шенкел', 'front upright'], CASTING, up, [0, 0, 480], 3, (s, c) => upright('front', s, c)),
    ...turning('frontHub', ['предна главина', 'front hub'], TITANIUM, spin, 760, 2, (s) => `frontWheel${s}`, (s, c) => hub('front', s, c)),
    ...twins('frontDucts', 'p', ducts.front, CARBON, ['Вкарват въздух към спирачките и отклоняват завихрения въздух от гумата. Завиват заедно с колелото.', 'Lead air to the brakes and turn the disturbed air of the tyre away. They steer with the wheel.'], [0, 0, 560], 3, (s, c) => bodywork([`frontDucts${s}`], c)),
    single('gearCase', meta(['Корпус на скоростната кутия', 'Gearbox casing'], CARBON, ['Продължава двигателя назад и е част от носещата конструкция: за него се закрепват задното окачване и удароопорната част. Предавките и диференциалът вътре предстоят.', 'Carries the car on behind the engine and is part of its structure: the rear suspension and the crash structure are fixed to it. The gears and the differential inside are still to come.']), [0, 0, 0], 8, gearCase, { fixed: true }),
    ...twins('rearUpperArm', 'f', ['задна горна вилица', 'rear upper wishbone'], CARBON, upperArm, [0, 130, 330], 5, (s, c) => arm('rear', 'upper', s, c)),
    ...twins('rearLowerArm', 'f', ['задна долна вилица', 'rear lower wishbone'], CARBON, lowerArm, [0, -130, 330], 5, (s, c) => arm('rear', 'lower', s, c)),
    ...twins('toeLink', 'm', ['заден напречен прът', 'toe link'], CARBON, ['Не позволява на задното колело да завива само. Дължината му задава събирането на колелата.', 'Keeps the rear wheel from steering by itself. Its length sets the toe of the wheels.'], [-260, 0, 330], 5, (s, c) => toeLink(s, c)),
    ...twins('rearPushrod', 'm', ['заден тласкащ прът', 'rear pushrod'], CARBON, push, [220, 60, 330], 5, (s, c) => pushrod('rear', s, c)),
    ...twins('rearRocker', 'f', ['задна кобилица', 'rear rocker'], ALLOY, rock, [0, 300, 90], 4, (s, c) => rocker('rear', s, c), [bar]),
    single('rearHeave', meta(['Заден общ елемент', 'Rear heave element'], STEEL, heave), [0, 420, 0], 3, (c) => heaveElement('rear', c)),
    single('rearRollBar', meta(['Задна стабилизираща щанга', 'Rear anti-roll bar'], STEEL, roll), [160, 380, 0], 3, (c) => rollBar('rear', c)),
    ...turning('driveShaft', ['полуоска', 'drive shaft'], STEEL, ['Върти задното колело. Шарнирите с по три ролки в двата края ѝ позволяват да предава въртенето и когато колелото се движи нагоре и надолу.', 'Turns the rear wheel. The joints with three rollers at both ends let it carry the torque while the wheel moves up and down.'], 330, 5, (s) => `driveShaft${s}`, (_, c) => driveShaft(c)),
    ...twins('shaftCover', 'm', ['обтекател на полуоската', 'drive shaft cover'], CARBON, ['Прави от въртящия се вал тяло с форма на крило: така въздухът към дифузора остава спокоен.', 'Turns the spinning shaft into a body shaped like a wing: so the air to the diffuser stays calm.'], [0, 0, 440], 4, (s, c) => bodywork([`shaftCover${s}`], c)),
    ...twins('rearUpright', 'm', ['заден шенкел', 'rear upright'], CASTING, up, [0, 0, 480], 3, (s, c) => upright('rear', s, c)),
    ...turning('rearHub', ['задна главина', 'rear hub'], TITANIUM, spin, 760, 2, (s) => `rearWheel${s}`, (s, c) => hub('rear', s, c)),
    ...twins('rearDucts', 'p', ducts.rear, CARBON, ['Охлаждат задните спирачки. Крилцата по тях също притискат колелото надолу.', 'Cool the rear brakes. The winglets on them also press the wheel down.'], [0, 0, 560], 3, (s, c) => bodywork([`rearDucts${s}`], c)),
  ];
}

function brakes(): PartDef[] {
  const CC: Pair = ['Въглеродни нишки във въглерод; камбана от титан', 'Carbon fibre in carbon; titanium bell'];
  const NAME = { front: { bg: ['предна', 'преден', 'предни'], en: 'front' }, rear: { bg: ['задна', 'заден', 'задни'], en: 'rear' } };
  const out = (['front', 'rear'] as Axle[]).flatMap((axle) => {
    const b = BRAKES[axle];
    const { bg, en } = NAME[axle];
    const far = axle === 'front' ? 0 : 40;
    return [
      ...turning(`${axle}Disc`, [`${bg[1]} спирачен диск`, `${en} brake disc`], CC, [
        'Върти се с колелото. Накладките го стискат и движението става на топлина: дискът се нажежава до червено. Охлажда го въздухът, който минава през дупките по ръба му. Титановата камбана го държи за главината, но пропуска малко топлина към нея.',
        'Turns with the wheel. The pads squeeze it and motion becomes heat: the disc glows red. Air that passes through the holes in its rim cools it. The titanium bell holds it on the hub but lets little heat through.',
      ], 640 - far, 3, (s) => `${axle}Wheel${s}`, (s, c) => brakeDisc(axle, s, c), [['Диаметър × дебелина', 'Diameter × thickness', `${b.D} × ${b.t} mm`], ['Маса без камбаната', 'Mass without the bell', `${discMass(axle).toFixed(1)} kg`]]).map((p) => ({ ...p, meta: { ...p.meta, name: L(p.meta.name.bg.replace('Дясна', 'Десен').replace('Лява', 'Ляв'), p.meta.name.en ?? '') } })),
      ...twins(`${axle}Caliper`, 'm', [`${bg[1]} спирачен апарат`, `${en} brake caliper`], ['Алуминиева сплав, фрезована от един къс; титанови бутала', 'Aluminium alloy, milled from one block; titanium pistons'], [
        'Закрепен е за шенкела и не се върти. Налягането на течността бута буталата от двете му страни еднакво силно, а те притискат накладките към диска.',
        'It is bolted to the upright and does not turn. The pressure of the fluid pushes the pistons on both sides equally hard, and they press the pads onto the disc.',
      ], [-330, 0, 520], 3, (s, c) => caliper(axle, s, c), [['Бутала', 'Pistons', `${2 * b.pistons.length} × ⌀${b.piston} mm`], ['Площ от едната страна', 'Area on one side', `${(pistonArea(axle) / 100).toFixed(1)} cm²`]]),
      ...twins(`${axle}Pads`, 'p', [`${bg[2]} накладки`, `${en} brake pads`], ['Въглеродни нишки във въглерод', 'Carbon fibre in carbon'], [
        `Две плочи от същия материал като диска. На ${GAP} mm от него са, докато пилотът не натисне педала. Държат добре едва когато са горещи, затова на загряващата обиколка се спира нарочно.`,
        `Two plates of the same material as the disc. They stand ${GAP} mm away from it until the driver presses the pedal. They only grip well when hot, so drivers brake on purpose on the warm-up lap.`,
      ], [-560, 0, 520], 2, (s, c) => pads(axle, s, c), [['Дебелина', 'Thickness', `${b.pad.t} mm`]]),
      ...twins(`${axle}BrakeHose`, 'm', [`${bg[1]} спирачен маркуч`, `${en} brake hose`], ['Пластмасова тръба в оплетка от стоманени нишки', 'Plastic tube in a braid of steel wire'], [
        'Течността идва по тръба, скрита в горната вилица. Последното парче е гъвкаво, за да следва колелото, когато то се вдига и завива.',
        'The fluid comes through a pipe hidden in the upper wishbone. The last piece is flexible so that it can follow the wheel as it rises and steers.',
      ], [-180, 190, 420], 4, (s, c) => brakeHose(axle, s, c)),
    ];
  });
  return [
    ...out,
    single('brakePedal', meta(['Спирачен педал', 'Brake pedal'], ['Алуминиева сплав и въглеродни нишки', 'Aluminium alloy and carbon fibre'], ['Пилотът го натиска с левия крак. Пръчката в средата му дели силата между двете помпи: ако се премести настрани, едната ос спира по-силно от другата.', 'The driver presses it with the left foot. The bar through it shares the force between the two cylinders: moved sideways, it makes one axle brake harder than the other.'], [['Предавка на лоста', 'Lever ratio', `${RATIO.toFixed(1)} : 1`]]), [-160, 520, 0], 5, brakePedal),
    single('masterCylinders', meta(['Главни спирачни помпи', 'Brake master cylinders'], ALLOY, ['Две отделни помпи: едната за предните колела, другата за задните. Ако едната верига изтече, другата продължава да спира. Двете малки казанчета държат запаса от течност.', 'Two separate cylinders: one for the front wheels, one for the rear. If one circuit leaks, the other still brakes. The two small tanks hold the spare fluid.'], [['Диаметър на буталата', 'Piston diameter', `⌀${PEDAL.bore} mm`]]), [120, 420, 0], 5, masterCylinders),
    single('brakeLines', meta(['Спирачни тръби', 'Brake lines'], ['Титанови тръби с алуминиеви съединения', 'Titanium pipes with aluminium unions'], ['Отпред тръбата се разделя към двете вилици. Дългата минава през кабината и покрай двигателя до задната верига. Течността почти не се свива, затова силата стига до колелата веднага.', 'In front the pipe splits towards the two wishbones. The long one runs through the cockpit and past the engine to the rear circuit. The fluid hardly gives, so the force reaches the wheels at once.']), [0, 200, -500], 5, brakeLines),
    single('rearBrakeControl', meta(['Управление на задните спирачки', 'Rear brake control'], ['Алуминиев блок с електрически клапани', 'Aluminium block with electric valves'], ['Отзад спира и електрическата машина, и то различно силно според скоростта. Затова компютър нагласява налягането в задните апарати, за да усеща пилотът винаги еднаква спирачка. Ако управлението откаже, помпата от педала действа направо.', 'At the back the electric machine brakes as well, more or less hard depending on the speed. So a computer sets the pressure in the rear calipers to give the driver the same brake every time. If the control fails, the cylinder at the pedal acts directly.']), [0, 260, -520], 5, rearBrakeControl),
  ];
}

function cockpit(): PartDef[] {
  return [
    single('steeringWheel', meta(['Волан', 'Steering wheel'], ['Плоча от въглеродни нишки, дръжки с велур, екран', 'Carbon fibre plate, suede grips, a display'], ['С него пилотът завива, сменя предавките и настройва колата, без да пуска ръцете си. Отзад са две пера за предавките и две за съединителя. Десният педал е газ, левият – спирачка, трети няма. Подредбата на бутоните, копчетата и екрана е наша: всеки пилот си я избира сам.', 'With it the driver steers, changes gear and sets up the car without taking the hands off. Behind it are two paddles for the gears and two for the clutch. The right pedal is the throttle, the left one the brake; there is no third. The layout of buttons, dials and display is ours: every driver arranges them to taste.'], [['Ширина', 'Width', `${STEER.width} mm`], ['Височина', 'Height', `${STEER.height} mm`]]), [-60, 640, 0], 1, steeringWheel),
    single('seat', meta(['Седалка', 'Seat'], CARBON, ['Отлива се по тялото на пилота, затова е само за него. Краката му са вдигнати почти до раменете: така тежестта е ниско, а колата – ниска. Седалката само го държи на място; пазят го коланите и носещото тяло. Държат я два болта, за да могат лекарите да извадят пилота заедно с нея.', 'Moulded to the driver’s body, so it fits nobody else. The feet lie almost as high as the shoulders: so the weight is low and the car too. The seat only keeps the driver in place; the belts and the survival cell protect. Two bolts hold it, so that the doctors can lift the driver out together with it.'], [['Наклон на гърба спрямо пътя', 'Angle of the back to the road', `${RECLINE.toFixed(0)}°`], ['Дебелина', 'Thickness', '5 mm']]), [-120, 420, 0], 4, seat),
    single('harness', meta(['Колани', 'Safety belts'], ['Лента от здрави полимерни нишки; титанови и стоманени закопчалки', 'Webbing of strong polymer fibre; titanium and steel fittings'], ['Шест ленти се събират в една кръгла закопчалка: две над раменете, две през таза и две между краката, за да не се плъзне тялото напред под колана. Едно завъртане ги отваря всички наведнъж.', 'Six straps meet in one round buckle: two over the shoulders, two over the hips and two between the legs, which keep the body from sliding forwards under the belt. One turn opens them all at once.'], [['Точки на закрепване', 'Anchor points', '6']]), [-120, 560, 0], 3, harness),
    single('throttlePedal', meta(['Педал за газ', 'Throttle pedal'], ['Алуминиева сплав и въглеродни нишки', 'Aluminium alloy and carbon fibre'], ['Пилотът го натиска с десния крак. Към двигателя няма жило: два датчика мерят ъгъла, а компютърът решава колко въздух, гориво и ток да даде. Датчиците са два, за да се забележи веднага, ако единият сгреши.', 'The driver presses it with the right foot. No cable leads to the engine: two sensors measure the angle, and a computer decides how much air, fuel and current to give. There are two of them so that a fault in one is noticed at once.']), [-160, 520, 200], 5, throttlePedal),
    single('heelRest', meta(['Опора за петите', 'Heel rest'], CARBON, ['Държи петите на едно място, за да стъпва всеки крак точно върху своя педал, когато колата се тресе.', 'Keeps the heels in one place, so that each foot meets its own pedal when the car shakes.']), [-60, 300, 0], 5, heelRest),
    single('legPadding', meta(['Подложки за краката', 'Leg padding'], ['Твърда пяна, която поема удар', 'Firm foam that takes up a shock'], ['Обграждат краката отстрани и отгоре. При удар коленете и глезените опират в тях, а не в твърдата стена.', 'Surrounds the legs at the sides and above. In a crash the knees and ankles meet it instead of the hard wall.'], [['Дебелина', 'Thickness', `${PADDING} mm`]]), [260, 430, 0], 4, legPadding),
    single('extinguisher', meta(['Пожарогасител', 'Fire extinguisher'], ['Алуминиева бутилка, стоманена тръба', 'Aluminium bottle, steel pipe'], ['Стои под коленете и гаси само в кабината: дюзата гледа към тялото на пилота. Пуска го или той с бутон, или спасителите отвън с дръжка.', 'Stands under the knees and puts out fire in the cockpit only: its nozzle points at the driver’s body. Either the driver sets it off with a button or the rescuers from outside with a handle.']), [220, 330, 0], 5, extinguisher),
    single('cockpitFloor', meta(['Под на кабината', 'Cockpit floor'], SANDWICH, ['Затваря носещото тяло отдолу, под седалката. За него се хващат четири от шестте колана.', 'Closes the survival cell from below, under the seat. Four of the six belts are fixed to it.']), [0, 180, 0], 6, cockpitFloor, { fixed: true }),
  ];
}

export function makeParts(): PartDef[] {
  return [
    part('chassis', ['chassis'], meta(['Носещо тяло', 'Survival cell'], SANDWICH, ['Една черупка, в която седи пилотът и за която се закача всичко друго: носът и предното окачване отпред, двигателят отзад. Не се огъва и не се мачка при удар; енергията поемат носът и частта зад скоростната кутия.', 'One shell in which the driver sits and to which everything else is fixed: the nose and the front suspension ahead, the engine behind. It does not bend or crush in a crash; the nose and the structure behind the gearbox take the energy.'], [['База', 'Wheelbase', `${WHEELBASE.toFixed(0)} mm`]]), [0, 0, 0], 9, { fixed: true }),
    part('tray', ['tray'], meta(['Долен кожух', 'Lower fairing'], CARBON, ['Затваря отдолу мястото на двигателя и скоростната кутия и води въздуха към дифузора.', 'Closes the space of the engine and the gearbox from below and leads the air to the diffuser.']), [0, -350, 0], 7, { fixed: true }),
    part('stay', ['stay'], meta(['Подпора на дъното', 'Floor stay'], CARBON, ['Държи предния ръб на дъното, за да не се огъва под натиска на въздуха.', 'Holds the front edge of the floor so that it does not bend under the pressure of the air.']), [250, -250, 0], 6, { fixed: true }),
    part('floor', ['floor', 'floorR', 'floorL'], meta(['Дъно', 'Floor'], CARBON, ['Между дъното и пътя въздухът минава през тясно място, ускорява се и налягането му пада. Така дъното засмуква колата към пътя почти без съпротивление. Плочките отпред отклоняват завихрения въздух от колелата.', 'Between the floor and the road the air has to pass a narrow gap; it speeds up and its pressure falls. So the floor sucks the car down with hardly any drag. The boards in front turn the disturbed air of the wheels away.']), [0, -650, 0], 4),
    part('plank', ['plank'], meta(['Дъска под дъното', 'Plank'], ['Пресована дървесина или стъклопласт', 'Pressed wood or glass-fibre laminate'], ['Най-ниската част на колата. Ако колата се кара твърде ниско, дъската се изтърква и това личи при проверката след състезанието.', 'The lowest part of the car. If the car runs too low, the plank wears down, and the check after the race shows it.'], [['Височина над пътя', 'Height above the road', `${CLEARANCE} mm`]]), [0, -950, 0], 3),
    part('diffuser', ['diffuser', 'diffuserR', 'diffuserL'], meta(['Дифузор', 'Diffuser'], CARBON, ['Каналът под колата се разширява назад. Въздухът се забавя постепенно и налягането му се връща, вместо потокът да се откъсне. Това изтегля още въздух изпод дъното.', 'The channel under the car widens towards the back. The air slows down gradually and regains its pressure instead of breaking away. That draws even more air from under the floor.']), [-700, -500, 0], 3),
    single('fuelBay', meta(['Отсек за горивото', 'Fuel tank bay'], SANDWICH, ['Между гърба на пилота и двигателя. Вътре стои мек резервоар, който се огъва при удар, без да се скъса. Двигателят се завинтва направо за задната му стена.', 'Between the driver’s back and the engine. A soft tank stands inside, which bends in a crash without tearing. The engine is bolted straight to its rear wall.'], [['Шпилки към двигателя', 'Studs to the engine', '6 × M12']]), [0, 760, 0], 7, fuelBay, { fixed: true }),
    single('engine', meta(['Двигател', 'Engine'], ['Алуминиеви, магнезиеви и никелови сплави', 'Aluminium, magnesium and nickel alloys'], ['Шест цилиндъра във V с турбокомпресор и електрическа машина. Няма рама около него: той самият държи скоростната кутия и задното окачване. С бутона „Двигател“ се отваря отделно, с всичките си части.', 'Six cylinders in a V with a turbocharger and an electric machine. There is no frame round it: the engine itself carries the gearbox and the rear suspension. The “Engine” button opens it on its own, with all its parts.'], [['Работен обем', 'Displacement', '1.6 l'], ['Дължина на блока', 'Length of the block', '480 mm']]), [0, 1050, 0], 6, engine),
    ...pair('pod', 'f', ['странична кутия', 'side pod'], CARBON, ['През отвора отпред влиза въздухът за радиаторите. Долу кутията е подрязана, за да мине бърз въздух към задната част на дъното.', 'The air for the radiators enters through the opening in front. The pod is cut away below so that fast air can reach the rear of the floor.'], [0, 0, 700], 4),
    ...pair('bodyWinglets', 'p', ['крилца', 'winglets'], CARBON, ['Малки пластини, които насочват въздуха по кутията и покрай огледалото.', 'Small plates that guide the air along the pod and past the mirror.'], [0, 450, 800], 3),
    ...pair('mirrors', 'n', ['огледало', 'mirror'], CARBON, ['Пилотът седи ниско и не може да се обърне: огледалата са единственият му поглед назад.', 'The driver sits low and cannot turn round: the mirrors are the only view to the rear.'], [350, 500, 650], 2),
    part('engineCover', ['engineCover'], meta(['Капак на двигателя', 'Engine cover'], CARBON, ['Въздухът за турбокомпресора влиза през отвора над главата на пилота. Капакът се стеснява назад, за да стигне чист въздух до задното крило.', 'The air for the turbocharger enters through the opening above the driver’s head. The cover narrows towards the back so that clean air reaches the rear wing.']), [-250, 800, 0], 3),
    part('engineFin', ['engineFin'], meta(['Перка на капака', 'Cover fin'], CARBON, ['Държи задната част на колата по посока на движението, както перата държат стрелата, и изправя въздуха пред задното крило.', 'Keeps the rear of the car in line, as feathers keep an arrow straight, and straightens the air ahead of the rear wing.']), [-450, 1250, 0], 2),
    part('hoop', ['hoopR', 'hoopL'], meta(['Подпори на въздухозаборника', 'Intake struts'], ['Титанова сплав с обвивка от въглеродни нишки', 'Titanium alloy in a carbon fibre fairing'], ['Тук е дъгата, която пази главата на пилота, ако колата се обърне. Подпорите предават удара към носещото тяло.', 'Here is the hoop that protects the driver’s head if the car rolls over. The struts pass the load to the survival cell.']), [250, 950, 0], 2),
    part('camera', ['camera'], meta(['Корпус на камерата', 'Camera housing'], CARBON, ['Най-високата точка на колата. Предава картината за телевизията; по цвета ѝ се различават двете коли на един отбор.', 'The highest point of the car. It sends the television picture; its colour tells the two cars of a team apart.'], [['Височина', 'Height', m(HEIGHT)]]), [0, 1350, 0], 1),
    part('halo', ['halo'], meta(['Предпазна дъга', 'Halo'], ['Титанова сплав', 'Titanium alloy'], ['Пази главата на пилота от колело, друга кола или преграда. Закрепена е в три точки за носещото тяло и трябва да издържи тежестта на повече от десет такива коли. Средната подпора е тънка: с двете си очи пилотът вижда покрай нея.', 'Protects the driver’s head from a wheel, another car or a barrier. It is fixed to the survival cell at three points and must bear the weight of more than ten such cars. The middle strut is thin: with both eyes the driver sees round it.']), [150, 750, 0], 3),
    part('windscreen', ['windscreen'], meta(['Ветробран', 'Wind deflector'], ['Прозрачна пластмаса', 'Clear plastic'], ['Ниска лента, която прехвърля въздуха над каската.', 'A low strip that lifts the air over the helmet.']), [350, 450, 0], 2),
    part('headrest', ['cockpit'], meta(['Подглавник', 'Headrest'], ['Мека пяна в обвивка от арамидна тъкан', 'Soft foam in a skin of aramid cloth'], ['Обгражда каската отзад и отстрани и поема удара. Сваля се, за да влезе и излезе пилотът.', 'Surrounds the helmet behind and at the sides and takes the shock. It comes off to let the driver in and out.']), [0, 520, 0], 2),
    part('nose', ['nose', 'noseCameras'], meta(['Нос', 'Nose'], CARBON, ['При челен удар носът се раздробява постепенно и поема енергията, преди да стигне до пилота. Държи и предното крило, затова се сменя заедно с него.', 'In a head-on crash the nose crushes little by little and takes up the energy before it reaches the driver. It also carries the front wing, so the two are changed together.']), [650, 0, 0], 4),
    part('probe', ['probe'], meta(['Тръба за скоростта на въздуха', 'Air speed probe'], ['Неръждаема стомана', 'Stainless steel'], ['Мери налягането на насрещния въздух и по него – скоростта му. При вятър тя е различна от скоростта по пътя.', 'Measures the pressure of the oncoming air and from it its speed. With wind this differs from the speed on the road.']), [250, 450, 0], 2),
    part('frontWing', ['frontWing', 'frontWingR', 'frontWingL'], meta(['Предно крило', 'Front wing'], CARBON, ['Обърнато крило: притиска предните колела към пътя. То пръв среща въздуха и решава как ще стигне той до всичко зад него. Стоманените пръти между елементите държат процепите между тях.', 'A wing upside down: it presses the front wheels onto the road. It is the first to meet the air and decides how it reaches everything behind. The steel rods between the elements keep the slots open.'], [['Дължина на колата', 'Length of the car', m(LENGTH)]]), [1150, -100, 0], 3),
    part('rearWing', ['rearWing', 'rearWingR', 'rearWingL'], meta(['Задно крило', 'Rear wing'], CARBON, ['Притиска задните колела, които задвижват колата. Горните елементи се завъртат от механизма в средата: на правата крилото ляга и съпротивлението пада, преди завоя се изправя отново.', 'Presses down the rear wheels, which drive the car. The upper elements are turned by the mechanism in the middle: on a straight the wing lies flat and the drag falls, before a corner it stands up again.']), [-900, 350, 0], 2),
    part('crashBox', ['crashBox'], meta(['Задна удароопорна част', 'Rear crash structure'], CARBON, ['Поема удара отзад, както носът отпред. Държи задното крило, а червената светлина на края ѝ предупреждава карания отзад при дъжд.', 'Takes a crash from behind as the nose does in front. It carries the rear wing, and the red light at its end warns the driver behind in rain.']), [-650, 0, 0], 5),
    part('exhaust', ['exhaust'], meta(['Изпускателна тръба', 'Exhaust pipe'], ['Никелова сплав', 'Nickel alloy'], ['Извежда газовете след турбината. Тръбата е една, защото и турбината е една.', 'Leads the gases away after the turbine. There is one pipe because there is one turbine.']), [-750, 250, 0], 4),
    part('hatch', ['hatch'], meta(['Капак на окачването', 'Suspension hatch'], CARBON, ['Под него са кобилиците, пружините и щангата на предното окачване. Сваля се за настройка, без да се разглобява друго.', 'Under it are the rockers, springs and anti-roll bar of the front suspension. It comes off for adjustment without taking anything else apart.']), [150, 620, 0], 3),
    ...suspension(),
    ...brakes(),
    ...cockpit(),
    ...drums('front', ['преден барабан', 'front brake drum']),
    ...drums('rear', ['заден барабан', 'rear brake drum']),
    ...wheels('front', ['предно колело', 'front wheel'], ['Завива и поема повечето от спирането. Гумата няма шарки: на сух път най-добре държи тази, която допира с цялата си ширина. Спиците са затворени с плоча, за да не минава въздух през колелото.', 'Steers and does most of the braking. The tyre has no pattern: on a dry road the one that touches with its whole width grips best. A panel closes the spokes so that no air passes through the wheel.']),
    ...wheels('rear', ['задно колело', 'rear wheel'], [`Задвижва колата, затова е по-широко от предното. Държи се с една гайка, за да се смени за около две секунди. Цялата кола е широка ${m(WIDTH)}.`, `Drives the car and is therefore wider than the front one. One nut holds it, so that it can be changed in about two seconds. The whole car is ${m(WIDTH)} wide.`]),
  ];
}

/** What the buttons take off. */
export const SKIN = ['hatch', 'engineCover', 'engineFin', 'hoop', 'camera', 'podR', 'podL', 'bodyWingletsR', 'bodyWingletsL', 'mirrorsR', 'mirrorsL'];
export const WINGS = ['frontWing', 'rearWing'];
export const WHEEL_PARTS = ['frontWheelR', 'frontWheelL', 'rearWheelR', 'rearWheelL'];
