/** Parts of the engine shown on its own, with what they are, what they do and their figures. */
import type { PartBuildContext, PartDef, PartMeta } from '../../core/types';
import { DESIGN, DRY, N1_MAX, N2_MAX, REHEAT } from '../fighter-jet/cycle';
import { FAN, FAN_BLADES, HPC, TEETH, fanHub, fanTip, hpcHub, hpcTip } from '../fighter-jet/engine';
import { BODIES, bearingPart, bearingSpin, moving, offset, plates, still, vanes } from './build';
import { apart } from './layout';
import { PLATES, THROAT, nozzleFrame, nozzleRing, type SetName } from './nozzle';
import * as X from './outside';
import * as P from './pieces';
import * as W from './wiring';
import { ROWS, VARIABLE, jack, rings, vanesIn } from './vanes';
import type { Piece } from '../fighter-jet/engineLooks';

const L = (bg: string, en: string) => ({ bg, en });
type Pair = [string, string];
type Dim = [string, string, string];
const meta = (name: Pair, material: Pair, func: Pair, dims: Dim[] = []): PartMeta => ({
  name: L(...name),
  material: L(...material),
  func: L(...func),
  dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })),
});

const TITANIUM: Pair = ['Титанова сплав', 'Titanium alloy'];
const STEEL: Pair = ['Високоякостна стомана', 'High-strength steel'];
const HEAT_STEEL: Pair = ['Топлоустойчива стомана', 'Heat-resistant steel'];
const NICKEL: Pair = ['Топлоустойчива никелова сплав', 'Heat-resistant nickel alloy'];
const ALU: Pair = ['Алуминиева сплав', 'Aluminium alloy'];
const MAGNESIUM: Pair = ['Магнезиева сплав', 'Magnesium alloy'];
const BEARING: Pair = ['Лагерна стомана, бронзов сепаратор', 'Bearing steel, bronze cage'];
const PIPE: Pair = ['Неръждаема стомана', 'Stainless steel'];
const UNIT: Pair = ['Алуминиева сплав и стомана', 'Aluminium alloy and steel'];

const f0 = (v: number): string => String(Math.round(v));
const deg = (kelvin: number): string => `${Math.round((kelvin - 273) / 5) * 5} °C`;
const kpa = (pascal: number): string => `${Math.round(pascal / 1e4) * 10} kPa`;
const rpm = (v: number): string => `${Math.round(v / 10) * 10} min⁻¹`;
const mw = (watt: number): string => `${(watt / 1e6).toFixed(1)} MW`;
const st = DRY.st;
/** Speed of the gearbox's main shaft at full thrust, min⁻¹. */
const DRIVE = (N2_MAX * TEETH.spool * TEETH.top) / (TEETH.tower * TEETH.drive);
/** Temperature and pressure after `k` of `n` stages that heat the air equally (assumed), from station a to b. */
function after(a: { t: number; p: number }, b: { t: number; p: number }, k: number, n: number): { t: number; p: number } {
  const t = a.t + ((b.t - a.t) * k) / n;
  return { t, p: a.p * (t / a.t) ** (Math.log(b.p / a.p) / Math.log(b.t / a.t)) };
}

const ids = new Set(BODIES.map((b) => b.id));
function part(id: string, data: PartMeta, order: number, build: PartDef['build'], body?: string, more: Partial<PartDef> = {}): PartDef {
  if (body && !ids.has(body)) throw new Error(`jet-engine: no body ${body}`);
  return { id, meta: data, build, ...(body ? { body } : {}), position: [0, 0, 0], explode: { offset: offset(apart(id), body), order }, ...more };
}
const fixed = (id: string, data: PartMeta, order: number, make: () => Piece, more?: Partial<PartDef>): PartDef => part(id, data, order, (c) => still(c, id, make), undefined, more);
const turning = (id: string, body: string, data: PartMeta, order: number, make: () => Piece): PartDef => part(id, data, order, (c) => still(c, id, make, body), body, { castShadow: false });
const hidden = { castShadow: false };

// Orders of the exploded view: from the outside inwards.
const O = { pipes: 0, units: 1, gearbox: 2, bypass: 3, nozzle: 3, casing: 4, inner: 5, rotor: 6, shaft: 7 };

