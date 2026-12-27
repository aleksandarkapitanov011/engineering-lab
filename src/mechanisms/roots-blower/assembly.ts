/**
 * Assembly of the supercharger. The casing stands ready with its rear plate, rear bearings and seals. The two rotors go
 * in from the front, the front plate closes the chamber, then seals, bearings and timing gears; the gears are set so
 * that the lobes never touch. The input shaft, the cover and the snout follow, the pulley, and at last the inlet side.
 * The seal in the snout can be forgotten: the supercharger still runs, but its gear oil goes out along the shaft.
 */
import type { AssemblyDef, AssemblyStep, LText, ToolChoice } from '../../core/types';
import { GAP, INPUT, PULLEY, ROTOR } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });
const bgNum = (v: number): string => String(v).replace('.', ',');

const ROTOR_MOUNT: ToolChoice[] = [
  ok(
    L('Зацепен с другия и завъртан, докато влиза', 'Meshed with the other one and turned as it goes in'),
    L(`Правилно. Гърбиците са усукани на ${Math.round((ROTOR.twist * 180) / Math.PI)}°, затова вторият ротор влиза с въртене, като винт.`, `Right. The lobes are twisted by ${Math.round((ROTOR.twist * 180) / Math.PI)}°, so the second rotor goes in turning, like a screw.`),
  ),
  bad(
    L('Избутан направо с дървен чук', 'Pushed straight in with a mallet'),
    L('Усуканите гърбици се опират в другия ротор и се издраскват. Всяка драскотина е път за изтичане на въздух.', 'The twisted lobes run into the other rotor and get scored. Every score is a way for the air to leak back.'),
  ),
];

const BEARING_MOUNT: ToolChoice[] = [
  ok(
    L('Втулка, която натиска двата пръстена едновременно', 'A sleeve that presses on both rings at once'),
    L('Правилно. Лагерът влиза и на вала, и в отвора; силата не минава през сачмите.', 'Right. The bearing goes onto the shaft and into its bore at once; no force passes through the balls.'),
  ),
  bad(
    L('Чук по външния пръстен', 'A hammer on the outer ring'),
    L('Силата минава през сачмите и ги отпечатва в пистата. Лагерът шуми още от първия ден.', 'The force goes through the balls and prints them into the race. The bearing is noisy from the first day.'),
  ),
];

const TIMING_MOUNT: ToolChoice[] = [
  ok(
    L('С луфтомер между гърбиците, после гайката', 'With feeler gauges between the lobes, then the nut'),
    L(`Правилно. Колелото се завърта на вала, докато хлабината от двете страни на гърбиците стане еднаква – около ${bgNum(GAP)} mm.`, `Right. The gear is turned on its shaft until the gap on both sides of the lobes is the same – about ${GAP} mm.`),
  ),
  bad(
    L('Както дойде, после гайката', 'As it comes, then the nut'),
    L('Гърбиците ще се ударят още на първия оборот: зъбните колела ги държат разделени, а не самите ротори.', 'The lobes will hit each other in the first turn: it is the gears that keep them apart, not the rotors themselves.'),
  ),
];

const COVER_MOUNT: ToolChoice[] = [
  ok(
    L('Чисти чела, тънък слой уплътнител, после масло', 'Clean faces, a thin film of sealant, then oil'),
    L('Правилно. Зъбните колела работят в собствено масло; без него издържат минути.', 'Right. The gears run in oil of their own; without it they last minutes.'),
  ),
  bad(
    L('На сухо, маслото – „по-късно“', 'Dry, the oil “later”'),
    L('Забравеното масло е най-честата причина за спрял компресор: зъбите прегряват, а роторите се разместват и се удрят.', 'Forgotten oil is the commonest cause of a seized supercharger: the teeth overheat, the rotors go out of time and collide.'),
  ),
];

const PULLEY_MOUNT: ToolChoice[] = [
  ok(
    L('Шестте винта на кръст, с динамометричен ключ', 'The six screws crosswise, with a torque wrench'),
    L(`Правилно. Шайбата с ${PULLEY.z} зъба ляга равно и ремъкът върви в средата ѝ.`, `Right. The ${PULLEY.z}-tooth pulley sits flat and the belt runs in its middle.`),
  ),
  bad(
    L('Затягане поред, с ударен гайковерт', 'One after another, with an impact driver'),
    L('Шайбата се накланя и бие, ремъкът се качва към единия край и се разрошва.', 'The pulley tilts and wobbles, the belt climbs to one side and frays.'),
  ),
];

const step = (partId: string, requires: string[], hint: LText, removeHint?: LText, more: Partial<AssemblyStep> = {}): AssemblyStep => ({ partId, requires, hint, ...(removeHint ? { removeHint } : {}), ...more });

/** The steps that are the same on both rotors. */
function rotorEnd(id: 'Drive' | 'Driven'): AssemblyStep[] {
  return [
    step(`sealFront${id}`, ['frontPlate'], L('Уплътнението влиза в предната плоча, пред лагера.', 'The seal goes into the front plate, before the bearing.'), L('Лагерът е пред него – първо свалете лагера.', 'The bearing is in front of it – take the bearing off first.')),
    step(`bearingFront${id}`, [`sealFront${id}`], L('Първо поставете уплътнението: после лагерът го закрива.', 'Fit the seal first: the bearing covers it afterwards.'), L('Зъбното колело го притиска – първо свалете колелото.', 'The gear holds it – take the gear off first.'), id === 'Drive' ? { mount: BEARING_MOUNT } : {}),
  ];
}

