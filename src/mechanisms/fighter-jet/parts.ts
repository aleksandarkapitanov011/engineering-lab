/** Parts of the fighter jet: the airframe is cut out of the 3D model (glb.ts), the engines are built (engine.ts). */
import * as THREE from 'three';
import type { PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { gameSpec } from './assembly';
import { ANNULI, BODIES, FRONT, TEETH, bearings, bearingSpin, duct, enginePart, type PieceName, type Side } from './engine';
import { PEDAL_AXLE, cushions, pedal, pedalAxle } from './cockpit';
import { DESIGN, DRY, N1_MAX, N2_MAX, REHEAT } from './cycle';
import { detail, electricParts } from './electrics';
import { HOLE, HOLES, rearDeck } from './deck';
import { mesher, type Piece } from './engineLooks';
import { BRAKE, OPEN, brakeJacks, brakeWells, plateRibs, type Plate } from './brakes';
import { doorShaft, louvreBox, louvreLinks, louvreShaft, poseLouvres, LOUVRE, LOUVRE_OPEN } from './intake';
import { MAIN, NOSE_DEG, lampWire, mainBay, mainLeg, noseBay, noseLeg } from './gear';
import { jetPart } from './glb';
import { nose, slatTracks, type Detail } from './surfaces';
import { ON_SKIN, systemParts } from './systems';
import { ENGINE_Z, HEIGHT, LENGTH, MAIN_AXLE, NOSE_AXLE, R_MAIN, R_NOSE, S, SPAN } from './params';

const L = (bg: string, en: string) => ({ bg, en });
type Pair = [string, string];
type Dim = [string, string, string];
const sc = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];
const m = (mm: number): string => `${(mm / 1000).toFixed(2)} m`;

const meta = (name: Pair, material: Pair, func: Pair, dims: Dim[] = []): PartMeta => ({
  name: L(...name),
  material: L(...material),
  func: L(...func),
  dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })),
});

const ALU: Pair = ['Алуминиева сплав', 'Aluminium alloy'];
const COMPOSITE: Pair = ['Композит и алуминиева сплав', 'Composite and aluminium alloy'];
const STEEL: Pair = ['Високоякостна стомана', 'High-strength steel'];

function part(id: string, data: PartMeta, offset: [number, number, number], order: number, more: Partial<PartDef> = {}): PartDef {
  return { id, meta: data, build: (c: PartBuildContext) => jetPart(id, c), position: [0, 0, 0], explode: { offset: sc(...offset), order }, ...more };
}

const meshes = mesher(S, new Set(['rearDeck', 'noseBay', 'bayR', 'bayL', 'airBrakes', 'louvres']));
/** A part of the source model with something built added to it. */
const withMore = (id: string, shape: () => Piece, details: Detail[] = []): Partial<PartDef> => ({ build: (c) => jetPart(id, c).add(...meshes(c, id, shape), ...details.map((d) => detail(meshes, c, id, d))) });
/** A part built here, and what moves in it. */
const built = (id: string, shape: () => Piece, details: Detail[] = []): Partial<PartDef> => ({ build: (c) => new THREE.Group().add(...meshes(c, id, shape), ...details.map((d) => detail(meshes, c, id, d))) });
/** Shapes of the source model that move apart from each other: a named group for each (motion.ts moves them). */
const pieces = (list: [name: string, source: string, more?: () => Piece][]): Partial<PartDef> => ({
  build: (c) =>
    new THREE.Group().add(
      ...list.map(([name, id, more]) => {
        const o = Object.assign(jetPart(id, c), { name });
        if (more) o.add(...meshes(c, id, more));
        return o;
      }),
    ),
});
/** The names of the two pedals' groups, which the motions turn. */
export const PEDALS = { R: 'pedalR', L: 'pedalL' } as const;

/** A part and its mirror image: the right one's data, with „Дясно / Ляво“ put before the name. */
function pair(id: string, genus: 'm' | 'f' | 'n' | 'p', name: Pair, material: Pair, func: Pair, offset: [number, number, number], order: number, dims: Dim[] = [], more: Partial<PartDef> | ((w: Side) => Partial<PartDef>) = {}): PartDef[] {
  const side = { m: ['Десен', 'Ляв'], f: ['Дясна', 'Лява'], n: ['Дясно', 'Ляво'], p: ['Десни', 'Леви'] }[genus];
  return (['R', 'L'] as const).map((s, i) =>
    part(`${id}${s}`, meta([`${side[i]} ${name[0]}`, `${i ? 'Left' : 'Right'} ${name[1]}`], material, func, dims), [offset[0], offset[1], i ? -offset[2] : offset[2]], order, typeof more === 'function' ? more(s) : more),
  );
}

