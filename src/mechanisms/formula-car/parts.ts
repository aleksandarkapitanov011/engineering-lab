/** Parts of the formula car: the bodywork comes from the 3D model (glb.ts), wheels and drums are built here (wheels.ts). */
import type { PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { bodywork } from './glb';
import { CLEARANCE, HEIGHT, LENGTH, R_TYRE, S, WHEELBASE, WHEELS, WIDTH, type Axle } from './params';
import { brakeDrum, wheel } from './wheels';

const L = (bg: string, en: string) => ({ bg, en });
type Pair = [string, string];
type Dim = [string, string, string];
type Offset = [number, number, number];
const sc = ([x, y, z]: Offset): Vec3 => [x * S, y * S, z * S];

const CARBON: Pair = ['Въглеродни нишки в епоксидна смола', 'Carbon fibre in epoxy resin'];
const SANDWICH: Pair = ['Два слоя въглеродни нишки с алуминиева пчелна пита между тях', 'Two skins of carbon fibre with an aluminium honeycomb between them'];

function meta(name: Pair, material: Pair, func: Pair, dims: Dim[] = []): PartMeta {
  return { name: L(...name), material: L(...material), func: L(...func), dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })) };
}
function part(id: string, nodes: string[], data: PartMeta, offset: Offset, order: number, more: Partial<PartDef> = {}): PartDef {
  return { id, meta: data, build: (c: PartBuildContext) => bodywork(nodes, c), position: [0, 0, 0], explode: { offset: sc(offset), order }, ...more };
}
type Genus = 'm' | 'f' | 'n' | 'p';
const SIDE: Record<Genus, Pair> = { m: ['Десен', 'Ляв'], f: ['Дясна', 'Лява'], n: ['Дясно', 'Ляво'], p: ['Десни', 'Леви'] };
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
    explode: { offset: sc([0, 0, i ? -520 : 520]), order: 3 },
    fixed: true,
  }));
}

export function makeParts(): PartDef[] {
  return [
    part('chassis', ['chassis'], meta(['Носещо тяло', 'Survival cell'], SANDWICH, ['Една черупка, в която седи пилотът и за която се закача всичко друго: носът и предното окачване отпред, двигателят отзад. Не се огъва и не се мачка при удар; енергията поемат носът и частта зад скоростната кутия.', 'One shell in which the driver sits and to which everything else is fixed: the nose and the front suspension ahead, the engine behind. It does not bend or crush in a crash; the nose and the structure behind the gearbox take the energy.'], [['База', 'Wheelbase', `${WHEELBASE.toFixed(0)} mm`]]), [0, 0, 0], 9, { fixed: true }),
    part('tray', ['tray'], meta(['Долен кожух', 'Lower fairing'], CARBON, ['Затваря отдолу мястото на двигателя и скоростната кутия и води въздуха към дифузора.', 'Closes the space of the engine and the gearbox from below and leads the air to the diffuser.']), [0, -350, 0], 7, { fixed: true }),
    part('stay', ['stay'], meta(['Подпора на дъното', 'Floor stay'], CARBON, ['Държи предния ръб на дъното, за да не се огъва под натиска на въздуха.', 'Holds the front edge of the floor so that it does not bend under the pressure of the air.']), [250, -250, 0], 6, { fixed: true }),
    part('floor', ['floor', 'floorR', 'floorL'], meta(['Дъно', 'Floor'], CARBON, ['Между дъното и пътя въздухът минава през тясно място, ускорява се и налягането му пада. Така дъното засмуква колата към пътя почти без съпротивление. Плочките отпред отклоняват завихрения въздух от колелата.', 'Between the floor and the road the air has to pass a narrow gap; it speeds up and its pressure falls. So the floor sucks the car down with hardly any drag. The boards in front turn the disturbed air of the wheels away.']), [0, -650, 0], 4),
    part('plank', ['plank'], meta(['Дъска под дъното', 'Plank'], ['Пресована дървесина или стъклопласт', 'Pressed wood or glass-fibre laminate'], ['Най-ниската част на колата. Ако колата се кара твърде ниско, дъската се изтърква и това личи при проверката след състезанието.', 'The lowest part of the car. If the car runs too low, the plank wears down, and the check after the race shows it.'], [['Височина над пътя', 'Height above the road', `${CLEARANCE} mm`]]), [0, -950, 0], 3),
    part('diffuser', ['diffuser', 'diffuserR', 'diffuserL'], meta(['Дифузор', 'Diffuser'], CARBON, ['Каналът под колата се разширява назад. Въздухът се забавя постепенно и налягането му се връща, вместо потокът да се откъсне. Това изтегля още въздух изпод дъното.', 'The channel under the car widens towards the back. The air slows down gradually and regains its pressure instead of breaking away. That draws even more air from under the floor.']), [-700, -500, 0], 3),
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
    ...pair('frontLinks', 'p', ['предни носачи', 'front suspension arms'], CARBON, ['Държат колелото и му позволяват да се движи само нагоре и надолу. Сечението им е като на крило, за да не пречат на въздуха.', 'Hold the wheel and let it move up and down only. Their section is that of a wing, to disturb the air as little as possible.'], [0, 0, 180], 6, [], { fixed: true }),
    ...pair('rearLinks', 'p', ['задни носачи', 'rear suspension arms'], CARBON, ['Предават на колата тягата на задните колела. В широкия носач минава полуоската, която върти колелото.', 'Pass the thrust of the rear wheels to the car. The shaft that turns the wheel runs inside the broad one.'], [0, 0, 180], 6, [], { fixed: true }),
    ...pair('frontDucts', 'p', ['предни въздуховоди', 'front brake ducts'], CARBON, ['Вкарват въздух към спирачките и отклоняват завихрения въздух от гумата.', 'Lead air to the brakes and turn the disturbed air of the tyre away.'], [0, 0, 330], 5, [], { fixed: true }),
    ...pair('rearDucts', 'p', ['задни въздуховоди', 'rear brake ducts'], CARBON, ['Охлаждат задните спирачки. Крилцата по тях също притискат колелото надолу.', 'Cool the rear brakes. The winglets on them also press the wheel down.'], [0, 0, 330], 5, [], { fixed: true }),
    ...drums('front', ['преден барабан', 'front brake drum']),
    ...drums('rear', ['заден барабан', 'rear brake drum']),
    ...wheels('front', ['предно колело', 'front wheel'], ['Завива и поема повечето от спирането. Гумата няма шарки: на сух път най-добре държи тази, която допира с цялата си ширина. Спиците са затворени с плоча, за да не минава въздух през колелото.', 'Steers and does most of the braking. The tyre has no pattern: on a dry road the one that touches with its whole width grips best. A panel closes the spokes so that no air passes through the wheel.']),
    ...wheels('rear', ['задно колело', 'rear wheel'], [`Задвижва колата, затова е по-широко от предното. Държи се с една гайка, за да се смени за около две секунди. Цялата кола е широка ${m(WIDTH)}.`, `Drives the car and is therefore wider than the front one. One nut holds it, so that it can be changed in about two seconds. The whole car is ${m(WIDTH)} wide.`]),
  ];
}

/** What the buttons take off. */
export const SKIN = ['engineCover', 'engineFin', 'hoop', 'camera', 'podR', 'podL', 'bodyWingletsR', 'bodyWingletsL', 'mirrorsR', 'mirrorsL'];
export const WINGS = ['frontWing', 'rearWing'];
export const WHEEL_PARTS = ['frontWheelR', 'frontWheelL', 'rearWheelR', 'rearWheelL'];