export const assembly: AssemblyDef = {
  parTimeSec: 150,
  steps: [
    step('rotorDrive', ['casing'], L('Роторът влиза отпред, в задния си лагер.', 'The rotor goes in from the front, into its rear bearing.'), L('Предната плоча го държи – първо я свалете.', 'The front plate holds it – take it off first.')),
    step('rotorDriven', ['rotorDrive'], L('Водещият ротор е пръв, водимият се зацепва с него.', 'The drive rotor comes first, the driven one meshes with it.'), L('Предната плоча го държи – първо я свалете.', 'The front plate holds it – take it off first.'), { mount: ROTOR_MOUNT }),
    step('frontPlate', ['rotorDrive', 'rotorDriven'], L('Плочата затваря камерата – роторите трябва да са вътре.', 'The plate closes the chamber – the rotors must be inside.'), L('Лагерите и уплътненията са в нея – първо свалете тях.', 'The seals and the bearings are in it – take them off first.')),
    ...rotorEnd('Drive'),
    ...rotorEnd('Driven'),
    step('gearDrive', ['bearingFrontDrive'], L('Зъбното колело опира в лагера – първо лагера.', 'The gear rests against the bearing – the bearing first.'), L('Входящият вал е зацепен с него с трите си щифта.', 'The input shaft holds on to it with its three pins.')),
    step('gearDriven', ['bearingFrontDriven', 'gearDrive'], L('Второто колело се нагласява спрямо първото – първо поставете него.', 'The second gear is timed to the first – fit that one first.'), L('Капакът го закрива – първо свалете капака.', 'The cover hides it – take the cover off first.'), { mount: TIMING_MOUNT }),
    step('inputShaft', ['gearDrive'], L(`Трите щифта ø${INPUT.pinD} влизат в зъбното колело – първо поставете него.`, `Its three ø${INPUT.pinD} pins go into the gear – fit the gear first.`), L('Фланецът на вала е под капака – първо свалете капака.', 'The flange of the shaft is under the cover – take the cover off first.')),
    step('gearCover', ['gearDriven', 'inputShaft'], L('Капакът затваря двете колела и фланеца на вала – първо поставете тях.', 'The cover closes over both gears and the flange of the shaft – fit those first.'), L('Болтовете и носачът са върху него.', 'The bolts and the snout are on it.'), { mount: COVER_MOUNT }),
    step('boltsFront', ['gearCover'], L('Болтовете стягат капака и плочата заедно – първо поставете капака.', 'The bolts clamp the cover and the plate together – fit the cover first.')),
    step('bearingSnout1', ['gearCover'], L('Лагерът се надява на вала пред капака.', 'The bearing goes onto the shaft in front of the cover.'), L('Втулката е пред него – първо свалете нея.', 'The spacer is in front of it – take that off first.')),
    step('spacer', ['bearingSnout1'], L('Втулката опира в задния лагер – първо поставете него.', 'The spacer rests against the rear bearing – fit that first.'), L('Носачът я закрива – първо свалете него.', 'The snout covers it – take that off first.')),
    step('snout', ['spacer', 'boltsFront'], L('Носачът се плъзга върху лагера и втулката, а капакът вече трябва да е затегнат.', 'The snout slides over the bearing and the spacer, and the cover must already be bolted down.'), L('Предният лагер е в него – първо свалете лагера.', 'The front bearing is in it – take the bearing off first.')),
    step('bearingSnout2', ['snout'], L('Предният лагер влиза в носача – първо поставете носача.', 'The front bearing goes into the snout – fit the snout first.'), L('Уплътнението и шайбата са пред него.', 'The seal and the pulley are in front of it.')),
    step('sealSnout', ['bearingSnout2'], L('Уплътнението затваря носача пред лагера.', 'The seal closes the snout in front of the bearing.'), L('Шайбата го закрива – първо свалете шайбата.', 'The pulley covers it – take the pulley off first.'), {
      optional: {
        lockedBy: 'pulley',
        consequence: L(
          'Носачът остана без уплътнение. Компресорът се върти и пълни двигателя, но маслото на зъбните колела излиза покрай вала и мокри ремъка. Ремъкът набъбва и прескача, а колелата остават на сухо.',
          'The snout was left without its seal. The supercharger turns and fills the engine, but the oil of the gears creeps out along the shaft and wets the belt. The belt swells and jumps teeth, and the gears run dry.',
        ),
        stops: [],
      },
    }),
    step('pulley', ['bearingSnout2'], L('Шайбата закрива носача – лагерът трябва да е вътре.', 'The pulley covers the snout – the bearing must be inside.'), undefined, { mount: PULLEY_MOUNT }),
    step('boltsFoot', ['pulley'], L('Готовият компресор се слага на двигателя накрая.', 'The finished supercharger goes onto the engine last.')),
    step('adapter', ['boltsFoot'], L('Рамката стъпва върху корпуса, след като той е закрепен.', 'The frame goes on top of the casing once that is bolted down.'), L('Въздухозаборникът е върху нея – първо свалете него.', 'The scoop is on it – take that off first.')),
    step('scoop', ['adapter'], L('Въздухозаборникът стъпва върху рамката – първо поставете рамката.', 'The scoop stands on the frame – fit the frame first.'), L('Клапите са в него – първо свалете тях.', 'The throttles are in it – take them off first.')),
    step('throttles', ['scoop'], L('Клапите се затварят в отворите на въздухозаборника.', 'The plates close the bores of the scoop.')),
  ],
};
