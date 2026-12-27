/**
 * Assembly of the screw jack. The body stands on the bench. The bronze nut is pressed into its boss and pinned with
 * a grub screw drilled through the joint; the greased screw is wound in from the top; the stop washer goes on its foot
 * from underneath, through the open body; the cap goes on the spigot and is held by a grub screw in the groove; the
 * lever goes through the cross hole last. The wrong tools show what each step protects: the thread, the nut, the
 * free cap and the rated load.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { ARM, CFG0, D0, HAND_MAX, LIFT_STOP, NUT, SK_REQUIRED, STOP, THREAD, screwJack } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** A dry thread: steel on bronze without grease. */
const DRY = screwJack({ ...CFG0, muThread: 0.18 });
/** A pipe over the lever: 250 N at 1.2 m, and the load that this torque lifts. */
const PIPE_ARM = 1200;
const PIPE_T = (HAND_MAX * PIPE_ARM) / 1000;
const PIPE = screwJack({ ...CFG0, load: (PIPE_T / D0.Traise) * CFG0.load });

const NUT_MOUNT: ToolChoice[] = [
  ok(
    L('Преса с дорник, гнездото омаслено', 'A press with a mandrel, the seat oiled'),
    L(
      `Правилно. Дорникът натиска яката равномерно и гайката влиза права до рамото. Пресовката H7/r6 на ø${2 * NUT.r} я държи да не се завърти.`,
      `Right. The mandrel presses on the collar evenly and the nut goes in straight down to the shoulder. The H7/r6 press fit on ø${2 * NUT.r} keeps it from turning.`,
    ),
  ),
  bad(
    L('Удари с чук по яката', 'Blows of a hammer on the collar'),
    L(
      'Бронзът е мек: яката се сплесква, гайката влиза накриво и резбата ѝ се изкривява. Винтът после заяжда точно там, където трябва да носи товара.',
      'Bronze is soft: the collar is flattened, the nut goes in crooked and its thread is bent. The screw then binds exactly where it has to carry the load.',
    ),
  ),
];

const NUT_SCREW_MOUNT: ToolChoice[] = [
  ok(
    L('Пробиване и резбоване след пресоването, фиксатор на резбата', 'Drilled and tapped after pressing, thread locker'),
    L(
      'Правилно. Отворът минава през стената на главината и няколко милиметра в гайката, далеч от резбата ѝ. Винтът стои като шпонка между двата детайла.',
      'Right. The hole goes through the wall of the boss and a few millimetres into the nut, well clear of its thread. The screw sits like a key between the two parts.',
    ),
  ),
  bad(
    L('По-дълъг винт – до резбата, „за по-здраво“', 'A longer screw – down to the thread, “to make it tight”'),
    L(
      `Върхът натиска гайката отвътре и издува резбата ѝ: в тази зона хлабината от ${nb(THREAD.ac, 1)} mm изчезва и винтът заяжда при всяко минаване.`,
      `The point pushes the nut in from the outside and bulges its thread: there the ${THREAD.ac.toFixed(1)} mm clearance disappears and the screw binds every time it passes.`,
    ),
  ),
];

const SCREW_MOUNT: ToolChoice[] = [
  ok(
    L('Почистен, намазан с графитна грес, завит на ръка отгоре', 'Cleaned, greased with graphite grease, wound in by hand from the top'),
    L(
      `Правилно. С грес μ ≈ ${nb(CFG0.muThread, 2)} и ръката бута ${nb(D0.hand, 0)} N. Винтът се завива свободно – ако заяжда, гайката е пресована накриво.`,
      `Right. With grease μ ≈ ${CFG0.muThread.toFixed(2)} and the hand pushes ${D0.hand.toFixed(0)} N. The screw winds in freely – if it binds, the nut was pressed in crooked.`,
    ),
  ),
  bad(
    L('Сух, както е от склада', 'Dry, as it came from the store'),
    L(
      `Сух бронз по стомана: μ ≈ ${nb(DRY.cfg.muThread, 2)}. Силата на ръката става ${nb(DRY.hand, 0)} N (над ${HAND_MAX}), КПД пада до ${nb(100 * DRY.eta, 0)} %, а гайката се износва за месеци.`,
      `Dry bronze on steel: μ ≈ ${DRY.cfg.muThread.toFixed(2)}. The hand force becomes ${DRY.hand.toFixed(0)} N (over ${HAND_MAX}), the efficiency falls to ${(100 * DRY.eta).toFixed(0)} %, and the nut wears out in months.`,
    ),
  ),
];

