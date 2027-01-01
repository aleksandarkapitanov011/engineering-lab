/**
 * Notebook pages of the plain bearing: how the shaft lifts on its oil wedge, the Sommerfeld number that gathers the
 * load, the clearance, the oil and the speed into one figure, the heat balance that sets the working temperature, the
 * oil ring that feeds the bearing without a pump, and the mixed friction below the transition speed; then, after the
 * Model-tab tools, what gives way first when the load climbs and how the pressure lies on the white metal. The figures
 * (theoryFigs.ts) are drawn with the model itself; every number comes from params.ts, the engineering library and the
 * tools.
 */
import type { TheoryPage } from '../../core/types';
import { L } from '../common/notebook3d';
import { ALPHA, AREA, B, CLEARANCE, D, DEFAULT_CONFIG, HOUSING, J0, LIMITS, LINING, OIL, PSI, RING, RING_DROP, RING_RATIO, RPM, SEIZE_H, analyse, liningYield } from './params';
import { heatCapacity } from './drawings/assembly';
import { heatFig, ladderFig, ringFig, shellFig, sommerfeldFig, stribeckFig, wedgeFig } from './theoryFigs';
import { filmOf } from './film';
import { failureLoads } from './overload';

const f0 = (x: number): string => x.toFixed(0);
const f1 = (x: number): string => x.toFixed(1);
const f2 = (x: number): string => x.toFixed(2);
const P = J0.point;
const FAST = analyse({ ...DEFAULT_CONFIG, rpm: 1500 });
const SLOW = analyse({ ...DEFAULT_CONFIG, rpm: 300 });
const THIN = analyse({ ...DEFAULT_CONFIG, vg: 32 });
const FAIL = failureLoads(J0);
const AT_MIXED = analyse({ ...DEFAULT_CONFIG, load: FAIL.mixed });
const FILM = filmOf(J0);
const NARROW = analyse({ ...DEFAULT_CONFIG, width: 30 });
const WIDE = analyse({ ...DEFAULT_CONFIG, width: 90 });
const kN = (F: number): string => f1(F / 1000);
const dip = HOUSING.oilY - (-RING_DROP - RING.innerD / 2 - RING.section);

