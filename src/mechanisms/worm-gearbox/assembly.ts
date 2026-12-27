/**
 * Assembly of the worm gearbox. The housing stands ready. The worm goes in through a bearing bore with the cones of
 * its bearings on, then the cups and the caps, which set the play of the tapered pair with shims. The wheel is built
 * up on its shaft and goes in through the open front; the cover closes it. Last the fan and its cowl, the lantern
 * and the motor.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const BEARING_MOUNT: ToolChoice[] = [
  ok(
    L('Конусът загрят до ~100 °C на вала, чашката с втулка в гнездото', 'The cone warmed to ~100 °C onto the shaft, the cup into the bore with a sleeve'),
    L('Правилно. Двата пръстена на коничния лагер се монтират поотделно – всеки със сила само върху себе си.', 'Right. The two rings of a tapered bearing go on separately – each with force on itself alone.'),
  ),
  bad(
    L('Удари с чук по ролките', 'Hammer blows on the rollers'),
    L('Силата минава през ролките и вдлъбва пътищата им – лагерът шуми от първия ден.', 'The force goes through the rollers and dents their raceways – the bearing is noisy from the first day.'),
  ),
];

const CAP_MOUNT: ToolChoice[] = [
  ok(
    L('С подложки под фланеца, докато валът се върти леко без хлабина по оста', 'With shims under the flange, until the shaft turns freely with no end play'),
    L(
      'Правилно. Коничните лагери се регулират: без хлабина червякът се мести по оста при всяка смяна на посоката и удря зъбите; с голям натяг лагерите прегряват.',
      'Right. Tapered bearings are adjusted: with play the worm moves along its axis at every reversal and knocks the teeth; with too much preload the bearings run hot.',
    ),
  ),
  bad(
    L('Болтовете докрай, без подложки', 'The bolts tight, no shims'),
    L('Капакът натиска чашките колкото се случи – натягът е непознат и обикновено твърде голям.', 'The cap presses the cups by whatever amount – the preload is unknown and usually too high.'),
  ),
];

const WHEEL_MOUNT: ToolChoice[] = [
  ok(
    L('С боя по зъбите – петното на контакта по средата, към изхода на червяка', 'With marking paint on the teeth – the contact patch in the middle, towards the leaving side of the worm'),
    L(
      'Правилно. Колелото се мести по оста си с подложки, докато петното легне правилно: средната му равнина трябва да мине точно през оста на червяка.',
      'Right. The wheel is moved along its axis with shims until the patch sits right: its mid-plane must pass exactly through the axis of the worm.',
    ),
  ),
  bad(
    L('Без проверка – зъбите и без това са бронзови', 'No check – the teeth are bronze anyway'),
    L('Изместено колело носи само с ръба на зъбите: бронзът се износва за седмици.', 'A wheel off the middle carries on the edge of its teeth only: the bronze wears out within weeks.'),
  ),
];

const SIMPLE: ToolChoice[] = [
  ok(L('Ключ с момент, болтовете на кръст', 'A torque wrench, the bolts crosswise'), L('Правилно. Фланецът ляга равномерно и уплътнението не се изкривява.', 'Right. The flange seats evenly and the gasket is not twisted.')),
  bad(L('Болтовете един след друг, докрай', 'The bolts one after another, fully tight'), L('Първият болт накланя фланеца – той ляга накриво и тече масло.', 'The first bolt tilts the flange – it seats crooked and oil leaks.')),
];

export const assembly: AssemblyDef = {
  parTimeSec: 110,
  steps: [
    {
      partId: 'worm',
      requires: [],
      hint: L('Червякът влиза през отвора на лагера в страничната стена.', 'The worm goes in through the bearing bore in the side wall.'),
      removeHint: L('Лагерите и капаците го държат – първо свалете тях.', 'The bearings and caps hold it – take them off first.'),
      mount: [ok(L('Хоризонтално, без да удря зъбите на колелото', 'Level, without knocking the teeth of the wheel'), L('Правилно. Шлифованата нарезка не бива да се драска.', 'Right. The ground thread must not be scratched.'))],
    },
    {
      partId: 'wormBrgIn',
      requires: ['worm'],
      hint: L('Лагерът отива на входния край на червяка.', 'The bearing goes onto the input end of the worm.'),
      removeHint: L('Капакът го държи – първо свалете капака.', 'The cap holds it – take the cap off first.'),
      mount: BEARING_MOUNT,
    },
    {
      partId: 'wormBrgOut',
      requires: ['worm'],
      hint: L('Лагерът отива на края към вентилатора.', 'The bearing goes onto the fan end of the worm.'),
      removeHint: L('Капакът го държи – първо свалете капака.', 'The cap holds it – take the cap off first.'),
      mount: BEARING_MOUNT,
    },
    {
      partId: 'capIn',
      requires: ['wormBrgIn'],
      hint: L('Капакът затваря входния лагер – първо поставете лагера.', 'The cap closes the input bearing – fit the bearing first.'),
      removeHint: L('Фенерът го покрива – първо свалете фенера.', 'The lantern covers it – take the lantern off first.'),
      mount: CAP_MOUNT,
    },
    {
      partId: 'capOut',
      requires: ['wormBrgOut'],
      hint: L('Капакът затваря лагера към вентилатора – първо поставете лагера.', 'The cap closes the fan-end bearing – fit the bearing first.'),
      removeHint: L('Вентилаторът е пред него – първо свалете вентилатора.', 'The fan is in front of it – take the fan off first.'),
      mount: CAP_MOUNT,
    },
    {
      partId: 'wheelShaft',
      requires: [],
      hint: L('Валът влиза отпред през отвора на корпуса.', 'The shaft goes in from the front through the opening of the housing.'),
      removeHint: L('Главината и лагерите са на него – първо свалете тях.', 'The hub and bearings are on it – take them off first.'),
      mount: [ok(L('Хоризонтално, в задния лагерен отвор', 'Level, into the back bearing bore'), L('Правилно.', 'Right.'))],
    },
    {
      partId: 'wheelBrgB',
      requires: ['wheelShaft'],
      hint: L('Задният лагер отива на вала – първо поставете вала.', 'The back bearing goes onto the shaft – fit the shaft first.'),
      removeHint: L('Валът с колелото трябва първо да излезе.', 'The shaft with the wheel must come out first.'),
      mount: BEARING_MOUNT,
    },
    {
      partId: 'hubKey',
      requires: ['wheelShaft'],
      hint: L('Шпонката ляга в канала на вала.', 'The key goes into the keyway of the shaft.'),
      removeHint: L('Главината я покрива – първо свалете главината.', 'The hub covers it – take the hub off first.'),
      mount: [ok(L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'), L('Правилно. Шпонката ляга на дъното на канала.', 'Right. The key sits on the bottom of the keyway.'))],
    },
    {
      partId: 'hub',
      requires: ['hubKey'],
      hint: L('Главината отива на вала – първо поставете шпонката.', 'The hub goes onto the shaft – fit the key first.'),
      removeHint: L('Венецът е на нея – първо свалете венеца.', 'The rim is on it – take the rim off first.'),
      mount: [ok(L('Загрята, плъзната до рамото', 'Warmed and slid on to the shoulder'), L('Правилно. Отворът е с лек натяг.', 'Right. The bore is a light interference fit.'))],
    },
    {
      partId: 'rim',
      requires: ['hub'],
      hint: L('Бронзовият венец ляга на центрирането на главината – първо поставете главината.', 'The bronze rim goes onto the spigot of the hub – fit the hub first.'),
      removeHint: L('Предният лагер и капакът са пред него – първо свалете тях.', 'The front bearing and cover are in front of it – take them off first.'),
      mount: WHEEL_MOUNT,
    },
    {
      partId: 'wheelBrgA',
      requires: ['rim'],
      hint: L('Предният лагер отива на вала след колелото.', 'The front bearing goes onto the shaft after the wheel.'),
      removeHint: L('Капакът го държи – първо свалете капака.', 'The cover holds it – take the cover off first.'),
      mount: BEARING_MOUNT,
    },
    {
      partId: 'cover',
      requires: ['wheelBrgA', 'wheelBrgB'],
      hint: L('Капакът затваря корпуса – първо поставете двата лагера на колелото.', 'The cover closes the housing – fit both wheel bearings first.'),
      mount: SIMPLE,
    },
    {
      partId: 'fan',
      requires: ['capOut'],
      hint: L('Вентилаторът отива на края на червяка – първо поставете капака.', 'The fan goes onto the end of the worm – fit the cap first.'),
      removeHint: L('Кожухът го покрива – първо свалете кожуха.', 'The cowl covers it – take the cowl off first.'),
      mount: [ok(L('На шпонката, с шайбата и болта на челото', 'On its key, with the washer and bolt on the shaft end'), L('Правилно.', 'Right.'))],
    },
    {
      partId: 'cowl',
      requires: ['fan'],
      hint: L('Кожухът покрива вентилатора – първо поставете вентилатора.', 'The cowl covers the fan – fit the fan first.'),
      mount: SIMPLE,
    },
    {
      partId: 'lantern',
      requires: ['capIn'],
      hint: L('Фенерът отива на входната стена – първо поставете капака.', 'The lantern goes onto the input wall – fit the cap first.'),
      removeHint: L('Двигателят е на него – първо свалете двигателя.', 'The motor is on it – take the motor off first.'),
      mount: SIMPLE,
    },
    {
      partId: 'motor',
      requires: ['lantern'],
      hint: L('Двигателят се захваща за фенера – първо поставете фенера.', 'The motor bolts onto the lantern – fit the lantern first.'),
      mount: [
        ok(
          L('Валът намазан с паста против корозия, шпонката подравнена с канала', 'The shaft coated with anti-seize paste, the key lined up with the keyway'),
          L('Правилно. Без паста валът ръждясва в кухия червяк и после не излиза.', 'Right. Without paste the shaft rusts in the hollow worm and will not come out later.'),
        ),
        bad(L('Набиване с чук по задния капак', 'Hammering on the back of the motor'), L('Ударите минават през лагерите на двигателя.', 'The blows go through the motor bearings.')),
      ],
    },
  ],
};