const WASHER_MOUNT: ToolChoice[] = [
  ok(
    L('Отдолу, през отворения корпус, крикът легнал на една страна', 'From underneath, through the open body, the jack laid on its side'),
    L(
      `Правилно. Шайбата ø${2 * STOP.r} минава през отвора на корпуса, но не и през резбата на гайката: при ${LIFT_STOP} mm ход опира в дъното ѝ.`,
      `Right. The washer ø${2 * STOP.r} passes the bore of the body, but not the thread of the nut: at a lift of ${LIFT_STOP} mm it meets the bottom of the nut.`,
    ),
  ),
  bad(
    L('На края на винта преди завиването', 'On the end of the screw before winding it in'),
    L(
      `Тогава шайбата опира в горното чело на гайката и винтът изобщо не може да влезе: тя е по-широка от резбата ø${THREAD.D1}.`,
      `Then the washer meets the top face of the nut and the screw cannot go in at all: it is wider than the thread ø${THREAD.D1}.`,
    ),
  ),
];

const STOP_SCREW_MOUNT: ToolChoice[] = [
  ok(
    L('Ключ шестостен 6, 25 N·m, фиксатор на резбата', 'A 6 mm hex key, 25 N·m, thread locker'),
    L('Правилно. Шайбата се върти с винта и трепери при всяко качване и слизане – без фиксатор винтът се развива.', 'Right. The washer turns with the screw and shakes at every lift and drop – without the locker the screw works loose.'),
  ),
  bad(
    L('На ръка, „там нищо не се натоварва“', 'By hand, “nothing is loaded there”'),
    L(
      'Винтът се развива, шайбата пада в корпуса и нищо не спира винта: при прекалено вдигане той излиза от гайката и товарът пада.',
      'The screw works loose, the washer drops into the body and nothing stops the screw: lifted too far, it comes out of the nut and the load falls.',
    ),
  ),
];

const CAP_MOUNT: ToolChoice[] = [
  ok(
    L('Грес по челото на главата, капачката на шийката', 'Grease on the face of the head, the cap onto the spigot'),
    L(
      `Правилно. Главата се върти под капачката с товара отгоре: в този пръстен отиват ${nb(D0.Tcollar, 0)} N·m от ${nb(D0.Traise, 0)} N·m. Гресът го пази от задиране.`,
      `Right. The head turns under the cap with the load on top: ${D0.Tcollar.toFixed(0)} N·m of the ${D0.Traise.toFixed(0)} N·m go into this ring. The grease keeps it from scoring.`,
    ),
  ),
  bad(
    L('Капачката заварена към главата – да не се губи', 'The cap welded to the head – so that it is never lost'),
    L(
      'Тогава капачката се върти с винта и усуква товара: колата или машината се изплъзва встрани. Капачката трябва да стои, докато винтът се върти.',
      'Then the cap turns with the screw and twists the load: the car or the machine slips sideways. The cap must stand still while the screw turns.',
    ),
  ),
];

const CAP_SCREW_MOUNT: ToolChoice[] = [
  ok(
    L('До канала и половин оборот назад', 'Into the groove and back half a turn'),
    L('Правилно. Върхът стои в канала, без да го допира: капачката не пада при носене, но се върти свободно.', 'Right. The point sits in the groove without touching it: the cap does not fall off when the jack is carried, but turns freely.'),
  ),
  bad(
    L('Затегнат здраво в шийката', 'Tightened hard on the spigot'),
    L('Винтът заклинва капачката към винта – тя се върти заедно с него и усуква товара, както ако е заварена.', 'The screw locks the cap to the screw – it turns with it and twists the load, as if it were welded.'),
  ),
];

