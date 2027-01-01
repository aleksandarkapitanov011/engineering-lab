/**
 * Lesson on hydrodynamic plain bearings at three levels (docs/education-framework.md), told through a plummer block
 * with an oil ring: ø80 × 60, 10 kN at 1000 min⁻¹ on ISO VG 68. What a plain bearing is and how the shaft lifts on
 * its oil wedge, the clearance and the Sommerfeld number, the heat balance that sets the oil temperature, the oil ring,
 * mixed friction at start-up, and what goes wrong in service. Every worked problem is recomputed with
 * src/core/engineering by the tests.
 */
import type { LessonDef, Level, Paragraph } from '../../core/education';
import type { LText } from '../../core/types';
import { oilViscosityNu, petroffMu, sommerfeld } from '../../core/engineering';
import { ALPHA, AREA, B, BORE_TOL, CAP_BOLT, CLEARANCE, D, DEFAULT_CONFIG, HOUSING, J0, LIMITS, LINING, LOAD, OIL, PSI, RING, RING_RATIO, RPM, SHAFT_STEEL, SHAFT_TOL, WHIRL_EPS, analyse, liningYield } from './params';
import { OIL_LITRES } from './parts';
import { filmOf } from './film';
import { failureLoads } from './overload';

const L = (bg: string, en: string): LText => ({ bg, en });
const p = (bg: string, en: string, level: Level = 'beginner'): Paragraph => ({ text: L(bg, en), level });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const P = J0.point;
const FAST = analyse({ ...DEFAULT_CONFIG, rpm: 1500 });
const SLOW = analyse({ ...DEFAULT_CONFIG, rpm: 300 });
const THIN = analyse({ ...DEFAULT_CONFIG, vg: 32 });
const TIGHT = analyse({ ...DEFAULT_CONFIG, psi: PSI.min });
const LOOSE = analyse({ ...DEFAULT_CONFIG, psi: PSI.max });
const FAIL = failureLoads(J0);
const FILM = filmOf(J0);
const UP = filmOf(J0, 'up');
const LIGHT = analyse({ ...DEFAULT_CONFIG, load: 2000 });
const deg = (r: number): number => (r * 180) / Math.PI;
/** The values the worked examples are given, rounded as printed. */
const ETA = 0.0162;
const PSI_PM = 1.244;
const So = sommerfeld(LOAD, B, D, PSI_PM / 1000, ETA, RPM);

