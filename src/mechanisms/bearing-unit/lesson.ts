/**
 * Lesson on rolling bearings at three levels (docs/education-framework.md): what a rolling bearing is and how it
 * differs from a plain one, ball and roller bearings, the locating and the floating bearing, the loads of an
 * overhung helical pinion, the equivalent load, the basic rating life and the fits. Every worked problem is
 * recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  bearingL10h,
  deepGrooveLoad,
  overhungPointLoad,
  reliabilityFactor,
  requiredDynamicRating,
  thermalElongation,
  toothForces,
  torqueFromPower,
} from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Търкалящият лагер** държи въртящ се вал в неподвижен корпус. Между два пръстена се търкалят сачми или ролки, затова триенето е малко – около стотна от товара.',
        'A **rolling bearing** holds a turning shaft in a fixed housing. Balls or rollers roll between two rings, so the friction is small – about a hundredth of the load.',
      ),
      p(
        'В модела вал от C45 се върти в чугунен корпус на два лагера през 100 mm: сачмен 6208 (A) и ролков NU 208 (B). На края му, 60 mm зад лагер B, стои косозъбо колело, което предава 11 kW при 960 min⁻¹.',
        'In the model a C45 shaft turns in a cast housing on two bearings 100 mm apart: a ball bearing 6208 (A) and a roller bearing NU 208 (B). On its end, 60 mm beyond bearing B, sits a helical pinion that passes on 11 kW at 960 min⁻¹.',
        'intermediate',
      ),
      p(
        'Обозначението казва всичко основно: при 6208 „6“ е сачмен радиален лагер, „2“ – серията на размерите, „08“ · 5 = 40 mm – отворът. NU е цилиндричен ролков лагер с бордове само на външния пръстен.',
        'The designation says the essentials: in 6208 the “6” is a deep groove ball bearing, the “2” the dimension series, “08” · 5 = 40 mm the bore. NU is a cylindrical roller bearing with lips on the outer ring only.',
        'engineer',
      ),
    ],
    purpose: [
      p('Да носи вала с малко триене, да го държи точно на оста и да предава товарите му на корпуса.', 'To carry the shaft with little friction, to hold it exactly on its axis and to pass its loads on to the housing.'),
      p(
        'Единият лагер държи вала и по оста – той е **неподвижната опора**. Другият е **плаващ**: оставя вала да се удължава, когато загрее.',
        'One bearing also holds the shaft along its axis – it is the **locating** support. The other one **floats**: it lets the shaft grow when it warms up.',
        'intermediate',
      ),
    ],
    components: [
      p('Вътрешен пръстен (на вала), външен пръстен (в корпуса), търкалящи елементи (сачми или ролки) и сепаратор, който ги държи на равни разстояния.', 'An inner ring (on the shaft), an outer ring (in the housing), rolling elements (balls or rollers) and a cage that keeps them evenly spaced.'),
      p(
        'Около лагерите: корпус с два отвора ø80 H7, два капака с радиални уплътнения, осигурителен пръстен пред лагер A, дистанционна втулка и притискаща шайба, които затварят осовата верига на вала.',
        'Round the bearings: a housing with two ø80 H7 bores, two covers with radial shaft seals, a retaining ring in front of bearing A, a spacer sleeve and an end plate that close the axial chain on the shaft.',
        'intermediate',
      ),
      p(
        'Лагер A е хванат и с двата пръстена от двете страни: вътрешният между рамото и пръстена, външният между рамото на корпуса и капак A. Ролковият B също е хванат плътно – плаването става между ролките и вътрешния пръстен без бордове.',
        'Bearing A is held with both rings on both sides: the inner one between the collar and the ring, the outer one between the housing shoulder and cover A. The roller bearing B is held tight too – the float happens between the rollers and the inner ring without lips.',
        'engineer',
      ),
    ],
    principle: [
      p(
        'Търкалянето вместо плъзгането прави триенето малко. Сачмата се допира до пътеката в **точка**, ролката – по **линия**, затова ролковият лагер носи повече при същия размер.',
        'Rolling instead of sliding keeps the friction small. A ball touches the raceway at a **point**, a roller along a **line**, so a roller bearing carries more at the same size.',
      ),
      p(
        'Колелото на конзола натоварва най-много близкия лагер: R_B = F·(L + c)/L е повече от силата на зъбите, а далечният A се дърпа на обратно. Осовата сила на косите зъби отива само в неподвижния лагер A.',
        'The overhung pinion loads the near bearing most: R_B = F·(L + c)/L is more than the tooth force, and the far bearing A is pulled the other way. The axial force of the helical teeth goes only into the locating bearing A.',
        'intermediate',
      ),
      p(
        'Всяко място на пътеката се натоварва при всяко минаване на сачма – милиони пъти. Затова лагерите се износват от **умора** на повърхността и животът им се смята статистически: L10 = (C/P)^p милиона оборота.',
        'Every spot of a raceway is loaded each time a ball passes – millions of times. That is why bearings wear out by surface **fatigue** and their life is reckoned statistically: L10 = (C/P)^p million revolutions.',
        'engineer',
      ),
      p(
        'Пътищата нямат трайна якост: животът е краен при всеки товар. L10 е животът, който 90 % от лагерите надживяват; за 99 % той се умножава с a1 = 0,25 (ISO 281).',
        'The raceways have no endurance limit: the life is finite at any load. L10 is the life that 90 % of the bearings outlive; for 99 % it is multiplied by a1 = 0.25 (ISO 281).',
        'engineer',
      ),
    ],
    sequence: [
      p('Външният пръстен на ролковия лагер в корпуса, капак B; сачменият лагер и вътрешният пръстен B на вала (загрети); валът в корпуса, пръстенът, капак A; втулката, колелото и шайбата.', 'The outer ring of the roller bearing into the housing, cover B; the ball bearing and the inner ring B onto the shaft (warmed); the shaft into the housing, the ring, cover A; the sleeve, the pinion and the end plate.'),
      p('Силата при монтаж минава само през пръстена със стягането – никога през сачмите или ролките.', 'The fitting force goes only through the ring with the interference – never through the balls or rollers.', 'intermediate'),
    ],
    applications: [
      p('Редуктори, електродвигатели, помпи, колела на коли и велосипеди, вретена на машини – почти всичко, което се върти.', 'Gearboxes, electric motors, pumps, car and bicycle wheels, machine tool spindles – almost everything that turns.'),
      p('Сачмените лагери са за бързи и леко натоварени валове, ролковите – за тежки радиални товари, коничните и радиално-упорните – за големи осови сили.', 'Ball bearings suit fast, lightly loaded shafts, roller bearings heavy radial loads, tapered and angular contact bearings large axial forces.', 'intermediate'),
    ],
    advantages: [
      p('Малко триене още от тръгването, стандартни размери навсякъде по света, малка нужда от поддръжка.', 'Little friction from the very start, standard sizes all over the world, little need for care.'),
      p('Плаващият NU лагер поема удължението вътре в себе си, без хлабава сглобка в корпуса.', 'The floating NU bearing takes the growth inside itself, with no loose fit in the housing.', 'engineer'),
    ],
    disadvantages: [
      p('Животът е ограничен от умората, шумят при голяма скорост, чувствителни са към мръсотия и удари.', 'The life is limited by fatigue, they are noisy at high speed, and they suffer from dirt and shocks.'),
      p('Ролковият лагер не обича наклон: при огъване на вала ролките носят с ръба си. Допуска се около 0,001 rad, сачменият – около три пъти повече.', 'A roller bearing dislikes tilt: when the shaft bends the rollers bear on their edges. About 0.001 rad is allowed, a ball bearing takes about three times as much.', 'engineer'),
    ],
    failures: [
      p('Изронване на пътеките от умора, износване от мръсотия, изгаряне при липса на смазка, вдлъбнатини от удари при монтаж.', 'Flaking of the raceways from fatigue, wear from dirt, burning when the grease runs out, dents from blows when fitting.'),
      p(
        'Повечето лагери не умират от умора, а по-рано: от замърсена или стара грес, от лош монтаж, от наклон или от ток, който минава през тях.',
        'Most bearings do not die of fatigue but earlier: from dirty or old grease, from poor fitting, from tilt, or from electric current passing through them.',
        'intermediate',
      ),
      p(
        'Две неподвижни опори на дълъг вал се натоварват осово от топлинното удължение – лагерите загряват, грестта изгаря и те блокират.',
        'Two locating supports on a long shaft are loaded axially by the thermal growth – the bearings heat up, the grease burns and they seize.',
        'engineer',
      ),
      p(
        'При удар или заклинване първи се смачкват шпонките (в модела при близо шест пъти номиналния момент); лагерите получават вдлъбнатини, когато статичният им товар стигне C0 – оттам нататък шумят и се изронват бързо.',
        'At a shock or a jam the keys are crushed first (in the model at nearly six times the nominal torque); the bearings are dented when their static load reaches C0 – from then on they are noisy and flake fast.',
        'intermediate',
      ),
    ],
    diagnostics: [
      p('Шум и вибрации, топъл корпус, грес, която тече навън. Повреда във външната пътека се чува с честотата, с която сачмите минават през нея.', 'Noise and vibration, a warm housing, grease leaking out. A defect in the outer raceway shows at the frequency at which the balls pass over it.'),
    ],
    maintenance: [
      p('Догресяване през гресьорките по график, смяна на уплътненията, проверка на температурата и вибрациите.', 'Regreasing through the nipples on schedule, replacing the seals, checking the temperature and the vibration.', 'intermediate'),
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
      id: 'helical',
      name: L('Сили на косозъбо колело', 'Forces of a helical gear'),
      expression: 'Ft = 2 · T / d;  Fr = Ft · tan αn / cos β;  Fa = Ft · tan β',
      symbols: [
        { symbol: 'd', meaning: L('делителен диаметър mn · z / cos β', 'pitch diameter mn · z / cos β'), unit: 'mm' },
        { symbol: 'β', meaning: L('ъгъл на наклона на зъбите', 'helix angle'), unit: '°' },
        { symbol: 'Fa', meaning: L('осова сила', 'axial force'), unit: 'N' },
      ],
      level: 'beginner',
    },
    {
      id: 'overhang',
      name: L('Реакции при товар на конзола', 'Reactions with an overhung load'),
      expression: 'RB = F · (L + c) / L;  RA = F · c / L',
      symbols: [
        { symbol: 'L', meaning: L('разстояние между лагерите', 'span between the bearings'), unit: 'mm' },
        { symbol: 'c', meaning: L('дължина на конзолата зад лагер B', 'length of the overhang beyond bearing B'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'equivalent',
      name: L('Еквивалентен динамичен товар', 'Equivalent dynamic load'),
      expression: 'P = X · Fr + Y · Fa;  X = 1, Y = 0 при Fa/Fr ≤ e',
      symbols: [
        { symbol: 'X, Y', meaning: L('радиален и осов фактор (ISO 281)', 'radial and axial factor (ISO 281)'), unit: '–' },
        { symbol: 'e', meaning: L('граница на Fa/Fr според Fa/C0', 'limit of Fa/Fr by Fa/C0'), unit: '–' },
      ],
      level: 'intermediate',
      source: 'ISO 281',
    },
    {
      id: 'life',
      name: L('Номинален живот', 'Basic rating life'),
      expression: 'L10 = (C / P)^p;  L10h = 10⁶ / (60 · n) · L10',
      symbols: [
        { symbol: 'C', meaning: L('динамична товароносимост', 'basic dynamic load rating'), unit: 'N' },
        { symbol: 'p', meaning: L('3 за сачми, 10/3 за ролки', '3 for balls, 10/3 for rollers'), unit: '–' },
        { symbol: 'L10', meaning: L('живот, който 90 % от лагерите надживяват', 'life that 90 % of bearings outlive'), unit: '10⁶' },
      ],
      level: 'intermediate',
      source: 'ISO 281',
    },
    {
      id: 'static',
      name: L('Статична сигурност', 'Static safety'),
      expression: 's0 = C0 / P0;  P0 = max(Fr, 0,6·Fr + 0,5·Fa)',
      symbols: [
        { symbol: 'C0', meaning: L('статична товароносимост', 'basic static load rating'), unit: 'N' },
        { symbol: 'P0', meaning: L('еквивалентен статичен товар', 'equivalent static load'), unit: 'N' },
      ],
      level: 'engineer',
      source: 'ISO 76',
    },
    {
      id: 'reliability',
      name: L('Живот с надеждност', 'Life with a reliability'),
      expression: 'Ln = a1 · L10;  a1 = 0,95 · (ln(100/R) / ln(100/90))^(2/3) + 0,05',
      symbols: [
        { symbol: 'R', meaning: L('надеждност – колко % от лагерите надживяват Ln', 'reliability – how many % of the bearings outlive Ln'), unit: '%' },
        { symbol: 'a1', meaning: L('1 при 90 %, 0,64 при 95 %, 0,25 при 99 %', '1 at 90 %, 0.64 at 95 %, 0.25 at 99 %'), unit: '–' },
      ],
      level: 'engineer',
      source: 'ISO 281',
    },
    {
      id: 'rating',
      name: L('Нужна товароносимост', 'Rating needed'),
      expression: 'C = P · (60 · n · L10h / 10⁶)^(1/p)',
      symbols: [{ symbol: 'L10h', meaning: L('желан живот', 'life wanted'), unit: 'h' }],
      level: 'engineer',
    },
    {
      id: 'growth',
      name: L('Топлинно удължение', 'Thermal growth'),
      expression: 'ΔL = α · L · ΔT',
      symbols: [
        { symbol: 'α', meaning: L('коефициент на линейно разширение, стомана 11,5·10⁻⁶', 'coefficient of expansion, steel 11.5·10⁻⁶'), unit: '1/K' },
        { symbol: 'ΔT', meaning: L('колко по-топъл е валът от корпуса', 'how much warmer the shaft is than the housing'), unit: 'K' },
      ],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'torque-model',
      title: L('Момент на вала', 'Torque on the shaft'),
      level: 'beginner',
      given: [
        { symbol: 'P', value: 11, unit: 'kW' },
        { symbol: 'n', value: 960, unit: 'min⁻¹' },
      ],
      steps: [L('T = 9550 · 11 / 960 = 109,4 N·m.', 'T = 9550 · 11 / 960 = 109.4 N·m.')],
      answer: { symbol: 'T', value: 109.4, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'axial-model',
      title: L('Осова сила на косозъбото колело', 'Axial force of the helical pinion'),
      level: 'beginner',
      given: [
        { symbol: 'T', value: 109.42, unit: 'N·m' },
        { symbol: 'd', value: 68.33, unit: 'mm' },
        { symbol: 'β', value: 15, unit: '°' },
      ],
      steps: [
        L('Делителният диаметър е d = mn · z / cos β = 3 · 22 / cos 15° = 68,33 mm.', 'The pitch diameter is d = mn · z / cos β = 3 · 22 / cos 15° = 68.33 mm.'),
        L('Ft = 2 · 109 420 / 68,33 = 3 203 N.', 'Ft = 2 · 109,420 / 68.33 = 3,203 N.'),
        L('Fa = 3 203 · tan 15° = 858 N – колкото по-кос е зъбът, толкова по-голяма е осовата сила.', 'Fa = 3,203 · tan 15° = 858 N – the more the teeth slant, the larger the axial force.'),
      ],
      answer: { symbol: 'Fa', value: 858.2, unit: 'N' },
      compute: (g) => toothForces(g.T, g.d, 20, g['β']).Fa,
    },
    {
      id: 'reaction-model',
      title: L('Реакция в лагер B от тангенциалната сила', 'Reaction in bearing B from the tangential force'),
      level: 'intermediate',
      given: [
        { symbol: 'Ft', value: 3203, unit: 'N' },
        { symbol: 'c', value: 60, unit: 'mm' },
        { symbol: 'L', value: 100, unit: 'mm' },
      ],
      steps: [
        L('Моментите около лагер A: RB · 100 = 3 203 · (100 + 60).', 'Moments about bearing A: RB · 100 = 3,203 · (100 + 60).'),
        L('RB = 5 125 N, а RA = 5 125 − 3 203 = 1 922 N сочи на обратно. Близкият лагер носи повече от самата сила.', 'RB = 5,125 N, and RA = 5,125 − 3,203 = 1,922 N points the other way. The near bearing carries more than the force itself.'),
        L('С радиалната сила и осовата в другата равнина R_B става 5 380 N.', 'With the radial and the axial force in the other plane R_B becomes 5,380 N.'),
      ],
      answer: { symbol: 'RB', value: 5124.8, unit: 'N' },
      compute: (g) => overhungPointLoad(g.Ft, g.c, g.L).RB,
    },
    {
      id: 'equivalent-model',
      title: L('Еквивалентен товар на лагер A', 'Equivalent load of bearing A'),
      level: 'intermediate',
      given: [
        { symbol: 'Fr', value: 1969, unit: 'N' },
        { symbol: 'Fa', value: 858, unit: 'N' },
        { symbol: 'C0', value: 19000, unit: 'N' },
      ],
      steps: [
        L('Fa/C0 = 858 / 19 000 = 0,045; по таблицата e ≈ 0,24 и Y ≈ 1,82.', 'Fa/C0 = 858 / 19,000 = 0.045; from the table e ≈ 0.24 and Y ≈ 1.82.'),
        L('Fa/Fr = 858 / 1 969 = 0,44 > e, значи осовата сила се брои: X = 0,56.', 'Fa/Fr = 858 / 1,969 = 0.44 > e, so the axial force counts: X = 0.56.'),
        L('P = 0,56 · 1 969 + 1,82 · 858 = 2 663 N.', 'P = 0.56 · 1,969 + 1.82 · 858 = 2,663 N.'),
      ],
      answer: { symbol: 'P', value: 2663, unit: 'N' },
      compute: (g) => deepGrooveLoad(g.Fr, g.Fa, g.C0).P,
    },
    {
      id: 'life-model',
      title: L('Живот на лагер A', 'Life of bearing A'),
      level: 'intermediate',
      given: [
        { symbol: 'C', value: 32500, unit: 'N' },
        { symbol: 'P', value: 2663, unit: 'N' },
        { symbol: 'n', value: 960, unit: 'min⁻¹' },
      ],
      steps: [
        L('L10 = (32 500 / 2 663)³ = 1 818 милиона оборота.', 'L10 = (32,500 / 2,663)³ = 1,818 million revolutions.'),
        L('L10h = 10⁶ / (60 · 960) · 1 818 = 31 560 h – над целта 20 000 h.', 'L10h = 10⁶ / (60 · 960) · 1,818 = 31,560 h – above the target of 20,000 h.'),
      ],
      answer: { symbol: 'L10h', value: 31560, unit: 'h' },
      compute: (g) => bearingL10h(g.C, g.P, 'ball', g.n),
    },
    {
      id: 'ball-at-b',
      title: L('Ами ако B беше сачмен?', 'What if B were a ball bearing?'),
      level: 'engineer',
      given: [
        { symbol: 'C', value: 32500, unit: 'N' },
        { symbol: 'P', value: 5380, unit: 'N' },
        { symbol: 'n', value: 960, unit: 'min⁻¹' },
      ],
      steps: [
        L('Сачмен 6208 на място B: L10 = (32 500 / 5 380)³ = 220 милиона оборота.', 'A 6208 ball bearing at B: L10 = (32,500 / 5,380)³ = 220 million revolutions.'),
        L('L10h = 10⁶ / 57 600 · 220 = 3 830 h – по-малко от година на две смени.', 'L10h = 10⁶ / 57,600 · 220 = 3,830 h – less than a year on two shifts.'),
        L('NU 208 със същите размери има C = 62 kN и p = 10/3: 60 000 h. Затова под тежкия товар седи ролков лагер.', 'The NU 208 of the same size has C = 62 kN and p = 10/3: 60,000 h. That is why a roller bearing sits under the heavy load.'),
      ],
      answer: { symbol: 'L10h', value: 3828, unit: 'h' },
      compute: (g) => bearingL10h(g.C, g.P, 'ball', g.n),
    },
    {
      id: 'rating-model',
      title: L('Колко C трябва на лагер B', 'How much C bearing B needs'),
      level: 'engineer',
      given: [
        { symbol: 'P', value: 5380, unit: 'N' },
        { symbol: 'L10h', value: 20000, unit: 'h' },
        { symbol: 'n', value: 960, unit: 'min⁻¹' },
      ],
      steps: [
        L('Оборотите за целия живот: 60 · 960 · 20 000 / 10⁶ = 1 152 милиона.', 'The revolutions over the whole life: 60 · 960 · 20,000 / 10⁶ = 1,152 million.'),
        L('За ролков лагер C = 5 380 · 1 152^(3/10) = 44 600 N.', 'For a roller bearing C = 5,380 · 1,152^(3/10) = 44,600 N.'),
        L('NU 208 с C = 62 kN стига с резерв; 6208 с 32,5 kN не стига.', 'The NU 208 with C = 62 kN is enough with a margin; the 6208 with 32.5 kN is not.'),
      ],
      answer: { symbol: 'C', value: 44590, unit: 'N' },
      compute: (g) => requiredDynamicRating(g.P, g.L10h, 'roller', g.n),
    },
    {
      id: 'growth-model',
      title: L('Колко се удължава валът', 'How much the shaft grows'),
      level: 'engineer',
      given: [
        { symbol: 'α', value: 11.5e-6, unit: '1/K' },
        { symbol: 'L', value: 100, unit: 'mm' },
        { symbol: 'ΔT', value: 30, unit: 'K' },
      ],
      steps: [
        L('ΔL = 11,5·10⁻⁶ · 100 · 30 = 0,0345 mm.', 'ΔL = 11.5·10⁻⁶ · 100 · 30 = 0.0345 mm.'),
        L('Изглежда малко, но лагерът има вътрешна хлабина от няколко стотни – две неподвижни опори биха я изяли и биха се стиснали.', 'It looks small, but a bearing has an internal clearance of a few hundredths – two locating supports would eat it up and pinch.'),
      ],
      answer: { symbol: 'ΔL', value: 0.0345, unit: 'mm' },
      compute: (g) => thermalElongation(g['α'], g.L, g['ΔT']),
    },
    {
      id: 'reliability-model',
      title: L('Живот на лагер A при 99 % надеждност', 'Life of bearing A at 99 % reliability'),
      level: 'engineer',
      given: [
        { symbol: 'L10h', value: 31548, unit: 'h' },
        { symbol: 'R', value: 99, unit: '%' },
      ],
      steps: [
        L('a1 = 0,95 · (ln(100/99) / ln(100/90))^(2/3) + 0,05 = 0,95 · 0,0954^(2/3) + 0,05 = 0,248.', 'a1 = 0.95 · (ln(100/99) / ln(100/90))^(2/3) + 0.05 = 0.95 · 0.0954^(2/3) + 0.05 = 0.248.'),
        L('L1h = 0,248 · 31 548 = 7 830 h.', 'L1h = 0.248 · 31,548 = 7,830 h.'),
        L('При 90 % лагерът е над целта 20 000 h, при 99 % – далеч под нея. Надеждността струва скъпо: за 99 % трябва C с 59 % по-голямо.', 'At 90 % the bearing is above the 20,000 h target, at 99 % far below it. Reliability is dear: 99 % needs a C 59 % larger.'),
      ],
      answer: { symbol: 'L1h', value: 7834, unit: 'h' },
      compute: (g) => reliabilityFactor(g.R) * g.L10h,
    },
  ],
  exercises: [
    {
      id: 'axial-20',
      level: 'beginner',
      prompt: L('Косозъбо колело ø50 с β = 20° предава 50 N·m. Каква осова сила дава?', 'A ø50 helical gear with β = 20° passes 50 N·m. What axial force does it give?'),
      given: [
        { symbol: 'T', value: 50, unit: 'N·m' },
        { symbol: 'd', value: 50, unit: 'mm' },
        { symbol: 'β', value: 20, unit: '°' },
      ],
      answer: { symbol: 'Fa', unit: 'N' },
      hint: L('Първо Ft = 2·T/d, после Fa = Ft·tan β.', 'First Ft = 2·T/d, then Fa = Ft·tan β.'),
      explain: L('Ft = 2 · 50 000 / 50 = 2 000 N; Fa = 2 000 · tan 20° = 728 N.', 'Ft = 2 · 50,000 / 50 = 2,000 N; Fa = 2,000 · tan 20° = 728 N.'),
      solve: (g) => toothForces(g.T, g.d, 20, g['β']).Fa,
    },
    {
      id: 'overhang-rb',
      level: 'intermediate',
      prompt: L('Шайба на конзола 50 mm зад лагер B дърпа вала с 2 000 N. Лагерите са през 150 mm. Колко носи лагер B?', 'A pulley 50 mm beyond bearing B pulls the shaft with 2,000 N. The bearings are 150 mm apart. How much does bearing B carry?'),
      given: [
        { symbol: 'F', value: 2000, unit: 'N' },
        { symbol: 'c', value: 50, unit: 'mm' },
        { symbol: 'L', value: 150, unit: 'mm' },
      ],
      answer: { symbol: 'RB', unit: 'N' },
      hint: L('RB = F · (L + c) / L', 'RB = F · (L + c) / L'),
      explain: L('2 000 · 200 / 150 = 2 667 N; лагер A се дърпа на обратно с 667 N.', '2,000 · 200 / 150 = 2,667 N; bearing A is pulled the other way with 667 N.'),
      solve: (g) => overhungPointLoad(g.F, g.c, g.L).RB,
    },
    {
      id: 'life-6205',
      level: 'intermediate',
      prompt: L('Сачмен лагер с C = 14 kN носи P = 1,4 kN при 1 500 min⁻¹. Колко часа живее?', 'A ball bearing with C = 14 kN carries P = 1.4 kN at 1,500 min⁻¹. How many hours does it last?'),
      given: [
        { symbol: 'C', value: 14000, unit: 'N' },
        { symbol: 'P', value: 1400, unit: 'N' },
        { symbol: 'n', value: 1500, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'L10h', unit: 'h' },
      hint: L('L10 = (C/P)³ милиона оборота; L10h = 10⁶ / (60 · n) · L10.', 'L10 = (C/P)³ million revolutions; L10h = 10⁶ / (60 · n) · L10.'),
      explain: L('(14 000 / 1 400)³ = 1 000 милиона; 10⁶ / 90 000 · 1 000 = 11 111 h.', '(14,000 / 1,400)³ = 1,000 million; 10⁶ / 90,000 · 1,000 = 11,111 h.'),
      solve: (g) => bearingL10h(g.C, g.P, 'ball', g.n),
    },
    {
      id: 'rating-motor',
      level: 'engineer',
      prompt: L('Лагер на двигател носи 3 000 N при 1 450 min⁻¹ и трябва да живее 25 000 h. Каква динамична товароносимост трябва на сачмен лагер?', 'A motor bearing carries 3,000 N at 1,450 min⁻¹ and must last 25,000 h. What dynamic load rating does a ball bearing need?'),
      given: [
        { symbol: 'P', value: 3000, unit: 'N' },
        { symbol: 'L10h', value: 25000, unit: 'h' },
        { symbol: 'n', value: 1450, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'C', unit: 'N' },
      hint: L('C = P · (60 · n · L10h / 10⁶)^(1/3)', 'C = P · (60 · n · L10h / 10⁶)^(1/3)'),
      explain: L('60 · 1 450 · 25 000 / 10⁶ = 2 175 милиона; C = 3 000 · 2 175^(1/3) = 38 900 N – лагер от серия 63, например 6308.', '60 · 1,450 · 25,000 / 10⁶ = 2,175 million; C = 3,000 · 2,175^(1/3) = 38,900 N – a 63 series bearing, for example a 6308.'),
      solve: (g) => requiredDynamicRating(g.P, g.L10h, 'ball', g.n),
    },
    {
      id: 'growth-400',
      level: 'engineer',
      prompt: L('Вал с лагери през 400 mm работи с 40 K по-топъл от корпуса. С колко се удължава между лагерите?', 'A shaft with bearings 400 mm apart runs 40 K warmer than its housing. By how much does it grow between the bearings?'),
      given: [
        { symbol: 'α', value: 11.5e-6, unit: '1/K' },
        { symbol: 'L', value: 400, unit: 'mm' },
        { symbol: 'ΔT', value: 40, unit: 'K' },
      ],
      answer: { symbol: 'ΔL', unit: 'mm' },
      hint: L('ΔL = α · L · ΔT', 'ΔL = α · L · ΔT'),
      explain: L('11,5·10⁻⁶ · 400 · 40 = 0,184 mm – много повече от хлабината на един лагер.', '11.5·10⁻⁶ · 400 · 40 = 0.184 mm – far more than the clearance of a bearing.'),
      solve: (g) => thermalElongation(g['α'], g.L, g['ΔT']),
    },
    {
      id: 'reliability-95',
      level: 'engineer',
      prompt: L('Лагер има L10h = 60 000 h. Колко часа ще надживеят 95 % от такива лагери?', 'A bearing has L10h = 60,000 h. How many hours will 95 % of such bearings outlive?'),
      given: [
        { symbol: 'L10h', value: 60000, unit: 'h' },
        { symbol: 'R', value: 95, unit: '%' },
      ],
      answer: { symbol: 'L5h', unit: 'h' },
      hint: L('Ln = a1 · L10, a1 при 95 % ≈ 0,64', 'Ln = a1 · L10, a1 at 95 % ≈ 0.64'),
      explain: L('a1 = 0,64 → L5h ≈ 38 300 h: за лагер B на модела това е над целта.', 'a1 = 0.64 → L5h ≈ 38,300 h: for bearing B of the model that is above the target.'),
      solve: (g) => reliabilityFactor(g.R) * g.L10h,
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Защо търкалящият лагер има малко триене?', 'Why does a rolling bearing have little friction?'),
      options: [L('Сачмите или ролките се търкалят, вместо да се плъзгат', 'The balls or rollers roll instead of sliding'), L('Пръстените са полирани', 'The rings are polished'), L('Грестта е много гъста', 'The grease is very thick')],
      correct: 0,
      explain: L('Търкалянето губи около стотна от товара – плъзгането десет пъти повече.', 'Rolling loses about a hundredth of the load – sliding ten times as much.'),
    },
    {
      level: 'beginner',
      q: L('Кой от двата лагера в модела държи вала по оста?', 'Which of the two bearings of the model holds the shaft along its axis?'),
      options: [L('Сачменият A', 'The ball bearing A'), L('Ролковият B', 'The roller bearing B'), L('И двата', 'Both')],
      correct: 0,
      explain: L('A е неподвижната опора: двата му пръстена са хванати от двете страни. B плава.', 'A is the locating support: both its rings are held on both sides. B floats.'),
    },
    {
      level: 'beginner',
      q: L('Защо под колелото на конзола стои ролков, а не сачмен лагер?', 'Why does a roller, not a ball bearing sit next to the overhung pinion?'),
      options: [L('Ролките се допират по линия и носят повече', 'Rollers touch along a line and carry more'), L('Ролковият лагер е по-евтин', 'The roller bearing is cheaper'), L('Ролковият лагер е по-тих', 'The roller bearing is quieter')],
      correct: 0,
      explain: L('Със същите размери NU 208 има C = 62 kN, 6208 – само 32,5 kN.', 'At the same size the NU 208 has C = 62 kN, the 6208 only 32.5 kN.'),
    },
    {
      level: 'intermediate',
      q: L('Колелото е на конзола зад лагер B. Колко носи B?', 'The pinion is overhung beyond bearing B. How much does B carry?'),
      options: [L('Повече от силата на зъбите', 'More than the tooth force'), L('Половината от нея', 'Half of it'), L('Точно колкото нея', 'Exactly as much')],
      correct: 0,
      explain: L('RB = F·(L + c)/L: при c = 60 и L = 100 това е 1,6·F; лагер A се дърпа на обратно.', 'RB = F·(L + c)/L: with c = 60 and L = 100 that is 1.6·F; bearing A is pulled the other way.'),
    },
    {
      level: 'intermediate',
      q: L('Товарът на сачмен лагер се удвоява. Какво става с живота му?', 'The load on a ball bearing doubles. What happens to its life?'),
      options: [L('Пада осем пъти', 'It drops eightfold'), L('Пада два пъти', 'It halves'), L('Пада четири пъти', 'It drops fourfold')],
      correct: 0,
      explain: L('L10 = (C/P)³: (1/2)³ = 1/8.', 'L10 = (C/P)³: (1/2)³ = 1/8.'),
    },
    {
      level: 'intermediate',
      q: L('Кога осовата сила не променя еквивалентния товар на сачмения лагер?', 'When does the axial force not change the equivalent load of the ball bearing?'),
      options: [L('Когато Fa/Fr ≤ e', 'When Fa/Fr ≤ e'), L('Никога', 'Never'), L('Когато лагерът е плаващ и има Fa', 'When the bearing floats and has Fa')],
      correct: 0,
      explain: L('Под границата e лагерът носи малката осова сила „без пари“: P = Fr.', 'Below the limit e the bearing carries the small axial force “for free”: P = Fr.'),
    },
    {
      level: 'engineer',
      q: L('Къде става плаването при ролков лагер NU?', 'Where does the float happen in an NU roller bearing?'),
      options: [L('Вътре в лагера – вътрешният пръстен се плъзга под ролките', 'Inside the bearing – the inner ring slides under the rollers'), L('Във външния пръстен, който се плъзга в корпуса', 'In the outer ring, which slides in the housing'), L('Във вала, който се плъзга във вътрешния пръстен', 'In the shaft, which slides in the inner ring')],
      correct: 0,
      explain: L('Вътрешният пръстен на NU няма бордове. Затова двата пръстена могат да са със стегнати сглобки.', 'The inner ring of an NU has no lips. That is why both rings can have tight fits.'),
    },
    {
      level: 'engineer',
      q: L('Защо вътрешният пръстен е със стягане (k5), а външният – със свободна сглобка (H7)?', 'Why does the inner ring have an interference fit (k5) and the outer one a clearance fit (H7)?'),
      options: [L('Вътрешният се върти спрямо товара – иначе би се превъртал по вала', 'The inner ring turns relative to the load – otherwise it would creep round the shaft'), L('За да се монтира по-лесно', 'To make fitting easier'), L('Защото външният е по-голям', 'Because the outer one is bigger')],
      correct: 0,
      explain: L('Пръстенът, който обикаля спрямо посоката на товара, трябва да е стегнат; този, на който товарът стои в една точка, може да е хлабав.', 'The ring that runs round relative to the load direction must be tight; the one on which the load stays at one spot may be loose.'),
    },
    {
      level: 'engineer',
      q: L('Какво означава L10 = 30 000 h?', 'What does L10 = 30,000 h mean?'),
      options: [L('90 % от еднаквите лагери изкарват поне толкова', '90 % of identical bearings last at least that long'), L('Всеки лагер изкарва точно толкова', 'Every bearing lasts exactly that long'), L('Лагерът се сменя на 10 % от това време', 'The bearing is replaced at 10 % of that time')],
      correct: 0,
      explain: L('Животът от умора е разпръснат; L10 е 10-процентната граница на отказите.', 'Fatigue life scatters; L10 is the 10 per cent failure point.'),
    },
    {
      level: 'beginner',
      q: L('Моментът расте над номиналния. Кое поддава първо в лагерния възел?', 'The torque grows past the nominal one. What gives way first in the bearing arrangement?'),
      options: [L('Шпонките', 'The keys'), L('Лагер B', 'Bearing B'), L('Зъбът на колелото', 'A tooth of the pinion')],
      correct: 0,
      explain: L('Шпонките се смачкват при около 640 N·m, близо шест пъти номиналния момент – слабото звено е евтиното и лесно сменяемо.', 'The keys crush at about 640 N·m, nearly six times the nominal torque – the weak link is the cheap one that is easy to replace.'),
    },
    {
      level: 'intermediate',
      q: L('Какво става с лагер, чийто статичен товар стигне C0?', 'What happens to a bearing whose static load reaches C0?'),
      options: [L('Търкалящите тела оставят трайни вдлъбнатини в пътищата', 'The rolling elements leave lasting dents in the raceways'), L('Пръстенът се пука на две', 'The ring cracks in two'), L('Нищо – C0 е само за изчисления', 'Nothing – C0 is only for calculations')],
      correct: 0,
      explain: L('При C0 трайната деформация е около 1/10 000 от диаметъра на тялото – лагерът продължава, но шуми и се изронва бързо.', 'At C0 the lasting deformation is about 1/10 000 of the element diameter – the bearing goes on, but it is noisy and flakes fast.'),
    },
    {
      level: 'engineer',
      q: L('Има ли търкалящият лагер трайна якост като вала?', 'Does a rolling bearing have an endurance limit like the shaft?'),
      options: [L('Не – по ISO 281 животът е краен при всеки товар', 'No – after ISO 281 the life is finite at any load'), L('Да – под C лагерът живее вечно', 'Yes – below C the bearing lasts for ever'), L('Да – под C0 лагерът живее вечно', 'Yes – below C0 the bearing lasts for ever')],
      correct: 0,
      explain: L('L10 = (C/P)^p пада по права линия в логаритмичен мащаб без коляно. Валът под трайната си якост издържа вечно – затова се сменят лагерите.', 'L10 = (C/P)^p falls along a straight line on a log scale with no knee. The shaft below its endurance limit lasts for ever – that is why the bearings are replaced.'),
    },
    {
      level: 'engineer',
      q: L('Искаме 99 % от лагерите да изкарат 20 000 h. Колко трябва да е L10h?', 'We want 99 % of the bearings to last 20,000 h. What must L10h be?'),
      options: [L('Около 80 000 h', 'About 80,000 h'), L('22 000 h', '22,000 h'), L('20 000 h', '20,000 h')],
      correct: 0,
      explain: L('a1 = 0,25 при 99 %: L10h = 20 000 / 0,25 ≈ 80 000 h.', 'a1 = 0.25 at 99 %: L10h = 20,000 / 0.25 ≈ 80,000 h.'),
    },
    {
      level: 'intermediate',
      q: L('Валът загрява и се удължава. Какво се плъзга в ролковия лагер NU 208?', 'The shaft warms up and grows. What slides in the NU 208 roller bearing?'),
      options: [L('Вътрешният пръстен под ролките', 'The inner ring under the rollers'), L('Външният пръстен в корпуса', 'The outer ring in the housing'), L('Нищо – лагерът се натоварва осово', 'Nothing – the bearing is loaded axially')],
      correct: 0,
      explain: L('Вътрешният пръстен на NU няма бордове – ролките и външният пръстен стоят, а валът се плъзга с вътрешния пръстен.', 'The inner ring of an NU has no lips – the rollers and the outer ring stay put while the shaft slides with the inner ring.'),
    },
  ],
};