/** A wheel: its shape hangs in a group "axle", which turns, inside a group "ride", which goes with the leg (motion.ts). */
const wheel = (id: string, axle: { x: number; y: number; z: number }, data: PartMeta, offset: [number, number, number], order: number): PartDef => ({
  ...part(id, data, offset, order),
  build: (c) => {
    const hub = jetPart(id, c, axle);
    hub.name = 'axle';
    hub.position.set(...sc(axle.x, axle.y, axle.z));
    const ride = new THREE.Group().add(hub);
    ride.name = 'ride';
    return new THREE.Group().add(ride);
  },
});
const WHEEL: [Pair, Pair] = [
  ['Лята алуминиева джанта, гума за високо налягане, спирачен пакет', 'Cast aluminium rim, high-pressure tyre, brake pack'],
  ['Носи около половината от самолета и го спира: дисковете на спирачката са вътре в джантата. При кацане гумата се завърта от 0 до скоростта на самолета за част от секундата.', 'Carries about half of the jet and stops it: the brake discs are inside the rim. At touch-down the tyre spins up from 0 to the jet’s speed in a fraction of a second.'],
];

// ------------------------------------------------------------------------------------------------------ the engines

/** Exploded, the engine's casings lie in a row under the jet, and what turns in them in a row below that. */
const ROW = -3400;
const ROTORS = -4600;
/** The bearings are lower still, and the accessory drive is between the casings and the intakes. */
const BEARINGS = -5300;
const DRIVE = -3000;
const TITANIUM: Pair = ['Титанова сплав', 'Titanium alloy'];
const NICKEL: Pair = ['Никелова сплав, устойчива на топлина', 'Heat-resistant nickel alloy'];
const rpm = (n: number): string => `${Math.round(n / 100) * 100} min⁻¹`;
const celsius = (k: number): string => `${Math.round((k - 273) / 10) * 10} °C`;
const across = (r: number): string => `Ø ${Math.round(2 * r)} mm`;

/** A direction of the jet's frame in the frame of a turning body with this axis. */
const intoBody = (v: Vec3, axis: Vec3): Vec3 =>
  new THREE.Vector3(...v).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axis)).invert()).toArray();

/** A part of an engine. Its offset is given in the jet's frame; on a turning body it is turned into the body's own. */
function engine(id: string, side: Side, data: PartMeta, pieces: PieceName[], [x, y]: [number, number], order: number, body?: string, more: Partial<PartDef> = {}): PartDef {
  const offset = sc(x, y, side === 'R' ? 700 : -1500);
  const axis = BODIES.find((b) => b.id === body)?.axis;
  return { id: id + side, meta: data, build: (c) => enginePart(c, side, pieces, body), position: [0, 0, 0], explode: { offset: axis ? intoBody(offset, axis) : offset, order }, castShadow: false, ...(body ? { body } : {}), ...more };
}