function fan(): PartDef[] {
  const out: PartDef[] = [
    fixed('noseCone', meta(['Носов обтекател', 'Nose cone'], ['Алуминиева сплав, топлоустойчив емайл', 'Aluminium alloy, heat-resistant enamel'], ['Води въздуха плавно към корена на лопатките. Не се върти: закрепен е за подпорите зад него.', 'Leads the air smoothly to the roots of the blades. It does not turn: it is fixed to the struts behind it.'], [['Диаметър', 'Diameter', '258 mm']]), O.nozzle, X.noseCone),
    fixed('inletFrame', meta(['Входен корпус', 'Inlet frame'], TITANIUM, ['Четирите подпори държат предния лагер в средата на потока. Кухи са и през тях минава горещ въздух, за да не се хваща лед.', 'Its four struts hold the front bearing in the middle of the flow. They are hollow, and hot air runs through them to keep ice off.'], [['Подпори', 'Struts', '4'], ['Вътрешен диаметър', 'Inner diameter', '734 mm']]), O.casing, X.inletFrame),
  ];
  FAN.forEach(([r], i) => {
    const s = after(st['2'], st['13'], i + 1, 4);
    const tip = (Math.PI * 2 * fanTip(r[0]) * N1_MAX) / 6e4;
    out.push(
      turning(
        `fan${i + 1}`,
        'low',
        meta(
          [`Вентилатор ${i + 1}`, `Fan ${i + 1}`],
          ['Титанова сплав, стоманен диск', 'Titanium alloy, steel disc'],
          [
            i ? 'Засмуква въздуха и повишава налягането му още малко. Острите ръбове между дисковете почти опират в лопатките на корпуса и не пускат въздуха назад.' : 'Първите лопатки, които срещат въздуха: дълги, тънки и усукани, защото върхът им се движи много по-бързо от корена.',
            i ? 'Draws the air on and raises its pressure a little more. The sharp rings between the discs run close under the fixed vanes and keep the air from leaking back.' : 'The first blades the air meets: long, thin and twisted, as their tips move much faster than their roots.',
          ],
          [
            ['Лопатки', 'Blades', String(FAN_BLADES[i])],
            ['Дължина на лопатката', 'Blade length', `${f0(fanTip(r[0]) - fanHub(r[0]))} mm`],
            ['Скорост на върха', 'Tip speed', `${f0(tip)} m/s`],
            ['Въздух след стъпалото', 'Air after the stage', `${deg(s.t)}, ${kpa(s.p)}`],
          ],
        ),
        O.rotor,
        () => P.fanStage(i),
      ),
      fixed(
        `fanVanes${i + 1}`,
        meta(
          [`Неподвижни лопатки ${i + 1}`, `Fixed vanes ${i + 1}`],
          TITANIUM,
          ['Не се въртят. Изправят завихрения въздух и превръщат скоростта му в налягане, преди да стигне до следващото стъпало.', 'They do not turn. They straighten the swirling air and turn its speed into pressure before it meets the next stage.'],
          [['Лопатки', 'Vanes', String(30 + 4 * i)]],
        ),
        O.rotor,
        () => P.fanVanes(i),
        hidden,
      ),
    );
  });
  out.push(
    fixed('fanCase', meta(['Корпус на вентилатора', 'Fan casing'], TITANIUM, ['Обхваща четирите стъпала с хлабина от няколко десети от милиметъра и трябва да задържи лопатка, ако се счупи. През отворите с тапи механиците оглеждат лопатките с тънка камера.', 'Encloses the four stages with a gap of a few tenths of a millimetre and must hold a blade that breaks off. Through the plugged ports mechanics inspect the blades with a thin camera.'], [['Вътрешен диаметър отпред', 'Inner diameter in front', '729 mm'], ['Поток въздух', 'Air flow', `${DESIGN.air} kg/s`], ['Степен на сгъстяване', 'Pressure ratio', DRY.fpr.toFixed(2)]]), O.casing, P.fanCase),
    fixed('sensors', meta(['Датчици и измервателни тръбички', 'Probes and measuring tubes'], PIPE, ['Предават налягането от различни места на двигателя към регулаторите. Те разбират по него колко гориво да пуснат.', 'They carry the pressure from different places of the engine to the regulators, which tell from it how much fuel to let through.'], [['Датчици', 'Probes', '6']]), O.pipes, X.sensors, hidden),
    fixed('frame', meta(['Междинен корпус', 'Intermediate frame'], TITANIUM, ['Гръбнакът на двигателя: носи предните лагери и тук въздухът се разделя – част влиза в компресора, останалото минава отвън. През кухите ребра минават валът към агрегатите и тръбите за масло.', 'The backbone of the engine: it carries the front bearings, and here the air divides – part enters the compressor, the rest flows round it. The hollow struts carry the shaft to the accessories and the oil pipes.'], [['Ребра', 'Struts', '8'], ['Степен на двуконтурност', 'Bypass ratio', String(DESIGN.bypass)], ['Въздух през ядрото', 'Air through the core', `${st['3'].m.toFixed(1)} kg/s`], ['Въздух отвън', 'Air round it', `${st['16'].m.toFixed(1)} kg/s`]]), O.inner, P.frame),
  );
  return out;
}

function compressor(): PartDef[] {
  const out = HPC.map(([r], i) => {
    const s = after(st['13'], st['3'], i + 1, 9);
    return turning(
      `stage${i + 1}`,
      'high',
      meta(
        [`Компресор ${i + 1}`, `Compressor ${i + 1}`],
        i < 5 ? TITANIUM : HEAT_STEEL,
        i === 0
          ? ['Първото от деветте стъпала, които сгъстяват въздуха за горивната камера. Дискът му е само пръстен, за да остане място за предния лагер.', 'The first of nine stages that compress the air for the combustion chamber. Its disc is only a ring, which leaves room for the front bearing.']
          : i < 5
            ? ['Лопатките стават по-къси от стъпало към стъпало, защото сгъстеният въздух заема по-малко място.', 'The blades get shorter from stage to stage, as the compressed air takes up less room.']
            : i < 8
              ? ['Тук въздухът вече е толкова горещ, че титанът се заменя със стомана и никелови сплави.', 'Here the air is already so hot that titanium gives way to steel and nickel alloys.']
              : ['Последното стъпало: въздухът е най-плътен и най-горещ преди горенето, затова лопатките са най-къси.', 'The last stage: the air is at its densest and hottest before the burning, so the blades are the shortest.'],
        [
          ['Лопатки', 'Blades', String(31 + 3 * i)],
          ['Дължина на лопатката', 'Blade length', `${f0(hpcTip(r[0]) - hpcHub(r[0]))} mm`],
          ['Въздух след стъпалото', 'Air after the stage', `${deg(s.t)}, ${kpa(s.p)}`],
        ],
      ),
      O.rotor,
      () => P.compressorStage(i),
    );
  });
  const half = (up: boolean): PartDef =>
    fixed(
      up ? 'compressorCaseTop' : 'compressorCaseBottom',
      meta(
        up ? ['Корпус на компресора, горна половина', 'Compressor casing, upper half'] : ['Корпус на компресора, долна половина', 'Compressor casing, lower half'],
        ['Титанова сплав и стомана', 'Titanium alloy and steel'],
        ['Разделен е по дължина, за да се отвори, без да се вади роторът. Неподвижните лопатки между стъпалата са закрепени в него, а през малките отвори отпред минават осите на подвижните.', 'It splits lengthwise so that it opens without taking the rotor out. The fixed vanes between the stages are held in it, and the spindles of the variable ones pass through the small holes in front.'],
        [['Редове неподвижни лопатки', 'Rows of fixed vanes', String(9 - VARIABLE)], ['Лопатки в тази половина', 'Vanes in this half', String(HPC.reduce((a, _, i) => a + (i < VARIABLE ? 0 : vanesIn(i) / 2), 0))]],
      ),
      O.casing,
      () => P.compressorCase(up),
    );
  return [
    ...out,
    half(true),
    half(false),
    part('variableVanes', meta(['Подвижни направляващи лопатки', 'Variable vanes'], TITANIUM, ['Завъртат се около осите си според оборотите, за да посрещат лопатките въздуха под верния ъгъл. Без тях компресорът би „се задавил“ при малки обороти.', 'They turn about their spindles with the speed, so that the blades meet the air at the right angle. Without them the compressor would stall at low speed.'], [['Редове', 'Rows', String(VARIABLE)], ['Лопатки', 'Vanes', ROWS.map((r) => r.n).join(' + ')], ['Завъртане', 'Turn', '28°']]), O.inner, vanes),
    part('vaneRings', meta(['Пръстени на подвижните лопатки', 'Rings of the variable vanes'], TITANIUM, ['Всеки пръстен държи лостчетата на един ред лопатки. Когато пръстенът се завърти малко, всички лопатки в реда се завъртат заедно и еднакво.', 'Each ring holds the levers of one row of vanes. When the ring turns a little, all vanes of the row turn together and equally.'], [['Пръстени', 'Rings', String(VARIABLE)]]), O.inner, (c) => moving(c, 'vaneRings', rings)),
    fixed('vaneJack', meta(['Цилиндър на подвижните лопатки', 'Jack of the variable vanes'], STEEL, ['Горивото под налягане движи буталото му, а то завърта пръстените. Така не е нужна отделна хидравлика.', 'Fuel under pressure moves its piston, and the piston turns the rings. No separate hydraulics are needed.'], [['Редове лопатки, които движи', 'Rows of vanes it moves', String(VARIABLE)]]), O.inner, jack),
  ];
}

