/**
 * Parts of the suspension of a left front wheel, drawn where they stand (x outwards, y up, z forwards; the wheel's seat
 * at x = 0). The hub and the disc turn with the wheel; everything else is moved by the motions (motion.ts).
 *
 * Intended contacts: every bush on its bolt, every ball in its cup, every bolt in its hole and under its head; the
 * spring on its two seats; the wheel bearing's balls on their tracks.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { plus, sub, unit } from '../../core/engineering/wishbones';
import { surfaces } from './glb';
import { flexible } from './hoses';
import { surface } from './look';
import { DISC, HUB, POINTS as P, SPRING } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
type Build = (ctx: PartBuildContext) => THREE.Object3D;

/** The named groups of the file as they stand; `not`: surfaces left out. */
function group(m: PartBuildContext['materials'], ...ids: string[]): THREE.Group {
  const g = new THREE.Group();
  for (const id of ids) for (const [name, geo] of surfaces(id)) g.add(new THREE.Mesh(geo, surface(m, id, name)));
  return g;
}
const baked = (...ids: string[]): Build => ({ materials: m }) => group(m, ...ids);
/** The same for a part that turns with the wheel: its body's axis is z. */
const turning = (...ids: string[]): Build => ({ materials: m }) => {
  const g = group(m, ...ids);
  g.rotation.y = -Math.PI / 2;
  return new THREE.Group().add(g);
};
/** Line of the coil-over from its lower eye. */
export const COIL_DIR = unit(sub(P.damperTop, P.damperLow));
export const coilAt = (s: number): Vec3 => plus(P.damperLow, COIL_DIR, s);

/** The spring stands in a frame whose y runs along the coil-over, so that it can be squeezed by a scale. */
const spring: Build = ({ materials: m }) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...COIL_DIR));
  const back = new THREE.Matrix4().compose(new THREE.Vector3(...coilAt(SPRING.s0)), q, new THREE.Vector3(1, 1, 1)).invert();
  const inner = new THREE.Group();
  inner.name = 'squeeze';
  for (const [name, geo] of surfaces('spring')) {
    const g = geo.clone().applyMatrix4(back);
    g.userData = { smooth: true };
    inner.add(new THREE.Mesh(g, surface(m, 'spring', name)));
  }
  inner.quaternion.copy(q);
  inner.position.set(...coilAt(SPRING.s0));
  return new THREE.Group().add(inner);
};
/** The bellows are stretched along x from their end on the rack's housing. */
export const BELLOWS = { x: -476, length: 102 };
const bellows: Build = ({ materials: m }) => {
  const inner = new THREE.Group();
  inner.name = 'stretch';
  for (const [name, geo] of surfaces('bellows')) {
    const g = geo.clone().translate(-BELLOWS.x, 0, 0);
    g.userData = { smooth: true };
    inner.add(new THREE.Mesh(g, surface(m, 'bellows', name)));
  }
  inner.position.x = BELLOWS.x;
  return new THREE.Group().add(inner);
};
/** The lines: a piece that goes with the knuckle, a piece that bends, and the bracket on the body. */
const hose: Build = ({ materials: m }) => {
  const on = new THREE.Group();
  on.name = 'knuckleSide';
  const g = new THREE.Group();
  for (const [name, geo] of surfaces('lines')) (name === 'bracket' ? g : on).add(new THREE.Mesh(geo, surface(m, 'lines', name)));
  return g.add(on, flexible(surface(m, 'lines', 'rubber')));
};

const STEEL = L('Стомана', 'Steel');
const FORGED = L('Кована алуминиева сплав 6082-T6', 'Forged aluminium alloy 6082-T6');
const BOLT = L('Стомана 10.9, поцинкована', 'Steel 10.9, zinc-plated');
const d = (bg: string, en: string, value: string): PartMeta['dims'][number] => ({ label: L(bg, en), value });

