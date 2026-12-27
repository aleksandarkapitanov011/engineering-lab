/**
 * Lesson on shafts at three levels (docs/education-framework.md): what a shaft carries, the loads from a gear,
 * the reactions and the bending moment of a shaft on two bearings, sizing for bending and torsion together, the
 * deflection and the critical speed. Every worked problem is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  criticalSpeed,
  minShaftDiameterBendingTorsion,
  pointLoadDeflection,
  shaftBendingStress,
  simplySupportedPointLoad,
  toothForces,
  torqueFromPower,
  sizeFactor,
  wohlerLife,
} from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Валът** е въртящ се прът, който носи зъбни колела, шайби и съединители и предава въртящ момент между тях. Той лежи в два лагера.',
        'A **shaft** is a turning bar that carries gears, pulleys and couplings and passes torque between them. It runs in two bearings.',
      ),
      p(
        'В модела стъпаловиден вал от C45 получава 7,5 kW при 720 min⁻¹ през съединител отляво и ги предава на зъбно колело m 3, z 27 между двата лагера 6207.',
        'In the model a stepped C45 shaft takes 7.5 kW at 720 min⁻¹ through a coupling on the left and passes it on to a gear m 3, z 27 between its two 6207 bearings.',
        'intermediate',
      ),
      p(
        '**Ос** се нарича прът, който носи въртящи се части, но не предава момент – той само се огъва. Валът се огъва и усуква едновременно.',
        'An **axle** carries turning parts but passes no torque – it only bends. A shaft bends and twists at the same time.',
        'engineer',
      ),
    ],
    purpose: [
      p('Да предаде момента и да държи колелата на точното им място – по оста и напречно.', 'To pass the torque and to hold the gears in their exact place – along the axis and across it.'),
      p(
        'Стъпалата на вала не са украса: всяко рамо е упор за лагер или колело, а всеки диаметър е избран за частта, която седи на него.',
        'The steps of a shaft are not decoration: every shoulder is a stop for a bearing or a gear, and every diameter suits the part that sits on it.',
        'intermediate',
      ),
    ],
    components: [
      p('Шийки за лагерите (ø35), седло за колелото (ø40), рамо (ø44), край за съединителя (ø30), два шпонкови канала и канал за осигурителен пръстен.', 'Bearing seats (ø35), a gear seat (ø40), a collar (ø44), a coupling end (ø30), two keyways and a groove for a retaining ring.'),
      p(
        'Осовата верига е затворена: рамо → колело → втулка → лагер B → пръстен. Лагер A опира от другата страна на рамото.',
        'The axial chain is closed: collar → gear → sleeve → bearing B → ring. Bearing A bears on the other side of the collar.',
        'intermediate',
      ),
      p(
        'Опора A е неподвижна (държи вала по оста), опора B – плаваща: външният пръстен се плъзга в гнездото, за да не се натоварят лагерите, когато валът се нагрее и удължи.',
        'Support A is the locating one (it holds the shaft axially), support B floats: its outer ring slides in the seat, so the bearings are not loaded when the shaft warms up and grows.',
        'engineer',
      ),
    ],
    principle: [
      p(
        'Моментът от съединителя усуква вала до колелото. Колелото бута съседното колело и то го бута обратно със сила F – тази сила **огъва** вала между лагерите.',
        'The torque from the coupling twists the shaft up to the gear. The gear pushes on its mate and is pushed back with a force F – that force **bends** the shaft between the bearings.',
      ),
      p(
        'Силата F се дели между двата лагера обратно на разстоянията: по-близкият лагер носи повече. Огъващият момент е най-голям под колелото: M = F·a·b/L.',
        'The force F is shared by the two bearings in inverse proportion to their distances: the nearer bearing carries more. The bending moment is largest under the gear: M = F·a·b/L.',
        'intermediate',
      ),
      p(
        'Огъването с въртене е **променливо**: всяко влакно минава от опън в натиск при всеки оборот. Затова валовете се чупят от умора, най-често при рамо или край на канал.',
        'Bending while turning is **alternating**: every fibre goes from tension to compression once a turn. That is why shafts fail in fatigue, most often at a shoulder or the end of a keyway.',
        'engineer',
      ),
    ],
    sequence: [
      p('Шпонки, колело (загрято), втулка, лагери (на вътрешния пръстен), пръстен – после валът се полага в опорите и се затварят капаците.', 'Keys, the gear (warmed), the sleeve, the bearings (by the inner ring), the ring – then the shaft goes into the pedestals and the caps are closed.'),
      p('Лагерите се натискат само през пръстена със стегнатата сглобка – никога през сачмите.', 'Bearings are pressed only through the ring with the tight fit – never through the balls.', 'intermediate'),
    ],
    applications: [
      p('Скоростни кутии, редуктори, помпи, вентилатори, металорежещи машини – навсякъде, където нещо се върти.', 'Gearboxes, reducers, pumps, fans, machine tools – wherever something turns.'),
      p('Кухи валове се ползват, когато масата е важна: моментът се носи главно от външните влакна.', 'Hollow shafts are used when mass matters: the torque is carried mainly by the outer fibres.', 'intermediate'),
    ],
    advantages: [p('Проста форма, стругова обработка, стандартни лагери и шпонки.', 'A simple form, turned on a lathe, with standard bearings and keys.')],
    disadvantages: [
      p('Всяко стъпало и всеки канал концентрира напрежения и намалява якостта на умора.', 'Every step and every keyway concentrates stress and lowers the fatigue strength.'),
      p('Дълъг тънък вал провисва и вибрира; близо до критичните обороти амплитудата расте без граница.', 'A long thin shaft sags and vibrates; near its critical speed the amplitude grows without limit.', 'engineer'),
    ],
    failures: [
      p('Умора при рамо, канал или жлеб, износени шийки под лагерите, разбит шпонков канал.', 'Fatigue at a shoulder, keyway or groove, worn bearing seats, a wallowed keyway.'),
      p(
        'Пукнатината от умора тръгва от повърхността и расте с „плажни линии“; последният скок е гладък и блестящ – виждат се на счупването.',
        'A fatigue crack starts at the surface and grows with “beach marks”; the final break is rough and bright – both show on the fracture.',
        'intermediate',
      ),
      p(
        'При претоварване в модела първи отказват шпонките (706 N·m, седем пъти над номиналния момент), после каналите, лагерът и зъбът; седлото на вала издържа най-дълго – валът е оразмерен за коравина.',
        'Under overload in the model the keys give way first (706 N·m, seven times the nominal torque), then the keyways, the bearing and the tooth; the shaft seat lasts longest – the shaft is sized for stiffness.',
        'intermediate',
      ),
      p(
        'Трайната якост на седлото е далеч под тази на гладкия образец: каналът, по-големият диаметър и грапавината я свалят до около една трета (DIN 743).',
        'The endurance limit of the seat is far below that of a smooth specimen: the keyway, the larger diameter and the roughness bring it down to about a third (DIN 743).',
        'engineer',
      ),
    ],
    diagnostics: [
      p('Вибрации, шум от лагерите, топли опори. Биене на вала се мери с индикаторен часовник.', 'Vibration, bearing noise, warm pedestals. Run-out of the shaft is measured with a dial indicator.'),
    ],
    maintenance: [
      p('Смазване на лагерите, проверка на центровката със съединителя, смяна на лагерите по ресурс.', 'Greasing the bearings, checking the alignment with the coupling, replacing the bearings by their life.', 'intermediate'),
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
      id: 'tooth',
      name: L('Сили на зъбите', 'Tooth forces'),
      expression: 'Ft = 2 · T / d;  Fr = Ft · tan α;  F = √(Ft² + Fr²)',
      symbols: [
        { symbol: 'd', meaning: L('делителен диаметър', 'pitch diameter'), unit: 'mm' },
        { symbol: 'α', meaning: L('ъгъл на зацепване, 20°', 'pressure angle, 20°'), unit: '°' },
      ],
      level: 'beginner',
    },
    {
      id: 'reactions',
      name: L('Реакции в лагерите', 'Bearing reactions'),
      expression: 'RA = F · b / L;  RB = F · a / L',
      symbols: [
        { symbol: 'a', meaning: L('разстояние от лагер A до силата', 'distance from bearing A to the force'), unit: 'mm' },
        { symbol: 'b', meaning: L('разстояние от силата до лагер B', 'distance from the force to bearing B'), unit: 'mm' },
        { symbol: 'L', meaning: L('разстояние между лагерите', 'span between the bearings'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'moment',
      name: L('Огъващ момент под силата', 'Bending moment under the force'),
      expression: 'M = F · a · b / L',
      symbols: [{ symbol: 'M', meaning: L('най-големият огъващ момент', 'the largest bending moment'), unit: 'N·mm' }],
      level: 'intermediate',
    },
    {
      id: 'stresses',
      name: L('Напрежения в кръгло сечение', 'Stresses in a round section'),
      expression: 'σ = 32 · M / (π · d³);  τ = 16 · T / (π · d³);  σv = √(σ² + 3·τ²)',
      symbols: [
        { symbol: 'σ', meaning: L('огъващо напрежение', 'bending stress'), unit: 'MPa' },
        { symbol: 'τ', meaning: L('усукващо напрежение', 'torsional shear stress'), unit: 'MPa' },
        { symbol: 'σv', meaning: L('еквивалентно напрежение (фон Мизес)', 'equivalent stress (von Mises)'), unit: 'MPa' },
      ],
      level: 'intermediate',
    },
    {
      id: 'diameter',
      name: L('Минимален диаметър', 'Smallest diameter'),
      expression: 'd ≥ ∛(32 · √(M² + 0,75 · T²) / (π · σ_adm))',
      symbols: [{ symbol: 'σ_adm', meaning: L('допустимо напрежение, за C45 ≈ 60', 'allowed stress, for C45 ≈ 60'), unit: 'MPa' }],
      level: 'engineer',
    },
    {
      id: 'critical',
      name: L('Критични обороти', 'Critical speed'),
      expression: 'y = F · a² · b² / (3 · E · I · L);  n_cr = (30/π) · √(g / y)',
      symbols: [
        { symbol: 'I', meaning: L('инерционен момент π·d⁴/64', 'second moment of area π·d⁴/64'), unit: 'mm⁴' },
        { symbol: 'y', meaning: L('провисване под масата от собственото ѝ тегло', 'sag under the mass from its own weight'), unit: 'mm' },
        { symbol: 'g', meaning: L('земно ускорение 9810', 'gravity 9810'), unit: 'mm/s²' },
      ],
      level: 'engineer',
    },
    {
      id: 'wohler',
      name: L('Живот по кривата на Wöhler', 'Life from the Wöhler curve'),
      expression: 'N = ND·(σD/σa)^k  (σa > σD);  N = ∞  (σa ≤ σD)',
      symbols: [
        { symbol: 'σa', meaning: L('амплитуда от огъване с въртене', 'amplitude of rotating bending'), unit: 'MPa' },
        { symbol: 'σD', meaning: L('трайна якост на седлото', 'endurance limit of the seat'), unit: 'MPa' },
        { symbol: 'ND, k', meaning: L('коляно и наклон (10⁶ и 5)', 'knee and slope (10⁶ and 5)'), unit: '–' },
      ],
      level: 'intermediate',
      source: 'FKM',
    },
    {
      id: 'size-factor',
      name: L('Фактор на размера', 'Size factor'),
      expression: 'K2 = 1 − 0,2·lg(d/7,5) / lg 20  (7,5 ≤ d < 150 mm)',
      symbols: [
        { symbol: 'K2', meaning: L('колко пада трайната якост с диаметъра', 'how much the endurance limit drops with the diameter'), unit: '–' },
        { symbol: 'd', meaning: L('диаметър на седлото', 'diameter of the seat'), unit: 'mm' },
      ],
      level: 'engineer',
      source: 'DIN 743',
    },
  ],
  examples: [
    {
      id: 'torque-model',
      title: L('Момент на вала', 'Torque on the shaft'),
      level: 'beginner',
      given: [
        { symbol: 'P', value: 7.5, unit: 'kW' },
        { symbol: 'n', value: 720, unit: 'min⁻¹' },
      ],
      steps: [L('T = 9550 · 7,5 / 720 = 99,5 N·m.', 'T = 9550 · 7.5 / 720 = 99.5 N·m.')],
      answer: { symbol: 'T', value: 99.5, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'tooth-model',
      title: L('Тангенциална сила на колелото', 'Tangential force on the gear'),
      level: 'beginner',
      given: [
        { symbol: 'T', value: 99.47, unit: 'N·m' },
        { symbol: 'd', value: 81, unit: 'mm' },
      ],
      steps: [
        L('Делителният диаметър е d = m · z = 3 · 27 = 81 mm.', 'The pitch diameter is d = m · z = 3 · 27 = 81 mm.'),
        L('Ft = 2 · 99 470 / 81 = 2 456 N. Радиалната е Fr = Ft · tan 20° = 894 N, а общата F = 2 614 N.', 'Ft = 2 · 99,470 / 81 = 2,456 N. The radial one is Fr = Ft · tan 20° = 894 N, and together F = 2,614 N.'),
      ],
      answer: { symbol: 'Ft', value: 2456, unit: 'N' },
      compute: (g) => toothForces(g.T, g.d).Ft,
    },
    {
      id: 'reaction-model',
      title: L('Реакция в лагер A', 'Reaction in bearing A'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: 2614, unit: 'N' },
        { symbol: 'a', value: 40, unit: 'mm' },
        { symbol: 'L', value: 120, unit: 'mm' },
      ],
      steps: [
        L('b = L − a = 80 mm. Моментите около лагер B: RA · 120 = 2 614 · 80.', 'b = L − a = 80 mm. Moments about bearing B: RA · 120 = 2,614 · 80.'),
        L('RA = 1 743 N, RB = 2 614 − 1 743 = 871 N. Лагерът по-близо до колелото носи два пъти повече.', 'RA = 1,743 N, RB = 2,614 − 1,743 = 871 N. The bearing nearer the gear carries twice as much.'),
      ],
      answer: { symbol: 'RA', value: 1742.7, unit: 'N' },
      compute: (g) => simplySupportedPointLoad(g.F, g.a, g.L).RA,
    },
    {
      id: 'moment-model',
      title: L('Огъващ момент под колелото', 'Bending moment under the gear'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: 2614, unit: 'N' },
        { symbol: 'a', value: 40, unit: 'mm' },
        { symbol: 'L', value: 120, unit: 'mm' },
      ],
      steps: [
        L('M = F · a · b / L = 2 614 · 40 · 80 / 120 = 69 707 N·mm.', 'M = F · a · b / L = 2,614 · 40 · 80 / 120 = 69,707 N·mm.'),
        L('Същото е RA · a = 1 743 · 40 – моментът расте линейно от лагера до колелото.', 'The same as RA · a = 1,743 · 40 – the moment grows linearly from the bearing to the gear.'),
      ],
      answer: { symbol: 'M', value: 69.7, unit: 'N·m' },
      compute: (g) => simplySupportedPointLoad(g.F, g.a, g.L).Mmax,
    },
    {
      id: 'diameter-model',
      title: L('Колко дебел трябва да е валът', 'How thick must the shaft be'),
      level: 'engineer',
      given: [
        { symbol: 'M', value: 69.7, unit: 'N·m' },
        { symbol: 'T', value: 99.47, unit: 'N·m' },
        { symbol: 'σ_adm', value: 60, unit: 'MPa' },
      ],
      steps: [
        L('Еквивалентен момент: √(69 700² + 0,75 · 99 470²) = 110 800 N·mm.', 'Equivalent moment: √(69,700² + 0.75 · 99,470²) = 110,800 N·mm.'),
        L('d = ∛(32 · 110 800 / (π · 60)) = 26,6 mm.', 'd = ∛(32 · 110,800 / (π · 60)) = 26.6 mm.'),
        L(
          'Валът под колелото е ø40: якостта не решава. Диаметърът идва от лагера 6207 (ø35), рамото за него и шпонката – а коравината излиза с голям запас.',
          'The shaft under the gear is ø40: strength does not decide. The diameter comes from the 6207 bearing (ø35), the collar for it and the key – and the stiffness has a big margin.',
        ),
      ],
      answer: { symbol: 'd', value: 26.6, unit: 'mm' },
      compute: (g) => minShaftDiameterBendingTorsion(g.M, g.T, g['σ_adm']),
    },
    {
      id: 'deflection-model',
      title: L('Провисване под колелото', 'Sag under the gear'),
      level: 'engineer',
      given: [
        { symbol: 'F', value: 2614, unit: 'N' },
        { symbol: 'a', value: 40, unit: 'mm' },
        { symbol: 'L', value: 120, unit: 'mm' },
        { symbol: 'E', value: 210000, unit: 'MPa' },
        { symbol: 'd', value: 40, unit: 'mm' },
      ],
      steps: [
        L('I = π · 40⁴ / 64 = 125 660 mm⁴.', 'I = π · 40⁴ / 64 = 125,660 mm⁴.'),
        L('y = 2 614 · 40² · 80² / (3 · 210 000 · 125 660 · 120) = 0,0028 mm.', 'y = 2,614 · 40² · 80² / (3 · 210,000 · 125,660 · 120) = 0.0028 mm.'),
        L('За добро зацепване се допуска около 0,01 · m = 0,03 mm – десет пъти повече.', 'A good mesh allows about 0.01 · m = 0.03 mm – ten times more.'),
      ],
      answer: { symbol: 'y', value: 0.00282, unit: 'mm' },
      compute: (g) => pointLoadDeflection(g.F, g.a, g.L, g.E, g.d),
    },
    {
      id: 'seat-life',
      title: L('Живот на претоварено седло', 'Life of an overloaded seat'),
      level: 'intermediate',
      given: [
        { symbol: 'σa', value: 111, unit: 'MPa' },
        { symbol: 'σD', value: 87.3, unit: 'MPa' },
        { symbol: 'ND', value: 1e6, unit: '–' },
        { symbol: 'k', value: 5, unit: '–' },
      ],
      steps: [
        L('При 75 kW вместо 7,5 kW моментът и огъването растат десет пъти: σa = 111 MPa.', 'At 75 kW instead of 7.5 kW the torque and the bending grow tenfold: σa = 111 MPa.'),
        L('Грубото струговане (Rz 63) и средното усукване свалят σD на 87,3 MPa – σa > σD.', 'The rough turning (Rz 63) and the mean torsion bring σD down to 87.3 MPa – σa > σD.'),
        L('N = 10⁶ · (87,3/111)⁵ ≈ 300 900 оборота – при 720 min⁻¹ около 7 часа.', 'N = 10⁶ · (87.3/111)⁵ ≈ 300,900 turns – about 7 hours at 720 rpm.'),
      ],
      answer: { symbol: 'N', value: 300900, unit: '–' },
      compute: (g) => wohlerLife(g['σa'], g['σD'], g.ND, g.k),
    },
  ],
  exercises: [
    {
      id: 'torque-4kw',
      level: 'beginner',
      prompt: L('Двигател 4 kW върти вал с 1440 min⁻¹. Какъв момент носи валът?', 'A 4 kW motor turns a shaft at 1440 min⁻¹. What torque does the shaft carry?'),
      given: [
        { symbol: 'P', value: 4, unit: 'kW' },
        { symbol: 'n', value: 1440, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'T', unit: 'N·m' },
      hint: L('T = 9550 · P / n', 'T = 9550 · P / n'),
      explain: L('9550 · 4 / 1440 = 26,5 N·m.', '9550 · 4 / 1440 = 26.5 N·m.'),
      solve: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'moment-middle',
      level: 'intermediate',
      prompt: L('Сила 3 000 N действа по средата на вал с разстояние между лагерите 200 mm. Колко е най-големият огъващ момент?', 'A force of 3,000 N acts in the middle of a shaft with 200 mm between its bearings. What is the largest bending moment?'),
      given: [
        { symbol: 'F', value: 3000, unit: 'N' },
        { symbol: 'a', value: 100, unit: 'mm' },
        { symbol: 'L', value: 200, unit: 'mm' },
      ],
      answer: { symbol: 'M', unit: 'N·m' },
      hint: L('По средата a = b = L/2, така че M = F · L / 4.', 'In the middle a = b = L/2, so M = F · L / 4.'),
      explain: L('3 000 · 200 / 4 = 150 000 N·mm = 150 N·m.', '3,000 · 200 / 4 = 150,000 N·mm = 150 N·m.'),
      solve: (g) => simplySupportedPointLoad(g.F, g.a, g.L).Mmax,
    },
    {
      id: 'bending-30',
      level: 'intermediate',
      prompt: L('Какво огъващо напрежение дава момент 100 N·m във вал ø30?', 'What bending stress does a moment of 100 N·m give in a ø30 shaft?'),
      given: [
        { symbol: 'M', value: 100, unit: 'N·m' },
        { symbol: 'd', value: 30, unit: 'mm' },
      ],
      answer: { symbol: 'σ', unit: 'MPa' },
      hint: L('σ = 32 · M / (π · d³), M в N·mm.', 'σ = 32 · M / (π · d³), M in N·mm.'),
      explain: L('32 · 100 000 / (π · 27 000) = 37,7 MPa.', '32 · 100,000 / (π · 27,000) = 37.7 MPa.'),
      solve: (g) => shaftBendingStress(g.M, g.d),
    },
    {
      id: 'critical-fan',
      level: 'engineer',
      prompt: L(
        'Вал ø20 на лагери през 600 mm носи по средата си ротор 20 kg (196 N). При какви обороти ще стане опасен резонанс?',
        'A ø20 shaft on bearings 600 mm apart carries a 20 kg rotor (196 N) in its middle. At what speed does a dangerous resonance occur?',
      ),
      given: [
        { symbol: 'F', value: 196.2, unit: 'N' },
        { symbol: 'a', value: 300, unit: 'mm' },
        { symbol: 'L', value: 600, unit: 'mm' },
        { symbol: 'E', value: 210000, unit: 'MPa' },
        { symbol: 'd', value: 20, unit: 'mm' },
      ],
      answer: { symbol: 'n_cr', unit: 'min⁻¹' },
      hint: L('Първо провисването от теглото: y = F·a²·b² / (3·E·I·L); после n_cr = (30/π)·√(9810 / y).', 'First the sag from the weight: y = F·a²·b² / (3·E·I·L); then n_cr = (30/π)·√(9810 / y).'),
      explain: L(
        'I = 7 854 mm⁴, y = 0,535 mm, n_cr ≈ 1 290 min⁻¹. Двигател с 1 450 min⁻¹ би минавал през резонанса при всяко пускане – валът трябва да е по-дебел.',
        'I = 7,854 mm⁴, y = 0.535 mm, n_cr ≈ 1,290 min⁻¹. A 1,450 min⁻¹ motor would pass through the resonance at every start – the shaft must be thicker.',
      ),
      solve: (g) => criticalSpeed(pointLoadDeflection(g.F, g.a, g.L, g.E, g.d)),
    },
    {
      id: 'size-40',
      level: 'engineer',
      prompt: L('Колко е факторът на размера K2 за седло ø40?', 'What is the size factor K2 of a ø40 seat?'),
      given: [{ symbol: 'd', value: 40, unit: 'mm' }],
      answer: { symbol: 'K2', unit: '–' },
      hint: L('K2 = 1 − 0,2·lg(d/7,5) / lg 20', 'K2 = 1 − 0.2·lg(d/7.5) / lg 20'),
      explain: L('1 − 0,2 · lg(5,33) / lg 20 = 0,888 – дебелият вал губи около 11 % от трайната си якост.', '1 − 0.2 · lg(5.33) / lg 20 = 0.888 – the thick shaft loses about 11 % of its endurance limit.'),
      solve: (g) => sizeFactor(g.d),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Какво прави валът в модела?', 'What does the shaft of the model do?'),
      options: [L('Предава момент и носи колелото – огъва се и се усуква', 'Passes torque and carries the gear – it bends and twists'), L('Само носи колелото', 'Only carries the gear'), L('Само предава момент', 'Only passes torque')],
      correct: 0,
      explain: L('Валът се усуква от момента и се огъва от силата на зъбите.', 'The shaft is twisted by the torque and bent by the tooth force.'),
    },
    {
      level: 'beginner',
      q: L('Защо валът е стъпаловиден?', 'Why is the shaft stepped?'),
      options: [L('Всяко рамо е упор за лагер или колело, а всяка част има свой диаметър', 'Each shoulder is a stop for a bearing or a gear, and each part has its own diameter'), L('За да е по-лек', 'To make it lighter'), L('За красота', 'For looks')],
      correct: 0,
      explain: L('Стъпалата позволяват частите да се надяват една след друга и да опират точно където трябва.', 'The steps let the parts go on one after another and stop exactly where they should.'),
    },
    {
      level: 'beginner',
      q: L('Кой лагер носи повече в модела?', 'Which bearing carries more in the model?'),
      options: [L('A – по-близкият до колелото', 'A – the one nearer the gear'), L('B', 'B'), L('Поравно', 'They share equally')],
      correct: 0,
      explain: L('RA = F · b / L: колкото по-близо е силата, толкова по-голям е делът на лагера.', 'RA = F · b / L: the nearer the force, the bigger the bearing’s share.'),
    },
    {
      level: 'intermediate',
      q: L('Къде е най-големият огъващ момент на вал с една сила между лагерите?', 'Where is the largest bending moment of a shaft with one force between its bearings?'),
      options: [L('Под силата', 'Under the force'), L('В лагерите', 'At the bearings'), L('В края на вала', 'At the shaft end')],
      correct: 0,
      explain: L('В лагерите моментът е нула; расте линейно до силата.', 'At the bearings the moment is zero; it grows linearly up to the force.'),
    },
    {
      level: 'intermediate',
      q: L('Диаметърът на вала се увеличи два пъти. Колко пъти пада огъващото напрежение?', 'The shaft diameter is doubled. By how much does the bending stress drop?'),
      options: [L('8 пъти', '8 times'), L('2 пъти', '2 times'), L('4 пъти', '4 times')],
      correct: 0,
      explain: L('σ = 32·M/(π·d³): напрежението пада с куба на диаметъра.', 'σ = 32·M/(π·d³): the stress drops with the cube of the diameter.'),
    },
    {
      level: 'intermediate',
      q: L('Защо опора B е плаваща?', 'Why is support B a floating one?'),
      options: [L('За да може валът да се удължава при загряване, без да натоварва лагерите', 'So the shaft can grow as it warms without loading the bearings'), L('За да се сменя лагерът по-лесно', 'To change the bearing more easily'), L('За да се върти по-леко', 'So it turns more easily')],
      correct: 0,
      explain: L('Стоманен вал 120 mm се удължава с около 0,07 mm при 50 K – две неподвижни опори биха го притиснали.', 'A 120 mm steel shaft grows about 0.07 mm at 50 K – two locating supports would squeeze it.'),
    },
    {
      level: 'engineer',
      q: L('Защо валовете се чупят от умора, макар напрежението да е постоянно?', 'Why do shafts fail in fatigue although the stress is steady?'),
      options: [L('Огъването с въртене сменя опън и натиск във всяко влакно при всеки оборот', 'Bending while turning swaps tension and compression in every fibre once a turn'), L('Заради вибрациите на двигателя', 'Because of motor vibration'), L('Моментът пулсира', 'The torque pulses')],
      correct: 0,
      explain: L('Огъващото напрежение е неподвижно спрямо силата, но валът се върти под него – за материала то е знакопроменливо.', 'The bending stress stands still relative to the force, but the shaft turns under it – for the material it alternates.'),
    },
    {
      level: 'engineer',
      q: L('Какво става, ако работните обороти са близо до критичните?', 'What happens if the running speed is near the critical speed?'),
      options: [L('Валът резонира и огъването расте неограничено', 'The shaft resonates and its bending grows without limit'), L('Нищо', 'Nothing'), L('Лагерите се охлаждат', 'The bearings run cooler')],
      correct: 0,
      explain: L('Работи се поне 20–30 % под или над критичните обороти и през тях се минава бързо.', 'One runs at least 20–30 % below or above the critical speed and passes through it quickly.'),
    },
    {
      level: 'engineer',
      q: L('Защо валът в модела е ø40, а якостта иска само ø27?', 'Why is the model’s shaft ø40 when strength asks only for ø27?'),
      options: [L('Диаметрите идват от лагерите, рамото и шпонката, а коравината печели', 'The diameters come from the bearings, the collar and the key, and stiffness gains'), L('Грешка в проекта', 'A design error'), L('За да е по-тежък', 'To make it heavier')],
      correct: 0,
      explain: L('Лагерът 6207 иска ø35, рамото за него ø44 – колелото сяда между тях на ø40.', 'The 6207 bearing asks for ø35, its collar ø44 – the gear sits between on ø40.'),
    },
    {
      level: 'beginner',
      q: L('Моментът расте над номиналния. Кое поддава първо във вала от модела?', 'The torque grows past the nominal one. What gives way first on the shaft of the model?'),
      options: [L('Шпонките', 'The keys'), L('Седлото на вала', 'The shaft seat'), L('Зъбът на колелото', 'A tooth of the gear')],
      correct: 0,
      explain: L('Шпонките се смачкват при 706 N·m – слабото звено е евтиното и лесно сменяемо.', 'The keys crush at 706 N·m – the weak link is the cheap one that is easy to replace.'),
    },
    {
      level: 'intermediate',
      q: L('Какво показва кривата на Wöhler?', 'What does the Wöhler curve show?'),
      options: [L('Колко цикъла издържа детайлът при дадена амплитуда', 'How many cycles a part survives at a given amplitude'), L('Как моментът зависи от оборотите', 'How the torque depends on the speed'), L('Как валът провисва под товар', 'How the shaft sags under load')],
      correct: 0,
      explain: L('Под трайната якост σD детайлът издържа безкрай; над нея животът пада стръмно с амплитудата.', 'Below the endurance limit σD the part lasts for ever; above it the life falls steeply with the amplitude.'),
    },
    {
      level: 'engineer',
      q: L('Кое НЕ сваля трайната якост на седлото по DIN 743?', 'Which of these does NOT lower the endurance limit of the seat after DIN 743?'),
      options: [L('Шлифоване на повърхността', 'Grinding the surface'), L('Шпонков канал', 'A keyway'), L('По-голям диаметър', 'A larger diameter')],
      correct: 0,
      explain: L('Шлифоването прави повърхността гладка – KF расте към 1. Каналът (βk) и размерът (K2) свалят σD.', 'Grinding makes the surface smooth – KF approaches 1. The keyway (βk) and the size (K2) lower σD.'),
    },
  ],
};