function shafts(): PartDef[] {
  const bearing = (id: string, spool: 'low' | 'high', i: number, name: Pair, func: Pair): PartDef =>
    part(id, meta(name, BEARING, func, [['Обороти на вала', 'Shaft speed', `${spool === 'low' ? N1_MAX : N2_MAX} min⁻¹`]]), O.shaft, (c: PartBuildContext) => bearingPart(c, spool, i), spool, { spin: bearingSpin(spool, i), castShadow: false });
  return [
    turning('lowShaft', 'low', meta(['Вал с ниско налягане', 'Low-pressure shaft'], STEEL, ['Минава през кухия вал с високо налягане и носи мощността от задната турбина до вентилатора. Зъбите в предния край предават въртенето.', 'Passes through the hollow high-pressure shaft and carries the power of the rear turbine to the fan. The splines at its front end pass the torque on.'], [['Обороти', 'Speed', `${N1_MAX} min⁻¹`], ['Предавана мощност', 'Power carried', mw(DRY.power.low)], ['Въртящ момент', 'Torque', `${((DRY.power.low / (N1_MAX * Math.PI)) * 30 / 1000).toFixed(1)} kN·m`], ['Дължина', 'Length', '1788 mm'], ['Диаметър', 'Diameter', '90 / 66 mm']]), O.shaft, P.lowShaft),
    turning('highShaft', 'high', meta(['Вал с високо налягане', 'High-pressure shaft'], STEEL, ['Свързва предната турбина с компресора. Кух е, за да мине другият вал през него, а конусното зъбно колело върти агрегатите.', 'Joins the front turbine to the compressor. It is hollow so that the other shaft can pass through it, and its bevel gear drives the accessories.'], [['Обороти', 'Speed', `${N2_MAX} min⁻¹`], ['Предавана мощност', 'Power carried', mw(DRY.power.high)], ['Въртящ момент', 'Torque', `${((DRY.power.high / (N2_MAX * Math.PI)) * 30 / 1000).toFixed(1)} kN·m`], ['Зъби на конусното колело', 'Bevel gear teeth', String(TEETH.spool)]]), O.shaft, P.highShaft),
    bearing('bearingLow1', 'low', 0, ['Преден лагер, ниско налягане', 'Front bearing, low-pressure'], ['Сачмен лагер: държи вала на място и по дължина, срещу тягата на вентилатора.', 'A ball bearing: it also holds the shaft lengthwise, against the pull of the fan.']),
    bearing('bearingFan', 'low', 2, ['Лагер пред вентилатора', 'Bearing in front of the fan'], ['Ролков лагер в носовия обтекател. С него вентилаторът е подпрян от двете си страни.', 'A roller bearing inside the nose cone. With it the fan is held on both sides.']),
    bearing('bearingLow2', 'low', 1, ['Заден лагер, ниско налягане', 'Rear bearing, low-pressure'], ['Ролков лагер: пуска вала да се удължава, когато се нагрее.', 'A roller bearing: it lets the shaft grow longer as it heats up.']),
    bearing('bearingHigh1', 'high', 0, ['Преден лагер, високо налягане', 'Front bearing, high-pressure'], ['Сачмен лагер: държи компресора на място по дължина, за да остане хлабината при лопатките малка.', 'A ball bearing: it holds the compressor lengthwise, so that the gaps at the blades stay small.']),
    bearing('bearingHigh2', 'high', 1, ['Заден лагер, високо налягане', 'Rear bearing, high-pressure'], ['Ролков лагер до най-горещото място в двигателя. Маслото повече го охлажда, отколкото смазва.', 'A roller bearing next to the hottest place in the engine. The oil cools it more than it lubricates it.']),
  ];
}