export const lesson: LessonDef = {
  sections: {
    what: [
      p(
        '**Плъзгащият лагер** носи въртящ се вал направо върху втулка или вложка, без търкалящи се тела. Между тях има тънък слой масло.',
        'A **plain bearing** carries a turning shaft straight on a bush or a shell, with no rolling elements. Between them is a thin film of oil.',
      ),
      p(
        `В модела това е стоящ лагер с маслен пръстен: шийка ø${D} g6, ширина на вложките ${B} mm, ${nb(LOAD / 1000)} kN при ${RPM} min⁻¹, масло ISO VG ${OIL.vg}. Корпусът е от чугун, вложките – стомана с бабит ${LINING.name}.`,
        `In the model it is a plummer block with an oil ring: a ø${D} g6 journal, ${B} mm wide shells, ${ne(LOAD / 1000)} kN at ${RPM} min⁻¹, ISO VG ${OIL.vg} oil. The housing is cast iron, the shells steel lined with ${LINING.name} white metal.`,
        'intermediate',
      ),
      p(
        'Хидродинамичният лагер сам създава налягането си от въртенето; хидростатичният го получава от помпа. Изчисляват се по DIN 31652 / ISO 7902: дебелина на слоя, температура, натиск.',
        'A hydrodynamic bearing makes its own pressure from the rotation; a hydrostatic one gets it from a pump. They are designed to DIN 31652 / ISO 7902: film thickness, temperature, pressure.',
        'engineer',
      ),
    ],
    purpose: [
      p(
        'Да носи вал при голям товар, удари и дълго време без износване – турбини, помпи, вентилатори, компресори, двигатели с вътрешно горене.',
        'To carry a shaft under heavy load, shocks and for a long time without wear – turbines, pumps, fans, compressors, internal combustion engines.',
      ),
      p(
        `Докато маслото носи, металът не се допира: лагерът не се износва. При ${RPM} min⁻¹ слоят е ${ne(P.h0, 1)} µm – ${nb(J0.Sh, 1)} пъти по-дебел от най-малкия допустим.`,
        `While the oil carries, the metal does not touch: the bearing does not wear. At ${RPM} min⁻¹ the film is ${ne(P.h0, 1)} µm – ${ne(J0.Sh, 1)} times the smallest allowed.`,
        'intermediate',
      ),
    ],
    components: [
      p(
        'Корпус с маслена вана, капак на два болта, долна и горна вложка, вал, маслен пръстен, уплътнения от двете страни, шауглас и пробка за източване.',
        'A housing with an oil sump, a cap on two bolts, a lower and an upper shell, the shaft, an oil ring, seals at both ends, a sight glass and a drain plug.',
      ),
      p(
        `Долната вложка носи; горната има прозорец за пръстена. Яките на вложките ги държат по оста, а щифт – да не се завъртят. Капакът се стяга с M${CAP_BOLT.d} ${CAP_BOLT.grade} с ${CAP_BOLT.torque} N·m.`,
        `The lower shell carries; the upper one has a window for the ring. The flanges of the shells hold them along the axis and a pin stops them turning. The cap is tightened with M${CAP_BOLT.d} ${CAP_BOLT.grade} bolts to ${CAP_BOLT.torque} N·m.`,
        'intermediate',
      ),
      p(
        `Отворът на вложките е ø${D} +0,0${BORE_TOL.ei} / +0,0${BORE_TOL.es}, шийката – ${SHAFT_TOL.name} (${SHAFT_TOL.es} / ${SHAFT_TOL.ei} µm): диаметрална хлабина ${CLEARANCE.min} … ${CLEARANCE.max} µm. Бабитът е ${LINING.hardness} – по-мек от вала от ${SHAFT_STEEL.name}.`,
        `The bore of the shells is ø${D} +0.0${BORE_TOL.ei} / +0.0${BORE_TOL.es}, the journal ${SHAFT_TOL.name} (${SHAFT_TOL.es} / ${SHAFT_TOL.ei} µm): a diametral clearance of ${CLEARANCE.min} … ${CLEARANCE.max} µm. The white metal is ${LINING.hardness} – softer than the ${SHAFT_STEEL.name} shaft.`,
        'engineer',
      ),
    ],
    principle: [
      p(
        'Въртящият се вал влачи маслото в стесняващата се хлабина под себе си. Маслото не може да се сгъсти, натискът в него расте и повдига вала – **масленият клин**.',
        'The turning shaft drags the oil into the narrowing gap beneath it. The oil cannot be squeezed, the pressure in it rises and lifts the shaft – the **oil wedge**.',
      ),
      p(
        `Валът не застава в центъра: отместен е с ε = ${ne(P.film.eps, 2)} от хлабината и на ${ne(P.film.beta)}° встрани от товара. Средният натиск ${nb(J0.pMean, 2)} MPa, в слоя – до ${nb(J0.pMax, 1)} MPa.`,
        `The shaft does not sit in the centre: it is off by ε = ${ne(P.film.eps, 2)} of the clearance and ${ne(P.film.beta)}° aside from the load. The mean pressure is ${ne(J0.pMean, 2)} MPa, in the film up to ${ne(J0.pMax, 1)} MPa.`,
        'intermediate',
      ),
      p(
        `Всичко зависи от числото на Зомерфелд So = p̄·ψ²/(η·ω) = ${nb(P.So, 2)}. Тук то е решено от уравнението на Рейнолдс за B/D = ${nb(B / D, 2)} и сверено с таблиците на Raimondi–Boyd.`,
        `Everything depends on the Sommerfeld number So = p̄·ψ²/(η·ω) = ${ne(P.So, 2)}. Here it is solved from the Reynolds equation for B/D = ${ne(B / D, 2)} and checked against the Raimondi–Boyd tables.`,
        'engineer',
      ),
    ],
    sequence: [
      p(
        'В покой валът лежи на долната вложка. При пускане се трие по бабита, докато оборотите не стигнат за масления клин; после плава. При спиране – обратно.',
        'At rest the shaft lies on the lower shell. When it starts it rubs on the white metal until the speed is enough for the oil wedge; then it floats. When it stops – the other way round.',
      ),
      p(
        `Маслото се топли, докато триенето (${ne(P.Pf)} W) не излезе през стените на корпуса: при ${ne(P.T)} °C. Студено то е по-гъсто – триенето е ${ne(J0.cold.Pf)} W, слоят ${ne(J0.cold.h0, 1)} µm.`,
        `The oil warms until the friction (${ne(P.Pf)} W) leaves through the walls of the housing: at ${ne(P.T)} °C. Cold it is thicker – the friction is ${ne(J0.cold.Pf)} W, the film ${ne(J0.cold.h0, 1)} µm.`,
        'intermediate',
      ),
      p(
        `Под ${ne(J0.nTransition)} min⁻¹ (при работна температура) слоят е под h_lim = ${LIMITS.hLim} µm: смесено триене. Затова лагерите се износват при пускане и спиране.`,
        `Below ${ne(J0.nTransition)} min⁻¹ (at the working temperature) the film is below h_lim = ${LIMITS.hLim} µm: mixed friction. That is why bearings wear when starting and stopping.`,
        'engineer',
      ),
    ],
    applications: [
      p(
        'Парни и газови турбини, генератори, големи помпи и вентилатори, корабни валове, колянови и мотовилкови лагери на двигатели, бутални компресори.',
        'Steam and gas turbines, generators, large pumps and fans, ship shafts, crankshaft and connecting-rod bearings of engines, reciprocating compressors.',
      ),
      p(
        'Стоящият лагер с пръстен е за бавни и средни обороти без маслена система: транспортьори, мелници, вентилатори. Бързите машини имат принудително мазане с помпа и охладител.',
        'The plummer block with a ring is for slow and medium speeds without an oil system: conveyors, mills, fans. Fast machines have forced lubrication with a pump and a cooler.',
        'intermediate',
      ),
    ],
    advantages: [
      p(
        'Не се износва, докато маслото носи; понася удари; тих е; разглобяем е – вложките се сменят, без да се вади валът отстрани.',
        'It does not wear while the oil carries; it takes shocks; it is quiet; it splits – the shells are changed without pulling the shaft out sideways.',
      ),
      p(
        'Маслото гаси вибрациите. При много високи обороти, където търкалящите лагери не издържат, плъзгащият работи с часове и години.',
        'The oil damps vibration. At very high speeds, where rolling bearings do not last, a plain bearing runs for years.',
        'intermediate',
      ),
    ],
    disadvantages: [
      p(
        'Трие се при пускане; трябва му чисто масло през цялото време; по-широк е от търкалящ лагер и не понася добре наклон на вала.',
        'It rubs at start-up; it needs clean oil all the time; it is wider than a rolling bearing and does not like a tilted shaft.',
      ),
      p(
        `Работната температура зависи от охлаждането: при ${FAST.cfg.rpm} min⁻¹ маслото стига ${ne(FAST.point.T)} °C – над T_lim ${LIMITS.TLim} °C, и пръстенът вече не стига.`,
        `The working temperature depends on the cooling: at ${FAST.cfg.rpm} min⁻¹ the oil reaches ${ne(FAST.point.T)} °C – above T_lim ${LIMITS.TLim} °C, and the ring is no longer enough.`,
        'intermediate',
      ),
    ],
    failures: [
      p(
        'Задиране при пускане без масло, износване от мръсно масло, разтопен бабит при прегряване, умора на бабита при пулсиращ товар.',
        'Seizure at a dry start, wear from dirty oil, melted white metal from overheating, fatigue of the white metal under a pulsing load.',
      ),
      p(
        'Спрял пръстен (стъпало в ставата, гъсто студено масло) – лагерът остава без масло и бабитът се топи за минути. Ниско ниво на маслото действа по същия начин.',
        'A stopped ring (a step in its joint, thick cold oil) – the bearing is left without oil and the white metal melts in minutes. A low oil level does the same.',
        'intermediate',
      ),
      p(
        `Твърде малка хлабина топли повече: при ψ_min маслото е ${ne(TIGHT.point.T, 1)} °C, при ψ_max – ${ne(LOOSE.point.T, 1)} °C, но слоят е ${ne(LOOSE.point.h0, 1)} µm. Ток през лагера (електрическа ерозия) прави матови кратери.`,
        `Too small a clearance runs hotter: at ψ_min the oil is ${ne(TIGHT.point.T, 1)} °C, at ψ_max ${ne(LOOSE.point.T, 1)} °C, but the film is ${ne(LOOSE.point.h0, 1)} µm. Current through the bearing (electrical erosion) makes dull craters.`,
        'engineer',
      ),
    ],
    diagnostics: [
      p(
        'Температурата на корпуса, нивото в шаугласа и дали пръстенът се върти (през отвора за пълнене). Нов шум или вибрация – спиране.',
        'The temperature of the housing, the level in the sight glass and whether the ring turns (through the filler hole). A new noise or vibration – stop.',
      ),
      p(
        'Анализ на маслото: метални частици, вода, вискозитет. Калаени и антимонови частици сочат износване на бабита.',
        'Oil analysis: metal particles, water, viscosity. Tin and antimony in the oil point to wear of the white metal.',
        'intermediate',
      ),
      p(
        `Термодвойка в долната вложка показва повече от термометъра на корпуса. Скок над ${LIMITS.TLim} °C или бавно покачване при същия товар значи, че слоят изтънява.`,
        `A thermocouple in the lower shell shows more than the thermometer on the housing. A jump above ${LIMITS.TLim} °C or a slow climb at the same load means the film is getting thinner.`,
        'engineer',
      ),
    ],
    maintenance: [
      p(
        `Маслото се държи до чертата (около ${nb(OIL_LITRES, 1)} l) и се сменя при всеки ремонт или по анализ. Само масло VG ${OIL.vg} – по-рядкото не носи.`,
        `The oil is kept up to the line (about ${ne(OIL_LITRES, 1)} l) and changed at each overhaul or as the analysis says. VG ${OIL.vg} only – a thinner one does not carry.`,
      ),
      p(
        `Вложките се сменят по двойки. Хлабината се мери с оловна жица или с пластмасова лента: над ${CLEARANCE.max * 2} µm лагерът се ремонтира.`,
        `The shells are changed in pairs. The clearance is measured with a lead wire or a plastic gauge strip: above ${CLEARANCE.max * 2} µm the bearing is repaired.`,
        'intermediate',
      ),
      p(
        'Новият лагер се разработва: първия час на половин товар, докато се изгладят върховете на бабита. Пускането на тежки машини става с хидростатично повдигане.',
        'A new bearing is run in: the first hour at half load, until the peaks of the white metal are smoothed. Heavy machines are started with hydrostatic jacking.',
        'engineer',
      ),
    ],
  },
  formulas: [
    {
      id: 'mean-pressure',
      name: L('Среден натиск', 'Mean pressure'),
      expression: 'p̄ = F / (B · D) ≤ p_lim',
      symbols: [
        { symbol: 'F', meaning: L('радиален товар', 'radial load'), unit: 'N' },
        { symbol: 'B, D', meaning: L('ширина и диаметър на лагера', 'width and diameter of the bearing'), unit: 'mm' },
      ],
      level: 'beginner',
    },
    {
      id: 'speed',
      name: L('Скорост на плъзгане', 'Sliding speed'),
      expression: 'v = π · D · n / 60 000',
      symbols: [{ symbol: 'n', meaning: L('обороти', 'speed'), unit: 'min⁻¹' }],
      level: 'beginner',
    },
    {
      id: 'clearance',
      name: L('Относителна хлабина', 'Relative clearance'),
      expression: 'ψ = s / D,  c = s / 2,  h₀ = c · (1 − ε)',
      symbols: [
        { symbol: 's', meaning: L('диаметрална хлабина', 'diametral clearance'), unit: 'mm' },
        { symbol: 'ε', meaning: L('относително отместване на вала', 'relative eccentricity of the shaft'), unit: '–' },
      ],
      level: 'intermediate',
    },
    {
      id: 'sommerfeld',
      name: L('Число на Зомерфелд', 'Sommerfeld number'),
      expression: 'So = p̄ · ψ² / (η · ω)',
      symbols: [
        { symbol: 'η', meaning: L('динамичен вискозитет при работната температура', 'dynamic viscosity at the working temperature'), unit: 'Pa·s' },
        { symbol: 'ω', meaning: L('ъглова скорост 2π·n/60', 'angular speed 2π·n/60'), unit: 's⁻¹' },
      ],
      level: 'intermediate',
      source: 'DIN 31652',
    },
    {
      id: 'heat',
      name: L('Топлинен баланс', 'Heat balance'),
      expression: 'μ · F · v = α · A · (T − T_a)',
      symbols: [
        { symbol: 'μ', meaning: L('коефициент на триене, от So', 'friction coefficient, from So'), unit: '–' },
        { symbol: 'α', meaning: L('топлоотдаване на корпуса', 'heat transfer of the housing'), unit: 'W/(m²·K)' },
        { symbol: 'A', meaning: L('повърхнина на корпуса π·H·(B_H + H/2)', 'surface of the housing π·H·(B_H + H/2)'), unit: 'm²' },
      ],
      level: 'engineer',
      source: 'DIN 31652-1',
    },
    {
      id: 'petroff',
      name: L('Триене на Петров', 'Petroff friction'),
      expression: 'μ = π · ψ / So',
      symbols: [{ symbol: 'So', meaning: L('число на Зомерфелд (валът в центъра, So ≪ 1)', 'Sommerfeld number (the shaft centred, So ≪ 1)'), unit: '–' }],
      level: 'engineer',
    },
  ],
  examples: [
    {
      id: 'pressure-model',
      title: L('Среден натиск на модела', 'Mean pressure of the model'),
      level: 'beginner',
      given: [
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'B', value: B, unit: 'mm' },
        { symbol: 'D', value: D, unit: 'mm' },
      ],
      steps: [L(`p̄ = 10 000 / (60 · 80) = 2,08 MPa ≤ ${LIMITS.pLim} MPa за бабит.`, `p̄ = 10 000 / (60 · 80) = 2.08 MPa ≤ ${LIMITS.pLim} MPa for white metal.`)],
      answer: { symbol: 'p̄', value: 2.083, unit: 'MPa' },
      compute: (g) => g.F / (g.B * g.D),
    },
    {
      id: 'speed-model',
      title: L('Скорост на плъзгане', 'Sliding speed'),
      level: 'beginner',
      given: [
        { symbol: 'D', value: D, unit: 'mm' },
        { symbol: 'n', value: RPM, unit: 'min⁻¹' },
      ],
      steps: [L('v = π · 80 · 1000 / 60 000 = 4,19 m/s – удобно за маслен пръстен.', 'v = π · 80 · 1000 / 60 000 = 4.19 m/s – comfortable for an oil ring.')],
      answer: { symbol: 'v', value: 4.189, unit: 'm/s' },
      compute: (g) => (Math.PI * g.D * g.n) / 60000,
    },
    {
      id: 'psi-model',
      title: L('Хлабината от допуските', 'The clearance from the tolerances'),
      level: 'intermediate',
      given: [
        { symbol: 's_min', value: CLEARANCE.min, unit: 'µm' },
        { symbol: 's_max', value: CLEARANCE.max, unit: 'µm' },
        { symbol: 'D', value: D, unit: 'mm' },
      ],
      steps: [
        L(`s_min = 70 − (−10) = 80 µm, s_max = 90 − (−29) = 119 µm; средно 99,5 µm.`, `s_min = 70 − (−10) = 80 µm, s_max = 90 − (−29) = 119 µm; 99.5 µm on average.`),
        L(`ψ = 0,0995 / 80 = 1,244 ‰ (за ${nb(J0.v, 1)} m/s препоръката е ≈ ${nb(J0.psiGuide * 1000, 2)} ‰).`, `ψ = 0.0995 / 80 = 1.244 ‰ (for ${ne(J0.v, 1)} m/s the guide is about ${ne(J0.psiGuide * 1000, 2)} ‰).`),
      ],
      answer: { symbol: 'ψ', value: 1.244, unit: '‰' },
      compute: (g) => (g.s_min + g.s_max) / 2 / g.D,
    },
    {
      id: 'sommerfeld-model',
      title: L('Числото на Зомерфелд', 'The Sommerfeld number'),
      level: 'intermediate',
      given: [
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'ψ', value: PSI_PM, unit: '‰' },
        { symbol: 'η', value: ETA, unit: 'Pa·s' },
        { symbol: 'n', value: RPM, unit: 'min⁻¹' },
      ],
      steps: [
        L(`η на VG 68 при ${nb(P.T, 0)} °C ≈ 0,0162 Pa·s; ω = 2π · 1000 / 60 = 104,7 s⁻¹.`, `η of VG 68 at ${ne(P.T, 0)} °C ≈ 0.0162 Pa·s; ω = 2π · 1000 / 60 = 104.7 s⁻¹.`),
        L(`So = 2,083·10⁶ · (1,244·10⁻³)² / (0,0162 · 104,7) = ${nb(So, 2)} – тежко натоварен.`, `So = 2.083·10⁶ · (1.244·10⁻³)² / (0.0162 · 104.7) = ${ne(So, 2)} – heavily loaded.`),
      ],
      answer: { symbol: 'So', value: Number(So.toFixed(3)), unit: '–' },
      compute: (g) => sommerfeld(g.F, B, D, g['ψ'] / 1000, g['η'], g.n),
    },
    {
      id: 'film-model',
      title: L('Най-тънкият слой', 'The thinnest film'),
      level: 'engineer',
      given: [
        { symbol: 'c', value: 49.75, unit: 'µm' },
        { symbol: 'ε', value: Number(P.film.eps.toFixed(3)), unit: '–' },
      ],
      steps: [
        L(`От So = ${nb(P.So, 2)} при B/D = 0,75: ε = ${nb(P.film.eps, 3)}.`, `From So = ${ne(P.So, 2)} at B/D = 0.75: ε = ${ne(P.film.eps, 3)}.`),
        L(`h₀ = 49,75 · (1 − ${nb(P.film.eps, 3)}) = ${nb(49.75 * (1 - Number(P.film.eps.toFixed(3))), 1)} µm ≥ h_lim ${LIMITS.hLim} µm.`, `h₀ = 49.75 · (1 − ${ne(P.film.eps, 3)}) = ${ne(49.75 * (1 - Number(P.film.eps.toFixed(3))), 1)} µm ≥ h_lim ${LIMITS.hLim} µm.`),
      ],
      answer: { symbol: 'h₀', value: Number((49.75 * (1 - Number(P.film.eps.toFixed(3)))).toFixed(2)), unit: 'µm' },
      compute: (g) => g.c * (1 - g['ε']),
    },
    {
      id: 'heat-model',
      title: L('Работната температура', 'The working temperature'),
      level: 'engineer',
      given: [
        { symbol: 'μ', value: Number(P.mu.toFixed(5)), unit: '–' },
        { symbol: 'F', value: LOAD, unit: 'N' },
        { symbol: 'v', value: 4.189, unit: 'm/s' },
        { symbol: 'α', value: ALPHA, unit: 'W/(m²·K)' },
        { symbol: 'A', value: Number(AREA.toFixed(3)), unit: 'm²' },
        { symbol: 'T_a', value: DEFAULT_CONFIG.ambient, unit: '°C' },
      ],
      steps: [
        L(`P_f = μ·F·v = ${nb(P.mu, 5)} · 10 000 · 4,189 = ${nb(P.mu * LOAD * 4.189, 0)} W.`, `P_f = μ·F·v = ${ne(P.mu, 5)} · 10 000 · 4.189 = ${ne(P.mu * LOAD * 4.189, 0)} W.`),
        L(
          `A = π · ${HOUSING.height} · (${HOUSING.length} + ${HOUSING.height / 2}) = ${nb(AREA, 3)} m²; T = 30 + ${nb(P.mu * LOAD * 4.189, 0)} / (15 · ${nb(AREA, 3)}) = ${nb(30 + (P.mu * LOAD * 4.189) / (ALPHA * Number(AREA.toFixed(3))), 1)} °C.`,
          `A = π · ${HOUSING.height} · (${HOUSING.length} + ${HOUSING.height / 2}) = ${ne(AREA, 3)} m²; T = 30 + ${ne(P.mu * LOAD * 4.189, 0)} / (15 · ${ne(AREA, 3)}) = ${ne(30 + (P.mu * LOAD * 4.189) / (ALPHA * Number(AREA.toFixed(3))), 1)} °C.`,
        ),
        L('μ е взето при същата температура – затова изчислението се повтаря, докато T спре да се мени.', 'μ is taken at that same temperature – so the calculation is repeated until T stops changing.'),
      ],
      answer: { symbol: 'T', value: Number((30 + (Number(P.mu.toFixed(5)) * LOAD * 4.189) / (ALPHA * Number(AREA.toFixed(3)))).toFixed(2)), unit: '°C' },
      compute: (g) => g.T_a + (g['μ'] * g.F * g.v) / (g['α'] * g.A),
    },
  ],
  exercises: [
    {
      id: 'pressure-25',
      level: 'beginner',
      prompt: L('Лагер ø100 × 80 носи 25 kN. Какъв е средният натиск?', 'A ø100 × 80 bearing carries 25 kN. What is the mean pressure?'),
      given: [
        { symbol: 'F', value: 25000, unit: 'N' },
        { symbol: 'B', value: 80, unit: 'mm' },
        { symbol: 'D', value: 100, unit: 'mm' },
      ],
      answer: { symbol: 'p̄', unit: 'MPa' },
      hint: L('p̄ = F / (B · D)', 'p̄ = F / (B · D)'),
      explain: L('25 000 / 8000 = 3,1 MPa – още под 5 MPa за бабит.', '25 000 / 8000 = 3.1 MPa – still under 5 MPa for white metal.'),
      solve: (g) => g.F / (g.B * g.D),
    },
    {
      id: 'speed-120',
      level: 'beginner',
      prompt: L('Каква е скоростта на плъзгане на шийка ø120 при 1500 min⁻¹?', 'What is the sliding speed of a ø120 journal at 1500 min⁻¹?'),
      given: [
        { symbol: 'D', value: 120, unit: 'mm' },
        { symbol: 'n', value: 1500, unit: 'min⁻¹' },
      ],
      answer: { symbol: 'v', unit: 'm/s' },
      hint: L('v = π · D · n / 60 000', 'v = π · D · n / 60 000'),
      explain: L('π · 120 · 1500 / 60 000 = 9,4 m/s – близо до границата за маслен пръстен.', 'π · 120 · 1500 / 60 000 = 9.4 m/s – close to the limit for an oil ring.'),
      solve: (g) => (Math.PI * g.D * g.n) / 60000,
    },
    {
      id: 'psi-60',
      level: 'intermediate',
      prompt: L('Шийка ø60 има диаметрална хлабина 90 µm. Каква е относителната хлабина ψ в ‰?', 'A ø60 journal has a diametral clearance of 90 µm. What is the relative clearance ψ in ‰?'),
      given: [
        { symbol: 's', value: 90, unit: 'µm' },
        { symbol: 'D', value: 60, unit: 'mm' },
      ],
      answer: { symbol: 'ψ', unit: '‰' },
      hint: L('ψ = s / D (µm / mm дава ‰)', 'ψ = s / D (µm / mm gives ‰)'),
      explain: L('90 / 60 = 1,5 ‰ – в обичайния диапазон 0,8 … 2 ‰.', '90 / 60 = 1.5 ‰ – in the usual range of 0.8 … 2 ‰.'),
      solve: (g) => g.s / g.D,
    },
    {
      id: 'friction-power',
      level: 'intermediate',
      prompt: L('Лагер с μ = 0,004 носи 8 kN при 5 m/s. Колко топлина прави триенето?', 'A bearing with μ = 0.004 carries 8 kN at 5 m/s. How much heat does the friction make?'),
      given: [
        { symbol: 'μ', value: 0.004, unit: '–' },
        { symbol: 'F', value: 8000, unit: 'N' },
        { symbol: 'v', value: 5, unit: 'm/s' },
      ],
      answer: { symbol: 'P_f', unit: 'W' },
      hint: L('P_f = μ · F · v', 'P_f = μ · F · v'),
      explain: L('0,004 · 8000 · 5 = 160 W – колкото малък нагревател, непрекъснато.', '0.004 · 8000 · 5 = 160 W – like a small heater, all the time.'),
      solve: (g) => g['μ'] * g.F * g.v,
    },
    {
      id: 'housing-temp',
      level: 'engineer',
      prompt: L('Триенето е 200 W, корпусът е 0,3 m² с α = 15 W/(m²·K), въздухът 25 °C. До каква температура стига маслото?', 'The friction is 200 W, the housing 0.3 m² with α = 15 W/(m²·K), the air 25 °C. What temperature does the oil reach?'),
      given: [
        { symbol: 'P_f', value: 200, unit: 'W' },
        { symbol: 'A', value: 0.3, unit: 'm²' },
        { symbol: 'α', value: 15, unit: 'W/(m²·K)' },
        { symbol: 'T_a', value: 25, unit: '°C' },
      ],
      answer: { symbol: 'T', unit: '°C' },
      hint: L('T = T_a + P_f / (α · A)', 'T = T_a + P_f / (α · A)'),
      explain: L('25 + 200 / 4,5 = 69,4 °C – под T_lim 80 °C (ако триенето остане същото при тази температура).', '25 + 200 / 4.5 = 69.4 °C – under T_lim 80 °C (if the friction stays the same at that temperature).'),
      solve: (g) => g.T_a + g.P_f / (g['α'] * g.A),
    },
    {
      id: 'petroff-light',
      level: 'engineer',
      prompt: L('Бърз леко натоварен лагер: So = 0,05, ψ = 1,5 ‰. Какъв е коефициентът на триене по Петров?', 'A fast lightly loaded bearing: So = 0.05, ψ = 1.5 ‰. What is the friction coefficient after Petroff?'),
      given: [
        { symbol: 'So', value: 0.05, unit: '–' },
        { symbol: 'ψ', value: 1.5, unit: '‰' },
      ],
      answer: { symbol: 'μ', unit: '–' },
      hint: L('μ = π · ψ / So', 'μ = π · ψ / So'),
      explain: L('π · 0,0015 / 0,05 = 0,094 – десет пъти повече от модела: бързите лагери се топлят от срязване на маслото.', 'π · 0.0015 / 0.05 = 0.094 – ten times the model: fast bearings heat up from shearing the oil.'),
      solve: (g) => petroffMu(g.So, g['ψ'] / 1000),
    },
  ],
  quiz: [
    {
      level: 'beginner',
      q: L('Какво носи вала в работещ плъзгащ лагер?', 'What carries the shaft in a running plain bearing?'),
      options: [L('Тънък слой масло под налягане', 'A thin film of oil under pressure'), L('Сачми', 'Balls'), L('Самият бабит, допрян до вала', 'The white metal itself, touching the shaft')],
      correct: 0,
      explain: L(`Валът плава на ${nb(P.h0, 1)} µm масло; металът се допира само при пускане и спиране.`, `The shaft floats on ${ne(P.h0, 1)} µm of oil; the metal touches only when starting and stopping.`),
    },
    {
      level: 'beginner',
      q: L('Защо горната вложка има прозорец?', 'Why does the upper shell have a window?'),
      options: [L('През него минава масленият пръстен', 'The oil ring passes through it'), L('За да е по-лека', 'To make it lighter'), L('За да се вижда валът', 'So that the shaft can be seen')],
      correct: 0,
      explain: L('Пръстенът виси на вала през прозореца и носи масло от ваната. Долната вложка носи товара и е без прозорец.', 'The ring hangs on the shaft through the window and carries oil from the sump. The lower shell carries the load and has no window.'),
    },
    {
      level: 'beginner',
      q: L('Кога се износва плъзгащият лагер?', 'When does a plain bearing wear?'),
      options: [L('При пускане и спиране', 'When starting and stopping'), L('При пълни обороти', 'At full speed'), L('Само при претоварване', 'Only when overloaded')],
      correct: 0,
      explain: L(`Под ${nb(J0.nTransition, 0)} min⁻¹ слоят е по-тънък от ${LIMITS.hLim} µm и върховете се допират.`, `Below ${ne(J0.nTransition, 0)} min⁻¹ the film is thinner than ${LIMITS.hLim} µm and the peaks touch.`),
    },
    {
      level: 'beginner',
      q: L('Защо вложките са облицовани с мек бабит?', 'Why are the shells lined with soft white metal?'),
      options: [
        L('Прощава: поема частици и не наранява вала при пускане', 'It forgives: it takes in particles and does not damage the shaft at start-up'),
        L('Защото е по-здрав от стоманата', 'Because it is stronger than steel'),
        L('За да провежда ток', 'To conduct current'),
      ],
      correct: 0,
      explain: L(`Бабитът е ${LINING.hardness}: ако нещо се обърка, страда вложката, която се сменя, а не валът.`, `The white metal is ${LINING.hardness}: if something goes wrong the shell suffers, which is changed, not the shaft.`),
    },
    {
      level: 'intermediate',
      q: L('Какво става с дебелината на слоя, ако оборотите паднат?', 'What happens to the film thickness if the speed falls?'),
      options: [L('Изтънява – So расте, валът слиза', 'It gets thinner – So grows, the shaft sinks'), L('Удебелява', 'It gets thicker'), L('Не се мени', 'It does not change')],
      correct: 0,
      explain: L(`So е обратно на ω. Но и маслото изстива: при ${SLOW.cfg.rpm} min⁻¹ то е ${nb(SLOW.point.T, 0)} °C и слоят пак е ${nb(SLOW.point.h0, 1)} µm.`, `So goes as 1/ω. But the oil cools too: at ${SLOW.cfg.rpm} min⁻¹ it is ${ne(SLOW.point.T, 0)} °C and the film is still ${ne(SLOW.point.h0, 1)} µm.`),
    },
    {
      level: 'intermediate',
      q: L('Защо не бива да се налее по-рядко масло VG 32?', 'Why must a thinner VG 32 oil not be poured in?'),
      options: [L('Слоят изтънява и смесеното триене започва при по-високи обороти', 'The film gets thinner and mixed friction starts at a higher speed'), L('Пръстенът спира', 'The ring stops'), L('Корпусът прегрява', 'The housing overheats')],
      correct: 0,
      explain: L(`С VG 32: h₀ = ${nb(THIN.point.h0, 1)} µm, n_tr = ${nb(THIN.nTransition, 0)} min⁻¹ (с VG 68: ${nb(P.h0, 1)} µm и ${nb(J0.nTransition, 0)}). Триенето пада, но лагерът носи по-слабо.`, `With VG 32: h₀ = ${ne(THIN.point.h0, 1)} µm, n_tr = ${ne(THIN.nTransition, 0)} min⁻¹ (with VG 68: ${ne(P.h0, 1)} µm and ${ne(J0.nTransition, 0)}). The friction falls, but the bearing carries less well.`),
    },
    {
      level: 'intermediate',
      q: L('Колко бързо се върти масленият пръстен?', 'How fast does the oil ring turn?'),
      options: [L('По-бавно от вала – плъзга се по маслото', 'Slower than the shaft – it slips on the oil'), L('Колкото вала', 'As fast as the shaft'), L('По-бързо от вала', 'Faster than the shaft')],
      correct: 0,
      explain: L(`Пръстенът ø${RING.innerD} би се търкалял с ${nb((RPM * D) / RING.innerD, 0)} min⁻¹, но се плъзга: около ${nb(RPM * RING_RATIO, 0)} min⁻¹.`, `The ø${RING.innerD} ring would roll at ${ne((RPM * D) / RING.innerD, 0)} min⁻¹, but it slips: about ${ne(RPM * RING_RATIO, 0)} min⁻¹.`),
    },
    {
      level: 'intermediate',
      q: L('Къде е най-тънкият слой масло?', 'Where is the thinnest oil film?'),
      options: [
        L('Встрани от посоката на товара, по посока на въртенето', 'Aside from the line of the load, in the direction of rotation'),
        L('Точно под вала, по посоката на товара', 'Right below the shaft, on the line of the load'),
        L('Горе, под капака', 'At the top, under the cap'),
      ],
      correct: 0,
      explain: L(`Валът е отместен на ${nb(P.film.beta, 0)}° от товара (ъгъл на положението): клинът го бута и встрани, не само нагоре.`, `The shaft is off by ${ne(P.film.beta, 0)}° from the load (the attitude angle): the wedge pushes it sideways too, not only up.`),
    },
    {
      level: 'engineer',
      q: L('Какво казва числото на Зомерфелд So = 1,9?', 'What does a Sommerfeld number So = 1.9 tell?'),
      options: [L('Тежко натоварен, бавен лагер: ε ≈ 0,74', 'A heavily loaded, slow bearing: ε ≈ 0.74'), L('Леко натоварен, бърз лагер', 'A lightly loaded, fast bearing'), L('Че лагерът е претоварен', 'That the bearing is overloaded')],
      correct: 0,
      explain: L('So > 1 – тежко натоварен: валът е близо до вложката, но още плава. Решава h₀ ≥ h_lim, не So.', 'So > 1 – heavily loaded: the shaft is close to the shell but still floats. What decides is h₀ ≥ h_lim, not So.'),
    },
    {
      level: 'engineer',
      q: L('Какво прави по-голяма хлабина (ψ_max вместо ψ_min)?', 'What does a larger clearance do (ψ_max instead of ψ_min)?'),
      options: [L('По-хладно масло, но малко по-тънък слой', 'Cooler oil but a slightly thinner film'), L('По-горещо масло и по-дебел слой', 'Hotter oil and a thicker film'), L('Нищо – So не зависи от ψ', 'Nothing – So does not depend on ψ')],
      correct: 0,
      explain: L(`ψ_min: ${nb(TIGHT.point.T, 1)} °C и ${nb(TIGHT.point.h0, 1)} µm; ψ_max: ${nb(LOOSE.point.T, 1)} °C и ${nb(LOOSE.point.h0, 1)} µm. Повече масло минава и отнася топлина.`, `ψ_min: ${ne(TIGHT.point.T, 1)} °C and ${ne(TIGHT.point.h0, 1)} µm; ψ_max: ${ne(LOOSE.point.T, 1)} °C and ${ne(LOOSE.point.h0, 1)} µm. More oil passes and takes heat away.`),
    },
    {
      level: 'engineer',
      q: L(`Защо лагерът не бива да върти ${FAST.cfg.rpm} min⁻¹?`, `Why must the bearing not run at ${FAST.cfg.rpm} min⁻¹?`),
      options: [
        L(`Маслото стига ${nb(FAST.point.T, 0)} °C – над T_lim`, `The oil reaches ${ne(FAST.point.T, 0)} °C – above T_lim`),
        L('Слоят става твърде тънък', 'The film gets too thin'),
        L('Средният натиск расте', 'The mean pressure rises'),
      ],
      correct: 0,
      explain: L(`Триенето расте с оборотите, а корпусът отдава все същите ${nb(J0.heatPerK, 1)} W/K. Трябва охладител или принудително мазане.`, `The friction grows with the speed, but the housing still gives off the same ${ne(J0.heatPerK, 1)} W/K. A cooler or forced lubrication is needed.`),
    },
    {
      level: 'engineer',
      q: L('Защо студеният лагер прави повече топлина?', 'Why does a cold bearing make more heat?'),
      options: [L('Студеното масло е по-гъсто и се срязва по-трудно', 'The cold oil is thicker and harder to shear'), L('Металът се допира', 'The metal touches'), L('Пръстенът не се върти', 'The ring does not turn')],
      correct: 0,
      explain: L(`При ${DEFAULT_CONFIG.ambient} °C VG ${OIL.vg} има ν = ${nb(oilViscosityNu(OIL.vg, DEFAULT_CONFIG.ambient), 0)} mm²/s: триене ${nb(J0.cold.Pf, 0)} W вместо ${nb(P.Pf, 0)} W. Затова лагерът сам се затопля до баланса.`, `At ${DEFAULT_CONFIG.ambient} °C VG ${OIL.vg} has ν = ${ne(oilViscosityNu(OIL.vg, DEFAULT_CONFIG.ambient), 0)} mm²/s: ${ne(J0.cold.Pf, 0)} W of friction instead of ${ne(P.Pf, 0)} W. So the bearing warms itself up to the balance.`),
    },
    {
      level: 'beginner',
      q: L('Товарът расте. Какво поддава първо в плъзгащия лагер?', 'The load grows. What gives way first in the plain bearing?'),
      options: [
        L('Масленият слой става по-тънък от неравностите и бабитът се износва', 'The oil film gets thinner than the roughness and the white metal wears'),
        L('Болтовете на капака се скъсват', 'The cap bolts break'),
        L('Валът се огъва', 'The shaft bends'),
      ],
      correct: 0,
      explain: L(
        `Смесено триене при ${nb(FAIL.mixed / 1000, 1)} kN; бабитът се провлича чак при ${nb(FAIL.lining / 1000, 1)}, а заяждане – при ${nb(FAIL.seizure / 1000, 1)} kN.`,
        `Mixed friction at ${ne(FAIL.mixed / 1000, 1)} kN; the white metal yields only at ${ne(FAIL.lining / 1000, 1)} and it seizes at ${ne(FAIL.seizure / 1000, 1)} kN.`,
      ),
    },
    {
      level: 'beginner',
      q: L('Къде е най-голямо налягането по ширината на вложката?', 'Where is the pressure highest across the width of the shell?'),
      options: [L('В средата', 'In the middle'), L('При краищата', 'At the edges'), L('Еднакво е навсякъде', 'It is the same everywhere')],
      correct: 0,
      explain: L(
        `При краищата маслото изтича встрани и налягането пада до нула; в средата е ${nb(FILM.pMax, 1)} MPa.`,
        `At the edges the oil runs out sideways and the pressure falls to nothing; in the middle it is ${ne(FILM.pMax, 1)} MPa.`,
      ),
    },
    {
      level: 'intermediate',
      q: L(`Средният натиск е ${nb(J0.pMean, 2)} MPa. Колко е най-голямото налягане под вала?`, `The mean pressure is ${ne(J0.pMean, 2)} MPa. What is the highest pressure under the shaft?`),
      options: [
        L(`Около ${nb(FILM.pMax, 1)} MPa`, `About ${ne(FILM.pMax, 1)} MPa`),
        L(`${nb(J0.pMean, 2)} MPa`, `${ne(J0.pMean, 2)} MPa`),
        L(`Около ${nb(J0.pMean / 2, 1)} MPa`, `About ${ne(J0.pMean / 2, 1)} MPa`),
      ],
      correct: 0,
      explain: L(
        `Налягането е събрано в тясна ивица пред най-тънкия слой и пада до нула встрани: връх ${nb(FILM.pMax / J0.pMean, 1)}·p̄.`,
        `The pressure gathers in a narrow band before the thinnest film and falls to nothing at the sides: a peak of ${ne(FILM.pMax / J0.pMean, 1)}·p̄.`,
      ),
    },
    {
      level: 'intermediate',
      q: L('Защо болтовете на капака не носят товара, когато той е към основата?', 'Why do the cap bolts carry none of the load when it points into the base?'),
      options: [
        L('Долната вложка предава товара право в основата', 'The lower shell passes the load straight into the base'),
        L('Болтовете са твърде слаби', 'The bolts are too weak'),
        L('Маслото поема товара само', 'The oil takes the load by itself'),
      ],
      correct: 0,
      explain: L(
        `Болтовете само затварят капака с предварителното затягане. Ако товарът е към капака, слоят отива в горната вложка (на ${nb(deg(UP.psiMin), 0)}° от върха) – там е прозорецът – и болтовете поемат по F/2.`,
        `The bolts only close the cap with their preload. If the load points to the cap, the film moves into the upper shell (${ne(deg(UP.psiMin), 0)}° from the top) – where the window is – and the bolts take F/2 each.`,
      ),
    },
    {
      level: 'engineer',
      q: L('Защо лек товар 2 kN е опасен за този лагер?', 'Why is a light 2 kN load dangerous for this bearing?'),
      options: [
        L(`Валът е почти в средата (ε ${nb(LIGHT.point.film.eps, 2)}) – слоят не го държи и той се върти в кръг (маслен вихър)`, `The shaft is nearly centred (ε ${ne(LIGHT.point.film.eps, 2)}) – the film does not hold it and it whirls round`),
        L('Маслото се прегрява', 'The oil overheats'),
        L('Смесено триене', 'Mixed friction'),
      ],
      correct: 0,
      explain: L(
        `Под ε ≈ ${nb(WHIRL_EPS, 1)} масленият слой не дърпа вала към едно място и той може да обикаля с около половината от оборотите.`,
        `Below ε ≈ ${ne(WHIRL_EPS, 1)} the film no longer pulls the shaft to one place and it may orbit at about half the speed.`,
      ),
    },
    {
      level: 'engineer',
      q: L('Защо бабитът поддава при по-малък товар, когато лагерът е по-топъл?', 'Why does the white metal give way at a smaller load when the bearing is warmer?'),
      options: [
        L('Границата му на провлачане пада с температурата', 'Its yield falls with the temperature'),
        L('Бабитът се разширява и хлабината изчезва', 'The white metal expands and the clearance disappears'),
        L('Маслото става по-гъсто', 'The oil gets thicker'),
      ],
      correct: 0,
      explain: L(
        `σ0,2 е около ${nb(liningYield(20), 0)} MPa при 20 °C и ${nb(liningYield(P.T), 0)} MPa при ${nb(P.T, 0)} °C (ориентировъчно); а по-топлото масло прави и слоя по-тънък, и върха по-висок.`,
        `σ0.2 is about ${ne(liningYield(20), 0)} MPa at 20 °C and ${ne(liningYield(P.T), 0)} MPa at ${ne(P.T, 0)} °C (estimated); and the warmer oil makes the film thinner and the peak higher as well.`,
      ),
    },
  ],
};
