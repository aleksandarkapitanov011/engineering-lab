/**
 * Lesson on interference fits at three levels (docs/education-framework.md), told through a spur gear shrunk onto a
 * shaft: what an interference fit is, the tolerance zones, the pressure and the Lamé stresses, the torque by
 * friction, fitting by heating or pressing, removal with oil, and what goes wrong in service. Every worked problem
 * is recomputed with src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { axialFitForce, boreGrowth, fitPressure, hubStresses, interferenceForTorque, shrinkTemperature, slipTorque, smoothingLoss, torqueFromPower } from '../../core/engineering';
import { D, DEFAULT_CONFIG, GEAR, GEAR_STEEL, GEOMETRY, HEAT_MAX, HUB_D, HUB_L, J0, L_EFF, MU_PRESS, MU_SLIP, OIL, POWER_KW, RPM, RZ, S_SLIP_REQUIRED, SHAFT_STEEL, analyse } from './params';
import { failureTorques } from './overload';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const R6 = analyse({ ...DEFAULT_CONFIG, zone: 'r' });
const U6 = analyse({ ...DEFAULT_CONFIG, zone: 'u' });
const THIN = analyse({ ...DEFAULT_CONFIG, hubD: 65 });
const KA2 = analyse({ ...DEFAULT_CONFIG, KA: 2 });
const FAIL = failureTorques(J0);
const kN = (n: number): number => n / 1000;

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Пресовата сглобка** държи главина на вал само с триене: валът е малко по-дебел от отвора, главината се разтяга върху него и го стиска. Няма шпонка, шлици или винтове.',
        'An **interference fit** holds a hub on a shaft by friction alone: the shaft is a little thicker than the bore, the hub is stretched over it and grips it. There is no key, no splines and no screws.',
      ),
      p(
        `В модела това е цилиндрично зъбно колело m ${GEAR.m}, z ${GEAR.z} от ${GEAR_STEEL.name}, горещо набито на вал ø${D} H7/s6 от ${SHAFT_STEEL.name}. То предава ${ne(J0.T, 0)} N·m (${POWER_KW} kW при ${RPM} min⁻¹) на конзолния край на вала до лагер 6210.`,
        `In the model it is a spur gear m ${GEAR.m}, z ${GEAR.z} of ${GEAR_STEEL.name}, shrunk onto a ø${D} H7/s6 shaft of ${SHAFT_STEEL.name}. It passes ${ne(J0.T, 0)} N·m (${POWER_KW} kW at ${RPM} min⁻¹) on the overhung end of the shaft beside a 6210 bearing.`,
        'intermediate',
      ),
      p(
        'Сглобките с натяг се изчисляват по DIN 7190: цилиндрични и конусни, горещо и студено набити, пресовани и с маслено разширяване; допуските са по ISO 286.',
        'Interference fits are designed to DIN 7190: cylindrical and tapered, shrunk and expansion fits, pressed and oil-injected; the tolerances are those of ISO 286.',
        'engineer',
      ),
    ],
    purpose: [
      p(
        'Да предаде момент и аксиална сила без отслабване на вала и без хлабина – колелото не трака и не се износва на седлото при реверс и удари.',
        'To pass a torque and an axial force without weakening the shaft and without play – the gear does not knock or wear on its seat under reversing and shocks.',
      ),
      p(
        `Шпонков канал би отнел сечение и би събрал напрежение в ъглите си. Тук седлото е гладко: сглобката държи до ${ne(J0.Tslip, 0)} N·m и ${ne(kN(J0.holdForce), 1)} kN по оста.`,
        `A keyway would take away section and gather stress in its corners. Here the seat is smooth: the joint holds up to ${ne(J0.Tslip, 0)} N·m and ${ne(kN(J0.holdForce), 1)} kN along the axis.`,
        'intermediate',
      ),
    ],
    components: [
      p(
        'Вал с шийка и седло, колело с главина, лагер с опора, канал за масло във вала и тапа, която го затваря.',
        'A shaft with a shoulder and a seat, a gear with its hub, a bearing in its pedestal, an oil duct in the shaft and a plug that closes it.',
      ),
      p(
        `Главината е ø${HUB_D} × ${HUB_L} mm. Седлото има заходна фаска и канал ${3}×${1} в средата, където излиза радиалният отвор ø${OIL.radialD} на маслото. Аксиалният канал ø${OIL.axialD} е с резба G 1/8 в края.`,
        `The hub is ø${HUB_D} × ${HUB_L} mm. The seat has a lead-in chamfer and a 3×1 groove in the middle, where the ø${OIL.radialD} radial oil hole comes out. The ø${OIL.axialD} axial duct is tapped G 1/8 at the end.`,
        'intermediate',
      ),
    ],
    principle: [
      p(
        'Отворът е по-малък от вала. Нагрят, той расте и колелото влиза свободно; изстинало, то се опитва да се свие обратно и стиска вала с голямо налягане. Триенето от това налягане носи момента.',
        'The bore is smaller than the shaft. Heated, it grows and the gear slides on freely; cooled, it tries to shrink back and squeezes the shaft with a high pressure. The friction from that pressure carries the torque.',
      ),
      p(
        `Стегнатостта δ = ${J0.fit.min} … ${J0.fit.max} µm. Част от нея (${nb(J0.loss, 1)} µm) се губи, като се смачкват грапавините. Налягането е p = δ / (d·K) – K събира еластичността на главината и на вала.`,
        `The interference δ = ${J0.fit.min} … ${J0.fit.max} µm. Part of it (${ne(J0.loss, 1)} µm) is lost as the roughness is flattened. The pressure is p = δ / (d·K) – K gathers the elasticity of the hub and of the shaft.`,
        'intermediate',
      ),
      p(
        'Главината е дебелостенен пръстен под вътрешно налягане (Ламе): опънът по обиколката е най-голям на отвора и намалява навън. Плътният вал е стиснат еднакво във всички посоки.',
        'The hub is a thick-walled ring under internal pressure (Lamé): the tension round the circumference is highest at the bore and falls outwards. The solid shaft is squeezed equally in every direction.',
        'engineer',
      ),
    ],
    sequence: [
      p(
        'Валът се поставя в лагера. Колелото се нагрява равномерно, плъзга се до шийката и се държи там, докато изстине и хване. След това се затваря каналът за масло с тапата.',
        'The shaft is set in its bearing. The gear is heated evenly, slid up to the shoulder and held there until it cools and grips. Then the oil duct is closed with its plug.',
      ),
      p(
        `Нагрява се до около ${nb(J0.heat, 0)} °C с индукционен нагревател – не над ${HEAT_MAX} °C. Работи се бързо: при ø${D} колелото губи хлабината си за секунди, щом докосне студения вал.`,
        `It is heated to about ${ne(J0.heat, 0)} °C with an induction heater – not above ${HEAT_MAX} °C. The work is quick: at ø${D} the gear loses its play within seconds once it touches the cold shaft.`,
        'intermediate',
      ),
    ],
    applications: [
      p(
        'Зъбни колела и ремъчни шайби на валове, колела на влакове върху осите им, втулки в корпуси, лагери върху валове, ротори на двигатели и турбини, съставни колянови валове.',
        'Gears and pulleys on shafts, railway wheels on their axles, bushes in housings, bearings on shafts, the rotors of motors and turbines, built-up crankshafts.',
      ),
      p(
        'Където моментът е голям и реверсивен, а детайлът рядко се сваля. Където се сваля често – конусна сглобка, стягащи елементи или шлици.',
        'Where the torque is large and reversing, and the part is seldom taken off. Where it is taken off often – a taper, a clamping element or splines.',
        'intermediate',
      ),
    ],
    advantages: [
      p('Без хлабина, без отслабване на вала, тиха, евтина, носи и момент, и аксиална сила, центрира точно.', 'No play, no weakening of the shaft, quiet, cheap, carries both torque and axial force, centres precisely.'),
      p(
        'Издържа удари и реверс, които биха разбили шпонков канал. Няма отделни детайли, които да се разхлабят.',
        'It stands shocks and reversing that would wreck a keyway. There are no separate parts to work loose.',
        'intermediate',
      ),
    ],
    disadvantages: [
      p('Трудно се сваля и не позволява регулиране на ъгъла. Иска точна обработка и нагряване или преса.', 'Hard to take off and allows no adjustment of the angle. It needs precise machining and heating or a press.'),
      p(
        `Носимостта зависи от μ и от разсейването на допуските: най-хлабавата двойка (δ ${J0.fit.min} µm) държи ${ne(J0.Tslip, 0)} N·m, най-стегнатата (δ ${J0.fit.max} µm) – ${ne(J0.TslipMax, 0)} N·m, но и опъва главината ${ne(J0.hub.tresca, 0)} MPa.`,
        `The capacity depends on μ and on the spread of the tolerances: the loosest pair (δ ${J0.fit.min} µm) holds ${ne(J0.Tslip, 0)} N·m, the tightest (δ ${J0.fit.max} µm) ${ne(J0.TslipMax, 0)} N·m – but it also strains the hub at ${ne(J0.hub.tresca, 0)} MPa.`,
        'engineer',
      ),
    ],
    failures: [
      p(
        '**Превъртане** на колелото при претоварване: седлото се задира и стегнатостта изчезва. **Пукната главина** при твърде голяма стегнатост или твърде тънка главина.',
        '**Slipping** of the gear under an overload: the seat galls and the interference is gone. **A cracked hub** with too much interference or too thin a hub.',
      ),
      p(
        `Фретинг: ръбът на главината и валът се огъват различно, микроприплъзване изяжда повърхността и от ръба тръгва уморна пукнатина във вала. Затова краят на седлото е заоблен и валът е по-дебел под него.`,
        `Fretting: the edge of the hub and the shaft bend differently, a micro-slip eats the surface and a fatigue crack in the shaft starts from that edge. That is why the end of the seat is rounded and the shaft is thicker under it.`,
        'intermediate',
      ),
      p(
        `Прегрято колело (горелка, над ${HEAT_MAX} °C) губи якостта на подобряването; неравномерно нагряване го изкривява. Масло в отвора при сглобяване сваля μ наполовина.`,
        `A gear overheated (a torch, above ${HEAT_MAX} °C) loses the strength of its quenching and tempering; uneven heating warps it. Oil in the bore when fitting halves μ.`,
        'engineer',
      ),
    ],
    diagnostics: [
      p(
        'Прави се черта с маркер през челото на колелото и вала: изместена черта значи, че колелото се е превъртяло.',
        'A marker line is drawn across the face of the gear and the shaft: a line that has moved means the gear has slipped.',
      ),
      p(
        'Ръжда с червен прах по ръба на главината е знак за фретинг. Преди сглобяване отворът и валът се измерват в три сечения – реалната стегнатост се записва.',
        'Rust with a red powder at the edge of the hub is a sign of fretting. Before fitting, the bore and the shaft are measured in three sections – the real interference is recorded.',
        'intermediate',
      ),
    ],
    maintenance: [
      p(
        'Сглобката не иска поддръжка. Тапата на маслото се пази затегната, за да не влиза мръсотия в канала.',
        'The joint needs no maintenance. The oil plug is kept tight so that no dirt gets into the duct.',
      ),
      p(
        `Колелото се сваля само с маслена помпа (${J0.oilPressure} MPa през канала) и съемник. Ако седлото е задрано, валът се шлайфа и колелото се прави с по-малък отвор.`,
        `The gear comes off only with an oil pump (${J0.oilPressure} MPa through the duct) and a puller. If the seat is galled the shaft is ground and the gear is made with a smaller bore.`,
        'intermediate',
      ),
    ],
  },
  formulas: [
    {
      id: 'interference',
      name: L('Стегнатост', 'Interference'),
      expression: 'δ_мин = ei − ES,  δ_макс = es − EI',
      symbols: [
        { symbol: 'ES, EI', meaning: L('горно и долно отклонение на отвора', 'upper and lower deviation of the bore'), unit: 'µm' },
        { symbol: 'es, ei', meaning: L('горно и долно отклонение на вала', 'upper and lower deviation of the shaft'), unit: 'µm' },
      ],
      level: 'beginner',
      source: 'ISO 286',
    },
    {
      id: 'power',
      name: L('Момент от мощност', 'Torque from power'),
      expression: 'T = 9550 · P / n',
      symbols: [
        { symbol: 'P', meaning: L('мощност', 'power'), unit: 'kW' },
        { symbol: 'n', meaning: L('обороти', 'speed'), unit: 'min⁻¹' },
      ],
      level: 'beginner',
    },
    {
      id: 'smoothing',
      name: L('Загуба от грапавините', 'Loss to the roughness'),
      expression: 'δ_еф = δ − 0,4 · (Rz_в + Rz_о)',
      symbols: [
        { symbol: 'Rz_в, Rz_о', meaning: L('грапавина на вала и на отвора', 'roughness of the shaft and of the bore'), unit: 'µm' },
      ],
      level: 'intermediate',
      source: 'DIN 7190',
    },
    {
      id: 'pressure',
      name: L('Налягане в седлото', 'Pressure on the seat'),
      expression: 'p = δ_еф / (d · K),  K = (1/E)·((1 + Q²)/(1 − Q²) + ν) + (1 − ν)/E,  Q = d/D',
      symbols: [
        { symbol: 'd, D', meaning: L('диаметър на седлото и външен диаметър на главината', 'diameter of the seat and outer diameter of the hub'), unit: 'mm' },
        { symbol: 'E, ν', meaning: L('модул на еластичност и коефициент на Поасон (стомана: 210 000 MPa, 0,3)', 'modulus of elasticity and Poisson’s ratio (steel: 210 000 MPa, 0.3)'), unit: 'MPa, –' },
      ],
      level: 'intermediate',
      source: 'DIN 7190',
    },
    {
      id: 'slip',
      name: L('Момент до приплъзване', 'Torque to slip'),
      expression: 'T_пр = μ · p · π · d · L · d/2 ≥ S · T',
      symbols: [
        { symbol: 'μ', meaning: L('коефициент на триене в сглобката', 'friction coefficient of the fit'), unit: '–' },
        { symbol: 'L', meaning: L('носеща дължина на седлото', 'bearing length of the seat'), unit: 'mm' },
        { symbol: 'S', meaning: L('сигурност срещу приплъзване', 'safety against slip'), unit: '–' },
      ],
      level: 'intermediate',
    },
    {
      id: 'heat',
      name: L('Температура на нагряване', 'Heating temperature'),
      expression: 'ϑ = ϑ₀ + (δ_макс + s) / (α · d)',
      symbols: [
        { symbol: 'α', meaning: L('коефициент на топлинно разширение (стомана 11·10⁻⁶)', 'coefficient of thermal expansion (steel 11·10⁻⁶)'), unit: '1/K' },
        { symbol: 's', meaning: L('хлабина за поставяне, ≈ d/1000', 'play to fit it by, ≈ d/1000'), unit: 'mm' },
      ],
      level: 'intermediate',
    },
    {
      id: 'lame',
      name: L('Напрежения в главината (Ламе)', 'Stresses in the hub (Lamé)'),
      expression: 'σ_t = p · (1 + Q²)/(1 − Q²),  σ_r = −p,  σ_екв = σ_t − σ_r = 2p/(1 − Q²)',
      symbols: [
        { symbol: 'σ_t', meaning: L('опън по обиколката на отвора', 'hoop tension at the bore'), unit: 'MPa' },
        { symbol: 'σ_r', meaning: L('радиално напрежение на отвора', 'radial stress at the bore'), unit: 'MPa' },
      ],
      level: 'engineer',
    },
    {
      id: 'press',
      name: L('Сила на пресоване', 'Pressing force'),
      expression: 'F = μ_п · p · π · d · L',
      symbols: [{ symbol: 'μ_п', meaning: L('триене при пресоване, намаслено (≈ 0,1)', 'friction when pressing, oiled (≈ 0.1)'), unit: '–' }],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'fit-model',
      title: L('Най-малката стегнатост на ø50 H7/s6', 'The smallest interference of ø50 H7/s6'),
      level: 'beginner',
      given: [
        { symbol: 'ES', value: J0.hole.upper, unit: 'µm' },
        { symbol: 'ei', value: J0.shaft.lower, unit: 'µm' },
      ],
      steps: [
        L('Най-големият отвор е +25 µm, най-тънкият вал – +43 µm.', 'The largest bore is +25 µm, the thinnest shaft +43 µm.'),
        L('δ_мин = 43 − 25 = 18 µm. Най-голямата: 59 − 0 = 59 µm.', 'δ_min = 43 − 25 = 18 µm. The largest: 59 − 0 = 59 µm.'),
      ],
      answer: { symbol: 'δ_мин', value: 18, unit: 'µm' },
      compute: (g) => g.ei - g.ES,
    },
    {
      id: 'torque-model',
      title: L('Момент на вала', 'Torque on the shaft'),
      level: 'beginner',
      given: [
        { symbol: 'P', value: POWER_KW, unit: 'kW' },
        { symbol: 'n', value: RPM, unit: 'min⁻¹' },
      ],
      steps: [L('T = 9550 · 11 / 250 = 420 N·m.', 'T = 9550 · 11 / 250 = 420 N·m.')],
      answer: { symbol: 'T', value: 420.2, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
    {
      id: 'loss-model',
      title: L('Какво вземат грапавините', 'What the roughness takes'),
      level: 'intermediate',
      given: [
        { symbol: 'Rz_в', value: RZ.shaft, unit: 'µm' },
        { symbol: 'Rz_о', value: RZ.bore, unit: 'µm' },
      ],
      steps: [L('0,4 · (4 + 6,3) = 4,1 µm. Действат 18 − 4,1 = 13,9 до 59 − 4,1 = 54,9 µm.', '0.4 · (4 + 6.3) = 4.1 µm. What works is 18 − 4.1 = 13.9 to 59 − 4.1 = 54.9 µm.')],
      answer: { symbol: 'Δδ', value: 4.12, unit: 'µm' },
      compute: (g) => smoothingLoss(g['Rz_в'], g['Rz_о']),
    },
    {
      id: 'pressure-model',
      title: L('Най-малкото налягане в седлото', 'The smallest pressure on the seat'),
      level: 'intermediate',
      given: [
        { symbol: 'δ_еф', value: 13.88, unit: 'µm' },
        { symbol: 'd', value: D, unit: 'mm' },
        { symbol: 'D', value: HUB_D, unit: 'mm' },
      ],
      steps: [
        L('Q = 50/85 = 0,588; (1 + Q²)/(1 − Q²) = 1,346/0,654 = 2,058.', 'Q = 50/85 = 0.588; (1 + Q²)/(1 − Q²) = 1.346/0.654 = 2.058.'),
        L('K = (2,058 + 0,3 + 0,7) / 210 000 = 1,456·10⁻⁵ mm²/N; d·K = 0,728 µm/MPa.', 'K = (2.058 + 0.3 + 0.7) / 210 000 = 1.456·10⁻⁵ mm²/N; d·K = 0.728 µm/MPa.'),
        L('p = 13,88 / 0,728 = 19,1 MPa.', 'p = 13.88 / 0.728 = 19.1 MPa.'),
      ],
      answer: { symbol: 'p_мин', value: 19.06, unit: 'MPa' },
      compute: (g) => fitPressure(g['δ_еф'], { d: g.d, D: g.D }),
    },
    {
      id: 'slip-model',
      title: L('Момент, който сглобката държи', 'The torque the joint holds'),
      level: 'intermediate',
      given: [
        { symbol: 'p', value: 19.06, unit: 'MPa' },
        { symbol: 'd', value: D, unit: 'mm' },
        { symbol: 'L', value: L_EFF, unit: 'mm' },
        { symbol: 'μ', value: MU_SLIP, unit: '–' },
      ],
      steps: [
        L('Площ: π · 50 · 57 = 8954 mm²; сила по обиколката: 0,15 · 19,06 · 8954 = 25 600 N.', 'Area: π · 50 · 57 = 8954 mm²; force round the circumference: 0.15 · 19.06 · 8954 = 25 600 N.'),
        L('T_пр = 25 600 · 0,025 m = 640 N·m ≥ 1,5 · 420 = 630 N·m.', 'T_slip = 25 600 · 0.025 m = 640 N·m ≥ 1.5 · 420 = 630 N·m.'),
      ],
      answer: { symbol: 'T_пр', value: 640, unit: 'N·m' },
      compute: (g) => slipTorque(g.p, g.d, g.L, g['μ']),
    },
    {
      id: 'heat-model',
      title: L('До колко се нагрява колелото', 'How hot the gear is made'),
      level: 'intermediate',
      given: [
        { symbol: 'δ_макс', value: J0.fit.max, unit: 'µm' },
        { symbol: 'd', value: D, unit: 'mm' },
      ],
      steps: [
        L('Нужно разширение: 59 + 50 (хлабина) = 109 µm.', 'Growth needed: 59 + 50 (play) = 109 µm.'),
        L('Δϑ = 0,109 / (11·10⁻⁶ · 50) = 198 K; ϑ = 20 + 198 = 218 °C.', 'Δϑ = 0.109 / (11·10⁻⁶ · 50) = 198 K; ϑ = 20 + 198 = 218 °C.'),
      ],
      answer: { symbol: 'ϑ', value: 218.2, unit: '°C' },
      compute: (g) => shrinkTemperature(g['δ_макс'], g.d),
    },
    {
      id: 'hoop-model',
      title: L('Опън на отвора при най-голямата стегнатост', 'Hoop tension at the bore at the largest interference'),
      level: 'engineer',
      given: [
        { symbol: 'p', value: 75.37, unit: 'MPa' },
        { symbol: 'd', value: D, unit: 'mm' },
        { symbol: 'D', value: HUB_D, unit: 'mm' },
      ],
      steps: [
        L('p_макс = 54,88 / 0,728 = 75,4 MPa.', 'p_max = 54.88 / 0.728 = 75.4 MPa.'),
        L('σ_t = 75,4 · 2,058 = 155 MPa; σ_t − σ_r = 155 + 75 = 230 MPa; сигурност 650 / 230 = 2,8.', 'σ_t = 75.4 · 2.058 = 155 MPa; σ_t − σ_r = 155 + 75 = 230 MPa; safety 650 / 230 = 2.8.'),
      ],
      answer: { symbol: 'σ_t', value: 155.1, unit: 'MPa' },
      compute: (g) => hubStresses(g.p, g.d, g.D).hoopBore,
    },
    {
      id: 'needed-model',
      title: L('Колко стегнатост трябва за 1,5 · T', 'How much interference 1.5 · T needs'),
      level: 'engineer',
      given: [
        { symbol: 'T', value: 420.17, unit: 'N·m' },
        { symbol: 'S', value: S_SLIP_REQUIRED, unit: '–' },
        { symbol: 'L', value: L_EFF, unit: 'mm' },
        { symbol: 'μ', value: MU_SLIP, unit: '–' },
      ],
      steps: [
        L('p = 2 · 1,5 · 420 170 / (0,15 · π · 50² · 57) = 18,8 MPa.', 'p = 2 · 1.5 · 420 170 / (0.15 · π · 50² · 57) = 18.8 MPa.'),
        L('δ_еф = 18,8 · 0,728 = 13,7 µm; измерено + 4,1 = 17,8 µm. H7 дава отвор до +25, значи ei ≥ +42,8: r6 (+34) не стига, s6 (+43) – да.', 'δ_eff = 18.8 · 0.728 = 13.7 µm; measured + 4.1 = 17.8 µm. H7 gives a bore up to +25, so ei ≥ +42.8: r6 (+34) falls short, s6 (+43) makes it.'),
      ],
      answer: { symbol: 'δ_еф', value: 13.67, unit: 'µm' },
      compute: (g) => interferenceForTorque(g.T, GEOMETRY, g.L, g['μ'], g.S),
    },
    {
      id: 'press-model',
      title: L('Сила, ако се пресова на студено', 'The force if pressed on cold'),
      level: 'engineer',
      given: [
        { symbol: 'p', value: 75.37, unit: 'MPa' },
        { symbol: 'd', value: D, unit: 'mm' },
        { symbol: 'L', value: L_EFF, unit: 'mm' },
        { symbol: 'μ_п', value: MU_PRESS, unit: '–' },
      ],
      steps: [L('F = 0,1 · 75,37 · π · 50 · 57 = 67 500 N – близо 7 t.', 'F = 0.1 · 75.37 · π · 50 · 57 = 67 500 N – nearly 7 t.')],
      answer: { symbol: 'F', value: 67.48, unit: 'kN' },
      compute: (g) => axialFitForce(g.p, g.d, g.L, g['μ_п']) / 1000,
    },
  ],
  exercises: [
    {
      id: 'fit-r6',
      level: 'beginner',
      prompt: L('Каква е най-малката стегнатост на ø50 H7/r6 (отвор 0…+25, вал +34…+50 µm)?', 'What is the smallest interference of ø50 H7/r6 (bore 0…+25, shaft +34…+50 µm)?'),
      given: [
        { symbol: 'ES', value: 25, unit: 'µm' },
        { symbol: 'ei', value: R6.shaft.lower, unit: 'µm' },
      ],
      answer: { symbol: 'δ_мин', unit: 'µm' },
      hint: L('δ_мин = ei − ES', 'δ_min = ei − ES'),
      explain: L(`34 − 25 = ${R6.fit.min} µm – след грапавините остават 4,9 µm: колелото би държало само ${nb(R6.Tslip, 0)} N·m.`, `34 − 25 = ${R6.fit.min} µm – after the roughness 4.9 µm remain: the gear would hold only ${ne(R6.Tslip, 0)} N·m.`),
      solve: (g) => g.ei - g.ES,
    },
    {
      id: 'growth-80',
      level: 'beginner',
      prompt: L('С колко расте отвор ø80, нагрят от 20 до 170 °C (α = 11·10⁻⁶ 1/K)?', 'How much does a ø80 bore grow when heated from 20 to 170 °C (α = 11·10⁻⁶ 1/K)?'),
      given: [
        { symbol: 'd', value: 80, unit: 'mm' },
        { symbol: 'ϑ', value: 170, unit: '°C' },
      ],
      answer: { symbol: 'Δd', unit: 'µm' },
      hint: L('Δd = α · d · (ϑ − 20)', 'Δd = α · d · (ϑ − 20)'),
      explain: L('11·10⁻⁶ · 80 · 150 = 0,132 mm = 132 µm.', '11·10⁻⁶ · 80 · 150 = 0.132 mm = 132 µm.'),
      solve: (g) => boreGrowth(g.d, g['ϑ']),
    },
    {
      id: 'pressure-40',
      level: 'intermediate',
      prompt: L('Какво е налягането при δ_еф = 30 µm на седло ø40 в главина ø80 (стомана)?', 'What is the pressure at δ_eff = 30 µm on a ø40 seat in a ø80 hub (steel)?'),
      given: [
        { symbol: 'δ_еф', value: 30, unit: 'µm' },
        { symbol: 'd', value: 40, unit: 'mm' },
        { symbol: 'D', value: 80, unit: 'mm' },
      ],
      answer: { symbol: 'p', unit: 'MPa' },
      hint: L('Q = 0,5; (1 + Q²)/(1 − Q²) = 1,667; p = δ / (d·K)', 'Q = 0.5; (1 + Q²)/(1 − Q²) = 1.667; p = δ / (d·K)'),
      explain: L('K = (1,667 + 0,3 + 0,7) / 210 000 = 1,27·10⁻⁵; d·K = 0,508 µm/MPa; p = 30 / 0,508 = 59 MPa.', 'K = (1.667 + 0.3 + 0.7) / 210 000 = 1.27·10⁻⁵; d·K = 0.508 µm/MPa; p = 30 / 0.508 = 59 MPa.'),
      solve: (g) => fitPressure(g['δ_еф'], { d: g.d, D: g.D }),
    },
    {
      id: 'torque-40',
      level: 'intermediate',
      prompt: L('Какъв момент държи седло ø40 × 50 mm при p = 30 MPa и μ = 0,15?', 'What torque does a ø40 × 50 mm seat hold at p = 30 MPa and μ = 0.15?'),
      given: [
        { symbol: 'p', value: 30, unit: 'MPa' },
        { symbol: 'd', value: 40, unit: 'mm' },
        { symbol: 'L', value: 50, unit: 'mm' },
        { symbol: 'μ', value: 0.15, unit: '–' },
      ],
      answer: { symbol: 'T_пр', unit: 'N·m' },
      hint: L('T = μ · p · π · d · L · d/2', 'T = μ · p · π · d · L · d/2'),
      explain: L('0,15 · 30 · π · 40 · 50 = 28 270 N; · 0,02 m = 565 N·m.', '0.15 · 30 · π · 40 · 50 = 28 270 N; · 0.02 m = 565 N·m.'),
      solve: (g) => slipTorque(g.p, g.d, g.L, g['μ']),
    },
    {
      id: 'heat-u6',
      level: 'engineer',
      prompt: L(`До колко трябва да се нагрее колелото при H7/u6 (δ_макс = ${U6.fit.max} µm) на ø50? Може ли?`, `How hot must the gear be made for H7/u6 (δ_max = ${U6.fit.max} µm) on ø50? Is it allowed?`),
      given: [
        { symbol: 'δ_макс', value: U6.fit.max, unit: 'µm' },
        { symbol: 'd', value: D, unit: 'mm' },
      ],
      answer: { symbol: 'ϑ', unit: '°C' },
      hint: L('ϑ = 20 + (δ_макс + d µm) / (α · d)', 'ϑ = 20 + (δ_max + d µm) / (α · d)'),
      explain: L(`(86 + 50) / 0,55 = 247 K; ϑ = 267 °C > ${HEAT_MAX} °C – подобрената стомана би омекнала. Остава охлаждане на вала.`, `(86 + 50) / 0.55 = 247 K; ϑ = 267 °C > ${HEAT_MAX} °C – the quenched and tempered steel would soften. Cooling the shaft is left.`),
      solve: (g) => shrinkTemperature(g['δ_макс'], g.d),
    },
    {
      id: 'hoop-thin',
      level: 'engineer',
      prompt: L('Какъв е опънът на отвора на тънка главина ø65 на седло ø50 при p = 60 MPa?', 'What is the hoop tension at the bore of a thin ø65 hub on a ø50 seat at p = 60 MPa?'),
      given: [
        { symbol: 'p', value: 60, unit: 'MPa' },
        { symbol: 'd', value: 50, unit: 'mm' },
        { symbol: 'D', value: 65, unit: 'mm' },
      ],
      answer: { symbol: 'σ_t', unit: 'MPa' },
      hint: L('σ_t = p · (1 + Q²)/(1 − Q²), Q = d/D', 'σ_t = p · (1 + Q²)/(1 − Q²), Q = d/D'),
      explain: L('Q² = 0,592; σ_t = 60 · 1,592 / 0,408 = 234 MPa – почти двойно повече от главина ø85 (123 MPa) при същото p.', 'Q² = 0.592; σ_t = 60 · 1.592 / 0.408 = 234 MPa – almost twice that of a ø85 hub (123 MPa) at the same p.'),
      solve: (g) => hubStresses(g.p, g.d, g.D).hoopBore,
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Какво държи колелото на вала, щом няма шпонка?', 'What holds the gear on the shaft when there is no key?'),
      options: [L('Триенето от налягането в седлото', 'The friction from the pressure on the seat'), L('Лепило в отвора', 'Glue in the bore'), L('Тапата в края на вала', 'The plug in the end of the shaft')],
      correct: 0,
      explain: L('Валът е по-дебел от отвора; главината го стиска и триенето носи момента.', 'The shaft is thicker than the bore; the hub grips it and the friction carries the torque.'),
    },
    {
      level: 'beginner',
      q: L('Защо колелото се нагрява преди сглобяване?', 'Why is the gear heated before fitting?'),
      options: [L('Отворът расте и колелото влиза свободно', 'The bore grows and the gear slides on freely'), L('За да се закали', 'To harden it'), L('За да изгори маслото', 'To burn off the oil')],
      correct: 0,
      explain: L(`При ${nb(J0.heat, 0)} °C отворът расте с ${J0.fit.max + D} µm – повече от стегнатостта.`, `At ${ne(J0.heat, 0)} °C the bore grows by ${J0.fit.max + D} µm – more than the interference.`),
    },
    {
      level: 'beginner',
      q: L('За какво е каналът за масло във вала?', 'What is the oil duct in the shaft for?'),
      options: [L('За сваляне на колелото с масло под налягане', 'For taking the gear off with oil under pressure'), L('За мазане на лагера', 'For oiling the bearing'), L('За охлаждане на вала', 'For cooling the shaft')],
      correct: 0,
      explain: L(`Помпа с ${J0.oilPressure} MPa разтваря отвора от вала и съемникът го изтегля без задиране.`, `A pump at ${J0.oilPressure} MPa opens the bore off the shaft and the puller draws it off without galling.`),
    },
    {
      level: 'intermediate',
      q: L('С коя стегнатост се проверява дали колелото ще се превърти?', 'With which interference is the gear checked for slipping?'),
      options: [L('С най-малката, без загубата от грапавините', 'The smallest, less the loss to the roughness'), L('С най-голямата', 'The largest'), L('Със средната', 'The mean one')],
      correct: 0,
      explain: L(`Най-хлабавата двойка (${J0.fit.min} − ${nb(J0.loss, 1)} µm) дава p = ${nb(J0.pMin, 1)} MPa и ${nb(J0.Tslip, 0)} N·m – тя трябва да стигне.`, `The loosest pair (${J0.fit.min} − ${ne(J0.loss, 1)} µm) gives p = ${ne(J0.pMin, 1)} MPa and ${ne(J0.Tslip, 0)} N·m – that is what must suffice.`),
    },
    {
      level: 'intermediate',
      q: L('Къде главината е натоварена най-много?', 'Where is the hub loaded most?'),
      options: [L('На отвора', 'At the bore'), L('На външния диаметър', 'At the outer diameter'), L('Еднакво по цялата дебелина', 'Equally through its thickness')],
      correct: 0,
      explain: L(`По Ламе σ_t = ${nb(J0.hub.hoopBore, 0)} MPa на отвора и ${nb(J0.hub.hoopOutside, 0)} MPa отвън.`, `By Lamé σ_t = ${ne(J0.hub.hoopBore, 0)} MPa at the bore and ${ne(J0.hub.hoopOutside, 0)} MPa outside.`),
    },
    {
      level: 'intermediate',
      q: L('Защо не се сглобява с r6, което се пресова по-лесно?', 'Why not fit it with r6, which presses on more easily?'),
      options: [
        L(`Най-малката стегнатост ${R6.fit.min} µm държи само ${nb(R6.Tslip, 0)} N·m < ${nb(J0.T, 0)} N·m`, `Its smallest interference of ${R6.fit.min} µm holds only ${ne(R6.Tslip, 0)} N·m < ${ne(J0.T, 0)} N·m`),
        L('r6 не съществува за ø50', 'r6 does not exist for ø50'),
        L('Главината би се пукнала', 'The hub would crack'),
      ],
      correct: 0,
      explain: L(`Трябва ei ≥ +${nb(J0.measuredNeeded + J0.hole.upper, 1)} µm: s6 (+43) е най-лекото поле, което стига.`, `ei ≥ +${ne(J0.measuredNeeded + J0.hole.upper, 1)} µm is needed: s6 (+43) is the lightest zone that makes it.`),
    },
    {
      level: 'engineer',
      q: L('Какво става с моментът, ако отворът се намасли при сглобяване?', 'What happens to the torque if the bore is oiled when fitting?'),
      options: [L('μ пада около наполовина и сглобката може да се превърти при работа', 'μ falls to about half and the joint may slip in service'), L('Нищо – маслото изтича', 'Nothing – the oil runs out'), L('Расте – по-гладко е', 'It grows – it is smoother')],
      correct: 0,
      explain: L(`При μ ≈ ${nb(MU_PRESS, 2)} вместо ${nb(MU_SLIP, 2)} T_пр пада на ${nb((J0.Tslip * MU_PRESS) / MU_SLIP, 0)} N·m – почти колкото работния ${nb(J0.T, 0)} N·m.`, `At μ ≈ ${ne(MU_PRESS, 2)} instead of ${ne(MU_SLIP, 2)}, T_slip falls to ${ne((J0.Tslip * MU_PRESS) / MU_SLIP, 0)} N·m – about the duty of ${ne(J0.T, 0)} N·m.`),
    },
    {
      level: 'engineer',
      q: L('Откъде тръгва уморна пукнатина във вал с набито колело?', 'Where does a fatigue crack start in a shaft with a shrunk-on gear?'),
      options: [L('От ръба на главината – фретинг', 'At the edge of the hub – fretting'), L('От средата на седлото', 'In the middle of the seat'), L('От края на вала', 'At the end of the shaft')],
      correct: 0,
      explain: L('На ръба налягането скача, а валът се огъва под главината – микроприплъзването изяжда повърхността.', 'At the edge the pressure jumps, and the shaft bends under the hub – the micro-slip eats the surface.'),
    },
    {
      level: 'engineer',
      q: L('Защо колелото не се грее с горелка до 300 °C „за по-сигурно“?', 'Why is the gear not heated with a torch to 300 °C “to be safe”?'),
      options: [
        L(`Над ${HEAT_MAX} °C подобрената стомана омеква, а горелката я изкривява`, `Above ${HEAT_MAX} °C the quenched and tempered steel softens, and a torch warps it`),
        L('Не влиза – отворът се свива', 'It will not go on – the bore shrinks'),
        L('Валът се разширява заедно с него', 'The shaft grows with it'),
      ],
      correct: 0,
      explain: L(`Стига ${nb(J0.heat, 0)} °C, равномерно, с индукционен нагревател или в пещ.`, `${ne(J0.heat, 0)} °C is enough, even, with an induction heater or in an oven.`),
    },
    {
      level: 'beginner',
      q: L('Работната машина се заклинва. Какво поддава първо?', 'The driven machine jams. What gives way first?'),
      options: [L('Колелото се превърта на вала', 'The gear turns on the shaft'), L('Зъб се чупи', 'A tooth breaks'), L('Валът се огъва', 'The shaft bends')],
      correct: 0,
      explain: L(`Най-хлабавата двойка се превърта при ${nb(FAIL.slipMin, 0)} N·m, а зъбът би се счупил чак при ${nb(FAIL.tooth, 0)} N·m.`, `The loosest pair slips at ${ne(FAIL.slipMin, 0)} N·m, and a tooth would break only at ${ne(FAIL.tooth, 0)} N·m.`),
    },
    {
      level: 'beginner',
      q: L('При заклинване жълтата черта през вала и главината се разкъсва. Защо?', 'In a jam the yellow line across the shaft and the hub is torn apart. Why?'),
      options: [L('Колелото е спряло, а валът се върти в него', 'The gear has stopped and the shaft turns inside it'), L('Валът се усуква на 90°', 'The shaft twists by 90°'), L('Главината се пука', 'The hub cracks')],
      correct: 0,
      explain: L('Триенето в седлото вече не стига: двата детайла се въртят поотделно и седлото се надира.', 'The friction in the seat is no longer enough: the two parts turn apart and the seat is scored.'),
    },
    {
      level: 'intermediate',
      q: L('Главина ø65 вместо ø85 при същото H7/s6. Какво става?', 'A ø65 hub instead of ø85 with the same H7/s6. What happens?'),
      options: [
        L('Налягането и моментът падат, напрежението при отвора остава същото', 'The pressure and the torque fall, the stress at the bore stays the same'),
        L('Напрежението при отвора расте', 'The stress at the bore grows'),
        L('Нищо не се променя', 'Nothing changes'),
      ],
      correct: 0,
      explain: L(
        `p пада на ${nb(THIN.pMin, 1)} MPa и сглобката държи ${nb(THIN.Tslip, 0)} N·m – под ${nb(J0.T, 0)} N·m; σt − σr = δ·E / d остава ${nb(THIN.hub.tresca, 0)} MPa.`,
        `p falls to ${ne(THIN.pMin, 1)} MPa and the joint holds ${ne(THIN.Tslip, 0)} N·m – below ${ne(J0.T, 0)} N·m; σt − σr = δ·E / d stays ${ne(THIN.hub.tresca, 0)} MPa.`,
      ),
    },
    {
      level: 'intermediate',
      q: L('Защо пресовата сглобка не се използва като ограничител на момента?', 'Why is an interference fit not used as a torque limiter?'),
      options: [
        L('Двойките от полетата държат между 640 и 2531 N·m, а превъртането надира седлото', 'The pairs out of the zones hold between 640 and 2531 N·m, and slipping scores the seat'),
        L('Тя никога не се превърта', 'It never slips'),
        L('Защото е по-скъпа от шпонка', 'Because it costs more than a key'),
      ],
      correct: 0,
      explain: L(`Разсейването е ${nb(FAIL.slipMax / FAIL.slipMin, 1)} пъти. За защита се слага фрикционен съединител.`, `The spread is ${ne(FAIL.slipMax / FAIL.slipMin, 1)} times. A friction clutch is what protects.`),
    },
    {
      level: 'engineer',
      q: L('Същото колело задвижва трошачка (KA = 2). Държи ли H7/s6?', 'The same gear drives a crusher (KA = 2). Does H7/s6 hold?'),
      options: [
        L(`Не: S = ${nb(KA2.Sslip, 2)} – трябва по-голяма стегнатост или по-дълга главина`, `No: S = ${ne(KA2.Sslip, 2)} – it needs more interference or a longer hub`),
        L('Да – ударите не влияят на триенето', 'Yes – shocks do not affect the friction'),
        L('Да, ако се намасли седлото', 'Yes, if the seat is oiled'),
      ],
      correct: 0,
      explain: L(
        `Върховият момент е ${nb(KA2.Tpeak, 0)} N·m, а най-хлабавата двойка държи ${nb(KA2.Tslip, 0)} N·m. Трябват поне ${nb(KA2.measuredNeeded, 0)} µm стегнатост.`,
        `The peak torque is ${ne(KA2.Tpeak, 0)} N·m and the loosest pair holds ${ne(KA2.Tslip, 0)} N·m. It needs at least ${ne(KA2.measuredNeeded, 0)} µm of interference.`,
      ),
    },
    {
      level: 'engineer',
      q: L('Защо триенето около отвора е 3,6 пъти по-голямо от силата в зъба?', 'Why is the friction round the bore 3.6 times the tooth force?'),
      options: [
        L(`Носи същия момент на радиус ${D / 2} mm вместо ${GEAR.d / 2} mm`, `It carries the same torque at a radius of ${D / 2} mm instead of ${GEAR.d / 2} mm`),
        L('Защото μ = 0,15', 'Because μ = 0.15'),
        L('Защото налягането е 3,6 пъти по-голямо', 'Because the pressure is 3.6 times larger'),
      ],
      correct: 0,
      explain: L(
        `F = 2T / d = ${nb((2 * J0.T) / D, 1)} kN срещу Ft = ${nb(J0.Ftooth / 1000, 2)} kN на ø${GEAR.d}. Налягането, което го прави, е още по-голямо: само μ от него става триене.`,
        `F = 2T / d = ${ne((2 * J0.T) / D, 1)} kN against Ft = ${ne(J0.Ftooth / 1000, 2)} kN on ø${GEAR.d}. The pressure that makes it is larger still: only μ of it becomes friction.`,
      ),
    },
  ],
};
