/**
 * Lesson on shaft couplings at three levels (docs/education-framework.md): what a coupling is for, rigid and
 * flexible couplings, how a jaw coupling passes the torque through its spider, how a size is chosen, the pressure on
 * the legs and the twist, the three kinds of misalignment, what gives way first under overload, the vibratory torque of
 * the spider (DIN 740-2) and the start and the shock it softens. Every worked problem is recomputed with
 * src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  couplingTwist,
  keyBearingPressure,
  legTorsionalStiffness,
  misalignmentForce,
  requiredCouplingTorque,
  spiderPressure,
  torqueFromPower,
  vibrationFrequencyFactor,
} from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Съединителят** свързва два вала – например на двигател и помпа – и предава въртящия момент от единия на другия.',
        'A **coupling** joins two shafts – for instance of a motor and a pump – and passes the torque from one to the other.',
      ),
      p(
        'В модела двигател 7,5 kW при 1450 min⁻¹ върти центробежна помпа през еластичен съединител с гърбици: две стоманени главини с по три гърбици и полиуретанова звезда с шест крака между тях.',
        'In the model a 7.5 kW motor at 1450 min⁻¹ turns a centrifugal pump through a flexible jaw coupling: two steel hubs with three jaws each and a polyurethane spider with six legs between them.',
        'intermediate',
      ),
      p(
        'Съединителите са твърди (фланцови, втулкови – искат точна съосност), гъвкави без еластичен елемент (зъбни – поемат несъосност, но не гасят ударите) и еластични (с гума или полиуретан – поемат несъосност и гасят ударите).',
        'Couplings are rigid (flange and sleeve couplings – they need exact alignment), flexible with no elastic element (gear couplings – they take misalignment but do not damp shocks) and elastic (with rubber or polyurethane – they take misalignment and damp shocks).',
        'engineer',
      ),
    ],
    purpose: [
      p('Да предаде момента, да поеме малкото разминаване на двете оси и да омекоти ударите при пускане.', 'To pass the torque, to take the small offset of the two axes and to soften the shocks at start.'),
      p(
        'Двете машини стоят на отделни крака и лагери. Колкото и добре да са центрирани, осите им се разминават с части от милиметъра – твърд съединител би натоварил лагерите им.',
        'The two machines stand on their own feet and bearings. However well they are lined up, their axes are off by parts of a millimetre – a rigid coupling would load their bearings.',
        'intermediate',
      ),
    ],
    components: [
      p('Две главини с гърбици, по една на всеки вал, и звезда от полиуретан между тях. Шпонки и винтове държат главините на валовете.', 'Two hubs with jaws, one on each shaft, and a polyurethane spider between them. Keys and set screws hold the hubs on the shafts.'),
      p(
        'Около съединителя: основна плоча под двете машини, подложки под краката за центриране, а в цеха и предпазител отгоре – въртящите се части трябва да са покрити (тук е махнат, за да се вижда съединителят).',
        'Round the coupling: a base plate under both machines, shims under the feet for lining up, and in the plant a guard on top – turning parts must be covered (it is left off here so the coupling can be seen).',
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Гърбиците на главината на двигателя бутат крачетата на звездата, а те бутат гърбиците на главината на помпата. Металните части не се допират.',
        'The jaws of the motor hub push the legs of the spider, and those push the jaws of the pump hub. The metal parts do not touch.',
      ),
      p(
        'В едната посока на въртене работят три от шестте крака – натиснати на среден радиус Rm. Силата на всеки е F = T/(3·Rm), натискът – p = F/(h·l).',
        'In one direction of turning three of the six legs work – squeezed on a mean radius Rm. The force on each is F = T/(3·Rm), the pressure p = F/(h·l).',
        'intermediate',
      ),
      p(
        'Полиуретанът е пружина: под момента главините се завъртат една спрямо друга с φ = T/C_T. Тази пружина и вътрешното триене в нея гасят ударите и отместват резонансите на задвижването.',
        'Polyurethane is a spring: under the torque the hubs turn against each other by φ = T/C_T. This spring and its internal friction damp the shocks and move the resonances of the drive.',
        'engineer',
      ),
      p(
        'При пускане направо двигателят дава около 2,3 пъти номиналния момент и звездата се усуква най-много тогава; при удар от помпата тя поема върха като пружина и го разтяга във времето.',
        'At a direct start the motor gives about 2.3 times its nominal torque and the spider twists most then; at a shock from the pump it takes the peak like a spring and spreads it in time.',
        'intermediate',
      ),
      p(
        'Звездата се уморява от трептения, не от постоянния момент: пулсацията на помпата и люлеенето на краката от несъосността се събират и всяко се умножава с температурния St и честотния Sf = √(f/10) коефициент (DIN 740-2). Сборът трябва да е под трайната амплитуда T_KW.',
        'The spider tires from vibration, not from the steady torque: the pulsation of the pump and the swing of the legs from an offset add up, each multiplied by the temperature factor St and the frequency factor Sf = √(f/10) (DIN 740-2). The sum must stay below the vibratory torque T_KW.',
        'engineer',
      ),
    ],
    sequence: [
      p('Шпонки и главини на двата вала (загрети), звездата в главината на двигателя, придвижване на машините до разстоянието E, центриране, затягане на краката, предпазител.', 'Keys and hubs on both shafts (warmed), the spider into the motor hub, bringing the machines to the distance E, lining up, tightening the feet, the guard.'),
      p('Главината никога не се набива с чук – ударите минават до лагерите на двигателя и помпата.', 'A hub is never hammered on – the blows go into the bearings of the motor and the pump.', 'intermediate'),
    ],
    applications: [
      p('Помпи, вентилатори, компресори, транспортьори, редуктори – навсякъде, където двигател върти отделна машина.', 'Pumps, fans, compressors, conveyors, gearboxes – wherever a motor turns a separate machine.'),
      p('Гърбичните съединители са за малки и средни моменти; за много големи моменти и несъосност се ползват зъбни, за точни задвижвания – торсионно твърди пластинчати.', 'Jaw couplings suit small and medium torques; for very large torques and offsets gear couplings are used, for precise drives torsionally stiff disc couplings.', 'intermediate'),
    ],
    advantages: [
      p('Прости, евтини, без смазване, гасят ударите, работят и без звездата в авария.', 'Simple, cheap, need no lubrication, damp shocks, and run even without the spider in an emergency.'),
      p('Звездата се сменя, без да се местят машините – при съединителите с разглобяема средна част.', 'The spider can be replaced without moving the machines – on couplings with a removable middle part.', 'engineer'),
    ],
    disadvantages: [
      p('Звездата старее и се износва, не търпи масла и високи температури, поема само малка несъосност.', 'The spider ages and wears, does not stand oils and high temperatures, and takes only a small misalignment.'),
      p('Еластичното усукване не е за задвижвания, които трябва да следят ъгъла точно (серво, вретена).', 'The elastic twist does not suit drives that must follow the angle exactly (servos, spindles).', 'engineer'),
    ],
    failures: [
      p('Напукани или стопени крака от несъосност и прегряване, износени гърбици след работа без звезда, хлабави главини от незатегнати винтове.', 'Cracked or melted legs from misalignment and overheating, worn jaws after running without the spider, loose hubs from untightened screws.'),
      p(
        'Несъосността не чупи съединителя веднага: краката се огъват при всеки оборот, загряват и се ронят; силата Fr = C_r·ΔKr междувременно изяжда лагерите.',
        'Misalignment does not break the coupling at once: the legs flex every turn, warm up and crumble; meanwhile the force Fr = C_r·ΔKr eats the bearings.',
        'intermediate',
      ),
      p(
        'При претоварване първа поддава звездата (в модела при около 6,4 пъти номиналния момент): краката се смачкват, но гърбиците опират метал в метал и пак въртят. След нея идват каналът в главината на тънкия вал и шпонките – затова с по-твърда звезда се проверяват и те.',
        'Under overload the spider gives way first (in the model at about 6.4 times the nominal torque): the legs are crushed, but the jaws meet metal on metal and still drive. Next come the keyway in the hub on the thin shaft and the keys – so with a harder spider they are checked too.',
        'intermediate',
      ),
    ],
    diagnostics: [
      p('Червен прах под предпазителя е износената звезда. Вибрация с двойната честота на въртене говори за несъосност.', 'Red dust under the guard is the wearing spider. Vibration at twice the running frequency points to misalignment.'),
    ],
    maintenance: [
      p('Оглед на звездата при всяко спиране, смяна при пукнатини, проверка на центровката след ремонт на някоя от машините.', 'Look at the spider at every stop, replace it when cracked, check the alignment after either machine has been repaired.', 'intermediate'),
    ],
  },
  formulas: [
    {
      id: 'torque',
      name: L('Момент от мощност', 'Torque from power'),
      expression: 'T = 9550 · P / n',
      symbols: [
        { symbol: 'P', meaning: L('мощност', 'power'), unit: 'kW' },
        { symbol: 'n', meaning: L('обороти', 'speed'), unit: 'min⁻¹' },
        { symbol: 'T', meaning: L('въртящ момент', 'torque'), unit: 'N·m' },
      ],
      level: 'beginner',
    },
    {
      id: 'size',
      name: L('Избор на размера', 'Choosing the size'),
      expression: 'T_KN ≥ T · KA · St;  T_Kmax ≥ T_start · St',
      symbols: [
        { symbol: 'KA', meaning: L('коефициент на режима (двигател и работна машина)', 'operating factor (driving and driven machine)'), unit: '–' },
        { symbol: 'St', meaning: L('температурен коефициент на звездата', 'temperature factor of the spider'), unit: '–' },
        { symbol: 'T_KN', meaning: L('номинален момент на съединителя', 'rated torque of the coupling'), unit: 'N·m' },
      ],
      level: 'intermediate',
      source: 'DIN 740-2',
    },
    {
      id: 'legs',
      name: L('Натиск по крака на звездата', 'Pressure on a leg of the spider'),
      expression: 'F = T / (z · Rm);  p = F / (h · l)',
      symbols: [
        { symbol: 'z', meaning: L('натоварени крака (= гърбици на една главина)', 'loaded legs (= jaws of one hub)'), unit: '–' },
        { symbol: 'Rm', meaning: L('среден радиус на гърбиците', 'mean radius of the jaws'), unit: 'mm' },
        { symbol: 'h × l', meaning: L('радиална височина × дължина на застъпване', 'radial height × overlap length'), unit: 'mm²' },
      ],
      level: 'intermediate',
    },
    {
      id: 'twist',
      name: L('Усукване на звездата', 'Twist of the spider'),
      expression: 'C_T = z · (E · h · l / w) · Rm²;  φ = T / C_T',
      symbols: [
        { symbol: 'E', meaning: L('модул на натиск на полиуретана', 'compression modulus of the polyurethane'), unit: 'MPa' },
        { symbol: 'w', meaning: L('ширина на крака', 'width of a leg'), unit: 'mm' },
        { symbol: 'φ', meaning: L('ъгъл на усукване', 'twist angle'), unit: 'rad' },
      ],
      level: 'engineer',
    },
    {
      id: 'misalign',
      name: L('Сила от радиална несъосност', 'Force from a radial offset'),
      expression: 'Fr = C_r · ΔKr',
      symbols: [
        { symbol: 'C_r', meaning: L('радиална коравина на съединителя', 'radial stiffness of the coupling'), unit: 'N/mm' },
        { symbol: 'ΔKr', meaning: L('радиално разминаване на осите', 'radial offset of the axes'), unit: 'mm' },
      ],
      level: 'engineer',
    },
    {
      id: 'key',
      name: L('Натиск по шпонката в главината', 'Key pressure in the hub'),
      expression: 'p = 2 · T / (d · (h − t1) · lw)',
      symbols: [
        { symbol: 'lw', meaning: L('носеща дължина, L − b за форма A', 'bearing length, L − b for form A'), unit: 'mm' },
        { symbol: 'h − t1', meaning: L('височина на шпонката в главината', 'height of the key in the hub'), unit: 'mm' },
      ],
      level: 'engineer',
      source: 'DIN 6892',
    },
    {
      id: 'vibration',
      name: L('Трайна амплитуда на звездата', 'Vibratory torque of the spider'),
      expression: 'Σ T_W · St · Sf ≤ T_KW;  Sf = √(f / 10)',
      symbols: [
        { symbol: 'T_W', meaning: L('амплитуда на пулсиращия момент', 'amplitude of the pulsating torque'), unit: 'N·m' },
        { symbol: 'f', meaning: L('честота на трептенето (импулси на оборот · n / 60)', 'frequency of the vibration (pulses a turn · n / 60)'), unit: 'Hz' },
        { symbol: 'T_KW', meaning: L('трайна амплитуда от каталога при 10 Hz', 'vibratory torque from the catalogue at 10 Hz'), unit: 'N·m' },
      ],
      level: 'engineer',
      source: 'DIN 740-2',
    },
  ],
  examples: [
    {
      id: 'torque-model',
      title: L('Момент на двигателя', 'Torque of the motor'),
      level: 'beginner',
      given: [
        { symbol: 'P', value: 7.5, unit: 'kW' },
        { symbol: 'n', value: 1450, unit: 'min⁻¹' },
      ],
      steps: [L('T = 9550 · 7,5 / 1450 = 49,4 N·m.', 'T = 9550 · 7.5 / 1450 = 49.4 N·m.')],
      answer: { symbol: 'T', value: 49.39, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'size-model',
      title: L('Нужен номинален момент', 'Rated torque needed'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 49.39, unit: 'N·m' },
        { symbol: 'KA', value: 1.25, unit: '–' },
        { symbol: 'St', value: 1.2, unit: '–' },
      ],
      steps: [
        L('Помпа с електродвигател: KA = 1,25. При 40 °C около съединителя St = 1,2.', 'A pump with an electric motor: KA = 1.25. At 40 °C round the coupling St = 1.2.'),
        L('T_KN ≥ 49,39 · 1,25 · 1,2 = 74,1 N·m.', 'T_KN ≥ 49.39 · 1.25 · 1.2 = 74.1 N·m.'),
        L('Размерът на модела има T_KN = 190 N·m – два и половина пъти повече. Избран е заради отвора ø38 на двигателя.', 'The size of the model has T_KN = 190 N·m – two and a half times more. It was chosen for the motor’s ø38 bore.'),
      ],
      answer: { symbol: 'T_KN', value: 74.09, unit: 'N·m' },
      compute: (g) => requiredCouplingTorque(g.T, g.KA, g.St),
    },
    {
      id: 'pressure-model',
      title: L('Натиск по краката', 'Pressure on the legs'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 49.39, unit: 'N·m' },
        { symbol: 'z', value: 3, unit: '–' },
        { symbol: 'Rm', value: 33, unit: 'mm' },
        { symbol: 'h', value: 14, unit: 'mm' },
        { symbol: 'l', value: 20, unit: 'mm' },
      ],
      steps: [
        L('F = 49 390 / (3 · 33) = 499 N на крак.', 'F = 49,390 / (3 · 33) = 499 N per leg.'),
        L('p = 499 / (14 · 20) = 1,78 MPa.', 'p = 499 / (14 · 20) = 1.78 MPa.'),
      ],
      answer: { symbol: 'p', value: 1.782, unit: 'MPa' },
      compute: (g) => spiderPressure(g.T, g.z, g.Rm, g.h, g.l),
    },
    {
      id: 'key-model',
      title: L('Шпонката на помпата', 'The pump key'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 49.39, unit: 'N·m' },
        { symbol: 'd', value: 32, unit: 'mm' },
        { symbol: 'h', value: 8, unit: 'mm' },
        { symbol: 't1', value: 5, unit: 'mm' },
        { symbol: 'lw', value: 26, unit: 'mm' },
      ],
      steps: [
        L('Шпонка A 10 × 8 × 36: носещата дължина е 36 − 10 = 26 mm.', 'Key A 10 × 8 × 36: the bearing length is 36 − 10 = 26 mm.'),
        L('p = 2 · 49 390 / (32 · 3 · 26) = 39,6 MPa – под 100 MPa за стоманена главина.', 'p = 2 · 49,390 / (32 · 3 · 26) = 39.6 MPa – below 100 MPa for a steel hub.'),
      ],
      answer: { symbol: 'p', value: 39.57, unit: 'MPa' },
      compute: (g) => keyBearingPressure(g.T, g.d, g.h, g.t1, g.lw),
    },
    {
      id: 'twist-model',
      title: L('С колко се усуква звездата', 'How much the spider twists'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 49.39, unit: 'N·m' },
        { symbol: 'E', value: 35, unit: 'MPa' },
        { symbol: 'h', value: 14, unit: 'mm' },
        { symbol: 'l', value: 20, unit: 'mm' },
        { symbol: 'w', value: 13.82, unit: 'mm' },
        { symbol: 'z', value: 3, unit: '–' },
        { symbol: 'Rm', value: 33, unit: 'mm' },
      ],
      steps: [
        L('Един крак: k = 35 · 14 · 20 / 13,82 = 709 N/mm.', 'One leg: k = 35 · 14 · 20 / 13.82 = 709 N/mm.'),
        L('C_T = 3 · 709 · 33² = 2 317 000 N·mm/rad = 2317 N·m/rad.', 'C_T = 3 · 709 · 33² = 2,317,000 N·mm/rad = 2317 N·m/rad.'),
        L('φ = 49,39 / 2317 = 0,0213 rad = 1,22°; всеки крак се свива с 0,0213 · 33 = 0,70 mm.', 'φ = 49.39 / 2317 = 0.0213 rad = 1.22°; each leg is squeezed by 0.0213 · 33 = 0.70 mm.'),
      ],
      answer: { symbol: 'φ', value: 0.02132, unit: 'rad' },
      compute: (g) => couplingTwist(g.T, legTorsionalStiffness(g.E, g.h, g.l, g.w, g.z, g.Rm)),
    },
    {
      id: 'misalign-model',
      title: L('Сила от несъосност', 'Force from a misalignment'),
      level: 'engineer',
      given: [
        { symbol: 'C_r', value: 1500, unit: 'N/mm' },
        { symbol: 'ΔKr', value: 0.17, unit: 'mm' },
      ],
      steps: [
        L('Fr = 1500 · 0,17 = 255 N.', 'Fr = 1500 · 0.17 = 255 N.'),
        L('Силата се върти с вала и натоварва лагерите на двете машини при всеки оборот – по-добре е центровката да е до 0,05 mm.', 'The force turns with the shaft and loads the bearings of both machines every turn – better to line up within 0.05 mm.'),
      ],
      answer: { symbol: 'Fr', value: 255, unit: 'N' },
      compute: (g) => misalignmentForce(g.C_r, g['ΔKr']),
    },
    {
      id: 'vibration-piston',
      title: L('Бутална помпа на звездата', 'A piston pump on the spider'),
      level: 'engineer',
      given: [
        { symbol: 'T_W', value: 12.35, unit: 'N·m' },
        { symbol: 'St', value: 1.2, unit: '–' },
        { symbol: 'f', value: 72.5, unit: 'Hz' },
      ],
      steps: [
        L('Три бутала при 1450 min⁻¹: f = 3 · 1450 / 60 = 72,5 Hz; пулсация ±25 % от 49,4 N·m – T_W = 12,35 N·m.', 'Three pistons at 1450 min⁻¹: f = 3 · 1450 / 60 = 72.5 Hz; a pulsation of ±25 % of 49.4 N·m – T_W = 12.35 N·m.'),
        L('Sf = √(72,5 / 10) = 2,69; T_W · St · Sf = 12,35 · 1,2 · 2,69 = 39,9 N·m.', 'Sf = √(72.5 / 10) = 2.69; T_W · St · Sf = 12.35 · 1.2 · 2.69 = 39.9 N·m.'),
        L('T_KW ≈ 49 N·m: 81 % – сама помпата е в границата, но несъосност 0,17 mm добавя още 45 % и сборът е 126 %.', 'T_KW ≈ 49 N·m: 81 % – the pump alone is within the limit, but a 0.17 mm offset adds another 45 % and the sum is 126 %.'),
      ],
      answer: { symbol: 'T_W·St·Sf', value: 39.9, unit: 'N·m' },
      compute: (g) => g.T_W * g.St * vibrationFrequencyFactor(g.f),
    },
  ],
  exercises: [
    {
      id: 'torque-15',
      level: 'beginner',
      prompt: L('Двигател 15 kW върти с 1460 min⁻¹. Какъв момент минава през съединителя?', 'A 15 kW motor runs at 1460 min⁻¹. What torque goes through the coupling?'),
      given: [
        { symbol: 'P', value: 15, unit: 'kW' },
        { symbol: 'n', value: 1460, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'T', unit: 'N·m' },
      hint: L('T = 9550 · P / n', 'T = 9550 · P / n'),
      explain: L('9550 · 15 / 1460 = 98,1 N·m.', '9550 · 15 / 1460 = 98.1 N·m.'),
      solve: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'size-crusher',
      level: 'intermediate',
      prompt: L('Трошачка с T = 100 N·m, KA = 1,8, при 60 °C (St = 1,4). Какъв T_KN трябва?', 'A crusher with T = 100 N·m, KA = 1.8, at 60 °C (St = 1.4). What T_KN is needed?'),
      given: [
        { symbol: 'T', value: 100, unit: 'N·m' },
        { symbol: 'KA', value: 1.8, unit: '–' },
        { symbol: 'St', value: 1.4, unit: '–' },
      ],
      answer: { symbol: 'T_KN', unit: 'N·m' },
      hint: L('T_KN ≥ T · KA · St', 'T_KN ≥ T · KA · St'),
      explain: L('100 · 1,8 · 1,4 = 252 N·m – размерът на модела (190) не стига.', '100 · 1.8 · 1.4 = 252 N·m – the size of the model (190) is not enough.'),
      solve: (g) => requiredCouplingTorque(g.T, g.KA, g.St),
    },
    {
      id: 'misalign-04',
      level: 'engineer',
      prompt: L('Машините са центрирани лошо: ΔKr = 0,4 mm. Каква сила отива в лагерите при C_r = 1500 N/mm?', 'The machines are lined up badly: ΔKr = 0.4 mm. What force goes into the bearings with C_r = 1500 N/mm?'),
      given: [
        { symbol: 'C_r', value: 1500, unit: 'N/mm' },
        { symbol: 'ΔKr', value: 0.4, unit: 'mm' },
      ],
      answer: { symbol: 'Fr', unit: 'N' },
      hint: L('Fr = C_r · ΔKr', 'Fr = C_r · ΔKr'),
      explain: L('600 N – повече от двойното на допустимото; звездата загрява и се напуква.', '600 N – more than twice the allowed; the spider warms up and cracks.'),
      solve: (g) => misalignmentForce(g.C_r, g['ΔKr']),
    },
    {
      id: 'vibration-gear',
      level: 'engineer',
      prompt: L('Зъбна помпа с 9 зъба при 1450 min⁻¹ пулсира с T_W = 4 N·m; звездата е на 40 °C (St = 1,2). Каква амплитуда се сравнява с T_KW?', 'A gear pump with 9 teeth at 1450 min⁻¹ pulses with T_W = 4 N·m; the spider is at 40 °C (St = 1.2). What amplitude is compared with T_KW?'),
      given: [
        { symbol: 'T_W', value: 4, unit: 'N·m' },
        { symbol: 'St', value: 1.2, unit: '–' },
        { symbol: 'f', value: 217.5, unit: 'Hz' },
      ],
      answer: { symbol: 'T_W·St·Sf', unit: 'N·m' },
      hint: L('f = 9 · 1450 / 60; Sf = √(f / 10)', 'f = 9 · 1450 / 60; Sf = √(f / 10)'),
      explain: L('Sf = √21,75 = 4,66 → 4 · 1,2 · 4,66 = 22,4 N·m – малката, но бърза пулсация тежи колкото голяма бавна.', 'Sf = √21.75 = 4.66 → 4 · 1.2 · 4.66 = 22.4 N·m – a small but fast pulsation weighs as much as a large slow one.'),
      solve: (g) => g.T_W * g.St * vibrationFrequencyFactor(g.f),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('За какво служи съединителят между двигател и помпа?', 'What is the coupling between a motor and a pump for?'),
      options: [L('Предава момента и поема малкото разминаване на осите', 'It passes the torque and takes the small offset of the axes'), L('Намалява оборотите', 'It lowers the speed'), L('Увеличава момента', 'It raises the torque')],
      correct: 0,
      explain: L('Съединителят не променя нито момента, нито оборотите – само ги предава.', 'A coupling changes neither the torque nor the speed – it only passes them on.'),
    },
    {
      level: 'beginner',
      q: L('Какво се допира в работещ гърбичен съединител?', 'What touches in a running jaw coupling?'),
      options: [L('Гърбиците и краката на звездата', 'The jaws and the legs of the spider'), L('Гърбиците на двете главини', 'The jaws of the two hubs'), L('Двете главини с челата си', 'The two hubs with their faces')],
      correct: 0,
      explain: L('Металните части не се допират – между тях винаги е звездата.', 'The metal parts do not touch – the spider is always between them.'),
    },
    {
      level: 'beginner',
      q: L('Звездата е забравена при монтажа. Какво става?', 'The spider was forgotten when fitting. What happens?'),
      options: [L('Съединителят пак върти, но гърбиците чукат и се износват', 'The coupling still turns, but the jaws knock and wear'), L('Помпата не се върти', 'The pump does not turn'), L('Нищо – звездата е само за шум', 'Nothing – the spider is only against noise')],
      correct: 0,
      explain: L('Гърбичният съединител е „fail-safe“: без звездата гърбиците бутат гърбици, метал в метал.', 'A jaw coupling is fail-safe: without the spider jaw pushes jaw, metal on metal.'),
    },
    {
      level: 'intermediate',
      q: L('Колко от шестте крака на звездата носят при въртене в една посока?', 'How many of the six spider legs carry when it turns one way?'),
      options: [L('Три', 'Three'), L('Шест', 'Six'), L('Един', 'One')],
      correct: 0,
      explain: L('Всяка гърбица бута крака пред себе си; другите три носят при обратно въртене.', 'Each jaw pushes the leg in front of it; the other three carry when it turns the other way.'),
    },
    {
      level: 'intermediate',
      q: L('Защо в избора участва температурата?', 'Why does the temperature enter the choice?'),
      options: [L('Топлият полиуретан е по-мек и носи по-малко', 'Warm polyurethane is softer and carries less'), L('Стоманата се разширява', 'The steel expands'), L('Оборотите падат', 'The speed falls')],
      correct: 0,
      explain: L('St расте от 1,0 при 30 °C до 1,8 при 80 °C; над това звездата не е за употреба.', 'St rises from 1.0 at 30 °C to 1.8 at 80 °C; above that the spider must not be used.'),
    },
    {
      level: 'intermediate',
      q: L('Защо главината не се набива с чук?', 'Why is a hub not hammered on?'),
      options: [L('Ударите минават до лагерите на машините и ги вдлъбват', 'The blows go into the bearings of the machines and dent them'), L('Главината се надрасква', 'The hub gets scratched'), L('Шпонката изпада', 'The key falls out')],
      correct: 0,
      explain: L('Главината се загрява до около 80 °C и минава по вала без сила.', 'The hub is warmed to about 80 °C and goes on the shaft with no force.'),
    },
    {
      level: 'engineer',
      q: L('Какво прави радиалната несъосност с лагерите?', 'What does a radial offset do to the bearings?'),
      options: [L('Натоварва ги със сила, която се върти с вала', 'It loads them with a force that turns with the shaft'), L('Нищо – звездата я поема', 'Nothing – the spider takes it'), L('Натоварва ги само по оста', 'It loads them only axially')],
      correct: 0,
      explain: L('Fr = C_r·ΔKr: при 0,17 mm и 1500 N/mm това са 255 N при всеки оборот.', 'Fr = C_r·ΔKr: at 0.17 mm and 1500 N/mm that is 255 N every turn.'),
    },
    {
      level: 'engineer',
      q: L('Защо размерът на модела има T_KN = 190 N·m при нужни само 74 N·m?', 'Why does the size of the model have T_KN = 190 N·m when only 74 N·m are needed?'),
      options: [L('Отворът ø38 на вала на двигателя иска такъв размер', 'The ø38 bore of the motor shaft calls for that size'), L('Заради резерв срещу умора', 'For a margin against fatigue'), L('По-голям съединител е по-тих', 'A bigger coupling is quieter')],
      correct: 0,
      explain: L('По-малкият размер има по-малък максимален отвор. Често валът, а не моментът, решава размера.', 'The smaller size has a smaller largest bore. Often the shaft, not the torque, decides the size.'),
    },
    {
      level: 'engineer',
      q: L('Кога еластичният съединител е неподходящ?', 'When is a flexible coupling the wrong choice?'),
      options: [L('Когато ъгълът трябва да се следи точно – серво и вретена', 'When the angle must be followed exactly – servos and spindles'), L('При помпи', 'For pumps'), L('При малки моменти', 'For small torques')],
      correct: 0,
      explain: L('Звездата се усуква с около 1,2° още при момента на модела – за точно позициониране се ползват торсионно твърди съединители.', 'The spider twists about 1.2° already at the torque of the model – precise positioning uses torsionally stiff couplings.'),
    },
    {
      level: 'beginner',
      q: L('Моментът расте над номиналния. Кое поддава първо в гърбичния съединител?', 'The torque grows past the nominal one. What gives way first in the jaw coupling?'),
      options: [L('Звездата', 'The spider'), L('Гърбиците', 'The jaws'), L('Валът на двигателя', 'The motor shaft')],
      correct: 0,
      explain: L('Краката се смачкват при T_Kmax / St; гърбиците поддават последни. Звездата е евтиното слабо звено.', 'The legs are crushed at T_Kmax / St; the jaws give way last. The spider is the cheap weak link.'),
    },
    {
      level: 'intermediate',
      q: L('Кога звездата се усуква най-много?', 'When does the spider twist most?'),
      options: [L('При пускане направо', 'At a direct start'), L('При работа с номиналния момент', 'Running at the nominal torque'), L('При спиране', 'At a stop')],
      correct: 0,
      explain: L('Двигателят дава около 2,3 пъти номиналния момент, докато помпата набере обороти; φ = T / C_T расте с него.', 'The motor gives about 2.3 times its nominal torque while the pump comes up to speed; φ = T / C_T grows with it.'),
    },
    {
      level: 'intermediate',
      q: L('Защо по-твърдата звезда 98 Shore A не е винаги по-добрият избор?', 'Why is the harder 98 Shore A spider not always the better choice?'),
      options: [L('Тя гаси по-малко и при удар първа поддава стомана', 'It damps less, and at a shock steel gives way first'), L('Тя носи по-малък момент', 'It carries less torque'), L('Тя не се побира в главините', 'It does not fit the hubs')],
      correct: 0,
      explain: L('Тя държи повече от канала в главината на тънкия вал – вече не е предпазителят на веригата.', 'It holds more than the keyway in the hub on the thin shaft – it is no longer the fuse of the chain.'),
    },
    {
      level: 'engineer',
      q: L('Защо малката пулсация на центробежната помпа също се смята?', 'Why does even the small pulsation of a centrifugal pump count?'),
      options: [L('Лопатките пулсират бързо, а Sf = √(f/10) расте с честотата', 'The vanes pulse fast, and Sf = √(f/10) grows with the frequency'), L('Тя се събира с постоянния момент', 'It adds to the steady torque'), L('Тя загрява вала', 'It warms the shaft')],
      correct: 0,
      explain: L('6 лопатки при 1450 min⁻¹ дават 145 Hz: Sf ≈ 3,8 – полиуретанът грее от всеки цикъл.', '6 vanes at 1450 min⁻¹ give 145 Hz: Sf ≈ 3.8 – the polyurethane warms with every cycle.'),
    },
    {
      level: 'engineer',
      q: L('Несъосност 0,4 mm. Кое се уморява?', 'A 0.4 mm offset. What tires?'),
      options: [L('Звездата и лагерите, не валът', 'The spider and the bearings, not the shaft'), L('Валът на помпата в канала', 'The pump shaft at the keyway'), L('Шпонките', 'The keys')],
      correct: 0,
      explain: L('Валът е десетки пъти под трайната си якост, а звездата е над T_KW и лагерите носят 600 N при всеки оборот.', 'The shaft is tens of times below its endurance limit, while the spider is past T_KW and the bearings carry 600 N every turn.'),
    },
  ],
};
