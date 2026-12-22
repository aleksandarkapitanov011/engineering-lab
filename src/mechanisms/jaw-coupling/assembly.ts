/**
 * Assembly of the jaw coupling. The motor, the pump and their shaft ends stand on the base plate already lined up.
 * Each shaft gets its key and its hub (warmed, never hammered – the blows would go into the bearings of the motor
 * and the pump); the spider goes into the jaws of hub A before hub B closes over it, and the guard goes on last.
 * The spider can be forgotten: the jaws of the two hubs then drive metal on metal – the coupling is fail-safe, but
 * it knocks at every start and wears its jaws.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { COUPLING, SET_SCREW } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const KEY_MOUNT: ToolChoice[] = [
  ok(L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'), L('Правилно. Шпонката ляга на дъното на канала по цялата си дължина.', 'Right. The key sits on the bottom of the keyway over its whole length.')),
  bad(L('Стоманен чук', 'A steel hammer'), L('Ръбовете се сплескват и главината вече не влиза.', 'The edges burr and the hub no longer goes on.')),
];

const HUB_MOUNT: ToolChoice[] = [
  ok(
    L('Загряване до 80 °C, надяване до мярката, винт M8 с фиксатор', 'Warm it to 80 °C, slide it on to the mark, M8 set screw with thread locker'),
    L(
      `Правилно. Отворът H7 на вала k6 е преходна сглобка: топла, главината минава без сила. Винтът (${SET_SCREW.torque} N·m) натиска шпонката и пази главината от изместване по оста.`,
      `Right. The H7 bore on the k6 shaft is a transition fit: warm, the hub passes with no force. The screw (${SET_SCREW.torque} N·m) presses on the key and keeps the hub from moving along the shaft.`,
    ),
  ),
  bad(
    L('Набиване с чук', 'Hammering it on'),
    L('Ударите минават през вала до лагерите на двигателя и помпата и вдлъбват пътищата им – лагерите бучат от първия ден.', 'The blows go through the shaft into the bearings of the motor and the pump and dent their raceways – the bearings rumble from day one.'),
  ),
  bad(
    L('Нагряване с горелка до червено', 'Heating it red with a torch'),
    L('Главината се изкривява и губи закалката си; ако звездата е вътре, тя се стапя.', 'The hub warps and loses its temper; with the spider inside, it melts.'),
  ),
];

const SPIDER_MOUNT: ToolChoice[] = [
  ok(L('На ръка, краката между гърбиците', 'By hand, the legs between the jaws'), L('Правилно. Краката са малко по-широки от процепите – звездата влиза със стягане и няма луфт.', 'Right. The legs are a little wider than the gaps – the spider goes in with a squeeze and has no play.')),
  bad(L('Намазана с грес', 'Greased'), L('Полиуретанът не иска смазване – грестта го подува и краката се износват.', 'Polyurethane needs no lubrication – the grease swells it and the legs wear.')),
];

const HUB_B_MOUNT: ToolChoice[] = [
  ok(
    L(`Загряване, надяване до разстояние E = ${COUPLING.E} mm между челата, проверка с шублер`, `Warm it, slide it on to a distance E = ${COUPLING.E} mm between the faces, check with a caliper`),
    L(
      `Правилно. Гърбиците не опират в другата главина (остават ${COUPLING.s} mm), звездата не е притисната по оста.`,
      `Right. The jaws do not touch the other hub (${COUPLING.s} mm are left) and the spider is not squeezed along the axis.`,
    ),
  ),
  bad(
    L('Притискане докрай до звездата', 'Pushing it hard against the spider'),
    L('Звездата се смачква по оста и не може да поема несъосност; лагерите получават осова сила.', 'The spider is squeezed along the axis and can no longer take misalignment; the bearings get an axial force.'),
  ),
];

const GUARD_MOUNT: ToolChoice[] = [
  ok(L('Болтове към основата, само при спрян и заключен двигател', 'Bolts to the base, only with the motor stopped and locked out'), L('Правилно. Предпазителят се сваля само с инструмент – така никой не бърка в съединителя в движение.', 'Right. The guard comes off only with a tool – so nobody reaches into the turning coupling.')),
  bad(L('Без предпазител, „само за проба“', 'No guard, “just for a test”'), L('Гърбиците и винтовете захващат ръкав или пръсти за части от секундата – забранено (EN ISO 14120).', 'The jaws and the screws catch a sleeve or fingers in a split second – forbidden (EN ISO 14120).')),
];

export const assembly: AssemblyDef = {
  parTimeSec: 70,
  steps: [
    {
      partId: 'keyA',
      requires: ['motorShaft'],
      hint: L('Шпонката ляга в канала на вала на двигателя.', 'The key goes into the keyway of the motor shaft.'),
      removeHint: L('Главина A покрива шпонката – първо свалете главината.', 'Hub A covers the key – take the hub off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'hubA',
      requires: ['keyA'],
      hint: L('Главина A се надява с канала си върху шпонката – първо поставете шпонката.', 'Hub A goes on with its keyway over the key – fit the key first.'),
      removeHint: L('Звездата и главина B са в гърбиците ѝ – първо свалете тях.', 'The spider and hub B sit in its jaws – take them off first.'),
      mount: HUB_MOUNT,
    },
    {
      partId: 'spider',
      requires: ['hubA'],
      hint: L('Звездата влиза между гърбиците на главина A – първо поставете главината.', 'The spider goes between the jaws of hub A – fit the hub first.'),
      removeHint: L('Главина B я покрива – първо свалете главина B.', 'Hub B covers it – take hub B off first.'),
      mount: SPIDER_MOUNT,
      optional: {
        lockedBy: 'hubB',
        consequence: L(
          'Главина B е затворена без звездата. Съединителят пак върти – гърбиците бутат гърбици, метал в метал. Но при всяко пускане те чукат, луфтът расте, а ударите отиват в лагерите. Такъв съединител е „fail-safe“: аварийно работи, но звездата трябва да се сложи веднага.',
          'Hub B was closed without the spider. The coupling still turns – jaw pushes jaw, metal on metal. But they knock at every start, the play grows and the blows go into the bearings. Such a coupling is fail-safe: it runs in an emergency, but the spider must go in at once.',
        ),
        stops: [],
      },
    },
    {
      partId: 'keyB',
      requires: ['pumpShaft'],
      hint: L('Шпонката ляга в канала на вала на помпата.', 'The key goes into the keyway of the pump shaft.'),
      removeHint: L('Главина B покрива шпонката – първо свалете главината.', 'Hub B covers the key – take the hub off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'hubB',
      requires: ['keyB', 'hubA'],
      hint: L('Главина B се надява върху шпонката си и влиза в звездата – първо поставете шпонката и главина A.', 'Hub B goes on over its key and into the spider – fit the key and hub A first.'),
      removeHint: L('Предпазителят е отгоре – първо го свалете.', 'The guard is on top – take it off first.'),
      mount: HUB_B_MOUNT,
    },
    {
      partId: 'guard',
      requires: ['hubA', 'hubB'],
      hint: L('Предпазителят се слага, когато съединителят е сглобен.', 'The guard goes on once the coupling is put together.'),
      mount: GUARD_MOUNT,
    },
  ],
};
