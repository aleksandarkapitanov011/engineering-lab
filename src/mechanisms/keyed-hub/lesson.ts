/**
 * Lesson on keys and splines at three levels (docs/education-framework.md): what a shaft–hub joint is, how a
 * parallel key passes the torque, choosing the key from the shaft diameter, the bearing pressure and the key
 * length, two keys and splines. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  keyBearingPressure,
  keyEffectiveLength,
  keyShearStress,
  parallelKeyFor,
  requiredKeyLength,
  splineBearingPressure,
  torqueFromPower,
  partEnduranceLimit,
  wohlerLife,
} from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        'Съединението вал – главина свързва вал с част, която се върти с него: зъбно колело, ремъчна шайба, съединител. Най-простото е с **призматична шпонка** – стоманено блокче в два срещуположни канала.',
        'A shaft–hub joint connects a shaft to a part that turns with it: a gear, a pulley, a coupling. The simplest uses a **parallel key** – a steel block in two facing slots.',
      ),
      p(
        'В модела валът ø30 носи клиноремъчна шайба; шпонката B 8 × 7 × 40 предава момента от шайбата на вала.',
        'In the model the ø30 shaft carries a V-belt pulley; the key B 8 × 7 × 40 passes the torque from the pulley to the shaft.',
        'intermediate',
      ),
    ],
    purpose: [
      p('Да предаде въртящ момент между вала и главината, без те да се превъртат една спрямо друга.', 'To pass torque between the shaft and the hub without them slipping round on each other.'),
      p(
        'Шпонката не държи главината по оста. Затова главината опира в раменото на вала и се притиска с челна шайба и болт.',
        'The key does not hold the hub along the axis. That is why the hub bears on the shaft shoulder and is clamped by an end washer and a bolt.',
        'intermediate',
      ),
    ],
    components: [
      p('Вал с шпонков канал, шпонка, главина с канал в отвора, и детайли за осово закрепване (рамо, челна шайба, болт).', 'A shaft with a keyway, the key, a hub with a keyway in its bore, and the parts that fix it axially (shoulder, end washer, bolt).'),
      p(
        'Каналът във вала е дълбок t1 = 4 mm, в главината t2 = 3,3 mm; шпонката е висока 7 mm, така че отгоре остава хлабина.',
        'The keyway in the shaft is t1 = 4 mm deep, in the hub t2 = 3.3 mm; the key is 7 mm high, so there is a gap on top.',
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Когато шайбата се завърти, стената на нейния канал натиска шпонката отстрани; шпонката натиска стената на канала във вала – и валът се завърта. Моментът минава като **натиск по страните** на шпонката.',
        'When the pulley turns, the side of its keyway presses on the key; the key presses on the side of the shaft’s keyway – and the shaft turns. The torque passes as **pressure on the key’s sides**.',
      ),
      p(
        'Силата върху шпонката е F = 2·T/d. Тя е по-голяма за по-тънък вал, затова шпонката се избира по диаметъра на вала.',
        'The force on the key is F = 2·T/d. It is larger on a thinner shaft, which is why the key is chosen from the shaft diameter.',
        'intermediate',
      ),
      p(
        'Натискът не е равномерен по дължината: торзионната деформация на вала товари повече края откъм момента. Затова дължина над около 1,5·d почти не помага.',
        'The pressure is not even along the length: the twist of the shaft loads the end towards the torque more. So a length beyond about 1.5·d hardly helps.',
        'engineer',
      ),
    ],
    sequence: [
      p('Почисти канала, сложи шпонката в канала на вала, надени главината с канала ѝ срещу шпонката, притисни я към раменото и затегни челната шайба.', 'Clean the keyway, put the key into the shaft’s keyway, slide the hub on with its keyway in line with the key, press it to the shoulder and tighten the end washer.'),
      p('Сваля се със съемник, без удари по главината.', 'It comes off with a puller, without blows on the hub.', 'intermediate'),
    ],
    applications: [
      p('Ремъчни шайби, зъбни колела, съединители, вентилатори, помпи – почти всеки вал в машиностроенето.', 'Pulleys, gears, couplings, fans, pumps – almost every shaft in machinery.'),
      p('Шлицове има там, където главината трябва да се плъзга или моментът е голям: скоростни кутии, карданни валове.', 'Splines are used where the hub must slide or the torque is large: gearboxes, propeller shafts.', 'intermediate'),
    ],
    advantages: [p('Проста, евтина, стандартна; лесно се сглобява и разглобява.', 'Simple, cheap, standard; easy to put together and take apart.')],
    disadvantages: [
      p('Каналът отслабва вала и концентрира напрежения; при реверсивен или ударен товар шпонката се разбива.', 'The keyway weakens the shaft and concentrates stress; under reversing or shock loads the key hammers loose.'),
      p('Едностранният канал изважда главината леко от център – за точни и бързи валове се предпочитат шлицове или пресови сглобки.', 'The one-sided slot pulls the hub slightly off centre – precise, fast shafts prefer splines or press fits.', 'engineer'),
    ],
    failures: [
      p('Смачкани страни на канала, разбита шпонка, пукнат вал в края на канала.', 'Crushed keyway sides, a hammered key, a shaft cracked at the end of the keyway.'),
      p(
        'При хлабина и реверсивен момент шпонката удря напред-назад и каналите се „разбиват“ – превъртането идва бавно, после изведнъж.',
        'With play and a reversing torque the key knocks back and forth and the slots wallow out – slipping comes slowly, then all at once.',
        'intermediate',
      ),
      p(
        'При претоварване първа се смачква стената на канала в главината (612 N·m, четири пъти над номиналния момент), после шпонката и каналът във вала; срязването на шпонката идва най-накрая.',
        'Under overload the wall of the hub keyway crushes first (612 N·m, four times the nominal torque), then the key and the shaft keyway; the key shears last of all.',
        'intermediate',
      ),
      p(
        'Умора: валът се върти през огъването от ремъците и всяка точка минава от опън в натиск веднъж на оборот. В модела опасното място е седлото на лагера – там моментът е най-голям и пресованият пръстен концентрира напрежението.',
        'Fatigue: the shaft turns through the bending from the belts and every point goes from tension to compression once a turn. In the model the dangerous spot is the bearing seat – the moment is largest there and the pressed-on ring concentrates the stress.',
        'engineer',
      ),
    ],
    diagnostics: [
      p('Белег през главината и вала показва превъртане. Почукване при пускане и спиране – хлабина в шпонката.', 'A mark across the hub and the shaft shows slipping. A knock when starting and stopping means play at the key.'),
    ],
    maintenance: [
      p('Разбита шпонка се сменя заедно с проверка на каналите; разширен канал в главината се фрезова на следващия размер.', 'A hammered key is replaced and the keyways checked; a widened hub keyway is milled out to the next size.', 'intermediate'),
    ],
  },
  formulas: [
    {
      id: 'force',
      name: L('Сила върху шпонката', 'Force on the key'),
      expression: 'F = 2 · T / d',
      symbols: [
        { symbol: 'T', meaning: L('въртящ момент', 'torque'), unit: 'N·mm' },
        { symbol: 'd', meaning: L('диаметър на вала', 'shaft diameter'), unit: 'mm' },
      ],
      level: 'beginner',
    },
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
      id: 'length',
      name: L('Работна дължина', 'Working length'),
      expression: 'A: lw = L − b;  B: lw = L;  C: lw = L − b/2',
      symbols: [
        { symbol: 'L', meaning: L('дължина на шпонката', 'key length'), unit: 'mm' },
        { symbol: 'b', meaning: L('ширина на шпонката', 'key width'), unit: 'mm' },
      ],
      level: 'intermediate',
      source: 'DIN 6885-1',
    },
    {
      id: 'pressure',
      name: L('Натиск върху шпонката', 'Bearing pressure on the key'),
      expression: 'p = 2·T / (d · (h − t1) · lw) ≤ p_adm',
      symbols: [
        { symbol: 'h', meaning: L('височина на шпонката', 'key height'), unit: 'mm' },
        { symbol: 't1', meaning: L('дълбочина на канала във вала', 'keyway depth in the shaft'), unit: 'mm' },
        { symbol: 'p_adm', meaning: L('допустим натиск: стомана ≈ 100, чугун ≈ 55', 'allowed pressure: steel ≈ 100, cast iron ≈ 55'), unit: 'MPa' },
      ],
      level: 'intermediate',
      source: 'DIN 6892',
    },
    {
      id: 'shear',
      name: L('Срязване на шпонката', 'Shear in the key'),
      expression: 'τ = 2·T / (d · b · lw)',
      symbols: [{ symbol: 'τ', meaning: L('тангенциално напрежение', 'shear stress'), unit: 'MPa' }],
      level: 'intermediate',
    },
    {
      id: 'two',
      name: L('Две шпонки', 'Two keys'),
      expression: 'p = 2·T / (d · (h − t1) · lw · 1,5)',
      symbols: [{ symbol: '1,5', meaning: L('две шпонки носят като 1,5 – не лягат еднакво', 'two keys carry like 1.5 – they never bear equally'), unit: '–' }],
      level: 'engineer',
      source: 'DIN 6892',
    },
    {
      id: 'spline',
      name: L('Шлицово съединение', 'Spline'),
      expression: 'p = 2·T / (dm · h′ · L · z · 0,75);  dm = (D + d)/2;  h′ = (D − d)/2 − 2·c',
      symbols: [
        { symbol: 'z', meaning: L('брой зъби', 'number of teeth'), unit: '–' },
        { symbol: 'c', meaning: L('фаска на зъбите', 'tooth chamfer'), unit: 'mm' },
      ],
      level: 'engineer',
      source: 'ISO 14',
    },
    {
      id: 'wohler',
      name: L('Живот по кривата на Wöhler', 'Life from the Wöhler curve'),
      expression: 'N = ND·(σD/σa)^k  (σa > σD);  N = ∞  (σa ≤ σD)',
      symbols: [
        { symbol: 'σa', meaning: L('амплитуда на напрежението', 'stress amplitude'), unit: 'MPa' },
        { symbol: 'σD', meaning: L('трайна якост на мястото', 'endurance limit of the spot'), unit: 'MPa' },
        { symbol: 'ND, k', meaning: L('коляно и наклон на кривата (10⁶ и 5 за детайл с концентратор)', 'knee and slope of the curve (10⁶ and 5 for a notched part)'), unit: '–' },
      ],
      level: 'intermediate',
      source: 'FKM',
    },
    {
      id: 'endurance',
      name: L('Трайна якост на детайла', 'Endurance limit of the part'),
      expression: 'σD = σbW / (βk/K2 + 1/KF − 1)',
      symbols: [
        { symbol: 'σbW', meaning: L('граница на умора на гладък полиран образец при огъване', 'bending fatigue limit of a smooth polished specimen'), unit: 'MPa' },
        { symbol: 'βk', meaning: L('ефективен коефициент на концентрация', 'fatigue notch factor'), unit: '–' },
        { symbol: 'K2', meaning: L('фактор на размера', 'size factor'), unit: '–' },
        { symbol: 'KF', meaning: L('фактор на повърхността', 'surface factor'), unit: '–' },
      ],
      level: 'engineer',
      source: 'DIN 743',
    },
  ],
  examples: [
    {
      id: 'key-30',
      title: L('Шпонка за вал ø30', 'Key for a ø30 shaft'),
      level: 'beginner',
      given: [{ symbol: 'd', value: 30, unit: 'mm' }],
      steps: [
        L('В таблицата ISO/R 773 ø30 е в реда „над 22 до 30 mm“.', 'In the ISO/R 773 table ø30 falls in the row “over 22 up to 30 mm”.'),
        L('Шпонката е b × h = 8 × 7 mm, каналът във вала е t1 = 4 mm, в главината t2 = 3,3 mm.', 'The key is b × h = 8 × 7 mm, the shaft keyway t1 = 4 mm, the hub keyway t2 = 3.3 mm.'),
      ],
      answer: { symbol: 'b', value: 8, unit: 'mm' },
      compute: (g) => parallelKeyFor(g.d).b,
    },
    {
      id: 'torque-15kw',
      title: L('Момент на вала', 'Torque on the shaft'),
      level: 'beginner',
      given: [
        { symbol: 'P', value: 15, unit: 'kW' },
        { symbol: 'n', value: 960, unit: 'min⁻¹' },
      ],
      steps: [L('T = 9550 · 15 / 960 = 149,2 N·m.', 'T = 9550 · 15 / 960 = 149.2 N·m.')],
      answer: { symbol: 'T', value: 149.2, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'pressure-model',
      title: L('Натиск върху шпонката в модела', 'Bearing pressure on the key of the model'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 149.2, unit: 'N·m' },
        { symbol: 'd', value: 30, unit: 'mm' },
        { symbol: 'h', value: 7, unit: 'mm' },
        { symbol: 't1', value: 4, unit: 'mm' },
        { symbol: 'lw', value: 40, unit: 'mm' },
      ],
      steps: [
        L('Силата: F = 2 · 149 200 / 30 = 9 947 N.', 'The force: F = 2 · 149,200 / 30 = 9,947 N.'),
        L('Опорната площ в главината: (h − t1) · lw = 3 · 40 = 120 mm².', 'The bearing area in the hub: (h − t1) · lw = 3 · 40 = 120 mm².'),
        L('p = 9 947 / 120 = 82,9 MPa < 100 MPa – стоманената главина издържа (S = 1,2).', 'p = 9,947 / 120 = 82.9 MPa < 100 MPa – a steel hub holds (S = 1.2).'),
      ],
      answer: { symbol: 'p', value: 82.9, unit: 'MPa' },
      compute: (g) => keyBearingPressure(g.T, g.d, g.h, g.t1, g.lw),
    },
    {
      id: 'shear-model',
      title: L('Срязване на шпонката в модела', 'Shear in the key of the model'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 149.2, unit: 'N·m' },
        { symbol: 'd', value: 30, unit: 'mm' },
        { symbol: 'b', value: 8, unit: 'mm' },
        { symbol: 'lw', value: 40, unit: 'mm' },
      ],
      steps: [
        L('Срязваната площ е b · lw = 8 · 40 = 320 mm².', 'The sheared area is b · lw = 8 · 40 = 320 mm².'),
        L('τ = 9 947 / 320 = 31,1 MPa – далеч под допустимите ~ 90 MPa. Решава натискът, не срязването.', 'τ = 9,947 / 320 = 31.1 MPa – far below the allowed ~ 90 MPa. Pressure decides, not shear.'),
      ],
      answer: { symbol: 'τ', value: 31.1, unit: 'MPa' },
      compute: (g) => keyShearStress(g.T, g.d, g.b, g.lw),
    },
    {
      id: 'cast-iron',
      title: L('Ако главината е чугунена', 'If the hub is cast iron'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 149.2, unit: 'N·m' },
        { symbol: 'd', value: 30, unit: 'mm' },
        { symbol: 'h', value: 7, unit: 'mm' },
        { symbol: 't1', value: 4, unit: 'mm' },
        { symbol: 'p_adm', value: 55, unit: 'MPa' },
      ],
      steps: [
        L('lw = 2·T / (d · (h − t1) · p_adm) = 298 400 / (30 · 3 · 55) = 60,3 mm.', 'lw = 2·T / (d · (h − t1) · p_adm) = 298,400 / (30 · 3 · 55) = 60.3 mm.'),
        L('Това е повече от главината (50 mm) и от 1,5·d = 45 mm: една шпонка не стига – две шпонки или шлицове.', 'That is longer than the hub (50 mm) and than 1.5·d = 45 mm: one key is not enough – two keys or a spline.'),
      ],
      answer: { symbol: 'lw', value: 60.3, unit: 'mm' },
      compute: (g) => requiredKeyLength(g.T, g.d, g.h, g.t1, g['p_adm']),
    },
    {
      id: 'spline-model',
      title: L('Шлицове 6 × 26 × 30 вместо шпонка', 'Spline 6 × 26 × 30 instead of a key'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 149.2, unit: 'N·m' },
        { symbol: 'd', value: 26, unit: 'mm' },
        { symbol: 'D', value: 30, unit: 'mm' },
        { symbol: 'L', value: 40, unit: 'mm' },
        { symbol: 'z', value: 6, unit: '–' },
        { symbol: 'c', value: 0.3, unit: 'mm' },
      ],
      steps: [
        L('dm = (30 + 26)/2 = 28 mm; h′ = (30 − 26)/2 − 2 · 0,3 = 1,4 mm.', 'dm = (30 + 26)/2 = 28 mm; h′ = (30 − 26)/2 − 2 · 0.3 = 1.4 mm.'),
        L('p = 298 400 / (28 · 1,4 · 40 · 6 · 0,75) = 42,3 MPa – половината от натиска върху шпонката.', 'p = 298,400 / (28 · 1.4 · 40 · 6 · 0.75) = 42.3 MPa – half the pressure on the key.'),
      ],
      answer: { symbol: 'p', value: 42.3, unit: 'MPa' },
      compute: (g) => splineBearingPressure(g.T, g.d, g.D, g.L, g.z, g.c),
    },
    {
      id: 'seat-endurance',
      title: L('Трайна якост на седлото на лагера', 'Endurance limit of the bearing seat'),
      level: 'engineer',
      given: [
        { symbol: 'σbW', value: 350, unit: 'MPa' },
        { symbol: 'βk', value: 2.0, unit: '–' },
        { symbol: 'K2', value: 0.907, unit: '–' },
        { symbol: 'KF', value: 0.856, unit: '–' },
      ],
      steps: [
        L('Гладкият образец от C45 издържа σbW = 350 MPa при огъване с въртене.', 'A smooth C45 specimen withstands σbW = 350 MPa in rotating bending.'),
        L('Пресованият пръстен (βk = 2,0), диаметърът 30 mm (K2 = 0,907) и струговането (KF = 0,856) свалят тази стойност.', 'The pressed-on ring (βk = 2.0), the diameter of 30 mm (K2 = 0.907) and the turned surface (KF = 0.856) lower it.'),
        L('σD = 350 / (2,0/0,907 + 1/0,856 − 1) = 147,5 MPa – по-малко от половината.', 'σD = 350 / (2.0/0.907 + 1/0.856 − 1) = 147.5 MPa – less than half.'),
      ],
      answer: { symbol: 'σD', value: 147.5, unit: 'MPa' },
      compute: (g) => partEnduranceLimit(g['σbW'], g['βk'], g.K2, g.KF),
    },
  ],
  exercises: [
    {
      id: 'key-45',
      level: 'beginner',
      prompt: L('Каква ширина b има призматичната шпонка за вал ø45?', 'How wide is the parallel key for a ø45 shaft?'),
      given: [{ symbol: 'd', value: 45, unit: 'mm' }],
      answer: { symbol: 'b', unit: 'mm' },
      hint: L('Таблица ISO/R 773: ред „над 44 до 50 mm“.', 'Table ISO/R 773: row “over 44 up to 50 mm”.'),
      explain: L('14 × 9 mm, t1 = 5,5 mm, t2 = 3,8 mm.', '14 × 9 mm, t1 = 5.5 mm, t2 = 3.8 mm.'),
      solve: (g) => parallelKeyFor(g.d).b,
    },
    {
      id: 'lw-a',
      level: 'intermediate',
      prompt: L('Шпонка форма A (закръглени краища) 14 × 9 × 56. Колко е работната ѝ дължина?', 'A form A key (round ends) 14 × 9 × 56. What is its working length?'),
      given: [
        { symbol: 'L', value: 56, unit: 'mm' },
        { symbol: 'b', value: 14, unit: 'mm' },
      ],
      answer: { symbol: 'lw', unit: 'mm' },
      hint: L('Закръглените краища не носят: lw = L − b.', 'The round ends carry nothing: lw = L − b.'),
      explain: L('56 − 14 = 42 mm.', '56 − 14 = 42 mm.'),
      solve: (g) => keyEffectiveLength(g.L, g.b, 'A'),
    },
    {
      id: 'pressure-45',
      level: 'intermediate',
      prompt: L('Вал ø45 предава 400 N·m с шпонка 14 × 9 (t1 = 5,5), lw = 42 mm. Какъв е натискът?', 'A ø45 shaft carries 400 N·m with a 14 × 9 key (t1 = 5.5), lw = 42 mm. What is the pressure?'),
      given: [
        { symbol: 'T', value: 400, unit: 'N·m' },
        { symbol: 'd', value: 45, unit: 'mm' },
        { symbol: 'h', value: 9, unit: 'mm' },
        { symbol: 't1', value: 5.5, unit: 'mm' },
        { symbol: 'lw', value: 42, unit: 'mm' },
      ],
      answer: { symbol: 'p', unit: 'MPa' },
      hint: L('p = 2·T / (d · (h − t1) · lw), T в N·mm.', 'p = 2·T / (d · (h − t1) · lw), T in N·mm.'),
      explain: L('800 000 / (45 · 3,5 · 42) = 121 MPa – над 100 MPa: шпонката е къса.', '800,000 / (45 · 3.5 · 42) = 121 MPa – above 100 MPa: the key is too short.'),
      solve: (g) => keyBearingPressure(g.T, g.d, g.h, g.t1, g.lw),
    },
    {
      id: 'length-45',
      level: 'engineer',
      prompt: L('Каква работна дължина трябва на същата шпонка в стоманена главина (p_adm = 100 MPa)?', 'What working length does the same key need in a steel hub (p_adm = 100 MPa)?'),
      given: [
        { symbol: 'T', value: 400, unit: 'N·m' },
        { symbol: 'd', value: 45, unit: 'mm' },
        { symbol: 'h', value: 9, unit: 'mm' },
        { symbol: 't1', value: 5.5, unit: 'mm' },
        { symbol: 'p_adm', value: 100, unit: 'MPa' },
      ],
      answer: { symbol: 'lw', unit: 'mm' },
      hint: L('lw = 2·T / (d · (h − t1) · p_adm)', 'lw = 2·T / (d · (h − t1) · p_adm)'),
      explain: L('800 000 / (45 · 3,5 · 100) = 50,8 mm; за форма A L = 50,8 + 14 → 70 mm от редицата.', '800,000 / (45 · 3.5 · 100) = 50.8 mm; for form A L = 50.8 + 14 → 70 mm from the series.'),
      solve: (g) => requiredKeyLength(g.T, g.d, g.h, g.t1, g['p_adm']),
    },
    {
      id: 'seat-bending',
      level: 'intermediate',
      prompt: L('Шайбата виси на a = 75 mm пред лагера и ремъците я дърпат с Fr = 4000 N. Колко е напрежението от огъване в седлото на вала ø30?', 'The pulley hangs a = 75 mm out from the bearing and the belts pull it with Fr = 4000 N. What is the bending stress at the ø30 shaft seat?'),
      given: [
        { symbol: 'Fr', value: 4000, unit: 'N' },
        { symbol: 'a', value: 75, unit: 'mm' },
        { symbol: 'd', value: 30, unit: 'mm' },
      ],
      answer: { symbol: 'σ', unit: 'MPa' },
      hint: L('σ = M / W, M = Fr·a, W = π·d³/32', 'σ = M / W, M = Fr·a, W = π·d³/32'),
      explain: L('M = 4000 · 75 = 300 000 N·mm, W = π·30³/32 = 2651 mm³, σ = 113 MPa – и при въртене тя сменя знака всеки оборот.', 'M = 4000 · 75 = 300,000 N·mm, W = π·30³/32 = 2651 mm³, σ = 113 MPa – and as the shaft turns it changes sign every turn.'),
      solve: (g) => (32 * g.Fr * g.a) / (Math.PI * g.d ** 3),
    },
    {
      id: 'shaft-life',
      level: 'engineer',
      prompt: L('При 22 kW амплитудата в седлото е 166 MPa, а трайната му якост – 147,5 MPa. След колко оборота се очаква счупване?', 'At 22 kW the amplitude at the seat is 166 MPa and its endurance limit 147.5 MPa. After how many turns is fracture expected?'),
      given: [
        { symbol: 'σa', value: 166, unit: 'MPa' },
        { symbol: 'σD', value: 147.5, unit: 'MPa' },
        { symbol: 'ND', value: 1e6, unit: '–' },
        { symbol: 'k', value: 5, unit: '–' },
      ],
      answer: { symbol: 'N', unit: '–' },
      tolerance: 0.03,
      hint: L('N = ND·(σD/σa)^k', 'N = ND·(σD/σa)^k'),
      explain: L('N = 10⁶ · (147,5/166)⁵ ≈ 5,5·10⁵ оборота – при 960 min⁻¹ под 10 часа работа.', 'N = 10⁶ · (147.5/166)⁵ ≈ 5.5·10⁵ turns – under 10 hours of running at 960 rpm.'),
      solve: (g) => wohlerLife(g['σa'], g['σD'], g.ND, g.k),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Как шпонката предава момента?', 'How does a key pass the torque?'),
      options: [L('С натиск по страните си', 'By pressure on its sides'), L('С триене отгоре и отдолу', 'By friction on top and bottom'), L('Като клин, който стяга главината', 'As a wedge that clamps the hub')],
      correct: 0,
      explain: L('Стените на двата канала натискат страните на шпонката; отгоре има хлабина.', 'The sides of both keyways press on the key’s sides; there is a gap on top.'),
    },
    {
      level: 'beginner',
      q: L('По какво се избира размерът b × h на шпонката?', 'What sets the size b × h of a key?'),
      options: [L('По диаметъра на вала (таблица)', 'The shaft diameter (a table)'), L('По момента', 'The torque'), L('По дължината на главината', 'The hub length')],
      correct: 0,
      explain: L('Сечението идва от таблицата по d; моментът определя дължината.', 'The section comes from the table by d; the torque sets the length.'),
    },
    {
      level: 'beginner',
      q: L('Какво държи главината да не се плъзга по оста на вала?', 'What keeps the hub from sliding along the shaft?'),
      options: [L('Раменото на вала и челната шайба с болта', 'The shaft shoulder and the end washer with its bolt'), L('Шпонката', 'The key'), L('Ремъкът', 'The belt')],
      correct: 0,
      explain: L('Призматичната шпонка не дава осово закрепване.', 'A parallel key gives no axial fixing.'),
    },
    {
      level: 'intermediate',
      q: L('Защо натискът се смята с височината h − t1?', 'Why is the pressure worked out with the height h − t1?'),
      options: [L('Това е частта на шпонката в главината – по-малката опорна площ', 'It is the part of the key in the hub – the smaller bearing area'), L('Защото t1 е хлабината', 'Because t1 is the gap'), L('Така е по-просто', 'It is simpler')],
      correct: 0,
      explain: L('Главината обикновено е и от по-мек материал, затова там проверката е най-строга.', 'The hub is usually of a softer material too, so the check is strictest there.'),
    },
    {
      level: 'intermediate',
      q: L('Колко е работната дължина на шпонка форма A с L = 40 и b = 8?', 'What is the working length of a form A key with L = 40 and b = 8?'),
      options: [L('32 mm', '32 mm'), L('40 mm', '40 mm'), L('36 mm', '36 mm')],
      correct: 0,
      explain: L('Закръглените краища не носят: lw = L − b.', 'The round ends carry nothing: lw = L − b.'),
    },
    {
      level: 'intermediate',
      q: L('Главината е чугунена вместо стоманена. Какво става?', 'The hub is cast iron instead of steel. What changes?'),
      options: [L('Допустимият натиск пада и шпонката трябва да е по-дълга', 'The allowed pressure drops and the key must be longer'), L('Нищо', 'Nothing'), L('Шпонката може да е по-къса', 'The key can be shorter')],
      correct: 0,
      explain: L('Около 55 MPa вместо 100 MPa – почти двойно по-дълга шпонка.', 'About 55 MPa instead of 100 MPa – a key almost twice as long.'),
    },
    {
      level: 'engineer',
      q: L('Защо две шпонки на 180° се смятат само за 1,5 пъти по-силни?', 'Why are two keys at 180° counted as only 1.5 times stronger?'),
      options: [L('Каналите никога не са идеално точни и шпонките не лягат еднакво', 'The keyways are never perfectly accurate, so the keys do not bear equally'), L('Втората шпонка отслабва вала наполовина', 'The second key halves the shaft'), L('Заради центробежната сила', 'Because of centrifugal force')],
      correct: 0,
      explain: L('Едната ляга първа и носи повече; DIN 6892 смята 0,75 на шпонка.', 'One bears first and carries more; DIN 6892 counts 0.75 per key.'),
    },
    {
      level: 'engineer',
      q: L('Защо шпонка по-дълга от около 1,5·d почти не помага?', 'Why does a key longer than about 1.5·d hardly help?'),
      options: [L('Валът се усуква и натискът се събира към края откъм момента', 'The shaft twists and the pressure crowds towards the end the torque comes from'), L('Шпонката се огъва', 'The key bends'), L('Главината се разширява', 'The hub expands')],
      correct: 0,
      explain: L('Валът и главината се деформират различно; далечният край на шпонката почти не се товари.', 'The shaft and the hub deform differently; the far end of the key carries little.'),
    },
    {
      level: 'engineer',
      q: L('Къде обикновено се пука вал с шпонков канал?', 'Where does a shaft with a keyway usually crack?'),
      options: [L('В края на канала, където сечението се променя рязко', 'At the end of the keyway, where the section changes sharply'), L('В средата на канала', 'In the middle of the keyway'), L('В самата шпонка', 'In the key itself')],
      correct: 0,
      explain: L('Краят на канала е концентратор на напрежения; при огъване с въртене там започва умората.', 'The end of the keyway is a stress raiser; under rotating bending fatigue starts there.'),
    },
    {
      level: 'beginner',
      q: L('Моментът расте над номиналния. Кое поддава първо в съединението от модела?', 'The torque grows past the nominal one. What gives way first in the joint of the model?'),
      options: [L('Стената на канала в главината се смачква', 'The wall of the hub keyway crushes'), L('Шпонката се срязва', 'The key shears'), L('Валът се скъсва', 'The shaft breaks')],
      correct: 0,
      explain: L('Главината е от по-мек материал и се смачква при 612 N·m; шпонката се срязва чак при 1364 N·m.', 'The hub is of a softer material and crushes at 612 N·m; the key shears only at 1364 N·m.'),
    },
    {
      level: 'intermediate',
      q: L('Защо въртящ се вал се уморява дори при постоянно опъване на ремъците?', 'Why does a turning shaft fatigue even though the belt pull is steady?'),
      options: [L('Всяка точка минава от опън в натиск веднъж на оборот', 'Every point goes from tension to compression once a turn'), L('Ремъците вибрират', 'The belts vibrate'), L('Шпонката удря при всеки оборот', 'The key knocks at every turn')],
      correct: 0,
      explain: L('Огъването стои на място, валът се върти през него – това е въртящото се огъване, един цикъл на оборот.', 'The bending stands still and the shaft turns through it – rotating bending, one cycle a turn.'),
    },
    {
      level: 'engineer',
      q: L('Кое място на вала в модела е най-опасно за умора?', 'Which spot of the shaft in the model is the most dangerous for fatigue?'),
      options: [L('Седлото на лагера – моментът е най-голям, пръстенът е концентратор', 'The bearing seat – the moment is largest, the ring is a stress raiser'), L('Краят на шпонковия канал', 'The end of the keyway'), L('Челото на вала под болта', 'The shaft end under the bolt')],
      correct: 0,
      explain: L('В края на канала βk е по-голям, но моментът там е почти четири пъти по-малък: σa = 30 срещу 113 MPa.', 'The notch factor is larger at the keyway end, but the moment there is almost four times smaller: σa = 30 against 113 MPa.'),
    },
  ],
};
