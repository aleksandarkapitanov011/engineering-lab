/**
 * Notebook pages of the splined joint: what a spline does that a key cannot, centring on the minor diameter and the
 * ISO 14 sliding fit, shifting the gear with the shaft stopped, the length of the hub against the flank pressure, and
 * the spline set beside one key with the play its width clearance leaves; then, after the Model-tab tools, what gives
 * way first when the torque climbs and how the pressure spreads along the hub. The figures (theoryFigs.ts) are drawn
 * with the model itself; every number comes from params.ts and the tools.
 */
import type { TheoryPage } from '../../core/types';
import { L } from '../common/notebook3d';
import { CHAMFER, DM, GEAR1, GEAR2, GEAR_STEEL, H_BEAR, HUB_L, J0, MU_FLANK, P_ALLOW, SHAFT_STEEL, SHARE, SPLINE, TOL, TRAVEL, analyse, DEFAULT_CONFIG } from './params';
import { alongFig, centringFig, keyFig, ladderFig, lengthFig, shiftFig, splineFig } from './theoryFigs';
import { failureTorques } from './overload';
import { jointFields } from './stress';

const LOAD = analyse({ ...DEFAULT_CONFIG, mode: 'load' });
const FIXED = analyse({ ...DEFAULT_CONFIG, mode: 'fixed' });
const FAIL = failureTorques(J0);
const M0 = jointFields(J0);
const LONG = analyse({ ...DEFAULT_CONFIG, hubL: 90 });
const M90 = jointFields(LONG);
/** Share of the torque the last third of a hub carries. */
const lastThird = (m: ReturnType<typeof jointFields>, L: number): number => 100 * (1 - m.handed(m.zA + (2 * L) / 3));
const f0 = (x: number): string => x.toFixed(0);
const f1 = (x: number): string => x.toFixed(1);
const f2 = (x: number): string => x.toFixed(2);
const deg = (r: number): string => ((r * 180) / Math.PI).toFixed(2);

