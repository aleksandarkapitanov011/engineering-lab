/** The parts of the jet's electrical system: names, explanations, place in the exploded view. Shapes: wiring.ts, airframe.ts. */
import * as THREE from 'three';
import type { PartBuildContext, PartDef } from '../../core/types';
import { FRAMES, KEEL, frames } from './airframe';
import { mesher, type Piece } from './engineLooks';
import { S } from './params';
import { rodDetail, stabLever, type Detail } from './surfaces';
import * as W from './wiring';

const L = (bg: string, en: string) => ({ bg, en });
type Pair = [string, string];
type Dim = [string, string, string];
const meshes = mesher(S);
/** The group of a moving detail (motion.ts finds it by its name). */
export function detail(make: ReturnType<typeof mesher>, c: PartBuildContext, id: string, { name, at, shape }: Detail): THREE.Group {
  const back = (piece: Piece): Piece => Object.fromEntries(Object.entries(piece).map(([look, list]) => [look, list.map((g) => g.translate(-at[0], -at[1], -at[2]))]));
  const g = new THREE.Group().add(...make(c, `${id}-${name}`, () => back(shape())));
  g.name = name;
  g.position.set(at[0] * S, at[1] * S, at[2] * S);
  return g;
}

/** One part of a system, made of the pieces `shape` gives. */
export function part(id: string, name: Pair, material: Pair, func: Pair, dims: Dim[], [x, y, z]: [number, number, number], order: number, shape: () => Piece, details: Detail[] = []): PartDef {
  return {
    id,
    meta: { name: L(...name), material: L(...material), func: L(...func), dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })) },
    build: (c) => new THREE.Group().add(...meshes(c, id, shape), ...details.map((d) => detail(meshes, c, id, d))),
    position: [0, 0, 0],
    explode: { offset: [x * S, y * S, z * S], order },
    fixed: true,
    castShadow: false,
  };
}
/** The same on both sides; z of the offset is for the right one. */
export const pair = (id: string, right: Pair, left: Pair, material: Pair, func: Pair, dims: Dim[], [x, y, z]: [number, number, number], order: number, shape: (w: 'R' | 'L') => Piece, details: (w: 'R' | 'L') => Detail[] = () => []): PartDef[] =>
  (['R', 'L'] as const).map((w) => part(id + w, w === 'R' ? right : left, material, func, dims, [x, y, w === 'R' ? z : -z], order, () => shape(w), details(w)));

const BOX: Pair = ['Електроника в алуминиева кутия', 'Electronics in an aluminium box'];
const WIRES: Pair = ['Посребрена мед с полимерна изолация, куплунги от алуминиева сплав', 'Silver-plated copper with polymer insulation, aluminium alloy plugs'];
const SERVO: Pair = ['Стомана и алуминиева сплав', 'Steel and aluminium alloy'];

/** Exploded: boxes in a row over the jet, looms in another above them; what belongs to the wings and the tail is beside those. */
const UPPER = 3300;
const TOP = 4800;

