/**
 * Lesson on splined joints at three levels (docs/education-framework.md), told through a sliding gear on an ISO 14
 * spline 8 × 42 × 48: what a spline is and why it is chosen over a key, the three sizes and their fit, the pressure on
 * the flanks and the length of the hub, shifting with a fork at a standstill, the play, and what goes wrong in
 * service. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { keyBearingPressure, splineBearingPressure, splineShearStress, splineShiftForce, torqueFromPower } from '../../core/engineering';
import { CHAMFER, COLLAR, DEFAULT_CONFIG, DM, GEAR1, GEAR2, GEAR_STEEL, HUB_L, J0, MU_FLANK, P_ALLOW, POWER_KW, RPM, SHAFT_STEEL, SHARE, SPLINE, TOL, TRAVEL, analyse } from './params';
import { failureTorques } from './overload';
import { jointFields } from './stress';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const LOAD = analyse({ ...DEFAULT_CONFIG, mode: 'load' });
const SHORT = analyse({ ...DEFAULT_CONFIG, hubL: 30 });
const LIGHT = analyse({ ...DEFAULT_CONFIG, series: 'light' });
const FAIL = failureTorques(J0);
const M0 = jointFields(J0);
const { N, d, D, B } = SPLINE;
const fitHub = `${N} × ${d} ${TOL.d.hole.name} × ${D} ${TOL.D.hole.name} × ${B} ${TOL.B.hole.name}`;
const deg = (r: number): number => (r * 180) / Math.PI;

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Шлицовото съединение** предава момент от вал на главина през няколко надлъжни зъба – шлици, изработени заедно с вала. Отворът на главината има същите канали.',
        'A **splined joint** passes torque from a shaft to a hub through several teeth along the shaft – splines made in one with it. The bore of the hub has the same grooves.',
      ),
      p(
        `В модела това е плъзгащо се зъбно колело m ${GEAR1.m}, z ${GEAR1.z} от ${GEAR_STEEL.name} на вал ISO 14 – ${N} × ${d} × ${D} от ${SHAFT_STEEL.name}. Вилка го мести с ${TRAVEL} mm: в зацепване с колелото z ${GEAR2.z} или в неутрално.`,
        `In the model it is a sliding spur gear m ${GEAR1.m}, z ${GEAR1.z} of ${GEAR_STEEL.name} on an ISO 14 – ${N} × ${d} × ${D} shaft of ${SHAFT_STEEL.name}. A fork moves it by ${TRAVEL} mm: into mesh with the z ${GEAR2.z} gear or into neutral.`,
        'intermediate',
      ),
      p(
        `Правобочните шлици с вътрешно центриране са по ISO 14 (лека и средна серия); еволвентните – по ISO 4156. Главината на модела е ${fitHub}. Изчисляват се на смачкване на фланговете.`,
        `Straight-sided splines with internal centring are to ISO 14 (light and medium series); involute ones to ISO 4156. The hub of the model is ${fitHub}. They are designed against crushing of the flanks.`,
        'engineer',
      ),
    ],
    purpose: [
      p(
        'Да предаде голям момент и в същото време да остави главината да се плъзга по вала – за скоростни кутии, съединители и телескопични валове.',
        'To pass a large torque and at the same time let the hub slide along the shaft – for gearboxes, clutches and telescopic shafts.',
      ),
      p(
        `Една шпонка в същата главина би носила ${ne(J0.keyP, 0)} MPa; осемте шлица – ${ne(J0.p, 1)} MPa. Затова и плъзгащото се колело е на шлици.`,
        `One key in the same hub would carry ${ne(J0.keyP, 0)} MPa; the eight splines ${ne(J0.p, 1)} MPa. That is why the sliding gear is on splines.`,
        'intermediate',
      ),
    ],
    components: [
      p(
        'Шлицов вал, колело със шлицов отвор и яка с канал, вилка с фиксатор на щанга, челна шайба с винт в края на вала, лагер в стената.',
        'A splined shaft, a gear with a splined bore and a collar with a groove, a fork with a detent on a rail, an end washer with a screw at the end of the shaft, a bearing in the wall.',
      ),
      p(
        `Главината е ${HUB_L} mm. Яката ø${COLLAR.D} има канал ${COLLAR.grooveW} × ø${COLLAR.grooveD} за полупръстена на вилката. Шайбата ограничава хода, фиксаторът – сачма и пружина – държи двете положения.`,
        `The hub is ${HUB_L} mm. The ø${COLLAR.D} collar has a ${COLLAR.grooveW} × ø${COLLAR.grooveD} groove for the half ring of the fork. The washer ends the travel, the detent – a ball and a spring – holds both positions.`,
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Шлиците на вала влизат в каналите на главината. Когато валът се завърти, страните им – фланговете – натискат фланговете на главината и я въртят. По оста нищо не я държи: тя може да се плъзга.',
        'The splines of the shaft fit into the grooves of the hub. When the shaft turns, their sides – the flanks – push on the flanks of the hub and turn it. Nothing holds it along the axis: it can slide.',
      ),
      p(
        `Натискът е p = 2T / (dm·h′·L·z·φ): моментът на средния диаметър dm = ${DM} mm, разделен на носещата площ – височина h′, дължина L, ${N} шлица, от които носят φ = ${SHARE}.`,
        `The pressure is p = 2T / (dm·h′·L·z·φ): the torque at the mean diameter dm = ${DM} mm over the bearing area – height h′, length L, ${N} splines of which φ = ${SHARE} bear.`,
        'intermediate',
      ),
      p(
        'Центрира само единият диаметър – тук малкият d с H7/f7. Големият D има широка хлабина, а ширината B – хлабина за плъзгане. Ако центрират два диаметъра, те се бият.',
        'Only one diameter centres – here the minor d with H7/f7. The major D has a wide clearance and the width B a clearance to slide. If two diameters centred, they would fight.',
        'engineer',
      ),
    ],
    sequence: [
      p(
        'Изходящият вал и неговото колело се поставят първи, после шлицовият вал. Колелото се плъзга по шлиците с ръка, вилката се спуска в канала на яката, щангата минава през стената и вилката. Накрая челната шайба се затяга с винта.',
        'The output shaft and its gear go in first, then the splined shaft. The gear is slid on the splines by hand, the fork is let down into the groove of the collar, the rail goes through the wall and the fork. Last the end washer is tightened with its screw.',
      ),
      p(
        'Колелото не се бие с чук: ако заяжда, шлиците са с мустаци или изкривени от закаляването. Винтът M10 се затяга с 49 N·m и с лепило за резби.',
        'The gear is never hammered on: if it sticks, the splines have burrs or are warped by the hardening. The M10 screw is tightened to 49 N·m with thread-locker.',
        'intermediate',
      ),
    ],
    applications: [
      p(
        'Скоростни кутии на стругове и автомобили, главини на съединители, карданни и телескопични валове, валове на помпи и хидромотори, накрайници на ВОМ на трактори.',
        'Gearboxes of lathes and cars, clutch hubs, propeller and telescopic shafts, the shafts of pumps and hydraulic motors, the PTO stubs of tractors.',
      ),
      p(
        'Правобочни шлици – за плъзгащи се колела в машини; еволвентни – където трябват по-малък луфт и по-здрав вал.',
        'Straight-sided splines – for sliding gears in machines; involute ones – where a smaller play and a stronger shaft are wanted.',
        'intermediate',
      ),
    ],
    advantages: [
      p('Голям момент в малка главина, плъзгане по оста, точно центриране, никакви отделни детайли за изгубване.', 'A large torque in a small hub, sliding along the axis, precise centring, no separate parts to lose.'),
      p(
        'Моментът се дели на много флангове, валът не се отслабва от един дълбок канал, главината не се люлее като на шпонка.',
        'The torque is shared among many flanks, the shaft is not weakened by one deep groove, the hub does not rock as on a key.',
        'intermediate',
      ),
    ],
    disadvantages: [
      p('По-скъпа изработка – фреза за вала, протяжка за главината, калибри за проверка.', 'Dearer to make – a hob for the shaft, a broach for the hub, gauges to check them.'),
      p(
        `Хлабината по B дава луфт: колелото се завърта с до ${ne(deg(J0.play.max), 2)}° на вала – ${ne(J0.backlashAdd.max, 2)} mm повече луфт на зъбите. Под товар не може да се превключва.`,
        `The clearance at B leaves play: the gear turns by up to ${ne(deg(J0.play.max), 2)}° on the shaft – ${ne(J0.backlashAdd.max, 2)} mm more backlash at the teeth. It cannot be shifted under load.`,
        'engineer',
      ),
    ],
    failures: [
      p(
        '**Смачкани и износени флангове**: колелото започва да тропа при реверс. **Заяждане** – колелото не се плъзга, вилката се огъва.',
        '**Crushed and worn flanks**: the gear starts to knock on reversing. **Sticking** – the gear will not slide and the fork bends.',
      ),
      p(
        'Фретинг по фланговете на неподвижна главина: микроприплъзване под вибрации изяжда повърхността с ръждив прах. При плъзгаща се – износване от плъзгане под натиск.',
        'Fretting on the flanks of a fixed hub: a micro-slip under vibration eats the surface with a rusty powder. On a sliding one – wear from sliding under pressure.',
        'intermediate',
      ),
      p(
        `Превключено под товар, триенето иска ${ne(J0.shiftForce / 1000, 1)} kN на вилката, а позволеният натиск пада на ${P_ALLOW.load.p} MPa: сигурността става ${ne(LOAD.S, 2)}. Зъбите на колелата се удрят с челата и се отчупват.`,
        `Shifted under load, the friction asks ${ne(J0.shiftForce / 1000, 1)} kN of the fork and the allowable pressure falls to ${P_ALLOW.load.p} MPa: the safety becomes ${ne(LOAD.S, 2)}. The gear teeth strike face on and chip.`,
        'engineer',
      ),
    ],
    diagnostics: [
      p(
        'Колелото се завърта с ръка напред-назад на спрял вал: ясно усетен удар значи износени флангове. Плъзга се по целия ход: не бива да заяжда.',
        'The gear is turned back and forth by hand on the stopped shaft: a clear knock means worn flanks. It is slid over the whole travel: it must not stick.',
      ),
      p(
        'Шлиците се проверяват с калибри – комплексен „минава“ и поелементни „не минава“. Лъскави ивици само в единия край на фланговете значат изкривен вал или главина.',
        'The splines are checked with gauges – a GO composite one and NOT GO ones element by element. Bright marks only at one end of the flanks mean a bent shaft or hub.',
        'intermediate',
      ),
    ],
    maintenance: [
      p(
        'Шлиците се мажат с маслото на кутията – сухи, се износват бързо. Нивото на маслото се пази.',
        'The splines are oiled by the gearbox oil – dry, they wear fast. The oil level is kept up.',
      ),
      p(
        'Износеното колело се сменя заедно с вала, ако и неговите флангове са стъпаловидни. Фиксаторът и вилката се проверяват за износване на пластините.',
        'A worn gear is changed together with the shaft if its flanks are stepped too. The detent and the fork are checked for wear of the pads.',
        'intermediate',
      ),
    ],
  },
  formulas: [
    {
      id: 'power',
      name: L('Момент от мощност', 'Torque from power'),
      expression: 'T = 9549 · P / n',
      symbols: [
        { symbol: 'P', meaning: L('мощност', 'power'), unit: 'kW' },
        { symbol: 'n', meaning: L('обороти', 'speed'), unit: 'min⁻¹' },
      ],
      level: 'beginner',
    },
    {
      id: 'mean',
      name: L('Среден диаметър и носеща височина', 'Mean diameter and bearing height'),
      expression: 'dm = (D + d) / 2,  h′ = (D − d) / 2 − 2c',
      symbols: [
        { symbol: 'd, D', meaning: L('малък и голям диаметър на шлиците', 'minor and major diameter of the spline'), unit: 'mm' },
        { symbol: 'c', meaning: L('фаска на шлиците', 'chamfer of the splines'), unit: 'mm' },
      ],
      level: 'beginner',
      source: 'ISO 14',
    },
    {
      id: 'pressure',
      name: L('Натиск по фланговете', 'Pressure on the flanks'),
      expression: 'p = 2T / (dm · h′ · L · z · φ) ≤ p_позв.',
      symbols: [
        { symbol: 'L', meaning: L('дължина на главината', 'length of the hub'), unit: 'mm' },
        { symbol: 'z', meaning: L('брой шлици', 'number of splines'), unit: '–' },
        { symbol: 'φ', meaning: L('дял на носещите шлици (≈ 0,75)', 'share of the splines that bear (≈ 0.75)'), unit: '–' },
      ],
      level: 'intermediate',
    },
    {
      id: 'shear',
      name: L('Срязване на шлиците', 'Shear of the splines'),
      expression: 'τ = 2T / (dm · B · L · z · φ)',
      symbols: [{ symbol: 'B', meaning: L('ширина на шлица', 'width of the spline'), unit: 'mm' }],
      level: 'intermediate',
    },
    {
      id: 'shift',
      name: L('Сила за превключване под товар', 'Force to shift under load'),
      expression: 'F = μ · 2T / dm',
      symbols: [{ symbol: 'μ', meaning: L('триене по намаслените флангове', 'friction on the oiled flanks'), unit: '–' }],
      level: 'engineer',
    },
    {
      id: 'play',
      name: L('Луфт от хлабината по B', 'Play from the clearance at B'),
      expression: 'Δφ = s_B / (dm / 2),  Δj = s_B · d₁ / dm',
      symbols: [
        { symbol: 's_B', meaning: L('хлабина по ширината B', 'clearance at the width B'), unit: 'mm' },
        { symbol: 'd₁', meaning: L('делителен диаметър на колелото', 'pitch diameter of the gear'), unit: 'mm' },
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
        { symbol: 'P', value: POWER_KW, unit: 'kW' },
        { symbol: 'n', value: RPM, unit: 'min⁻¹' },
      ],
      steps: [L('T = 9549 · 11 / 250 = 420 N·m.', 'T = 9549 · 11 / 250 = 420 N·m.')],
      answer: { symbol: 'T', value: 420.17, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'pressure-model',
      title: L('Натиск по фланговете', 'Pressure on the flanks'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'd', value: d, unit: 'mm' },
        { symbol: 'D', value: D, unit: 'mm' },
        { symbol: 'L', value: HUB_L, unit: 'mm' },
        { symbol: 'z', value: N, unit: '–' },
        { symbol: 'c', value: CHAMFER, unit: 'mm' },
      ],
      steps: [
        L('dm = (48 + 42)/2 = 45 mm; h′ = 3 − 2 · 0,4 = 2,2 mm.', 'dm = (48 + 42)/2 = 45 mm; h′ = 3 − 2 · 0.4 = 2.2 mm.'),
        L('p = 2 · 420 170 / (45 · 2,2 · 54 · 8 · 0,75) = 840 340 / 32 076 = 26,2 MPa ≤ 40.', 'p = 2 · 420 170 / (45 · 2.2 · 54 · 8 · 0.75) = 840 340 / 32 076 = 26.2 MPa ≤ 40.'),
      ],
      answer: { symbol: 'p', value: 26.2, unit: 'MPa' },
      compute: (g) => splineBearingPressure(g.T, g.d, g.D, g.L, g.z, g.c, SHARE),
    },
    {
      id: 'length-model',
      title: L('Колко дълга трябва да е главината', 'How long the hub must be'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'p_позв.', value: P_ALLOW.idle.p, unit: 'MPa' },
      ],
      steps: [
        L('L = 2T / (dm · h′ · z · φ · p_позв.) = 840 340 / (45 · 2,2 · 8 · 0,75 · 40).', 'L = 2T / (dm · h′ · z · φ · p_allowed) = 840 340 / (45 · 2.2 · 8 · 0.75 · 40).'),
        L('L = 840 340 / 23 760 = 35,4 mm. Главината е 54 mm – с резерв.', 'L = 840 340 / 23 760 = 35.4 mm. The hub is 54 mm – with a margin.'),
      ],
      answer: { symbol: 'L', value: 35.37, unit: 'mm' },
      compute: (g) => splineBearingPressure(g.T, d, D, 1, N, CHAMFER, SHARE) / g['p_позв.'],
    },
    {
      id: 'shear-model',
      title: L('Срязване в основата на шлиците', 'Shear at the root of the splines'),
      level: 'intermediate',
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'B', value: B, unit: 'mm' },
        { symbol: 'L', value: HUB_L, unit: 'mm' },
      ],
      steps: [L('τ = 840 340 / (45 · 8 · 54 · 8 · 0,75) = 840 340 / 116 640 = 7,2 MPa – нищожно.', 'τ = 840 340 / (45 · 8 · 54 · 8 · 0.75) = 840 340 / 116 640 = 7.2 MPa – next to nothing.')],
      answer: { symbol: 'τ', value: 7.205, unit: 'MPa' },
      compute: (g) => splineShearStress(g.T, d, D, g.B, g.L, N, SHARE),
    },
    {
      id: 'shift-model',
      title: L('Сила на вилката под товар', 'The fork force under load'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'μ', value: MU_FLANK, unit: '–' },
      ],
      steps: [
        L('Сила на фланговете: 2T / dm = 840 340 / 45 = 18 674 N.', 'Force on the flanks: 2T / dm = 840 340 / 45 = 18 674 N.'),
        L('F = 0,12 · 18 674 = 2241 N – колкото тежат 230 kg.', 'F = 0.12 · 18 674 = 2241 N – the weight of 230 kg.'),
      ],
      answer: { symbol: 'F', value: 2.241, unit: 'kN' },
      compute: (g) => splineShiftForce(g.T, d, D, g['μ']) / 1000,
    },
    {
      id: 'key-model',
      title: L('Ако беше една шпонка', 'If it were one key'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'h', value: J0.key.h, unit: 'mm' },
        { symbol: 't₁', value: J0.key.t1, unit: 'mm' },
        { symbol: 'l', value: HUB_L - J0.key.b, unit: 'mm' },
      ],
      steps: [L('p = 2 · 420 170 / (42 · (8 − 5) · 42) = 840 340 / 5292 = 159 MPa – шест пъти повече.', 'p = 2 · 420 170 / (42 · (8 − 5) · 42) = 840 340 / 5292 = 159 MPa – six times as much.')],
      answer: { symbol: 'p', value: 158.8, unit: 'MPa' },
      compute: (g) => keyBearingPressure(g.T, d, g.h, g['t₁'], g.l),
    },
    {
      id: 'backlash-model',
      title: L('Луфт, който добавят шлиците', 'The backlash the spline adds'),
      level: 'engineer',
      given: [
        { symbol: 's_B', value: J0.clearance.B.max, unit: 'µm' },
        { symbol: 'd₁', value: GEAR1.d, unit: 'mm' },
      ],
      steps: [
        L('Най-голямата хлабина: H11 +90 − d10 (−98) = 188 µm на dm/2 = 22,5 mm: 0,0084 rad = 0,48°.', 'The largest clearance: H11 +90 − d10 (−98) = 188 µm at dm/2 = 22.5 mm: 0.0084 rad = 0.48°.'),
        L('На делителния кръг: 0,188 · 120 / 45 = 0,50 mm.', 'On the pitch circle: 0.188 · 120 / 45 = 0.50 mm.'),
      ],
      answer: { symbol: 'Δj', value: 0.501, unit: 'mm' },
      compute: (g) => (g.s_B / 1000) * (g['d₁'] / DM),
    },
  ],
  exercises: [
    {
      id: 'clearance-d',
      level: 'beginner',
      prompt: L('Каква е най-голямата хлабина на d 42 H7/f7 (отвор 0…+25, вал −50…−25 µm)?', 'What is the largest clearance of d 42 H7/f7 (bore 0…+25, shaft −50…−25 µm)?'),
      given: [
        { symbol: 'ES', value: TOL.d.hole.upper, unit: 'µm' },
        { symbol: 'ei', value: TOL.d.shaft.lower, unit: 'µm' },
      ],
      answer: { symbol: 's_макс', unit: 'µm' },
      hint: L('s_макс = ES − ei', 's_max = ES − ei'),
      explain: L('25 − (−50) = 75 µm. Най-малката: 0 − (−25) = 25 µm – колелото никога не е стегнато.', '25 − (−50) = 75 µm. The smallest: 0 − (−25) = 25 µm – the gear is never tight.'),
      solve: (g) => g.ES - g.ei,
    },
    {
      id: 'torque-15',
      level: 'beginner',
      prompt: L('Какъв момент предава вал на 15 kW при 1000 min⁻¹?', 'What torque does a shaft pass at 15 kW and 1000 min⁻¹?'),
      given: [
        { symbol: 'P', value: 15, unit: 'kW' },
        { symbol: 'n', value: 1000, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'T', unit: 'N·m' },
      hint: L('T = 9549 · P / n', 'T = 9549 · P / n'),
      explain: L('9549 · 15 / 1000 = 143 N·m.', '9549 · 15 / 1000 = 143 N·m.'),
      solve: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'pressure-light',
      level: 'intermediate',
      prompt: L('Лека серия 8 × 36 × 40, главина 50 mm, фаска 0,3, момент 300 N·m. Какъв е натискът по фланговете (φ = 0,75)?', 'Light series 8 × 36 × 40, a 50 mm hub, 0.3 chamfers, a torque of 300 N·m. What is the flank pressure (φ = 0.75)?'),
      given: [
        { symbol: 'T', value: 300, unit: 'N·m' },
        { symbol: 'd', value: 36, unit: 'mm' },
        { symbol: 'D', value: 40, unit: 'mm' },
        { symbol: 'L', value: 50, unit: 'mm' },
      ],
      answer: { symbol: 'p', unit: 'MPa' },
      hint: L('dm = 38, h′ = 2 − 0,6 = 1,4; p = 2T / (dm·h′·L·z·φ)', 'dm = 38, h′ = 2 − 0.6 = 1.4; p = 2T / (dm·h′·L·z·φ)'),
      explain: L('600 000 / (38 · 1,4 · 50 · 8 · 0,75) = 600 000 / 15 960 = 37,6 MPa – на ръба за превключване на спряло.', '600 000 / (38 · 1.4 · 50 · 8 · 0.75) = 600 000 / 15 960 = 37.6 MPa – at the limit for shifting stopped.'),
      solve: (g) => splineBearingPressure(g.T, g.d, g.D, g.L, 8, 0.3, 0.75),
    },
    {
      id: 'length-load',
      level: 'intermediate',
      prompt: L(`Колко дълга трябва да е главината на модела, за да се превключва под товар (p_позв. = ${P_ALLOW.load.p} MPa)?`, `How long would the hub of the model have to be to shift under load (p_allowed = ${P_ALLOW.load.p} MPa)?`),
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'p_позв.', value: P_ALLOW.load.p, unit: 'MPa' },
      ],
      answer: { symbol: 'L', unit: 'mm' },
      hint: L('L = 2T / (dm · h′ · z · φ · p_позв.)', 'L = 2T / (dm · h′ · z · φ · p_allowed)'),
      explain: L(`840 340 / (45 · 2,2 · 8 · 0,75 · 10) = ${nb(LOAD.Lneeded, 0)} mm – над три пъти диаметъра: не става.`, `840 340 / (45 · 2.2 · 8 · 0.75 · 10) = ${ne(LOAD.Lneeded, 0)} mm – over three times the diameter: it will not do.`),
      solve: (g) => splineBearingPressure(g.T, d, D, 1, N, CHAMFER, SHARE) / g['p_позв.'],
    },
    {
      id: 'shift-mu',
      level: 'engineer',
      prompt: L('Каква сила иска вилката под товар, ако шлиците са сухи (μ = 0,2)?', 'What force does the fork need under load if the splines are dry (μ = 0.2)?'),
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'μ', value: 0.2, unit: '–' },
      ],
      answer: { symbol: 'F', unit: 'N' },
      hint: L('F = μ · 2T / dm', 'F = μ · 2T / dm'),
      explain: L('0,2 · 840 340 / 45 = 3735 N – и сухите флангове се задират.', '0.2 · 840 340 / 45 = 3735 N – and the dry flanks gall.'),
      solve: (g) => splineShiftForce(g.T, d, D, g['μ']),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Защо колелото на модела е на шлици, а не на шпонка?', 'Why is the gear of the model on splines and not on a key?'),
      options: [
        L('Трябва да се плъзга по вала, а осем шлица носят много повече от една шпонка', 'It has to slide along the shaft, and eight splines carry far more than one key'),
        L('Шлиците са по-евтини', 'Splines are cheaper'),
        L('Шпонката не предава момент', 'A key does not pass torque'),
      ],
      correct: 0,
      explain: L(`Една шпонка би носила ${nb(J0.keyP, 0)} MPa, шлиците – ${nb(J0.p, 1)} MPa. А по дълга шпонка колелото би се люляло и износвало.`, `One key would carry ${ne(J0.keyP, 0)} MPa, the spline ${ne(J0.p, 1)} MPa. And on a long key the gear would rock and wear.`),
    },
    {
      level: 'beginner',
      q: L('Кога се превключва колелото с вилката?', 'When is the gear shifted with the fork?'),
      options: [L('Само на спрял вал', 'Only with the shaft stopped'), L('По всяко време', 'At any time'), L('Само при пълни обороти', 'Only at full speed')],
      correct: 0,
      explain: L(`На спрял вал фланговете не са натиснати и колелото се мести с ръка; под товар вилката би трябвало да бута с ${nb(J0.shiftForce / 1000, 1)} kN.`, `With the shaft stopped the flanks are not pressed and the gear moves by hand; under load the fork would have to push with ${ne(J0.shiftForce / 1000, 1)} kN.`),
    },
    {
      level: 'beginner',
      q: L(`Какво значи надписът „ISO 14 – ${N} × ${d} × ${D}“?`, `What does the mark “ISO 14 – ${N} × ${d} × ${D}” mean?`),
      options: [
        L(`${N} шлица, малък диаметър ${d}, голям ${D} mm`, `${N} splines, minor diameter ${d}, major ${D} mm`),
        L(`${N} mm ширина, ${d} mm дължина, ${D} mm главина`, `${N} mm width, ${d} mm length, a ${D} mm hub`),
        L(`модул ${N}, ${d} зъба, ${D} mm`, `module ${N}, ${d} teeth, ${D} mm`),
      ],
      correct: 0,
      explain: L(`Брой × d × D; ширината B = ${B} mm следва от таблицата на средната серия.`, `Number × d × D; the width B = ${B} mm follows from the table of the medium series.`),
    },
    {
      level: 'intermediate',
      q: L('По кой диаметър центрира този шлицов отвор?', 'On which diameter does this splined bore centre?'),
      options: [
        L(`По малкия d ${d}: H7/f7, хлабина ${J0.clearance.d.min} … ${J0.clearance.d.max} µm`, `On the minor d ${d}: H7/f7, a clearance of ${J0.clearance.d.min} … ${J0.clearance.d.max} µm`),
        L(`По големия D ${D}`, `On the major D ${D}`),
        L('По фланговете B', 'On the flanks B'),
      ],
      correct: 0,
      explain: L(`D има ${J0.clearance.D.min} … ${J0.clearance.D.max} µm хлабина – там не се допират. d се шлифова след закаляването.`, `D has ${J0.clearance.D.min} … ${J0.clearance.D.max} µm of clearance – they do not touch there. d is ground after hardening.`),
    },
    {
      level: 'intermediate',
      q: L(`Главината се скъсява от ${HUB_L} на 30 mm. Какво става с натиска?`, `The hub is shortened from ${HUB_L} to 30 mm. What happens to the pressure?`),
      options: [
        L(`Расте на ${nb(SHORT.p, 1)} MPa – над позволените ${P_ALLOW.idle.p} на спряло`, `It rises to ${ne(SHORT.p, 1)} MPa – above the ${P_ALLOW.idle.p} allowed stopped`),
        L('Не се променя', 'It does not change'),
        L(`Пада на ${nb((J0.p * 30) / HUB_L, 1)} MPa`, `It falls to ${ne((J0.p * 30) / HUB_L, 1)} MPa`),
      ],
      correct: 0,
      explain: L(`p·L е постоянно: ${nb(J0.p, 1)} · ${HUB_L} / 30 = ${nb(SHORT.p, 1)} MPa. Сигурността пада на ${nb(SHORT.S, 2)}: под ${nb(J0.Lneeded, 0)} mm главината не стига.`, `p·L is constant: ${ne(J0.p, 1)} · ${HUB_L} / 30 = ${ne(SHORT.p, 1)} MPa. The safety falls to ${ne(SHORT.S, 2)}: below ${ne(J0.Lneeded, 0)} mm the hub is not enough.`),
    },
    {
      level: 'intermediate',
      q: L('Как се разрушават обикновено шлиците?', 'How do splines usually fail?'),
      options: [L('Фланговете се смачкват и износват', 'The flanks are crushed and worn'), L('Срязват се в основата', 'They shear off at the root'), L('Валът се пука по канала', 'The shaft cracks along the groove')],
      correct: 0,
      explain: L(`Срязването е само ${nb(J0.tau, 1)} MPa срещу натиск ${nb(J0.p, 1)} MPa – смачкването решава размера.`, `The shear is only ${ne(J0.tau, 1)} MPa against a pressure of ${ne(J0.p, 1)} MPa – crushing decides the size.`),
    },
    {
      level: 'engineer',
      q: L('Защо ширината B на закалена главина е H11, а не H9?', 'Why is the width B of a hardened hub H11 and not H9?'),
      options: [
        L('Протегля се мека и закаляването я изкривява; след това се шлифова само d', 'It is broached soft and the hardening distorts it; afterwards only d is ground'),
        L('За да се центрира по B', 'So that it centres on B'),
        L('За по-малък луфт', 'For a smaller play'),
      ],
      correct: 0,
      explain: L(`ISO 14 дава H9 за незакалена главина и H11 за закалена след протеглянето. Цената е луфтът: до ${nb(J0.backlashAdd.max, 2)} mm на зъбите.`, `ISO 14 gives H9 for a hub not hardened and H11 for one hardened after broaching. The price is the play: up to ${ne(J0.backlashAdd.max, 2)} mm at the teeth.`),
    },
    {
      level: 'engineer',
      q: L('Колелото трябва да се превключва под товар. Какво е правилното решение?', 'The gear has to be shifted under load. What is the right answer?'),
      options: [
        L('Не плъзгащо се колело, а постоянно зацепени колела със зъбен съединител или синхронизатор', 'Not a sliding gear but gears always in mesh with a dog clutch or a synchroniser'),
        L(`По-дълга главина – ${nb(LOAD.Lneeded, 0)} mm`, `A longer hub – ${ne(LOAD.Lneeded, 0)} mm`),
        L('По-силна вилка', 'A stronger fork'),
      ],
      correct: 0,
      explain: L(
        `За ${P_ALLOW.load.p} MPa главината би трябвало да е ${nb(LOAD.Lneeded, 0)} mm, а вилката да бута ${nb(J0.shiftForce / 1000, 1)} kN; и пак зъбите на колелата биха се удряли. Затова автомобилните кутии държат колелата зацепени.`,
        `For ${P_ALLOW.load.p} MPa the hub would have to be ${ne(LOAD.Lneeded, 0)} mm and the fork push ${ne(J0.shiftForce / 1000, 1)} kN; and still the gear teeth would strike. That is why car gearboxes keep their gears in mesh.`,
      ),
    },
    {
      level: 'engineer',
      q: L(`Колко добавя хлабината по B към луфта на зъбите при ø${GEAR1.d}?`, `How much does the clearance at B add to the backlash at the ø${GEAR1.d} teeth?`),
      options: [
        L(`${nb(J0.backlashAdd.min, 2)} … ${nb(J0.backlashAdd.max, 2)} mm`, `${ne(J0.backlashAdd.min, 2)} … ${ne(J0.backlashAdd.max, 2)} mm`),
        L(`${nb(J0.clearance.B.min / 1000, 2)} … ${nb(J0.clearance.B.max / 1000, 2)} mm`, `${ne(J0.clearance.B.min / 1000, 2)} … ${ne(J0.clearance.B.max / 1000, 2)} mm`),
        L('Нищо – шлиците са без луфт', 'Nothing – a spline has no play'),
      ],
      correct: 0,
      explain: L(`Хлабината ${J0.clearance.B.min} … ${J0.clearance.B.max} µm е на dm/2 = ${nb(DM / 2, 1)} mm; на делителния кръг се умножава с ${GEAR1.d}/${DM} = ${nb(GEAR1.d / DM, 2)}.`, `The ${J0.clearance.B.min} … ${J0.clearance.B.max} µm clearance is at dm/2 = ${ne(DM / 2, 1)} mm; at the pitch circle it is multiplied by ${GEAR1.d}/${DM} = ${ne(GEAR1.d / DM, 2)}.`),
    },
    {
      level: 'beginner',
      q: L('Работната машина се заклинва и моментът расте. Какво поддава първо?', 'The driven machine jams and the torque climbs. What gives way first?'),
      options: [
        L('Фланговете на шлиците започват да се износват', 'The flanks of the spline start to wear'),
        L('Шлиците се срязват', 'The splines shear off'),
        L('Валът се пречупва', 'The shaft snaps'),
      ],
      correct: 0,
      explain: L(
        `Над ${nb(FAIL.idle, 0)} N·m натискът е над позволения за превключване; зъб на колелото се чупи чак при ${nb(FAIL.tooth, 0)}, валът се провлича при ${nb(FAIL.shaft, 0)} N·m.`,
        `Past ${ne(FAIL.idle, 0)} N·m the pressure is over what is allowed for shifting; a gear tooth breaks only at ${ne(FAIL.tooth, 0)} and the shaft yields at ${ne(FAIL.shaft, 0)} N·m.`,
      ),
    },
    {
      level: 'beginner',
      q: L('В неутрално валът се върти, а изходящият вал стои. Защо?', 'In neutral the shaft turns and the output shaft stands. Why?'),
      options: [
        L('Зъбите на плъзгащото се колело са встрани от насрещното', 'The teeth of the sliding gear are beside its mate'),
        L('Шлиците се превъртат в главината', 'The spline slips in the hub'),
        L('Вилката спира колелото', 'The fork stops the gear'),
      ],
      correct: 0,
      explain: L(`Вилката е преместила колелото ${TRAVEL} mm: то се върти с вала, но не докосва насрещното.`, `The fork has moved the gear ${TRAVEL} mm: it turns with the shaft but does not touch its mate.`),
    },
    {
      level: 'intermediate',
      q: L('При връщане в зацепване колелото се завърта леко. Защо?', 'Coming back into mesh the gear turns a little. Why?'),
      options: [
        L('Зъбите му стъпват върху зъбите на насрещното и фаските го водят към междините', 'Its teeth land on the mate’s teeth and the chamfers lead it into the gaps'),
        L('Хлабината по B е твърде голяма', 'The clearance at B is too large'),
        L('Вилката го завърта', 'The fork turns it'),
      ],
      correct: 0,
      explain: L(
        'В неутрално колелото се е въртяло, а насрещното е стояло – зъбите вече не са срещу междините. Затова зъбите на плъзгащите се колела имат фаски от страната на влизане.',
        'In neutral the gear has turned while its mate stood – the teeth are no longer opposite the gaps. That is why the teeth of sliding gears are chamfered on the side they come in from.',
      ),
    },
    {
      level: 'intermediate',
      q: L('Стига ли леката серия 8 × 42 × 46 за превключване на спрял вал?', 'Is the light series 8 × 42 × 46 enough for shifting with the shaft stopped?'),
      options: [
        L(`Не: натискът става ${nb(LIGHT.p, 1)} MPa – над ${P_ALLOW.idle.p}`, `No: the pressure becomes ${ne(LIGHT.p, 1)} MPa – over ${P_ALLOW.idle.p}`),
        L('Да – валът е същият', 'Yes – the shaft is the same'),
        L('Да – зъбите са същите на брой', 'Yes – there are as many teeth'),
      ],
      correct: 0,
      explain: L(
        `Зъбите са с 1 mm по-ниски: носещата височина пада от ${nb(J0.h, 1)} на ${nb(LIGHT.h, 1)} mm и натискът расте с ${nb(100 * (LIGHT.p / J0.p - 1), 0)} %.`,
        `The teeth are 1 mm lower: the bearing height falls from ${ne(J0.h, 1)} to ${ne(LIGHT.h, 1)} mm and the pressure grows by ${ne(100 * (LIGHT.p / J0.p - 1), 0)} %.`,
      ),
    },
    {
      level: 'engineer',
      q: L('Защо двойно по-дълга главина не сваля върховия натиск наполовина?', 'Why does a hub twice as long not halve the peak pressure?'),
      options: [
        L('Валът се усуква по нея и натискът се събира в края откъм задвижването', 'The shaft twists along it and the pressure gathers at the drive end'),
        L('Защото шлиците се срязват', 'Because the splines shear'),
        L('Защото φ расте до 1', 'Because φ grows to 1'),
      ],
      correct: 0,
      explain: L(
        `При L ${HUB_L} краят носи ${nb(M0.K, 2)}·p; коефициентът K = 1 + 0,25·L / d расте с дължината, затова над около 1,5·D допълнителната дължина почти не носи.`,
        `With L ${HUB_L} the end carries ${ne(M0.K, 2)}·p; the factor K = 1 + 0.25·L / d grows with the length, so beyond about 1.5·D the extra length hardly carries.`,
      ),
    },
    {
      level: 'engineer',
      q: L('Къде валът на модела е натоварен най-много?', 'Where is the shaft of the model worked hardest?'),
      options: [
        L(`На шийката ø40 при лагера – ${nb(M0.surface(-10), 0)} MPa`, `On the ø40 journal at the bearing – ${ne(M0.surface(-10), 0)} MPa`),
        L('В шлиците под главината', 'In the splines under the hub'),
        L('В края при челната шайба', 'At the end by the washer'),
      ],
      correct: 0,
      explain: L(
        `Там е целият момент (τ ${nb(M0.torsion(-10), 1)} MPa) и най-голямото огъване от силата в зъбите, на по-малък диаметър. Под главината моментът постепенно минава в колелото.`,
        `The whole torque is there (τ ${ne(M0.torsion(-10), 1)} MPa) and the largest bending from the tooth force, on a smaller diameter. Under the hub the torque passes into the gear bit by bit.`,
      ),
    },
  ],
};