function engineParts(): PartDef[] {
  const DUCT = meta(['Въздушен канал', 'Air duct'], ALU, ['Води въздуха от въздухозаборника до вентилатора. Извива се под нишата на колелото и се разширява, така че въздухът стига до лопатките равномерно и по-бавно.', 'Leads the air from the intake to the fan. It swings under the wheel bay and widens, so that the air reaches the blades evenly and more slowly.']);
  return [
    ...(['R', 'L'] as const).map((s) => ({ ...engine('duct', s, { ...DUCT, name: L(s === 'R' ? 'Десен въздушен канал' : 'Ляв въздушен канал', s === 'R' ? 'Right air duct' : 'Left air duct') }, [], [2240, ROW], 5), build: (c: PartBuildContext) => duct(c, s) })),
    engine('fan', 'R', meta(['Вентилатор – ротор', 'Fan rotor'], TITANIUM, ['Четири реда лопатки засмукват въздуха и го сгъстяват около три пъти. Около една трета от него минава покрай горещата част на двигателя, останалото влиза в компресора.', 'Four rows of blades draw the air in and squeeze it about three times. About a third of it goes round the hot part of the engine; the rest enters the compressor.'], [['Диаметър', 'Diameter', across(ANNULI['2'][1])], ['Обороти, най-много', 'Speed, at most', rpm(N1_MAX)], ['Степен на сгъстяване', 'Pressure ratio', DRY.fpr.toFixed(1)]]), ['fan', 'fanDiscs'], [1950, ROTORS], 8, 'lowR'),
    engine('fanCase', 'R', meta(['Корпус на вентилатора', 'Fan casing'], TITANIUM, ['Между редовете въртящи се лопатки стоят неподвижни: те изправят завихрения въздух и превръщат скоростта му в налягане. Хлабината до върховете на лопатките е под милиметър в истинския двигател.', 'Between the turning rows stand fixed vanes: they straighten the swirling air and turn its speed into pressure. In a real engine the gap to the blade tips is under a millimetre.'], [['Дължина на двигателя', 'Length of the engine', m(FRONT + 1500)]]), ['fanCase'], [1950, ROW], 7),
    engine('frame', 'R', meta(['Междинен корпус', 'Intermediate casing'], TITANIUM, ['Разделя въздуха на два потока: вътрешен към компресора и външен покрай него. Осемте му ребра носят предните лагери на двата ротора, а през горното минава валът към агрегатите.', 'Splits the air into two streams: an inner one to the compressor and an outer one round it. Its eight struts carry the front bearings of both spools, and the shaft to the accessories runs through the top one.'], [['Въздух отвън / отвътре', 'Air outside / inside', DESIGN.bypass.toFixed(2)]]), ['frame', 'frameCase'], [1740, ROW], 6),
    engine('compressor', 'R', meta(['Компресор – ротор', 'Compressor rotor'], ['Титанова и никелова сплав', 'Titanium and nickel alloy'], ['Девет стъпала сгъстяват въздуха още над шест пъти. Лопатките стават все по-къси, защото сгъстеният въздух заема по-малко място. Кухият вал отзад идва от турбината с високо налягане, а зъбното колело отпред движи агрегатите.', 'Nine stages squeeze the air more than six times further. The blades get shorter and shorter, as the denser air takes less room. The hollow shaft at the back comes from the high-pressure turbine; the gear at the front drives the accessories.'], [['Обороти, най-много', 'Speed, at most', rpm(N2_MAX)], ['Сгъстяване общо', 'Pressure ratio, overall', DESIGN.opr.toFixed(0)], ['Въздухът накрая', 'Air at the end', celsius(DRY.st['3'].t)]]), ['compressor'], [1540, ROTORS], 6, 'highR'),
    engine('compressorCase', 'R', meta(['Корпус на компресора', 'Compressor casing'], ['Титанова и никелова сплав', 'Titanium and nickel alloy'], ['Носи неподвижните лопатки между стъпалата. Ако въздухът се откъсне от лопатките, потокът се обръща назад с гърмеж – това е помпаж, и управлението на двигателя го избягва.', 'Carries the fixed vanes between the stages. If the air breaks away from the blades, the flow turns back with a bang – a surge, which the engine’s control avoids.']), ['compressorCase'], [1540, ROW], 5),
    engine('combustor', 'R', meta(['Горивна камера', 'Combustion chamber'], NICKEL, ['Пръстен, в който шестнайсет дюзи впръскват керосин. Гори само в средата: въздухът през отворите в стените пази метала и смъква температурата преди турбината.', 'A ring into which sixteen nozzles spray kerosene. It burns in the middle only: air through the holes in the walls protects the metal and brings the temperature down before the turbine.'], [['Газът на изхода', 'Gas at the outlet', celsius(DRY.st['4'].t)], ['Гориво без форсаж', 'Fuel without afterburner', `${DRY.fuel.toFixed(2)} kg/s`]]), ['combustor'], [1340, ROW], 5),
    engine('turbineCase', 'R', meta(['Корпус с направляващи лопатки', 'Turbine casing and guide vanes'], NICKEL, ['Преди всяка турбина стои ред неподвижни лопатки. Те ускоряват газа и го завъртат, за да удари въртящите се под правилния ъгъл.', 'A row of fixed vanes stands before each turbine. They speed the gas up and turn it, so that it meets the moving blades at the right angle.']), ['turbineCase'], [1140, ROW], 4),
    engine('highTurbine', 'R', meta(['Турбина с високо налягане', 'High-pressure turbine'], NICKEL, ['Взема от газа толкова мощност, колкото иска компресорът. Газът е по-горещ от точката на топене на лопатките: те са кухи и през тях минава въздух от компресора.', 'Takes as much power from the gas as the compressor needs. The gas is hotter than the melting point of the blades: they are hollow, and air from the compressor runs through them.'], [['Мощност', 'Power', `${(DRY.power.high / 1e6).toFixed(0)} MW`], ['Обороти, най-много', 'Speed, at most', rpm(N2_MAX)]]), ['highTurbine'], [1140, ROTORS], 5, 'highR'),
    engine('lowTurbine', 'R', meta(['Турбина с ниско налягане и вал', 'Low-pressure turbine and shaft'], NICKEL, ['Движи вентилатора през дълъг вал, който минава вътре в кухия вал на компресора. Двата ротора не са свързани и всеки се върти със своята най-добра скорост.', 'Drives the fan through a long shaft that runs inside the compressor’s hollow one. The two spools are not joined, and each turns at the speed that suits it.'], [['Мощност', 'Power', `${(DRY.power.low / 1e6).toFixed(0)} MW`], ['Обороти, най-много', 'Speed, at most', rpm(N1_MAX)]]), ['lowTurbine', 'lowShaft'], [-690, ROTORS], 7, 'lowR'),
    ...(['low', 'high'] as const).map((spool) => ({
      ...engine(spool === 'low' ? 'lowBearings' : 'highBearings', 'R', meta(spool === 'low' ? ['Лагери на ротора с ниско налягане', 'Bearings of the low-pressure spool'] : ['Лагери на ротора с високо налягане', 'Bearings of the high-pressure spool'], ['Лагерна стомана', 'Bearing steel'], ['Предният е сачмен и държи ротора и по дължина. Задният е ролков: валът се удължава, когато се нагрее, и ролките му позволяват да се плъзне.', 'The front one has balls and holds the spool lengthways too. The rear one has rollers: the shaft grows longer as it warms up, and the rollers let it slide.']), [], spool === 'low' ? [2100, BEARINGS] : [1540, BEARINGS], 6, `${spool}R`),
      build: (c: PartBuildContext) => bearings(c, spool),
      spin: bearingSpin(spool),
    })),
    engine('exhaust', 'R', meta(['Смесител и заден корпус', 'Mixer and rear casing'], NICKEL, ['Нагънатият пръстен вкарва студения външен въздух между струите горещ газ, за да се смесят бързо. Конусът в средата затваря потока зад турбината, а ребрата носят задния лагер.', 'The folded ring leads the cold outer air in between streams of hot gas, so that they mix quickly. The cone in the middle closes the flow behind the turbine, and the struts carry the rear bearing.'], [['След смесването', 'After the mixing', celsius(DRY.st['6'].t)]]), ['exhaust', 'exhaustWeb', 'lobes'], [940, ROW], 4),
    engine('bypass', 'R', meta(['Външен корпус', 'Bypass casing'], TITANIUM, ['Между него и горещата част тече студеният външен въздух. Той пази обшивката на самолета от топлината, а кислородът му гори по-късно във форсажната камера. Отваря се на две половини.', 'The cold outer air flows between it and the hot part. It keeps the heat away from the skin of the jet, and its oxygen burns later in the afterburner. It opens in two halves.']), ['bypass'], [-730, ROW], 3),
    engine('afterburner', 'R', meta(['Форсажна камера', 'Afterburner'], NICKEL, ['Впръсква още гориво в газа зад турбините. Улеите с форма на V държат пламъка зад себе си, както камък държи тиха вода в поток. Тягата расте с над половината, но разходът – повече от три пъти.', 'Sprays more fuel into the gas behind the turbines. The V-shaped gutters hold the flame behind them, as a stone shelters still water in a stream. Thrust grows by more than half, but the fuel burnt more than three times.'], [['Тяга без форсаж', 'Thrust without it', `${(DRY.thrust / 1000).toFixed(0)} kN`], ['Тяга с форсаж', 'Thrust with it', `${(REHEAT.thrust / 1000).toFixed(0)} kN`], ['Газът с форсаж', 'Gas with it', celsius(REHEAT.st['7'].t)]]), ['afterburner'], [-930, ROW], 3),
    engine('gearbox', 'R', meta(['Кутия с агрегати', 'Accessory gearbox'], ['Магнезиева сплав', 'Magnesium alloy'], ['Стои върху двигателя и движи всичко, от което самолетът има нужда: генератора, хидравличната помпа и горивната помпа. Стартерът отпред върти същите колела обратно към компресора, за да запали двигателя.', 'Sits on the engine and drives all that the jet needs: the generator, the hydraulic pump and the fuel pump. The starter in front turns the same gears the other way, towards the compressor, to start the engine.']), ['gearbox'], [1950, DRIVE], 2),
    engine('tower', 'R', meta(['Вертикален вал', 'Tower shaft'], STEEL, ['Води мощност от компресора нагоре към агрегатите през кухото ребро на корпуса. Коничните зъбни колела в двата му края обръщат посоката на 90°.', 'Leads power from the compressor up to the accessories through the hollow strut of the casing. The bevel gears at its two ends turn the drive through 90°.'], [['Зъби', 'Teeth', `${TEETH.spool}/${TEETH.tower}, ${TEETH.top}/${TEETH.drive}`]]), ['tower'], [1200, DRIVE], 3, 'towerR'),
    engine('drive', 'R', meta(['Вал на агрегатите', 'Accessory drive shaft'], STEEL, ['Средният вал в кутията. Върти директно горивната помпа, а през зъбни колела – генератора и хидравличната помпа.', 'The middle shaft in the gearbox. It turns the fuel pump directly, and the generator and the hydraulic pump through gears.'], [['Зъби', 'Teeth', `${TEETH.main}`]]), ['drive'], [900, DRIVE], 3, 'driveR'),
    engine('generatorGear', 'R', meta(['Колело на генератора', 'Generator gear'], STEEL, ['Върти генератора, който дава тока за приборите, радара и помпите.', 'Turns the generator, which makes the current for the instruments, the radar and the pumps.'], [['Зъби', 'Teeth', `${TEETH.generator}`]]), ['generatorGear'], [600, DRIVE], 3, 'generatorR'),
    engine('pumpGear', 'R', meta(['Колело на хидравличната помпа', 'Hydraulic pump gear'], STEEL, ['Върти помпата, която дава налягане за кормилата, колесника и спирачките.', 'Turns the pump that gives pressure for the control surfaces, the landing gear and the brakes.'], [['Зъби', 'Teeth', `${TEETH.pump}`]]), ['pumpGear'], [300, DRIVE], 3, 'pumpR'),
    engine('mounts', 'R', meta(['Окачване на десния двигател', 'Mounts of the right engine'], STEEL, ['Две скоби с пръти към рамките на тялото. Предават тягата и тежестта; задните оставят двигателя да се удължи, когато се нагрее.', 'Two collars with links to the frames of the fuselage. They pass on the thrust and the weight; the rear ones let the engine grow longer as it warms up.']), ['mounts'], [-2600, ROTORS], 2),
    engine('spool', 'L', meta(['Ротор с ниско налягане – ляв двигател', 'Low-pressure spool, left engine'], ['Титанова и никелова сплав', 'Titanium and nickel alloy'], ['Вентилаторът и турбината на левия двигател. Двата двигателя са еднакви и се въртят в една и съща посока; отвътре е разглобен само десният.', 'The fan and the turbine of the left engine. The two engines are the same and turn the same way; only the right one comes apart.'], [['Обороти, най-много', 'Speed, at most', rpm(N1_MAX)]]), ['fan', 'lowTurbine'], [0, ROTORS], 5, 'lowL'),
    engine('engine', 'L', meta(['Ляв двигател', 'Left engine'], ['Титанова и никелова сплав', 'Titanium and nickel alloy'], ['Същият като десния. Сваля се цял, надолу, и самолетът скоро лети с друг, докато този се поправя в цеха.', 'The same as the right one. It comes off whole, downwards, so the jet soon flies with another while this one is repaired in the workshop.'], [['Тяга без форсаж', 'Thrust without afterburner', `${(DRY.thrust / 1000).toFixed(0)} kN`], ['Тяга с форсаж', 'Thrust with afterburner', `${(REHEAT.thrust / 1000).toFixed(0)} kN`]]), ['fanCase', 'frameCase', 'bypass', 'exhaust', 'lobes', 'afterburner', 'gearbox', 'mounts'], [0, ROW], 4),
  ];
}