export function electricParts(): PartDef[] {
  return [
    part('frames', ['Рамки и ребра', 'Frames and ribs'], ['Алуминиева сплав', 'Aluminium alloy'], ['Носят обшивката отвътре и пазят формата ѝ. За тях са захванати кабелните снопове, а за рафтовете – електронните блокове.', 'Hold the skin from inside and keep its shape. The cable looms are fixed to them, and the electronic boxes to the shelves.'], [['Рамки в тялото', 'Frames in the body', `${FRAMES.length + 8 + KEEL.cross.length}`]], [0, 0, 0], 0, frames),

    // Where the current comes from.
    part('generatorControl', ['Управление на генераторите', 'Generator control units'], BOX, ['По една кутия за всеки генератор. Държи напрежението постоянно, когато оборотите на двигателя се менят, и изключва генератора при повреда.', 'One box for each generator. It holds the voltage steady while the engine’s speed changes, and cuts the generator off when something fails.'], [['Напрежение', 'Voltage', '115 / 200 V'], ['Честота', 'Frequency', '400 Hz']], [0, UPPER, 0], 6, W.BOXES.generatorControl),
    part('converters', ['Токоизправители', 'Transformer-rectifiers'], ['Медни намотки, силициеви диоди, ребра от алуминий', 'Copper windings, silicon diodes, aluminium ribs'], ['Правят от променливия ток на генераторите постоянен за електрониката и акумулаторите. Топлината излиза през ребрата.', 'Turn the generators’ alternating current into direct current for the electronics and the batteries. The heat leaves through the ribs.'], [['Изход', 'Output', '28 V']], [250, UPPER, 0], 6, W.BOXES.converters),
    part('batteries', ['Акумулатори', 'Batteries'], ['Никел-кадмиеви клетки в метална кутия', 'Nickel-cadmium cells in a metal box'], ['Пускат двигателите без външен ток, а ако и двата генератора спрат, хранят най-нужните прибори, докато самолетът кацне.', 'Start the engines without outside power. If both generators stop, they feed the most needed instruments until the jet lands.'], [['Напрежение', 'Voltage', '24 V'], ['Брой', 'Number', '2']], [500, UPPER, 0], 6, W.batteries),
    part('powerPanel', ['Главно разпределително табло', 'Main distribution panel'], ['Медни шини, контактори, предпазители', 'Copper bars, contactors, fuses'], ['Събира тока от двата генератора и го раздава. Спре ли единият, контакторите прехвърлят товара му на другия.', 'Gathers the current of both generators and shares it out. If one stops, the contactors move its load to the other.'], [['Шини', 'Bars', '3'], ['Контактори', 'Contactors', '6']], [120, UPPER, 0], 6, W.powerPanel),
    part('feeders', ['Силови кабели', 'Power feeders'], ['Дебели медни жила в огнеупорна обвивка', 'Thick copper cores in a fire-resistant sleeve'], ['Водят трите фази от всеки генератор до таблото. Левите и десните минават поотделно, за да не спре всичко от една повреда.', 'Bring the three phases of each generator to the panel. Left and right run apart, so that one fault does not stop everything.'], [['Фази на генератор', 'Phases per generator', '3']], [0, TOP + 500, 0], 7, W.feeders),

    // The electronics.
    part('radar', ['Радар', 'Radar'], ['Алуминиева антена с процепи, стоманен шарнир', 'Slotted aluminium antenna, steel joint'], ['Плоската антена излъчва къси импулси през процепите си и слуша ехото. От времето до него се изчислява разстоянието, а шарнирът я насочва.', 'The flat antenna sends short pulses through its slots and listens for the echo. The time it takes gives the distance; the joint points the antenna.'], [['Диаметър', 'Diameter', 'Ø 524 mm']], [1500, UPPER, 0], 6, W.radar),
    part('radarUnit', ['Предавател и компютър на радара', 'Radar transmitter and computer'], BOX, ['Предавателят в барабана прави импулсите. Компютърът на рафта отделя ехото на самолет от ехото на земята по промяната в честотата.', 'The transmitter in the drum makes the pulses. The computer on the shelf tells a jet’s echo from the ground’s by the shift in frequency.'], [['Охлаждащи ребра', 'Cooling ribs', '9']], [900, UPPER, 0], 6, W.radarUnit),
    part('flightComputer', ['Компютър за управление', 'Flight control computer'], BOX, ['Сравнява какво иска пилотът с това, което прави самолетът, и подава към сервоусилвателите малки поправки, за да не се люлее.', 'Compares what the pilot wants with what the jet does, and gives the servos small corrections, so that it does not rock.'], [['Захранване', 'Supply', '28 V']], [500, UPPER, 0], 6, W.BOXES.flightComputer),
    part('navUnit', ['Инерциална навигация', 'Inertial navigation unit'], BOX, ['Жироскопи и датчици за ускорение следят всяко движение. От тях се изчисляват положението и посоката, без сигнал отвън.', 'Gyroscopes and accelerometers follow every movement. Position and heading are worked out from them, with no signal from outside.'], [['Оси', 'Axes', '3']], [500, UPPER + 600, 0], 6, W.BOXES.navUnit),
    part('airData', ['Компютър за въздушни данни', 'Air data computer'], BOX, ['Мери налягането от тръбата на носа и изчислява скоростта, височината и числото на Мах.', 'Measures the pressure from the probe on the nose and works out the speed, the height and the Mach number.'], [['Захранване', 'Supply', '28 V']], [900, UPPER + 600, 0], 6, W.BOXES.airData),
    part('missionComputer', ['Бордови компютър', 'Mission computer'], BOX, ['Събира данните от радара, навигацията и датчиците и ги показва на пилота върху таблото и прицелната глава.', 'Gathers the data of the radar, the navigation and the sensors and shows them to the pilot on the panel and the head-up display.'], [['Захранване', 'Supply', '28 V']], [700, UPPER, 0], 6, W.BOXES.missionComputer),
    part('radio', ['Радиостанция', 'Radio'], BOX, ['Връзката на пилота с кулата и с другите самолети.', 'The pilot’s link with the tower and with other aircraft.'], [['Обхват', 'Band', '118–137 MHz']], [700, UPPER + 600, 0], 6, W.BOXES.radio),
    part('recorder', ['Полетен записвач', 'Flight recorder'], ['Памет в стоманена броня с топлоизолация', 'Memory in heat-insulated steel armour'], ['Записва скоростта, височината, кормилата и двигателите. Оранжев е, за да се намира лесно след авария.', 'Records speed, height, controls and engines. It is orange so that it is easy to find after an accident.'], [['Куплунги', 'Plugs', '2']], [700, UPPER + 1100, 0], 6, W.BOXES.recorder),

    // The looms.
    ...pair('loom', ['Десен главен сноп', 'Right main loom'], ['Ляв главен сноп', 'Left main loom'], WIRES, ['Върви от стената пред кабината, под пода ѝ и по гърба на самолета до двигателите. Двата снопа са раздалечени: ако единият се скъса, другият върши работата.', 'Runs from the wall in front of the cockpit, under its floor and along the back to the engines. The two looms are far apart: if one is cut, the other does the work.'], [['Проводници, показани', 'Wires shown', '7'], ['Дължина', 'Length', '9 m']], [0, TOP, 500], 7, W.mainLoom),
    part('boxWiring', ['Кабели към таблото и компютрите', 'Wires to the panel and the computers'], WIRES, ['Свързват главните снопове с кутиите върху рафтовете. Всяка кутия се сваля сама: развива се куплунгът и се вади.', 'Join the main looms to the boxes on the shelves. Each box comes out by itself: unscrew the plug and pull.'], [['Куплунги', 'Plugs', '10']], [250, TOP - 500, 0], 7, W.boxWiring),
    part('noseWiring', ['Кабели в носа', 'Nose wiring'], WIRES, ['Стигат до радара, оптичния датчик и навигацията. Един проводник топли тръбата на носа, за да не замръзне.', 'Reach the radar, the optical sensor and the navigation. One wire heats the probe on the nose, so that it does not freeze.'], [['Напрежение', 'Voltage', '28 V']], [700, TOP, 0], 7, W.noseWiring),
    part('cockpitWiring', ['Кабели на кабината', 'Cockpit wiring'], WIRES, ['Излизат от таблото и страничните пултове през уплътнени куплунги, защото в кабината налягането е по-високо.', 'Leave the instrument panel and the side panels through sealed plugs, because the pressure in the cockpit is higher.'], [['Куплунги на кабината', 'Plugs on the cockpit', '6']], [500, TOP + 500, 0], 7, W.cockpitWiring),
    part('engineWiring', ['Сигнални кабели на двигателите', 'Engine signal wires'], WIRES, ['Носят оборотите и температурите от двигателя към кабината и командата на лоста за газта обратно.', 'Carry the speeds and temperatures from the engine to the cockpit, and the throttle’s command back.'], [['Проводници на двигател, показани', 'Wires per engine shown', '3']], [0, TOP - 500, 0], 7, W.engineWiring),

    // Wings and tail.
    ...pair('wingWiring', ['Кабели в дясното крило', 'Right wing wiring'], ['Кабели в лявото крило', 'Left wing wiring'], WIRES, ['Минават през ребрата на крилото до сервоусилвателите, мотора на предкрилника и светлината на върха. В корена има куплунг, за да се сваля крилото.', 'Pass through the wing’s ribs to the servos, the slat motor and the light at the tip. A plug at the root lets the wing be taken off.'], [['Проводници, показани', 'Wires shown', '3']], [0, 1000, 1900], 7, W.wingWiring),
    ...pair('wingServos', ['Сервоусилватели в дясното крило', 'Right wing servos'], ['Сервоусилватели в лявото крило', 'Left wing servos'], SERVO, ['Слаб ток отваря клапан, а маслото под налягане движи буталото: така елеронът и задкрилката се местят срещу вятъра. Предкрилникът има мотор с дълъг вал.', 'A weak current opens a valve, and oil under pressure moves the piston: so the aileron and the flap move against the wind. The slat has a motor with a long shaft.'], [['Цилиндри', 'Cylinders', '2'], ['Мотори', 'Motors', '1']], [0, 1700, 1900], 6, W.wingServos, (w) => [rodDetail('flapRod', w), rodDetail('aileronRod', w)]),
    ...pair('tailWiring', ['Кабели в дясната опашка', 'Right tail wiring'], ['Кабели в лявата опашка', 'Left tail wiring'], WIRES, ['Минават над двигателя, където е горещо, към стабилизатора и нагоре през кила до кормилото и антената.', 'Pass over the engine, where it is hot, to the stabiliser and up through the fin to the rudder and the antenna.'], [['Проводници, показани', 'Wires shown', '4']], [-200, 1500, 1500], 7, W.tailWiring),
    ...pair('tailServos', ['Сервоусилватели в дясната опашка', 'Right tail servos'], ['Сервоусилватели в лявата опашка', 'Left tail servos'], SERVO, ['По-големият върти целия стабилизатор, по-малкият е в кила и движи кормилото за посока.', 'The larger one turns the whole stabiliser; the smaller one is in the fin and moves the rudder.'], [['Цилиндри', 'Cylinders', '2']], [-700, 1500, 1900], 6, W.tailServos, (w) => [rodDetail('stabRod', w), rodDetail('rudderRod', w), stabLever(w)]),
    ...pair('finAntenna', ['Антена в десния кил', 'Right fin antenna'], ['Антена в левия кил', 'Left fin antenna'], ['Медни пръстени върху стъклопласт', 'Copper rings on glass fibre'], ['Стои високо, където нищо не я закрива, и слуша дали друг радар не търси самолета.', 'Stands high up, where nothing hides it, and listens whether another radar is looking for the jet.'], [['Дължина', 'Length', '260 mm']], [-900, 1900, 1500], 6, W.finAntenna),
    part('navLights', ['Навигационни светлини', 'Navigation lights'], ['Цветно стъкло, стоманено гнездо', 'Coloured glass, steel socket'], ['Червена на лявото крило, зелена на дясното, бяла отзад. По цветовете другите пилоти виждат накъде лети самолетът нощем.', 'Red on the left wing, green on the right, white at the tail. The colours show other pilots at night which way the jet is flying.'], [['Брой', 'Number', '3']], [0, 0, 0], 6, W.navLights),

    // Landing gear.
    ...pair('gearWiring', ['Кабели на десния колесник', 'Right gear wiring'], ['Кабели на левия колесник', 'Left gear wiring'], WIRES, ['Слизат по крака до спирачката. Датчик мери как се върти колелото: започне ли да блокира, спирачката се отпуска за миг. Друг кабел храни фара.', 'Go down the leg to the brake. A sensor measures how the wheel turns: when it starts to lock, the brake lets go for a moment. Another cable feeds the landing light.'], [['Напрежение', 'Voltage', '28 V']], [0, -500, 900], 5, W.gearWiring),
    part('noseGearWiring', ['Кабели на предния колесник', 'Nose gear wiring'], WIRES, ['Носят командата за завиване по земята и сигнала, че колесникът е спуснат и заключен.', 'Carry the command for steering on the ground and the signal that the gear is down and locked.'], [['Напрежение', 'Voltage', '28 V']], [0, -500, 0], 5, W.noseGearWiring),
  ];
}

/** What the button "Electrics" takes off. */
export const ELECTRICS = electricParts().map((p) => p.id).filter((id) => id !== 'frames');
