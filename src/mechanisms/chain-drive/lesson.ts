/**
 * Lesson on roller chain drives at three levels (docs/education-framework.md): what a chain drive is for, the parts
 * of a roller chain, how the rollers in the seats carry the drive without slip, the ratio and the chain speed, how a
 * drive is chosen (design power, pitch from the rating curves, teeth, links and centre distance, sag), the pull and
 * the load on the shafts, the polygon effect, the pressure in the joints, wear and lubrication, how the teeth share
 * the pull, the alignment of the sprockets, what gives way first under overload, the two lives of a chain and how
 * its elongation is measured. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { chainCentreDistance, chainForces, chainLinks, chainRating, chainSpeed, chainWearLimit, polygonVariation, sprocketPitchDiameter } from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Верижната предавка** предава въртене между два успоредни вала с безкрайна верига, която обхваща две **верижни колела** (зъбни колела за верига).',
        'A **chain drive** passes rotation between two parallel shafts with an endless chain wrapped round two **sprockets** (toothed wheels for a chain).',
      ),
      p(
        'В модела мотор-редуктор 7,5 kW (двигател 1450 min⁻¹ и редуктор i = 7) върти задвижващия барабан на лентов транспортьор с ролкова верига 16A-1: колела с 19 и 38 зъба.',
        'In the model a 7.5 kW gearmotor (a 1450 min⁻¹ motor and a gear unit of i = 7) turns the head drum of a belt conveyor with a roller chain 16A-1: sprockets of 19 and 38 teeth.',
        'intermediate',
      ),
      p(
        'Най-разпространена е ролковата верига по ISO 606 – серия A (американска, ANSI) и серия B (европейска). Има и втулкови, зъбни (безшумни) и пластинчати товарни вериги; ролковите са едноредни (-1), двуредни (-2) и триредни (-3).',
        'The most common is the roller chain to ISO 606 – the A series (American, ANSI) and the B series (European). There are also bush chains, inverted-tooth (silent) chains and leaf chains for lifting; roller chains are simplex (-1), duplex (-2) and triplex (-3).',
        'engineer',
      ),
    ],
    purpose: [
      p('Да предаде голям момент при ниски обороти, без приплъзване – тук 650 N·m към барабана при около 104 min⁻¹.', 'To pass a large torque at low speed, without slip – here 650 N·m to the drum at about 104 min⁻¹.'),
      p(
        'Ремък би трябвало да е широк и силно опънат за този момент. Веригата е тясна, не иска опъване и не се влияе от масло, прах и топлина.',
        'A belt would have to be wide and pulled very tight for this torque. A chain is narrow, needs no tension and does not mind oil, dust and heat.',
        'intermediate',
      ),
      p(
        'Мотор-редукторът върши основното намаление (7 пъти), веригата – последните 2 пъти и пренася момента на 750 mm встрани до вала на машината. Така редукторът не носи огъващия товар на барабана.',
        'The gearmotor does the main reduction (7 times), the chain the last 2 times and carries the torque 750 mm aside to the machine shaft. So the gear unit does not carry the bending load of the drum.',
        'engineer',
      ),
    ],
    components: [
      p(
        '**Вътрешно звено**: две вътрешни пластини, пресовани на две втулки, и ролки, свободни върху втулките. **Външно звено**: две външни пластини, пресовани на два щифта, които минават през втулките.',
        '**Inner link**: two inner plates pressed onto two bushes, with rollers free on the bushes. **Outer link**: two outer plates pressed onto two pins that pass through the bushes.',
      ),
      p('**Съединително звено** със **закопчалка (клипс)** затваря веригата. **Верижните колела** – малко (задвижващо) и голямо – стоят на валовете с шпонки и челни шайби.', 'A **connecting link** with a **spring clip** closes the chain. The **sprockets** – a small (driving) one and a large one – sit on the shafts with keys and end washers.'),
      p(
        'Шарнирът на веригата е щифтът във втулката – там е триенето и износването. Ролката само се търкаля по зъба и пази втулката от удари.',
        'The joint of the chain is the pin in the bush – that is where the friction and the wear are. The roller only rolls on the tooth and shields the bush from impacts.',
        'intermediate',
      ),
      p(
        'Мотор-редукторът стои на опъвателни шини: преместен с винтовете, той настройва провисването. Барабанът се върти в два лагерни корпуса на стойки.',
        'The gearmotor stands on slide rails: moved with the screws it sets the sag. The drum turns in two pillow blocks on pedestals.',
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Ролките **сядат в гнездата** между зъбите: колелото бута веригата с формата си, не с триене. Затова няма приплъзване – на всеки зъб минава едно звено.',
        'The rollers **sit in the seats** between the teeth: the sprocket pushes the chain by its shape, not by friction. So there is no slip – one link passes per tooth.',
      ),
      p('Предавателното отношение е отношението на зъбите: i = z₂ / z₁ = 38 / 19 = 2. Колелата се въртят в една посока.', 'The ratio is the ratio of the teeth: i = z₂ / z₁ = 38 / 19 = 2. The sprockets turn the same way.'),
      p(
        'Горният клон, който се навива на малкото колело, е **опънатият** – той носи силата F = P / v. Долният виси свободно. Веригата не иска предварително опъване.',
        'The upper side, which winds onto the small sprocket, is the **tight** one – it carries the pull F = P / v. The lower side hangs free. A chain needs no pretension.',
        'intermediate',
      ),
      p(
        '**Полигонен ефект**: веригата обвива колелото като многоъгълник. Скоростта ѝ пулсира с всеки зъб с 1 − cos(180°/z) – 1,36 % при 19 зъба, 6 % при 9. Повече зъби – по-гладко движение.',
        '**Polygon effect**: the chain wraps the sprocket as a polygon. Its speed pulses with every tooth by 1 − cos(180°/z) – 1.36 % with 19 teeth, 6 % with 9. More teeth – smoother running.',
        'engineer',
      ),
      p(
        'Силата не се дели поравно между зъбите в обхвата. Всяка ролка подава на следващото звено само дял q = sin α / sin(α + 360°/z) от силата си – 0,71 при 19 зъба. Затова първите 7 от 9-те зъба в обхвата на малкото колело носят 90 % от товара, а първият сам – 29 %.',
        'The pull is not shared evenly by the teeth in the wrap. Each roller hands on to the next link only a share q = sin α / sin(α + 360°/z) of its pull – 0.71 with 19 teeth. So the first 7 of the 9 teeth in the wrap of the small sprocket carry 90 % of the load, and the first one alone 29 %.',
        'engineer',
      ),
    ],
    sequence: [
      p('Двигателят върти редуктора, изходящият вал – малкото колело. Колелото навива горния клон и дърпа голямото колело, а с него и барабана.', 'The motor turns the gear unit, its output shaft the small sprocket. The sprocket winds in the upper side and pulls the large sprocket round, and the drum with it.'),
      p(
        'Всяко звено при навиване на колелото се завърта на щифта си с 360°/z; при напускане – обратно. Под товар това е плъзгане метал по метал, което маслото смазва.',
        'Each link turns on its pin by 360°/z as it wraps a sprocket, and back as it leaves. Under load this is metal sliding on metal, which the oil lubricates.',
        'intermediate',
      ),
    ],
    applications: [
      p('Велосипеди и мотоциклети, транспортьори, селскостопански машини, разпределителни механизми на двигатели, повдигачи.', 'Bicycles and motorcycles, conveyors, farm machinery, engine timing drives, lift trucks.'),
      p(
        'Където оборотите са ниски, моментът голям, а средата – мръсна или гореща: пещи, мелници, дървообработване, строителни машини.',
        'Where the speed is low, the torque high and the surroundings dirty or hot: kilns, mills, woodworking, construction machinery.',
        'intermediate',
      ),
    ],
    advantages: [
      p('Без приплъзване – точно отношение.', 'No slip – an exact ratio.'),
      p('Голям момент на малка ширина; без опъване – малък товар на лагерите.', 'A large torque in a small width; no tension – a light load on the bearings.'),
      p('Работи в масло, прах и до около 200 °C; една верига може да върти няколко вала.', 'Runs in oil, dust and up to about 200 °C; one chain can drive several shafts.', 'intermediate'),
    ],
    disadvantages: [
      p('Шумна е и иска смазване.', 'It is noisy and needs lubrication.'),
      p('Удължава се от износване и трябва да се донастройва; колелата се сменят заедно с веригата.', 'It lengthens with wear and needs re-adjusting; the sprockets are changed together with the chain.', 'intermediate'),
      p('Полигонният ефект дава пулсации и удари – ограничава оборотите (обикновено под ~15 m/s).', 'The polygon effect gives pulses and impacts – it limits the speed (usually below ~15 m/s).', 'engineer'),
    ],
    failures: [
      p('**Износване на шарнирите**: стъпката расте, веригата провисва все повече и започва да се качва по зъбите.', '**Wear of the joints**: the pitch grows, the chain sags more and more and starts riding up the teeth.'),
      p(
        '**Износени зъби** – кукички по задната страна. **Скъсване** – при удар или претоварване, най-често на прехвърлено или лошо затворено съединително звено.',
        '**Worn teeth** – hooks on the back flank. **Breakage** – after a shock or overload, most often at an offset link or a badly closed connecting link.',
        'intermediate',
      ),
      p(
        '**Умора на пластините** при ниски и средни обороти – пукнатини от отворите; **удари по ролките и втулките** при високи обороти – напукани ролки. Двете граници са двете страни на кривата на мощността.',
        '**Fatigue of the plates** at low and middle speeds – cracks from the holes; **impacts on rollers and bushes** at high speeds – cracked rollers. The two limits are the two sides of the rating curve.',
        'engineer',
      ),
      p(
        'Веригата не може да приплъзне като ремък, затова при заклинване целият момент минава през нея. В модела мотор-редукторът спира при 2,9 пъти номиналния момент, но при рязък удар инерцията на ротора минава през него: първи се смачкват каналите в главините (3,1 пъти), после шпонките; веригата се удължава трайно при 6,4 пъти и се къса при 12,9 пъти. Затова на транспортьора се слага срязващ щифт или фрикционен ограничител на момента, настроен на 1,5–2 пъти номиналния.',
        'A chain cannot slip like a belt, so in a jam the whole torque goes through it. In the model the gearmotor stalls at 2.9 times the nominal torque, but in a sudden shock the inertia of the rotor goes through it: first the keyways in the hubs crush (3.1 times), then the keys; the chain stretches for good at 6.4 times and breaks at 12.9 times. That is why a conveyor gets a shear pin or a friction torque limiter set to 1.5–2 times the nominal.',
        'intermediate',
      ),
      p(
        'Веригата има два живота. Пластините се уморяват от опъването до F₁ при всяка обиколка – при мощността на веригата издържат 15 000 h, под нея животът расте като шеста степен. Шарнирите се износват от завъртането под товар при всяко навиване на колело – този живот зависи най-вече от смазването. В модела смазваната верига се износва за около 20 500 h, преди пластините да се уморят (около 39 900 h); суха и прашна – за около 1200 h.',
        'A chain has two lives. The plates tire from being pulled to F₁ on every round – at the rating of the chain they last 15 000 h, below it the life grows as the sixth power. The joints wear from turning under load every time they wrap a sprocket – this life depends above all on the lubrication. In the model the oiled chain wears out in about 20 500 h, before the plates tire (about 39 900 h); dry and dusty in about 1200 h.',
        'engineer',
      ),
    ],
    diagnostics: [
      p('Тракане и удари, веригата се „качва“ по зъбите или прескача; ръждиви петна по пластините – сухи шарнири.', 'Clatter and knocks, the chain climbs the teeth or jumps; rust stains on the plates – dry joints.'),
      p(
        'Удължението се мери по 8 стъпки с шублер: нова 16A – 203,2 mm, граница 209,3 mm (3 %). Провисването – по средата на долния клон.',
        'The elongation is measured over 8 pitches with a caliper: a new 16A – 203.2 mm, limit 209.3 mm (3 %). The sag – in the middle of the lower side.',
        'intermediate',
      ),
      p(
        'Износване от едната страна на зъбите и по вътрешните пластини значи колела извън една равнина. Линия, опряна на челата на двете колела, го показва.',
        'Wear on one side of the teeth and of the inner plates means sprockets out of one plane. A straightedge against the faces of both sprockets shows it.',
        'engineer',
      ),
      p(
        'По-точно удължението се мери с вътрешен микрометър с челюсти между ролка 1 и ролка 9 на опънатия клон: на нова 16A разстоянието между ролките е 203,2 − 15,88 = 187,32 mm. До 1,5 % (190,37 mm) веригата работи, до 3 % (193,42 mm) се поръчва нова, над това се сменя веднага – заедно с колелата, ако зъбите им са с кукички.',
        'More precisely the elongation is measured with a jaw-type inside micrometer between roller 1 and roller 9 on the tight side: on a new 16A the gap between the rollers is 203.2 − 15.88 = 187.32 mm. Up to 1.5 % (190.37 mm) the chain runs on, up to 3 % (193.42 mm) a new one is ordered, above that it is replaced at once – with the sprockets, if their teeth are hooked.',
        'engineer',
      ),
    ],
    maintenance: [
      p('Смазване редовно – масло в шарнирите, не грес отгоре. Проверка на провисването и на клипса.', 'Lubricate regularly – oil into the joints, not grease on top. Check the sag and the clip.'),
      p(
        'Провисването се донастройва с винтовете на шините. Когато удължението стигне 3 %, веригата се сменя – заедно с колелата, ако зъбите им са с кукички.',
        'The sag is re-set with the screws of the rails. When the elongation reaches 3 %, the chain is replaced – with the sprockets, if their teeth are hooked.',
        'intermediate',
      ),
      p(
        'Въртящата се верига хваща пръсти и дрехи: на машината тя е под предпазен капак. В модела капакът е махнат, за да се вижда предавката.',
        'A running chain catches fingers and clothing: on the machine it sits under a guard. In the model the guard is left off so the drive can be seen.',
        'intermediate',
      ),
      p(
        'Колелата се подравняват с линия по челата: тя трябва да допре голямото колело в две точки. Допуска се до 1 mm отместване и валове, успоредни до 1/300 (0,19°), а двете грешки се събират – 0,75 mm и 0,1° заедно вече са 127 % от допустимото. Клипсът на съединителното звено се слага със затворения край напред, по посоката на движение.',
        'The sprockets are aligned with a straight edge on their faces: it must touch the large sprocket at two points. Up to 1 mm of offset and shafts parallel to 1/300 (0.19°) are allowed, and the two errors add up – 0.75 mm and 0.1° together are already 127 % of the allowed. The spring clip of the connecting link goes on with its closed end leading, in the direction of travel.',
        'intermediate',
      ),
    ],
  },
  formulas: [
    {
      id: 'ratio',
      name: L('Предавателно отношение', 'Ratio'),
      expression: 'i = n₁ / n₂ = z₂ / z₁',
      symbols: [
        { symbol: 'n₁, n₂', meaning: L('обороти на малкото и голямото колело', 'speed of the small and the large sprocket'), unit: 'min⁻¹' },
        { symbol: 'z₁, z₂', meaning: L('брой зъби', 'number of teeth'), unit: '–' },
      ],
      level: 'beginner',
    },
    {
      id: 'speed',
      name: L('Скорост на веригата', 'Chain speed'),
      expression: 'v = z₁ · p · n₁ / 60000',
      symbols: [
        { symbol: 'v', meaning: L('средна скорост на веригата', 'mean chain speed'), unit: 'm/s' },
        { symbol: 'p', meaning: L('стъпка на веригата', 'chain pitch'), unit: 'mm' },
      ],
      level: 'beginner',
    },
    {
      id: 'pitch-diameter',
      name: L('Делителен диаметър на колелото', 'Pitch diameter of the sprocket'),
      expression: 'd = p / sin(180° / z)',
      symbols: [{ symbol: 'd', meaning: L('окръжността през центровете на ролките', 'the circle through the roller centres'), unit: 'mm' }],
      level: 'intermediate',
      source: 'ISO 606',
    },
    {
      id: 'links',
      name: L('Брой звена', 'Number of links'),
      expression: 'X = 2 · a / p + (z₁ + z₂) / 2 + (p / a) · ((z₂ − z₁) / 2π)²',
      symbols: [
        { symbol: 'X', meaning: L('брой звена – закръглен нагоре до четно число', 'number of links – rounded up to an even number'), unit: '–' },
        { symbol: 'a', meaning: L('междуосие', 'centre distance'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'pull',
      name: L('Сила в опънатия клон', 'Pull of the tight side'),
      expression: 'F = 1000 · P / v;  F₁ = F + q · v²',
      symbols: [
        { symbol: 'P', meaning: L('предавана мощност', 'power transmitted'), unit: 'kW' },
        { symbol: 'q', meaning: L('маса на метър верига', 'mass of the chain per metre'), unit: 'kg/m' },
        { symbol: 'F₁', meaning: L('опънат клон с центробежната сила', 'tight side with the centrifugal pull'), unit: 'N' },
      ],
      level: 'intermediate',
    },
    {
      id: 'rating',
      name: L('Избор по мощност', 'Selection by rated power'),
      expression: 'P · Ks ≤ P_rated(p, z₁, n₁)',
      symbols: [
        { symbol: 'Ks', meaning: L('коефициент на режима', 'service factor'), unit: '–' },
        { symbol: 'P_rated', meaning: L('мощност от кривата на веригата – по-малката от границите на пластините и на ролките', 'power from the rating curve – the lower of the plate and the roller limits'), unit: 'kW' },
      ],
      level: 'engineer',
      source: 'ISO 10823; ACA (Shigley, eqs. 17-32, 17-33)',
    },
    {
      id: 'polygon',
      name: L('Полигонен ефект', 'Polygon effect'),
      expression: 'Δv / v = 1 − cos(180° / z)',
      symbols: [{ symbol: 'Δv / v', meaning: L('пулсация на скоростта на веригата', 'pulse of the chain speed'), unit: '–' }],
      level: 'engineer',
    },
    {
      id: 'joint',
      name: L('Натиск в шарнира', 'Pressure in the joint'),
      expression: 'p_j = F / (d₂ · b₂)',
      symbols: [
        { symbol: 'd₂', meaning: L('диаметър на щифта', 'pin diameter'), unit: 'mm' },
        { symbol: 'b₂', meaning: L('ширина на вътрешното звено', 'width over the inner link'), unit: 'mm' },
      ],
      level: 'engineer',
    },
    {
      id: 'wear',
      name: L('Допустимо удължение', 'Allowed elongation'),
      expression: 'ΔL ≤ min(3 %, 200 / z₂ %) · X · p',
      symbols: [{ symbol: 'ΔL', meaning: L('удължение на цялата верига', 'elongation of the whole chain'), unit: 'mm' }],
      level: 'engineer',
    },
    {
      id: 'tooth-share',
      name: L('Дял на зъба', 'Share of a tooth'),
      expression: 'q = sin α / sin(α + 360°/z);  F_k = (F₁ − F₂) · q^(k−1) · (1 − q)',
      symbols: [
        { symbol: 'α', meaning: L('ъгъл на гнездото, около 35°', 'seat angle, about 35°'), unit: '°' },
        { symbol: 'F_k', meaning: L('сила на k-тия зъб от опънатия клон', 'force on the k-th tooth from the tight side'), unit: 'N' },
      ],
      level: 'engineer',
    },
    {
      id: 'align',
      name: L('Несъосност на колелата', 'Misalignment of the sprockets'),
      expression: 'Δ / Δ_max + α / α_max ≤ 1;  Δ_max = 1 mm,  α_max = atan(1/300) = 0,19°',
      symbols: [
        { symbol: 'Δ', meaning: L('отместване на челата', 'offset of the faces'), unit: 'mm' },
        { symbol: 'α', meaning: L('ъгъл между валовете', 'angle between the shafts'), unit: '°' },
      ],
      level: 'intermediate',
    },
    {
      id: 'plate-life',
      name: L('Живот на пластините', 'Life of the plates'),
      expression: 'H = 15 000 h · (σ_R / σ)⁶',
      symbols: [
        { symbol: 'σ', meaning: L('пиково напрежение при отвора на пластината', 'peak stress at the hole of the plate'), unit: 'MPa' },
        { symbol: 'σ_R', meaning: L('същото при силата, при която веригата носи мощността си', 'the same at the pull at which the chain carries its rating'), unit: 'MPa' },
      ],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'ratio-model',
      title: L('Обороти на барабана', 'Speed of the drum'),
      level: 'beginner',
      given: [
        { symbol: 'n₁', value: 207.14, unit: 'min⁻¹' },
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'z₂', value: 38, unit: '–' },
      ],
      steps: [
        L('Редукторът дава n₁ = 1450 / 7 = 207,14 min⁻¹.', 'The gear unit gives n₁ = 1450 / 7 = 207.14 min⁻¹.'),
        L('n₂ = n₁ · z₁ / z₂ = 207,14 · 19 / 38 = 103,57 min⁻¹ – точно, без приплъзване.', 'n₂ = n₁ · z₁ / z₂ = 207.14 · 19 / 38 = 103.57 min⁻¹ – exactly, with no slip.'),
      ],
      answer: { symbol: 'n₂', value: 103.57, unit: 'min⁻¹' },
      compute: (g) => (g['n₁'] * g['z₁']) / g['z₂'],
    },
    {
      id: 'speed-model',
      title: L('Скорост на веригата', 'Chain speed'),
      level: 'beginner',
      given: [
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'n₁', value: 207.14, unit: 'min⁻¹' },
      ],
      steps: [L('v = 19 · 25,4 · 207,14 / 60 000 = 1,666 m/s – бавна верига, стига ръчно или капково смазване.', 'v = 19 · 25.4 · 207.14 / 60,000 = 1.666 m/s – a slow chain, manual or drip lubrication is enough.')],
      answer: { symbol: 'v', value: 1.666, unit: 'm/s' },
      compute: (g) => chainSpeed(g.p, g['z₁'], g['n₁']),
    },
    {
      id: 'links-model',
      title: L('Брой звена за желаното междуосие', 'Links for the wanted centre distance'),
      level: 'intermediate',
      given: [
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'z₂', value: 38, unit: '–' },
        { symbol: 'a', value: 750, unit: 'mm' },
      ],
      steps: [
        L('X = 2 · 750 / 25,4 + 57 / 2 + (25,4 / 750) · (19 / 2π)² = 59,06 + 28,5 + 0,31 = 87,87.', 'X = 2 · 750 / 25.4 + 57 / 2 + (25.4 / 750) · (19 / 2π)² = 59.06 + 28.5 + 0.31 = 87.87.'),
        L('Нагоре до четно число: 88 звена. Те връщат междуосието на 751,7 mm.', 'Up to an even number: 88 links. They give back a centre distance of 751.7 mm.'),
      ],
      answer: { symbol: 'X', value: 88, unit: '–' },
      compute: (g) => chainLinks(g.p, g['z₁'], g['z₂'], g.a),
    },
    {
      id: 'centre-model',
      title: L('Междуосие от броя звена', 'Centre distance from the links'),
      level: 'intermediate',
      given: [
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'z₂', value: 38, unit: '–' },
        { symbol: 'X', value: 88, unit: '–' },
      ],
      steps: [
        L('m = X − (z₁ + z₂) / 2 = 88 − 28,5 = 59,5; q = 8 · (19 / 2π)² = 73,2.', 'm = X − (z₁ + z₂) / 2 = 88 − 28.5 = 59.5; q = 8 · (19 / 2π)² = 73.2.'),
        L('a = p / 4 · (m + √(m² − q)) = 6,35 · (59,5 + 58,88) = 751,7 mm. Скъсено с ~0,4 mm, то дава 2 % провисване.', 'a = p / 4 · (m + √(m² − q)) = 6.35 · (59.5 + 58.88) = 751.7 mm. Shortened by ~0.4 mm it gives the 2 % sag.'),
      ],
      answer: { symbol: 'a', value: 751.73, unit: 'mm' },
      compute: (g) => chainCentreDistance(g.p, g['z₁'], g['z₂'], g.X),
    },
    {
      id: 'pull-model',
      title: L('Сила във веригата', 'Pull in the chain'),
      level: 'intermediate',
      given: [
        { symbol: 'P', value: 7.2, unit: 'kW' },
        { symbol: 'v', value: 1.666, unit: 'm/s' },
        { symbol: 'q', value: 2.6, unit: 'kg/m' },
      ],
      steps: [
        L('На малкото колело идват 7,5 · 0,96 = 7,2 kW.', 'The small sprocket gets 7.5 · 0.96 = 7.2 kW.'),
        L('F = 1000 · 7,2 / 1,666 = 4322 N; F_c = 2,6 · 1,666² = 7,2 N – при тази скорост нищожна.', 'F = 1000 · 7.2 / 1.666 = 4322 N; F_c = 2.6 · 1.666² = 7.2 N – negligible at this speed.'),
        L('Якостта на скъсване е 55,6 kN – запас 12,8. Веригата не се избира по скъсване, а по износване.', 'The tensile strength is 55.6 kN – a reserve of 12.8. A chain is not chosen by breakage but by wear.'),
      ],
      answer: { symbol: 'F', value: 4322, unit: 'N' },
      compute: (g) => chainForces(g.P, g.v, g.q).F,
    },
    {
      id: 'rating-model',
      title: L('Мощност на 16A на 19 зъба', 'Rated power of 16A on 19 teeth'),
      level: 'engineer',
      given: [
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'n₁', value: 207.14, unit: 'min⁻¹' },
      ],
      steps: [
        L('Граница на пластините (ACA): 0,004 · 19^1,08 · 207,14^0,9 · 1^2,93 hp = 11,69 hp = 8,72 kW.', 'Plate limit (ACA): 0.004 · 19^1.08 · 207.14^0.9 · 1^2.93 hp = 11.69 hp = 8.72 kW.'),
        L('Граница на ролките и втулките при тези ниски обороти е стотици kW – управляват пластините.', 'The roller and bush limit at this low speed is hundreds of kW – the plates govern.'),
        L('P · Ks = 7,2 · 1,0 = 7,2 kW ≤ 8,72 kW – запас 1,21. Веригата 12A (3,7 kW) не стига.', 'P · Ks = 7.2 · 1.0 = 7.2 kW ≤ 8.72 kW – a reserve of 1.21. The 12A chain (3.7 kW) is not enough.'),
      ],
      answer: { symbol: 'P_rated', value: 8.72, unit: 'kW' },
      compute: (g) => chainRating(g.p, g['z₁'], g['n₁']).rated,
    },
    {
      id: 'polygon-model',
      title: L('Пулсация на скоростта', 'Pulse of the speed'),
      level: 'engineer',
      given: [{ symbol: 'z', value: 19, unit: '–' }],
      steps: [
        L('Δv / v = 1 − cos(180° / 19) = 1 − cos 9,47° = 0,0136 – 1,36 %.', 'Δv / v = 1 − cos(180° / 19) = 1 − cos 9.47° = 0.0136 – 1.36 %.'),
        L('Хордата се вдига с d/2 · 0,0136 = 1,05 mm при всеки зъб.', 'The chord rises by d/2 · 0.0136 = 1.05 mm with every tooth.'),
      ],
      answer: { symbol: 'Δv / v', value: 0.01364, unit: '–' },
      compute: (g) => polygonVariation(g.z),
    },
    {
      id: 'wear-model',
      title: L('Кога да се смени веригата', 'When to replace the chain'),
      level: 'engineer',
      given: [
        { symbol: 'X', value: 88, unit: '–' },
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'z₂', value: 38, unit: '–' },
      ],
      steps: [
        L('Граница: min(3 %, 200 / 38 %) = min(3 %, 5,3 %) = 3 %.', 'Limit: min(3 %, 200 / 38 %) = min(3 %, 5.3 %) = 3 %.'),
        L('ΔL = 0,03 · 88 · 25,4 = 67,1 mm – тогава ролките вече се качват по зъбите на голямото колело.', 'ΔL = 0.03 · 88 · 25.4 = 67.1 mm – by then the rollers are riding up the teeth of the large sprocket.'),
      ],
      answer: { symbol: 'ΔL', value: 67.06, unit: 'mm' },
      compute: (g) => chainWearLimit(g['z₂']) * g.X * g.p,
    },
    {
      id: 'align-model',
      title: L('Две малки грешки заедно', 'Two small errors together'),
      level: 'intermediate',
      given: [
        { symbol: 'Δ', value: 0.75, unit: 'mm' },
        { symbol: 'α', value: 0.1, unit: '°' },
      ],
      steps: [
        L('Допустимият ъгъл е atan(1/300) = 0,191°.', 'The allowed angle is atan(1/300) = 0.191°.'),
        L('Отместването използва 0,75 / 1 = 75 %, ъгълът – 0,1 / 0,191 = 52 %.', 'The offset uses 0.75 / 1 = 75 %, the angle 0.1 / 0.191 = 52 %.'),
        L('Заедно 1,27 – 127 % от допустимото. Поотделно всяко минава, заедно – не: колелото се мести по вала.', 'Together 1.27 – 127 % of the allowed. Each passes alone, together they do not: the sprocket is moved along its shaft.'),
      ],
      answer: { symbol: 'Δ/Δ_max + α/α_max', value: 1.27, unit: '–' },
      compute: (g) => g['Δ'] / 1 + g['α'] / ((Math.atan(1 / 300) * 180) / Math.PI),
    },
    {
      id: 'break-model',
      title: L('При какъв момент се къса веригата', 'At what torque the chain breaks'),
      level: 'engineer',
      given: [
        { symbol: 'F_u', value: 55600, unit: 'N' },
        { symbol: 'F₂', value: 122.3, unit: 'N' },
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'p', value: 25.4, unit: 'mm' },
      ],
      steps: [
        L('d₁ = p / sin(180°/z₁) = 25,4 / sin(9,47°) = 154,3 mm.', 'd₁ = p / sin(180°/z₁) = 25.4 / sin(9.47°) = 154.3 mm.'),
        L('Опънатият клон стига F_u, а отпуснатият носи F₂: моментът е (55 600 − 122) · 0,0772 m.', 'The tight side reaches F_u while the slack side carries F₂: the torque is (55 600 − 122) · 0.0772 m.'),
        L('T = 4281 N·m – 12,9 пъти номиналните 332 N·m. Много преди това се смачкват каналите в главините.', 'T = 4281 N·m – 12.9 times the nominal 332 N·m. Long before that the keyways in the hubs crush.'),
      ],
      answer: { symbol: 'T_break', value: 4281, unit: 'N·m' },
      compute: (g) => ((g.F_u - g['F₂']) * sprocketPitchDiameter(g.p, g['z₁'])) / 2000,
    },
  ],
  exercises: [
    {
      id: 'ratio-15-45',
      level: 'beginner',
      prompt: L('Колело с 15 зъба върти с 300 min⁻¹ и движи колело с 45 зъба. Колко са оборотите на голямото?', 'A 15-tooth sprocket turns at 300 min⁻¹ and drives a 45-tooth sprocket. What is the speed of the large one?'),
      given: [
        { symbol: 'n₁', value: 300, unit: 'min⁻¹' },
        { symbol: 'z₁', value: 15, unit: '–' },
        { symbol: 'z₂', value: 45, unit: '–' },
      ],
      answer: { symbol: 'n₂', unit: 'min⁻¹' },
      hint: L('n₂ = n₁ · z₁ / z₂', 'n₂ = n₁ · z₁ / z₂'),
      explain: L('300 · 15 / 45 = 100 min⁻¹ – точно, веригата не приплъзва.', '300 · 15 / 45 = 100 min⁻¹ – exactly, the chain does not slip.'),
      solve: (g) => (g['n₁'] * g['z₁']) / g['z₂'],
    },
    {
      id: 'speed-12a',
      level: 'beginner',
      prompt: L('Верига 12A (p = 19,05 mm) на колело с 21 зъба при 400 min⁻¹. Каква е скоростта ѝ?', 'A 12A chain (p = 19.05 mm) on a 21-tooth sprocket at 400 min⁻¹. What is its speed?'),
      given: [
        { symbol: 'z₁', value: 21, unit: '–' },
        { symbol: 'p', value: 19.05, unit: 'mm' },
        { symbol: 'n₁', value: 400, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'v', unit: 'm/s' },
      hint: L('v = z₁ · p · n₁ / 60 000', 'v = z₁ · p · n₁ / 60,000'),
      explain: L('21 · 19,05 · 400 / 60 000 = 2,67 m/s.', '21 · 19.05 · 400 / 60,000 = 2.67 m/s.'),
      solve: (g) => chainSpeed(g.p, g['z₁'], g['n₁']),
    },
    {
      id: 'links-800',
      level: 'intermediate',
      prompt: L('Верига 12A (p = 19,05), колела 17 и 51 зъба, желано междуосие 800 mm. Колко звена?', 'A 12A chain (p = 19.05), sprockets of 17 and 51 teeth, a wanted centre distance of 800 mm. How many links?'),
      given: [
        { symbol: 'p', value: 19.05, unit: 'mm' },
        { symbol: 'z₁', value: 17, unit: '–' },
        { symbol: 'z₂', value: 51, unit: '–' },
        { symbol: 'a', value: 800, unit: 'mm' },
      ],
      answer: { symbol: 'X', unit: '–' },
      tolerance: 0.001,
      hint: L('Сметнете X и го закръглете нагоре до четно число.', 'Work out X and round it up to an even number.'),
      explain: L('X = 83,99 + 34 + 0,70 = 118,7 → 119 е нечетно → 120 звена.', 'X = 83.99 + 34 + 0.70 = 118.7 → 119 is odd → 120 links.'),
      solve: (g) => chainLinks(g.p, g['z₁'], g['z₂'], g.a),
    },
    {
      id: 'pull-4kw',
      level: 'intermediate',
      prompt: L('Верига предава 4 kW при 2 m/s. Каква е силата в опънатия клон (без центробежната)?', 'A chain transmits 4 kW at 2 m/s. What is the pull of the tight side (without the centrifugal part)?'),
      given: [
        { symbol: 'P', value: 4, unit: 'kW' },
        { symbol: 'v', value: 2, unit: 'm/s' },
      ],
      answer: { symbol: 'F', unit: 'N' },
      hint: L('F = 1000 · P / v', 'F = 1000 · P / v'),
      explain: L('1000 · 4 / 2 = 2000 N.', '1000 · 4 / 2 = 2000 N.'),
      solve: (g) => (1000 * g.P) / g.v,
    },
    {
      id: 'pitch-diameter-25',
      level: 'engineer',
      prompt: L('Колело с 25 зъба за верига 16A (p = 25,4). Какъв е делителният му диаметър?', 'A 25-tooth sprocket for a 16A chain (p = 25.4). What is its pitch diameter?'),
      given: [
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'z', value: 25, unit: '–' },
      ],
      answer: { symbol: 'd', unit: 'mm' },
      hint: L('d = p / sin(180° / z)', 'd = p / sin(180° / z)'),
      explain: L('25,4 / sin 7,2° = 202,7 mm.', '25.4 / sin 7.2° = 202.7 mm.'),
      solve: (g) => sprocketPitchDiameter(g.p, g.z),
    },
    {
      id: 'rating-100',
      level: 'engineer',
      prompt: L('Каква мощност носи верига 16A на колело с 19 зъба при 100 min⁻¹ (граница на пластините)?', 'What power does a 16A chain carry on a 19-tooth sprocket at 100 min⁻¹ (plate limit)?'),
      given: [
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'z₁', value: 19, unit: '–' },
        { symbol: 'n₁', value: 100, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'P_rated', unit: 'kW' },
      hint: L('0,004 · z₁^1,08 · n₁^0,9 · p^(3 − 0,07p) hp, p в инчове; 1 hp = 0,7457 kW', '0.004 · z₁^1.08 · n₁^0.9 · p^(3 − 0.07p) hp, p in inches; 1 hp = 0.7457 kW'),
      explain: L('0,004 · 24,05 · 63,1 · 1 = 6,07 hp = 4,53 kW – наполовина на 207 min⁻¹: мощността расте почти пропорционално на оборотите.', '0.004 · 24.05 · 63.1 · 1 = 6.07 hp = 4.53 kW – half of that at 207 min⁻¹: the rating grows almost in step with the speed.'),
      solve: (g) => chainRating(g.p, g['z₁'], g['n₁']).rated,
    },
    {
      id: 'wear-95',
      level: 'engineer',
      prompt: L('Верига 12A със 120 звена върти колело с 95 зъба. С колко mm може да се удължи, преди да се смени?', 'A 12A chain of 120 links turns a 95-tooth sprocket. By how many mm may it lengthen before it is replaced?'),
      given: [
        { symbol: 'X', value: 120, unit: '–' },
        { symbol: 'p', value: 19.05, unit: 'mm' },
        { symbol: 'z₂', value: 95, unit: '–' },
      ],
      answer: { symbol: 'ΔL', unit: 'mm' },
      hint: L('min(3 %, 200 / z₂ %) · X · p', 'min(3 %, 200 / z₂ %) · X · p'),
      explain: L('200 / 95 = 2,1 % < 3 % – голямото колело е по-взискателно: 0,021 · 120 · 19,05 = 48,1 mm.', '200 / 95 = 2.1 % < 3 % – the large sprocket is stricter: 0.021 · 120 · 19.05 = 48.1 mm.'),
      solve: (g) => chainWearLimit(g['z₂']) * g.X * g.p,
    },
    {
      id: 'measure-191',
      level: 'engineer',
      prompt: L(
        'Вътрешният микрометър показва 191,0 mm между ролка 1 и ролка 9 на верига 16A (стъпка 25,4 mm, ролка ø15,88). Колко е удължението? Какво се прави?',
        'The inside micrometer reads 191.0 mm between roller 1 and roller 9 of a 16A chain (pitch 25.4 mm, roller ø15.88). What is the elongation? What is done?',
      ),
      given: [
        { symbol: 's', value: 191.0, unit: 'mm' },
        { symbol: 'p', value: 25.4, unit: 'mm' },
        { symbol: 'd₁', value: 15.88, unit: 'mm' },
      ],
      answer: { symbol: 'ΔL / L', unit: '%' },
      hint: L('Осем стъпки между центровете: s + d₁ спрямо 8·p.', 'Eight pitches between the centres: s + d₁ against 8·p.'),
      explain: L(
        '(191,0 + 15,88 − 203,2) / 203,2 = 1,81 % – над 1,5 %, под 3 %: веригата работи, но се поръчва нова.',
        '(191.0 + 15.88 − 203.2) / 203.2 = 1.81 % – over 1.5 %, under 3 %: the chain runs on, but a new one is ordered.',
      ),
      solve: (g) => (100 * (g.s + g['d₁'] - 8 * g.p)) / (8 * g.p),
    },
    {
      id: 'plate-life-85',
      level: 'engineer',
      prompt: L(
        'При мощността на веригата пластините издържат 15 000 h. В модела напрежението при отворите е 85 % от това при мощността на веригата. Колко издържат пластините?',
        'At the rating of the chain the plates last 15 000 h. In the model the stress at the holes is 85 % of the one at the rating. How long do the plates last?',
      ),
      given: [
        { symbol: 'H_R', value: 15000, unit: 'h' },
        { symbol: 'σ / σ_R', value: 0.85, unit: '–' },
      ],
      answer: { symbol: 'H', unit: 'h' },
      hint: L('H = H_R · (σ_R / σ)⁶', 'H = H_R · (σ_R / σ)⁶'),
      explain: L(
        '15 000 / 0,85⁶ = 15 000 / 0,377 = 39 800 h. Само 15 % по-малко напрежение – и животът расте 2,7 пъти. Затова смазаната верига в модела се износва, преди пластините да се уморят.',
        '15 000 / 0.85⁶ = 15 000 / 0.377 = 39 800 h. Only 15 % less stress – and the life grows 2.7 times. That is why the oiled chain in the model wears out before its plates tire.',
      ),
      solve: (g) => g.H_R / g['σ / σ_R'] ** 6,
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Как веригата предава въртенето на колелото?', 'How does the chain pass the rotation to the sprocket?'),
      options: [L('Ролките сядат между зъбите', 'The rollers sit between the teeth'), L('С триене, като ремък', 'By friction, like a belt'), L('С магнитно поле', 'With a magnetic field')],
      correct: 0,
      explain: L('Предаването е с форма: колелото бута ролките. Затова няма приплъзване.', 'The drive is by form fit: the sprocket pushes the rollers. That is why there is no slip.'),
    },
    {
      level: 'beginner',
      q: L('Колело с 19 зъба движи колело с 38 зъба. Голямото върти…', 'A 19-tooth sprocket drives a 38-tooth one. The large one turns…'),
      options: [L('два пъти по-бавно', 'half as fast'), L('два пъти по-бързо', 'twice as fast'), L('със същите обороти', 'at the same speed')],
      correct: 0,
      explain: L('i = 38 / 19 = 2: оборотите падат два пъти, моментът расте почти два пъти.', 'i = 38 / 19 = 2: the speed halves, the torque nearly doubles.'),
    },
    {
      level: 'beginner',
      q: L('Кой клон на веригата е опънат в модела?', 'Which side of the chain is tight in the model?'),
      options: [L('Горният', 'The upper one'), L('Долният', 'The lower one'), L('И двата еднакво', 'Both equally')],
      correct: 0,
      explain: L('Горният се навива на задвижващото колело и носи силата; долният виси свободно.', 'The upper one winds onto the driving sprocket and carries the pull; the lower one hangs free.'),
    },
    {
      level: 'beginner',
      q: L('Какво иска веригата, за да живее дълго?', 'What does a chain need to live long?'),
      options: [L('Масло в шарнирите', 'Oil in the joints'), L('Силно опъване', 'Strong tension'), L('Да е суха и чиста', 'To be dry and clean')],
      correct: 0,
      explain: L('Щифтът се върти във втулката под товар – без масло шарнирът се износва за седмици.', 'The pin turns in the bush under load – without oil the joint wears out in weeks.'),
    },
    {
      level: 'intermediate',
      q: L('Защо звената се избират четен брой?', 'Why is the number of links chosen even?'),
      options: [
        L('Вътрешните и външните звена се редуват – нечетен брой иска прехвърлено звено, а то е слабо', 'Inner and outer links alternate – an odd number needs an offset link, which is weak'),
        L('За да е веригата по-лека', 'To make the chain lighter'),
        L('Защото колелата имат четен брой зъби', 'Because the sprockets have an even number of teeth'),
      ],
      correct: 0,
      explain: L('Прехвърленото звено е огънато и носи около 80 % от якостта на веригата.', 'The offset link is cranked and carries about 80 % of the strength of the chain.'),
    },
    {
      level: 'intermediate',
      q: L('Колко трябва да провисва отпуснатият клон?', 'How much should the slack side sag?'),
      options: [L('Около 2 % от дължината му', 'About 2 % of its span'), L('Изобщо – веригата се опъва като струна', 'Not at all – the chain is pulled like a string'), L('Колкото повече, толкова по-добре', 'The more the better')],
      correct: 0,
      explain: L('Опъната, веригата товари лагерите и шарнирите; твърде хлабава – бие и прескача зъби.', 'Pulled tight, the chain loads the bearings and the joints; too slack, it whips and jumps teeth.'),
    },
    {
      level: 'intermediate',
      q: L('Кое се сменя заедно с износена верига?', 'What is changed together with a worn chain?'),
      options: [L('Колелата, ако зъбите им са с кукички', 'The sprockets, if their teeth are hooked'), L('Двигателят', 'The motor'), L('Нищо – новата верига ги изправя', 'Nothing – the new chain straightens them out')],
      correct: 0,
      explain: L('Износените зъби закачват ролките на новата верига и я износват бързо.', 'Worn teeth catch the rollers of the new chain and wear it out fast.'),
    },
    {
      level: 'intermediate',
      q: L('Мощността на двигателя е същата, а скоростта на веригата пада наполовина. Силата във веригата…', 'The motor power is the same, the chain speed halves. The pull in the chain…'),
      options: [L('се удвоява', 'doubles'), L('пада наполовина', 'halves'), L('не се променя', 'does not change')],
      correct: 0,
      explain: L('F = P / v: при същата мощност и половин скорост силата е двойна.', 'F = P / v: with the same power and half the speed the pull is double.'),
    },
    {
      level: 'engineer',
      q: L('Защо малкото колело има поне 17–19 зъба?', 'Why does the small sprocket have at least 17–19 teeth?'),
      options: [
        L('Полигонният ефект намалява – по-гладко движение, по-малко удари', 'The polygon effect drops – smoother running, fewer impacts'),
        L('За да се побере шпонката', 'So the key fits'),
        L('Стандартът не позволява по-малко', 'The standard does not allow fewer'),
      ],
      correct: 0,
      explain: L('Δv/v = 1 − cos(180°/z): 1,4 % при 19 зъба, 6 % при 9. Малко зъби дават удари и шум.', 'Δv/v = 1 − cos(180°/z): 1.4 % with 19 teeth, 6 % with 9. Few teeth give impacts and noise.'),
    },
    {
      level: 'engineer',
      q: L('Какво ограничава мощността на веригата при ниски обороти?', 'What limits the rating of a chain at low speed?'),
      options: [L('Умората на пластините', 'Fatigue of the plates'), L('Ударите по ролките', 'The impacts on the rollers'), L('Центробежната сила', 'The centrifugal pull')],
      correct: 0,
      explain: L('Отляво на кривата управляват пластините; отдясно – ударите по ролките и втулките при влизане в зъбите.', 'On the left of the curve the plates govern; on the right – the impacts on the rollers and bushes as they enter the teeth.'),
    },
    {
      level: 'engineer',
      q: L('Защо границата на удължение е по-строга при много зъби на голямото колело (200/z₂ %)?', 'Why is the elongation limit stricter for many teeth on the large sprocket (200/z₂ %)?'),
      options: [
        L('На голямото колело ролките се качват по-високо за същото удължение', 'On a large sprocket the rollers ride higher for the same elongation'),
        L('Голямото колело се износва по-бързо', 'The large sprocket wears faster'),
        L('Голямото колело върти по-бързо', 'The large sprocket turns faster'),
      ],
      correct: 0,
      explain: L('Диаметърът, на който сяда веригата, расте с Δp / sin(180°/z₂) – при много зъби бързо стига до върховете.', 'The diameter the chain sits on grows by Δp / sin(180°/z₂) – with many teeth it soon reaches the tips.'),
    },
    {
      level: 'engineer',
      q: L('Каква част от силата на веригата носи вала?', 'What share of the chain pull does the shaft carry?'),
      options: [L('Около 1,15·F – опънатият клон и теглото на отпуснатия', 'About 1.15·F – the tight side and the weight of the slack one'), L('2·F – както при ремъка', '2·F – as for a belt'), L('Нищо – веригата не натиска вала', 'Nothing – a chain does not load the shaft')],
      correct: 0,
      explain: L('Без предварително опъване валът носи почти само работната сила – много по-малко от ремък със същата мощност.', 'Without pretension the shaft carries almost only the working pull – far less than a belt of the same power.'),
    },
    {
      level: 'beginner',
      q: L('Лентата на транспортьора се заклинва. Приплъзва ли веригата, както ремъкът?', 'The conveyor belt jams. Does the chain slip, as a belt would?'),
      options: [L('Не – целият момент минава през нея', 'No – the whole torque goes through it'), L('Да – прескача зъбите', 'Yes – it jumps the teeth'), L('Да – колелата се превъртат на валовете', 'Yes – the sprockets turn on their shafts')],
      correct: 0,
      explain: L('Веригата предава с форма и не приплъзва. Затова на транспортьора се слага срязващ щифт или ограничител на момента.', 'A chain drives by form fit and does not slip. That is why a conveyor gets a shear pin or a torque limiter.'),
    },
    {
      level: 'intermediate',
      q: L('Как си делят товара зъбите в обхвата на малкото колело?', 'How do the teeth in the wrap of the small sprocket share the load?'),
      options: [L('Първите няколко носят почти всичко', 'The first few carry almost all of it'), L('Всички поравно', 'All of them evenly'), L('Само последният зъб', 'Only the last tooth')],
      correct: 0,
      explain: L('Всяка ролка подава нататък само дял q от силата си (0,71 при 19 зъба): първите 7 от 9 зъба носят 90 %.', 'Each roller hands on only a share q of its pull (0.71 with 19 teeth): the first 7 of the 9 teeth carry 90 %.'),
    },
    {
      level: 'intermediate',
      q: L('Отместване 0,75 mm и ъгъл на вала 0,1° поотделно са в допуска. А заедно?', 'An offset of 0.75 mm and a shaft angle of 0.1° are each within the limit. And together?'),
      options: [L('Не – двете грешки се събират до 127 %', 'No – the two errors add up to 127 %'), L('Да – всяка е в допуска', 'Yes – each is within the limit'), L('Компенсират се', 'They cancel out')],
      correct: 0,
      explain: L('0,75 / 1 mm = 75 %, 0,1 / 0,19° = 52 %. Вътрешните пластини трият зъбите отстрани и веригата може да падне.', '0.75 / 1 mm = 75 %, 0.1 / 0.19° = 52 %. The inner plates rub the teeth sideways and the chain may come off.'),
    },
    {
      level: 'intermediate',
      q: L('Как се слага клипсът на съединителното звено?', 'Which way does the spring clip of the connecting link go on?'),
      options: [L('Затвореният край напред, по посоката на движение', 'Closed end leading, in the direction of travel'), L('Отвореният край напред', 'Open end leading'), L('Няма значение', 'It does not matter')],
      correct: 0,
      explain: L('С отворения край напред клипсът закача водачи и предпазители и може да се свали – веригата се разкопчава.', 'With its open end leading the clip catches guides and guards and may come off – the chain comes apart.'),
    },
    {
      level: 'engineer',
      q: L('Какво слага край на смазваната верига в модела?', 'What ends the life of the oiled chain in the model?'),
      options: [L('Износването на шарнирите – около 20 500 h', 'The wear of the joints – about 20 500 h'), L('Умората на пластините', 'The fatigue of the plates'), L('Скъсване при пускане', 'Breaking at a start')],
      correct: 0,
      explain: L('Пластините работят на 85 % от напрежението при мощността на веригата и биха издържали около 39 900 h. Шарнирите стигат 3 % удължение по-рано. Суха, веригата се износва за около 1200 h.', 'The plates run at 85 % of the stress at the rating and would last about 39 900 h. The joints reach 3 % elongation sooner. Dry, the chain wears out in about 1200 h.'),
    },
    {
      level: 'engineer',
      q: L('Микрометърът показва 194,0 mm между ролка 1 и ролка 9 на 16A (нова: 187,32 mm). Какво се прави?', 'The micrometer reads 194.0 mm between roller 1 and roller 9 of a 16A (new: 187.32 mm). What is done?'),
      options: [L('Веригата се сменя веднага и се гледат зъбите на колелата', 'The chain is replaced at once and the sprocket teeth are checked'), L('Провисването се донастройва', 'The sag is re-set'), L('Нищо – разликата е под 7 mm', 'Nothing – the difference is under 7 mm')],
      correct: 0,
      explain: L('(194,0 + 15,88 − 203,2) / 203,2 = 3,3 % – над границата от 3 %. Удължената верига се качва по зъбите и прескача.', '(194.0 + 15.88 − 203.2) / 203.2 = 3.3 % – over the 3 % limit. A lengthened chain climbs the teeth and jumps them.'),
    },
  ],
};