/** The cover behind the seat, in the jet and in the cockpit shown alone. */
export const REAR_DECK: PartMeta = meta(
  ['Капак зад креслото', 'Cover behind the seat'],
  ['Алуминиева сплав, гумено уплътнение', 'Aluminium alloy, rubber seal'],
  ['Покрива електрониката зад пилота. През отворите излиза топлият въздух, а мрежата под тях спира паднали предмети. Винтовете се отключват с четвърт оборот, за да се стига бързо до уредите.', 'Covers the electronics behind the pilot. The holes let the warm air out, and the mesh under them stops dropped objects. The screws open with a quarter turn, so that the units are reached quickly.'],
  [['Отвори', 'Holes', `${HOLES} × Ø ${2 * HOLE} mm`]],
);

/** The stick, in the jet and in the cockpit shown alone. */
export const STICK: [Pair, Pair, Pair] = [
  ['Лост за управление', 'Control stick'],
  ['Алуминиева сплав, пластмаса', 'Aluminium alloy, plastic'],
  ['Напред и назад движи стабилизаторите и носа, наляво и надясно – елероните и наклона. Бутоните са на ръкохватката, за да не се пуска лостът.', 'Forward and back it moves the stabilisers and the nose, left and right the ailerons and the roll. The buttons are on the grip, so that the hand never leaves it.'],
];