function hot(): PartDef[] {
  return [
    fixed('combustorCase', meta(['Корпус на горивната камера', 'Combustion chamber casing'], NICKEL, ['Носи цялото налягане на компресора. Пламъкът не го докосва – между него и пламъчната тръба тече по-хладен въздух.', 'Carries the whole pressure of the compressor. The flame never touches it – cooler air flows between it and the liner.'], [['Налягане вътре', 'Pressure inside', kpa(st['3'].p)], ['Въздух от компресора', 'Air from the compressor', deg(st['3'].t)]]), O.casing, P.combustorCase),
    fixed('diffuser', meta(['Вътрешен корпус на камерата', 'Inner casing of the chamber'], NICKEL, ['Затваря камерата откъм вала и забавя въздуха след компресора, за да не угаси пламъка. Отзад носи лагер.', 'Closes the chamber towards the shaft and slows the air after the compressor, so that it does not blow the flame out. At the rear it carries a bearing.'], [['Въздух в камерата', 'Air in the chamber', `${deg(st['3'].t)}, ${kpa(st['3'].p)}`]]), O.inner, P.diffuser),
    fixed('liner', meta(['Пламъчна тръба', 'Combustor liner'], NICKEL, ['Тук гори горивото. През малките отвори влиза тънък слой въздух, който пази стената, а през големите – въздух, който довършва горенето и охлажда газа преди турбината.', 'Here the fuel burns. The small holes let in a thin layer of air that shields the wall, the large ones the air that finishes the burning and cools the gas before the turbine.'], [['Газ на изхода', 'Gas at the outlet', deg(st['4'].t)], ['Завихрители', 'Swirlers', '16'], ['Гориво', 'Fuel', `${DRY.fuel.toFixed(2)} kg/s`]]), O.rotor, P.liner, hidden),
    fixed('fuelNozzles', meta(['Горивни дюзи и пръстен', 'Fuel nozzles and manifold'], PIPE, ['Пръстенът разпределя горивото поравно, а дюзите го разпръскват на фини капки в завихрения въздух.', 'The ring shares the fuel out equally, and the nozzles spray it as a fine mist into the swirling air.'], [['Дюзи', 'Nozzles', '16'], ['Гориво през една дюза', 'Fuel through one nozzle', `${((DRY.fuel / 16) * 1000).toFixed(0)} g/s`]]), O.casing, P.fuelNozzles),
    fixed('igniters', meta(['Запалителни свещи', 'Igniters'], ['Никелова сплав, керамика', 'Nickel alloy, ceramic'], ['Дават искра само при запалване. После пламъкът гори сам.', 'They spark only at the start. After that the flame keeps burning by itself.'], [['Брой', 'Number', '2']]), O.units, P.igniters),
    fixed('highVanes', meta(['Соплови лопатки на първата турбина', 'Guide vanes of the first turbine'], NICKEL, ['Първото, което срещат горещите газове. Насочват ги под остър ъгъл към въртящите се лопатки. През редицата отвори излиза въздух и ги обвива с хладен слой.', 'The first thing the hot gas meets. They turn it at a sharp angle onto the rotating blades. Air flows out of the rows of holes and wraps them in a cool film.'], [['Лопатки', 'Vanes', '28'], ['Газ', 'Gas', deg(st['4'].t)], ['Налягане', 'Pressure', kpa(st['4'].p)]]), O.rotor, P.highVanes, hidden),
    turning('highTurbine', 'high', meta(['Турбина с високо налягане', 'High-pressure turbine'], ['Монокристална никелова сплав', 'Single-crystal nickel alloy'], ['Върти компресора. Всяка лопатка е отлята като един кристал, куха е и се охлажда отвътре, защото газът е по-горещ от точката ѝ на топене.', 'Drives the compressor. Every blade is cast as a single crystal, is hollow and is cooled from inside, as the gas is hotter than its melting point.'], [['Лопатки', 'Blades', '46'], ['Мощност', 'Power', mw(DRY.power.high / 0.99)], ['Мощност на една лопатка', 'Power of one blade', `${f0(DRY.power.high / 0.99 / 46 / 1000)} kW`], ['Обороти', 'Speed', `${N2_MAX} min⁻¹`]]), O.rotor, P.highTurbine),
    fixed('lowVanes', meta(['Соплови лопатки на втората турбина', 'Guide vanes of the second turbine'], NICKEL, ['Насочват газа след първата турбина към втората, която се върти с други обороти.', 'They turn the gas after the first turbine onto the second one, which turns at another speed.'], [['Лопатки', 'Vanes', '32'], ['Газ', 'Gas', deg(st['45'].t)]]), O.rotor, P.lowVanes, hidden),
    turning('lowTurbine', 'low', meta(['Турбина с ниско налягане', 'Low-pressure turbine'], NICKEL, ['Върти вентилатора. Лопатките са по-дълги, защото газът вече се е разширил, и се опират една в друга с пръстен по върховете.', 'Drives the fan. Its blades are longer, as the gas has already expanded, and they lean on one another through a band at their tips.'], [['Лопатки', 'Blades', '50'], ['Мощност', 'Power', mw(DRY.power.low / 0.99)], ['Газ на изхода', 'Gas at the outlet', deg(st['5'].t)]]), O.rotor, P.lowTurbine),
    fixed('turbineCase', meta(['Корпус на турбините', 'Turbine casing'], NICKEL, ['Държи сопловите лопатки. Жълтият пръстен срещу лопатките е от мек материал: ако го докоснат, се износва той, а не те.', 'Holds the guide vanes. The yellow ring opposite the blades is of a soft material: if they touch it, it wears, not they.'], [['Газ на входа', 'Gas at the inlet', `${deg(st['4'].t)}, ${kpa(st['4'].p)}`]]), O.casing, P.turbineCase),
    fixed('rearFrame', meta(['Заден корпус', 'Rear frame'], NICKEL, ['Носи задния лагер. Ребрата изправят газа след турбината.', 'Carries the rear bearing. Its struts straighten the gas after the turbine.'], [['Ребра', 'Struts', '10']]), O.rotor, P.rearFrame),
    fixed('cone', meta(['Изходен конус', 'Exhaust cone'], NICKEL, ['Запълва мястото зад диска на турбината, за да не се завихря газът там.', 'Fills the space behind the turbine disc, so that the gas does not swirl there.'], [['Дължина', 'Length', '240 mm']]), O.rotor, P.cone, hidden),
    fixed('mixer', meta(['Смесител', 'Mixer'], NICKEL, ['Нагънатият лист вкарва хладния въздух от външния контур на „пръсти“ между горещите газове. Така двата потока се смесват бързо и дават малко повече тяга.', 'The folded sheet leads the cool bypass air in “fingers” between the hot gas. So the two streams mix quickly and give a little more thrust.'], [['Гънки', 'Lobes', '14'], ['След смесване', 'After mixing', deg(st['6'].t)]]), O.rotor, P.mixer, hidden),
    fixed('bypassTop', meta(['Външен корпус, горна половина', 'Bypass casing, upper half'], TITANIUM, ['Между него и ядрото минава въздухът, който не влиза в компресора: той охлажда двигателя отвън и гори във форсажа. През отворите минават горивото, свещите и отбраният въздух.', 'Between it and the core flows the air that does not enter the compressor: it cools the engine from outside and burns in the afterburner. Fuel, igniters and bleed air pass through its holes.'], [['Въздух', 'Air', `${st['16'].m.toFixed(1)} kg/s`], ['Диаметър', 'Diameter', '776 mm']]), O.bypass, () => P.bypassCase(true)),
    fixed('bypassBottom', meta(['Външен корпус, долна половина', 'Bypass casing, lower half'], TITANIUM, ['Сваля се, за да се стигне до ядрото, без да се вади двигателят. През петте кръгли капака се оглежда отвътре.', 'Comes off to reach the core without taking the engine out. Through its five round covers the inside is inspected.'], [['Капаци за оглед', 'Inspection covers', '5']]), O.bypass, () => P.bypassCase(false)),
  ];
}

