/**
 * Assembly of the turbocharger. The bearing housing stands ready. The bushes go in between their snap rings, then the
 * shaft from the turbine's side, the thrust bearing and the back plate from the other side, the compressor wheel and
 * its nut: that is the cartridge a workshop replaces as one piece. The two housings, the actuator and the wastegate
 * follow. The heat shield can be forgotten: the turbocharger still runs, but the oil in the rear bush burns to coke.
 */
import type { AssemblyDef, AssemblyStep, LText, ToolChoice } from '../../core/types';
import { BUSH, COMP, CWHEEL } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const BUSH_MOUNT: ToolChoice[] = [
  ok(
    L('На ръка, с чисто масло отвън и отвътре', 'By hand, with clean oil inside and out'),
    L('Правилно. Втулката трябва да влезе свободно: тя плава в масло и се върти сама.', 'Right. The bush must go in freely: it floats in oil and turns by itself.'),
  ),
  bad(
    L('Набита на преса', 'Pressed in'),
    L(`Втулката има хлабина от ${String(BUSH.gapOut).replace('.', ',')} mm отвън. Стегната, тя не може да плава и валът прегрява.`, `The bush has a clearance of ${BUSH.gapOut} mm outside. Held tight it cannot float, and the shaft overheats.`),
  ),
];
const SHAFT_MOUNT: ToolChoice[] = [
  ok(
    L('Намаслен, бавно, като уплътнителният пръстен се води в отвора', 'Oiled, slowly, guiding the sealing ring into its bore'),
    L('Правилно. При първото завъртане маслото от помпата още не е стигнало до лагерите.', 'Right. At the first start the oil of the pump has not reached the bearings yet.'),
  ),
  bad(
    L('На сухо, с леко почукване', 'Dry, tapped in lightly'),
    L('Пръстенът се чупи в ръба на отвора, а втулките се надраскват още при първото палене.', 'The ring breaks at the edge of its bore, and the bushes are scored at the very first start.'),
  ),
];
const NUT_MOUNT: ToolChoice[] = [
  ok(
    L('Валът се държи за шестостена при турбината, гайката се затяга с предписания момент', 'The shaft held by the hexagon at the turbine, the nut tightened to the set torque'),
    L('Правилно. Моментът минава само през вала, а лопатките не се пипат. Резбата е лява.', 'Right. The torque passes through the shaft alone and no blade is touched. The thread is left-handed.'),
  ),
  bad(
    L('Колелото се държи за лопатките', 'The wheel held by its blades'),
    L(`Лопатките са дебели под милиметър. Огънат ли се, колелото ø${CWHEEL.d2} излиза от баланс и разбива лагерите.`, `The blades are less than a millimetre thick. Bend one and the ø${CWHEEL.d2} wheel is out of balance and destroys the bearings.`),
  ),
];
const CLAMP_MOUNT: ToolChoice[] = [
  ok(
    L('Леко стягане, завъртане на корпуса в нужното положение, после докрай', 'Lightly at first, the housing turned to its position, then fully'),
    L('Правилно. Така фланецът на турбината съвпада с колектора, а маслото остава да изтича право надолу.', 'Right. So the turbine flange meets the manifold while the oil still drains straight down.'),
  ),
  bad(
    L('Докрай веднага, каквото и да е положението', 'Fully at once, whatever the position'),
    L('Ако изходът за маслото не сочи надолу, то се задържа в лагерния корпус и изтича през уплътненията.', 'If the oil drain does not point down, the oil stays in the bearing housing and leaks out through the seals.'),
  ),
];
const HOUSING_MOUNT: ToolChoice[] = [
  ok(
    L('Болтовете на кръст, после колелото се завърта с пръст', 'The bolts crosswise, then the wheel turned with a finger'),
    L(`Правилно. Хлабината до лопатките е ${String(COMP.gap).replace('.', ',')} mm – ако нещо стърже, се усеща веднага.`, `Right. The gap to the blades is ${COMP.gap} mm – if anything scrapes, you feel it at once.`),
  ),
  bad(
    L('Болтовете поред, първият докрай', 'The bolts one after another, the first one fully'),
    L('Корпусът ляга накриво и лопатките го закачат от едната страна.', 'The housing sits askew and the blades catch it on one side.'),
  ),
];

const step = (partId: string, requires: string[], hint: LText, removeHint?: LText, more: Partial<AssemblyStep> = {}): AssemblyStep => ({ partId, requires, hint, ...(removeHint ? { removeHint } : {}), ...more });