export const theory: TheoryPage[] = [
  {
    id: 'spline',
    title: L('Шлици вместо шпонка', 'A spline instead of a key'),
    sentences: [
      L(
        `Колелото трябва да се плъзга по вала, а не да е набито на него. Валът има **${SPLINE.N} шлица** – надлъжни зъби, а отворът на колелото – същите канали.`,
        `The gear has to slide along the shaft, not be fixed on it. The shaft has **${SPLINE.N} splines** – teeth along it – and the bore of the gear the same grooves.`,
      ),
      L(
        `Моментът ${f0(J0.T)} N·m (${DEFAULT_CONFIG.power} kW при ${DEFAULT_CONFIG.rpm} min⁻¹) минава през фланговете на средния диаметър dm = ${DM} mm: всички заедно ги натиска ${f1(J0.Fm / 1000)} kN.`,
        `The ${f0(J0.T)} N·m (${DEFAULT_CONFIG.power} kW at ${DEFAULT_CONFIG.rpm} min⁻¹) passes through the flanks at the mean diameter dm = ${DM} mm: all of them together are pushed with ${f1(J0.Fm / 1000)} kN.`,
      ),
      L(
        `Носи височината h′ = ${f1(H_BEAR)} mm – без фаските от двете страни. Не всички шлици носят поравно, затова се смята с φ = ${SHARE}: на фланг се падат ${f1(J0.Fflank / 1000)} kN.`,
        `The height h′ = ${f1(H_BEAR)} mm carries – without the chamfers on both sides. Not every spline carries alike, so φ = ${SHARE} is used: ${f1(J0.Fflank / 1000)} kN falls on a flank.`,
      ),
      L(
        `По дължината на главината ${HUB_L} mm това дава ==p = ${f1(J0.p)} MPa==. Срязването в основата е само ${f1(J0.tau)} MPa: шлиците __не се срязват, а се смачкват и износват__.`,
        `Over the ${HUB_L} mm length of the hub that gives ==p = ${f1(J0.p)} MPa==. The shear at the root is only ${f1(J0.tau)} MPa: splines __are not sheared off, they are crushed and worn__.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – колелото се плъзга по шлиците; отстрани – силите по осемте фланга', 'fig. 1 – the gear slides along the splines; beside it – the forces on the eight flanks'),
      formulaNote: L(`dm = (D + d)/2 = ${DM} mm, h′ = (D − d)/2 − 2c = ${f1(H_BEAR)} mm при c = ${CHAMFER} (ориентировъчно)`, `dm = (D + d)/2 = ${DM} mm, h′ = (D − d)/2 − 2c = ${f1(H_BEAR)} mm with c = ${CHAMFER} (estimated)`),
      sticky: L('Шлицовият вал е като осем шпонки, изработени заедно с вала – без отделни детайли, които да се изгубят.', 'A splined shaft is like eight keys made in one with the shaft – no separate parts to get lost.'),
    },
    formula: 'T = 9549·P/n,  F = 2T/d<sub>m</sub>,  p = 2T / (d<sub>m</sub>·h′·L·z·φ)',
    illustration: splineFig,
  },
  {
    id: 'centring',
    title: L('Центриране по d', 'Centring on d'),
    sentences: [
      L(
        `Шлиците имат три размера: малък диаметър d ${SPLINE.d}, голям D ${SPLINE.D} и ширина B ${SPLINE.B}. ISO 14 им дава **различна работа** – и различни допуски.`,
        `A spline has three sizes: the minor diameter d ${SPLINE.d}, the major D ${SPLINE.D} and the width B ${SPLINE.B}. ISO 14 gives them **different jobs** – and different tolerances.`,
      ),
      L(
        `**d центрира**: H7/f7, хлабина ==${J0.clearance.d.min} … ${J0.clearance.d.max} µm==. Отворът се шлифова след закаляването – по него колелото стои кръгло на вала.`,
        `**d centres**: H7/f7, a clearance of ==${J0.clearance.d.min} … ${J0.clearance.d.max} µm==. The bore is ground after hardening – on it the gear runs true on the shaft.`,
      ),
      L(
        `**B носи момента**: H11/d10, ${J0.clearance.B.min} … ${J0.clearance.B.max} µm – достатъчно, за да се плъзга. H11 е за главина, закалена след протеглянето.`,
        `**B carries the torque**: H11/d10, ${J0.clearance.B.min} … ${J0.clearance.B.max} µm – enough to slide. H11 is for a hub hardened after broaching.`,
      ),
      L(
        `**D само не бива да опира**: H10/a11, ${J0.clearance.D.min} … ${J0.clearance.D.max} µm. Ако се центрира и по D, и по d, двете се бият – __центрира само един диаметър__.`,
        `**D must only not touch**: H10/a11, ${J0.clearance.D.min} … ${J0.clearance.D.max} µm. Centred on both D and d, the two would fight – __only one diameter centres__.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 2 – сглобката в разрез; полетата на допуските на d, B и D', 'fig. 2 – the joint cut open; the tolerance zones of d, B and D'),
      formulaNote: L(`ISO 14, плъзгаща сглобка: главина ${TOL.d.hole.name}/${TOL.D.hole.name}/${TOL.B.hole.name}, вал ${TOL.d.shaft.name}/${TOL.D.shaft.name}/${TOL.B.shaft.name}`, `ISO 14, sliding fit: hub ${TOL.d.hole.name}/${TOL.D.hole.name}/${TOL.B.hole.name}, shaft ${TOL.d.shaft.name}/${TOL.D.shaft.name}/${TOL.B.shaft.name}`),
      sticky: L('Центриране по D се прави, когато главината остава мека: тогава D се стругова точно, а d остава грубо.', 'Centring on D is used when the hub stays soft: then D is turned precisely and d is left rough.'),
    },
    formula: 's<sub>min</sub> = EI − es,  s<sub>max</sub> = ES − ei',
    illustration: centringFig,
  },
  {
    id: 'shift',
    title: L('Превключване', 'Shifting'),
    sentences: [
      L(
        `Вилката седи в канала на яката и мести колелото с ${TRAVEL} mm: от зацепено с колелото z ${GEAR2.z} до неутрално. Сачмен фиксатор държи двете положения.`,
        `The fork sits in the groove of the collar and moves the gear by ${TRAVEL} mm: from in mesh with the z ${GEAR2.z} gear to neutral. A ball detent holds both positions.`,
      ),
      L(
        `На спрял вал фланговете не са натиснати и колелото се мести **с ръка**. Под товар обаче триенето по тях иска μ·2T/dm = ==${f1(J0.shiftForce / 1000)} kN== (μ = ${MU_FLANK}).`,
        `With the shaft stopped the flanks are not pressed and the gear moves **by hand**. Under load, though, the friction on them asks μ·2T/dm = ==${f1(J0.shiftForce / 1000)} kN== (μ = ${MU_FLANK}).`,
      ),
      L(
        `Плъзгане под натиск износва фланговете, затова позволеният натиск пада: ${P_ALLOW.fixed.p} MPa неподвижно, ${P_ALLOW.idle.p} на спряло, само ${P_ALLOW.load.p} под товар.`,
        `Sliding under pressure wears the flanks, so the allowable pressure falls: ${P_ALLOW.fixed.p} MPa fixed, ${P_ALLOW.idle.p} shifted stopped, only ${P_ALLOW.load.p} under load.`,
      ),
      L(
        `Тук p = ${f1(J0.p)} MPa: сигурност ${f2(J0.S)} на спряло, а под товар – __${f2(LOAD.S)}__. Затова кутията **се превключва само на спрял вал**.`,
        `Here p = ${f1(J0.p)} MPa: a safety of ${f2(J0.S)} stopped, and under load __${f2(LOAD.S)}__. That is why the box **is shifted only with the shaft stopped**.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 3 – спира, вилката мести колелото в неутрално и обратно, потегля', 'fig. 3 – it stops, the fork moves the gear to neutral and back, it starts'),
      formulaNote: L(`позволен натиск при закалени флангове – ориентировъчно от учебниците (${P_ALLOW.idle.range[0]} … ${P_ALLOW.idle.range[1]} MPa на спряло)`, `allowable pressure for hardened flanks – estimated from the textbooks (${P_ALLOW.idle.range[0]} … ${P_ALLOW.idle.range[1]} MPa stopped)`),
      warning: L('Превключено под товар, колелото удря с челата на зъбите си в насрещното – ръбовете им се отчупват.', 'Shifted under load, the gear strikes the faces of its teeth against the mating gear – their edges chip off.'),
    },
    formula: 'F = μ·2T/d<sub>m</sub>,  S = p<sub>a</sub> / p',
    illustration: shiftFig,
  },
  {
    id: 'length',
    title: L('Дължина на главината', 'The length of the hub'),
    sentences: [
      L(
        `Натискът е обратно пропорционален на дължината: p·L е постоянно за даден момент. Двойно по-дълга главина – **наполовина по-малък натиск**.`,
        `The pressure is inversely proportional to the length: p·L is constant for a given torque. A hub twice as long – **half the pressure**.`,
      ),
      L(
        `За ${P_ALLOW.idle.p} MPa на спряло стигат ==L = ${f0(J0.Lneeded)} mm==. Главината е ${HUB_L} mm: тя носи до ${f0(J0.Tallow)} N·m – ${f2(J0.S)} пъти работния момент.`,
        `For ${P_ALLOW.idle.p} MPa stopped ==L = ${f0(J0.Lneeded)} mm== would do. The hub is ${HUB_L} mm: it takes up to ${f0(J0.Tallow)} N·m – ${f2(J0.S)} times the duty.`,
      ),
      L(
        `За превключване под товар биха трябвали ${f0(LOAD.Lneeded)} mm – повече от два пъти диаметъра. Неподвижна главина би стигнала с ${f0(FIXED.Lneeded)} mm.`,
        `To shift under load ${f0(LOAD.Lneeded)} mm would be needed – more than twice the diameter. A fixed hub would do with ${f0(FIXED.Lneeded)} mm.`,
      ),
      L(
        `Над около 1,5·D главината не помага: валът се усуква по дължината ѝ и натискът се трупа в единия край. Валът при d носи τ = ${f1(J0.tauShaft)} MPa (Re ${SHAFT_STEEL.Re}).`,
        `Beyond about 1.5·D a hub does not help: the shaft twists along it and the pressure gathers at one end. The shaft at d carries τ = ${f1(J0.tauShaft)} MPa (Re ${SHAFT_STEEL.Re}).`,
      ),
    ],
    annotations: {
      caption: L('фиг. 4 – фланговете, оцветени по p / p_позв., докато моментът расте; кривата p(L)', 'fig. 4 – the flanks painted by p / p_allowed as the torque grows; the curve p(L)'),
      formulaNote: L('L_нужна = 2T / (dm·h′·z·φ·p_позв.),  T_позв. = T·p_позв. / p', 'L_needed = 2T / (dm·h′·z·φ·p_allowed),  T_allowed = T·p_allowed / p'),
      sticky: L('Червено на фигурата значи достигнат позволен натиск – не счупване, а начало на износване.', 'Red in the figure means the allowable pressure is reached – not a break, the start of wear.'),
    },
    formula: 'L ≥ 2T / (d<sub>m</sub>·h′·z·φ·p<sub>a</sub>),  τ = 16T / (π·d³)',
    illustration: lengthFig,
  },
  {
    id: 'key',
    title: L('Шлици или шпонка', 'Spline or key'),
    sentences: [
      L(
        `Една призматична шпонка ${J0.key.b} × ${J0.key.h} в същата главина би носила p = ==${f0(J0.keyP)} MPa== – ${f0(J0.keyP / J0.p)} пъти повече от шлиците, и то по повърхнина, която се плъзга.`,
        `One parallel key ${J0.key.b} × ${J0.key.h} in the same hub would carry p = ==${f0(J0.keyP)} MPa== – ${f0(J0.keyP / J0.p)} times the spline, on a surface that slides.`,
      ),
      L(
        'Шлиците делят момента на осем, центрират по цялата обиколка и не отслабват вала с един дълбок канал. Цената е по-скъпата изработка: фреза за вала и протяжка за главината.',
        'A spline shares the torque among eight, centres all round and does not weaken the shaft with one deep groove. The price is the dearer making: a hob for the shaft and a broach for the hub.',
      ),
      L(
        `Хлабината по B оставя колелото да се завърти на вала с ${deg(J0.play.min)} … ${deg(J0.play.max)}°. На делителния кръг ø${GEAR1.d} това е **${f2(J0.backlashAdd.min)} … ${f2(J0.backlashAdd.max)} mm** повече луфт.`,
        `The clearance at B lets the gear turn on the shaft by ${deg(J0.play.min)} … ${deg(J0.play.max)}°. On the ø${GEAR1.d} pitch circle that is **${f2(J0.backlashAdd.min)} … ${f2(J0.backlashAdd.max)} mm** more backlash.`,
      ),
      L(
        'При реверс колелото удря през този луфт и фланговете му се натъпкват. Където луфтът пречи – шлици с еволвентни зъби или неподвижна сглобка.',
        'On reversing the gear knocks across this play and its flanks get hammered. Where the play matters – involute splines or a fixed fit.',
      ),
    ],
    annotations: {
      caption: L('фиг. 5 – колелото се люлее в хлабината B (увеличено 20 пъти); натискът на шлиците и на една шпонка', 'fig. 5 – the gear rocks in the clearance of B (enlarged 20 times); the pressure of the spline and of one key'),
      formulaNote: L(`шпонка: p = 2T / (d·(h − t₁)·l), l = L − b = ${HUB_L - J0.key.b} mm; луфт: Δφ = s_B / (dm/2)`, `key: p = 2T / (d·(h − t₁)·l), l = L − b = ${HUB_L - J0.key.b} mm; play: Δφ = s_B / (dm/2)`),
      sticky: L('Еволвентните шлици (ISO 4156) центрират по фланговете и почти нямат луфт – затова са на карданните валове.', 'Involute splines (ISO 4156) centre on the flanks and have almost no play – that is why propeller shafts use them.'),
    },
    formula: 'p = 2T / (d·(h − t₁)·l),  Δφ = s<sub>B</sub> / (d<sub>m</sub>/2)',
    illustration: keyFig,
  },
  {
    id: 'ladder',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(
        `Работната машина се заклинва и моментът расте. Първи стигат границата си __фланговете__: над ==${f0(FAIL.idle)} N·m== (${f1(FAIL.idle / J0.T)}·T) натискът е над позволените ${P_ALLOW.idle.p} MPa за превключване.`,
        `The driven machine jams and the torque climbs. The __flanks__ reach their limit first: past ==${f0(FAIL.idle)} N·m== (${f1(FAIL.idle / J0.T)}·T) the pressure is over the ${P_ALLOW.idle.p} MPa allowed for shifting.`,
      ),
      L(
        `Над ${f0(FAIL.fixed)} N·m и неподвижна главина би се износила. Това е граница на работата, не на якостта – шлиците не се чупят, а __се изтъркват__ и започват да тракат.`,
        `Past ${f0(FAIL.fixed)} N·m even a fixed hub would wear. That is a limit of the job, not of the strength – the spline does not break, it __wears away__ and starts to rattle.`,
      ),
      L(
        `Счупва се зъб на колелото при ${f0(FAIL.tooth)} N·m, а валът се провлича при лагера при ${f0(FAIL.shaft)} N·m. Фланговете биха се смачкали чак при **${f0(FAIL.crush)} N·m**.`,
        `A gear tooth breaks at ${f0(FAIL.tooth)} N·m, and the shaft yields at its bearing at ${f0(FAIL.shaft)} N·m. The flanks would be crushed only at **${f0(FAIL.crush)} N·m**.`,
      ),
      L(
        `Валът е натоварен най-много при лагера, на шийката ø40 (${f0(M0.surface(-10))} MPa при T), а не при шлиците: там моментът и огъването са най-големи, а диаметърът е по-малък.`,
        `The shaft is worked hardest at the bearing, on the ø40 journal (${f0(M0.surface(-10))} MPa at T), not at the spline: the torque and the bending are largest there and the diameter smaller.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 6 – моментът расте; всеки детайл е оцветен спрямо своята граница', 'fig. 6 – the torque climbs; every part is coloured against its own limit'),
      formulaNote: L(`σF = Ft·YF / (b·m) = Rm ${GEAR_STEEL.Rm} MPa; σv = √(σb² + 3τ²) = Re ${SHAFT_STEEL.Re} MPa; YF ориентировъчно`, `σF = Ft·YF / (b·m) = Rm ${GEAR_STEEL.Rm} MPa; σv = √(σb² + 3τ²) = Re ${SHAFT_STEEL.Re} MPa; YF estimated`),
      sticky: L('Шлиците се оразмеряват за износване, не за счупване: позволеният натиск е далеч под якостта на стоманата.', 'A spline is sized against wear, not breaking: the allowable pressure is far below the strength of the steel.'),
    },
    formula: 'T<sub>wear</sub> < T<sub>tooth</sub> < T<sub>shaft</sub> < T<sub>crush</sub>',
    illustration: ladderFig,
  },
  {
    id: 'along',
    title: L('По дължината на главината', 'Along the hub'),
    sentences: [
      L(
        'Моментът влиза в главината откъм задвижването. Валът се усуква по дължината ѝ, затова фланговете в този край се натискат __най-силно__, а в другия – малко.',
        'The torque comes into the hub from the drive end. The shaft twists along it, so the flanks at that end are pressed __hardest__ and at the other end little.',
      ),
      L(
        `В модела краят откъм вала носи ==${f2(M0.K)}·p = ${f1(M0.K * J0.p)} MPa==, а последната трета на главината – само ${f0(lastThird(M0, HUB_L))} % от момента.`,
        `In the model the end towards the drive carries ==${f2(M0.K)}·p = ${f1(M0.K * J0.p)} MPa==, and the last third of the hub only ${f0(lastThird(M0, HUB_L))} % of the torque.`,
      ),
      L(
        `Главина 90 mm сваля средния натиск на ${f1(LONG.p)} MPa, но краят ѝ е ${f2(M90.K)}·p, а последната трета носи ${f0(lastThird(M90, 90))} %. Затова **над около 1,5·D** по-дълга главина помага все по-малко.`,
        `A 90 mm hub brings the mean pressure down to ${f1(LONG.p)} MPa, but its end is at ${f2(M90.K)}·p and the last third carries ${f0(lastThird(M90, 90))} %. That is why **beyond about 1.5·D** a longer hub helps less and less.`,
      ),
      L(
        'Ако трябва повече момент, по-добре е по-голям диаметър или повече зъби, отколкото по-дълга главина. Неравномерността се взима в коефициента φ – затова в сметката той е 0,75, а не 1.',
        'If more torque is needed, a larger diameter or more teeth do better than a longer hub. The unevenness is taken into the factor φ – that is why it is 0.75 in the sum, not 1.',
      ),
    ],
    annotations: {
      caption: L('фиг. 7 – фланговете, оцветени по натиска; p по главината при дължина 30 … 90 mm', 'fig. 7 – the flanks coloured by their pressure; p along the hub for a length of 30 … 90 mm'),
      formulaNote: L('p(z) – права линия от K·p до (2 − K)·p, K = 1 + 0,25·L / d – ориентировъчно', 'p(z) – a straight line from K·p to (2 − K)·p, K = 1 + 0.25·L / d – estimated'),
      sticky: L('Износените шлици се познават по това: стъпало по фланговете откъм задвижването, а другият край е почти нов.', 'Worn splines give themselves away: a step in the flanks at the drive end, while the other end is almost new.'),
    },
    formula: 'p<sub>max</sub> = K·p,  K = 1 + 0.25·L / d',
    illustration: alongFig,
  },
];