function exhaust(): PartDef[] {
  const extra = REHEAT.fuel - DRY.fuel;
  const plate = (id: string, sets: SetName[], name: Pair, func: Pair, dims: Dim[]): PartDef => part(id, meta(name, NICKEL, func, dims), O.nozzle, (c) => plates(c, sets));
  return [
    fixed('sprayBars', meta(['Горивни пръчки на форсажа', 'Afterburner spray bars'], PIPE, ['Впръскват още гориво след турбината, където в газа е останал кислород. До пръстена е и свещта, която го запалва.', 'They spray more fuel in after the turbine, where the gas still has oxygen left. The igniter that lights it stands beside them.'], [['Пръчки', 'Bars', '16'], ['Гориво за форсажа', 'Afterburner fuel', `${extra.toFixed(2)} kg/s`], ['Спрямо горенето в камерата', 'Against the main chamber', `×${(extra / DRY.fuel).toFixed(1)}`]]), O.casing, P.sprayBars),
    fixed('flameholder', meta(['Стабилизатор на пламъка', 'Flame holder'], NICKEL, ['Зад улеите с V-образно сечение газът се завихря и забавя, затова пламъкът се задържа там, вместо да бъде издухан.', 'Behind its V-shaped gutters the gas swirls and slows down, so the flame holds there instead of being blown out.'], [['Радиални улеи', 'Radial gutters', '12'], ['Разклонения', 'Forks', '24']]), O.rotor, X.flameholder, hidden),
    fixed('afterburnerLiner', meta(['Топлинен екран на форсажа', 'Afterburner liner'], NICKEL, ['Между екрана и корпуса тече хладен въздух, който излиза през отворите и пази стената от пламъка.', 'Cool air flows between it and the casing, leaves through the holes and shields the wall from the flame.'], [['Газ с форсаж', 'Gas with the afterburner', deg(REHEAT.st['7'].t)]]), O.rotor, P.afterburnerLiner, hidden),
    fixed('afterburnerCase', meta(['Корпус на форсажа', 'Afterburner casing'], ['Титанова и никелова сплав', 'Titanium and nickel alloys'], ['Дългата тръба дава на горивото време да изгори, преди газът да стигне соплото.', 'The long pipe gives the fuel time to burn before the gas reaches the nozzle.'], [['Тяга без форсаж', 'Thrust without it', `${(DRY.thrust / 1000).toFixed(0)} kN`], ['Тяга с форсаж', 'Thrust with it', `${(REHEAT.thrust / 1000).toFixed(0)} kN`]]), O.casing, P.afterburnerCase),
    fixed('nozzleFrame', meta(['Цилиндри и носач на соплото', 'Nozzle jacks and support'], ['Стомана и титанова сплав', 'Steel and titanium alloy'], ['Осемте цилиндъра дърпат и бутат пръстена, който движи пластините. На носача са пантите им.', 'Eight jacks pull and push the ring that moves the plates. The support carries their hinges.'], [['Цилиндри', 'Jacks', '8']]), O.casing, nozzleFrame),
    part('nozzleLinks', meta(['Пръстен и лостове на соплото', 'Nozzle ring and links'], STEEL, ['Пръстенът свързва всички пластини, затова те се отварят заедно и отворът остава кръгъл.', 'The ring joins all the plates, so they open together and the outlet stays round.'], [['Лостове', 'Links', String(PLATES)]]), O.nozzle, (c) => {
      const g = moving(c, 'nozzleRing', nozzleRing);
      g.add(plates(c, ['link']));
      return g;
    }),
    plate('nozzleInner', ['innerPlate', 'innerSeal'], ['Вътрешни пластини на соплото', 'Inner nozzle plates'], ['Стесняват потока до гърлото, където газът достига скоростта на звука. Между тях се плъзгат уплътняващи пластини.', 'They narrow the flow down to the throat, where the gas reaches the speed of sound. Sealing plates slide between them.'], [['Пластини', 'Plates', `${PLATES} + ${PLATES}`], ['Гърло без форсаж', 'Throat without the afterburner', `${f0(2 * THROAT.closed)} mm`], ['Гърло с форсаж', 'Throat with it', `${f0(2 * THROAT.open)} mm`]]),
    plate('nozzleExit', ['exitPlate', 'exitSeal'], ['Разширяващи пластини на соплото', 'Exit nozzle plates'], ['След гърлото каналът се разширява и газът става по-бърз от звука.', 'After the throat the passage widens and the gas goes faster than sound.'], [['Пластини', 'Plates', `${PLATES} + ${PLATES}`], ['Скорост на струята без форсаж', 'Jet speed without the afterburner', `${f0(DRY.jet)} m/s`], ['Скорост с форсаж', 'Jet speed with it', `${f0(REHEAT.jet)} m/s`]]),
    plate('nozzleOuter', ['outerPlate', 'outerSeal'], ['Външни пластини на соплото', 'Outer nozzle plates'], ['Закриват механизма и водят въздуха край самолета плавно към струята.', 'They cover the mechanism and lead the air along the aircraft smoothly to the jet.'], [['Пластини', 'Plates', `${PLATES} + ${PLATES}`]]),
    fixed('nozzleShroud', meta(['Кожух на соплото', 'Nozzle shroud'], ['Титанова сплав, посиняла от топлината', 'Titanium alloy, blued by the heat'], ['Закрива цилиндрите. През процепа отпред влиза въздух, който ги охлажда.', 'Covers the jacks. Air that cools them comes in through the gap at its front.'], [['Диаметър', 'Diameter', '880 mm']]), O.pipes, X.nozzleShroud, hidden),
    fixed('nozzleLines', meta(['Хидравлика на соплото', 'Nozzle hydraulics'], PIPE, ['Маслото под налягане влиза от едната или от другата страна на буталата и така отваря или затваря соплото.', 'Oil under pressure enters on one side of the pistons or the other, and so opens the nozzle or closes it.'], [['Захранващи тръби', 'Feed pipes', '4'], ['Маркучи към цилиндрите', 'Hoses to the jacks', '16']]), O.pipes, X.nozzleLines, hidden),
  ];
}