interface Row {
  id: string;
  build: Build;
  name: LText;
  label?: LText;
  material: LText;
  func: LText;
  dims: PartMeta['dims'];
  explode: [Vec3, number];
  body?: string;
  fixed?: boolean;
}
const rows: Row[] = [
  {
    id: 'subframe', build: baked('subframe'), fixed: true,
    name: L('Подрамник', 'Front subframe'), label: L('Подрамник', 'Subframe'),
    material: L('Пресована и заварена стоманена ламарина', 'Pressed and welded sheet steel'),
    func: L('Носи долния носач, кормилната рейка и стабилизиращата щанга. Закрепва се с болтове отдолу за каросерията. Напречните греди продължават към другото колело; тук са отрязани.', 'Carries the lower arm, the steering rack and the anti-roll bar. It is bolted to the body from below. Its cross members go on to the other wheel; here they are cut off.'),
    dims: [], explode: [[0, 0, 0], 0],
  },
  {
    id: 'rail', build: baked('rail', 'bodyBolts'), fixed: true,
    name: L('Надлъжна греда на каросерията', 'Chassis rail of the body'), label: L('Греда', 'Rail'),
    material: L('Стоманена ламарина, точкова заварка', 'Sheet steel, spot-welded'),
    func: L('Част от каросерията. Отдолу държи подрамника, отстрани – гнездото на амортисьора. Отпред за плочата се закрепва бронята. Задният край е отрязан.', 'A part of the body. It holds the subframe below and the shock tower at its side. The bumper is fixed to the plate in front. The rear end is cut off.'),
    dims: [d('Профил', 'Section', '72 × 98 mm')], explode: [[0, 0, 0], 0],
  },
  {
    id: 'tower', build: baked('tower'), fixed: true,
    name: L('Гнездо на амортисьора', 'Shock tower'), label: L('Гнездо', 'Shock tower'),
    material: L('Лята алуминиева сплав', 'Cast aluminium alloy'),
    func: L('Тънка отливка с ребра, занитена за гредата. Отгоре държи амортисьора, отстрани – горния носач, и предава силите им на каросерията.', 'A thin ribbed casting riveted to the rail. It holds the shock absorber at the top and the upper arm at its side, and passes their forces to the body.'),
    dims: [d('Стена', 'Wall', '6 mm')], explode: [[0, 0, 0], 0],
  },
  {
    id: 'lowerArm', build: baked('lowerArm', 'lowerBushes'),
    name: L('Долен носач', 'Lower arm'), material: FORGED,
    func: L('Води долния край на шенкела и носи амортисьора с пружината. Люлее се около две гумено-метални втулки.', 'Guides the lower end of the knuckle and carries the shock absorber with the spring. It swings about two rubber bushes.'),
    dims: [d('Дължина до шарнира', 'Length to the ball joint', '368 mm'), d('Между втулките', 'Between the bushes', '280 mm')], explode: [[-60, -170, 0], 4],
  },
  {
    id: 'lowerBolts', build: baked('lowerBolts'),
    name: L('Болтове на долния носач', 'Bolts of the lower arm'), label: L('Болтове М12', 'M12 bolts'), material: BOLT,
    func: L('Държат втулките на долния носач. Затягат се при натоварена кола, за да не се усуче гумата.', 'Hold the bushes of the lower arm. They are tightened with the car on its wheels, so that the rubber is not left twisted.'),
    dims: [d('Резба', 'Thread', 'M12 × 1,5')], explode: [[-60, -170, 170], 3],
  },
  {
    id: 'lowerBallJoint', build: baked('lowerBallJoint'),
    name: L('Долен шарнир', 'Lower ball joint'), material: L('Закалена стомана, пластмасова черупка, гумен маншон', 'Hardened steel, plastic cup, rubber boot'),
    func: L('Сферична става: позволява на шенкела едновременно да се движи нагоре-надолу и да завива. Носи тежестта на колата.', 'A ball-and-socket joint: it lets the knuckle go up and down and steer at the same time. It carries the weight of the car.'),
    dims: [d('Сфера', 'Ball', 'ø26 mm')], explode: [[-20, -90, 0], 3],
  },
  {
    id: 'upperArm', build: baked('upperArm', 'upperBushes'),
    name: L('Горен носач', 'Upper arm'), material: FORGED,
    func: L('Води горния край на шенкела. По-къс е от долния, затова при свиване колелото се накланя навътре и гумата стъпва по-добре в завой.', 'Guides the upper end of the knuckle. It is shorter than the lower one, so the wheel leans inwards as the suspension is compressed and the tyre stands better in a bend.'),
    dims: [d('Дължина до шарнира', 'Length to the ball joint', '265 mm'), d('Между втулките', 'Between the bushes', '230 mm')], explode: [[-40, 150, 0], 4],
  },
  {
    id: 'upperBolts', build: baked('upperBolts'),
    name: L('Болтове на горния носач', 'Bolts of the upper arm'), label: L('Болтове М10', 'M10 bolts'), material: BOLT,
    func: L('Държат втулките на горния носач към гнездото на амортисьора.', 'Hold the bushes of the upper arm to the shock tower.'),
    dims: [d('Резба', 'Thread', 'M10 × 1,25')], explode: [[-40, 150, 170], 3],
  },
  {
    id: 'upperBallJoint', build: baked('upperBallJoint'),
    name: L('Горен шарнир', 'Upper ball joint'), material: L('Закалена стомана, пластмасова черупка, гумен маншон', 'Hardened steel, plastic cup, rubber boot'),
    func: L('Горната точка на оста, около която завива колелото.', 'The upper point of the axis about which the wheel is steered.'),
    dims: [d('Сфера', 'Ball', 'ø22 mm')], explode: [[-10, 70, 0], 3],
  },
  {
    id: 'knuckle', build: baked('knuckle'),
    name: L('Шенкел', 'Steering knuckle'), material: FORGED,
    func: L('Свързва двата носача, лагера на колелото, спирачния апарат и кормилната щанга. Високата извита шийка минава над гумата.', 'Joins both arms, the wheel bearing, the brake calliper and the track rod. Its tall curved neck passes over the tyre.'),
    dims: [d('Между шарнирите', 'Between the ball joints', '523 mm'), d('Маса', 'Mass', '2,1 kg')], explode: [[80, 0, 0], 2],
  },
  {
    id: 'knucklePins', build: baked('knucklePins'),
    name: L('Стягащи болтове на шенкела', 'Pinch bolts of the knuckle'), label: L('Стягащи болтове', 'Pinch bolts'), material: BOLT,
    func: L('Стягат разрязаните гнезда около шийките на шарнирите. Болтът минава през канал в шийката, затова тя не може да излезе.', 'Close the split seats round the studs of the ball joints. The bolt passes through a groove in the stud, so the stud cannot slip out.'),
    dims: [d('Резба', 'Thread', 'M10 / M8')], explode: [[80, 0, 90], 2],
  },
  {
    id: 'bearing', build: baked('bearing'),
    name: L('Лагер на колелото', 'Wheel bearing'), material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
    func: L('Двуреден сачмен лагер с фланец. Носи колелото и поема силите в завой. Закрепен е за шенкела с четири болта.', 'A double-row ball bearing with a flange. It carries the wheel and takes the forces in a bend. Four bolts fix it to the knuckle.'),
    dims: [d('Гнездо', 'Seat', 'ø86 mm'), d('Сачми', 'Balls', '2 × 15')], explode: [[150, 0, 0], 2],
  },
  {
    id: 'hub', build: turning('hub'), body: 'wheel',
    name: L('Главина', 'Hub'), material: L('Кована стомана', 'Forged steel'),
    func: L('Върти се в лагера. На петте шпилки се закрепват спирачният диск и колелото.', 'Turns in the bearing. The brake disc and the wheel are held on its five studs.'),
    dims: [d('Шпилки', 'Studs', `5 × M12, ø${String(HUB.studPcd).replace('.', ',')} mm`)], explode: [[0, 0, 230], 1],
  },
  {
    id: 'disc', build: turning('disc', 'discScrew'), body: 'wheel',
    name: L('Спирачен диск', 'Brake disc'), material: L('Сив чугун', 'Grey cast iron'),
    func: L('Двоен диск с канали между двете плочи: при въртене те изтласкват въздух навън и охлаждат диска.', 'A double disc with channels between the two plates: as it turns they throw air outwards and cool it.'),
    dims: [d('Диаметър', 'Diameter', `ø${2 * DISC.r} mm`), d('Дебелина', 'Thickness', `${DISC.x1 - DISC.x0} mm`)], explode: [[0, 0, 330], 0],
  },
  {
    id: 'caliper', build: baked('caliper', 'pistons', 'caliperFittings'),
    name: L('Спирачен апарат', 'Brake calliper'), material: L('Алуминиева сплав, хромирани бутала', 'Aluminium alloy, chromed pistons'),
    func: L('Четири бутала, по две от всяка страна, притискат накладките към диска.', 'Four pistons, two on each side, press the pads against the disc.'),
    dims: [d('Бутала', 'Pistons', '4 × ø38 mm')], explode: [[40, 0, -190], 0],
  },
  {
    id: 'pads', build: baked('pads'),
    name: L('Накладки', 'Brake pads'), material: L('Фрикционна маса върху стоманена плоча', 'Friction compound on a steel plate'),
    func: L('Трият се в диска и превръщат движението в топлина. Сменят се отгоре, без да се сваля апаратът.', 'Rub on the disc and turn motion into heat. They come out from behind without taking the calliper off.'),
    dims: [d('Нова накладка', 'New pad', '10,7 mm')], explode: [[40, 0, -290], 0],
  },
  {
    id: 'caliperBolts', build: baked('caliperBolts'),
    name: L('Болтове на апарата', 'Calliper bolts'), material: BOLT,
    func: L('Предават цялата спирачна сила от апарата на шенкела.', 'Pass the whole braking force from the calliper to the knuckle.'),
    dims: [d('Резба', 'Thread', '2 × M11')], explode: [[40, 0, -360], 0],
  },
  {
    id: 'damper', build: baked('damper'),
    name: L('Амортисьор', 'Shock absorber'), material: L('Стоманена тръба, анодиран алуминий', 'Steel tube, anodised aluminium'),
    func: L('Маслото в него минава през тесни отвори и гаси люлеенето на пружината. Гайките по резбата вдигат или свалят колата.', 'The oil in it passes through narrow holes and stops the spring from bouncing. The nuts on its thread raise or lower the car.'),
    dims: [d('Тръба', 'Tube', 'ø52 mm'), d('Ход', 'Stroke', '145 mm')], explode: [[-150, 60, 0], 3],
  },
  {
    id: 'spring', build: spring,
    name: L('Пружина', 'Coil spring'), material: L('Пружинна стомана 54SiCr6, боядисана', 'Spring steel 54SiCr6, painted'),
    func: L('Носи тежестта на колата и позволява на колелото да се движи по неравностите.', 'Carries the weight of the car and lets the wheel follow the bumps.'),
    dims: [d('Тел', 'Wire', `ø${SPRING.d} mm`), d('Среден диаметър', 'Mean diameter', `ø${SPRING.D} mm`), d('Работни навивки', 'Active coils', String(SPRING.turns).replace('.', ','))], explode: [[-190, 150, 0], 3],
  },
  {
    id: 'damperRod', build: baked('damperRod'),
    name: L('Бутален прът с буфер', 'Piston rod with bump stop'), label: L('Бутален прът', 'Piston rod'), material: L('Хромирана стомана, полиуретан', 'Chromed steel, polyurethane'),
    func: L('Прътът се движи в амортисьора. Жълтият буфер спира меко движението, когато пружината се свие докрай.', 'The rod slides in the shock absorber. The yellow bump stop ends the travel softly when the spring is fully compressed.'),
    dims: [d('Прът', 'Rod', 'ø22 mm')], explode: [[-210, 240, 0], 3],
  },
  {
    id: 'topMount', build: baked('topMount'),
    name: L('Горен тампон', 'Top mount'), material: L('Стомана и гума', 'Steel and rubber'),
    func: L('Закрепва амортисьора за каросерията и спира вибрациите.', 'Fixes the shock absorber to the body and stops vibration.'),
    dims: [d('Болтове', 'Studs', '3 × M8')], explode: [[-230, 330, 0], 3],
  },
  {
    id: 'damperBolt', build: baked('damperBolt'),
    name: L('Долен болт на амортисьора', 'Lower bolt of the shock absorber'), label: L('Болт М14', 'M14 bolt'), material: BOLT,
    func: L('Свързва амортисьора с долния носач.', 'Joins the shock absorber to the lower arm.'),
    dims: [d('Резба', 'Thread', 'M14 × 1,5')], explode: [[-60, -170, 210], 3],
  },
  {
    id: 'tieRod', build: baked('tieRod'),
    name: L('Кормилна щанга', 'Track rod'), material: STEEL,
    func: L('Предава движението на рейката към шенкела. С резбата се настройва сходимостта на колелата.', 'Passes the movement of the rack to the knuckle. Its thread sets the toe of the wheels.'),
    dims: [d('Дължина', 'Length', '356 mm'), d('Прът', 'Rod', 'ø15 mm')], explode: [[20, 0, 170], 2],
  },
  {
    id: 'rackBar', build: baked('rackBar'),
    name: L('Кормилна рейка', 'Steering rack'), material: L('Закалена стомана', 'Hardened steel'),
    func: L('Зъбен прът, който воланът мести наляво и надясно.', 'A toothed bar that the steering wheel moves to the left and right.'),
    dims: [d('Прът', 'Bar', 'ø25 mm')], explode: [[0, 0, 170], 2],
  },
  {
    id: 'rack', build: baked('rack'),
    name: L('Корпус на рейката', 'Rack housing'), material: L('Алуминиева сплав', 'Aluminium alloy'),
    func: L('Води рейката. Показан е само левият му край.', 'Guides the rack. Only its left end is shown.'),
    dims: [], explode: [[0, 0, 230], 2],
  },
  {
    id: 'bellows', build: bellows,
    name: L('Маншон на рейката', 'Rack bellows'), material: L('Гума', 'Rubber'),
    func: L('Пази рейката и вътрешния шарнир от вода и прах. Скъсан маншон се сменя веднага.', 'Keeps water and dust away from the rack and the inner joint. A torn one is replaced at once.'),
    dims: [], explode: [[60, 0, 230], 2],
  },
  {
    id: 'antiRollBar', build: baked('antiRollBar'),
    name: L('Стабилизираща щанга', 'Anti-roll bar'), material: L('Пружинна стомана', 'Spring steel'),
    func: L('Свързва лявото и дясното колело. В завой се усуква и не дава на колата да се наклони много.', 'Joins the left and right wheels. In a bend it is twisted and keeps the car from leaning over.'),
    dims: [d('Диаметър', 'Diameter', 'ø23 mm')], explode: [[0, 0, -190], 1],
  },
  {
    id: 'barClamp', build: baked('barClamp'),
    name: L('Скоба с тампон', 'Clamp with rubber bush'), material: L('Стомана и гума', 'Steel and rubber'),
    func: L('Държи щангата към подрамника, а тя може да се усуква в гумата.', 'Holds the bar to the subframe, while the bar can twist in the rubber.'),
    dims: [], explode: [[0, 90, -190], 0],
  },
  {
    id: 'dropLink', build: baked('dropLink'),
    name: L('Биалета', 'Drop link'), material: L('Стомана, гумени маншони', 'Steel, rubber boots'),
    func: L('Къса щанга с два шарнира между долния носач и стабилизиращата щанга.', 'A short rod with two ball joints between the lower arm and the anti-roll bar.'),
    dims: [d('Дължина', 'Length', '135 mm')], explode: [[80, 0, -190], 1],
  },
  {
    id: 'hose', build: hose,
    name: L('Спирачен маркуч и кабел на датчика', 'Brake hose and sensor cable'), label: L('Спирачен маркуч', 'Brake hose'), material: L('Подсилена гума', 'Reinforced rubber'),
    func: L('Маркучът води спирачната течност до апарата и се огъва с колелото. До него върви кабелът на датчика за скоростта на колелото.', 'The hose takes the brake fluid to the calliper and bends with the wheel. Next to it runs the cable of the wheel speed sensor.'),
    dims: [], explode: [[0, 90, -190], 0],
  },
];

export const makeParts = (): PartDef[] =>
  rows.map((r) => ({
    id: r.id,
    meta: { name: r.name, label: r.label, material: r.material, func: r.func, dims: r.dims },
    build: r.build,
    body: r.body,
    fixed: r.fixed,
    position: [0, 0, 0],
    explode: { offset: r.explode[0], order: r.explode[1] },
  }));
