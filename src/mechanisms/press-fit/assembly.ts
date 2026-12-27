/**
 * Assembly of the shrink-fitted gear: the shaft goes into the bearing of the pedestal, the gear is heated and slid
 * onto the seat against the shoulder, and the plug closes the oil duct. The tool choices are the lesson: a hot gear
 * slides on by hand, a cold one does not go on with a hammer, and a torch spoils it. Taking it off, the plug comes
 * out first so that the oil pump can be screwed into the duct.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { HEAT_MAX, J0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });
const heat = Math.round(J0.heat / 10) * 10;
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const press = (J0.pressForce / 1000).toFixed(0);
const dry = (1.5 * J0.pressForce / 1000).toFixed(0);

const SHAFT_MOUNT: ToolChoice[] = [
  ok(
    L('Плъзгане с ръце в лагера, с меко чукче по челото при нужда', 'Slide it into the bearing by hand, a soft mallet on the end if needed'),
    L('Правилно. Валът влиза във вътрешния пръстен с лек натиск; ударите, ако трябват, са по челото на вала, не по лагера.', 'Right. The shaft goes into the inner ring with a light push; any blows go on the end of the shaft, not on the bearing.'),
  ),
  bad(
    L('Удари по външния пръстен на лагера', 'Blows on the outer ring of the bearing'),
    L('Силата минава през сачмите и оставя вдлъбнатини по пътеките – лагерът шуми от първия ден.', 'The force goes through the balls and dents the raceways – the bearing is noisy from the first day.'),
  ),
];

const GEAR_MOUNT: ToolChoice[] = [
  ok(
    L(`Индукционен нагревател до ${heat} °C, надяване до раменото, задържане докато хване`, `An induction heater to ${heat} °C, slide it on to the shoulder, hold it until it grips`),
    L(
      `Правилно. Нагрято с ${heat - 20} K, отворът ø50 пораства с около ${J0.fit.max + 50} µm: повече от най-голямата стегнатост (${J0.fit.max} µm), така че колелото влиза свободно. Задържа се до раменото няколко секунди – докато главината изстине и стегне вала, иначе се свива с хлабина до раменото.`,
      `Right. Heated by ${heat - 20} K, the ø50 bore grows by about ${J0.fit.max + 50} µm: more than the largest interference (${J0.fit.max} µm), so the gear slides on freely. It is held against the shoulder for a few seconds – until the hub cools and grips the shaft, or it shrinks with a gap to the shoulder.`,
    ),
  ),
  bad(
    L('Набиване студено с чук', 'Hammering it on cold'),
    L(
      `За ${J0.fit.max} µm стегнатост на студено трябват до ${press} kN – с чук колелото се накланя, задира седлото и заяжда по средата. Студено се пресова само с преса и намазани повърхности, равномерно.`,
      `Pressing it on cold with ${J0.fit.max} µm of interference takes up to ${press} kN – with a hammer the gear tilts, galls the seat and seizes halfway. A cold fit is pressed only with a press and oiled faces, evenly.`,
    ),
  ),
  bad(
    L('Газова горелка по зъбите', 'A gas torch on the teeth'),
    L(
      `Горелката нагрява на места до над ${HEAT_MAX} °C: зъбите се отвръщат и губят твърдост, а главината остава студена и не пораства. Нагрява се равномерно цялото колело.`,
      `A torch heats spots to over ${HEAT_MAX} °C: the teeth temper and lose their hardness while the hub stays cold and does not grow. The whole gear is heated evenly.`,
    ),
  ),
];

const GEAR_DISMOUNT: ToolChoice[] = [
  ok(
    L(`Маслена помпа на канала (${J0.oilPressure} MPa) и съемник`, `An oil pump on the duct (${J0.oilPressure} MPa) and a puller`),
    L(
      `Правилно. Маслото влиза между седлото и отвора с по-високо налягане от контактното (до ${nb(J0.pMax)} MPa) и ги раздалечава – съемникът изтегля колелото с малка сила и без задиране.`,
      `Right. The oil enters between the seat and the bore at more than the contact pressure (up to ${J0.pMax.toFixed(0)} MPa) and lifts them apart – the puller draws the gear off with a small force and no galling.`,
    ),
  ),
  bad(
    L('Съемник на сухо, без масло', 'A puller dry, without oil'),
    L(
      `Сухо трябват над ${dry} kN: повърхностите се задират, седлото се поврежда и колелото често не може да се сглоби пак.`,
      `Dry it takes over ${dry} kN: the faces gall, the seat is damaged and the gear often cannot be fitted again.`,
    ),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 60,
  steps: [
    {
      partId: 'shaft',
      requires: ['pedestal'],
      hint: L('Валът влиза в лагера на опората – опората трябва да е на място.', 'The shaft goes into the bearing of the pedestal – the pedestal must be in place.'),
      removeHint: L('Колелото е на вала – първо го свалете.', 'The gear is on the shaft – take it off first.'),
      mount: SHAFT_MOUNT,
    },
    {
      partId: 'gear',
      requires: ['shaft'],
      hint: L('Колелото се набива на седлото на вала – първо поставете вала.', 'The gear is shrunk onto the seat of the shaft – put the shaft in first.'),
      removeHint: L(
        'Тапата затваря масления канал – развийте я, за да завиете маслената помпа на нейно място.',
        'The plug closes the oil duct – unscrew it, so that the oil pump can be screwed in in its place.',
      ),
      mount: GEAR_MOUNT,
      dismount: GEAR_DISMOUNT,
    },
    {
      partId: 'oilPlug',
      requires: ['gear'],
      hint: L(
        'Тапата се завива, след като колелото е на мястото си: дотогава каналът се продухва от стружки, а после тапата не пуска мръсотия в него.',
        'The plug goes in once the gear is in place: until then the duct is blown clean of chips, and from then on the plug keeps dirt out of it.',
      ),
    },
  ],
};