/** Adds what the assembly game needs (assembly.ts). The way in is given in the jet's frame; a turning part has its body's. */
function inGame(p: PartDef): PartDef {
  const spec = gameSpec(p.id, S);
  if (spec.fixed) return { ...p, fixed: true };
  const axis = BODIES.find((b) => b.id === p.body)?.axis;
  return { ...p, approach: axis ? intoBody(spec.approach, axis) : spec.approach };
}

export function makeParts(): PartDef[] {
  return [
    part(
      'fuselage',
      meta(
        ['Тяло', 'Fuselage'],
        ['Алуминиеви и титанови сплави', 'Aluminium and titanium alloys'],
        ['Тялото и широкият корен на крилата са една обща форма, която сама дава част от подемната сила. Вътре са кабината, резервоарите и нишите на колесника, а отдолу висят двата двигателя. В носа е радарът, зад конус, който пропуска радиовълните.', 'The body and the broad roots of the wings are one blended shape that gives part of the lift by itself. Inside are the cockpit, the tanks and the landing gear bays; the two engines hang below. The radar sits in the nose behind a cone that lets radio waves through.'],
        [['Дължина на самолета', 'Length of the jet', m(LENGTH)]],
      ),
      [0, 0, 0],
      9,
    ),
    part('canopy', meta(['Подвижен капак на кабината', 'Canopy'], ['Акрилно стъкло в метална рамка', 'Acrylic glass in a metal frame'], ['Отваря се нагоре и назад, за да влезе пилотът. В полет е заключен и уплътнен, защото в кабината се поддържа по-високо налягане от това навън. При катапултиране се отхвърля пръв.', 'Opens up and back to let the pilot in. In flight it is locked and sealed, as the cockpit is kept at a higher pressure than the air outside. In an ejection it is thrown off first.']), [-300, 1900, 0], 1),
    part('windscreen', meta(['Предно стъкло', 'Windscreen'], ['Многослойно стъкло', 'Laminated glass'], ['Поема насрещния поток и удар от птица. Стъклото е по-дебело от капака зад него и остава на мястото си, когато капакът се отваря.', 'Takes the oncoming air and a bird strike. It is thicker than the canopy behind it and stays in place when the canopy opens.']), [900, 1500, 0], 1),
    part('sensor', meta(['Оптичен датчик', 'Optical sensor'], ['Стъкло и алуминиева сплав', 'Glass and aluminium alloy'], ['Гледа напред през прозрачна сфера и намира топли тела, без самият той да излъчва нищо.', 'Looks ahead through a clear ball and finds warm bodies without sending anything out itself.']), [1700, 900, 0], 1),
    part('seat', meta(['Катапултно кресло', 'Ejection seat'], ['Алуминиева сплав, ремъци, възглавница', 'Aluminium alloy, straps, cushion'], ['Държи пилота в полет, а при авария го изстрелва нагоре с ракетен двигател, стабилизира се и отваря парашута.', 'Holds the pilot in flight; in an emergency a rocket fires it upwards, it steadies itself and opens the parachute.']), [0, 1300, 0], 2, withMore('seat', cushions)),
    part('sight', meta(['Прицелна глава', 'Head-up display'], ['Стъкло, алуминиева сплав', 'Glass, aluminium alloy'], ['Показва скоростта, височината и хоризонта върху прозрачно стъкло пред пилота, за да не сваля поглед към таблото.', 'Shows speed, height and horizon on a clear glass in front of the pilot, who need not look down at the panel.']), [700, 1000, 0], 2),
    part('cockpit', meta(['Кабина', 'Cockpit'], ['Алуминиева сплав, прибори', 'Aluminium alloy, instruments'], ['Херметична вана с таблото, лоста, педалите и лостовете за газта. Оттук тръгват командите към кормилата и двигателите.', 'A pressurised tub with the panel, the stick, the pedals and the throttles. The commands to the control surfaces and the engines start here.']), [0, 700, 0], 3, { ...withMore('cockpit', pedalAxle, ([['R', 1], ['L', -1]] as const).map(([w, s]) => ({ name: PEDALS[w], at: [PEDAL_AXLE[0], PEDAL_AXLE[1], 0], shape: () => pedal(s) }))) }),
    part('stick', meta(...STICK), [0, 1000, 0], 3),
    part('rearDeck', REAR_DECK, [-300, 900, 0], 3, { build: (c) => new THREE.Group().add(...meshes(c, 'rearDeck', () => rearDeck(false))) }),
    ...pair('wing', 'n', ['крило', 'wing'], ALU, ['Дава подемната сила: въздухът над него тече по-бързо и налягането там е по-ниско, отколкото отдолу. Стреловидно е, за да дойде ударната вълна по-късно, при по-висока скорост. Вътре е резервоар.', 'Gives the lift: the air above it runs faster and its pressure is lower than below. It is swept back so that the shock wave comes later, at a higher speed. There is a fuel tank inside.'], [0, 0, 2200], 4, [['Разпереност на самолета', 'Span of the jet', m(SPAN)]]),
    ...pair('slat', 'm', ['предкрилник', 'slat'], ALU, ['Излиза напред и надолу при ниска скорост и голям ъгъл. Така потокът не се откъсва от крилото и самолетът излита и каца по-бавно.', 'Moves forward and down at low speed and high angle. The flow then stays on the wing, and the jet can take off and land more slowly.'], [900, 0, 2900], 3, [], (w) => withMore(`slat${w}`, () => slatTracks(w))),
    ...pair('flap', 'f', ['задкрилка', 'flap'], ALU, ['Спуска се при излитане и кацане: крилото става по-извито и дава повече подемна сила при ниска скорост, но и повече съпротивление.', 'Goes down for take-off and landing: the wing becomes more curved and gives more lift at low speed, and more drag too.'], [-1100, 0, 2200], 3),
    ...pair('aileron', 'm', ['елерон', 'aileron'], ALU, ['Елероните се движат обратно един на друг: едното крило дава повече подемна сила, другото по-малко, и самолетът се накланя.', 'The two ailerons move in opposite ways: one wing gives more lift, the other less, and the jet rolls.'], [-1100, 0, 3000], 3, [], (w) => withMore(`aileron${w}`, () => nose('aileron', w))),
    ...pair('stab', 'm', ['стабилизатор', 'stabiliser'], COMPOSITE, ['Върти се цял около вала си. Двата заедно вдигат или свалят носа, а в различни посоки помагат на елероните при накланяне.', 'Turns as a whole about its shaft. The two together raise or lower the nose; moved in opposite ways they help the ailerons to roll.'], [-1500, 0, 1500], 4),
    ...pair('fin', 'm', ['кил', 'fin'], COMPOSITE, ['Държи носа срещу потока, както перата държат стрелата. Два са, защото при голям ъгъл тялото закрива потока към един-единствен кил в средата.', 'Keeps the nose into the flow, as feathers keep an arrow straight. There are two because at a high angle the body would hide a single one in the middle from the flow.'], [-600, 1600, 300], 4, [['Височина на самолета', 'Height of the jet', m(HEIGHT)]]),
    ...pair('rudder', 'n', ['кормило за посока', 'rudder'], COMPOSITE, ['Завърта носа наляво или надясно. Пилотът го движи с педалите, най-вече при кацане със страничен вятър.', 'Turns the nose left or right. The pilot moves it with the pedals, mostly when landing in a cross-wind.'], [-1500, 1600, 300], 3, [], (w) => withMore(`rudder${w}`, () => nose('rudder', w))),
    ...pair('intake', 'm', ['въздухозаборник', 'intake'], ALU, ['Забавя въздуха, преди да стигне до двигателя: вентилаторът иска скорост под тази на звука, дори когато самолетът лети по-бързо. Скосеният вход създава поредица от слаби ударни вълни вместо една силна.', 'Slows the air down before it reaches the engine: the fan needs it below the speed of sound even when the jet flies faster. The slanted mouth makes a row of weak shock waves instead of one strong one.'], [300, -1500, 500], 5, [['Между осите на двигателите', 'Between the engines’ axes', m(2 * ENGINE_Z)]], (w) => ({ ...pieces([['shell', `intake${w}`], ['door', `intakeDoor${w}`, () => doorShaft(w)]]) })),
    part('louvres', meta(['Жалузи над въздухозаборниците', 'Louvres over the intakes'], ALU, ['На земята долният вход е затворен с врата, за да не влизат камъчета, и двигателят диша през тези пет плочи отгоре. При излитане вратата се отваря, а те се затварят. Един цилиндър ги движи всичките чрез обща тяга.', 'On the ground a door shuts the lower mouth, so that no stones get in, and the engine breathes through these five plates on top. At take-off the door opens and they close. One jack moves them all through a common rod.'], [['Плочи', 'Plates', `2 × ${LOUVRE.x.length - 1}`], ['Отваряне', 'Opening', `${LOUVRE_OPEN}°`]]), [0, 900, 0], 3, {
      build: (c) => {
        const o = pieces((['R', 'L'] as Side[]).flatMap((w) => [0, 1, 2, 3, 4].map((i): [string, string, () => Piece] => [`louvre${i}${w}`, `louvre${i}${w}`, () => louvreShaft(i, w)]))).build!(c);
        o.add(...meshes(c, 'louvres', louvreBox), ...(['R', 'L'] as Side[]).map((w) => detail(meshes, c, 'louvres', louvreLinks(w))));
        poseLouvres(o, 1); // open: the jet stands on the ground
        return o;
      },
    }),
    part('airBrakes', meta(['Въздушни спирачки', 'Air brakes'], ALU, ['Четири плочи между двигателите се отварят в потока и бавят самолета: при кацане и когато трябва бързо да намали в полет. Всяка се бута от малък хидравличен цилиндър.', 'Four plates between the engines open into the air flow and slow the jet down: when it lands, and when it has to lose speed quickly in flight. A small hydraulic jack pushes each one.'], [['Отваряне', 'Opening', `${OPEN}°`], ['Плоча', 'Plate', `${BRAKE.x1 - BRAKE.x0} × ${BRAKE.z1 - BRAKE.z0} mm`]]), [-1500, 500, 0], 3, {
      build: (c) => {
        const o = pieces((['R', 'L'] as Side[]).flatMap((w) => (['brakeTop', 'brakeLow'] as Plate[]).map((id): [string, string, () => Piece] => [id + w, id + w, () => plateRibs(id, w)]))).build!(c);
        return o.add(...meshes(c, 'airBrakes', brakeWells), ...brakeJacks().map((d) => detail(meshes, c, 'airBrakes', d)));
      },
    }),
    ...pair('nozzle', 'n', ['сопло', 'nozzle'], ['Титанова и никелова сплав', 'Titanium and nickel alloy'], ['Ускорява горещите газове назад и така дава тягата. Пластините се разтварят и свиват: при форсаж отворът трябва да е по-голям, защото газовете са по-горещи и заемат повече място.', 'Speeds the hot gases up backwards, and that gives the thrust. Its plates open and close: with the afterburner on the opening has to be larger, as the gases are hotter and take up more room.'], [-1100, ROW, 700], 5, [], (w) => ({ ...pieces([['shroud', `nozzle${w}`], ['petals', `petals${w}`]]) })),
    ...engineParts(),
    ...electricParts(),
    ...systemParts(),
    part('noseBay', meta(['Ниша на предния колесник', 'Nose gear bay'], ALU, ['Тук се прибира предният колесник. По стените минават тръбите на хидравликата и кабелите.', 'The nose gear folds in here. Hydraulic pipes and cables run along its walls.']), [600, -500, 0], 7, { ...built('noseBay', noseBay) }),
    ...pair('bay', 'f', ['ниша на колесника', 'gear bay'], ALU, ['Тук се прибира основният колесник. Нишата трябва да е здрава, защото е изрязана точно там, където крилото предава силите си на тялото.', 'The main gear folds in here. The bay has to be strong: it is cut out just where the wing passes its forces to the body.'], [300, -700, 900], 7, [], (w) => ({ ...built(`bay${w}`, () => mainBay(w)) })),
    part('noseDoors', meta(['Врати на предния колесник', 'Nose gear doors'], ALU, ['Затварят нишата, когато колесникът е прибран, за да е гладко тялото.', 'Close the bay when the gear is up, so that the body is smooth.']), [500, -1100, 0], 2, pieces([['noseDoorR', 'noseDoorR'], ['noseDoorL', 'noseDoorL']])),
    ...pair('mainDoor', 'p', ['врати на колесника', 'gear doors'], ALU, ['Три врати затварят нишата в полет: голямата под колелото, една до крака и тясна лента под цилиндъра, която се вдига с него. Вратата до крака първо се отдръпва, за да мине той.', 'Three doors close the bay in flight: the big one under the wheel, one beside the leg, and a narrow strip under the jack, which rises with it. The door beside the leg first swings aside to let it pass.'], [300, -900, 1500], 2, [['Врати', 'Doors', '3']], (w) => pieces([['frontDoor', `frontDoor${w}`], ['legDoor', `legDoor${w}`], ['jackDoor', `jackDoor${w}`]])),
    part('lights', meta(['Фарове за кацане', 'Landing lights'], ['Стъкло, алуминиева сплав', 'Glass, aluminium alloy'], ['Светят напред към пистата при нощно кацане и рулиране. Закрепени са на големите врати и се прибират с тях.', 'Shine ahead onto the runway in a night landing and when taxiing. They sit on the big doors and fold away with them.']), [900, -900, 0], 2, pieces([['lampR', 'doorLampR', () => lampWire('R')], ['lampL', 'doorLampL', () => lampWire('L')]])),
    part('noseLeg', meta(['Преден крак на колесника', 'Nose leg'], STEEL, ['Носи малка част от тежестта и завива самолета по земята. Колелата са на лост в долния край: когато срещнат неравност, лостът избутва буталото нагоре срещу газ и масло. Прибира се назад.', 'Carries a small part of the weight and steers the jet on the ground. The wheels are on a lever at its foot: when they meet a bump, the lever pushes the piston up against gas and oil. It folds backwards.'], [['Завъртане при прибиране', 'Turns when folding', `${Math.round(Math.abs(NOSE_DEG))}°`]]), [600, -900, 0], 3, { ...built('noseLeg', () => ({}), noseLeg()) }),
    ...pair('mainLeg', 'm', ['основен крак на колесника', 'main leg'], STEEL, ['Поема удара при кацане: маслото минава през тесен отвор и превръща енергията в топлина, а газът връща крака нагоре. Прибира се напред и навътре около един наклонен вал, избутван от цилиндъра зад него, и колелото ляга над въздушния канал.', 'Takes the shock of landing: oil is pressed through a narrow hole and turns the energy into heat, and gas pushes the leg back. It folds forwards and inwards about one slanting shaft, pushed by the jack behind it, and the wheel ends up lying over the air duct.'], [0, -900, 700], 3, [['Завъртане при прибиране', 'Turns when folding', `${Math.round(MAIN.deg)}°`], ['Скъсяване при прибиране', 'Drawn in when folding', `${MAIN.drawn} mm`]], (w) => ({ ...built(`mainLeg${w}`, () => ({}), mainLeg(w)) })),
    wheel('noseWheels', NOSE_AXLE, meta(['Предни колела', 'Nose wheels'], ['Лята алуминиева джанта, гума за високо налягане', 'Cast aluminium rim, high-pressure tyre'], ['Две колела на обща ос. Завиват с крака и водят самолета по пистата.', 'Two wheels on one axle. They turn with the leg and guide the jet along the runway.'], [['Радиус', 'Radius', `${R_NOSE} mm`]]), [900, -1300, 0], 1),
    wheel('wheelR', MAIN_AXLE, meta(['Дясно основно колело', 'Right main wheel'], ...WHEEL, [['Радиус', 'Radius', `${R_MAIN} mm`]]), [0, -1000, 1600], 1),
    wheel('wheelL', { ...MAIN_AXLE, z: -MAIN_AXLE.z }, meta(['Ляво основно колело', 'Left main wheel'], ...WHEEL, [['Радиус', 'Radius', `${R_MAIN} mm`]]), [0, -1000, -1600], 1),
  ].map(inGame);
}

/** What the button "Skin" takes off. */
export const SKIN = ['fuselage', 'airBrakes', 'louvres', 'intakeR', 'intakeL', 'wingR', 'wingL', 'slatR', 'slatL', 'flapR', 'flapL', 'aileronR', 'aileronL', 'finR', 'finL', 'rudderR', 'rudderL', 'stabR', 'stabL', ...ON_SKIN];
/** The casings round the right engine: without them its rotors, the combustion chamber and the turbines show. */
export const ENGINE_COVERS = ['fanCaseR', 'bypassR', 'compressorCaseR', 'afterburnerR', 'mountsR'];
/** All the glass over the pilot: without it the cockpit is open to look at. */
export const CANOPY = ['canopy', 'windscreen'];
export const GEAR_DOORS = ['noseDoors', 'mainDoorR', 'mainDoorL'];