export const assembly: AssemblyDef = {
  parTimeSec: 170,
  steps: [
    step('snapInner', ['bearingHousing'], L('Двата пръстена влизат в каналите си в отвора.', 'The two rings go into their grooves in the bore.'), L('Втулките ги закриват – първо извадете тях.', 'The bushes cover them – take those out first.')),
    step('bushRear', ['snapInner'], L('Втулката опира във вътрешния пръстен – първо поставете него.', 'The bush rests against the inner ring – fit that first.'), L('Външният пръстен и валът я държат.', 'The outer ring and the shaft hold it.'), { mount: BUSH_MOUNT }),
    step('bushFront', ['snapInner'], L('Втулката опира във вътрешния пръстен – първо поставете него.', 'The bush rests against the inner ring – fit that first.'), L('Външният пръстен и валът я държат.', 'The outer ring and the shaft hold it.')),
    step('snapOuter', ['bushRear', 'bushFront'], L('Тези пръстени затварят втулките – първо поставете втулките.', 'These rings shut the bushes in – fit the bushes first.'), L('Валът минава през тях – първо извадете него.', 'The shaft passes through them – take that out first.')),
    step('hotSeal', ['snapOuter'], L('Уплътнението влиза след лагера откъм турбината.', 'The seal goes in after the bearing at the turbine end.'), L('Валът минава през него – първо извадете вала.', 'The shaft passes through it – take the shaft out first.')),
    step('heatShield', ['hotSeal'], L('Щитът закрива уплътнението – първо поставете него.', 'The shield covers the seal – fit that first.'), L('Турбинното колело е пред него – първо извадете вала.', 'The turbine wheel is in front of it – take the shaft out first.'), {
      optional: {
        lockedBy: 'shaft',
        consequence: L(
          'Топлинният щит остана на масата. Турбото се върти и пълни двигателя, но топлината на турбинното колело стига до задната втулка. След спиране маслото там става на кокс, запушва каналите и след няколко хиляди километра валът се заклинва.',
          'The heat shield was left on the bench. The turbocharger turns and fills the engine, but the heat of the turbine wheel reaches the rear bush. After each stop the oil there turns to coke and blocks the passages, and some thousands of kilometres later the shaft seizes.',
        ),
        stops: [],
      },
    }),
    step('shaft', ['snapOuter', 'hotSeal'], L('Валът минава през втулките и уплътнението – те трябва да са вътре.', 'The shaft passes through the bushes and the seal – they must be in place.'), L('Опорната шайба и гайката го държат от другата страна.', 'The thrust washer and the nut hold it at the other end.'), { mount: SHAFT_MOUNT }),
    step('thrustWasher', ['shaft'], L('Шайбата се надява на вала – първо поставете вала.', 'The washer goes onto the shaft – fit the shaft first.'), L('Осевият лагер е пред нея – първо свалете него.', 'The thrust bearing is in front of it – take that off first.')),
    step('thrustBearing', ['thrustWasher'], L('Лагерът ляга пред опорната шайба – първо поставете нея.', 'The bearing lies in front of the thrust washer – fit that first.'), L('Опорната втулка е пред него – първо свалете нея.', 'The thrust collar is in front of it – take that off first.')),
    step('collar', ['thrustBearing'], L('Втулката обхваща лагера отпред – първо поставете лагера.', 'The collar meets the bearing from the front – fit the bearing first.'), L('Задната плоча я закрива – първо свалете плочата.', 'The back plate covers it – take the plate off first.')),
    step('coldSeal', ['collar'], L('Пръстенът стои в канала на опорната втулка – първо поставете нея.', 'The ring sits in the groove of the thrust collar – fit that first.'), L('Плочата е върху него – първо свалете плочата.', 'The plate is over it – take the plate off first.')),
    step('backPlate', ['coldSeal'], L('Плочата затваря лагерите и ляга върху уплътнението – първо поставете тях.', 'The plate closes the bearings in and goes over the seal – fit those first.'), L('Винтовете я държат, а колелото е пред тях.', 'The screws hold it, and the wheel is in front of them.')),
    step('plateScrews', ['backPlate'], L('Винтовете минават през плочата – първо поставете нея.', 'The screws pass through the plate – fit that first.'), L('Компресорното колело е пред тях – първо свалете него.', 'The compressor wheel is in front of them – take that off first.')),
    step('compressorWheel', ['plateScrews'], L('Колелото закрива винтовете – първо ги затегнете.', 'The wheel covers the screws – tighten those first.'), L('Гайката го държи – първо развийте нея.', 'The nut holds it – undo that first.')),
    step('nut', ['compressorWheel'], L('Гайката притиска колелото – първо поставете него.', 'The nut clamps the wheel – fit that first.'), L('Корпусът на компресора пречи – първо свалете него.', 'The compressor housing is in the way – take that off first.'), { mount: NUT_MOUNT }),
    step('turbineHousing', ['nut'], L('Корпусът се слага върху готовия възел с вала и двете колела.', 'The housing goes onto the finished unit with the shaft and both wheels.'), L('Скобата и клапанът го държат – първо свалете тях.', 'The clamp and the wastegate hold it – take those off first.')),
    step('clamp', ['turbineHousing'], L('Скобата събира двата ръба – турбинният корпус трябва да е на място.', 'The clamp draws the two lips together – the turbine housing must be in place.'), undefined, { mount: CLAMP_MOUNT }),
    step('compressorHousing', ['nut'], L('Корпусът закрива колелото – първо затегнете гайката.', 'The housing covers the wheel – tighten the nut first.'), L('Болтовете и маркучът го държат – първо свалете тях.', 'The bolts and the hose hold it – take those off first.')),
    step('actuator', ['compressorHousing'], L('Планката на задвижката се хваща с болтовете на компресорния корпус.', 'The bracket of the actuator is held by the bolts of the compressor housing.'), L('Болтовете, пръчката и маркучът я държат.', 'The bolts, the rod and the hose hold it.')),
    step('housingBolts', ['actuator'], L('Два от болтовете минават и през планката – първо поставете задвижката.', 'Two of the bolts also pass through the bracket – fit the actuator first.'), undefined, { mount: HOUSING_MOUNT }),
    step('wastegate', ['clamp'], L('Клапанът се качва в турбинния корпус, след като той е затегнат.', 'The valve goes into the turbine housing once that is clamped.'), L('Пръчката е закачена за лоста – първо откачете нея.', 'The rod hangs on the lever – unhook it first.')),
    step('rod', ['wastegate', 'housingBolts'], L('Пръчката свързва задвижката с лоста – и двете трябва да са на място.', 'The rod joins the actuator to the lever – both must be in place.')),
    step('hose', ['housingBolts'], L('Маркучът свързва корпуса със задвижката – първо ги затегнете.', 'The hose joins the housing to the actuator – bolt those down first.')),
  ],
};
