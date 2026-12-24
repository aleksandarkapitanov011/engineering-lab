/** Parts of the fighter jet, cut out of the 3D model (glb.ts). The wheels turn on their bodies; everything else stands. */
import type { PartBuildContext, PartDef, PartMeta, Vec3 } from '../../core/types';
import { jetPart } from './glb';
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

/** A part and its mirror image: the right one's data, with „Дясно / Ляво“ put before the name. */
function pair(id: string, genus: 'm' | 'f' | 'n' | 'p', name: Pair, material: Pair, func: Pair, offset: [number, number, number], order: number, dims: Dim[] = [], more: Partial<PartDef> = {}): PartDef[] {
  const side = { m: ['Десен', 'Ляв'], f: ['Дясна', 'Лява'], n: ['Дясно', 'Ляво'], p: ['Десни', 'Леви'] }[genus];
  return (['R', 'L'] as const).map((s, i) =>
    part(`${id}${s}`, meta([`${side[i]} ${name[0]}`, `${i ? 'Left' : 'Right'} ${name[1]}`], material, func, dims), [offset[0], offset[1], i ? -offset[2] : offset[2]], order, more),
  );
}

/** A wheel: on its body, in the body's frame (its axis points to the left, see jetPart). */
const wheel = (id: string, body: string, axle: { x: number; y: number; z: number }, data: PartMeta, offset: [number, number, number], order: number): PartDef => ({
  id,
  body,
  meta: data,
  build: (c) => jetPart(id, c, axle),
  position: [0, 0, 0],
  explode: { offset: sc(-offset[0], offset[1], -offset[2]), order },
});
const WHEEL: [Pair, Pair] = [
  ['Лята алуминиева джанта, гума за високо налягане, спирачен пакет', 'Cast aluminium rim, high-pressure tyre, brake pack'],
  ['Носи около половината от самолета и го спира: дисковете на спирачката са вътре в джантата. При кацане гумата се завърта от 0 до скоростта на самолета за част от секундата.', 'Carries about half of the jet and stops it: the brake discs are inside the rim. At touch-down the tyre spins up from 0 to the jet’s speed in a fraction of a second.'],
];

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
      { fixed: true },
    ),
    part('canopy', meta(['Подвижен капак на кабината', 'Canopy'], ['Акрилно стъкло в метална рамка', 'Acrylic glass in a metal frame'], ['Отваря се нагоре и назад, за да влезе пилотът. В полет е заключен и уплътнен, защото в кабината се поддържа по-високо налягане от това навън. При катапултиране се отхвърля пръв.', 'Opens up and back to let the pilot in. In flight it is locked and sealed, as the cockpit is kept at a higher pressure than the air outside. In an ejection it is thrown off first.']), [-300, 1900, 0], 1),
    part('windscreen', meta(['Предно стъкло', 'Windscreen'], ['Многослойно стъкло', 'Laminated glass'], ['Поема насрещния поток и удар от птица. Стъклото е по-дебело от капака зад него и остава на мястото си, когато капакът се отваря.', 'Takes the oncoming air and a bird strike. It is thicker than the canopy behind it and stays in place when the canopy opens.']), [900, 1500, 0], 1),
    part('sensor', meta(['Оптичен датчик', 'Optical sensor'], ['Стъкло и алуминиева сплав', 'Glass and aluminium alloy'], ['Гледа напред през прозрачна сфера и намира топли тела, без самият той да излъчва нищо.', 'Looks ahead through a clear ball and finds warm bodies without sending anything out itself.']), [1700, 900, 0], 1),
    part('seat', meta(['Катапултно кресло', 'Ejection seat'], ['Алуминиева сплав, ремъци, възглавница', 'Aluminium alloy, straps, cushion'], ['Държи пилота в полет, а при авария го изстрелва нагоре с ракетен двигател, стабилизира се и отваря парашута.', 'Holds the pilot in flight; in an emergency a rocket fires it upwards, it steadies itself and opens the parachute.']), [0, 1300, 0], 2),
    part('sight', meta(['Прицелна глава', 'Head-up display'], ['Стъкло, алуминиева сплав', 'Glass, aluminium alloy'], ['Показва скоростта, височината и хоризонта върху прозрачно стъкло пред пилота, за да не сваля поглед към таблото.', 'Shows speed, height and horizon on a clear glass in front of the pilot, who need not look down at the panel.']), [700, 1000, 0], 2),
    part('cockpit', meta(['Кабина', 'Cockpit'], ['Алуминиева сплав, прибори', 'Aluminium alloy, instruments'], ['Херметична вана с таблото, лоста, педалите и лостовете за газта. Оттук тръгват командите към кормилата и двигателите.', 'A pressurised tub with the panel, the stick, the pedals and the throttles. The commands to the control surfaces and the engines start here.']), [0, 700, 0], 3, { fixed: true }),
    ...pair('wing', 'n', ['крило', 'wing'], ALU, ['Дава подемната сила: въздухът над него тече по-бързо и налягането там е по-ниско, отколкото отдолу. Стреловидно е, за да дойде ударната вълна по-късно, при по-висока скорост. Вътре е резервоар.', 'Gives the lift: the air above it runs faster and its pressure is lower than below. It is swept back so that the shock wave comes later, at a higher speed. There is a fuel tank inside.'], [0, 0, 2200], 4, [['Разпереност на самолета', 'Span of the jet', m(SPAN)]], { fixed: true }),
    ...pair('slat', 'm', ['предкрилник', 'slat'], ALU, ['Излиза напред и надолу при ниска скорост и голям ъгъл. Така потокът не се откъсва от крилото и самолетът излита и каца по-бавно.', 'Moves forward and down at low speed and high angle. The flow then stays on the wing, and the jet can take off and land more slowly.'], [900, 0, 2900], 3),
    ...pair('flap', 'f', ['задкрилка', 'flap'], ALU, ['Спуска се при излитане и кацане: крилото става по-извито и дава повече подемна сила при ниска скорост, но и повече съпротивление.', 'Goes down for take-off and landing: the wing becomes more curved and gives more lift at low speed, and more drag too.'], [-1100, 0, 2200], 3),
    ...pair('aileron', 'm', ['елерон', 'aileron'], ALU, ['Елероните се движат обратно един на друг: едното крило дава повече подемна сила, другото по-малко, и самолетът се накланя.', 'The two ailerons move in opposite ways: one wing gives more lift, the other less, and the jet rolls.'], [-1100, 0, 3000], 3),
    ...pair('stab', 'm', ['стабилизатор', 'stabiliser'], COMPOSITE, ['Върти се цял около вала си. Двата заедно вдигат или свалят носа, а в различни посоки помагат на елероните при накланяне.', 'Turns as a whole about its shaft. The two together raise or lower the nose; moved in opposite ways they help the ailerons to roll.'], [-1500, 0, 1500], 4),
    ...pair('fin', 'm', ['кил', 'fin'], COMPOSITE, ['Държи носа срещу потока, както перата държат стрелата. Два са, защото при голям ъгъл тялото закрива потока към един-единствен кил в средата.', 'Keeps the nose into the flow, as feathers keep an arrow straight. There are two because at a high angle the body would hide a single one in the middle from the flow.'], [-600, 1600, 300], 4, [['Височина на самолета', 'Height of the jet', m(HEIGHT)]], { fixed: true }),
    ...pair('rudder', 'n', ['кормило за посока', 'rudder'], COMPOSITE, ['Завърта носа наляво или надясно. Пилотът го движи с педалите, най-вече при кацане със страничен вятър.', 'Turns the nose left or right. The pilot moves it with the pedals, mostly when landing in a cross-wind.'], [-1500, 1600, 300], 3),
    ...pair('intake', 'm', ['въздухозаборник', 'intake'], ALU, ['Забавя въздуха, преди да стигне до двигателя: вентилаторът иска скорост под тази на звука, дори когато самолетът лети по-бързо. Скосеният вход създава поредица от слаби ударни вълни вместо една силна.', 'Slows the air down before it reaches the engine: the fan needs it below the speed of sound even when the jet flies faster. The slanted mouth makes a row of weak shock waves instead of one strong one.'], [300, -1500, 500], 5, [['Между осите на двигателите', 'Between the engines’ axes', m(2 * ENGINE_Z)]], { fixed: true }),
    ...pair('fan', 'm', ['вентилатор – първо стъпало', 'fan – first stage'], ['Титанова сплав', 'Titanium alloy'], ['Първите лопатки, които срещат въздуха. Засмукват го и го сгъстяват към следващите стъпала на компресора.', 'The first blades the air meets. They draw it in and squeeze it towards the next stages of the compressor.'], [2600, -1500, 500], 6, [], { fixed: true }),
    ...pair('nozzle', 'n', ['сопло', 'nozzle'], ['Титанова и никелова сплав', 'Titanium and nickel alloy'], ['Ускорява горещите газове назад и така дава тягата. Пластините се разтварят и свиват: при форсаж отворът трябва да е по-голям, защото газовете са по-горещи и заемат повече място.', 'Speeds the hot gases up backwards, and that gives the thrust. Its plates open and close: with the afterburner on the opening has to be larger, as the gases are hotter and take up more room.'], [-2600, -300, 500], 5, [], { fixed: true }),
    part('noseBay', meta(['Ниша на предния колесник', 'Nose gear bay'], ALU, ['Тук се прибира предният колесник. По стените минават тръбите на хидравликата и кабелите.', 'The nose gear folds in here. Hydraulic pipes and cables run along its walls.']), [600, -500, 0], 7, { fixed: true }),
    ...pair('bay', 'f', ['ниша на колесника', 'gear bay'], ALU, ['Тук се прибира основният колесник. Нишата трябва да е здрава, защото е изрязана точно там, където крилото предава силите си на тялото.', 'The main gear folds in here. The bay has to be strong: it is cut out just where the wing passes its forces to the body.'], [300, -700, 900], 7, [], { fixed: true }),
    part('noseDoors', meta(['Врати на предния колесник', 'Nose gear doors'], ALU, ['Затварят нишата, когато колесникът е прибран, за да е гладко тялото.', 'Close the bay when the gear is up, so that the body is smooth.']), [500, -1100, 0], 2),
    ...pair('mainDoor', 'p', ['врати на колесника', 'gear doors'], ALU, ['Затварят нишата в полет. Едната е закрепена за крака и се движи с него.', 'Close the bay in flight. One is fixed to the leg and moves with it.'], [300, -900, 1500], 2),
    part('lights', meta(['Фарове за кацане', 'Landing lights'], ['Стъкло, алуминиева сплав', 'Glass, aluminium alloy'], ['Светят напред към пистата при нощно кацане и рулиране. Прибират се заедно с колесника.', 'Shine ahead onto the runway in a night landing and when taxiing. They fold away with the landing gear.']), [900, -900, 0], 2),
    part('noseLeg', meta(['Преден крак на колесника', 'Nose leg'], STEEL, ['Носи малка част от тежестта и завива самолета по земята. Вътре има амортисьор с газ и масло.', 'Carries a small part of the weight and steers the jet on the ground. Inside is a shock strut with gas and oil.']), [600, -900, 0], 3, { fixed: true }),
    ...pair('mainLeg', 'm', ['основен крак на колесника', 'main leg'], STEEL, ['Поема удара при кацане: маслото минава през тесен отвор и превръща енергията в топлина, а газът връща крака нагоре. Наклоненият прът го държи да не се сгъне.', 'Takes the shock of landing: oil is pressed through a narrow hole and turns the energy into heat, and gas pushes the leg back. The slanting brace keeps it from folding.'], [0, -900, 700], 3, [], { fixed: true }),
    wheel('noseWheels', 'noseWheels', NOSE_AXLE, meta(['Предни колела', 'Nose wheels'], ['Лята алуминиева джанта, гума за високо налягане', 'Cast aluminium rim, high-pressure tyre'], ['Две колела на обща ос. Завиват с крака и водят самолета по пистата.', 'Two wheels on one axle. They turn with the leg and guide the jet along the runway.'], [['Радиус', 'Radius', `${R_NOSE} mm`]]), [900, -1300, 0], 1),
    wheel('wheelR', 'wheelR', MAIN_AXLE, meta(['Дясно основно колело', 'Right main wheel'], ...WHEEL, [['Радиус', 'Radius', `${R_MAIN} mm`]]), [0, -1000, 1600], 1),
    wheel('wheelL', 'wheelL', { ...MAIN_AXLE, z: -MAIN_AXLE.z }, meta(['Ляво основно колело', 'Left main wheel'], ...WHEEL, [['Радиус', 'Radius', `${R_MAIN} mm`]]), [0, -1000, -1600], 1),
  ];
}

/** What the button "Skin" takes off. */
export const SKIN = ['fuselage', 'intakeR', 'intakeL', 'wingR', 'wingL', 'slatR', 'slatL', 'flapR', 'flapL', 'aileronR', 'aileronL', 'finR', 'finL', 'rudderR', 'rudderL', 'stabR', 'stabL'];
export const GEAR_DOORS = ['noseDoors', 'mainDoorR', 'mainDoorL'];
