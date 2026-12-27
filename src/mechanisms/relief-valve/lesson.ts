/**
 * Lesson on helical compression springs at three levels (docs/education-framework.md), told through a direct-acting
 * relief valve: what a spring does in a machine, the balance of the poppet, the rate, the stress in the wire and the
 * Bergsträsser factor, the solid length and the gaps, the setting with the screw, buckling and the seating of the
 * ends, the p–Q characteristic and the natural frequency, and what goes wrong in service. Every worked problem is
 * recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import {
  forceFromPressure,
  hydraulicPowerKw,
  pistonArea,
  poppetLift,
  springBucklingDeflection,
  springMinGaps,
  springRate,
  springSolidLength,
  springStress,
} from '../../core/engineering';
import { E_WIRE, G_WIRE, SCREW, SPRING, V0, WIRE } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
/** A spring with only the numbers a formula needs (the rest do not enter it). */
const spec = (d: number, D: number, n = 1, L0 = 100, G = G_WIRE) => ({ d, D, nActive: n, L0, G });

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Винтовата натискна пружина** е тел, навита на спирала с разстояние между навивките. Натисната, тя се скъсява и връща сила, пропорционална на скъсяването.',
        'A **helical compression spring** is wire coiled into a helix with gaps between the coils. Pressed, it gets shorter and pushes back with a force in proportion to how much shorter it is.',
      ),
      p(
        `В модела пружината държи затворен предпазния клапан на хидравличен агрегат: конус ø${8} на седло, пружина от тел ø${SPRING.d} и регулиращ винт отгоре. Клапанът отваря при ${V0.cfg.setBar} bar.`,
        `In the model the spring holds shut the relief valve of a hydraulic power unit: a cone on a ø8 seat, a spring of ø${SPRING.d} wire and an adjusting screw on top. The valve opens at ${V0.cfg.setBar} bar.`,
        'intermediate',
      ),
      p(
        'Пружините биват натискни, опънни, усукващи (торсионни), тарелкови и плоски. Винтовата натискна е най-честата: тя е евтина, предвидима и при претоварване просто ляга на блок.',
        'Springs come as compression, extension, torsion, disc (Belleville) and flat springs. The helical compression spring is the most common: it is cheap, predictable and when overloaded it simply goes solid.',
        'engineer',
      ),
    ],
    purpose: [
      p(
        'Да даде точна сила на точно място: да държи клапан затворен, да притиска съединител, да връща лост, да поема удар.',
        'To give a known force in a known place: to hold a valve shut, to press a clutch, to return a lever, to soak up a shock.',
      ),
      p(
        'В предпазния клапан силата на пружината е мярката за налягането: тя решава при колко bar маслото ще отиде в резервоара вместо да спука маркуч или помпа.',
        'In a relief valve the force of the spring is the measure of the pressure: it decides at how many bar the oil goes to the tank instead of bursting a hose or a pump.',
        'intermediate',
      ),
    ],
    components: [
      p(
        'Корпус (блок) със седло, конус (затвор), пружина, горна опорна шайба, капак, регулиращ винт с контрагайка и уплътнение под капака.',
        'A block with the seat, the poppet (cone), the spring, an upper spring plate, the bonnet, the adjusting screw with its lock nut and a seal under the bonnet.',
      ),
      p(
        `Пружината: тел ${WIRE.grade} по EN 10270-1, d = ${SPRING.d} mm, среден диаметър D = ${SPRING.D} mm, ${SPRING.nActive} работни и ${SPRING.nTotal} общо навивки, свободна дължина L₀ = ${SPRING.L0} mm. Двата края са затворени и шлифовани.`,
        `The spring: ${WIRE.grade} wire to EN 10270-1, d = ${SPRING.d} mm, mean diameter D = ${SPRING.D} mm, ${SPRING.nActive} active and ${SPRING.nTotal} coils in all, free length L₀ = ${SPRING.L0} mm. Both ends are closed and ground.`,
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Маслото натиска конуса нагоре с p·A, пружината – надолу. Докато пружината е по-силна, клапанът е затворен; щом налягането я надвие, конусът се вдига и маслото изтича към резервоара.',
        'The oil pushes the poppet up with p·A, the spring pushes it down. While the spring is stronger the valve is shut; once the pressure beats it, the poppet lifts and the oil escapes to the tank.',
      ),
      p(
        `Пружината е сгъстена предварително с s₁ = ${nb(V0.s1, 1)} mm, за да натиска с F₁ = ${nb(V0.F1, 0)} N още при затворен клапан. При отваряне тя се сгъстява само с още ${nb(V0.lift, 2)} mm, затова налягането почти не расте.`,
        `The spring is squeezed beforehand by s₁ = ${ne(V0.s1, 1)} mm so that it presses with F₁ = ${ne(V0.F1, 0)} N while the valve is still shut. When it opens it is squeezed only ${ne(V0.lift, 2)} mm more, so the pressure hardly rises.`,
        'intermediate',
      ),
      p(
        'Телта на натисната пружина не се огъва, а се **усуква**: всяка навивка е като торсионен вал с рамо D/2. Затова коравината зависи от модула на хлъзгане G, а напрежението е тангенциално.',
        'The wire of a compressed spring is not bent but **twisted**: each coil is like a torsion bar with a lever of D/2. That is why the rate depends on the shear modulus G and the stress is a shear stress.',
        'engineer',
      ),
    ],
    sequence: [
      p(
        'Помпата подава масло, цилиндърът стига края на хода си и налягането расте. При настройката конусът се отлепва, маслото минава през процепа към T, налягането спира да расте. Щом разпределителят пусне маслото другаде, налягането пада и пружината затваря клапана.',
        'The pump delivers oil, the cylinder reaches the end of its stroke and the pressure builds. At the setting the poppet lifts off, the oil passes through the gap to T and the pressure stops rising. As soon as the directional valve sends the oil elsewhere, the pressure falls and the spring shuts the valve.',
      ),
      p(
        'Настройка: капакът се завива с развит винт, на стенд с манометър винтът се завива, докато клапанът отвори при желаното налягане, после контрагайката се затяга при задържан винт.',
        'Setting: the bonnet is screwed in with the screw backed off; on a bench with a gauge the screw is turned in until the valve opens at the wanted pressure, then the lock nut is tightened while the screw is held.',
        'intermediate',
      ),
    ],
    applications: [
      p(
        'Предпазни и редуциращи клапани, възвратни клапани, клапани на двигатели, съединители и спирачки, амортисьори, ключове и бутони, затягащи елементи.',
        'Relief and pressure-reducing valves, check valves, engine valves, clutches and brakes, shock absorbers, switches and buttons, clamping elements.',
      ),
      p(
        'Пружина с малка коравина и голямо предварително сгъстяване дава почти постоянна сила – затова клапаните и съединителите имат дълги пружини, сгъстени предварително.',
        'A soft spring with a large preload gives an almost constant force – that is why valves and clutches have long springs squeezed beforehand.',
        'intermediate',
      ),
    ],
    advantages: [
      p('Проста, евтина, предвидима: силата се смята точно и се проверява с везна и шублер.', 'Simple, cheap, predictable: the force is calculated exactly and checked with a scale and a caliper.'),
      p(
        'Ако пружината е блокоустойчива, претоварването не я поврежда: тя просто ляга на блок. Счупена натискна пружина обикновено продължава да държи – само по-слабо.',
        'If the spring is solid-safe an overload does not harm it: it simply goes solid. A broken compression spring usually goes on holding – only more weakly.',
        'intermediate',
      ),
    ],
    disadvantages: [
      p('Силата зависи от сгъстяването: при отваряне налягането леко расте.', 'The force depends on the squeeze: the pressure rises a little as the valve opens.'),
      p(
        'Пружината има маса и собствена честота: ако пулсациите на помпата стигнат до нея, навивките трептят и клапанът „пее“. Дълга тънка пружина може да се изкълчи.',
        'A spring has mass and a natural frequency: if the pump’s pulsation reaches it, the coils vibrate and the valve “sings”. A long slender spring can buckle.',
        'engineer',
      ),
    ],
    failures: [
      p(
        '**Сядане**: пружина, натоварена над допустимото, се скъсява завинаги – настройката пада. **Умора**: при чести отваряния телта се пука отвътре на навивката, където напрежението е най-голямо.',
        '**Setting (relaxation)**: a spring loaded above its limit gets shorter for good – the setting drops. **Fatigue**: with frequent openings the wire cracks on the inside of the coil, where the stress is highest.',
      ),
      p(
        'Мръсотия по седлото – клапанът капе и маслото се грее. Забравено уплътнение – масло по агрегата. Развит винт без контрагайка – настройката „пълзи“ от вибрациите.',
        'Dirt on the seat – the valve drips and the oil warms up. A forgotten seal – oil over the power unit. A screw with no lock nut – the setting creeps from the vibration.',
        'intermediate',
      ),
      p(
        'Корозия и драскотини по телта стават начало на пукнатина; пружините за клапани затова се правят от патентована или маслено закалена тел и понякога се дробеструйват.',
        'Corrosion and nicks on the wire start cracks; valve springs are therefore made of patented or oil-tempered wire and are sometimes shot peened.',
        'engineer',
      ),
    ],
    diagnostics: [
      p(
        `Свободната дължина L₀ се мери с шублер: тази пружина трябва да е ${SPRING.L0} mm. По-къса – седнала е.`,
        `The free length L₀ is measured with a caliper: this spring must be ${SPRING.L0} mm. Shorter – it has set.`,
      ),
      p(
        `Силата при работната дължина се мери на везна или стенд: при L₁ = ${nb(V0.L1, 1)} mm пружината трябва да дава ${nb(V0.F1, 0)} N. Перпендикулярността се проверява с ъгъл – наклонена пружина търка в капака.`,
        `The force at the working length is checked on a scale or a tester: at L₁ = ${ne(V0.L1, 1)} mm the spring must give ${ne(V0.F1, 0)} N. Squareness is checked with a square – a tilted spring rubs on the bonnet.`,
        'intermediate',
      ),
    ],
    maintenance: [
      p(
        'Клапанът се проверява по манометър при всеки сервиз: отваря ли при настройката, затваря ли плътно. Настройката се пломбира или заключва с контрагайката.',
        'The valve is checked by a gauge at every service: does it open at its setting, does it shut tight. The setting is sealed or locked with the lock nut.',
      ),
      p(
        'Пружина се сменя с пружина със същите d, D, n и L₀ – а не „подобна“. Пружина не се реже и не се разтяга, за да „стане“.',
        'A spring is replaced by one with the same d, D, n and L₀ – not a “similar” one. A spring is never cut or stretched to make it fit.',
        'intermediate',
      ),
    ],
  },
  formulas: [
    {
      id: 'set',
      name: L('Налягане на отваряне', 'Opening pressure'),
      expression: 'p_set = F₁ / A,  A = π · d_s² / 4',
      symbols: [
        { symbol: 'F₁', meaning: L('сила на пружината при затворен клапан', 'force of the spring with the valve shut'), unit: 'N' },
        { symbol: 'd_s', meaning: L('диаметър на седлото', 'seat diameter'), unit: 'mm' },
        { symbol: 'p_set', meaning: L('налягане на отваряне (1 MPa = 10 bar)', 'opening pressure (1 MPa = 10 bar)'), unit: 'MPa' },
      ],
      level: 'beginner',
    },
    {
      id: 'rate',
      name: L('Коравина на винтова пружина', 'Rate of a helical spring'),
      expression: 'R = G · d⁴ / (8 · D³ · n),  F = R · s',
      symbols: [
        { symbol: 'G', meaning: L('модул на хлъзгане на телта', 'shear modulus of the wire'), unit: 'MPa' },
        { symbol: 'd', meaning: L('диаметър на телта', 'wire diameter'), unit: 'mm' },
        { symbol: 'D', meaning: L('среден диаметър на навивката', 'mean coil diameter'), unit: 'mm' },
        { symbol: 'n', meaning: L('брой работни навивки', 'number of active coils'), unit: '–' },
        { symbol: 's', meaning: L('сгъстяване', 'deflection'), unit: 'mm' },
      ],
      level: 'beginner',
      source: 'EN 13906-1',
    },
    {
      id: 'stress',
      name: L('Тангенциално напрежение в телта', 'Shear stress in the wire'),
      expression: 'τ = 8 · F · D / (π · d³),  τk = k · τ,  k = (w + 0,5) / (w − 0,75),  w = D / d',
      symbols: [
        { symbol: 'w', meaning: L('индекс на пружината', 'spring index'), unit: '–' },
        { symbol: 'k', meaning: L('коефициент на Бергщрасер (кривина на телта)', 'Bergsträsser factor (curvature of the wire)'), unit: '–' },
        { symbol: 'τ', meaning: L('напрежение за статична проверка (≤ 0,5·Rm)', 'stress for the static check (≤ 0.5·Rm)'), unit: 'MPa' },
      ],
      level: 'intermediate',
      source: 'EN 13906-1',
    },
    {
      id: 'solid',
      name: L('Блокова дължина и минимални хлабини', 'Solid length and smallest gaps'),
      expression: 'Lc = n_t · d,  Sa = (0,0015 · D² / d + 0,1 · d) · n,  L₂ ≥ Lc + Sa',
      symbols: [
        { symbol: 'n_t', meaning: L('общ брой навивки (с крайните)', 'total number of coils (with the end coils)'), unit: '–' },
        { symbol: 'Sa', meaning: L('сума от минималните хлабини между работните навивки', 'sum of the smallest gaps between the active coils'), unit: 'mm' },
        { symbol: 'L₂', meaning: L('най-късата работна дължина', 'shortest working length'), unit: 'mm' },
      ],
      level: 'intermediate',
      source: 'EN 13906-1',
    },
    {
      id: 'screw',
      name: L('Настройка с винта', 'Setting with the screw'),
      expression: 'Δp = R · P_h · N / A',
      symbols: [
        { symbol: 'P_h', meaning: L('стъпка на резбата', 'pitch of the thread'), unit: 'mm' },
        { symbol: 'N', meaning: L('обороти на винта', 'turns of the screw'), unit: '–' },
      ],
      level: 'intermediate',
    },
    {
      id: 'buckling',
      name: L('Деформация на изкълчване', 'Buckling deflection'),
      expression: 's_K = L₀ · 0,5 / (1 − G/E) · [1 − √(1 − (1 − G/E) / (0,5 + G/E) · (π · D / (ν · L₀))²)]',
      symbols: [
        { symbol: 'ν', meaning: L('коефициент на опиране на краищата (0,5 … 2)', 'seating coefficient of the ends (0.5 … 2)'), unit: '–' },
        { symbol: 'E', meaning: L('модул на еластичност', 'elastic modulus'), unit: 'MPa' },
        { symbol: 's_K', meaning: L('сгъстяване, при което пружината се изкълчва', 'deflection at which the spring buckles'), unit: 'mm' },
      ],
      level: 'engineer',
      source: 'EN 13906-1',
    },
    {
      id: 'flow',
      name: L('Дебит през конусен процеп', 'Flow through a poppet gap'),
      expression: 'Q = C_d · π · d_s · h · sin α · √(2 · Δp / ρ)',
      symbols: [
        { symbol: 'C_d', meaning: L('коефициент на изтичане', 'discharge coefficient'), unit: '–' },
        { symbol: 'h', meaning: L('ход на конуса', 'lift of the poppet'), unit: 'mm' },
        { symbol: 'α', meaning: L('половината ъгъл на конуса', 'half angle of the cone'), unit: '°' },
        { symbol: 'ρ', meaning: L('плътност на маслото', 'density of the oil'), unit: 'kg/m³' },
      ],
      level: 'engineer',
    },
    {
      id: 'surge',
      name: L('Собствена честота на пружината', 'Natural frequency of the spring'),
      expression: 'f = d / (2π · n · D²) · √(G / (2ρ))',
      symbols: [
        { symbol: 'f', meaning: L('първа собствена честота (двата края закрепени)', 'first natural frequency (both ends held)'), unit: 'Hz' },
        { symbol: 'ρ', meaning: L('плътност на стоманата, 7850', 'density of steel, 7850'), unit: 'kg/m³' },
      ],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'force-model',
      title: L('Сила на пружината за 100 bar', 'Spring force for 100 bar'),
      level: 'beginner',
      given: [
        { symbol: 'd_s', value: 8, unit: 'mm' },
        { symbol: 'p', value: 10, unit: 'MPa' },
      ],
      steps: [
        L('A = π · 8² / 4 = 50,27 mm². 100 bar = 10 MPa = 10 N/mm².', 'A = π · 8² / 4 = 50.27 mm². 100 bar = 10 MPa = 10 N/mm².'),
        L('F₁ = p · A = 10 · 50,27 = 502,7 N – колкото тежат 51 kg.', 'F₁ = p · A = 10 · 50.27 = 502.7 N – the weight of 51 kg.'),
      ],
      answer: { symbol: 'F₁', value: 502.65, unit: 'N' },
      compute: (g) => forceFromPressure(g.p, pistonArea(g.d_s)),
    },
    {
      id: 'rate-model',
      title: L('Коравина на пружината', 'Rate of the spring'),
      level: 'beginner',
      given: [
        { symbol: 'G', value: G_WIRE, unit: 'MPa' },
        { symbol: 'd', value: SPRING.d, unit: 'mm' },
        { symbol: 'D', value: SPRING.D, unit: 'mm' },
        { symbol: 'n', value: SPRING.nActive, unit: '–' },
      ],
      steps: [
        L('R = 81 500 · 4⁴ / (8 · 25³ · 7) = 81 500 · 256 / 875 000 = 23,84 N/mm.', 'R = 81 500 · 4⁴ / (8 · 25³ · 7) = 81 500 · 256 / 875 000 = 23.84 N/mm.'),
        L('За F₁ = 502,7 N: s₁ = 502,7 / 23,84 = 21,1 mm – пружината се сгъстява от 70 на 48,9 mm.', 'For F₁ = 502.7 N: s₁ = 502.7 / 23.84 = 21.1 mm – the spring is squeezed from 70 to 48.9 mm.'),
      ],
      answer: { symbol: 'R', value: 23.84, unit: 'N/mm' },
      compute: (g) => springRate(spec(g.d, g.D, g.n, 100, g.G)),
    },
    {
      id: 'stress-model',
      title: L('Напрежение в телта при настройката', 'Stress in the wire at the setting'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: 502.65, unit: 'N' },
        { symbol: 'D', value: SPRING.D, unit: 'mm' },
        { symbol: 'd', value: SPRING.d, unit: 'mm' },
      ],
      steps: [
        L('τ = 8 · 502,65 · 25 / (π · 4³) = 100 530 / 201,1 = 500 MPa.', 'τ = 8 · 502.65 · 25 / (π · 4³) = 100 530 / 201.1 = 500 MPa.'),
        L('w = 25 / 4 = 6,25; k = 6,75 / 5,5 = 1,227. Върхът отвътре на навивката: τk = 1,227 · 500 = 614 MPa.', 'w = 25 / 4 = 6.25; k = 6.75 / 5.5 = 1.227. The peak inside the coil: τk = 1.227 · 500 = 614 MPa.'),
        L('Тел DH ø4: Rm ≥ 1740 MPa, статично τ ≤ 0,5 · 1740 = 870 MPa. Сигурност 870 / 500 = 1,74.', 'DH wire ø4: Rm ≥ 1740 MPa, static τ ≤ 0.5 · 1740 = 870 MPa. Safety 870 / 500 = 1.74.'),
      ],
      answer: { symbol: 'τ', value: 500.0, unit: 'MPa' },
      compute: (g) => springStress(spec(g.d, g.D), g.F, false),
    },
    {
      id: 'solid-model',
      title: L('Блокова дължина и хлабини', 'Solid length and gaps'),
      level: 'intermediate',
      given: [
        { symbol: 'd', value: SPRING.d, unit: 'mm' },
        { symbol: 'D', value: SPRING.D, unit: 'mm' },
        { symbol: 'n', value: SPRING.nActive, unit: '–' },
      ],
      steps: [
        L('Lc = 9 · 4 = 36 mm (затворени, шлифовани краища).', 'Lc = 9 · 4 = 36 mm (closed, ground ends).'),
        L('Sa = (0,0015 · 625 / 4 + 0,1 · 4) · 7 = (0,234 + 0,4) · 7 = 4,44 mm.', 'Sa = (0.0015 · 625 / 4 + 0.1 · 4) · 7 = (0.234 + 0.4) · 7 = 4.44 mm.'),
        L('Най-късата работна дължина трябва да е ≥ 36 + 4,44 = 40,4 mm. При пълен дебит L₂ = 48,7 mm – има резерв.', 'The shortest working length must be ≥ 36 + 4.44 = 40.4 mm. At full flow L₂ = 48.7 mm – there is margin.'),
      ],
      answer: { symbol: 'Sa', value: 4.44, unit: 'mm' },
      compute: (g) => springMinGaps({ d: g.d, D: g.D, nActive: g.n }),
    },
    {
      id: 'turn-model',
      title: L('Колко bar е един оборот', 'How many bar is one turn'),
      level: 'intermediate',
      given: [
        { symbol: 'R', value: 23.84, unit: 'N/mm' },
        { symbol: 'P_h', value: SCREW.pitch, unit: 'mm' },
        { symbol: 'A', value: 50.27, unit: 'mm²' },
      ],
      steps: [
        L('Един оборот сгъстява пружината с 1,5 mm: ΔF = 23,84 · 1,5 = 35,8 N.', 'One turn squeezes the spring 1.5 mm: ΔF = 23.84 · 1.5 = 35.8 N.'),
        L('Δp = 35,8 / 50,27 = 0,711 MPa = 7,1 bar на оборот.', 'Δp = 35.8 / 50.27 = 0.711 MPa = 7.1 bar a turn.'),
      ],
      answer: { symbol: 'Δp', value: 7.11, unit: 'bar' },
      compute: (g) => (g.R * g.P_h) / g.A / 0.1,
    },
    {
      id: 'buckle-model',
      title: L('Изкълчване на пружина на сфери', 'Buckling of a spring on balls'),
      level: 'engineer',
      given: [
        { symbol: 'L₀', value: SPRING.L0, unit: 'mm' },
        { symbol: 'D', value: SPRING.D, unit: 'mm' },
        { symbol: 'ν', value: 1, unit: '–' },
        { symbol: 'G', value: G_WIRE, unit: 'MPa' },
        { symbol: 'E', value: E_WIRE, unit: 'MPa' },
      ],
      steps: [
        L('G / E = 81 500 / 206 000 = 0,396. π · D / (ν · L₀) = π · 25 / 70 = 1,122.', 'G / E = 81 500 / 206 000 = 0.396. π · D / (ν · L₀) = π · 25 / 70 = 1.122.'),
        L('(1 − 0,396) / (0,5 + 0,396) · 1,122² = 0,674 · 1,259 = 0,849; √(1 − 0,849) = 0,389.', '(1 − 0.396) / (0.5 + 0.396) · 1.122² = 0.674 · 1.259 = 0.849; √(1 − 0.849) = 0.389.'),
        L('s_K = 70 · 0,5 / 0,604 · (1 − 0,389) = 35,4 mm. На сфери пружината би се изкълчила далеч след s₁ = 21,1 mm; с водени краища (ν = 0,5) – никога.', 's_K = 70 · 0.5 / 0.604 · (1 − 0.389) = 35.4 mm. On balls the spring would buckle well beyond s₁ = 21.1 mm; with guided ends (ν = 0.5) – never.'),
      ],
      answer: { symbol: 's_K', value: 35.44, unit: 'mm' },
      compute: (g) => springBucklingDeflection({ D: g.D, L0: g['L₀'], G: g.G }, g.E, g['ν']),
    },
    {
      id: 'lift-model',
      title: L('Ход на конуса при пълен дебит', 'Lift of the poppet at full flow'),
      level: 'engineer',
      given: [
        { symbol: 'd_s', value: 8, unit: 'mm' },
        { symbol: 'Q', value: V0.cfg.flow, unit: 'l/min' },
        { symbol: 'α', value: 45, unit: '°' },
        { symbol: 'Δp', value: 10, unit: 'MPa' },
      ],
      steps: [
        L('Скорост в процепа: √(2 · 10⁷ / 870) = 151,6 m/s. Q = 30 l/min = 5,0 · 10⁻⁴ m³/s.', 'Speed in the gap: √(2 · 10⁷ / 870) = 151.6 m/s. Q = 30 L/min = 5.0 · 10⁻⁴ m³/s.'),
        L('h = Q / (C_d · π · d_s · sin α · v) = 5,0 · 10⁻⁴ / (0,7 · π · 0,008 · 0,707 · 151,6) = 0,265 mm.', 'h = Q / (C_d · π · d_s · sin α · v) = 5.0 · 10⁻⁴ / (0.7 · π · 0.008 · 0.707 · 151.6) = 0.265 mm.'),
        L('Пружината се сгъстява с още 0,265 mm: +6,3 N, налягането расте с около 1,25 bar.', 'The spring is squeezed 0.265 mm more: +6.3 N, the pressure rises by about 1.25 bar.'),
      ],
      answer: { symbol: 'h', value: 0.2651, unit: 'mm' },
      compute: (g) => poppetLift(g.d_s, g.Q, g['α'], g['Δp']),
    },
  ],
  exercises: [
    {
      id: 'force-160',
      level: 'beginner',
      prompt: L('Клапан със седло ø10 трябва да отваря при 160 bar. С каква сила трябва да натиска пружината?', 'A valve with a ø10 seat must open at 160 bar. With what force must the spring press?'),
      given: [
        { symbol: 'd_s', value: 10, unit: 'mm' },
        { symbol: 'p', value: 160, unit: 'bar' },
      ],
      answer: { symbol: 'F₁', unit: 'N' },
      hint: L('160 bar = 16 MPa; F = p · π · d² / 4', '160 bar = 16 MPa; F = p · π · d² / 4'),
      explain: L('A = 78,54 mm²; F = 16 · 78,54 = 1257 N.', 'A = 78.54 mm²; F = 16 · 78.54 = 1257 N.'),
      solve: (g) => forceFromPressure(g.p * 0.1, pistonArea(g.d_s)),
    },
    {
      id: 'rate-5',
      level: 'beginner',
      prompt: L('Пружина от тел ø5 с D = 32 mm и 8 работни навивки. Каква е коравината ѝ (G = 81 500 MPa)?', 'A spring of ø5 wire with D = 32 mm and 8 active coils. What is its rate (G = 81 500 MPa)?'),
      given: [
        { symbol: 'd', value: 5, unit: 'mm' },
        { symbol: 'D', value: 32, unit: 'mm' },
        { symbol: 'n', value: 8, unit: '–' },
      ],
      answer: { symbol: 'R', unit: 'N/mm' },
      hint: L('R = G · d⁴ / (8 · D³ · n)', 'R = G · d⁴ / (8 · D³ · n)'),
      explain: L('81 500 · 625 / (8 · 32 768 · 8) = 24,3 N/mm.', '81 500 · 625 / (8 · 32 768 · 8) = 24.3 N/mm.'),
      solve: (g) => springRate(spec(g.d, g.D, g.n)),
    },
    {
      id: 'solid-11',
      level: 'intermediate',
      prompt: L('Пружина от тел ø3 има 11 навивки общо, краищата са затворени и шлифовани. Каква е блоковата ѝ дължина?', 'A spring of ø3 wire has 11 coils in all, its ends closed and ground. What is its solid length?'),
      given: [
        { symbol: 'd', value: 3, unit: 'mm' },
        { symbol: 'n_t', value: 11, unit: '–' },
      ],
      answer: { symbol: 'Lc', unit: 'mm' },
      hint: L('Lc = n_t · d', 'Lc = n_t · d'),
      explain: L('11 · 3 = 33 mm.', '11 · 3 = 33 mm.'),
      solve: (g) => springSolidLength({ d: g.d, nActive: g.n_t - 2, nTotal: g.n_t }),
    },
    {
      id: 'stress-300',
      level: 'intermediate',
      prompt: L('Пружина с d = 3 и D = 18 mm носи 300 N. Какво е напрежението τ без коефициента k?', 'A spring with d = 3 and D = 18 mm carries 300 N. What is the stress τ without the factor k?'),
      given: [
        { symbol: 'F', value: 300, unit: 'N' },
        { symbol: 'D', value: 18, unit: 'mm' },
        { symbol: 'd', value: 3, unit: 'mm' },
      ],
      answer: { symbol: 'τ', unit: 'MPa' },
      hint: L('τ = 8 · F · D / (π · d³)', 'τ = 8 · F · D / (π · d³)'),
      explain: L('8 · 300 · 18 / (π · 27) = 43 200 / 84,8 = 509 MPa.', '8 · 300 · 18 / (π · 27) = 43 200 / 84.8 = 509 MPa.'),
      solve: (g) => springStress(spec(g.d, g.D), g.F, false),
    },
    {
      id: 'gaps-10',
      level: 'engineer',
      prompt: L('Пружина d = 3, D = 20 mm, 10 работни навивки. Каква сума от хлабини Sa трябва да остане при най-късата работна дължина?', 'A spring d = 3, D = 20 mm, 10 active coils. What sum of gaps Sa must stay at the shortest working length?'),
      given: [
        { symbol: 'd', value: 3, unit: 'mm' },
        { symbol: 'D', value: 20, unit: 'mm' },
        { symbol: 'n', value: 10, unit: '–' },
      ],
      answer: { symbol: 'Sa', unit: 'mm' },
      hint: L('Sa = (0,0015 · D² / d + 0,1 · d) · n', 'Sa = (0.0015 · D² / d + 0.1 · d) · n'),
      explain: L('(0,0015 · 400 / 3 + 0,3) · 10 = (0,2 + 0,3) · 10 = 5,0 mm.', '(0.0015 · 400 / 3 + 0.3) · 10 = (0.2 + 0.3) · 10 = 5.0 mm.'),
      solve: (g) => springMinGaps({ d: g.d, D: g.D, nActive: g.n }),
    },
    {
      id: 'heat-60',
      level: 'engineer',
      prompt: L('Помпа 60 l/min прелива цялото си масло през клапан, настроен на 160 bar. Колко топлина отива в маслото?', 'A 60 L/min pump spills all its oil over a valve set to 160 bar. How much heat goes into the oil?'),
      given: [
        { symbol: 'p', value: 160, unit: 'bar' },
        { symbol: 'Q', value: 60, unit: 'l/min' },
      ],
      answer: { symbol: 'P', unit: 'kW' },
      hint: L('P[kW] = p[MPa] · Q[l/min] / 60', 'P[kW] = p[MPa] · Q[L/min] / 60'),
      explain: L('16 · 60 / 60 = 16 kW – колкото голяма печка; без охладител маслото кипва за минути.', '16 · 60 / 60 = 16 kW – a large heater; without a cooler the oil overheats in minutes.'),
      solve: (g) => hydraulicPowerKw(g.p * 0.1, g.Q),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Кое държи предпазния клапан затворен?', 'What holds the relief valve shut?'),
      options: [L('Силата на пружината', 'The force of the spring'), L('Налягането на маслото', 'The pressure of the oil'), L('Теглото на конуса', 'The weight of the poppet')],
      correct: 0,
      explain: L('Пружината натиска конуса към седлото; налягането го бута нагоре. Теглото на конуса е пренебрежимо.', 'The spring presses the poppet onto its seat; the pressure pushes it up. The weight of the poppet is negligible.'),
    },
    {
      level: 'beginner',
      q: L('Как се вдига настройката на клапана?', 'How is the setting of the valve raised?'),
      options: [L('Винтът се завива навътре', 'The screw is turned in'), L('Винтът се развива', 'The screw is backed off'), L('Сменя се уплътнението', 'The seal is changed')],
      correct: 0,
      explain: L('Завит навътре, винтът сгъстява пружината повече – силата ѝ расте, а с нея и налягането на отваряне.', 'Turned in, the screw squeezes the spring more – its force grows, and with it the opening pressure.'),
    },
    {
      level: 'beginner',
      q: L('Пружина от същата тел, но с два пъти по-голям D. Каква е коравината?', 'A spring of the same wire, but with twice the D. What is its rate?'),
      options: [L('8 пъти по-малка', '8 times lower'), L('2 пъти по-малка', '2 times lower'), L('2 пъти по-голяма', '2 times higher')],
      correct: 0,
      explain: L('D е на трета степен в знаменателя: 2³ = 8.', 'D is cubed in the denominator: 2³ = 8.'),
    },
    {
      level: 'intermediate',
      q: L('Защо пружината е сгъстена предварително с 21 mm, а не стои свободна?', 'Why is the spring squeezed 21 mm beforehand instead of standing free?'),
      options: [
        L('За да натиска с пълната сила още при затворен клапан', 'So that it presses with the full force while the valve is still shut'),
        L('За да е по-корава', 'To make it stiffer'),
        L('За да не се върти', 'So that it does not turn'),
      ],
      correct: 0,
      explain: L('Коравината не зависи от предварителното сгъстяване. То дава силата F₁; ходът при отваряне е само части от милиметъра.', 'The rate does not depend on the preload. The preload gives the force F₁; the lift on opening is only parts of a millimetre.'),
    },
    {
      level: 'intermediate',
      q: L('Къде се пука телта на уморена пружина?', 'Where does the wire of a fatigued spring crack?'),
      options: [L('Отвътре на навивката', 'On the inside of the coil'), L('Отвън на навивката', 'On the outside of the coil'), L('Само в крайните навивки', 'Only in the end coils')],
      correct: 0,
      explain: L('Отвътре телта е по-къса и огъната – напрежението е k пъти по-голямо (k = 1,23 тук).', 'On the inside the wire is shorter and curved – the stress is k times higher (k = 1.23 here).'),
    },
    {
      level: 'intermediate',
      q: L('Какво става, ако регулиращият винт се завие докрай?', 'What happens if the adjusting screw is turned all the way in?'),
      options: [
        L('Пружината ляга на блок и клапанът не може да отвори напълно', 'The spring goes solid and the valve cannot open fully'),
        L('Клапанът отваря по-рано', 'The valve opens sooner'),
        L('Нищо – има ограничител', 'Nothing – there is a stop'),
      ],
      correct: 0,
      explain: L('На блок навивките опират една в друга: конусът няма накъде да се вдигне, налягането расте без граница.', 'Solid, the coils touch each other: the poppet has nowhere to lift, the pressure rises without limit.'),
    },
    {
      level: 'engineer',
      q: L('Пружината в клапана не може да се изкълчи. Защо?', 'The spring in the valve cannot buckle. Why?'),
      options: [
        L('Двата края са водени и успоредни (ν = 0,5), а L₀/D = 2,8 е малко', 'Both ends are guided and square (ν = 0.5), and L₀/D = 2.8 is small'),
        L('Телта е закалена', 'The wire is hardened'),
        L('Налягането я държи права', 'The pressure keeps it straight'),
      ],
      correct: 0,
      explain: L('По EN 13906-1 при ν = 0,5 пружина с L₀/D под около 5,2 не се изкълчва при никакво сгъстяване.', 'By EN 13906-1, with ν = 0.5 a spring with L₀/D below about 5.2 never buckles, however far it is squeezed.'),
    },
    {
      level: 'engineer',
      q: L('Защо налягането расте малко с дебита през клапана?', 'Why does the pressure rise a little with the flow over the valve?'),
      options: [
        L('По-големият ход сгъстява пружината още', 'The larger lift squeezes the spring more'),
        L('Маслото се загрява', 'The oil warms up'),
        L('Седлото се износва', 'The seat wears'),
      ],
      correct: 0,
      explain: L('F = F₁ + R·h: всеки милиметър ход добавя R нютона. Затова клапаните имат меки, предварително сгъстени пружини.', 'F = F₁ + R·h: every millimetre of lift adds R newtons. That is why valves have soft springs with a large preload.'),
    },
    {
      level: 'engineer',
      q: L('Как се проверява статично пружината по EN 13906-1?', 'How is a spring checked for static load by EN 13906-1?'),
      options: [
        L('τ без k при най-голямата сила ≤ 0,5·Rm', 'τ without k at the largest force ≤ 0.5·Rm'),
        L('τk с k ≤ Rm', 'τk with k ≤ Rm'),
        L('Само по блоковата дължина', 'By the solid length only'),
      ],
      correct: 0,
      explain: L('Статично местният връх отвътре се изглажда от пластичност, затова се сравнява τ без k. При умора се взима τk.', 'Under static load the local peak inside is smoothed out by yielding, so τ without k is compared. For fatigue τk is used.'),
    },
  ],
};
