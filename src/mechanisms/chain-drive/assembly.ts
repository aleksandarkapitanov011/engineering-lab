/**
 * Assembly of the roller chain drive. The base frame, the gearmotor on its slide rails and the drum in its pillow
 * blocks are already in place. Each shaft gets its key, its sprocket and the end washer that holds the sprocket on;
 * the chain goes on last, with the gearmotor pushed towards the drum, is closed with the connecting link and is then
 * set to its sag with the push screws.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { CHAIN, D0, SAG } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

const KEY_MOUNT: ToolChoice[] = [
  ok(L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'), L('Правилно. Шпонката ляга на дъното на канала по цялата си дължина.', 'Right. The key sits on the bottom of the keyway over its whole length.')),
  bad(L('Стоманен чук', 'A steel hammer'), L('Ръбовете се сплескват и главината на колелото вече не минава.', 'The edges burr and the hub of the sprocket no longer goes over it.')),
];

const SPROCKET_MOUNT: ToolChoice[] = [
  ok(
    L('Загрята до ~80 °C, плъзната до рамото; после линия по зъбите на двете колела', 'Warmed to ~80 °C and slid on to the shoulder; then a straightedge across the teeth of both sprockets'),
    L(
      'Правилно. Отворът е с лек натяг: загрят, той минава без удари. Двете колела трябва да са в една равнина – иначе веригата се трие в страните на зъбите и се износва едностранно.',
      'Right. The bore is a light interference fit: warmed, it goes on without blows. Both sprockets must be in one plane – otherwise the chain rubs on the sides of the teeth and wears on one side.',
    ),
  ),
  bad(L('Набиване с чук до рамото', 'Hammering it on to the shoulder'), L('Ударите минават през вала до лагерите на редуктора и вдлъбват пътищата им.', 'The blows go through the shaft into the gear unit bearings and dent their raceways.')),
];

const WASHER_MOUNT: ToolChoice[] = [
  ok(L('Шайбата на челото, болтът с фиксатор на резбата', 'The washer on the shaft end, the bolt with thread-locker'), L('Правилно. Шайбата притиска главината към рамото – колелото не може да тръгне по оста.', 'Right. The washer presses the hub against the shoulder – the sprocket cannot walk along the shaft.')),
  bad(L('Без шайба – шпонката го държи', 'No washer – the key holds it'), L('Шпонката предава момента, но не държи по оста: от вибрациите колелото бавно излиза от вала.', 'The key passes the torque but does not hold along the axis: vibration slowly walks the sprocket off the shaft.')),
];

const CHAIN_MOUNT: ToolChoice[] = [
  ok(
    L(
      'Мотор-редукторът по-близо, веригата на колелата, съединителното звено с клипса – затвореният край напред, после провисване с винтовете',
      'The gearmotor closer, the chain onto the sprockets, the connecting link with its clip – the closed end leading, then the sag set with the screws',
    ),
    L(
      `Правилно. Затвореният край на клипса води по посоката на движение, иначе може да се закачи и да излети. С винтовете мотор-редукторът се отмества, докато долният клон провисне с ~${nb(SAG, 0)} mm (2 % от дължината му). Веригата се смазва още преди пускане. Накрая – болтовете на краката.`,
      `Right. The closed end of the clip leads in the direction of travel, or it may catch and fly off. With the screws the gearmotor moves back until the lower side sags by ~${SAG.toFixed(0)} mm (2 % of its span). The chain is oiled before the first start. Last – the foot bolts.`,
    ),
  ),
  bad(
    L('Опъната „като струна“, без провисване', 'Pulled tight “like a string”, no sag'),
    L(
      `Веригата няма нужда от предварително опъване – тя не приплъзва. Опъната, тя добавя товар към ${nb(D0.forces.F, 0)} N на работния клон, шарнирите се износват по-бързо, а лагерите на вала се претоварват.`,
      `A chain needs no pretension – it cannot slip. Pulled tight, it adds load to the ${D0.forces.F.toFixed(0)} N of the working side, the joints wear faster and the shaft bearings are overloaded.`,
    ),
  ),
  bad(
    L('Нечетен брой звена – с прехвърлено звено', 'An odd number of links – with an offset link'),
    L(
      `Прехвърленото звено е огънато и е най-слабото място – носи около 80 % от силата на веригата (${nb(CHAIN.Fu / 1000, 1)} kN). Затова звената се избират четен брой: тук ${D0.cfg.links}.`,
      `The offset link is cranked and is the weakest place – it takes about 80 % of the strength of the chain (${(CHAIN.Fu / 1000).toFixed(1)} kN). That is why the links are chosen even in number: here ${D0.cfg.links}.`,
    ),
  ),
  bad(
    L('Нова верига на износените колела', 'A new chain on the worn sprockets'),
    L('Износените зъби са с кукички и закачват ролките на новата верига – тя се износва за седмици. Веригата и колелата се сменят заедно.', 'Worn teeth are hooked and catch the rollers of the new chain – it wears out within weeks. Chain and sprockets are changed together.'),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 70,
  steps: [
    {
      partId: 'key1',
      requires: ['outShaft'],
      hint: L('Шпонката ляга в канала на изходящия вал на редуктора.', 'The key goes into the keyway of the output shaft of the gear unit.'),
      removeHint: L('Колелото я покрива – първо свалете него.', 'The sprocket covers it – take it off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'sprocket1',
      requires: ['key1'],
      hint: L('Малкото колело отива на вала на редуктора – първо поставете шпонката.', 'The small sprocket goes onto the gear unit shaft – fit the key first.'),
      removeHint: L('Шайбата го държи, а веригата го обхваща – първо свалете тях.', 'The washer holds it and the chain wraps it – take them off first.'),
      mount: SPROCKET_MOUNT,
    },
    {
      partId: 'washer1',
      requires: ['sprocket1'],
      hint: L('Челната шайба държи колелото – първо поставете колелото.', 'The end washer holds the sprocket – fit the sprocket first.'),
      removeHint: L('Веригата е на колелото – първо свалете веригата.', 'The chain is on the sprocket – take the chain off first.'),
      mount: WASHER_MOUNT,
    },
    {
      partId: 'key2',
      requires: ['drumShaft'],
      hint: L('Шпонката ляга в канала на вала на барабана.', 'The key goes into the keyway of the drum shaft.'),
      removeHint: L('Колелото я покрива – първо свалете него.', 'The sprocket covers it – take it off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'sprocket2',
      requires: ['key2'],
      hint: L('Голямото колело отива на вала на барабана – първо поставете шпонката.', 'The large sprocket goes onto the drum shaft – fit the key first.'),
      removeHint: L('Шайбата го държи, а веригата го обхваща – първо свалете тях.', 'The washer holds it and the chain wraps it – take them off first.'),
      mount: SPROCKET_MOUNT,
    },
    {
      partId: 'washer2',
      requires: ['sprocket2'],
      hint: L('Челната шайба държи колелото – първо поставете колелото.', 'The end washer holds the sprocket – fit the sprocket first.'),
      removeHint: L('Веригата е на колелото – първо свалете веригата.', 'The chain is on the sprocket – take the chain off first.'),
      mount: WASHER_MOUNT,
    },
    {
      partId: 'chain',
      requires: ['washer1', 'washer2'],
      hint: L('Веригата обхваща двете колела – първо закрепете и двете с шайбите.', 'The chain wraps both sprockets – secure both with their washers first.'),
      mount: CHAIN_MOUNT,
    },
  ],
};
