/**
 * Lesson on power screws at three levels (docs/education-framework.md), told through a hand screw jack: what a
 * power screw does, the thread as a wedge, the torque of the thread and of the collar, self-locking and the
 * efficiency, the flank pressure of the nut, the stress in the screw, buckling, and what goes wrong in service; then
 * the lever as a beam on the edges of its hole, the path of the load through the nut and what gives way first under
 * overload. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  collarTorque,
  columnBuckling,
  nutFlankPressure,
  nutThreadsNeeded,
  screwEfficiency,
  screwFrictionAngle,
  screwLeadAngle,
  screwThreadTorque,
  TETMAJER,
  vonMisesBendingTorsion,
} from '../../core/engineering';
import { ARM, BRG_51105, CAP, CFG0, D0, E_STEEL, HAND_MAX, LEVER, LEVER_STEEL, LIFT, LOAD, MU_COLLAR, NUT_H, NUT_Z, P_NUT, SCREW, SK_REQUIRED, THREAD, screwJack } from './params';
import { jackForces } from './forces';
import { failureLoads } from './overload';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const kN = LOAD / 1000;
const BRG = screwJack({ ...CFG0, collar: 'bearing' });
const TWO = screwJack({ ...CFG0, starts: 2 });
const DRY = screwJack({ ...CFG0, muThread: 0.18 });
const UP = jackForces(D0, 1);
const FL = failureLoads(D0);

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Ходовият винт** превръща въртене в праволинейно движение и малка сила на ръката – в голяма сила по оста. Той е винт и гайка, както при болта, но резбата му е направена да се движи под товар, а не да стяга.',
        'A **power screw** turns rotation into a straight motion, and a small force of the hand into a large force along the axis. It is a screw and a nut, as in a bolt, but its thread is made to move under load, not to clamp.',
      ),
      p(
        `В модела това е ръчен винтов крик за ${kN} kN (3 t) с ход ${LIFT} mm: чугунен корпус, бронзова гайка, винт Tr ${THREAD.d}×${THREAD.P} от C45, лост ø${2 * LEVER.r} и капачка, на която стои товарът.`,
        `In the model it is a hand screw jack for ${kN} kN (3 t) with a lift of ${LIFT} mm: a cast-iron body, a bronze nut, a Tr ${THREAD.d}×${THREAD.P} screw of C45, a ø${2 * LEVER.r} lever and a cap the load sits on.`,
        'intermediate',
      ),
      p(
        'Ходовите резби са трапецовидни (ISO 2904, 30°), упорни (едната страна почти права, за товар в една посока) и правоъгълни. Сферичният винт заменя триенето при плъзгане с търкаляне на топки.',
        'Power-screw threads are trapezoidal (ISO 2904, 30°), buttress (one flank nearly square, for a load one way) and square. A ball screw replaces the sliding friction with balls that roll.',
        'engineer',
      ),
    ],
    purpose: [
      p(
        'Да вдигне, натисне или премести нещо тежко бавно и точно – и да го задържи там без спирачка.',
        'To lift, press or move something heavy slowly and precisely – and to hold it there without a brake.',
      ),
      p(
        `Крикът вдига кола, машина или греда с ${nb(D0.hand, 0)} N на ръката – ${nb(LOAD / D0.hand, 0)} пъти по-малко от товара. Пуснат, той не слиза: резбата е самоспираща.`,
        `The jack lifts a car, a machine or a beam with ${ne(D0.hand, 0)} N at the hand – ${ne(LOAD / D0.hand, 0)} times less than the load. Let go, it does not come down: the thread is self-locking.`,
        'intermediate',
      ),
    ],
    components: [
      p(
        'Корпус с широка основа, гайка, пресована в горния му край, винт с глава с напречни отвори, лост, капачка (опора на товара) и ограничителна шайба на долния край на винта.',
        'A body with a wide foot, a nut pressed into its top, a screw with a cross-holed head, a lever, a cap (the seat of the load) and a stop washer on the lower end of the screw.',
      ),
      p(
        `Гайката е от бронз CuSn12, висока ${NUT_H} mm (${NUT_Z} навивки), застопорена с винт M8. Капачката лежи на пръстен ø${2 * CAP.ringR} върху главата и не се върти с винта – товарът не се усуква.`,
        `The nut is bronze CuSn12, ${NUT_H} mm high (${NUT_Z} threads), locked by an M8 grub screw. The cap rests on a ø${2 * CAP.ringR} ring on the head and does not turn with the screw – the load is not twisted.`,
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Резбата е клин, навит около винта. Всеки оборот на лоста бута товара по клина с една стъпка нагоре. Колкото по-полегат е клинът, толкова по-малка е силата – и толкова повече обороти.',
        'A thread is a wedge wound round the screw. Every turn of the lever pushes the load one pitch up the wedge. The flatter the wedge, the smaller the force – and the more turns it takes.',
      ),
      p(
        `Ъгълът на подема е φ = atan(P / (π·d₂)) = ${nb(D0.phi, 2)}°. Триенето се добавя като ъгъл ρ′ = atan(μ / cos 15°) = ${nb(D0.rho, 2)}°: моментът в резбата е T = F·d₂/2·tan(φ + ρ′). Към него идва триенето под капачката.`,
        `The lead angle is φ = atan(P / (π·d₂)) = ${ne(D0.phi, 2)}°. The friction is added as an angle ρ′ = atan(μ / cos 15°) = ${ne(D0.rho, 2)}°: the torque in the thread is T = F·d₂/2·tan(φ + ρ′). The friction under the cap comes on top.`,
        'intermediate',
      ),
      p(
        'Щом φ < ρ′, товарът не може да завърти винта обратно: резбата е самоспираща. Цената е КПД под 50 % – повече от половината работа на ръката става топлина в резбата и пръстена.',
        'Once φ < ρ′ the load cannot turn the screw back: the thread is self-locking. The price is an efficiency below 50 % – more than half the work of the hand becomes heat in the thread and the collar.',
        'engineer',
      ),
      p(
        `Лостът минава свободно през отвора на главата ø${2 * SCREW.headR} и опира в двата му ръба: това е греда на две опори с конзола. При ${nb(D0.hand, 0)} N на ${ARM} mm близкият ръб натиска обратно с ${nb(UP.R1, 0)} N, а далечният – с ${nb(UP.R2, 0)} N, ${nb(UP.R1 / UP.hand, 0)} пъти ръката. Огъващият момент е най-голям при челото на главата: ${nb(D0.Mlever, 1)} N·m.`,
        `The lever runs loose through the ø${2 * SCREW.headR} hole of the head and bears on its two edges: it is a beam on two supports with an overhang. With ${ne(D0.hand, 0)} N at ${ARM} mm the near edge pushes back with ${ne(UP.R1, 0)} N and the far one with ${ne(UP.R2, 0)} N, ${ne(UP.R1 / UP.hand, 0)} times the hand. The bending moment is largest at the face of the head: ${ne(D0.Mlever, 1)} N·m.`,
        'intermediate',
      ),
      p(
        `Товарът минава от капачката надолу по винта непроменен – σv = ${nb(D0.sigmaV, 1)} MPa по цялата дължина над гайката. В гайката навивките го предават една по една на бронза и под нея винтът не носи нищо. Усукването добавя към натиска само ${nb(100 * (D0.sigmaV / D0.sigma - 1), 0)} %.`,
        `The load goes from the cap down the screw unchanged – σv = ${ne(D0.sigmaV, 1)} MPa along the whole length above the nut. In the nut the threads hand it to the bronze one by one, and below it the screw carries nothing. The torsion adds only ${ne(100 * (D0.sigmaV / D0.sigma - 1), 0)} % to the compression.`,
        'engineer',
      ),
    ],
    sequence: [
      p(
        'Крикът се слага на твърда основа под точката за повдигане. Лостът се върти – винтът се качва в гайката, капачката опира в товара и го вдига. За спускане лостът се върти обратно.',
        'The jack is set on firm ground under the lifting point. The lever is turned – the screw climbs in the nut, the cap meets the load and lifts it. To lower, the lever is turned back.',
      ),
      p(
        `Целият ход ${LIFT} mm е ${nb(D0.turns, 0)} оборота. В края шайбата под винта опира в гайката – винтът не може да излезе.`,
        `The whole lift of ${LIFT} mm is ${ne(D0.turns, 0)} turns. At the end the washer under the screw meets the nut – the screw cannot come out.`,
        'intermediate',
      ),
    ],
    applications: [
      p(
        'Крикове и подпори, менгемета и струбцини, преси, вентили със шпиндел, ходови винтове на стругове, регулиращи механизми, затвори на шлюзове.',
        'Jacks and props, vices and clamps, presses, spindle valves, the lead screws of lathes, adjusting mechanisms, sluice gates.',
      ),
      p(
        'Където движението трябва да е бързо и с малко загуби (CNC машини, електрически актуатори) – сферичен винт; където трябва да държи само – трапецовиден.',
        'Where the motion must be fast and with little loss (CNC machines, electric actuators) – a ball screw; where it must hold by itself – a trapezoidal one.',
        'intermediate',
      ),
    ],
    advantages: [
      p('Огромно предаване на сила, просто и евтино, самоспиращо, тихо, точно позициониране.', 'A huge gain in force, simple and cheap, self-locking, quiet, precise positioning.'),
      p(
        'Един винт и една гайка – няма зъбни колела, лагери и спирачка. Износва се гайката, а тя се сменя евтино.',
        'One screw and one nut – no gears, no bearings, no brake. The nut wears, and it is cheap to replace.',
        'intermediate',
      ),
    ],
    disadvantages: [
      p('Бавно: много обороти за малко ход. Нисък КПД – голяма част от работата е триене.', 'Slow: many turns for a little travel. Low efficiency – much of the work goes into friction.'),
      p(
        `При пълен ход дългият тънък винт е колона: товар накриво или удар го изкълчва. Сигурността срещу изкълчване тук е ${nb(D0.Sk, 2)}, а срещу провлачане – ${nb(D0.S, 1)}.`,
        `At full lift the long slender screw is a column: a tilted load or a knock buckles it. The safety against buckling here is ${ne(D0.Sk, 2)}, against yielding ${ne(D0.S, 1)}.`,
        'engineer',
      ),
    ],
    failures: [
      p(
        '**Износване на гайката**: без грес или при претоварване бронзовите навивки изтъняват, хлабината расте и накрая резбата „прескача“. **Изкълчване** на винта при пълен ход и наклонен товар.',
        '**Wear of the nut**: without grease or when overloaded the bronze threads thin, the play grows and at last the thread strips. **Buckling** of the screw at full lift with a tilted load.',
      ),
      p(
        `Тръба върху лоста: при ${HAND_MAX} N на 1,2 m моментът е 300 N·m – крикът вдига около 68 kN, двойно над номиналното, налягането в гайката става 23 MPa. Огънат лост е предупреждение.`,
        `A pipe over the lever: ${HAND_MAX} N at 1.2 m is 300 N·m – the jack lifts about 68 kN, twice its rating, and the pressure in the nut climbs to 23 MPa. A bent lever is a warning.`,
        'intermediate',
      ),
      p(
        'Задиране на резбата (стомана по стомана без масло), пукнатина в чугунения корпус от удар, ръжда по винта, която стърже бронза.',
        'Galling of the thread (steel on steel with no oil), a crack in the cast body from a knock, rust on the screw that scrapes the bronze.',
        'engineer',
      ),
      p(
        `При претоварване първа стига границата си гайката: ${P_NUT} MPa още при ${nb(FL.nut, 1)} kN – ходовият винт се оразмерява от износването. При ${nb(FL.hand, 1)} kN един човек вече не го върти. С тръба на лоста се продължава: лостът се огъва при ${nb(FL.lever, 1)} kN, винтът се провлича при ${nb(FL.screw, 1)} kN и при пълен ход се изкълчва при ${nb(FL.buckling, 1)} kN. Бронзовите фланкове биха се смачкали чак при ${nb(FL.flanks, 0)} kN.`,
        `Under overload the nut reaches its limit first: ${P_NUT} MPa already at ${ne(FL.nut, 1)} kN – a power screw is sized by wear. At ${ne(FL.hand, 1)} kN one man can no longer turn it. With a pipe on the lever it goes on: the lever bends at ${ne(FL.lever, 1)} kN, the screw yields at ${ne(FL.screw, 1)} kN and at full lift buckles at ${ne(FL.buckling, 1)} kN. The bronze flanks would be crushed only at ${ne(FL.flanks, 0)} kN.`,
        'intermediate',
      ),
    ],
    diagnostics: [
      p(
        'Аксиалната хлабина се проверява, като винтът се дърпа нагоре и надолу при неподвижен лост: нова гайка има около 0,3 mm, износена – над 1 mm.',
        'The axial play is checked by pulling the screw up and down with the lever held: a new nut has about 0.3 mm, a worn one over 1 mm.',
      ),
      p(
        'Винтът се проверява за права с линия и за следи от задиране по фланковете. Крик, който слиза сам под товар, е с износена или омазнена с неподходящо масло резба.',
        'The screw is checked for straightness with a straight edge and for galling marks on the flanks. A jack that comes down by itself under load has a worn thread or one oiled with the wrong oil.',
        'intermediate',
      ),
      p(
        'Огънат лост значи, че крикът е бил претоварен с тръба: лостът поддава около два пъти над номиналния товар, много преди винта. Лостът се сменя, а винтът се проверява за права и гайката – за хлабина. Ръбовете на отвора в главата не трябва да са смачкани или с наслояване.',
        'A bent lever means the jack was overloaded with a pipe: the lever gives way at about twice the rated load, long before the screw. The lever is replaced, the screw checked for straightness and the nut for play. The edges of the hole in the head must not be crushed or built up.',
        'intermediate',
      ),
    ],
    maintenance: [
      p(
        'Резбата и пръстенът под капачката се гресират редовно; винтът се пази от прах и пясък. След работа крикът се спуска докрай.',
        'The thread and the ring under the cap are greased regularly; the screw is kept free of dust and sand. After work the jack is wound fully down.',
      ),
      p(
        'Крикът се проверява с 1,25 пъти номиналния товар при пълен ход. Износената гайка се сменя заедно с проверка на винта – нова гайка на изтъркан винт трае кратко.',
        'The jack is proof-tested at 1.25 times its rating at full lift. A worn nut is replaced along with a check of the screw – a new nut on a worn screw does not last.',
        'intermediate',
      ),
    ],
  },
  formulas: [
    {
      id: 'lead',
      name: L('Ъгъл на подема', 'Lead angle'),
      expression: 'tan φ = P_h / (π · d₂),  P_h = n · P',
      symbols: [
        { symbol: 'P', meaning: L('стъпка на резбата', 'pitch of the thread'), unit: 'mm' },
        { symbol: 'n', meaning: L('брой заходи', 'number of starts'), unit: '–' },
        { symbol: 'd₂', meaning: L('среден диаметър на резбата', 'pitch diameter'), unit: 'mm' },
      ],
      level: 'beginner',
      source: 'ISO 2904',
    },
    {
      id: 'hand',
      name: L('Сила на ръката', 'Force of the hand'),
      expression: 'F_h = T / L',
      symbols: [
        { symbol: 'T', meaning: L('момент на винта', 'torque on the screw'), unit: 'N·m' },
        { symbol: 'L', meaning: L('рамо до ръката', 'arm to the hand'), unit: 'm' },
      ],
      level: 'beginner',
    },
    {
      id: 'thread',
      name: L('Момент в резбата', 'Torque in the thread'),
      expression: 'T_р = F · d₂/2 · tan(φ + ρ′),  ρ′ = atan(μ / cos β)',
      symbols: [
        { symbol: 'F', meaning: L('аксиален товар', 'axial load'), unit: 'N' },
        { symbol: 'ρ′', meaning: L('приведен ъгъл на триене', 'friction angle of the flank'), unit: '°' },
        { symbol: 'β', meaning: L('половината ъгъл на профила, 15° за трапецовидна', 'half the profile angle, 15° for trapezoidal'), unit: '°' },
      ],
      level: 'intermediate',
    },
    {
      id: 'collar',
      name: L('Момент на опорния пръстен', 'Torque of the collar'),
      expression: 'T_п = μ_п · F · r_μ,  r_μ = (D³ − d³) / (3 · (D² − d²))',
      symbols: [
        { symbol: 'μ_п', meaning: L('триене на пръстена', 'friction of the collar'), unit: '–' },
        { symbol: 'D, d', meaning: L('външен и вътрешен диаметър на пръстена', 'outer and inner diameter of the ring'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'nut',
      name: L('Налягане по фланковете', 'Flank pressure'),
      expression: 'p = F / (z · π · d₂ · H₁) ≤ p_доп',
      symbols: [
        { symbol: 'z', meaning: L('брой навивки в гайката', 'number of threads in the nut'), unit: '–' },
        { symbol: 'H₁', meaning: L('височина на допиране, P/2', 'height of contact, P/2'), unit: 'mm' },
        { symbol: 'p_доп', meaning: L('допустимо налягане (бронз по стомана, бавно: 10)', 'allowed pressure (bronze on steel, slow: 10)'), unit: 'MPa' },
      ],
      level: 'intermediate',
    },
    {
      id: 'eta',
      name: L('КПД и самоспиране', 'Efficiency and self-locking'),
      expression: 'η = tan φ / tan(φ + ρ′),  самоспиране при φ < ρ′',
      symbols: [
        { symbol: 'η', meaning: L('КПД на резбата', 'efficiency of the thread'), unit: '–' },
        { symbol: 'φ', meaning: L('ъгъл на подема', 'lead angle'), unit: '°' },
      ],
      level: 'engineer',
    },
    {
      id: 'stress',
      name: L('Еквивалентно напрежение във винта', 'Equivalent stress in the screw'),
      expression: 'σ = F / A₃,  τ = 16 · T_р / (π · d₃³),  σv = √(σ² + 3τ²)',
      symbols: [
        { symbol: 'd₃', meaning: L('вътрешен диаметър на винта', 'minor diameter of the screw'), unit: 'mm' },
        { symbol: 'A₃', meaning: L('сечение при d₃', 'section at d₃'), unit: 'mm²' },
      ],
      level: 'engineer',
    },
    {
      id: 'buckling',
      name: L('Изкълчване', 'Buckling'),
      expression: 'λ = 4 · K · L / d₃;  λ ≥ λ_p: σ_k = π²E/λ²;  λ₀ ≤ λ < λ_p: σ_k = a − b·λ',
      symbols: [
        { symbol: 'K', meaning: L('коефициент на дължината (2 – запънат и свободен)', 'length factor (2 – fixed and free)'), unit: '–' },
        { symbol: 'λ', meaning: L('стройност', 'slenderness'), unit: '–' },
        { symbol: 'a, b', meaning: L('правата на Тетмайер за стоманата', 'the Tetmajer line of the steel'), unit: 'MPa' },
      ],
      level: 'engineer',
    },
    {
      id: 'lever-edges',
      name: L('Лостът в отвора на главата', 'The lever in the hole of the head'),
      expression: 'R₁,₂ = F_h · (a/r ± 1) / 2;  M = F_h · (a − r);  σ = 32 · M / (π · d³)',
      symbols: [
        { symbol: 'a', meaning: L('рамо на ръката от оста', 'arm of the hand from the axis'), unit: 'mm' },
        { symbol: 'r', meaning: L('радиус на главата (половината от отвора)', 'radius of the head (half the hole)'), unit: 'mm' },
        { symbol: 'R₁, R₂', meaning: L('сили на близкия и далечния ръб', 'forces of the near and the far edge'), unit: 'N' },
        { symbol: 'd', meaning: L('диаметър на лоста', 'diameter of the lever'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'fail-load',
      name: L('Товар, при който поддава гайката', 'Load at which the nut gives way'),
      expression: 'F_пред = p_доп · z · π · d₂ · H₁;  всяка проверка: F_пред = F · граница / стойност',
      symbols: [
        { symbol: 'p_доп', meaning: L('допустимо налягане по фланковете', 'allowed pressure on the flanks'), unit: 'MPa' },
        { symbol: 'F_пред', meaning: L('товар, при който проверката стига границата си', 'load at which the check reaches its limit'), unit: 'N' },
      ],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'lead-model',
      title: L('Ъгъл на подема на Tr 32×6', 'Lead angle of Tr 32×6'),
      level: 'beginner',
      given: [
        { symbol: 'P', value: THREAD.P, unit: 'mm' },
        { symbol: 'd₂', value: THREAD.d2, unit: 'mm' },
        { symbol: 'n', value: 1, unit: '–' },
      ],
      steps: [
        L('d₂ = d − P/2 = 32 − 3 = 29 mm. π · 29 = 91,1 mm е дължината на една навивка.', 'd₂ = d − P/2 = 32 − 3 = 29 mm. π · 29 = 91.1 mm is the length of one turn.'),
        L('tan φ = 6 / 91,1 = 0,0659; φ = 3,77°.', 'tan φ = 6 / 91.1 = 0.0659; φ = 3.77°.'),
      ],
      answer: { symbol: 'φ', value: 3.768, unit: '°' },
      compute: (g) => screwLeadAngle(g.P, g['d₂'], g.n),
    },
    {
      id: 'hand-model',
      title: L('Сила на ръката', 'Force of the hand'),
      level: 'beginner',
      given: [
        { symbol: 'T', value: 131.9, unit: 'N·m' },
        { symbol: 'L', value: ARM / 1000, unit: 'm' },
      ],
      steps: [L('F_h = 131,9 / 0,55 = 240 N – колкото тежат 24 kg, срещу 30 000 N товар.', 'F_h = 131.9 / 0.55 = 240 N – the weight of 24 kg, against a 30 000 N load.')],
      answer: { symbol: 'F_h', value: 239.8, unit: 'N' },
      compute: (g) => g.T / g.L,
    },
    {
      id: 'thread-model',
      title: L('Момент в резбата при 30 kN', 'Torque in the thread at 30 kN'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'd₂', value: THREAD.d2, unit: 'mm' },
        { symbol: 'φ', value: 3.768, unit: '°' },
        { symbol: 'μ', value: CFG0.muThread, unit: '–' },
      ],
      steps: [
        L('ρ′ = atan(0,10 / cos 15°) = atan(0,1035) = 5,91°.', 'ρ′ = atan(0.10 / cos 15°) = atan(0.1035) = 5.91°.'),
        L('T_р = 30 000 · 0,0145 m · tan(9,68°) = 435 · 0,1705 = 74,2 N·m.', 'T_t = 30 000 · 0.0145 m · tan(9.68°) = 435 · 0.1705 = 74.2 N·m.'),
      ],
      answer: { symbol: 'T_р', value: 74.19, unit: 'N·m' },
      compute: (g) => screwThreadTorque(g.F, g['d₂'], g['φ'], screwFrictionAngle(g['μ'])).raise,
    },
    {
      id: 'collar-model',
      title: L('Триене под капачката', 'Friction under the cap'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'μ_п', value: MU_COLLAR, unit: '–' },
        { symbol: 'D', value: 2 * CAP.ringR, unit: 'mm' },
        { symbol: 'd', value: 2 * CAP.boreR, unit: 'mm' },
      ],
      steps: [
        L('r_μ = (40³ − 22,5³) / (3 · (40² − 22,5²)) = 52 610 / 3281 = 16,0 mm.', 'r_μ = (40³ − 22.5³) / (3 · (40² − 22.5²)) = 52 610 / 3281 = 16.0 mm.'),
        L('T_п = 0,12 · 30 000 · 0,016 = 57,7 N·m – почти колкото резбата. Общо 131,9 N·m.', 'T_c = 0.12 · 30 000 · 0.016 = 57.7 N·m – almost as much as the thread. 131.9 N·m in all.'),
      ],
      answer: { symbol: 'T_п', value: 57.72, unit: 'N·m' },
      compute: (g) => collarTorque(g.F, g['μ_п'], g.D, g.d),
    },
    {
      id: 'nut-model',
      title: L('Налягане в бронзовата гайка', 'Pressure in the bronze nut'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'z', value: NUT_Z, unit: '–' },
        { symbol: 'd₂', value: THREAD.d2, unit: 'mm' },
        { symbol: 'H₁', value: THREAD.H1, unit: 'mm' },
      ],
      steps: [
        L('Площ на всички фланкове: 11 · π · 29 · 3 = 3007 mm².', 'Area of all the flanks: 11 · π · 29 · 3 = 3007 mm².'),
        L('p = 30 000 / 3007 = 9,98 MPa ≤ 10 MPa – гайката е точно толкова висока, колкото трябва.', 'p = 30 000 / 3007 = 9.98 MPa ≤ 10 MPa – the nut is exactly as high as it has to be.'),
      ],
      answer: { symbol: 'p', value: 9.978, unit: 'MPa' },
      compute: (g) => nutFlankPressure(g.F, g['d₂'], g['H₁'], g.z),
    },
    {
      id: 'eta-model',
      title: L('КПД и самоспиране', 'Efficiency and self-locking'),
      level: 'engineer',
      given: [
        { symbol: 'φ', value: 3.768, unit: '°' },
        { symbol: 'ρ′', value: 5.911, unit: '°' },
      ],
      steps: [
        L('η = tan 3,77° / tan 9,68° = 0,0659 / 0,1705 = 0,386.', 'η = tan 3.77° / tan 9.68° = 0.0659 / 0.1705 = 0.386.'),
        L('φ = 3,77° < ρ′ = 5,91°: самоспираща. С пръстена КПД на крика пада на 0,217.', 'φ = 3.77° < ρ′ = 5.91°: self-locking. With the collar the efficiency of the jack drops to 0.217.'),
      ],
      answer: { symbol: 'η', value: 0.3862, unit: '–' },
      compute: (g) => screwEfficiency(g['φ'], g['ρ′']).eta,
    },
    {
      id: 'stress-model',
      title: L('Напрежение във винта', 'Stress in the screw'),
      level: 'engineer',
      given: [
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'T_р', value: 74.19, unit: 'N·m' },
        { symbol: 'd₃', value: THREAD.d3, unit: 'mm' },
      ],
      steps: [
        L('A₃ = π · 25² / 4 = 490,9 mm²; σ = 30 000 / 490,9 = 61,1 MPa.', 'A₃ = π · 25² / 4 = 490.9 mm²; σ = 30 000 / 490.9 = 61.1 MPa.'),
        L('τ = 16 · 74 190 / (π · 25³) = 24,2 MPa.', 'τ = 16 · 74 190 / (π · 25³) = 24.2 MPa.'),
        L('σv = √(61,1² + 3 · 24,2²) = 74,1 MPa; при Re = 305 MPa сигурността е 4,1.', 'σv = √(61.1² + 3 · 24.2²) = 74.1 MPa; at Re = 305 MPa the safety is 4.1.'),
      ],
      answer: { symbol: 'σv', value: 74.08, unit: 'MPa' },
      compute: (g) => vonMisesBendingTorsion(g.F / ((Math.PI * g['d₃'] ** 2) / 4), (16 * g['T_р'] * 1000) / (Math.PI * g['d₃'] ** 3)),
    },
    {
      id: 'buckling-model',
      title: L('Изкълчване при пълен ход', 'Buckling at full lift'),
      level: 'engineer',
      given: [
        { symbol: 'L', value: D0.free, unit: 'mm' },
        { symbol: 'd₃', value: THREAD.d3, unit: 'mm' },
        { symbol: 'K', value: 2, unit: '–' },
      ],
      steps: [
        L('λ = 4 · 2 · 265 / 25 = 84,8 – между λ₀ = 60 и λ_p = 89: важи Тетмайер.', 'λ = 4 · 2 · 265 / 25 = 84.8 – between λ₀ = 60 and λ_p = 89: Tetmajer applies.'),
        L('σ_k = 335 − 0,62 · 84,8 = 282 MPa. Сигурност 282 / 61,1 = 4,6 ≥ 3,5.', 'σ_k = 335 − 0.62 · 84.8 = 282 MPa. Safety 282 / 61.1 = 4.6 ≥ 3.5.'),
      ],
      answer: { symbol: 'σ_k', value: 282.4, unit: 'MPa' },
      compute: (g) => columnBuckling(g.L, g['d₃'], g.K, E_STEEL, TETMAJER.E335).sigmaK,
    },
    {
      id: 'lever-model',
      title: L('Силата на ръба на отвора', 'The force on the edge of the hole'),
      level: 'intermediate',
      given: [
        { symbol: 'F_h', value: 239.8, unit: 'N' },
        { symbol: 'a', value: ARM, unit: 'mm' },
        { symbol: 'r', value: SCREW.headR, unit: 'mm' },
      ],
      steps: [
        L('Моментите около далечния ръб: R₁ · 2r = F_h · (a + r), значи R₁ = F_h · (a/r + 1) / 2.', 'Moments about the far edge: R₁ · 2r = F_h · (a + r), so R₁ = F_h · (a/r + 1) / 2.'),
        L('R₁ = 239,8 · (550 / 26 + 1) / 2 = 239,8 · 11,08 = 2657 N; далечният ръб R₂ = R₁ − F_h = 2417 N.', 'R₁ = 239.8 · (550 / 26 + 1) / 2 = 239.8 · 11.08 = 2657 N; the far edge R₂ = R₁ − F_h = 2417 N.'),
        L('Ръбът носи 11 пъти ръката – затова отворът се прави гладък и с фаски.', 'The edge carries 11 times the hand – that is why the hole is made smooth and chamfered.'),
      ],
      answer: { symbol: 'R₁', value: 2657, unit: 'N' },
      compute: (g) => (g['F_h'] * (g.a / g.r + 1)) / 2,
    },
    {
      id: 'nut-limit',
      title: L('Кога гайката стига 10 MPa', 'When the nut reaches 10 MPa'),
      level: 'engineer',
      given: [
        { symbol: 'p_доп', value: P_NUT, unit: 'MPa' },
        { symbol: 'z', value: NUT_Z, unit: '–' },
        { symbol: 'd₂', value: THREAD.d2, unit: 'mm' },
        { symbol: 'H₁', value: THREAD.H1, unit: 'mm' },
      ],
      steps: [
        L('Площта на всички фланкове е z · π · d₂ · H₁ = 11 · π · 29 · 3 = 3007 mm².', 'The area of all the flanks is z · π · d₂ · H₁ = 11 · π · 29 · 3 = 3007 mm².'),
        L('F_пред = 10 · 3007 = 30 070 N = 30,1 kN – точно номиналът. Гайката е оразмерена от износването, а винтът издържа до 123 kN.', 'F_lim = 10 · 3007 = 30 070 N = 30.1 kN – exactly the rating. The nut is sized by wear, while the screw holds up to 123 kN.'),
      ],
      answer: { symbol: 'F_пред', value: 30065, unit: 'N' },
      compute: (g) => g['p_доп'] * g.z * Math.PI * g['d₂'] * g['H₁'],
    },
  ],
  exercises: [
    {
      id: 'lead-40',
      level: 'beginner',
      prompt: L('Какъв е ъгълът на подема на Tr 40×7 (d₂ = 36,5 mm) с един заход?', 'What is the lead angle of Tr 40×7 (d₂ = 36.5 mm) with one start?'),
      given: [
        { symbol: 'P', value: 7, unit: 'mm' },
        { symbol: 'd₂', value: 36.5, unit: 'mm' },
      ],
      answer: { symbol: 'φ', unit: '°' },
      hint: L('tan φ = P / (π · d₂)', 'tan φ = P / (π · d₂)'),
      explain: L('7 / (π · 36,5) = 0,0610; φ = 3,49°.', '7 / (π · 36.5) = 0.0610; φ = 3.49°.'),
      solve: (g) => screwLeadAngle(g.P, g['d₂'], 1),
    },
    {
      id: 'turns-200',
      level: 'beginner',
      prompt: L('Колко оборота трябват на винт със стъпка 7 mm за ход 200 mm?', 'How many turns does a screw with a 7 mm pitch need for a 200 mm lift?'),
      given: [
        { symbol: 'H', value: 200, unit: 'mm' },
        { symbol: 'P', value: 7, unit: 'mm' },
      ],
      answer: { symbol: 'N', unit: '–' },
      hint: L('N = H / P', 'N = H / P'),
      explain: L('200 / 7 = 28,6 оборота.', '200 / 7 = 28.6 turns.'),
      solve: (g) => g.H / g.P,
    },
    {
      id: 'rho-15',
      level: 'intermediate',
      prompt: L('Какъв е ъгълът на триене ρ′ на трапецовидна резба при μ = 0,15?', 'What is the friction angle ρ′ of a trapezoidal thread at μ = 0.15?'),
      given: [{ symbol: 'μ', value: 0.15, unit: '–' }],
      answer: { symbol: 'ρ′', unit: '°' },
      hint: L('ρ′ = atan(μ / cos 15°)', 'ρ′ = atan(μ / cos 15°)'),
      explain: L('0,15 / 0,966 = 0,155; ρ′ = 8,83°.', '0.15 / 0.966 = 0.155; ρ′ = 8.83°.'),
      solve: (g) => screwFrictionAngle(g['μ']),
    },
    {
      id: 'nut-50',
      level: 'intermediate',
      prompt: L('Колко навивки трябват на бронзова гайка за 50 kN на Tr 40×7 (d₂ = 36,5, H₁ = 3,5 mm) при 10 MPa?', 'How many threads does a bronze nut need for 50 kN on Tr 40×7 (d₂ = 36.5, H₁ = 3.5 mm) at 10 MPa?'),
      given: [
        { symbol: 'F', value: 50000, unit: 'N' },
        { symbol: 'd₂', value: 36.5, unit: 'mm' },
        { symbol: 'H₁', value: 3.5, unit: 'mm' },
        { symbol: 'p', value: P_NUT, unit: 'MPa' },
      ],
      answer: { symbol: 'z', unit: '–' },
      hint: L('z = F / (π · d₂ · H₁ · p), закръглено нагоре', 'z = F / (π · d₂ · H₁ · p), rounded up'),
      explain: L('50 000 / (π · 36,5 · 3,5 · 10) = 12,5 → 13 навивки, гайка 91 mm.', '50 000 / (π · 36.5 · 3.5 · 10) = 12.5 → 13 threads, a 91 mm nut.'),
      solve: (g) => nutThreadsNeeded(g.F, g['d₂'], g['H₁'], g.p),
    },
    {
      id: 'two-starts',
      level: 'engineer',
      prompt: L('Какъв е ъгълът на подема на Tr 32×12 (P6) с два захода? Самоспираща ли е при ρ′ = 5,9°?', 'What is the lead angle of Tr 32×12 (P6) with two starts? Is it self-locking at ρ′ = 5.9°?'),
      given: [
        { symbol: 'P', value: THREAD.P, unit: 'mm' },
        { symbol: 'd₂', value: THREAD.d2, unit: 'mm' },
        { symbol: 'n', value: 2, unit: '–' },
      ],
      answer: { symbol: 'φ', unit: '°' },
      hint: L('P_h = n · P = 12 mm', 'P_h = n · P = 12 mm'),
      explain: L('tan φ = 12 / (π · 29) = 0,1317; φ = 7,50° > 5,9° – не е самоспираща.', 'tan φ = 12 / (π · 29) = 0.1317; φ = 7.50° > 5.9° – not self-locking.'),
      solve: (g) => screwLeadAngle(g.P, g['d₂'], g.n),
    },
    {
      id: 'euler-120',
      level: 'engineer',
      prompt: L('Стоманен винт има стройност λ = 120. Какво е критичното напрежение по Ойлер (E = 210 000 MPa)?', 'A steel screw has a slenderness λ = 120. What is the critical stress by Euler (E = 210 000 MPa)?'),
      given: [
        { symbol: 'λ', value: 120, unit: '–' },
        { symbol: 'E', value: E_STEEL, unit: 'MPa' },
      ],
      answer: { symbol: 'σ_k', unit: 'MPa' },
      hint: L('σ_k = π² · E / λ²', 'σ_k = π² · E / λ²'),
      explain: L('π² · 210 000 / 14 400 = 143,9 MPa.', 'π² · 210 000 / 14 400 = 143.9 MPa.'),
      solve: (g) => (Math.PI ** 2 * g.E) / g['λ'] ** 2,
    },
    {
      id: 'pipe-load',
      level: 'intermediate',
      prompt: L(
        `Човек бута с ${HAND_MAX} N тръба, надяната на лоста, на 1,2 m от оста. Крикът иска ${nb(D0.Traise / kN, 2)} N·m на всеки kN товар. Колко може да вдигне?`,
        `A man pushes with ${HAND_MAX} N on a pipe over the lever, 1.2 m from the axis. The jack needs ${ne(D0.Traise / kN, 2)} N·m for every kN of load. How much can he lift?`,
      ),
      given: [
        { symbol: 'F_h', value: HAND_MAX, unit: 'N' },
        { symbol: 'L', value: 1.2, unit: 'm' },
        { symbol: 't', value: Number((D0.Traise / kN).toFixed(2)), unit: 'N·m/kN' },
      ],
      answer: { symbol: 'F', unit: 'kN' },
      hint: L('T = F_h · L, после F = T / t', 'T = F_h · L, then F = T / t'),
      explain: L(
        `T = 250 · 1,2 = 300 N·m; F = 300 / ${nb(D0.Traise / kN, 2)} = 68 kN – над два пъти номинала. Гайката е на 23 MPa, а лостът вече е огънат (поддава при ${nb(FL.lever, 1)} kN).`,
        `T = 250 · 1.2 = 300 N·m; F = 300 / ${ne(D0.Traise / kN, 2)} = 68 kN – over twice the rating. The nut is at 23 MPa, and the lever is already bent (it gives way at ${ne(FL.lever, 1)} kN).`,
      ),
      solve: (g) => (g['F_h'] * g.L) / g.t,
    },
    {
      id: 'lever-yield',
      level: 'engineer',
      prompt: L(
        `С каква сила на ръката се огъва трайно лост ø${2 * LEVER.r} от S235 (Re = ${LEVER_STEEL.Re} MPa), ако ръката е на ${ARM} mm от оста, а главата е с радиус ${SCREW.headR} mm?`,
        `What force of the hand bends a ø${2 * LEVER.r} S235 lever (Re = ${LEVER_STEEL.Re} MPa) for good, with the hand ${ARM} mm from the axis and a head of radius ${SCREW.headR} mm?`,
      ),
      given: [
        { symbol: 'Re', value: LEVER_STEEL.Re, unit: 'MPa' },
        { symbol: 'd', value: 2 * LEVER.r, unit: 'mm' },
        { symbol: 'a − r', value: ARM - SCREW.headR, unit: 'mm' },
      ],
      answer: { symbol: 'F_h', unit: 'N' },
      hint: L('σ = 32 · F_h · (a − r) / (π · d³) = Re', 'σ = 32 · F_h · (a − r) / (π · d³) = Re'),
      explain: L(
        `F_h = 235 · π · 22³ / (32 · 524) = 469 N – почти два пъти ${nb(D0.hand, 0)} N при номинала. Затова лостът се огъва около ${nb(FL.lever, 0)} kN.`,
        `F_h = 235 · π · 22³ / (32 · 524) = 469 N – almost twice the ${ne(D0.hand, 0)} N at the rating. That is why the lever bends at about ${ne(FL.lever, 0)} kN.`,
      ),
      solve: (g) => (g.Re * Math.PI * g.d ** 3) / (32 * g['a − r']),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Колко се качва капачката на крика при един оборот на лоста?', 'How far does the cap of the jack climb for one turn of the lever?'),
      options: [L('Една стъпка – 6 mm', 'One pitch – 6 mm'), L('Един диаметър – 32 mm', 'One diameter – 32 mm'), L('Зависи от товара', 'It depends on the load')],
      correct: 0,
      explain: L('При една заходка ходът за оборот е равен на стъпката P = 6 mm.', 'With one start the travel per turn equals the pitch P = 6 mm.'),
    },
    {
      level: 'beginner',
      q: L('Защо крикът не слиза сам, когато пуснете лоста?', 'Why does the jack not come down by itself when you let go of the lever?'),
      options: [L('Триенето в резбата е по-силно от наклона ѝ', 'The friction in the thread is stronger than its slope'), L('Има спирачка в гайката', 'There is a brake in the nut'), L('Капачката го държи', 'The cap holds it')],
      correct: 0,
      explain: L(`φ = ${nb(D0.phi, 2)}° < ρ′ = ${nb(D0.rho, 2)}°: резбата е самоспираща.`, `φ = ${ne(D0.phi, 2)}° < ρ′ = ${ne(D0.rho, 2)}°: the thread is self-locking.`),
    },
    {
      level: 'beginner',
      q: L('От какво е гайката на крика и защо?', 'What is the nut of the jack made of, and why?'),
      options: [L('Бронз – износва се тя, а не винтът', 'Bronze – it wears, not the screw'), L('Закалена стомана – за якост', 'Hardened steel – for strength'), L('Чугун – като корпуса', 'Cast iron – like the body')],
      correct: 0,
      explain: L('Бронзът по стомана се плъзга добре, не задира и поема износването; гайката се сменя евтино.', 'Bronze slides well on steel, does not gall and takes the wear; the nut is cheap to replace.'),
    },
    {
      level: 'intermediate',
      q: L('Какво ще спести аксиален лагер под капачката?', 'What does a thrust bearing under the cap save?'),
      options: [
        L(`Почти целия момент на пръстена: ръката пада от ${nb(D0.hand, 0)} на ${nb(BRG.hand, 0)} N`, `Nearly all the torque of the collar: the hand drops from ${ne(D0.hand, 0)} to ${ne(BRG.hand, 0)} N`),
        L('Момента в резбата', 'The torque in the thread'),
        L('Нищо – само шум', 'Nothing – only noise'),
      ],
      correct: 0,
      explain: L(`Пръстенът иска ${nb(D0.Tcollar, 1)} N·m – 44 % от всичко. Лагерът ${BRG_51105.code} търкаля вместо да плъзга.`, `The collar asks ${ne(D0.Tcollar, 1)} N·m – 44 % of the whole. The ${BRG_51105.code} bearing rolls instead of sliding.`),
    },
    {
      level: 'intermediate',
      q: L('Защо резбата се гресира?', 'Why is the thread greased?'),
      options: [
        L(`Сухо μ ≈ 0,18 вдига ръката на ${nb(DRY.hand, 0)} N и износва гайката`, `Dry μ ≈ 0.18 raises the hand to ${ne(DRY.hand, 0)} N and wears the nut`),
        L('За да спира по-добре', 'So that it locks better'),
        L('За да не ръждясва корпусът', 'So that the body does not rust'),
      ],
      correct: 0,
      explain: L('Гресът сваля триенето и пази бронза; самоспирането остава, защото φ е много по-малък от ρ′.', 'The grease lowers the friction and protects the bronze; self-locking stays, because φ is well below ρ′.'),
    },
    {
      level: 'intermediate',
      q: L('Какво определя височината на гайката?', 'What decides the height of the nut?'),
      options: [L('Налягането по фланковете – износването', 'The pressure on the flanks – the wear'), L('Срязването на навивките', 'The shear of the threads'), L('Теглото на крика', 'The weight of the jack')],
      correct: 0,
      explain: L(`p = F / (z·π·d₂·H₁) ≤ ${P_NUT} MPa дава z ≥ ${D0.zNeeded}; срязването е далеч под границата.`, `p = F / (z·π·d₂·H₁) ≤ ${P_NUT} MPa gives z ≥ ${D0.zNeeded}; the shear is far below its limit.`),
    },
    {
      level: 'engineer',
      q: L('Защо двуходова резба на същия винт не е за крик?', 'Why is a two-start thread on the same screw no good for a jack?'),
      options: [
        L(`φ = ${nb(TWO.phi, 2)}° > ρ′: товарът сам развива винта`, `φ = ${ne(TWO.phi, 2)}° > ρ′: the load winds the screw down by itself`),
        L('Резбата е по-слаба', 'The thread is weaker'),
        L('Гайката не може да се направи', 'The nut cannot be made'),
      ],
      correct: 0,
      explain: L('По-голям ход – по-висок КПД, но под φ = ρ′ свършва самоспирането. Нужна е спирачка или тресчотка.', 'A larger lead means a higher efficiency, but above φ = ρ′ self-locking ends. A brake or a ratchet would be needed.'),
    },
    {
      level: 'engineer',
      q: L('Кога винтът е най-близо до изкълчване?', 'When is the screw closest to buckling?'),
      options: [L('При пълен ход – свободната дължина е най-голяма', 'At full lift – the free length is largest'), L('В долно положение', 'Fully down'), L('Докато се спуска', 'While it is lowered')],
      correct: 0,
      explain: L(`При пълен ход L = ${nb(D0.free, 0)} mm, L_k = 2L, λ = ${nb(D0.column.lambda, 1)}; сигурността ${nb(D0.Sk, 2)} трябва да е ≥ ${SK_REQUIRED}.`, `At full lift L = ${ne(D0.free, 0)} mm, L_k = 2L, λ = ${ne(D0.column.lambda, 1)}; the safety ${ne(D0.Sk, 2)} must be ≥ ${SK_REQUIRED}.`),
    },
    {
      level: 'engineer',
      q: L('Кой момент усуква винта между гайката и главата?', 'Which torque twists the screw between the nut and the head?'),
      options: [L('Само моментът в резбата', 'Only the torque in the thread'), L('Целият момент на лоста', 'The whole torque of the lever'), L('Само моментът на пръстена', 'Only the torque of the collar')],
      correct: 0,
      explain: L(`Моментът на пръстена (${nb(D0.Tcollar, 1)} N·m) отива от главата направо в капачката; през винта минава само T_р = ${nb(D0.thread.raise, 1)} N·m.`, `The collar torque (${ne(D0.Tcollar, 1)} N·m) goes from the head straight into the cap; only T_t = ${ne(D0.thread.raise, 1)} N·m passes through the screw.`),
    },
    {
      level: 'beginner',
      q: L('Кое поддава първо, ако крикът се претовари?', 'What gives way first when the jack is overloaded?'),
      options: [L('Гайката започва да се износва бързо', 'The nut starts to wear fast'), L('Винтът се чупи', 'The screw breaks'), L('Корпусът се пука', 'The body cracks')],
      correct: 0,
      explain: L(`Налягането по фланковете стига ${P_NUT} MPa още при ${nb(FL.nut, 1)} kN – ходовият винт се оразмерява от износването. Винтът се провлича чак при ${nb(FL.screw, 0)} kN.`, `The pressure on the flanks reaches ${P_NUT} MPa already at ${ne(FL.nut, 1)} kN – a power screw is sized by wear. The screw yields only at ${ne(FL.screw, 0)} kN.`),
    },
    {
      level: 'beginner',
      q: L('Защо е добре, че лостът се огъва преди винта?', 'Why is it good that the lever bends before the screw?'),
      options: [L('Огънатият лост предупреждава, а се сменя евтино', 'A bent lever is a warning, and it is cheap to replace'), L('Така крикът вдига повече', 'So the jack lifts more'), L('Не е добре – лостът трябва да е най-здрав', 'It is not – the lever should be the strongest')],
      correct: 0,
      explain: L(`Лостът поддава при ${nb(FL.lever, 0)} kN, винтът – при ${nb(FL.screw, 0)} kN. Огъването се вижда, преди товарът да е в опасност.`, `The lever gives way at ${ne(FL.lever, 0)} kN, the screw at ${ne(FL.screw, 0)} kN. The bend is seen before the load is in danger.`),
    },
    {
      level: 'intermediate',
      q: L('С колко натискат ръбовете на отвора в главата лоста?', 'How hard do the edges of the hole in the head push on the lever?'),
      options: [L(`Около ${nb(UP.R1 / UP.hand, 0)} пъти колкото ръката`, `About ${ne(UP.R1 / UP.hand, 0)} times the hand`), L('Колкото ръката', 'As hard as the hand'), L('Наполовина на ръката', 'Half the hand')],
      correct: 0,
      explain: L(`Рамото на ръката е ${ARM} mm, а ръбовете са на ${SCREW.headR} mm от оста: R₁ = F_h·(a/r + 1)/2 = ${nb(UP.R1, 0)} N.`, `The arm of the hand is ${ARM} mm and the edges are ${SCREW.headR} mm from the axis: R₁ = F_h·(a/r + 1)/2 = ${ne(UP.R1, 0)} N.`),
    },
    {
      level: 'intermediate',
      q: L('Къде винтът не носи никакъв товар?', 'Where does the screw carry no load at all?'),
      options: [L('Под гайката', 'Below the nut'), L('Над гайката', 'Above the nut'), L('Никъде – навсякъде е еднакво', 'Nowhere – it is the same all along')],
      correct: 0,
      explain: L('Навивките в гайката предават товара на бронза една по една; под нея остава само ограничителната шайба.', 'The threads in the nut hand the load to the bronze one by one; below it there is only the stop washer.'),
    },
    {
      level: 'engineer',
      q: L('Къде лостът е огънат най-много?', 'Where is the lever bent most?'),
      options: [L('При челото на главата', 'At the face of the head'), L('По средата между главата и ръката', 'Halfway between the head and the hand'), L('Под ръката', 'Under the hand')],
      correct: 0,
      explain: L(`M = F_h·(a − r) = ${nb(D0.Mlever, 1)} N·m при главата, σ = ${nb(D0.sigmaLever, 0)} MPa; навътре в отвора моментът пада до нула между двата ръба.`, `M = F_h·(a − r) = ${ne(D0.Mlever, 1)} N·m at the head, σ = ${ne(D0.sigmaLever, 0)} MPa; inside the hole the moment falls to nothing between the two edges.`),
    },
  ],
};
