/**
 * Lesson on worm gearboxes at three levels (docs/education-framework.md): what a worm pair is and what it is for, the
 * parts of the gearbox, the ratio from the starts and the teeth, the lead angle and the diameter factor, the sliding
 * speed and the friction, the efficiency both ways and self-locking, the forces on the worm and its bearings, the
 * heat and the fan, the bronze of the wheel and its contact stress, how a worm gearbox fails and how it is looked
 * after. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { gearboxOilTemperature, wormEfficiency, wormForces, wormSlidingSpeed } from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const rad = Math.PI / 180;

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Червячната предавка** предава въртене между два кръстосани вала: **червяк** – винт с една или няколко нарезки – и **червячно колело**, чиито зъби обхващат червяка.',
        'A **worm drive** passes rotation between two crossed shafts: a **worm** – a screw with one or more threads – and a **worm wheel** whose teeth wrap round the worm.',
      ),
      p(
        'В модела двигател 5,5 kW при 1450 min⁻¹ върти двузаходен червяк (m = 5, q = 10); бронзовото колело с 40 зъба дава 72,5 min⁻¹ на изходящия вал. Междуосието е 125 mm.',
        'In the model a 5.5 kW motor at 1450 min⁻¹ turns a two-start worm (m = 5, q = 10); the bronze wheel of 40 teeth gives 72.5 min⁻¹ at the output shaft. The centre distance is 125 mm.',
        'intermediate',
      ),
      p(
        'Червякът на модела е цилиндричен, с профил ZI (еволвентен в нормално сечение, DIN 3975). Има и глобоидни червяци, които обхващат колелото – носят повече, но са по-трудни за изработка и монтаж.',
        'The worm of the model is cylindrical, with a ZI profile (involute in a normal section, DIN 3975). There are also globoid worms that wrap round the wheel – they carry more but are harder to make and to mount.',
        'engineer',
      ),
    ],
    purpose: [
      p('Да намали оборотите много пъти в една степен – тук 20 пъти – в малък, тих корпус.', 'To cut the speed many times in one stage – here 20 times – in a small, quiet housing.'),
      p(
        'Цилиндричните колела дават до около 6 на степен: за 20 трябват две степени. Червякът го прави с два вала и под ъгъл 90°, което често е удобно за машината.',
        'Spur and helical gears give up to about 6 a stage: 20 takes two stages. The worm does it with two shafts and at 90°, which often suits the machine.',
        'intermediate',
      ),
      p(
        'Еднозаходен червяк с малък ъгъл на подема може да се самозадържа в покой – товарът не го върти обратно. Но к.п.д. му е под 50 % и вибрациите могат да го освободят.',
        'A single-start worm with a small lead angle can lock itself at rest – the load does not turn it back. But its efficiency is under 50 % and vibration can release it.',
        'engineer',
      ),
    ],
    components: [
      p(
        '**Червяк** (вал с нарезка, цементиран и шлифован) на два **конусни ролкови лагера** с **капаци**. **Колело**: бронзов **венец**, болтнат към стоманена **главина** на **изходящия вал** с шпонка.',
        'The **worm** (a shaft with the thread, case-hardened and ground) on two **tapered roller bearings** with **caps**. The **wheel**: a bronze **rim** bolted to a steel **hub** on the **output shaft** with a key.',
      ),
      p(
        '**Корпус** с ребра, напълнен с масло до средата на червяка; **капак** отпред с лагера на изходящия вал. **Фенер** свързва двигателя с корпуса; на другия край на червяка – **вентилатор** с **кожух**.',
        'A finned **housing** filled with oil to the middle of the worm; a front **cover** with the bearing of the output shaft. A **lantern** joins the motor to the housing; at the other end of the worm – a **fan** with its **cowl**.',
      ),
      p(
        'Валът на двигателя влиза в кух край на червяка с шпонка – няма съединител. Затова фенерът центрира двигателя по корпуса.',
        'The motor shaft goes into a hollow end of the worm with a key – there is no coupling. So the lantern centres the motor on the housing.',
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Нарезката на червяка е като винт в гайка: при въртене тя се премества по оста си и бута зъбите на колелото. За един оборот колелото се завърта с толкова зъба, колкото заходи има червякът.',
        'The thread of the worm is like a screw in a nut: as it turns it moves along its axis and pushes the teeth of the wheel. In one turn the wheel moves on by as many teeth as the worm has starts.',
      ),
      p(
        'Нарезката се плъзга по зъбите, вместо да се търкаля. Плъзгането дава триене – загуби и топлина – но и тиха, плавна работа.',
        'The thread slides on the teeth instead of rolling. The sliding brings friction – losses and heat – but also quiet, smooth running.',
        'intermediate',
      ),
      p(
        'Клинът на нарезката е под ъгъла на подема γ; с ъгъла на триене ρ′ к.п.д. е като на винт: tan γ / tan(γ + ρ′). Колкото по-малък е γ, толкова повече от работата отива в триене.',
        'The wedge of the thread is at the lead angle γ; with the friction angle ρ′ the efficiency is that of a screw: tan γ / tan(γ + ρ′). The smaller γ is, the more of the work goes into friction.',
        'engineer',
      ),
    ],
    sequence: [
      p('Сглобяване: червякът с лагерите и капаците; колелото на вала; капакът; вентилаторът и кожухът; фенерът и двигателят.', 'Assembly: the worm with its bearings and caps; the wheel on its shaft; the cover; the fan and the cowl; the lantern and the motor.'),
      p(
        'Хлабината на конусните лагери на червяка се настройва с подложки под капаците – лек натяг, без хлабина по оста. Колелото се центрира по средата на червяка с подложки под капака.',
        'The play of the worm’s tapered bearings is set with shims under the caps – a light preload, no end play. The wheel is centred on the middle of the worm with shims under the cover.',
        'intermediate',
      ),
      p(
        'Контактът се проверява с боя: петното трябва да е в средата на зъба и да лежи към изхода на зацепването. Изместено петно значи колелото не е по средата на червяка.',
        'The contact is checked with marking paint: the patch must be in the middle of the tooth and lie toward the leaving side of the mesh. A shifted patch means the wheel is not on the middle of the worm.',
        'engineer',
      ),
    ],
    applications: [
      p('Транспортьори, бъркалки, асансьори и подемници, врати и бариери, въртящи маси, кормилни механизми.', 'Conveyors, mixers, lifts and hoists, gates and barriers, turntables, steering gears.'),
      p('Делителни глави на машини: двойка с много зъби дава точно, плавно завъртане на малки ъгли.', 'Dividing heads of machine tools: a pair with many teeth gives an exact, smooth turn through small angles.', 'intermediate'),
    ],
    advantages: [
      p('Голямо предавателно число в една степен, малък корпус, тиха работа, оси под 90°.', 'A large ratio in one stage, a small housing, quiet running, axes at 90°.'),
      p('Може да се самозадържа (при еднозаходен червяк) – в покой товарът не го връща.', 'It can lock itself (with a single-start worm) – at rest the load does not run it back.', 'intermediate'),
    ],
    disadvantages: [
      p('По-нисък к.п.д. от зъбните колела: тук 84 % вместо 97–98 % за две цилиндрични степени. Загубите стават топлина.', 'A lower efficiency than gears: here 84 % instead of 97–98 % for two helical stages. The losses become heat.'),
      p('Бронзът е скъп; маслото трябва да е специално; голяма осова сила на червяка.', 'Bronze is expensive; the oil must be special; a large axial force on the worm.', 'intermediate'),
      p(
        'Мощността често се ограничава от топлината, а не от якостта: без вентилатор маслото в модела би стигнало 120 °C.',
        'The power is often limited by heat, not by strength: without the fan the oil in the model would reach 120 °C.',
        'engineer',
      ),
    ],
    failures: [
      p('**Износване** на бронзовите зъби – най-честата причина, особено при мръсно или старо масло.', '**Wear** of the bronze teeth – the most common cause, especially with dirty or old oil.'),
      p('**Ямки (питинг)** по бронза при претоварване; **заяждане (задиране)** при прегряване или грешно масло.', '**Pitting** of the bronze under overload; **scuffing** when it overheats or with the wrong oil.', 'intermediate'),
      p('**Огъване** на червяка от радиалната сила: зацепването се измества и контактът отива към ръба на зъба. Затова червякът се проверява на огъване.', '**Bending** of the worm under the radial force: the mesh shifts and the contact moves to the edge of the tooth. So the worm is checked for deflection.', 'engineer'),
    ],
    diagnostics: [
      p('Температура на корпуса над 80–90 °C, тъмно масло с бронзов прах, тракане при смяна на посоката.', 'A housing hotter than 80–90 °C, dark oil with bronze dust, a knock when the direction changes.'),
      p('Хлабината на колелото (люфтът по обиколката) расте с износването – мери се на изходящия вал при застопорен червяк.', 'The backlash of the wheel grows with the wear – it is measured at the output shaft with the worm held.', 'intermediate'),
    ],
    maintenance: [
      p('Синтетично масло (PAG или PAO) с добавки, ниво до средата на червяка; първа смяна след разработването, после на около 10 000 h.', 'Synthetic oil (PAG or PAO) with additives, the level to the middle of the worm; the first change after running in, then about every 10,000 h.'),
      p('Вентилаторът и ребрата трябва да са чисти: прахът по тях вдига температурата на маслото.', 'The fan and the fins must be clean: dust on them raises the oil temperature.', 'intermediate'),
    ],
  },
  formulas: [
    {
      id: 'ratio',
      name: L('Предавателно число', 'Ratio'),
      expression: 'i = n₁ / n₂ = z₂ / z₁',
      symbols: [
        { symbol: 'n₁, n₂', meaning: L('обороти на червяка и на колелото', 'speed of the worm and of the wheel'), unit: 'min⁻¹' },
        { symbol: 'z₁', meaning: L('брой заходи на червяка', 'number of starts of the worm'), unit: '–' },
        { symbol: 'z₂', meaning: L('брой зъби на колелото', 'number of teeth of the wheel'), unit: '–' },
      ],
      level: 'beginner',
    },
    {
      id: 'lead',
      name: L('Ъгъл на подема', 'Lead angle'),
      expression: 'tan γ = z₁ / q;  q = d₁ / m',
      symbols: [
        { symbol: 'γ', meaning: L('ъгъл на подема на нарезката', 'lead angle of the thread'), unit: '°' },
        { symbol: 'q', meaning: L('коефициент на диаметъра на червяка', 'diameter factor of the worm'), unit: '–' },
        { symbol: 'd₁', meaning: L('делителен диаметър на червяка', 'reference diameter of the worm'), unit: 'mm' },
        { symbol: 'm', meaning: L('осов модул', 'axial module'), unit: 'mm' },
      ],
      level: 'beginner',
    },
    {
      id: 'centre',
      name: L('Междуосие', 'Centre distance'),
      expression: 'a = m · (q + z₂) / 2',
      symbols: [{ symbol: 'a', meaning: L('разстояние между осите', 'distance between the axes'), unit: 'mm' }],
      level: 'intermediate',
      source: 'DIN 3975',
    },
    {
      id: 'sliding',
      name: L('Скорост на плъзгане', 'Sliding speed'),
      expression: 'v_s = π · d₁ · n₁ / (60 000 · cos γ)',
      symbols: [{ symbol: 'v_s', meaning: L('скорост на нарезката по зъба', 'speed of the thread along the tooth'), unit: 'm/s' }],
      level: 'intermediate',
    },
    {
      id: 'efficiency',
      name: L('К.п.д. на зацепването', 'Efficiency of the mesh'),
      expression: 'η = tan γ / tan(γ + ρ′);  η′ = tan(γ − ρ′) / tan γ;  tan ρ′ = μ / cos αₙ',
      symbols: [
        { symbol: 'η', meaning: L('червякът задвижва', 'the worm drives'), unit: '–' },
        { symbol: 'η′', meaning: L('колелото задвижва; ≤ 0 – самозадържане', 'the wheel drives; ≤ 0 – self-locking'), unit: '–' },
        { symbol: 'ρ′', meaning: L('ъгъл на триене', 'friction angle'), unit: '°' },
        { symbol: 'μ', meaning: L('коефициент на триене – пада със скоростта на плъзгане', 'friction coefficient – falls with the sliding speed'), unit: '–' },
        { symbol: 'αₙ', meaning: L('нормален ъгъл на профила, 20°', 'normal pressure angle, 20°'), unit: '°' },
      ],
      level: 'intermediate',
    },
    {
      id: 'forces',
      name: L('Сили в зацепването', 'Forces at the mesh'),
      expression: 'F_t1 = 2000 · T₁ / d₁;  F_a1 = F_t2 = F_t1 / tan(γ + ρ′);  F_r = F_t2 · tan αₓ',
      symbols: [
        { symbol: 'T₁', meaning: L('момент на червяка', 'torque of the worm'), unit: 'N·m' },
        { symbol: 'F_t1', meaning: L('обиколна сила на червяка', 'tangential force of the worm'), unit: 'N' },
        { symbol: 'F_a1', meaning: L('осова сила на червяка', 'axial force of the worm'), unit: 'N' },
        { symbol: 'F_r', meaning: L('радиална сила', 'radial force'), unit: 'N' },
        { symbol: 'αₓ', meaning: L('осов ъгъл на профила', 'axial pressure angle'), unit: '°' },
      ],
      level: 'engineer',
    },
    {
      id: 'heat',
      name: L('Температура на маслото', 'Oil temperature'),
      expression: 'ϑ = ϑ₀ + P · (1 − η) / (k · A)',
      symbols: [
        { symbol: 'ϑ₀', meaning: L('температура на въздуха', 'air temperature'), unit: '°C' },
        { symbol: 'P', meaning: L('входяща мощност', 'input power'), unit: 'W' },
        { symbol: 'k', meaning: L('коефициент на топлоотдаване: ~14 в спокоен въздух, ~28 с вентилатор', 'heat transfer coefficient: ~14 in still air, ~28 with a fan'), unit: 'W/(m²·K)' },
        { symbol: 'A', meaning: L('повърхност на корпуса с ребрата', 'surface of the housing with its fins'), unit: 'm²' },
      ],
      level: 'engineer',
    },
    {
      id: 'contact',
      name: L('Контактно напрежение', 'Contact stress'),
      expression: 'σ_Hm = (4/π) · √(p*ₘ · T₂ · 1000 · E_red / a³) ≤ σ_HG',
      symbols: [
        { symbol: 'σ_Hm', meaning: L('средно контактно напрежение', 'mean contact stress'), unit: 'MPa' },
        { symbol: 'p*ₘ', meaning: L('безразмерно средно налягане (приблизително 1)', 'dimensionless mean pressure (about 1)'), unit: '–' },
        { symbol: 'T₂', meaning: L('момент на колелото', 'torque of the wheel'), unit: 'N·m' },
        { symbol: 'E_red', meaning: L('приведен модул стомана–бронз', 'reduced modulus steel–bronze'), unit: 'MPa' },
      ],
      level: 'engineer',
      source: 'DIN 3996',
    },
  ],
  examples: [
    {
      id: 'speed',
      title: L('Обороти на изходящия вал', 'Speed of the output shaft'),
      level: 'beginner',
      given: [
        { symbol: 'n₁', value: 1450, unit: 'min⁻¹' },
        { symbol: 'z₁', value: 2, unit: '–' },
        { symbol: 'z₂', value: 40, unit: '–' },
      ],
      steps: [L('i = z₂ / z₁ = 40 / 2 = 20.', 'i = z₂ / z₁ = 40 / 2 = 20.'), L('n₂ = n₁ / i = 1450 / 20.', 'n₂ = n₁ / i = 1450 / 20.')],
      answer: { symbol: 'n₂', value: 72.5, unit: 'min⁻¹' },
      compute: (g) => (g['n₁'] * g['z₁']) / g['z₂'],
    },
    {
      id: 'gamma',
      title: L('Ъгъл на подема', 'Lead angle'),
      level: 'beginner',
      given: [
        { symbol: 'z₁', value: 2, unit: '–' },
        { symbol: 'q', value: 10, unit: '–' },
      ],
      steps: [L('tan γ = z₁ / q = 2 / 10 = 0,2.', 'tan γ = z₁ / q = 2 / 10 = 0.2.'), L('γ = arctan 0,2.', 'γ = arctan 0.2.')],
      answer: { symbol: 'γ', value: 11.31, unit: '°' },
      compute: (g) => Math.atan(g['z₁'] / g['q']) / rad,
    },
    {
      id: 'eta',
      title: L('К.п.д. на зацепването', 'Efficiency of the mesh'),
      level: 'intermediate',
      given: [
        { symbol: 'γ', value: 11.31, unit: '°' },
        { symbol: 'μ', value: 0.029, unit: '–' },
      ],
      steps: [
        L('tan ρ′ = μ / cos 20° = 0,029 / 0,940 = 0,0309 → ρ′ = 1,77°.', 'tan ρ′ = μ / cos 20° = 0.029 / 0.940 = 0.0309 → ρ′ = 1.77°.'),
        L('η = tan 11,31° / tan(11,31° + 1,77°) = 0,200 / 0,232.', 'η = tan 11.31° / tan(11.31° + 1.77°) = 0.200 / 0.232.'),
      ],
      answer: { symbol: 'η', value: 0.861, unit: '–' },
      compute: (g) => wormEfficiency(g['γ'] * rad, g['μ']).eta,
    },
    {
      id: 'sliding',
      title: L('Скорост на плъзгане', 'Sliding speed'),
      level: 'intermediate',
      given: [
        { symbol: 'd₁', value: 50, unit: 'mm' },
        { symbol: 'n₁', value: 1450, unit: 'min⁻¹' },
        { symbol: 'γ', value: 11.31, unit: '°' },
      ],
      steps: [L('Обиколна скорост: π · 50 · 1450 / 60 000 = 3,80 m/s.', 'Peripheral speed: π · 50 · 1450 / 60,000 = 3.80 m/s.'), L('v_s = 3,80 / cos 11,31°.', 'v_s = 3.80 / cos 11.31°.')],
      answer: { symbol: 'v_s', value: 3.87, unit: 'm/s' },
      compute: (g) => wormSlidingSpeed(g['d₁'], g['n₁'], g['γ'] * rad),
    },
    {
      id: 'axial',
      title: L('Осова сила на червяка', 'Axial force of the worm'),
      level: 'engineer',
      given: [
        { symbol: 'T₁', value: 36.2, unit: 'N·m' },
        { symbol: 'd₁', value: 50, unit: 'mm' },
        { symbol: 'γ', value: 11.31, unit: '°' },
        { symbol: 'μ', value: 0.029, unit: '–' },
      ],
      steps: [
        L('F_t1 = 2000 · 36,2 / 50 = 1448 N.', 'F_t1 = 2000 · 36.2 / 50 = 1448 N.'),
        L('ρ′ = 1,77°; F_a1 = 1448 / tan(13,08°) = 1448 / 0,232.', 'ρ′ = 1.77°; F_a1 = 1448 / tan(13.08°) = 1448 / 0.232.'),
        L('Осовата сила е над 4 пъти обиколната – конусните лагери я поемат.', 'The axial force is over 4 times the tangential one – the tapered bearings take it.'),
      ],
      answer: { symbol: 'F_a1', value: 6233, unit: 'N' },
      compute: (g) => wormForces(g['T₁'], g['d₁'], g['γ'] * rad, g['μ']).Fa1,
    },
    {
      id: 'oil',
      title: L('Температура на маслото с вентилатора', 'Oil temperature with the fan'),
      level: 'engineer',
      given: [
        { symbol: 'P_loss', value: 868, unit: 'W' },
        { symbol: 'A', value: 0.62, unit: 'm²' },
        { symbol: 'k', value: 28, unit: 'W/(m²·K)' },
      ],
      steps: [L('Прегряване: 868 / (28 · 0,62) = 50 K.', 'Temperature rise: 868 / (28 · 0.62) = 50 K.'), L('ϑ = 20 + 50 °C. Без вентилатора (k = 14) – 120 °C.', 'ϑ = 20 + 50 °C. Without the fan (k = 14) – 120 °C.')],
      answer: { symbol: 'ϑ', value: 70, unit: '°C' },
      compute: (g) => gearboxOilTemperature(g['P_loss'], g['A'], g['k']),
    },
  ],
  exercises: [
    {
      id: 'four-start',
      level: 'beginner',
      prompt: L('Червякът е четиризаходен, колелото – със 40 зъба, двигателят – 1450 min⁻¹. Колко са оборотите на колелото?', 'The worm has four starts, the wheel 40 teeth, the motor runs at 1450 min⁻¹. What is the speed of the wheel?'),
      given: [
        { symbol: 'n₁', value: 1450, unit: 'min⁻¹' },
        { symbol: 'z₁', value: 4, unit: '–' },
        { symbol: 'z₂', value: 40, unit: '–' },
      ],
      answer: { symbol: 'n₂', unit: 'min⁻¹' },
      hint: L('i = z₂ / z₁', 'i = z₂ / z₁'),
      explain: L('i = 40 / 4 = 10, n₂ = 1450 / 10 = 145 min⁻¹.', 'i = 40 / 4 = 10, n₂ = 1450 / 10 = 145 min⁻¹.'),
      solve: (g) => (g['n₁'] * g['z₁']) / g['z₂'],
    },
    {
      id: 'single-start',
      level: 'intermediate',
      prompt: L('Какъв е ъгълът на подема на еднозаходен червяк с q = 10? Самозадържа ли се в покой (ρ′ ≈ 7,3°)?', 'What is the lead angle of a single-start worm with q = 10? Does it lock itself at rest (ρ′ ≈ 7.3°)?'),
      given: [
        { symbol: 'z₁', value: 1, unit: '–' },
        { symbol: 'q', value: 10, unit: '–' },
      ],
      answer: { symbol: 'γ', unit: '°' },
      hint: L('tan γ = z₁ / q', 'tan γ = z₁ / q'),
      explain: L('γ = arctan 0,1 = 5,71° < 7,3°: в покой се самозадържа.', 'γ = arctan 0.1 = 5.71° < 7.3°: at rest it locks itself.'),
      solve: (g) => Math.atan(g['z₁'] / g['q']) / rad,
    },
    {
      id: 'loss',
      level: 'intermediate',
      prompt: L('Двигателят дава 5,5 kW, к.п.д. на редуктора е 0,84. Колко вата стават топлина?', 'The motor gives 5.5 kW, the efficiency of the gearbox is 0.84. How many watts become heat?'),
      given: [
        { symbol: 'P', value: 5500, unit: 'W' },
        { symbol: 'η', value: 0.84, unit: '–' },
      ],
      answer: { symbol: 'P_loss', unit: 'W' },
      explain: L('P_loss = 5500 · (1 − 0,84) = 880 W.', 'P_loss = 5500 · (1 − 0.84) = 880 W.'),
      solve: (g) => g['P'] * (1 - g['η']),
    },
    {
      id: 'still-air',
      level: 'engineer',
      prompt: L('Без вентилатора k = 14 W/(m²·K). Колко ще стане маслото при загуби 868 W и A = 0,62 m²?', 'Without the fan k = 14 W/(m²·K). How hot will the oil get with 868 W of losses and A = 0.62 m²?'),
      given: [
        { symbol: 'P_loss', value: 868, unit: 'W' },
        { symbol: 'A', value: 0.62, unit: 'm²' },
        { symbol: 'k', value: 14, unit: 'W/(m²·K)' },
      ],
      answer: { symbol: 'ϑ', unit: '°C' },
      hint: L('ϑ = 20 + P_loss / (k · A)', 'ϑ = 20 + P_loss / (k · A)'),
      explain: L('ϑ = 20 + 868 / (14 · 0,62) = 120 °C – над 90 °C: нужен е вентилатор или по-голям корпус.', 'ϑ = 20 + 868 / (14 · 0.62) = 120 °C – over 90 °C: it needs a fan or a larger housing.'),
      solve: (g) => gearboxOilTemperature(g['P_loss'], g['A'], g['k']),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Червякът е двузаходен, колелото има 40 зъба. Колко е предавателното число?', 'The worm has two starts, the wheel 40 teeth. What is the ratio?'),
      options: [L('20', '20'), L('40', '40'), L('80', '80')],
      correct: 0,
      explain: L('i = z₂ / z₁ = 40 / 2 = 20: за един оборот на червяка колелото се завърта с 2 зъба.', 'i = z₂ / z₁ = 40 / 2 = 20: in one turn of the worm the wheel moves on by 2 teeth.'),
    },
    {
      level: 'beginner',
      q: L('Как са разположени осите на червяка и колелото?', 'How are the axes of the worm and the wheel placed?'),
      options: [L('Кръстосани под 90°, без да се пресичат', 'Crossed at 90°, without meeting'), L('Успоредни', 'Parallel'), L('Пресичат се като при конични колела', 'They meet, as with bevel gears')],
      correct: 0,
      explain: L('Осите са на разстояние a = 125 mm една от друга и под 90°.', 'The axes are a = 125 mm apart and at 90°.'),
    },
    {
      level: 'beginner',
      q: L('Защо колелото е от бронз, а червякът – от стомана?', 'Why is the wheel bronze and the worm steel?'),
      options: [L('Двойката не залепва при плъзгане', 'The pair does not seize when sliding'), L('Бронзът е по-евтин', 'Bronze is cheaper'), L('Бронзът е по-твърд', 'Bronze is harder')],
      correct: 0,
      explain: L('Нарезката се плъзга по зъбите. Твърда стомана по мек калаен бронз работи без задиране; стомана по стомана би заяла.', 'The thread slides on the teeth. Hard steel on soft tin bronze runs without scuffing; steel on steel would seize.'),
    },
    {
      level: 'beginner',
      q: L('Къде отиват загубите на червячния редуктор?', 'Where do the losses of the worm gearbox go?'),
      options: [L('Стават топлина в маслото', 'They become heat in the oil'), L('В шума', 'Into noise'), L('Връщат се в двигателя', 'Back into the motor')],
      correct: 0,
      explain: L('868 W от 5,5 kW загряват маслото; корпусът и вентилаторът ги отдават на въздуха.', '868 W of 5.5 kW warm the oil; the housing and the fan pass it to the air.'),
    },
    {
      level: 'intermediate',
      q: L('Какво става с к.п.д., ако двузаходният червяк се смени с еднозаходен (същите m и q)?', 'What happens to the efficiency if the two-start worm is replaced by a single-start one (the same m and q)?'),
      options: [L('Пада – ъгълът на подема е по-малък', 'It falls – the lead angle is smaller'), L('Расте – по-малко заходи, по-малко триене', 'It rises – fewer starts, less friction'), L('Не се променя', 'It does not change')],
      correct: 0,
      explain: L('γ пада от 11,3° на 5,7°: η = tan γ / tan(γ + ρ′) спада от около 0,86 на 0,75.', 'γ falls from 11.3° to 5.7°: η = tan γ / tan(γ + ρ′) drops from about 0.86 to 0.75.'),
    },
    {
      level: 'intermediate',
      q: L('Защо триенето в покой е по-голямо от триенето в ход?', 'Why is the friction at rest larger than when running?'),
      options: [L('В покой няма маслен слой между нарезката и зъба', 'At rest there is no oil film between the thread and the tooth'), L('Маслото е студено', 'The oil is cold'), L('Лагерите се заклинват', 'The bearings wedge')],
      correct: 0,
      explain: L('Плъзгането влачи масло в контакта. При v_s = 3,9 m/s μ ≈ 0,03; в покой μ ≈ 0,12.', 'The sliding drags oil into the contact. At v_s = 3.9 m/s μ ≈ 0.03; at rest μ ≈ 0.12.'),
    },
    {
      level: 'intermediate',
      q: L('Самозадържа ли се двузаходният червяк на модела?', 'Does the two-start worm of the model lock itself?'),
      options: [L('Не – γ = 11,3° е над ρ′ ≈ 7,3° в покой', 'No – γ = 11.3° is above ρ′ ≈ 7.3° at rest'), L('Да – всеки червяк се самозадържа', 'Yes – every worm locks itself'), L('Само при работещ двигател', 'Only with the motor running')],
      correct: 0,
      explain: L('η′ = tan(γ − ρ′) / tan γ ≈ 0,35 > 0: товарът на изходящия вал върти червяка обратно.', 'η′ = tan(γ − ρ′) / tan γ ≈ 0.35 > 0: a load on the output shaft turns the worm back.'),
    },
    {
      level: 'intermediate',
      q: L('Защо лагерите на червяка са конусни ролкови?', 'Why are the worm bearings tapered roller bearings?'),
      options: [L('Осовата сила на червяка е голяма – 6,2 kN', 'The axial force of the worm is large – 6.2 kN'), L('Червякът се върти бавно', 'The worm turns slowly'), L('По-тихи са', 'They are quieter')],
      correct: 0,
      explain: L('F_a1 е обиколната сила на колелото – над 4 пъти обиколната сила на червяка. Сачмените лагери не биха я издържали дълго.', 'F_a1 is the tangential force of the wheel – over 4 times that of the worm. Ball bearings would not carry it for long.'),
    },
    {
      level: 'engineer',
      q: L('Какво ограничава мощността на този редуктор без вентилатора?', 'What limits the power of this gearbox without the fan?'),
      options: [L('Температурата на маслото – 120 °C', 'The oil temperature – 120 °C'), L('Контактното напрежение на бронза', 'The contact stress of the bronze'), L('Огъването на червяка', 'The bending of the worm')],
      correct: 0,
      explain: L('S_H = 1,34 и огъването 52 µm < 89 µm минават. В спокоен въздух маслото е 120 °C > 90 °C – границата е топлинна.', 'S_H = 1.34 and the deflection of 52 µm < 89 µm pass. In still air the oil is 120 °C > 90 °C – the limit is thermal.'),
    },
    {
      level: 'engineer',
      q: L('Петното на контакта е изместено към единия край на зъба. Какво се прави?', 'The contact patch is shifted to one end of the tooth. What is done?'),
      options: [L('Колелото се премества по оста си с подложките под капака', 'The wheel is moved along its axis with the shims under the cover'), L('Червякът се разработва под пълен товар', 'The worm is run in at full load'), L('Сменя се маслото', 'The oil is changed')],
      correct: 0,
      explain: L('Средната равнина на колелото трябва да минава през оста на червяка. Подложките под капака изместват изходящия вал с лагерите му.', 'The mid-plane of the wheel must pass through the worm axis. The shims under the cover shift the output shaft with its bearings.'),
    },
    {
      level: 'engineer',
      q: L('Един и същ редуктор с еднозаходен червяк спира ли сигурно товар на подемник?', 'Does the same gearbox with a single-start worm hold a hoist load safely?'),
      options: [L('Не – вибрациите отпускат самозадържането; трябва спирачка', 'No – vibration releases the self-locking; it needs a brake'), L('Да – η′ < 0', 'Yes – η′ < 0'), L('Да, ако маслото е студено', 'Yes, if the oil is cold')],
      correct: 0,
      explain: L('Трептенето намалява триенето в покой и ъгълът ρ′ пада под γ. Стандартите за подемници изискват спирачка.', 'Vibration lowers the friction at rest and ρ′ falls below γ. The standards for hoists require a brake.'),
    },
    {
      level: 'engineer',
      q: L('Защо червякът се проверява на огъване?', 'Why is the worm checked for bending?'),
      options: [L('Огънат, той измества зацепването и контактът отива към ръба на зъба', 'Bent, it shifts the mesh and the contact moves to the edge of the tooth'), L('За да не се счупи при пускане', 'So it does not break at a start'), L('Заради вентилатора', 'Because of the fan')],
      correct: 0,
      explain: L('Радиалната сила 2,3 kN огъва червяка между лагерите на 270 mm: 52 µm при граница 0,04·√m = 89 µm.', 'The radial force of 2.3 kN bends the worm between bearings 270 mm apart: 52 µm against a limit of 0.04·√m = 89 µm.'),
    },
  ],
};