function accessories(): PartDef[] {
  const speed = (z: number): string => rpm((N2_MAX * TEETH.spool * TEETH.top * TEETH.main) / (TEETH.tower * TEETH.drive * z));
  const gears = (id: string, body: string, name: Pair, func: Pair, dims: Dim[], make: () => Piece): PartDef => turning(id, body, meta(name, STEEL, func, dims), O.gearbox, make);
  return [
    gears('towerShaft', 'tower', ['Вертикален вал', 'Tower shaft'], ['Взема въртене от вала с високо налягане и го извежда през кухото ребро до кутията с агрегатите. При запуск работи обратно – стартерът върти двигателя през него.', 'Takes rotation from the high-pressure shaft and leads it out through the hollow strut to the gearbox. At the start it works the other way – the starter turns the engine through it.'], [['Зъби долу', 'Teeth below', `${TEETH.tower}`], ['Зъби горе', 'Teeth above', `${TEETH.top}`], ['Обороти', 'Speed', rpm((N2_MAX * TEETH.spool) / TEETH.tower)]], P.towerShaft),
    gears('driveGear', 'drive', ['Главен вал на агрегатите', 'Main accessory shaft'], ['Конусното колело поема въртенето от вертикалния вал, а правото го предава на генератора и помпите.', 'Its bevel gear takes the rotation from the tower shaft, and the spur gear passes it to the generator and the pumps.'], [['Зъби', 'Teeth', `${TEETH.drive} / ${TEETH.main}`], ['Обороти', 'Speed', speed(TEETH.main)]], P.driveGear),
    gears('generatorGear', 'generator', ['Колело на генератора', 'Generator gear'], ['Върти генератора.', 'Drives the generator.'], [['Зъби', 'Teeth', `${TEETH.generator}`], ['Обороти', 'Speed', speed(TEETH.generator)]], P.generatorGear),
    gears('pumpGear', 'pump', ['Колело на помпите', 'Pump gear'], ['Върти хидравличната помпа отзад и маслената отпред.', 'Drives the hydraulic pump behind it and the oil pump in front.'], [['Зъби', 'Teeth', `${TEETH.pump}`], ['Обороти', 'Speed', speed(TEETH.pump)]], P.pumpGear),
    fixed('gearbox', meta(['Кутия на агрегатите', 'Accessory gearbox'], MAGNESIUM, ['Държи всички агрегати и зъбните колела, които ги въртят. Стои отгоре на двигателя.', 'Holds all the accessories and the gears that drive them. It sits on top of the engine.'], [['Зъби: вал, генератор, помпа', 'Teeth: shaft, generator, pump', `${TEETH.main} / ${TEETH.generator} / ${TEETH.pump}`]]), O.units, P.gearbox),
    fixed('starter', meta(['Стартер', 'Starter'], UNIT, ['Сгъстен въздух върти малка турбина в него. Развърта двигателя, докато горенето започне да го поддържа само.', 'Compressed air turns a small turbine in it. It spins the engine up until the burning keeps it going.'], [['Двигателят работи сам от', 'The engine runs by itself from', '70% N2']]), O.units, P.starter),
    fixed('generator', meta(['Генератор', 'Generator'], UNIT, ['Дава ток на целия самолет. Ребрата по корпуса отвеждат топлината.', 'Supplies the whole aircraft with electricity. The fins on its body carry the heat away.'], [['Обороти при пълна тяга', 'Speed at full thrust', rpm((DRIVE * TEETH.main) / TEETH.generator)]]), O.units, P.generator),
    fixed('hydraulicPump', meta(['Хидравлична помпа', 'Hydraulic pump'], UNIT, ['Създава налягането, с което се движат кормилата и колесникът.', 'Makes the pressure that moves the control surfaces and the landing gear.'], [['Обороти при пълна тяга', 'Speed at full thrust', rpm((DRIVE * TEETH.main) / TEETH.pump)]]), O.units, P.hydraulicPump),
    fixed('fuelPump', meta(['Горивна помпа с регулатор', 'Fuel pump and metering unit'], UNIT, ['Вдига налягането на горивото над това в камерата, а регулаторът отмерва точно колко да мине.', 'Raises the fuel’s pressure above that of the chamber, and the metering unit lets through exactly as much as is needed.'], [['Гориво без форсаж', 'Fuel without the afterburner', `${Math.round((DRY.fuel * 3600) / 10) * 10} kg/h`], ['Гориво с форсаж', 'Fuel with it', `${Math.round((REHEAT.fuel * 3600) / 10) * 10} kg/h`]]), O.units, P.fuelPump),
    fixed('fuelRegulator', meta(['Главен горивен регулатор', 'Main fuel regulator'], ALU, ['Отмерва горивото за камерата според лоста на пилота, оборотите и налягането. Работи с бутала, пружини и клапани, затова продължава и без ток.', 'Meters the fuel for the chamber by the pilot’s lever, the speed and the pressure. It works with pistons, springs and valves, so it goes on without electricity.'], [['Гориво при пълна тяга', 'Fuel at full thrust', `${Math.round((DRY.fuel * 3600) / 10) * 10} kg/h`]]), O.units, X.fuelRegulator),
    fixed('reheatRegulator', meta(['Регулатор на форсажа', 'Afterburner regulator'], ALU, ['Пуска горивото за форсажа постепенно, пръстен след пръстен, за да не удари пламъкът назад към вентилатора.', 'Lets in the afterburner’s fuel step by step, ring after ring, so that the flame does not send a shock back to the fan.'], [['Гориво само за форсажа', 'Fuel for the afterburner alone', `${Math.round(((REHEAT.fuel - DRY.fuel) * 3600) / 100) * 100} kg/h`]]), O.units, X.reheatRegulator),
    fixed('breather', meta(['Обезвъздушител', 'Breather'], ALU, ['Върти сместа от въздух и маслена мъгла. Маслото се отделя по стената и се връща, а чистият въздух излиза през тръбата.', 'Spins the mix of air and oil mist. The oil gathers on the wall and goes back, and the clean air leaves through the pipe.'], [['Обороти при пълна тяга', 'Speed at full thrust', rpm((DRIVE * TEETH.main) / TEETH.generator)]]), O.units, X.breather),
    fixed('oilPump', meta(['Маслена помпа', 'Oil pump'], UNIT, ['Праща масло към лагерите и зъбните колела и го изсмуква обратно, за да не се събира в двигателя.', 'Sends oil to the bearings and gears and draws it back, so that it does not gather in the engine.'], [['Обороти при пълна тяга', 'Speed at full thrust', rpm((DRIVE * TEETH.main) / TEETH.pump)]]), O.units, P.oilPump),
    fixed('oilTank', meta(['Маслен резервоар', 'Oil tank'], ALU, ['Извит е, за да прилегне към двигателя. През бялото прозорче се вижда нивото.', 'Curved to lie close to the engine. The white sight glass shows the level.'], [['Дължина', 'Length', '340 mm']]), O.units, P.oilTank),
    fixed('oilCooler', meta(['Маслен охладител и филтър', 'Oil cooler and filter'], ALU, ['Горивото охлажда маслото, а то затопля горивото. Филтърът до него задържа стружките.', 'The fuel cools the oil, and the oil warms the fuel. The filter beside it catches metal particles.'], [['Дължина на охладителя', 'Length of the cooler', '316 mm']]), O.units, P.oilCooler),
    fixed('controlUnit', meta(['Електронно управление', 'Electronic control unit'], ['Алуминиева кутия с електроника', 'Aluminium box with electronics'], ['Мозъкът на двигателя: следи оборотите, температурите и наляганията и определя горивото, подвижните лопатки и соплото.', 'The brain of the engine: it watches the speeds, temperatures and pressures and sets the fuel, the variable vanes and the nozzle.'], [['Дължина', 'Length', '300 mm']]), O.units, P.controlUnit),
    fixed('ignition', meta(['Запалителен блок', 'Ignition unit'], ['Алуминиева кутия, кабели', 'Aluminium box, cables'], ['Прави високото напрежение за двете свещи.', 'Makes the high voltage for the two igniters.'], [['Свещи', 'Igniters', '2']]), O.pipes, P.ignition),
    fixed('fuelPipes', meta(['Горивни тръби', 'Fuel lines'], PIPE, ['Водят горивото към камерата, към форсажа и към цилиндъра на подвижните лопатки.', 'They lead the fuel to the chamber, to the afterburner and to the jack of the variable vanes.'], [['Линии', 'Lines', '3']]), O.pipes, P.fuelPipes),
    fixed('reheatPipes', meta(['Тръби на форсажа', 'Afterburner fuel pipes'], PIPE, ['Осем успоредни тръби водят горивото от регулатора до трите пръстена около форсажната камера.', 'Eight pipes side by side lead the fuel from the regulator to the three rings round the afterburner.'], [['Тръби', 'Pipes', '8'], ['Пръстени', 'Rings', '3']]), O.pipes, X.reheatPipes, hidden),
    fixed('antiIcePipe', meta(['Тръба срещу обледеняване', 'Anti-ice pipe'], ['Стомана с бяла топлоизолация', 'Steel with white insulation'], ['Води горещ въздух от компресора до подпорите отпред. Лед, откъснал се оттам, би повредил лопатките.', 'Leads hot air from the compressor to the struts at the front. Ice breaking off there would damage the blades.'], [['Диаметър с изолацията', 'Diameter with insulation', '26 mm']]), O.pipes, X.antiIcePipe, hidden),
    fixed('oilPipes', meta(['Маслени тръби', 'Oil lines'], PIPE, ['Свързват резервоара, помпата, филтъра и охладителя в затворен кръг.', 'They join the tank, the pump, the filter and the cooler in a closed loop.'], [['Линии', 'Lines', '3']]), O.pipes, P.oilPipes),
    fixed('bleedPipe', meta(['Тръба за отбран въздух', 'Bleed air pipe'], NICKEL, ['Взема горещ сгъстен въздух от компресора за кабината, срещу леда и за запуск на другия двигател.', 'Takes hot compressed air from the compressor for the cockpit, against ice and to start the other engine.'], [['Външен диаметър', 'Outer diameter', '30 mm']]), O.pipes, P.bleedPipe),
    fixed('mounts', meta(['Окачване на двигателя', 'Engine mounts'], STEEL, ['Предават тягата и тежестта на двигателя към тялото на самолета.', 'They pass the thrust and the weight of the engine to the airframe.'], [['Тяга с форсаж', 'Thrust with the afterburner', `${(REHEAT.thrust / 1000).toFixed(0)} kN`]]), O.pipes, X.mounts),
  ];
}
const WIRES: Pair = ['Медни проводници в термоустойчива обвивка', 'Copper wires in heat-resistant sleeves'];
const PROBE: Pair = ['Неръждаема стомана, керамика', 'Stainless steel, ceramic'];
const BOX: Pair = ['Алуминиева кутия с електроника', 'Aluminium box with electronics'];
/** The electrical system. */
function electrics(): PartDef[] {
  const loom = (id: string, name: Pair, func: Pair, dims: Dim[], make: () => Piece): PartDef => fixed(id, meta(name, WIRES, func, dims), O.pipes, make, hidden);
  const unit = (id: string, name: Pair, material: Pair, func: Pair, dims: Dim[], make: () => Piece): PartDef => fixed(id, meta(name, material, func, dims), O.units, make, hidden);
  return [
    loom('harness', ['Десен кабелен сноп', 'Right wiring loom'], ['Излиза от електронното управление и стига до соплото. По пътя се разклонява към регулатора, клапаните, запалването и датчика за пламък.', 'Leaves the electronic control unit and runs back to the nozzle. On its way it branches off to the regulator, the valves, the ignition and the flame detector.'], [['Проводници в снопа', 'Wires in the loom', '7']], W.harness),
    loom('harnessLeft', ['Ляв кабелен сноп', 'Left wiring loom'], ['Събира данните от лявата страна. Под маслената тръба проводниците лягат един до друг, защото мястото е малко.', 'Gathers the data from the left side. Under the oil pipe the wires lie side by side, as there is little room.'], [['Проводници в снопа', 'Wires in the loom', '5']], W.harnessLeft),
    loom('harnessFront', ['Преден кабелен пръстен', 'Front wiring loom'], ['Обикаля корпуса на вентилатора отдолу и свързва двете електронни кутии с датчиците отпред.', 'Runs round the fan casing from below and joins the two electronic boxes to the sensors at the front.'], [['Проводници в снопа', 'Wires in the loom', '4']], W.harnessFront),
    loom('powerCables', ['Силови кабели', 'Power cables'], ['Носят трифазния ток от генератора през клемореда до самолета. Пръстените около тях мерят тока.', 'Carry the three-phase current from the generator through the terminal block to the aircraft. The rings round them measure the current.'], [['Фази', 'Phases', '3'], ['Дебелина с обвивката', 'Thickness with the sleeve', '12 mm']], W.powerCables),
    unit('engineMonitor', ['Блок за следене', 'Monitoring unit'], BOX, ['Записва вибрации, температури и часове работа. По тях механиците разбират навреме, че лагер или лопатка се износва.', 'Records vibrations, temperatures and running hours. They tell the mechanics in time that a bearing or a blade is wearing out.'], [['Дължина', 'Length', '230 mm']], W.engineMonitor),
    unit('junctionBox', ['Разпределителна кутия', 'Junction box'], ['Алуминиева сплав', 'Aluminium alloy'], ['Тук един сноп се разделя на няколко. Повреден клон се сменя, без да се сваля цялото окабеляване.', 'Here one loom divides into several. A damaged branch is replaced without taking off all the wiring.'], [['Куплунги', 'Plugs', '5'], ['Дължина', 'Length', '220 mm']], W.junctionBox),
    unit('terminalBlock', ['Клеморед на генератора', 'Generator terminal block'], ['Изолационна пластмаса, месинг', 'Insulating plastic, brass'], ['Свързва кабелите на генератора с тези към самолета. Преградите не позволяват искра между фазите.', 'Joins the generator’s cables to those that lead to the aircraft. The walls keep a spark from jumping between the phases.'], [['Клеми', 'Terminals', '3']], W.terminalBlock),
    unit('aircraftPanel', ['Панел за връзка със самолета', 'Aircraft connection panel'], ['Алуминиева сплав, месинг', 'Aluminium alloy, brass'], ['Събира на едно място всички електрически връзки, за да се разкачи двигателят бързо. Червените капачки ги пазят от прах, докато е свален.', 'Gathers all electrical connections in one place, so that the engine is disconnected quickly. Red caps keep dust out while it is off the aircraft.'], [['Куплунги', 'Sockets', '6']], W.aircraftPanel),
    unit('solenoids', ['Електромагнитни клапани', 'Solenoid valves'], ['Алуминиев блок, медни намотки', 'Aluminium block, copper coils'], ['Токът в намотката дърпа стоманена сърцевина и клапанът се отваря. Така слаб сигнал управлява въздух и масло под налягане.', 'The current in a coil pulls a steel core and the valve opens. So a weak signal controls air and oil under pressure.'], [['Клапани', 'Valves', '3']], W.solenoids),
    unit('fuelMeter', ['Разходомер за горивото', 'Fuel flow meter'], ALU, ['Горивото върти малка турбина в тръбата, а намотка брои оборотите ѝ.', 'The fuel turns a small turbine in the pipe, and a coil counts its turns.'], [['Дължина', 'Length', '59 mm']], W.fuelMeter),
    unit('speedSensors', ['Датчици за обороти', 'Speed sensors'], PROBE, ['Всеки брои зъбите, които минават пред магнита му. Ако валът се завърти твърде бързо, управлението спира горивото.', 'Each counts the teeth that pass its magnet. If a shaft turns too fast, the control unit cuts the fuel.'], [['Датчици', 'Sensors', '2']], W.speedSensors),
    unit('shakeSensors', ['Датчици за вибрации', 'Vibration sensors'], PROBE, ['Кристал вътре дава напрежение, когато го разклатят. Ново трептене издава повредена лопатка или лагер.', 'A crystal inside gives a voltage when it is shaken. A new vibration gives away a damaged blade or bearing.'], [['Датчици', 'Sensors', '2']], W.shakeSensors),
    unit('gasThermometers', ['Датчици за температурата на газа', 'Gas temperature sensors'], ['Никелова сплав, керамика', 'Nickel alloy, ceramic'], ['Два различни метала, заварени в една точка, дават напрежение според топлината. Десетте точки по кръга издават и запушена горивна дюза.', 'Two different metals welded at a point give a voltage that follows the heat. Ten points round the circle also give away a blocked fuel nozzle.'], [['Точки на измерване', 'Measuring points', '10']], W.gasThermometers),
    unit('flameDetector', ['Датчик за пламък', 'Flame detector'], ['Стомана, кварцово стъкло', 'Steel, quartz glass'], ['Вижда ултравиолетовата светлина на пламъка във форсажа. Ако той не се запали, горивото спира веднага.', 'Sees the ultraviolet light of the flame in the afterburner. If that does not light, the fuel is cut at once.'], [['Дължина', 'Length', '58 mm']], W.flameDetector),
    unit('nozzleSensors', ['Датчици за отвора на соплото', 'Nozzle position sensors'], ['Стомана, медни намотки', 'Steel, copper coils'], ['Прът се движи с пръстена на соплото вътре в намотка. По сигнала управлението знае колко е отворено.', 'A rod moves with the nozzle’s ring inside a coil. Its signal tells the control unit how far the nozzle is open.'], [['Датчици', 'Sensors', '2']], W.nozzleSensors),
    unit('fireWire', ['Сигнализатор за пожар', 'Fire detector'], ['Стоманена тръбичка с чувствителна сърцевина', 'Steel tube with a sensitive core'], ['Съпротивлението на сърцевината пада, ако някъде по дължината ѝ стане твърде горещо. Тогава в кабината светва тревога.', 'The resistance of its core drops if any place along it gets too hot. A warning then lights up in the cockpit.'], [['Дължина', 'Length', '2 m']], W.fireWire),
  ];
}

export const makeParts = (): PartDef[] => [...fan(), ...compressor(), ...shafts(), ...hot(), ...exhaust(), ...accessories(), ...electrics()];
const PIPES = ['fuelPipes', 'reheatPipes', 'oilPipes', 'bleedPipe', 'antiIcePipe', 'sensors', 'nozzleLines', 'mounts'];
export const CASINGS = ['bypassTop', 'bypassBottom', 'fanCase', 'compressorCaseTop', 'compressorCaseBottom', 'combustorCase', 'turbineCase', 'afterburnerCase', 'nozzleShroud', 'nozzleOuter'];
export const OUTSIDE = [...PIPES, 'gearbox', 'starter', 'generator', 'hydraulicPump', 'fuelPump', 'fuelRegulator', 'reheatRegulator', 'breather', 'oilPump', 'oilTank', 'oilCooler'];
export const ELECTRICS = ['controlUnit', 'ignition', 'igniters', ...electrics().map((p) => p.id)];
