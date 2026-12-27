/** Parts of the cockpit shown alone: cut out of the source model (glb.ts), with the cushions, harness, pedals and rear cover built. */
import * as THREE from 'three';
import type { PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { PEDAL_AXLE, harness, pads, pedal, pedalAxle } from '../fighter-jet/cockpit';
import { rearDeck } from '../fighter-jet/deck';
import { mesher, type Piece } from '../fighter-jet/engineLooks';
import type { V3 } from '../fighter-jet/engineShapes';
import { REAR_DECK } from '../fighter-jet/parts';
import { cabin } from './glb';
import { ORIGIN, S, scene } from './params';
import { bulkheads } from './section';

const L = (bg: string, en: string) => ({ bg, en });
type Pair = [string, string];
const sc = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];

const meshes = mesher(S, new Set(['rearDeck']));
/** Meshes of shapes given in the jet's frame, moved so that `at` is at the group's own origin. */
const built = (c: PartBuildContext, name: string, make: () => Piece, at: V3 = ORIGIN): THREE.Mesh[] =>
  meshes(c, name, () => {
    const piece = make();
    for (const g of Object.values(piece).flat()) g.translate(-at[0], -at[1], -at[2]);
    return piece;
  });

function part(id: string, name: Pair, material: Pair, func: Pair, dims: [string, string, string][], offset: V3, order: number, more: Partial<PartDef> = {}): PartDef {
  const meta: PartMeta = { name: L(...name), material: L(...material), func: L(...func), dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })) };
  return { id, meta, build: (c) => cabin.part(id, c), position: [0, 0, 0], explode: { offset: sc(...offset), order }, ...more };
}
/** Sizes along, up and across, measured on the model. */
const size = (long: number, high: number, wide: number): [string, string, string][] => [['Дължина × височина × ширина', 'Length × height × width', `${long} × ${high} × ${wide} mm`]];

const ALU: Pair = ['Алуминиева сплав', 'Aluminium alloy'];
const INSTRUMENT: Pair = ['Алуминиева сплав, стъкло', 'Aluminium alloy, glass'];
const SWITCHES: Pair = ['Алуминиева сплав, пластмаса', 'Aluminium alloy, plastic'];

/** Names of the groups that the motion "controls" turns (motion.ts). */
export const PEDALS = { R: 'pedalR', L: 'pedalL' } as const;

