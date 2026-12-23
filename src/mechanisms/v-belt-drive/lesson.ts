/**
 * Lesson on V-belt drives at three levels (docs/education-framework.md): what a belt drive is for, flat, V and
 * toothed belts, how the wedge of the groove grips, the tight and the slack strand, the ratio and the slip, how a
 * drive is designed by the catalogue method (design power, section, pulleys, length, centre distance, arc of contact,
 * number of belts), the tension and the load on the shafts, Euler–Eytelwein, and the fan law that makes a changed
 * pulley dangerous. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { beltCentreDistance, beltDatumLength, beltForces, beltSpeed, beltsNeeded, eulerLimit, radToDeg, wrapAngle } from '../../core/engineering';
import { MU_EFF } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Ремъчната предавка** предава въртене от един вал на друг с безкраен ремък, обвит около две шайби. Валовете може да са далеч един от друг.',
        'A **belt drive** passes rotation from one shaft to another with an endless belt wrapped round two pulleys. The shafts may be far apart.',
      ),
      p(
        'В модела двигател 7,5 kW при 1450 min⁻¹ върти радиален вентилатор с два тесни клинови ремъка SPA: шайба ø140 на двигателя, ø200 на вентилатора.',
        'In the model a 7.5 kW motor at 1450 min⁻¹ turns a radial fan with two narrow V-belts SPA: a ø140 pulley on the motor, ø200 on the fan.',
        'intermediate',
      ),
      p(
        'Ремъците са плоски (стари трансмисии, днес – високоскоростни), клинови (класически Z, A, B, C и тесни SPZ, SPA, SPB, SPC), многоклинови (поликлинови, в колите) и зъбни (синхронни – без приплъзване, за разпределителни валове и CNC).',
        'Belts are flat (old line shafts, today high-speed drives), V-belts (classical Z, A, B, C and narrow SPZ, SPA, SPB, SPC), ribbed (poly-V, in cars) and toothed (synchronous – no slip, for camshafts and CNC).',
        'engineer',
      ),
    ],
    purpose: [
      p('Да предаде мощност между отдалечени валове и да промени оборотите – тук от 1450 на около 1005 min⁻¹.', 'To pass power between distant shafts and change the speed – here from 1450 to about 1005 min⁻¹.'),
      p(
        'Вентилаторът трябва да върти по-бавно от двигателя. Със смяна на една шайба той се настройва точно на нужния въздух – без честотен преобразувател.',
        'The fan must turn slower than the motor. By changing one pulley it is set to exactly the air needed – without a frequency converter.',
        'intermediate',
      ),
    ],
    components: [
      p('Две шайби с канали, ремъците в каналите, конусните втулки, които стягат шайбите на валовете, и шините, по които двигателят се отмества, за да опъне ремъците.', 'Two grooved pulleys, the belts in the grooves, the taper bushes that lock the pulleys on the shafts, and the rails on which the motor moves back to tension the belts.'),
      p(
        'Ремъкът е от гума с кордови нишки от полиестер на неутралния слой и тъканна обвивка. Кордът носи силата, гумата я предава на страните на канала.',
        'The belt is rubber with polyester cords on its neutral layer and a fabric cover. The cord carries the force, the rubber passes it to the flanks of the groove.',
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Ремъкът държи шайбата с **триене**. Двигателят навива долния клон на шайбата си и той се опъва; горният се отпуска. Разликата между двете сили върти вентилатора.',
        'The belt holds the pulley by **friction**. The motor winds the lower strand onto its pulley and it tightens; the upper one slackens. The difference of the two forces turns the fan.',
      ),
      p(
        'Клинът влиза в канала като клин в цепнатина: натискът по страните е 1/sin 19° ≈ 3 пъти по-голям, отколкото по дъното на плосък ремък. Затова клиновият ремък държи три пъти по-силно при същото опъване: μ′ = μ / sin(α/2).',
        'The wedge goes into the groove like a wedge into a split: the pressure on the flanks is 1/sin 19° ≈ 3 times that on the bottom of a flat belt. So a V-belt grips three times as hard with the same tension: μ′ = μ / sin(α/2).',
        'intermediate',
      ),
      p(
        'Докъде може да дърпа опънатият клон, казва формулата на Ойлер–Ейтелвайн: (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β). Отвъд тази граница ремъкът приплъзва по цялата шайба. Затова малката шайба, с по-малкия обхват β, решава.',
        'How hard the tight strand may pull is set by Euler–Eytelwein: (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β). Past this limit the belt slips round the whole pulley. So the small pulley, with the smaller arc β, decides.',
        'engineer',
      ),
    ],
    sequence: [
      p('Шпонки, шайби и втулки на двата вала; двигателят по-близо до вентилатора; ремъците с ръка в каналите; опъване с винтовете на шините до силата на проверката; линия по челата на шайбите; болтовете на краката; предпазител.', 'Keys, pulleys and bushes on both shafts; the motor closer to the fan; the belts into the grooves by hand; tensioning with the rail screws to the test force; a straightedge across the pulley faces; the foot bolts; the guard.'),
      p('Ремъците никога не се прехвърлят през ръба с лост – кордът се скъсва отвътре.', 'Belts are never levered over the rim – the cord breaks inside.', 'intermediate'),
    ],
    applications: [
      p('Вентилатори, компресори, помпи, трошачки, металорежещи машини, земеделски машини – навсякъде, където двигателят стои встрани от машината или трябва други обороти.', 'Fans, compressors, pumps, crushers, machine tools, farm machinery – wherever the motor stands beside the machine or another speed is needed.'),
      p('Клиновите ремъци са до около 30 m/s и предавателни отношения до 1:8; за точни отношения се ползват зъбни ремъци, за големи моменти при малки обороти – вериги.', 'V-belts serve up to about 30 m/s and ratios up to 1:8; for exact ratios toothed belts are used, for large torques at low speed – chains.', 'intermediate'),
    ],
    advantages: [
      p('Тиха, евтина, без смазване, гаси ударите, а при задръстване приплъзва вместо да чупи.', 'Quiet, cheap, needs no lubrication, damps shocks, and slips instead of breaking when the machine jams.'),
      p('Шайбите се сменят лесно – оборотите на машината се променят за минути.', 'Pulleys are easy to change – the machine’s speed is changed in minutes.', 'intermediate'),
    ],
    disadvantages: [
      p('Приплъзва около 1 % – отношението не е точно. Ремъците се разтягат и стареят, трябва да се дотягат.', 'Slips about 1 % – the ratio is not exact. The belts stretch and age and must be retensioned.'),
      p(
        'Опъването натоварва валовете и лагерите: тук около 1,2–1,8 kN – двадесет пъти теглото на шайбата. Съединител не дава такава сила.',
        'The tension loads the shafts and the bearings: here about 1.2–1.8 kN – twenty times the weight of the pulley. A coupling puts no such force on them.',
        'engineer',
      ),
    ],
    failures: [
      p('Свирене при пускане (приплъзване), лъскави страни на ремъка, напукана гума, скъсан ремък, износени канали.', 'Squealing at start (slip), glazed belt flanks, cracked rubber, a snapped belt, worn grooves.'),
      p(
        'Слабо опънат ремък приплъзва, загрява се и се изглажда – после приплъзва още повече. Прекомерно опънат издържа, но лагерите и валът на двигателя страдат.',
        'A slack belt slips, heats up and glazes – and then slips even more. An overtight belt survives, but the bearings and the motor shaft suffer.',
        'intermediate',
      ),
      p(
        'Изкривените шайби (не в една равнина) износват ремъците отстрани и ги обръщат в каналите. По-голяма шайба на вентилатора с 10 % повече обороти иска 33 % повече мощност – двигателят прегрява.',
        'Pulleys out of line wear the belts on one side and turn them over in the grooves. A fan sped up 10 % by a pulley change needs 33 % more power – the motor overheats.',
        'engineer',
      ),
    ],
    diagnostics: [
      p('Свирене при пускане – опъването е слабо. Черен прах под предавката – ремъкът приплъзва или се трие отстрани. Ремък, който стига дъното на канала – каналът е износен.', 'Squealing at start – the tension is low. Black dust under the drive – a belt slips or rubs on its side. A belt that reaches the groove bottom – the groove is worn.'),
    ],
    maintenance: [
      p('Проверка на опъването след първия ден и после на няколко месеца, смяна на целия комплект, проверка на каналите с шаблон.', 'Check the tension after the first day and then every few months, change the whole set, check the grooves with a gauge.', 'intermediate'),
    ],
  },
  formulas: [
    {
      id: 'ratio',
      name: L('Предавателно отношение', 'Ratio'),
      expression: 'i = d₂ / d₁ = n₁ / n₂',
      symbols: [
        { symbol: 'd₁, d₂', meaning: L('изчислителни диаметри на шайбите', 'datum diameters of the pulleys'), unit: 'mm' },
        { symbol: 'n₁, n₂', meaning: L('обороти на двата вала', 'speeds of the two shafts'), unit: 'min⁻¹' },
      ],
      level: 'beginner',
    },
    {
      id: 'speed',
      name: L('Скорост на ремъка', 'Belt speed'),
      expression: 'v = π · d₁ · n₁ / 60 000',
      symbols: [
        { symbol: 'd₁', meaning: L('диаметър на малката шайба', 'diameter of the small pulley'), unit: 'mm' },
        { symbol: 'n₁', meaning: L('обороти', 'speed'), unit: 'min⁻¹' },
        { symbol: 'v', meaning: L('скорост на ремъка', 'belt speed'), unit: 'm/s' },
      ],
      level: 'beginner',
    },
    {
      id: 'length',
      name: L('Дължина на ремъка', 'Belt length'),
      expression: 'Ld = 2a + π(d₁ + d₂)/2 + (d₂ − d₁)² / 4a',
      symbols: [
        { symbol: 'a', meaning: L('междуосие', 'centre distance'), unit: 'mm' },
        { symbol: 'Ld', meaning: L('изчислителна дължина', 'datum length'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'wrap',
      name: L('Обхват на малката шайба', 'Arc of contact on the small pulley'),
      expression: 'β₁ = 180° − 2 · asin((d₂ − d₁) / 2a)',
      symbols: [{ symbol: 'β₁', meaning: L('ъгъл, по който ремъкът лежи на шайбата', 'angle over which the belt lies on the pulley'), unit: '°' }],
      level: 'intermediate',
    },
    {
      id: 'euler',
      name: L('Ойлер–Ейтелвайн', 'Euler–Eytelwein'),
      expression: '(F₁ − F_c) / (F₂ − F_c) ≤ e^(μ′β),  μ′ = μ / sin(α/2)',
      symbols: [
        { symbol: 'F₁, F₂', meaning: L('опънат и отпуснат клон', 'tight and slack side'), unit: 'N' },
        { symbol: 'F_c', meaning: L('центробежна сила m′v²', 'centrifugal force m′v²'), unit: 'N' },
        { symbol: 'μ′', meaning: L('приведен коефициент на триене в канала', 'effective friction coefficient in the groove'), unit: '–' },
        { symbol: 'β', meaning: L('обхват', 'arc of contact'), unit: 'rad' },
      ],
      level: 'engineer',
    },
    {
      id: 'belts',
      name: L('Брой ремъци', 'Number of belts'),
      expression: 'z = P · Ks / (P_N · c₁ · c₃)',
      symbols: [
        { symbol: 'Ks', meaning: L('коефициент на режима', 'service factor'), unit: '–' },
        { symbol: 'P_N', meaning: L('мощност на един ремък по каталог', 'catalogue power of one belt'), unit: 'kW' },
        { symbol: 'c₁, c₃', meaning: L('поправки за обхвата и дължината', 'corrections for the arc and the length'), unit: '–' },
      ],
      level: 'engineer',
    },
    {
      id: 'shaft',
      name: L('Сила върху валовете', 'Load on the shafts'),
      expression: 'F_a = 2 · z · T₀ · sin(β₁/2)',
      symbols: [
        { symbol: 'T₀', meaning: L('статично опъване на един ремък', 'static tension of one belt'), unit: 'N' },
        { symbol: 'F_a', meaning: L('сила, която дърпа двата вала един към друг', 'force pulling the two shafts together'), unit: 'N' },
      ],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'ratio-model',
      title: L('Обороти на вентилатора', 'Speed of the fan'),
      level: 'beginner',
      given: [
        { symbol: 'n₁', value: 1450, unit: 'min⁻¹' },
        { symbol: 'd₁', value: 140, unit: 'mm' },
        { symbol: 'd₂', value: 200, unit: 'mm' },
      ],
      steps: [L('n₂ = n₁ · d₁ / d₂ = 1450 · 140 / 200 = 1015 min⁻¹ (с 1 % приплъзване – около 1005).', 'n₂ = n₁ · d₁ / d₂ = 1450 · 140 / 200 = 1015 min⁻¹ (with 1 % slip – about 1005).')],
      answer: { symbol: 'n₂', value: 1015, unit: 'min⁻¹' },
      compute: (g) => (g['n₁'] * g['d₁']) / g['d₂'],
    },
    {
      id: 'speed-model',
      title: L('Скорост на ремъка', 'Belt speed'),
      level: 'beginner',
      given: [
        { symbol: 'd₁', value: 140, unit: 'mm' },
        { symbol: 'n₁', value: 1450, unit: 'min⁻¹' },
      ],
      steps: [L('v = π · 140 · 1450 / 60 000 = 10,63 m/s – в добрата област 10–25 m/s.', 'v = π · 140 · 1450 / 60,000 = 10.63 m/s – in the good range of 10–25 m/s.')],
      answer: { symbol: 'v', value: 10.63, unit: 'm/s' },
      compute: (g) => beltSpeed(g['d₁'], g['n₁']),
    },
    {
      id: 'length-model',
      title: L('Дължина за желаното междуосие', 'Length for the wanted centre distance'),
      level: 'intermediate',
      given: [
        { symbol: 'd₁', value: 140, unit: 'mm' },
        { symbol: 'd₂', value: 200, unit: 'mm' },
        { symbol: 'a', value: 450, unit: 'mm' },
      ],
      steps: [
        L('Ld = 2 · 450 + π · 340 / 2 + 60² / (4 · 450) = 900 + 534,1 + 2,0 = 1436,1 mm.', 'Ld = 2 · 450 + π · 340 / 2 + 60² / (4 · 450) = 900 + 534.1 + 2.0 = 1436.1 mm.'),
        L('Най-близката стандартна дължина е 1400 mm – тя връща междуосието на 431,9 mm.', 'The nearest standard length is 1400 mm – it brings the centre distance back to 431.9 mm.'),
      ],
      answer: { symbol: 'Ld', value: 1436.1, unit: 'mm' },
      compute: (g) => beltDatumLength(g['d₁'], g['d₂'], g.a),
    },
    {
      id: 'centre-model',
      title: L('Междуосие при стандартна дължина', 'Centre distance for a standard length'),
      level: 'intermediate',
      given: [
        { symbol: 'Ld', value: 1400, unit: 'mm' },
        { symbol: 'd₁', value: 140, unit: 'mm' },
        { symbol: 'd₂', value: 200, unit: 'mm' },
      ],
      steps: [
        L('p = Ld/4 − π(d₁ + d₂)/8 = 350 − 133,5 = 216,5; q = (d₂ − d₁)²/8 = 450.', 'p = Ld/4 − π(d₁ + d₂)/8 = 350 − 133.5 = 216.5; q = (d₂ − d₁)²/8 = 450.'),
        L('a = p + √(p² − q) = 216,5 + 215,4 = 431,9 mm.', 'a = p + √(p² − q) = 216.5 + 215.4 = 431.9 mm.'),
      ],
      answer: { symbol: 'a', value: 431.92, unit: 'mm' },
      compute: (g) => beltCentreDistance(g.Ld, g['d₁'], g['d₂']),
    },
    {
      id: 'wrap-model',
      title: L('Обхват на малката шайба', 'Arc on the small pulley'),
      level: 'intermediate',
      given: [
        { symbol: 'd₁', value: 140, unit: 'mm' },
        { symbol: 'd₂', value: 200, unit: 'mm' },
        { symbol: 'a', value: 431.92, unit: 'mm' },
      ],
      steps: [L('β₁ = 180° − 2 · asin(60 / 863,8) = 180° − 7,97° = 172,0°.', 'β₁ = 180° − 2 · asin(60 / 863.8) = 180° − 7.97° = 172.0°.')],
      answer: { symbol: 'β₁', value: 172.03, unit: '°' },
      compute: (g) => radToDeg(wrapAngle(g['d₁'], g['d₂'], g.a)),
    },
    {
      id: 'belts-model',
      title: L('Колко ремъка', 'How many belts'),
      level: 'engineer',
      given: [
        { symbol: 'P_d', value: 9, unit: 'kW' },
        { symbol: 'P_N', value: 6.0, unit: 'kW' },
        { symbol: 'c₁', value: 0.982, unit: '–' },
        { symbol: 'c₃', value: 0.91, unit: '–' },
      ],
      steps: [
        L('P_d = 7,5 · 1,2 = 9 kW. От таблицата SPA ø140 при 1450 min⁻¹: 5,56 + 0,44 = 6,00 kW на ремък.', 'P_d = 7.5 · 1.2 = 9 kW. From the SPA table, ø140 at 1450 min⁻¹: 5.56 + 0.44 = 6.00 kW a belt.'),
        L('z = 9 / (6,00 · 0,982 · 0,91) = 9 / 5,36 = 1,68 → 2 ремъка.', 'z = 9 / (6.00 · 0.982 · 0.91) = 9 / 5.36 = 1.68 → 2 belts.'),
      ],
      answer: { symbol: 'z', value: 1.678, unit: '–' },
      compute: (g) => g.P_d / (g.P_N * g['c₁'] * g['c₃']),
    },
    {
      id: 'tension-model',
      title: L('Статично опъване на ремък', 'Static tension of a belt'),
      level: 'engineer',
      given: [
        { symbol: 'P_d', value: 9, unit: 'kW' },
        { symbol: 'z', value: 2, unit: '–' },
        { symbol: 'v', value: 10.629, unit: 'm/s' },
        { symbol: 'c₁', value: 0.9822, unit: '–' },
        { symbol: "m′", value: 0.13, unit: 'kg/m' },
        { symbol: 'β₁', value: 3.0026, unit: 'rad' },
      ],
      steps: [
        L('F_u = 1000 · 9 / (2 · 10,63) = 423 N; F_c = 0,13 · 10,63² = 14,7 N.', 'F_u = 1000 · 9 / (2 · 10.63) = 423 N; F_c = 0.13 · 10.63² = 14.7 N.'),
        L('F₁ = 423 · 1,25 / 0,982 + 14,7 = 553 N; F₂ = 423 · 0,268 / 0,982 + 14,7 = 130 N.', 'F₁ = 423 · 1.25 / 0.982 + 14.7 = 553 N; F₂ = 423 · 0.268 / 0.982 + 14.7 = 130 N.'),
        L('T₀ = 0,9 · (553 + 130) / 2 = 308 N на ремък.', 'T₀ = 0.9 · (553 + 130) / 2 = 308 N a belt.'),
      ],
      answer: { symbol: 'T₀', value: 307.6, unit: 'N' },
      compute: (g) => beltForces(g.P_d, g.z, g.v, g['c₁'], g["m′"], g['β₁']).T0,
    },
    {
      id: 'shaft-model',
      title: L('Сила върху вала на двигателя', 'Load on the motor shaft'),
      level: 'engineer',
      given: [
        { symbol: 'z', value: 2, unit: '–' },
        { symbol: 'T₀', value: 307.6, unit: 'N' },
        { symbol: 'β₁', value: 172.03, unit: '°' },
      ],
      steps: [L('F_a = 2 · 2 · 307,6 · sin 86,0° = 1227 N; нови ремъци с 1,5·T₀ – до 1841 N.', 'F_a = 2 · 2 · 307.6 · sin 86.0° = 1227 N; new belts at 1.5·T₀ – up to 1841 N.')],
      answer: { symbol: 'F_a', value: 1227.4, unit: 'N' },
      compute: (g) => 2 * g.z * g['T₀'] * Math.sin((g['β₁'] * Math.PI) / 360),
    },
    {
      id: 'euler-model',
      title: L('Границата на приплъзване', 'The slip limit'),
      level: 'engineer',
      given: [
        { symbol: 'μ′', value: Number(MU_EFF.toFixed(4)), unit: '–' },
        { symbol: 'β₁', value: 3.0026, unit: 'rad' },
      ],
      steps: [
        L('μ′ = 0,512 (μ ≈ 0,17 в канал 38°); e^(0,512 · 3,0026) = e^1,538 = 4,66.', 'μ′ = 0.512 (μ ≈ 0.17 in a 38° groove); e^(0.512 · 3.0026) = e^1.538 = 4.66.'),
        L('Опънатият клон може да е най-много 4,66 пъти по-силен от отпуснатия (без F_c), иначе ремъкът приплъзва.', 'The tight strand may be at most 4.66 times the slack one (less F_c), else the belt slips.'),
      ],
      answer: { symbol: 'e^(μ′β)', value: 4.656, unit: '–' },
      compute: (g) => eulerLimit(g['μ′'], g['β₁']),
    },
  ],
  exercises: [
    {
      id: 'ratio-2900',
      level: 'beginner',
      prompt: L('Двигател 2900 min⁻¹ с шайба ø100 върти шайба ø250. Колко са оборотите ѝ (без приплъзване)?', 'A 2900 min⁻¹ motor with a ø100 pulley turns a ø250 pulley. What is its speed (no slip)?'),
      given: [
        { symbol: 'n₁', value: 2900, unit: 'min⁻¹' },
        { symbol: 'd₁', value: 100, unit: 'mm' },
        { symbol: 'd₂', value: 250, unit: 'mm' },
      ],
      answer: { symbol: 'n₂', unit: 'min⁻¹' },
      hint: L('n₂ = n₁ · d₁ / d₂', 'n₂ = n₁ · d₁ / d₂'),
      explain: L('2900 · 100 / 250 = 1160 min⁻¹.', '2900 · 100 / 250 = 1160 min⁻¹.'),
      solve: (g) => (g['n₁'] * g['d₁']) / g['d₂'],
    },
    {
      id: 'speed-180',
      level: 'beginner',
      prompt: L('Шайба ø180 върти с 2900 min⁻¹. Каква е скоростта на ремъка?', 'A ø180 pulley turns at 2900 min⁻¹. What is the belt speed?'),
      given: [
        { symbol: 'd₁', value: 180, unit: 'mm' },
        { symbol: 'n₁', value: 2900, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'v', unit: 'm/s' },
      hint: L('v = π · d · n / 60 000', 'v = π · d · n / 60,000'),
      explain: L('π · 180 · 2900 / 60 000 = 27,3 m/s – близо до горната граница за клинови ремъци.', 'π · 180 · 2900 / 60,000 = 27.3 m/s – near the upper limit for V-belts.'),
      solve: (g) => beltSpeed(g['d₁'], g['n₁']),
    },
    {
      id: 'length-600',
      level: 'intermediate',
      prompt: L('Шайби ø125 и ø315 на междуосие 600 mm. Каква дължина на ремъка трябва?', 'Pulleys ø125 and ø315 at a centre distance of 600 mm. What belt length is needed?'),
      given: [
        { symbol: 'd₁', value: 125, unit: 'mm' },
        { symbol: 'd₂', value: 315, unit: 'mm' },
        { symbol: 'a', value: 600, unit: 'mm' },
      ],
      answer: { symbol: 'Ld', unit: 'mm' },
      hint: L('Ld = 2a + π(d₁ + d₂)/2 + (d₂ − d₁)²/4a', 'Ld = 2a + π(d₁ + d₂)/2 + (d₂ − d₁)²/4a'),
      explain: L('1200 + 691,2 + 15,0 = 1906 mm – стандартната е 1900 mm.', '1200 + 691.2 + 15.0 = 1906 mm – the standard one is 1900 mm.'),
      solve: (g) => beltDatumLength(g['d₁'], g['d₂'], g.a),
    },
    {
      id: 'wrap-600',
      level: 'intermediate',
      prompt: L('Същите шайби ø125 и ø315 на 600 mm. Какъв е обхватът на малката шайба?', 'The same ø125 and ø315 pulleys at 600 mm. What is the arc on the small pulley?'),
      given: [
        { symbol: 'd₁', value: 125, unit: 'mm' },
        { symbol: 'd₂', value: 315, unit: 'mm' },
        { symbol: 'a', value: 600, unit: 'mm' },
      ],
      answer: { symbol: 'β₁', unit: '°' },
      hint: L('β₁ = 180° − 2 · asin((d₂ − d₁)/2a)', 'β₁ = 180° − 2 · asin((d₂ − d₁)/2a)'),
      explain: L('180° − 2 · asin(190/1200) = 180° − 18,2° = 161,8° – c₁ пада до около 0,95.', '180° − 2 · asin(190/1200) = 180° − 18.2° = 161.8° – c₁ falls to about 0.95.'),
      solve: (g) => radToDeg(wrapAngle(g['d₁'], g['d₂'], g.a)),
    },
    {
      id: 'fan-cube',
      level: 'intermediate',
      prompt: L(
        'Вентилаторът поема 7,5 kW при 1005 min⁻¹. Голямата шайба е сменена с ø180 и той върти с 1117 min⁻¹. Колко мощност иска сега?',
        'The fan takes 7.5 kW at 1005 min⁻¹. The large pulley was changed for a ø180 one and it turns at 1117 min⁻¹. How much power does it need now?',
      ),
      given: [
        { symbol: 'P₀', value: 7.5, unit: 'kW' },
        { symbol: 'n₀', value: 1005, unit: 'min⁻¹' },
        { symbol: 'n', value: 1117, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'P', unit: 'kW' },
      hint: L('При вентилатор P расте с куба на оборотите: P = P₀ · (n/n₀)³', 'For a fan P grows with the cube of the speed: P = P₀ · (n/n₀)³'),
      explain: L('7,5 · (1117/1005)³ = 10,3 kW – двигателят от 7,5 kW е претоварен с 37 % и ще изгори.', '7.5 · (1117/1005)³ = 10.3 kW – the 7.5 kW motor is overloaded by 37 % and will burn out.'),
      solve: (g) => g['P₀'] * (g.n / g['n₀']) ** 3,
    },
    {
      id: 'belts-18',
      level: 'engineer',
      prompt: L('P_d = 18 kW, един ремък SPA ø160 носи 6,92 + 0,44 kW, c₁ = 0,97, c₃ = 0,93. Колко ремъка трябват?', 'P_d = 18 kW, one SPA belt on ø160 carries 6.92 + 0.44 kW, c₁ = 0.97, c₃ = 0.93. How many belts are needed?'),
      given: [
        { symbol: 'P_d', value: 18, unit: 'kW' },
        { symbol: 'P_N', value: 7.36, unit: 'kW' },
        { symbol: 'c₁', value: 0.97, unit: '–' },
        { symbol: 'c₃', value: 0.93, unit: '–' },
      ],
      answer: { symbol: 'z', unit: '–' },
      hint: L('z = P_d / (P_N · c₁ · c₃), закръглено нагоре', 'z = P_d / (P_N · c₁ · c₃), rounded up'),
      explain: L('18 / (7,36 · 0,97 · 0,93) = 18 / 6,64 = 2,71 → 3 ремъка.', '18 / (7.36 · 0.97 · 0.93) = 18 / 6.64 = 2.71 → 3 belts.'),
      solve: (g) => beltsNeeded(g.P_d, g.P_N, g['c₁'], g['c₃']),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Как ремъкът предава въртенето на шайбата?', 'How does the belt pass the rotation to the pulley?'),
      options: [L('С триене', 'By friction'), L('Със зъби', 'With teeth'), L('С магнитно поле', 'With a magnetic field')],
      correct: 0,
      explain: L('Клиновият ремък държи с триене по страните на канала. Само зъбните ремъци имат зъби.', 'A V-belt grips by friction on the flanks of the groove. Only toothed belts have teeth.'),
    },
    {
      level: 'beginner',
      q: L('Шайбата на вентилатора е по-голяма от тази на двигателя. Вентилаторът върти…', 'The fan pulley is larger than the motor pulley. The fan turns…'),
      options: [L('по-бавно, с по-голям момент', 'slower, with more torque'), L('по-бързо', 'faster'), L('със същите обороти', 'at the same speed')],
      correct: 0,
      explain: L('n₂ = n₁ · d₁/d₂: по-голямата шайба върти по-бавно, а моментът расте в същото отношение.', 'n₂ = n₁ · d₁/d₂: the larger pulley turns slower, and the torque grows by the same ratio.'),
    },
    {
      level: 'beginner',
      q: L('Кой клон на ремъка е опънатият в модела?', 'Which strand of the belt is the tight one in the model?'),
      options: [L('Долният – двигателят го навива', 'The lower – the motor winds it in'), L('Горният', 'The upper'), L('И двата са еднакво опънати', 'Both are equally tight')],
      correct: 0,
      explain: L('Двигателят върти обратно на часовниковата стрелка и навива долния клон. Горният се отпуска и провисва – така обхватът на шайбите расте.', 'The motor turns anticlockwise and winds in the lower strand. The upper one slackens and sags – so the arc on the pulleys grows.'),
    },
    {
      level: 'beginner',
      q: L('Как се слагат ремъците?', 'How are the belts fitted?'),
      options: [L('Двигателят се доближава и ремъците влизат с ръка', 'The motor is moved closer and the belts go on by hand'), L('С отвертка през ръба на шайбата', 'With a screwdriver over the rim'), L('Шайбата се загрява', 'The pulley is heated')],
      correct: 0,
      explain: L('Лостът скъсва корда в ремъка отвътре – ремъкът изглежда цял, но скоро се къса.', 'A lever breaks the cord inside the belt – it looks whole, but soon snaps.'),
    },
    {
      level: 'intermediate',
      q: L('Защо клиновият ремък държи по-силно от плоския при същото опъване?', 'Why does a V-belt grip harder than a flat belt with the same tension?'),
      options: [L('Клинът натиска страните на канала около три пъти по-силно', 'The wedge presses the flanks of the groove about three times as hard'), L('Гумата му е по-лепкава', 'Its rubber is stickier'), L('По-дебел е', 'It is thicker')],
      correct: 0,
      explain: L('μ′ = μ / sin(α/2): при 38° това е около 3·μ.', 'μ′ = μ / sin(α/2): at 38° that is about 3·μ.'),
    },
    {
      level: 'intermediate',
      q: L('Ремъкът стига до дъното на канала. Какво значи това?', 'The belt reaches the bottom of the groove. What does it mean?'),
      options: [L('Каналът или ремъкът е износен – ще приплъзва', 'The groove or the belt is worn – it will slip'), L('Така е правилно', 'That is right'), L('Ремъкът е твърде опънат', 'The belt is too tight')],
      correct: 0,
      explain: L('Ремъкът носи само по страните. На дъното клинът вече не работи и триенето пада.', 'The belt bears only on the flanks. On the bottom the wedge no longer works and the friction falls.'),
    },
    {
      level: 'intermediate',
      q: L('Един ремък от комплекта е скъсан. Какво се сменя?', 'One belt of the set has snapped. What is changed?'),
      options: [L('Целият комплект', 'The whole set'), L('Само скъсаният', 'Only the snapped one'), L('Нищо – вторият стига', 'Nothing – the second one is enough')],
      correct: 0,
      explain: L('Старите ремъци са разтегнати. Новият, по-къс, би носил почти целия товар и бързо би се износил.', 'The old belts have stretched. The new, shorter one would carry nearly all the load and wear fast.'),
    },
    {
      level: 'intermediate',
      q: L('Малката шайба е заменена с ø112 вместо ø140 (за по-малко обороти на вентилатора). Какво става с ремъците?', 'The small pulley is replaced with a ø112 one instead of ø140 (for a slower fan). What happens to the belts?'),
      options: [L('Всеки носи по-малко – може да трябват повече ремъци', 'Each carries less – more belts may be needed'), L('Носят повече', 'They carry more'), L('Нищо не се променя', 'Nothing changes')],
      correct: 0,
      explain: L('На малка шайба ремъкът се огъва повече и върви по-бавно – мощността му по каталог пада. По-добре се увеличава голямата шайба.', 'On a small pulley the belt bends more and runs slower – its catalogue power falls. It is better to enlarge the large pulley.'),
    },
    {
      level: 'engineer',
      q: L('Какво казва формулата на Ойлер–Ейтелвайн?', 'What does the Euler–Eytelwein formula say?'),
      options: [
        L('Колко пъти опънатият клон може да е по-силен от отпуснатия, преди ремъкът да приплъзне', 'How many times the tight strand may exceed the slack one before the belt slips'),
        L('Колко дълъг е ремъкът', 'How long the belt is'),
        L('Колко дълго живее ремъкът', 'How long the belt lives'),
      ],
      correct: 0,
      explain: L('(F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β) – тук 4,66 на малката шайба.', '(F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β) – here 4.66 on the small pulley.'),
    },
    {
      level: 'engineer',
      q: L('Защо центробежната сила се вади от двата клона преди сравнението с Ойлер?', 'Why is the centrifugal force taken off both strands before comparing with Euler?'),
      options: [
        L('Тя опъва ремъка, но не го притиска в канала', 'It pulls the belt but does not press it into the groove'),
        L('Защото е малка', 'Because it is small'),
        L('Защото действа само на голямата шайба', 'Because it acts only on the large pulley'),
      ],
      correct: 0,
      explain: L('Част от опъването отива да държи ремъка на кривата – тя не дава триене. При високи скорости тя изяжда мощността на ремъка.', 'Part of the tension goes into holding the belt on its curve – it gives no friction. At high speeds it eats the belt’s power.'),
    },
    {
      level: 'engineer',
      q: L('Ремъците са опънати „колкото може повече“. Кое страда първо?', 'The belts were tensioned “as tight as possible”. What suffers first?'),
      options: [L('Лагерите и валът на двигателя', 'The bearings and the motor shaft'), L('Ремъците приплъзват', 'The belts slip'), L('Вентилаторът върти по-бавно', 'The fan turns slower')],
      correct: 0,
      explain: L('Силата върху валовете F_a = 2zT₀·sin(β/2) расте с опъването. Ремъците издържат, лагерите прегряват.', 'The load on the shafts F_a = 2zT₀·sin(β/2) grows with the tension. The belts survive, the bearings run hot.'),
    },
    {
      level: 'engineer',
      q: L('Вентилаторът е ускорен с 10 % със смяна на шайба. Колко повече мощност иска?', 'The fan was sped up 10 % by a pulley change. How much more power does it need?'),
      options: [L('Около 33 %', 'About 33 %'), L('10 %', '10 %'), L('21 %', '21 %')],
      correct: 0,
      explain: L('P ~ n³: 1,1³ = 1,33. Двигателят и ремъците трябва да се проверят отново.', 'P ~ n³: 1.1³ = 1.33. The motor and the belts must be checked again.'),
    },
  ],
};