export const theory: TheoryPage[] = [
  {
    id: 'wedge',
    title: L('Масленият клин', 'The oil wedge'),
    sentences: [
      L(
        `В покой валът ø${D} лежи на долната вложка. Между тях има **хлабина** ${CLEARANCE.min} … ${CLEARANCE.max} µm по диаметъра – по-малко от косъм.`,
        `At rest the ø${D} shaft lies on the lower shell. Between them is a **clearance** of ${CLEARANCE.min} … ${CLEARANCE.max} µm on the diameter – less than a hair.`,
      ),
      L(
        'Когато се върти, валът влачи маслото след себе си в стесняващата се хлабина. Маслото не може да се сгъсти – натискът в него расте и __повдига вала__.',
        'As it turns, the shaft drags the oil after itself into the narrowing gap. The oil cannot be squeezed – the pressure in it rises and __lifts the shaft__.',
      ),
      L(
        `При ${RPM} min⁻¹ центърът на вала е отместен с ε = ${f2(P.film.eps)} от хлабината, на ${f0(P.film.beta)}° от посоката на товара. Най-тънкото място е ==h₀ = ${f1(P.h0)} µm==.`,
        `At ${RPM} min⁻¹ the centre of the shaft is off by ε = ${f2(P.film.eps)} of the clearance, ${f0(P.film.beta)}° from the line of the load. The thinnest place is ==h₀ = ${f1(P.h0)} µm==.`,
      ),
      L(
        `Средният натиск е p̄ = F/(B·D) = ${f2(J0.pMean)} MPa, но в слоя достига **${f1(J0.pMax)} MPa**. Металът __не се допира__: целият товар минава през маслото.`,
        `The mean pressure is p̄ = F/(B·D) = ${f2(J0.pMean)} MPa, but in the film it reaches **${f1(J0.pMax)} MPa**. The metal __does not touch__: the whole load passes through the oil.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – лагерът в разрез при пускане; отстрани – валът в хлабината и натискът около него', 'fig. 1 – the bearing cut across as it starts; beside it – the shaft in its clearance and the pressure round it'),
      formulaNote: L(`c = ${f1(J0.c)} µm (радиална хлабина), ε = e/c`, `c = ${f1(J0.c)} µm (radial clearance), ε = e/c`),
      sticky: L('Като аквапланинг: колкото по-бързо, толкова по-добре носи – стига маслото да не свърши.', 'Like aquaplaning: the faster, the better it carries – as long as the oil does not run out.'),
    },
    formula: 'p̄ = F / (B·D),  h<sub>0</sub> = c·(1 − ε)',
    illustration: wedgeFig,
  },
  {
    id: 'sommerfeld',
    title: L('Числото на Зомерфелд', 'The Sommerfeld number'),
    sentences: [
      L(
        'Дали валът плава високо или лежи ниско зависи от четири неща: товара, хлабината, вискозитета на маслото и оборотите. Те се събират в **едно число**.',
        'Whether the shaft floats high or sits low depends on four things: the load, the clearance, the viscosity of the oil and the speed. They gather into **one number**.',
      ),
      L(
        `So = p̄·ψ² / (η·ω), с ψ = ${f2(PSI.mean * 1000)} ‰ (относителна хлабина). В модела ==So = ${f2(P.So)}== – тежко натоварен лагер.`,
        `So = p̄·ψ² / (η·ω), with ψ = ${f2(PSI.mean * 1000)} ‰ (the relative clearance). In the model ==So = ${f2(P.So)}== – a heavily loaded bearing.`,
      ),
      L(
        'От So следват ε, триенето и дебитът. Тук те са __решени числено__ от уравнението на Рейнолдс и сверени с таблиците на Raimondi–Boyd.',
        'From So follow ε, the friction and the flow. Here they are __solved numerically__ from the Reynolds equation and checked against the Raimondi–Boyd tables.',
      ),
      L(
        'Двойно по-голям товар – двойно So. По-голяма хлабина – So расте с квадрата ѝ. Затова хлабината е **най-силният лост** на конструктора.',
        'Twice the load – twice the So. A larger clearance – So grows with its square. That is why the clearance is the designer’s **strongest lever**.',
      ),
    ],
    annotations: {
      caption: L('фиг. 2 – оборотите падат и растат; точката върви по кривата ε(So)', 'fig. 2 – the speed falls and climbs; the point runs along the curve ε(So)'),
      formulaNote: L('DIN 31652 / ISO 7902; ω = 2π·n/60', 'DIN 31652 / ISO 7902; ω = 2π·n/60'),
      sticky: L('So < 1 – леко натоварен, бърз лагер. So > 1 – тежко натоварен, бавен.', 'So < 1 – a lightly loaded, fast bearing. So > 1 – a heavily loaded, slow one.'),
    },
    formula: 'So = p̄·ψ² / (η·ω),  ψ = (D − d) / D',
    illustration: sommerfeldFig,
  },
  {
    id: 'heat',
    title: L('Топлинният баланс', 'The heat balance'),
    sentences: [
      L(
        `Триенето в маслото е малко – μ = ${P.mu.toFixed(4)} – но при ${f1(J0.v)} m/s прави **${f0(P.Pf)} W** топлина. Без помпа и охладител тя излиза само през стените на корпуса.`,
        `The friction in the oil is small – μ = ${P.mu.toFixed(4)} – but at ${f1(J0.v)} m/s it makes **${f0(P.Pf)} W** of heat. With no pump and no cooler it leaves only through the walls of the housing.`,
      ),
      L(
        `Корпусът с повърхнина ${f2(AREA)} m² отдава ${f1(ALPHA * AREA)} W на всеки градус над въздуха. Маслото се топли, става по-рядко и триенето пада.`,
        `The housing with ${f2(AREA)} m² gives off ${f1(ALPHA * AREA)} W for every degree above the air. The oil warms, thins and the friction falls.`,
      ),
      L(
        `Двете се срещат при ==${f0(P.T)} °C==. Лагерът стига дотам сам: времеконстантата е около ${f1(heatCapacity() / (ALPHA * AREA) / 3600)} h, след три такива е почти там.`,
        `The two meet at ==${f0(P.T)} °C==. The bearing gets there by itself: the time constant is about ${f1(heatCapacity() / (ALPHA * AREA) / 3600)} h, and after three of them it is nearly there.`,
      ),
      L(
        `Студеното масло при ${DEFAULT_CONFIG.ambient} °C дава слой ${f1(J0.cold.h0)} µm, но триене ${f0(J0.cold.Pf)} W. Топлото – ${f1(P.h0)} µm. __Слоят се самонастройва__: при ${FAST.cfg.rpm} min⁻¹ маслото стига ${f0(FAST.point.T)} °C – над T_lim ${LIMITS.TLim}.`,
        `Cold oil at ${DEFAULT_CONFIG.ambient} °C gives a ${f1(J0.cold.h0)} µm film, but ${f0(J0.cold.Pf)} W of friction. Warm – ${f1(P.h0)} µm. __The film sets itself__: at ${FAST.cfg.rpm} min⁻¹ the oil reaches ${f0(FAST.point.T)} °C – above T_lim ${LIMITS.TLim}.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 3 – първите пет часа след пускане; корпусът оцветен по температурата', 'fig. 3 – the first five hours after the start; the housing coloured by its temperature'),
      formulaNote: L(`A = π·H·(B_H + H/2) по DIN 31652-1; α = ${ALPHA} W/(m²·K) – ориентировъчно`, `A = π·H·(B_H + H/2) after DIN 31652-1; α = ${ALPHA} W/(m²·K) – estimated`),
      sticky: L('Всеки градус отнема от вискозитета: VG 68 при 70 °C е три пъти по-рядко, отколкото при 40 °C.', 'Every degree takes from the viscosity: VG 68 at 70 °C is three times as thin as at 40 °C.'),
    },
    formula: 'μ·F·v = α·A·(T − T<sub>a</sub>)',
    illustration: heatFig,
  },
  {
    id: 'ring',
    title: L('Масленият пръстен', 'The oil ring'),
    sentences: [
      L(
        `Свободен месингов пръстен ø${RING.innerD} виси на вала през прозорец в горната вложка. Долу се потапя ${f0(dip)} mm в маслото на ваната.`,
        `A loose brass ring ø${RING.innerD} hangs on the shaft through a window in the upper shell. At the bottom it dips ${f0(dip)} mm into the oil of the sump.`,
      ),
      L(
        `Валът го върти с триене – около ${f0(RPM * RING_RATIO)} min⁻¹, по-бавно, отколкото би се търкалял, защото се плъзга по маслото. Пръстенът __гребе масло__ отдолу и го оставя върху вала.`,
        `The shaft turns it by friction – at about ${f0(RPM * RING_RATIO)} min⁻¹, slower than it would roll, because it slips on the oil. The ring __scoops oil__ from below and leaves it on the shaft.`,
      ),
      L(
        `Слоят тегли през хлабината ==${f2(P.Q)} l/min==; ${f0(100 * P.film.sideShare)} % изтичат встрани и капят обратно. Маслото обикаля, без помпа и без тръби.`,
        `The film draws ==${f2(P.Q)} l/min== through the clearance; ${f0(100 * P.film.sideShare)} % leave at the sides and drip back. The oil goes round with no pump and no pipes.`,
      ),
      L(
        'Пръстенът работи до около 10 … 15 m/s по вала: по-бързо пръстенът подскача и пръска. Отдолу носи само долната вложка – тя е __без прозорец__.',
        'The ring works up to about 10 … 15 m/s at the shaft: faster, it jumps and splashes. Only the lower shell carries – it has __no window__.',
      ),
    ],
    annotations: {
      caption: L('фиг. 4 – разрез през пръстена: той се върти по-бавно от вала и носи масло нагоре', 'fig. 4 – a cut through the ring: it turns slower than the shaft and carries oil up'),
      formulaNote: L('приплъзването на пръстена – ориентировъчно', 'the slip of the ring – estimated'),
      sticky: L(`v = ${f1(J0.v)} m/s тук – удобно за пръстен.`, `v = ${f1(J0.v)} m/s here – comfortable for a ring.`),
    },
    formula: 'n<sub>r</sub> ≈ s · n · d / D<sub>r</sub>',
    illustration: ringFig,
  },
  {
    id: 'mixed',
    title: L('Пускане и смесено триене', 'Starting and mixed friction'),
    sentences: [
      L(
        `Под ==${f0(J0.nTransition)} min⁻¹== (при ${f0(P.T)} °C) слоят е по-тънък от h_lim = ${LIMITS.hLim} µm: върховете на неравностите се допират. Това е **смесено триене**.`,
        `Below ==${f0(J0.nTransition)} min⁻¹== (at ${f0(P.T)} °C) the film is thinner than h_lim = ${LIMITS.hLim} µm: the peaks of the roughness touch. This is **mixed friction**.`,
      ),
      L(
        'Всяко пускане и спиране минава през него. Затова плъзгащите лагери __се износват при пускане__, не при работа – и затова бабитът е мек: прощава.',
        'Every start and stop passes through it. That is why plain bearings __wear at the start__, not in running – and why white metal is soft: it forgives.',
      ),
      L(
        `Над n_tr триенето пада с оборотите – μ = ${P.mu.toFixed(4)} при ${RPM}. Слоят ${f1(P.h0)} µm е ${f2(J0.Sh)} пъти над h_lim.`,
        `Above n_tr the friction falls with the speed – μ = ${P.mu.toFixed(4)} at ${RPM}. The ${f1(P.h0)} µm film is ${f2(J0.Sh)} times h_lim.`,
      ),
      L(
        `По-рядко масло VG 32 дава по-малко триене, но слоят пада на ${f1(THIN.point.h0)} µm и n_tr става ${f0(THIN.nTransition)}. При ${SLOW.cfg.rpm} min⁻¹ маслото остава ${f0(SLOW.point.T)} °C и слоят пак е ${f1(SLOW.point.h0)} µm.`,
        `A thinner VG 32 oil gives less friction, but the film falls to ${f1(THIN.point.h0)} µm and n_tr becomes ${f0(THIN.nTransition)}. At ${SLOW.cfg.rpm} min⁻¹ the oil stays at ${f0(SLOW.point.T)} °C and the film is still ${f1(SLOW.point.h0)} µm.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 5 – триенето при пускане и спиране; червеното поле – смесено триене', 'fig. 5 – the friction as it starts and stops; the red field – mixed friction'),
      formulaNote: L(`h_lim ${LIMITS.hLim} µm – ориентировъчно, по ISO 7902-3`, `h_lim ${LIMITS.hLim} µm – estimated, after ISO 7902-3`),
      sticky: L(`Тежки бавни валове се пускат с хидростатично повдигане – помпа подава масло под вала, преди да тръгне. Тук ISO VG ${OIL.vg} и B = ${B} стигат.`, `Heavy slow shafts are started with hydrostatic jacking – a pump feeds oil under the shaft before it moves. Here ISO VG ${OIL.vg} and B = ${B} are enough.`),
    },
    formula: 'h<sub>0</sub>(n<sub>tr</sub>) = h<sub>lim</sub>',
    illustration: stribeckFig,
  },
  {
    id: 'ladder',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(
        `Ремъкът е обтегнат твърде силно и товарът расте. Лагерът не се чупи – първо __спира да плава__: при ==${kN(FAIL.mixed)} kN== (${f1(FAIL.mixed / J0.cfg.load)}·F) слоят пада под h_lim = ${LIMITS.hLim} µm и бабитът започва да се износва.`,
        `The belt is pulled too tight and the load grows. The bearing does not break – first it __stops floating__: at ==${kN(FAIL.mixed)} kN== (${f1(FAIL.mixed / J0.cfg.load)}·F) the film falls under h_lim = ${LIMITS.hLim} µm and the white metal starts to wear.`,
      ),
      L(
        `Слоят изтънява и от товара, и от топлината: при ${kN(FAIL.mixed)} kN маслото е ${f0(AT_MIXED.point.T)} °C вместо ${f0(P.T)} – по-рядко, затова носи по-малко. Над ${kN(FAIL.pressure)} kN средният натиск минава ${LIMITS.pLim} MPa, над ${kN(FAIL.temperature)} kN маслото минава ${LIMITS.TLim} °C и почва да старее.`,
        `The film thins both under the load and from the heat: at ${kN(FAIL.mixed)} kN the oil is at ${f0(AT_MIXED.point.T)} °C instead of ${f0(P.T)} – thinner, so it carries less. Past ${kN(FAIL.pressure)} kN the mean pressure passes ${LIMITS.pLim} MPa, past ${kN(FAIL.temperature)} kN the oil passes ${LIMITS.TLim} °C and starts to age.`,
      ),
      L(
        `Бабитът е мек и омеква още с топлината. При ${kN(FAIL.lining)} kN върхът на налягането стига границата му на провлачане и той __пълзи__ под вала.`,
        `White metal is soft and softens further as it warms. At ${kN(FAIL.lining)} kN the peak of the pressure reaches its yield and it __creeps__ under the shaft.`,
      ),
      L(
        `При **${kN(FAIL.seizure)} kN** слоят е ${SEIZE_H} µm – колкото неравностите. Металът се допира по цялата ширина, триенето скача, бабитът се разтапя и валът __заяжда__.`,
        `At **${kN(FAIL.seizure)} kN** the film is ${SEIZE_H} µm – as high as the roughness. The metal touches across the width, the friction leaps, the white metal melts and the shaft __seizes__.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 6 – товарът расте; бабитът е оцветен спрямо своята граница при всяка температура', 'fig. 6 – the load climbs; the white metal is coloured against its own limit at every temperature'),
      formulaNote: L(`σ0,2 на бабита ${f0(liningYield(20))} MPa при 20 °C, ${f0(liningYield(P.T))} при ${f0(P.T)} °C; h_lim и ${SEIZE_H} µm – ориентировъчно`, `σ0.2 of the white metal ${f0(liningYield(20))} MPa at 20 °C, ${f0(liningYield(P.T))} at ${f0(P.T)} °C; h_lim and ${SEIZE_H} µm – estimated`),
      sticky: L('Плъзгащият лагер се оразмерява за масления слой, не за якостта – металът под вала би издържал много повече.', 'A plain bearing is sized for its oil film, not its strength – the metal under the shaft would take far more.'),
    },
    formula: 'F<sub>mixed</sub> < F<sub>p̄</sub> < F<sub>T</sub> < F<sub>σ0.2</sub> < F<sub>seize</sub>',
    illustration: ladderFig,
  },
  {
    id: 'shell',
    title: L('Налягането по бабита', 'The pressure on the white metal'),
    sentences: [
      L(
        `Средният натиск p̄ = F / (B·D) = ${f2(J0.pMean)} MPa е само сметка. Под вала налягането е ==${f1(FILM.pMax)} MPa== – ${f1(FILM.pMax / J0.pMean)} пъти повече, в тясна ивица малко преди най-тънкия слой.`,
        `The mean pressure p̄ = F / (B·D) = ${f2(J0.pMean)} MPa is only a sum. Under the shaft the pressure is ==${f1(FILM.pMax)} MPa== – ${f1(FILM.pMax / J0.pMean)} times more, in a narrow band a little before the thinnest film.`,
      ),
      L(
        `По ширината то е най-голямо в средата и пада до нула при краищата: там маслото __изтича встрани__ – ${f0(100 * P.film.sideShare)} % от него. Затова краищата на бабита почти не носят.`,
        `Across the width it is highest in the middle and falls to nothing at the sides: there the oil __runs out sideways__ – ${f0(100 * P.film.sideShare)} % of it. That is why the edges of the white metal carry almost nothing.`,
      ),
      L(
        `Тясна вложка B = 30 mm носи ${f1(NARROW.pMean)} MPa средно, но под вала – ${f1(filmOf(NARROW).pMax)} MPa, а слоят пада на ${f1(NARROW.point.h0)} µm. Широка B = 90 свежда върха до ${f1(filmOf(WIDE).pMax)} MPa и дава ${f1(WIDE.point.h0)} µm, но се загрява до ${f0(WIDE.point.T)} °C.`,
        `A narrow B = 30 mm shell carries ${f1(NARROW.pMean)} MPa on average but ${f1(filmOf(NARROW).pMax)} MPa under the shaft, and its film falls to ${f1(NARROW.point.h0)} µm. A wide B = 90 brings the peak down to ${f1(filmOf(WIDE).pMax)} MPa and gives ${f1(WIDE.point.h0)} µm, but warms to ${f0(WIDE.point.T)} °C.`,
      ),
      L(
        `Затова се избира **B/D ≈ 0,5 … 1**: тук ${B}/${D} = ${f2(B / D)}. По-тясно – маслото бяга; по-широко – валът се огъва и допира ръба.`,
        `That is why **B/D ≈ 0.5 … 1** is chosen: here ${B}/${D} = ${f2(B / D)}. Narrower – the oil runs away; wider – the shaft bends and touches the edge.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 7 – бабитът на долната вложка, оцветен по налягането; p по ширината при B = 30 … 90 mm', 'fig. 7 – the white metal of the lower shell coloured by the pressure; p across the width for B = 30 … 90 mm'),
      formulaNote: L(`налягането – от уравнението на Рейнолдс при ε = ${f2(P.film.eps)}; бабит ${LINING.name}`, `the pressure – from the Reynolds equation at ε = ${f2(P.film.eps)}; white metal ${LINING.name}`),
      sticky: L('Износеният бабит го показва сам: лъскава ивица в средата на долната вложка, краищата – матови и нови.', 'Worn white metal shows it itself: a shiny band in the middle of the lower shell, the edges dull and new.'),
    },
    formula: `p<sub>max</sub> ≈ ${f1(FILM.pMax / J0.pMean)}·p̄,  p(±B/2) = 0`,
    illustration: shellFig,
  },
];