export function makeParts(): PartDef[] {
  return [
    { ...part('skin', ['Обшивка на носа', 'Skin of the nose'], ['Алуминиева сплав', 'Aluminium alloy'], ['Парче от тялото на самолета около кабината, затворено с прегради там, където е отрязано за показа. В самолета продължава напред към радара и назад към крилата.', 'A piece of the fuselage round the cockpit, closed with bulkheads where it is cut for the show. In the jet it goes on to the radar in front and to the wings behind.'], [['Дължина на парчето', 'Length of the piece', '2490 mm']], [0, -1500, 0], 6, { fixed: true }), build: (c) => cabin.part('skin', c).add(...built(c, 'bulkheads', bulkheads)) },
    part('tub', ['Вана на кабината', 'Cockpit tub'], ALU, ['Херметична кутия, в която седи пилотът. Държи въздуха вътре, когато отвън той е твърде рядък за дишане, а таблото и страничните пултове са закрепени за нея.', 'The sealed box the pilot sits in. It keeps the air in when that outside is too thin to breathe, and it carries the panel and the side consoles.'], [['Ширина между пултовете', 'Width between the consoles', '≈ 460 mm']], [0, -500, 0], 5),
    part('canopy', ['Подвижен капак', 'Canopy'], ['Акрилно стъкло в метална рамка', 'Acrylic glass in a metal frame'], ['Отваря се нагоре и назад, за да влезе пилотът. При катапултиране излита пръв, за да освободи пътя на креслото.', 'Opens upwards and backwards to let the pilot in. In an ejection it flies off first and clears the way for the seat.'], size(1604, 516, 956), [-500, 1500, 0], 1),
    part('windscreen', ['Предно стъкло', 'Windscreen'], ['Многослойно стъкло в метална рамка', 'Laminated glass in a metal frame'], ['Неподвижно и по-дебело от капака: трябва да издържи удар от птица при висока скорост.', 'Fixed, and thicker than the canopy: it has to stand a bird strike at high speed.'], size(1002, 513, 935), [1100, 900, 0], 1),
    { ...part('rearDeck', ['', ''], ALU, ['', ''], [], [-1100, 500, 0], 2), meta: REAR_DECK, build: (c) => new THREE.Group().add(...built(c, 'rearDeck', () => rearDeck(true))) },
    part('headrest', ['Облегалка за главата', 'Headrest'], ['Алуминиева сплав, кожа', 'Aluminium alloy, leather'], ['Кутията зад нея пази спасителния парашут. При катапултиране ремъците притеглят раменете назад, а главата опира тук, за да понесе ускорението.', 'The box behind it holds the parachute. In an ejection the straps pull the shoulders back and the head rests here to bear the acceleration.'], size(287, 265, 388), [-300, 1500, 0], 3),
    part('booms', ['Стабилизиращи пръти', 'Stabilising booms'], ['Стоманени телескопични тръби', 'Telescopic steel tubes'], ['Щом креслото излезе в потока, се разтягат назад и развяват малки парашути в краищата си. Те не му дават да се премята, преди да се отвори главният.', 'As soon as the seat is out in the airflow they extend backwards and trail small parachutes at their ends. These keep it from tumbling before the main one opens.'], size(350, 153, 570), [-300, 1150, 0], 3),
    part('seat', ['Катапултно кресло', 'Ejection seat'], ['Алуминиева сплав, стомана', 'Aluminium alloy, steel'], ['Плъзга се нагоре по релси зад него. Барутен заряд го изстрелва от кабината, а ракетен двигател под седалката го вдига достатъчно високо и от земята, при нулева скорост.', 'It slides up on rails behind it. A cartridge shoots it out of the cockpit, and a rocket under the pan lifts it high enough even from the ground at zero speed.'], size(800, 1100, 575), [-300, 700, 0], 4),
    { ...part('cushions', ['Възглавници', 'Cushions'], ['Плат върху твърда пяна', 'Cloth over firm foam'], ['Твърди са нарочно: мека възглавница би се свила при катапултиране и креслото би ударило пилота отдолу.', 'They are firm on purpose: a soft cushion would squash in an ejection, and the seat would hit the pilot from below.'], [['Дебелина', 'Thickness', '34 mm']], [150, 900, 0], 3), build: (c) => new THREE.Group().add(...built(c, 'cushions', pads)) },
    { ...part('harness', ['Ремъци с катарама', 'Harness with its buckle'], ['Полиестерна лента, стоманена катарама', 'Polyester webbing, steel buckle'], ['Два ремъка за раменете и два за кръста се събират в една катарама. Едно завъртане ги пуска всичките наведнъж.', 'Two shoulder straps and two lap straps meet in one buckle. One turn lets them all go at once.'], [['Ширина на ремъка', 'Width of a strap', '44 mm']], [350, 1000, 0], 2), build: (c) => new THREE.Group().add(...built(c, 'harness', harness)) },
    part('handles', ['Ръкохватки за катапултиране', 'Ejection handles'], ['Стомана, червен гумиран плат', 'Steel, red rubberised cloth'], ['Пилотът ги дърпа нагоре с двете ръце. Останалото става само: ремъците се стягат, капакът излита и креслото тръгва.', 'The pilot pulls them up with both hands. The rest happens by itself: the straps tighten, the canopy flies off and the seat goes.'], size(88, 348, 110), [500, 800, 0], 2),
    part('stick', ['Лост за управление', 'Control stick'], ['Алуминиева сплав, пластмаса', 'Aluminium alloy, plastic'], ['Напред и назад движи стабилизаторите и носа, наляво и надясно – елероните и наклона. Бутоните са на ръкохватката, за да не се пуска лостът.', 'Forward and back it moves the stabilisers and the nose, left and right the ailerons and the roll. The buttons are on the grip, so that the hand never leaves it.'], size(164, 450, 115), [300, 500, 0], 3),
    part('throttle', ['Лост за газта', 'Throttle'], SWITCHES, ['Върви напред-назад по релсата до лявата ръка: напред е повече тяга, а след упор в края се включва форсажът.', 'Runs along the rail at the left hand: forward means more thrust, and past a stop at the end the afterburner lights.'], [['Дължина на релсата', 'Length of the rail', '330 mm']], [0, 500, -500], 2),
    {
      ...part('pedals', ['Педали', 'Pedals'], ['Стомана, гума', 'Steel, rubber'], ['Свързани са: когато единият отива напред, другият се връща. Движат кормилата за посока, а на земята завиват предния колесник.', 'They are linked: as one goes forward, the other comes back. They move the rudders, and on the ground they steer the nose gear.'], [['Разстояние между педалите', 'Between the pedals', '300 mm']], [600, -300, 0], 3),
      build: (c) => {
        const at: V3 = [PEDAL_AXLE[0], PEDAL_AXLE[1], 0];
        const side = (s: number, name: string): THREE.Group => {
          const g = new THREE.Group().add(...built(c, name, () => pedal(s), at));
          g.name = name;
          g.position.set(...scene(at));
          return g;
        };
        return new THREE.Group().add(...built(c, 'pedals', pedalAxle), side(1, PEDALS.R), side(-1, PEDALS.L));
      },
    },
    part('instruments', ['Прибори на таблото', 'Panel instruments'], INSTRUMENT, ['Отляво и в средата са приборите за полета: скорост, височина, хоризонт, курс. Отдясно са тези за двигателите: обороти, температура на газа, гориво.', 'On the left and in the middle are the flight instruments: speed, height, horizon, heading. On the right are those of the engines: speed, gas temperature, fuel.'], [['Най-голям прибор', 'Largest instrument', 'Ø 142 mm']], [900, 300, 0], 3),
    part('display', ['Екран', 'Display'], INSTRUMENT, ['Показва картината от радара и от оптичния датчик в носа.', 'Shows the picture of the radar and of the optical sensor in the nose.'], size(125, 169, 280), [900, 600, 500], 2),
    part('sight', ['Прицелна глава', 'Head-up display'], ['Стъкло, алуминиева сплав', 'Glass, aluminium alloy'], ['Лещата хвърля светещи знаци върху двете наклонени стъкла. Те изглеждат безкрайно далеч, затова пилотът ги вижда ясно, докато гледа навън.', 'The lens throws glowing symbols onto the two slanted glasses. They seem to be infinitely far away, so the pilot sees them sharply while looking outside.'], size(532, 560, 248), [800, 1100, 0], 2),
    part('leftConsole', ['Ляв пулт', 'Left console'], SWITCHES, ['Ключове и бутони до ръката на лоста за газта: пускане на двигателите, осветление, радио.', 'Switches and buttons at the throttle hand: engine start, lights, radio.'], size(584, 603, 295), [0, 200, -900], 3),
    part('rightConsole', ['Десен пулт', 'Right console'], SWITCHES, ['Редове предпазители и ключове за електричеството, навигацията и климатика на кабината.', 'Rows of breakers and switches for the electrics, the navigation and the cockpit air.'], size(618, 500, 207), [0, 200, 900], 3),
  ];
}
/** What the buttons take off. */
export const CANOPY = ['canopy', 'windscreen'];
export const SEAT = ['seat', 'headrest', 'booms', 'cushions', 'harness', 'handles'];