const LEVER_MOUNT: ToolChoice[] = [
  ok(
    L(`Лостът на крика, ${ARM} mm до ръката`, `The jack’s own lever, ${ARM} mm to the hand`),
    L(
      `Правилно. С номиналния товар ръката бута ${nb(D0.hand, 0)} N. Ако стане много по-тежко, крикът е претоварен или резбата е суха.`,
      `Right. With the rated load the hand pushes ${D0.hand.toFixed(0)} N. If it becomes much heavier, the jack is overloaded or the thread is dry.`,
    ),
  ),
  bad(
    L(`Тръба върху лоста – ${PIPE_ARM} mm`, `A pipe over the lever – ${PIPE_ARM} mm`),
    L(
      `Със същите ${HAND_MAX} N моментът става ${nb(PIPE_T, 0)} N·m – колкото за ${nb(PIPE.cfg.load / 1000, 0)} kN товар. Тогава гайката е на ${nb(PIPE.pNut, 0)} MPa, а сигурността срещу изкълчване пада до ${nb(PIPE.Sk, 1)} (нужни ${SK_REQUIRED}). Лостът е дълъг точно колкото позволява номиналният товар.`,
      `With the same ${HAND_MAX} N the torque becomes ${PIPE_T.toFixed(0)} N·m – enough for a load of ${(PIPE.cfg.load / 1000).toFixed(0)} kN. Then the nut is at ${PIPE.pNut.toFixed(0)} MPa and the safety against buckling falls to ${PIPE.Sk.toFixed(1)} (${SK_REQUIRED} needed). The lever is as long as the rated load allows.`,
    ),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 70,
  steps: [
    {
      partId: 'nut',
      requires: ['body'],
      hint: L('Гайката се пресова отгоре в главината на корпуса.', 'The nut is pressed into the boss of the body from the top.'),
      removeHint: L('Винтът минава през нея, а стопорният винт я държи – първо свалете тях.', 'The screw passes through it and the grub screw holds it – take them off first.'),
      mount: NUT_MOUNT,
    },
    {
      partId: 'nutScrew',
      requires: ['nut'],
      hint: L('Стопорният винт минава през главината в гайката – първо пресовайте гайката.', 'The grub screw goes through the boss into the nut – press the nut in first.'),
      mount: NUT_SCREW_MOUNT,
    },
    {
      partId: 'screw',
      requires: ['nut'],
      hint: L('Винтът се завива отгоре в гайката – първо поставете гайката.', 'The screw winds into the nut from the top – fit the nut first.'),
      removeHint: L('Шайбата под него, капачката и лостът са на винта – първо свалете тях.', 'The washer under it, the cap and the lever are on the screw – take them off first.'),
      mount: SCREW_MOUNT,
    },
    {
      partId: 'stopWasher',
      requires: ['screw'],
      hint: L('Шайбата се слага отдолу на края на винта – първо завийте винта.', 'The washer goes on the end of the screw from underneath – wind the screw in first.'),
      removeHint: L('Винтът ѝ я държи – първо го развийте.', 'Its screw holds it – undo the screw first.'),
      mount: WASHER_MOUNT,
    },
    {
      partId: 'stopScrew',
      requires: ['stopWasher'],
      hint: L('Винтът минава през шайбата в челото на винта – първо поставете шайбата.', 'The screw goes through the washer into the end of the screw – fit the washer first.'),
      mount: STOP_SCREW_MOUNT,
    },
    {
      partId: 'cap',
      requires: ['screw'],
      hint: L('Капачката се надява на шийката на винта – първо поставете винта.', 'The cap goes onto the spigot of the screw – fit the screw first.'),
      removeHint: L('Стопорният ѝ винт е в канала – първо го развийте.', 'Its grub screw is in the groove – undo it first.'),
      mount: CAP_MOUNT,
    },
    {
      partId: 'capScrew',
      requires: ['cap'],
      hint: L('Винтът минава през стената на капачката в канала – първо поставете капачката.', 'The screw goes through the wall of the cap into the groove – fit the cap first.'),
      mount: CAP_SCREW_MOUNT,
    },
    {
      partId: 'lever',
      requires: ['screw'],
      hint: L('Лостът минава през напречния отвор в главата – първо поставете винта.', 'The lever goes through the cross hole in the head – fit the screw first.'),
      mount: LEVER_MOUNT,
    },
  ],
};
