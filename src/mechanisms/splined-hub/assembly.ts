/**
 * Assembly of the splined joint: the output shaft and its gear first, then the splined shaft into its bearing, the
 * sliding gear onto the spline, the fork dropped into the groove of its collar from above (its half ring is open
 * underneath), the rail through the wall and the fork, and the end washer last. The tool choices are the lesson: a sliding fit goes on by hand once the teeth line up – a hammer
 * only bruises the chamfers; without the detent the gear creeps out of mesh; without the washer nothing stops it at
 * the end of the spline.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { J0, SPLINE, TRAVEL } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const SHAFT_MOUNT: ToolChoice[] = [
  ok(
    L('Плъзгане в лагера с ръце, меко чукче по челото при нужда', 'Slide it into the bearing by hand, a soft mallet on the end if needed'),
    L('Правилно. Шийката влиза във вътрешния пръстен с лек натиск; ударите, ако трябват, са по челото на вала, не по лагера.', 'Right. The journal goes into the inner ring with a light push; any blows go on the end of the shaft, not on the bearing.'),
  ),
  bad(
    L('Удари по външния пръстен на лагера', 'Blows on the outer ring of the bearing'),
    L('Силата минава през сачмите и оставя вдлъбнатини по пътеките – лагерът шуми от първия ден.', 'The force goes through the balls and dents the raceways – the bearing is noisy from the first day.'),
  ),
];

const GEAR_MOUNT: ToolChoice[] = [
  ok(
    L('Зъбите срещу каналите, надяване с ръка', 'Teeth lined up with the grooves, slid on by hand'),
    L(
      `Правилно. Сглобката е плъзгаща (по ширината ${J0.clearance.B.min} … ${J0.clearance.B.max} µm хлабина): щом ${SPLINE.N}-те зъба застанат срещу каналите, колелото се плъзга само до рамото.`,
      `Right. The fit is a sliding one (${J0.clearance.B.min} … ${J0.clearance.B.max} µm across the width): once the ${SPLINE.N} teeth face the grooves the gear slides on by itself up to the shoulder.`,
    ),
  ),
  bad(
    L('Набиване с чук, без да се търси положението', 'Hammering it on without finding the position'),
    L(
      'Зъбите опират в челата на зъбите, фаските им се смачкват и колелото после заяжда при всяко превключване. Плъзгащата сглобка не иска сила, а точно положение.',
      'The teeth hit the ends of the teeth, their chamfers are crushed and afterwards the gear sticks at every shift. A sliding fit asks for no force, only the right position.',
    ),
  ),
];

const RAIL_MOUNT: ToolChoice[] = [
  ok(
    L('Щангата през стената и вилката, после сачмата и пружината на фиксатора', 'The rail through the wall and the fork, then the ball and spring of the detent'),
    L('Правилно. Щангата минава през отвора на стената и главината на вилката; сачмата пада в жлеба на зацепеното положение и тапата я притиска.', 'Right. The rail goes through the bore of the wall and the boss of the fork; the ball drops into the notch of the in-mesh position and the plug presses it down.'),
  ),
  bad(
    L('Без фиксатора', 'Without the detent'),
    L(`Нищо не държи вилката: от вибрациите колелото пълзи по шлиците и излиза от зацепване наполовина – зъбите носят на част от ширината и се чупят.`, `Nothing holds the fork: the vibration lets the gear creep along the spline half out of mesh – the teeth carry on part of their width and break.`),
  ),
];

const WASHER_MOUNT: ToolChoice[] = [
  ok(
    L('Шайбата и винтът M10 с лепило за резби, 49 N·m', 'The washer and the M10 screw with thread-locker, 49 N·m'),
    L(`Правилно. Шайбата е крайният ограничител: колелото се движи ${TRAVEL} mm и спира пред нея дори ако вилката се счупи.`, `Right. The washer is the end stop: the gear moves ${TRAVEL} mm and stops in front of it even if the fork breaks.`),
  ),
  bad(
    L('Без шайба – вилката и без това държи колелото', 'No washer – the fork holds the gear anyway'),
    L('Ако вилката се изкриви или фиксаторът се развие, колелото слиза от шлиците в кутията – с голяма повреда.', 'If the fork bends or the detent works loose, the gear comes off the spline inside the box – a heavy damage.'),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 90,
  steps: [
    {
      partId: 'shaft2',
      requires: ['wall'],
      hint: L('Изходящият вал влиза в долния лагер на стената – стената трябва да е на място.', 'The output shaft goes into the second bearing of the wall – the wall must be in place.'),
      removeHint: L('Колелото е на вала – първо го свалете.', 'The gear is on the shaft – take it off first.'),
      mount: SHAFT_MOUNT,
    },
    {
      partId: 'gear2',
      requires: ['shaft2'],
      hint: L('Колелото се надява на шпонката до рамото и се застопорява с пръстена – първо поставете вала.', 'The gear goes onto the key against the shoulder and is held by the ring – put the shaft in first.'),
    },
    {
      partId: 'shaft',
      requires: ['wall'],
      hint: L('Шлицовият вал влиза в лагера на стената.', 'The splined shaft goes into its bearing in the wall.'),
      removeHint: L('Колелото и шайбата са на вала – първо ги свалете.', 'The gear and the washer are on the shaft – take them off first.'),
      mount: SHAFT_MOUNT,
    },
    {
      partId: 'gear',
      requires: ['shaft'],
      hint: L('Колелото се надява на шлиците – първо поставете вала.', 'The gear goes onto the spline – put the shaft in first.'),
      removeHint: L('Вилката е в канала на колелото, а шайбата го държи на вала – първо тях.', 'The fork is in the groove of the gear and the washer keeps it on the shaft – those first.'),
      mount: GEAR_MOUNT,
    },
    {
      partId: 'fork',
      requires: ['gear'],
      hint: L('Полупръстенът на вилката пада отгоре в канала на яката – колелото трябва да е на вала.', 'The half ring of the fork drops into the groove of the collar from above – the gear must be on the shaft.'),
      removeHint: L('Щангата минава през вилката – първо я извадете.', 'The rail goes through the fork – pull it out first.'),
    },
    {
      partId: 'rail',
      requires: ['fork'],
      hint: L('Щангата минава през стената и главината на вилката – вилката трябва да е в канала на колелото.', 'The rail goes through the wall and the boss of the fork – the fork must be in the groove of the gear.'),
      mount: RAIL_MOUNT,
    },
    {
      partId: 'washer',
      requires: ['gear'],
      hint: L('Шайбата затваря края на шлиците, след като колелото е на тях.', 'The washer closes the end of the spline once the gear is on it.'),
      mount: WASHER_MOUNT,
    },
  ],
};
