/**
 * Assembly of the bolted joint: the plates are laid on each other, the bolt goes in from the top with its washer,
 * then the washer and the nut from below. The washer under the nut can be forgotten: once the nut is on, it cannot
 * go in any more, and the joint loses preload as the nut settles into the plate.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const NUT_MOUNT: ToolChoice[] = [
  ok(
    L('Динамометричен ключ, настроен на 44 N·m', 'Torque wrench set to 44 N·m'),
    L(
      'Правилно. Моментът дава предварителна сила около 26 kN – 70 % от границата на провлачване на болт 8.8. Разсейването от триенето остава около ±25 %.',
      'Right. The torque gives a preload of about 26 kN – 70 % of the yield strength of an 8.8 bolt. Friction still leaves a scatter of about ±25 %.',
    ),
  ),
  bad(
    L('Гаечен ключ с тръба за удължение – „колкото повече, толкова по-добре“', 'Spanner with a pipe extension – “the tighter the better”'),
    L(
      'Болтът се разтяга над границата на провлачване и остава удължен или се скъсва. Пресилено затегнат болт не е по-здрав, а по-слаб.',
      'The bolt is stretched past its yield point and stays longer or breaks. An overtightened bolt is not stronger but weaker.',
    ),
  ),
  bad(
    L('Само с пръсти, „докато спре“', 'By hand only, “until it stops”'),
    L(
      'Така предварителната сила е почти нула: плочите се разделят при първото натоварване, а гайката се развива от вибрациите.',
      'That leaves almost no preload: the plates separate under the first load and vibration undoes the nut.',
    ),
  ),
];

const NUT_DISMOUNT: ToolChoice[] = [
  ok(
    L('Гаечен ключ 16 обратно на часовниковата стрелка', 'A 16 mm spanner, anticlockwise'),
    L('Правилно. Резбата е дясна: развива се обратно на часовниковата стрелка, гледано откъм гайката.', 'Right. The thread is right-handed: it comes undone anticlockwise, seen from the nut.'),
  ),
  bad(
    L('Клещи за тръби', 'Pipe wrench'),
    L('Зъбите на клещите изронват ръбовете на шестостена и следващият ключ вече няма да хваща.', 'The jaws round off the corners of the hexagon and the next spanner will not grip any more.'),
  ),
];

const BOLT_MOUNT: ToolChoice[] = [
  ok(L('Вкарване на ръка през двата отвора', 'Push it through both holes by hand'), L('Правилно. Отворите са ø11 за болт ø10 – болтът минава свободно.', 'Right. The holes are ø11 for a ø10 bolt – it passes freely.')),
  bad(
    L('Набиване с чук', 'Hammer it in'),
    L(
      'Ако болтът не минава, отворите не съвпадат. Чукът поврежда резбата и главата, а плочите остават изкривени една спрямо друга.',
      'If the bolt does not pass, the holes are not aligned. The hammer damages the thread and the head, and the plates stay offset.',
    ),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 60,
  steps: [
    {
      partId: 'plateTop',
      requires: ['plateBottom'],
      hint: L('Горната плоча ляга върху долната, с отворите един над друг.', 'The upper plate goes on the lower one, with the holes in line.'),
      removeHint: L('Болтът минава през плочата – първо извадете болта.', 'The bolt passes through the plate – take the bolt out first.'),
    },
    {
      partId: 'washerTop',
      requires: ['plateTop'],
      hint: L('Шайбата под главата ляга върху горната плоча – първо поставете плочата.', 'The washer under the head lies on the upper plate – put the plate on first.'),
      removeHint: L('Главата на болта притиска шайбата – първо извадете болта.', 'The bolt head holds the washer down – take the bolt out first.'),
    },
    {
      partId: 'bolt',
      requires: ['washerTop'],
      hint: L(
        'Болтът минава през шайбата и двете плочи. Сложете първо шайбата, иначе главата ще лежи направо на плочата.',
        'The bolt goes through the washer and both plates. Put the washer on first, or the head will sit straight on the plate.',
      ),
      removeHint: L('Гайката е на болта – първо развийте гайката.', 'The nut is on the bolt – undo the nut first.'),
      mount: BOLT_MOUNT,
    },
    {
      partId: 'washerBottom',
      requires: ['bolt'],
      hint: L('Шайбата се надява на резбата отдолу – първо трябва да има болт.', 'The washer slides onto the thread from below – the bolt must be in first.'),
      removeHint: L('Гайката държи шайбата – първо развийте гайката.', 'The nut holds the washer – undo the nut first.'),
      optional: {
        lockedBy: 'nut',
        consequence: L(
          'Гайката е затегната без шайба. Тя дере плочата, а след затягането ръбът ѝ се сляга в мекия материал. Съединението губи част от предварителната сила и може да се разхлаби от вибрации.',
          'The nut was tightened without its washer. It scores the plate, and afterwards its edge settles into the softer material. The joint loses part of its preload and may work loose under vibration.',
        ),
        stops: [],
      },
    },
    {
      partId: 'nut',
      requires: ['bolt'],
      hint: L('Гайката се завива на резбата на болта – първо вкарайте болта.', 'The nut screws onto the bolt’s thread – put the bolt in first.'),
      mount: NUT_MOUNT,
      dismount: NUT_DISMOUNT,
    },
  ],
};
