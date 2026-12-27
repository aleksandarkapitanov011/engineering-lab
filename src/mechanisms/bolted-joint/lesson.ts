/**
 * Lesson on bolts and threads at three levels (docs/education-framework.md): what a threaded joint is, the metric
 * thread, property classes, preload and tightening torque, the joint diagram and self-locking. Every worked problem
 * is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  boltedJointForces,
  preloadFromYield,
  stressArea,
  tighteningTorque,
  tighteningTorqueVdi,
  threadFatigueLimit,
  wohlerLife,
} from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        'Болтовото съединение държи две или повече части заедно с болт и гайка. То е **разглобяемо**: развиваш гайката и частите се разделят, без нещо да се чупи.',
        'A bolted joint holds two or more parts together with a bolt and a nut. It can be **taken apart**: undo the nut and the parts come apart, with nothing broken.',
      ),
      p(
        'Резбата е винтова линия, навита около цилиндър. Метричната резба ISO има триъгълен профил с ъгъл **60°** и се означава с M и диаметъра: M10 – номинален диаметър 10 mm.',
        'A thread is a helix wound round a cylinder. The ISO metric thread has a triangular profile with a **60°** angle and is written M plus the diameter: M10 – nominal diameter 10 mm.',
      ),
      p(
        'Пълното означение на болта в модела е „Болт ISO 4014 – M10 × 50 – 8.8“: стандарт, резба, дължина под главата и клас на якост.',
        'The full designation of the bolt in the model is “Bolt ISO 4014 – M10 × 50 – 8.8”: the standard, the thread, the length under the head and the property class.',
        'intermediate',
      ),
    ],
    purpose: [
      p(
        'Да стегне частите с голяма сила, така че те да работят като едно цяло: да не се разделят и да не се плъзгат една спрямо друга.',
        'To clamp the parts with a large force so that they act as one: they neither separate nor slide on each other.',
      ),
      p(
        'Напречните сили се предават от **триенето между плочите**, а не от натиск на болта в стената на отвора – затова отворът е по-голям от болта.',
        'Shear forces are carried by the **friction between the plates**, not by the bolt bearing on the side of the hole – that is why the hole is larger than the bolt.',
        'intermediate',
      ),
    ],
    components: [
      p(
        'Болт с шестостенна глава, гайка, две шайби и стегнатите части (тук – две стоманени плочи с отвори ø11).',
        'A hexagon head bolt, a nut, two washers and the clamped parts (here two steel plates with ø11 holes).',
      ),
      p(
        'При болта ISO 4014 резбата е само в долната част (b = 2·d + 6 = 26 mm); гладкото стебло е по-здраво и по-точно в съединението.',
        'On an ISO 4014 bolt only the lower part is threaded (b = 2·d + 6 = 26 mm); the plain shank is stronger and more precise inside the joint.',
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Когато завиваш гайката, резбата я придвижва към главата с една стъпка P на всеки оборот. Щом гайката опре, по-нататъшното завъртане **разтяга болта** – той опъва и стяга плочите като пружина.',
        'As you turn the nut, the thread moves it towards the head by one pitch P every turn. Once it bears, turning it further **stretches the bolt** – it pulls the plates together like a spring.',
      ),
      p(
        'Около 90 % от момента на ключа се губи в триене (в резбата и под гайката), затова при еднакъв момент силата зависи силно от смазването.',
        'About 90 % of the spanner’s torque is lost to friction (in the thread and under the nut), so for the same torque the force depends strongly on lubrication.',
        'intermediate',
      ),
      p(
        'Болтът и плочите са две пружини в последователност по отношение на затягането и успоредно по отношение на външна сила. Външната сила FA се разделя: Φ·FA към болта, (1 − Φ)·FA отпуска плочите. При твърди плочи Φ е малко (тук ≈ 0,09).',
        'Bolt and plates are two springs: in series for the tightening, in parallel for an external load. The external force FA splits: Φ·FA goes into the bolt, (1 − Φ)·FA unloads the plates. With stiff plates Φ is small (here ≈ 0.09).',
        'engineer',
      ),
    ],
    sequence: [
      p(
        'Подреди частите, вкарай болта с шайба, сложи шайбата и гайката отдолу, завий на ръка и затегни с динамометричен ключ до зададения момент.',
        'Line the parts up, put the bolt in with its washer, add the washer and the nut from below, run the nut down by hand and tighten it with a torque wrench to the set torque.',
      ),
      p(
        'При много болтове (фланец) се затяга на кръст на два-три кръга – 30 %, 70 %, 100 % от момента – за да легне фланецът равномерно.',
        'With many bolts (a flange) tighten crosswise in two or three rounds – 30 %, 70 %, 100 % of the torque – so that the flange beds down evenly.',
        'intermediate',
      ),
    ],
    applications: [
      p(
        'Фланци на тръби и съдове, капаци на редуктори, рами на машини, колела на автомобили, стоманени конструкции.',
        'Pipe and vessel flanges, gearbox covers, machine frames, car wheels, steel structures.',
      ),
      p(
        'Отговорните съединения (глави на цилиндри, мотовилки) се затягат по ъгъл или до провлачване, за да се намали разсейването на силата.',
        'Critical joints (cylinder heads, connecting rods) are tightened by angle or to yield, to cut the scatter of the force.',
        'engineer',
      ),
    ],
    advantages: [
      p('Разглобява се и се сглобява отново; стандартни, евтини части; голяма сила от малък момент.', 'Can be taken apart and put back; standard, cheap parts; a large force from a small torque.'),
    ],
    disadvantages: [
      p(
        'Отворите отслабват частите; без достатъчна предварителна сила се развива от вибрации; дъното на резбата концентрира напрежения.',
        'The holes weaken the parts; without enough preload vibration undoes it; the thread root concentrates stress.',
      ),
      p(
        'Силата при затягане по момент се разсейва с около ±25 % заради триенето.',
        'Tightening by torque leaves a scatter of about ±25 % in the force, because of friction.',
        'intermediate',
      ),
    ],
    failures: [
      p('Развиване при вибрации, скъсване при пресилено затягане, изронена резба, ръжда.', 'Working loose under vibration, breaking when overtightened, stripped threads, rust.'),
      p(
        'Умора: болтът се чупи обикновено в първия навит зъб на резбата в гайката, където товарът е най-голям.',
        'Fatigue: a bolt usually breaks at the first engaged thread inside the nut, where the load is highest.',
        'intermediate',
      ),
      p(
        'Слягане: грапавините по опорните повърхнини се смачкват след затягането и предварителната сила спада с няколко процента – повече при много на брой фуги и меки материали.',
        'Embedding: the surface roughness of the bearing faces flattens after tightening and the preload drops by a few per cent – more with many interfaces and soft materials.',
        'engineer',
      ),
      p(
        'При претоварване съединението от модела отказва по ред: първо плочите се разделят (28,4 kN), после болтът се провлачва (36,0 kN) и накрая се къса (46,4 kN). Първият отказ е функционален – той предупреждава преди счупването.',
        'Under overload the joint of the model gives way in order: first the plates part (28.4 kN), then the bolt yields (36.0 kN) and at last it breaks (46.4 kN). The first failure is one of function – it warns before the fracture.',
        'intermediate',
      ),
      p(
        'Болт се уморява от амплитудата на силата, не от големината ѝ. Стегнатият болт усеща само Φ·FA; ако предварителната сила се изгуби, той поема целия FA и амплитудата нараства над десет пъти.',
        'A bolt fatigues from the amplitude of the force, not from its size. A clamped bolt feels only Φ·FA; once the preload is lost it takes the whole FA and the amplitude grows more than tenfold.',
        'intermediate',
      ),
    ],
    diagnostics: [
      p('Белег с маркер през гайката и болта показва дали гайката се е завъртяла.', 'A marker line across the nut and the bolt shows whether the nut has turned.'),
      p(
        'Проверка с ключ на 80–90 % от момента: ако гайката тръгне, силата е спаднала. При отговорни болтове – ултразвуково мерене на удължението.',
        'A check with the wrench at 80–90 % of the torque: if the nut moves, the force has dropped. On critical bolts – ultrasonic measurement of the stretch.',
        'engineer',
      ),
    ],
    maintenance: [
      p(
        'Болт, затегнат до провлачване, не се използва отново. Резбата се почиства и смазва както е предписано, защото смазването променя силата при същия момент.',
        'A bolt tightened to yield is not used again. The thread is cleaned and lubricated as specified, because lubrication changes the force at the same torque.',
        'intermediate',
      ),
    ],
  },
  formulas: [
    {
      id: 'class',
      name: L('Клас на якост a.b', 'Property class a.b'),
      expression: 'Rm = 100·a;  Re = 10·a·b',
      symbols: [
        { symbol: 'Rm', meaning: L('якост на опън', 'tensile strength'), unit: 'MPa' },
        { symbol: 'Re', meaning: L('граница на провлачване', 'yield strength'), unit: 'MPa' },
      ],
      level: 'beginner',
      source: 'ISO 898-1',
    },
    {
      id: 'as',
      name: L('Напрегнато сечение', 'Stress area'),
      expression: 'As = π/4 · (d − 0,9382·P)²',
      symbols: [
        { symbol: 'd', meaning: L('номинален диаметър', 'nominal diameter'), unit: 'mm' },
        { symbol: 'P', meaning: L('стъпка на резбата', 'thread pitch'), unit: 'mm' },
        { symbol: 'As', meaning: L('напрегнато сечение', 'stress area'), unit: 'mm²' },
      ],
      level: 'intermediate',
      source: 'ISO 898-1',
    },
    {
      id: 'preload',
      name: L('Предварителна сила', 'Preload'),
      expression: 'Fv = ν · Re · As',
      symbols: [
        { symbol: 'ν', meaning: L('използвана част от Re (обикновено 0,7)', 'share of Re used (usually 0.7)'), unit: '–' },
        { symbol: 'Fv', meaning: L('предварителна сила', 'preload'), unit: 'N' },
      ],
      level: 'intermediate',
    },
    {
      id: 'torque',
      name: L('Момент на затягане (кратко)', 'Tightening torque (short form)'),
      expression: 'T ≈ K · Fv · d',
      symbols: [
        { symbol: 'K', meaning: L('коефициент на гайката: ≈ 0,2 сухо, ≈ 0,15 намаслено', 'nut factor: ≈ 0.2 dry, ≈ 0.15 oiled'), unit: '–' },
        { symbol: 'T', meaning: L('момент на ключа', 'spanner torque'), unit: 'N·m' },
      ],
      level: 'intermediate',
    },
    {
      id: 'vdi',
      name: L('Момент на затягане по части', 'Tightening torque in its parts'),
      expression: 'T = Fv · (0,16·P + 0,58·μG·d₂ + μK·DKm/2)',
      symbols: [
        { symbol: 'μG', meaning: L('триене в резбата', 'friction in the thread'), unit: '–' },
        { symbol: 'μK', meaning: L('триене под гайката', 'friction under the nut'), unit: '–' },
        { symbol: 'd₂', meaning: L('среден диаметър на резбата', 'pitch diameter'), unit: 'mm' },
        { symbol: 'DKm', meaning: L('среден диаметър на опорната повърхнина на гайката', 'mean diameter of the nut’s bearing face'), unit: 'mm' },
      ],
      level: 'engineer',
      source: 'VDI 2230-1',
    },
    {
      id: 'phi',
      name: L('Коефициент на натоварване', 'Load factor'),
      expression: 'Φ = cB / (cB + cP);  FS = Fv + Φ·FA;  FK = Fv − (1 − Φ)·FA',
      symbols: [
        { symbol: 'cB, cP', meaning: L('коравина на болта и на плочите', 'stiffness of the bolt and of the plates'), unit: 'N/mm' },
        { symbol: 'FA', meaning: L('външна осова сила', 'external axial force'), unit: 'N' },
        { symbol: 'FS', meaning: L('сила в болта', 'bolt force'), unit: 'N' },
        { symbol: 'FK', meaning: L('остатъчна сила на стягане', 'residual clamp force'), unit: 'N' },
      ],
      level: 'engineer',
      source: 'VDI 2230-1',
    },
    {
      id: 'lock',
      name: L('Самозаключване', 'Self-locking'),
      expression: 'tg φ = P / (π·d₂);  tg ρ′ = μ / cos 30°;  φ < ρ′',
      symbols: [
        { symbol: 'φ', meaning: L('ъгъл на подема на резбата', 'lead angle'), unit: '°' },
        { symbol: 'ρ′', meaning: L('ъгъл на триене в резбата', 'friction angle of the thread'), unit: '°' },
      ],
      level: 'engineer',
    },
    {
      id: 'amplitude',
      name: L('Амплитуда на напрежението в болта', 'Stress amplitude in the bolt'),
      expression: 'σa = Φ·FA / (2·As)  (стегнат);  σa = FA / (2·As)  (отворен)',
      symbols: [
        { symbol: 'σa', meaning: L('амплитуда на напрежението', 'stress amplitude'), unit: 'MPa' },
        { symbol: 'FA', meaning: L('работна сила, която идва и си отива (0 → FA → 0)', 'working load going on and off (0 → FA → 0)'), unit: 'N' },
        { symbol: 'As', meaning: L('напрегнато сечение', 'stress area'), unit: 'mm²' },
      ],
      level: 'intermediate',
      source: 'VDI 2230-1',
    },
    {
      id: 'wohler',
      name: L('Трайна якост на резбата и живот', 'Endurance limit of the thread and life'),
      expression: 'σASV = 0,85·(150/d + 45);  N = ND·(σASV/σa)^k,  ND = 2·10⁶,  k = 3',
      symbols: [
        { symbol: 'σASV', meaning: L('трайна якост на резба, накатана преди закаляване', 'endurance limit of a thread rolled before hardening'), unit: 'MPa' },
        { symbol: 'd', meaning: L('номинален диаметър', 'nominal diameter'), unit: 'mm' },
        { symbol: 'N', meaning: L('цикли до счупване (безкрайно, ако σa ≤ σASV)', 'cycles to fracture (infinite if σa ≤ σASV)'), unit: '–' },
      ],
      level: 'engineer',
      source: 'VDI 2230-1',
    },
  ],
  examples: [
    {
      id: 'as-m10',
      title: L('Напрегнато сечение на M10', 'Stress area of an M10'),
      level: 'beginner',
      given: [
        { symbol: 'd', value: 10, unit: 'mm' },
        { symbol: 'P', value: 1.5, unit: 'mm' },
      ],
      steps: [
        L('Диаметърът на напрегнатото сечение: d − 0,9382·P = 10 − 1,407 = 8,593 mm.', 'Diameter of the stress area: d − 0.9382·P = 10 − 1.407 = 8.593 mm.'),
        L('As = π/4 · 8,593² = 58,0 mm².', 'As = π/4 · 8.593² = 58.0 mm².'),
      ],
      answer: { symbol: 'As', value: 58.0, unit: 'mm²' },
      compute: (g) => stressArea(g.d, g.P),
    },
    {
      id: 'preload-88',
      title: L('Предварителна сила на болт M10 – 8.8', 'Preload of an M10 – 8.8 bolt'),
      level: 'intermediate',
      given: [
        { symbol: 'Re', value: 640, unit: 'MPa' },
        { symbol: 'As', value: 58, unit: 'mm²' },
        { symbol: 'ν', value: 0.7, unit: '–' },
      ],
      steps: [
        L('Клас 8.8: Re = 10·8·8 = 640 MPa.', 'Class 8.8: Re = 10·8·8 = 640 MPa.'),
        L('Fv = 0,7 · 640 MPa · 58 mm² = 25 984 N ≈ 26 kN.', 'Fv = 0.7 · 640 MPa · 58 mm² = 25,984 N ≈ 26 kN.'),
      ],
      answer: { symbol: 'Fv', value: 25984, unit: 'N' },
      compute: (g) => preloadFromYield(g.Re, g.As, g['ν']),
    },
    {
      id: 'torque-short',
      title: L('Момент по краткия израз', 'Torque by the short form'),
      level: 'intermediate',
      given: [
        { symbol: 'K', value: 0.2, unit: '–' },
        { symbol: 'Fv', value: 26000, unit: 'N' },
        { symbol: 'd', value: 10, unit: 'mm' },
      ],
      steps: [
        L('T = K·Fv·d = 0,2 · 26 000 N · 10 mm = 52 000 N·mm.', 'T = K·Fv·d = 0.2 · 26,000 N · 10 mm = 52,000 N·mm.'),
        L('Делим на 1000: T = 52 N·m (за суха резба).', 'Divide by 1000: T = 52 N·m (for a dry thread).'),
      ],
      answer: { symbol: 'T', value: 52, unit: 'N·m' },
      compute: (g) => tighteningTorque(g.Fv, g.d, g.K),
    },
    {
      id: 'torque-vdi',
      title: L('Момент по VDI 2230 за болта в модела', 'Torque by VDI 2230 for the bolt of the model'),
      level: 'engineer',
      given: [
        { symbol: 'Fv', value: 25979, unit: 'N' },
        { symbol: 'P', value: 1.5, unit: 'mm' },
        { symbol: 'd₂', value: 9.026, unit: 'mm' },
        { symbol: 'μG', value: 0.12, unit: '–' },
        { symbol: 'μK', value: 0.12, unit: '–' },
        { symbol: 'DKm', value: 13.5, unit: 'mm' },
      ],
      steps: [
        L('Разтягане на болта: 0,16 · 1,5 = 0,24 mm.', 'Stretching the bolt: 0.16 · 1.5 = 0.24 mm.'),
        L('Триене в резбата: 0,58 · 0,12 · 9,026 = 0,628 mm.', 'Thread friction: 0.58 · 0.12 · 9.026 = 0.628 mm.'),
        L('Триене под гайката: 0,12 · 13,5 / 2 = 0,81 mm.', 'Friction under the nut: 0.12 · 13.5 / 2 = 0.81 mm.'),
        L('T = 25 979 N · (0,24 + 0,628 + 0,81) mm = 43 600 N·mm = 43,6 N·m. Само 14 % отиват за разтягане.', 'T = 25,979 N · (0.24 + 0.628 + 0.81) mm = 43,600 N·mm = 43.6 N·m. Only 14 % stretches the bolt.'),
      ],
      answer: { symbol: 'T', value: 43.6, unit: 'N·m' },
      compute: (g) => tighteningTorqueVdi(g.Fv, g.P, g['d₂'], g['μG'], g['μK'], g.DKm),
    },
    {
      id: 'residual',
      title: L('Остатъчна сила на стягане', 'Residual clamp force'),
      level: 'engineer',
      given: [
        { symbol: 'Fv', value: 26000, unit: 'N' },
        { symbol: 'FA', value: 10000, unit: 'N' },
        { symbol: 'Φ', value: 0.086, unit: '–' },
      ],
      steps: [
        L('Болтът получава Φ·FA = 0,086 · 10 000 = 860 N.', 'The bolt gets Φ·FA = 0.086 · 10,000 = 860 N.'),
        L('Плочите се отпускат с (1 − Φ)·FA = 9 140 N.', 'The plates are unloaded by (1 − Φ)·FA = 9,140 N.'),
        L('FK = 26 000 − 9 140 = 16 860 N > 0 – съединението остава затворено.', 'FK = 26,000 − 9,140 = 16,860 N > 0 – the joint stays closed.'),
      ],
      answer: { symbol: 'FK', value: 16860, unit: 'N' },
      compute: (g) => boltedJointForces(g.Fv, g.FA, g['Φ']).FK,
    },
    {
      id: 'loose-life',
      title: L('Живот на хлабав болт', 'Life of a loose bolt'),
      level: 'engineer',
      given: [
        { symbol: 'σa', value: 86.2, unit: 'MPa' },
        { symbol: 'σASV', value: 51, unit: 'MPa' },
        { symbol: 'ND', value: 2e6, unit: '–' },
        { symbol: 'k', value: 3, unit: '–' },
      ],
      steps: [
        L('Хлабав M10 под FA = 10 kN поема цялата сила: σa = 10 000 / (2 · 58) = 86,2 MPa.', 'A loose M10 under FA = 10 kN takes the whole force: σa = 10,000 / (2 · 58) = 86.2 MPa.'),
        L('σa > σASV = 51 MPa – болтът е на наклонената част на кривата на Wöhler.', 'σa > σASV = 51 MPa – the bolt is on the sloped part of the Wöhler curve.'),
        L('N = 2·10⁶ · (51 / 86,2)³ ≈ 414 200 цикъла.', 'N = 2·10⁶ · (51 / 86.2)³ ≈ 414,200 cycles.'),
      ],
      answer: { symbol: 'N', value: 414200, unit: '–' },
      compute: (g) => wohlerLife(g['σa'], g['σASV'], g.ND, g.k),
    },
  ],
  exercises: [
    {
      id: 'as-m12',
      level: 'beginner',
      prompt: L('Колко е напрегнатото сечение на болт M12 с едра стъпка?', 'What is the stress area of an M12 bolt with coarse pitch?'),
      given: [
        { symbol: 'd', value: 12, unit: 'mm' },
        { symbol: 'P', value: 1.75, unit: 'mm' },
      ],
      answer: { symbol: 'As', unit: 'mm²' },
      hint: L('As = π/4 · (d − 0,9382·P)²', 'As = π/4 · (d − 0.9382·P)²'),
      explain: L('(12 − 1,642)² · π/4 = 84,3 mm².', '(12 − 1.642)² · π/4 = 84.3 mm².'),
      solve: (g) => stressArea(g.d, g.P),
    },
    {
      id: 'preload-m8',
      level: 'intermediate',
      prompt: L('Болт M8 – 8.8 (As = 36,6 mm²) се затяга до 70 % от границата на провлачване. Каква е предварителната сила?', 'An M8 – 8.8 bolt (As = 36.6 mm²) is tightened to 70 % of its yield strength. What is the preload?'),
      given: [
        { symbol: 'Re', value: 640, unit: 'MPa' },
        { symbol: 'As', value: 36.6, unit: 'mm²' },
        { symbol: 'ν', value: 0.7, unit: '–' },
      ],
      answer: { symbol: 'Fv', unit: 'N' },
      hint: L('Fv = ν · Re · As', 'Fv = ν · Re · As'),
      explain: L('0,7 · 640 · 36,6 = 16 397 N ≈ 16,4 kN.', '0.7 · 640 · 36.6 = 16,397 N ≈ 16.4 kN.'),
      solve: (g) => preloadFromYield(g.Re, g.As, g['ν']),
    },
    {
      id: 'torque-m8',
      level: 'intermediate',
      prompt: L('С какъв момент да се затегне намаслен болт M8 за Fv = 16 400 N?', 'What torque gives Fv = 16,400 N on an oiled M8 bolt?'),
      given: [
        { symbol: 'K', value: 0.15, unit: '–' },
        { symbol: 'Fv', value: 16400, unit: 'N' },
        { symbol: 'd', value: 8, unit: 'mm' },
      ],
      answer: { symbol: 'T', unit: 'N·m' },
      hint: L('T ≈ K·Fv·d, после от N·mm в N·m.', 'T ≈ K·Fv·d, then from N·mm to N·m.'),
      explain: L('0,15 · 16 400 · 8 = 19 680 N·mm ≈ 19,7 N·m.', '0.15 · 16,400 · 8 = 19,680 N·mm ≈ 19.7 N·m.'),
      solve: (g) => tighteningTorque(g.Fv, g.d, g.K),
    },
    {
      id: 'opening',
      level: 'engineer',
      prompt: L('При каква външна осова сила FA съединението се отваря (FK = 0)?', 'At what external axial force FA does the joint open (FK = 0)?'),
      given: [
        { symbol: 'Fv', value: 20000, unit: 'N' },
        { symbol: 'Φ', value: 0.1, unit: '–' },
      ],
      answer: { symbol: 'FA', unit: 'N' },
      hint: L('FK = Fv − (1 − Φ)·FA = 0', 'FK = Fv − (1 − Φ)·FA = 0'),
      explain: L('FA = Fv / (1 − Φ) = 20 000 / 0,9 = 22 222 N – повече от самата предварителна сила.', 'FA = Fv / (1 − Φ) = 20,000 / 0.9 = 22,222 N – more than the preload itself.'),
      solve: (g) => g.Fv / (1 - g['Φ']),
    },
    {
      id: 'amplitude-clamped',
      level: 'intermediate',
      prompt: L('Каква е амплитудата на напрежението в стегнатия болт, когато FA идва и си отива?', 'What is the stress amplitude in the clamped bolt when FA goes on and off?'),
      given: [
        { symbol: 'Φ', value: 0.086, unit: '–' },
        { symbol: 'FA', value: 10000, unit: 'N' },
        { symbol: 'As', value: 58, unit: 'mm²' },
      ],
      answer: { symbol: 'σa', unit: 'MPa' },
      hint: L('σa = Φ·FA / (2·As)', 'σa = Φ·FA / (2·As)'),
      explain: L('0,086 · 10 000 / (2 · 58) = 7,4 MPa – около седем пъти под трайната якост на резбата.', '0.086 · 10,000 / (2 · 58) = 7.4 MPa – about seven times below the endurance limit of the thread.'),
      solve: (g) => (g['Φ'] * g.FA) / (2 * g.As),
    },
    {
      id: 'thread-limit',
      level: 'engineer',
      prompt: L('Каква е трайната якост σASV на резба M16, накатана преди закаляване?', 'What is the endurance limit σASV of an M16 thread rolled before hardening?'),
      given: [{ symbol: 'd', value: 16, unit: 'mm' }],
      answer: { symbol: 'σASV', unit: 'MPa' },
      hint: L('σASV = 0,85·(150/d + 45)', 'σASV = 0.85·(150/d + 45)'),
      explain: L('0,85 · (150/16 + 45) = 46,2 MPa – по-дебелите болтове имат по-ниска трайна якост.', '0.85 · (150/16 + 45) = 46.2 MPa – thicker bolts have a lower endurance limit.'),
      solve: (g) => threadFatigueLimit(g.d),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Какво означава M10 в означението на болт?', 'What does M10 mean in a bolt’s designation?'),
      options: [L('Метрична резба с номинален диаметър 10 mm', 'A metric thread with a nominal diameter of 10 mm'), L('Дължина на болта 10 mm', 'A bolt length of 10 mm'), L('10 навивки на резбата', '10 turns of thread')],
      correct: 0,
      explain: L('M – метрична резба ISO, 10 – номиналният (външният) диаметър в mm.', 'M – ISO metric thread, 10 – the nominal (major) diameter in mm.'),
    },
    {
      level: 'beginner',
      q: L('Защо под гайката се слага шайба?', 'Why is there a washer under the nut?'),
      options: [L('За да не дере гайката плочата и да не се сляга', 'So that the nut neither scores the plate nor settles into it'), L('За да е болтът по-дълъг', 'To make the bolt longer'), L('За да се върти гайката по-лесно в обратна посока', 'So that the nut turns back more easily')],
      correct: 0,
      explain: L('Шайбата дава гладка, твърда опора и разпределя натиска – предварителната сила се запазва.', 'The washer gives a smooth, hard face and spreads the pressure – the preload is kept.'),
    },
    {
      level: 'beginner',
      q: L('Какво казва класът на якост 8.8?', 'What does property class 8.8 tell you?'),
      options: [L('Rm = 800 MPa и Re = 640 MPa', 'Rm = 800 MPa and Re = 640 MPa'), L('Болтът е 88 mm дълъг', 'The bolt is 88 mm long'), L('Стъпката е 0,8 mm', 'The pitch is 0.8 mm')],
      correct: 0,
      explain: L('Първото число по 100 е якостта на опън, произведението на двете по 10 – границата на провлачване.', 'The first number times 100 is the tensile strength; the product of both times 10 is the yield strength.'),
    },
    {
      level: 'intermediate',
      q: L('Как се предават напречните сили в съединението от модела?', 'How are shear forces carried in the joint of the model?'),
      options: [L('С триенето между плочите от предварителната сила', 'By the friction between the plates, from the preload'), L('С огъване на болта в отвора', 'By the bolt bending in the hole'), L('С гайката', 'By the nut')],
      correct: 0,
      explain: L('Отворът е ø11 за болт ø10 – болтът не опира в стената; плочите се държат от триенето.', 'The hole is ø11 for a ø10 bolt – the bolt does not bear on the side; friction holds the plates.'),
    },
    {
      level: 'intermediate',
      q: L('Колко от момента на ключа отива за разтягане на болта?', 'How much of the spanner torque stretches the bolt?'),
      options: [L('Около 10–15 %', 'About 10–15 %'), L('Около 50 %', 'About 50 %'), L('Почти 100 %', 'Almost 100 %')],
      correct: 0,
      explain: L('Останалото се губи в триене – в резбата и под гайката.', 'The rest is lost to friction – in the thread and under the nut.'),
    },
    {
      level: 'intermediate',
      q: L('Същият момент, но резбата е намаслена вместо суха. Какво става със силата?', 'Same torque, but the thread is oiled instead of dry. What happens to the force?'),
      options: [L('Става по-голяма – може да се превиши границата на провлачване', 'It grows – the yield strength may be exceeded'), L('Става по-малка', 'It drops'), L('Не се променя', 'It does not change')],
      correct: 0,
      explain: L('По-малко триене – повече от момента разтяга болта. Затова моментите се дават заедно със смазването.', 'Less friction – more of the torque stretches the bolt. That is why torques are given with the lubrication.'),
    },
    {
      level: 'engineer',
      q: L('Защо добре затегнат болт издържа на умора при пулсираща външна сила?', 'Why does a well-tightened bolt survive fatigue under a pulsating external force?'),
      options: [L('В болта отива само Φ·FA – амплитудата е малка', 'Only Φ·FA reaches the bolt – the amplitude is small'), L('Предварителната сила увеличава якостта на стоманата', 'Preload raises the strength of the steel'), L('Гайката поема пулсациите', 'The nut takes the pulsations')],
      correct: 0,
      explain: L('Плочите са много по-твърди, затова външната сила главно ги отпуска; болтът „усеща“ около 9 % от нея.', 'The plates are much stiffer, so the external force mostly unloads them; the bolt feels about 9 % of it.'),
    },
    {
      level: 'engineer',
      q: L('Кога метричната резба е самозаключваща?', 'When is a metric thread self-locking?'),
      options: [L('Когато ъгълът на подема φ е по-малък от ъгъла на триене ρ′', 'When the lead angle φ is smaller than the friction angle ρ′'), L('Винаги, при всяка вибрация', 'Always, under any vibration'), L('Когато стъпката е по-голяма от диаметъра', 'When the pitch is larger than the diameter')],
      correct: 0,
      explain: L('За M10: 3,0° < 7,9°. Вибрациите обаче могат да нулират триенето за миг и гайката да „пълзи“.', 'For M10: 3.0° < 7.9°. Vibration can still cancel friction for an instant and let the nut creep.'),
    },
    {
      level: 'engineer',
      q: L('Къде обикновено се чупи болт от умора?', 'Where does a bolt usually break in fatigue?'),
      options: [L('В първия навит зъб в гайката', 'At the first engaged thread in the nut'), L('По средата на гладкото стебло', 'In the middle of the plain shank'), L('В главата', 'In the head')],
      correct: 0,
      explain: L('Там товарът на резбата е най-голям и дъното на зъба концентрира напрежението.', 'The thread load is highest there and the thread root concentrates the stress.'),
    },
    {
      level: 'beginner',
      q: L('Работната сила расте. Какво се случва първо в съединението от модела?', 'The working load grows. What happens first in the joint of the model?'),
      options: [L('Плочите се разделят', 'The plates part'), L('Болтът се къса', 'The bolt breaks'), L('Гайката се развива', 'The nut comes undone')],
      correct: 0,
      explain: L('При 28,4 kN плочите се разделят – болтът е още цял; провлачва се чак при 36,0 kN и се къса при 46,4 kN.', 'At 28.4 kN the plates part – the bolt is still whole; it yields only at 36.0 kN and breaks at 46.4 kN.'),
    },
    {
      level: 'intermediate',
      q: L('От какво се уморява болтът?', 'What wears a bolt out by fatigue?'),
      options: [L('От промяната на силата – амплитудата σa', 'The change of the force – the amplitude σa'), L('От голямата предварителна сила', 'The large preload'), L('От броя на затяганията', 'The number of times it is tightened')],
      correct: 0,
      explain: L('Постоянната сила не уморява; всеки цикъл с амплитуда над трайната якост изяжда част от живота.', 'A steady force does not fatigue it; every cycle with an amplitude above the endurance limit uses up part of its life.'),
    },
    {
      level: 'engineer',
      q: L('Предварителната сила се губи и болтът остава хлабав при същата пулсираща FA. Какво става?', 'The preload is lost and the bolt is loose under the same pulsating FA. What happens?'),
      options: [L('Амплитудата расте над десет пъти и болтът се чупи от умора', 'The amplitude grows more than tenfold and the bolt breaks in fatigue'), L('Нищо – силата в болта намалява', 'Nothing – the force in the bolt drops'), L('Болтът става по-корав', 'The bolt becomes stiffer')],
      correct: 0,
      explain: L('Без стягане болтът поема целия FA вместо Φ·FA: σa скача от 7,4 на 86 MPa и животът пада до около 4·10⁵ цикъла.', 'Without the preload the bolt takes the whole FA instead of Φ·FA: σa jumps from 7.4 to 86 MPa and the life falls to about 4·10⁵ cycles.'),
    },
  ],
};
