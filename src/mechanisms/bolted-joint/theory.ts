/**
 * Notebook pages of the bolted joint: the metric thread profile (turning, as on the bolt), the torque that gives the
 * preload (a graph for three friction values), the joint diagram under an external load and why the thread holds
 * by itself (the unrolled thread as an inclined plane). Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { leadAngle, threadFrictionAngle } from '../../core/engineering';
import { fmt, lt } from '../../i18n';
import { BOLT, FA, MU, PRELOAD, THREAD, TORQUE, analyse, DEFAULT_CONFIG } from './params';
import { failureLoads } from './overload';
import { BOLT_K, BOLT_ND, boltCycle, threadLimit } from './fatigue';
import { wohlerLife } from '../../core/engineering';
import { ladderFig, wohlerFig } from '../common/studyFigs';
import { diagramFig, lockingFig, threadFig, torqueFig } from './theoryFigs';
import { boltedJoint } from './index';
import { cyclesText } from '../common/study';

const L = (bg: string, en: string): LText => ({ bg, en });
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const kN = (n: number, d = 1): string => fmt(n / 1000, d);

const J = analyse(DEFAULT_CONFIG);
const FL = failureLoads(J);
/** The bolt of the model under FA, clamped, and the same bolt left loose (no preload). */
const CLAMPED = boltCycle(J, FA, J.preload);
const LOOSE = boltCycle(J, FA, 0);
const SIGMA_ASV = threadLimit(J, J.preload, false);
const SIGMA_ASG = threadLimit(J, J.preload, true);
const LOOSE_LIFE = wohlerLife(LOOSE.sigmaA, SIGMA_ASV, BOLT_ND, BOLT_K);

const overloadPage = ladderFig({
  model: () => boltedJoint,
  name: 'FA',
  rungs: [
    { label: L('Плочите се разделят', 'The plates part'), at: FL.open, kind: 'function' },
    { label: L('Болтът се провлачва', 'The bolt yields'), at: FL.yield, kind: 'yield' },
    { label: L('Болтът се къса', 'The bolt breaks'), at: FL.fracture, kind: 'fracture' },
  ],
  nominal: FA / 1000,
  max: Math.ceil((FL.fracture * 1.15) / 5) * 5,
  unit: 'kN',
  decimals: 1,
  caption: L('FA расте – лентите светват една след друга', 'FA grows – the bars light up one by one'),
});

const fatiguePage = wohlerFig({
  model: () => boltedJoint,
  stress: { FA },
  parts: ['bolt', 'nut'],
  curves: [
    {
      label: L('резба M10', 'M10 thread'),
      sigmaD: SIGMA_ASV,
      ND: BOLT_ND,
      k: BOLT_K,
      sigmaMax: Math.max(1.2 * SIGMA_ASV, LOOSE.sigmaA * 1.1),
      color: BLUE,
    },
  ],
  spots: [
    { label: L('стегнат', 'clamped'), sigmaA: CLAMPED.sigmaA, color: GREEN, curve: 0 },
    { label: L('хлабав', 'loose'), sigmaA: LOOSE.sigmaA, color: '#d24a3a', curve: 0 },
  ],
  caption: L(`един болт при FA = ${kN(FA, 0)} kN: стегнат и хлабав`, `one bolt under FA = ${kN(FA, 0)} kN: clamped and loose`),
});

export const theory: TheoryPage[] = [
  {
    id: 'thread',
    title: L('Метричната резба', 'The metric thread'),
    sentences: [
      L('Резбата е ==винтова линия== с профил на триъгълник със страни под **60°**.', 'A thread is a ==helix== with a triangular profile, its flanks at **60°**.'),
      L(`M10 означава **номинален диаметър d = 10 mm**; едрата стъпка е P = ${fmt(BOLT.pitch, 1)} mm.`, `M10 means a **nominal diameter d = 10 mm**; the coarse pitch is P = ${fmt(BOLT.pitch, 1)} mm.`),
      L(`Средният диаметър d₂ = ${fmt(THREAD.d2, 3)} mm е там, където зъбите на болта и гайката се допират.`, `The pitch diameter d₂ = ${fmt(THREAD.d2, 3)} mm is where the threads of the bolt and the nut touch.`),
      L('Болтът се къса в най-тясното сечение – затова якостта се смята с __напрегнатото сечение As__, не с d.', 'A bolt breaks at its narrowest section, so strength is worked out with the __stress area As__, not with d.'),
    ],
    annotations: {
      caption: L('фиг. 1 – профилът се „движи“, както при въртене на болта', 'fig. 1 – the profile “moves” as when the bolt turns'),
      formulaNote: L('As = 58 mm² за M10', 'As = 58 mm² for M10'),
      sticky: L('Дясна резба: завива се **по** часовниковата стрелка.', 'Right-hand thread: it tightens **clockwise**.'),
    },
    formula: 'A<sub>s</sub> = π/4 · (d − 0,9382·P)²',
    illustration: threadFig,
  },
  {
    id: 'torque',
    title: L('Моментът на затягане', 'The tightening torque'),
    sentences: [
      L('Затягането **опъва болта** като пружина: силата, с която той стяга плочите, е ==предварителната сила Fv==.', 'Tightening **stretches the bolt** like a spring: the force with which it clamps the plates is the ==preload Fv==.'),
      L('Около **90 %** от момента отива за триене – в резбата и под гайката. Само ~10 % разтягат болта.', 'About **90 %** of the torque goes into friction – in the thread and under the nut. Only ~10 % stretches the bolt.'),
      L('Затова при същия момент сухата резба дава много по-малка сила от намаслената.', 'That is why, at the same torque, a dry thread gives much less force than an oiled one.'),
      L(`За M10 – 8.8 при μ = 0,12: **T ≈ ${fmt(TORQUE, 0)} N·m дава Fv ≈ ${kN(PRELOAD)} kN**.`, `For M10 – 8.8 at μ = 0.12: **T ≈ ${fmt(TORQUE, 0)} N·m gives Fv ≈ ${kN(PRELOAD)} kN**.`),
    ],
    annotations: {
      caption: L('фиг. 2 – момент спрямо предварителна сила за три коефициента на триене', 'fig. 2 – torque against preload for three friction coefficients'),
      formulaNote: L('K ≈ 0,2 сухо, ≈ 0,15 намаслено', 'K ≈ 0.2 dry, ≈ 0.15 oiled'),
      warning: L('Динамометричният ключ мери **момента**, не силата: разсейването остава ±25 %.', 'A torque wrench measures **torque**, not force: the scatter stays ±25 %.'),
    },
    formula: 'T ≈ K · F<sub>v</sub> · d',
    illustration: torqueFig,
  },
  {
    id: 'diagram',
    title: L('Диаграмата на съединението', 'The joint diagram'),
    sentences: [
      L('Болтът е ==мека пружина==, а плочите – ==твърда==: при затягане болтът се удължава, плочите се свиват.', 'The bolt is a ==soft spring== and the plates a ==stiff== one: tightening stretches the bolt and squeezes the plates.'),
      L('Външна сила FA, която дърпа плочите, **само отпуска** плочите – болтът получава малка част Φ·FA.', 'An external force FA pulling the plates apart mostly **unloads the plates** – the bolt only gets a small share Φ·FA.'),
      L('Остатъчната сила FK = Fv − (1 − Φ)·FA трябва да остане > 0, иначе __съединението се отваря__.', 'The residual clamp force FK = Fv − (1 − Φ)·FA must stay > 0, or __the joint opens__.'),
      L('Затова добре затегнат болт издържа на умора: амплитудата в него е малка.', 'That is why a well-tightened bolt survives fatigue: the alternating force in it is small.'),
    ],
    annotations: {
      caption: L('фиг. 3 – синьо: болт, зелено: плочи, червено: външната сила FA', 'fig. 3 – blue: bolt, green: plates, red: the external force FA'),
      formulaNote: L('Φ = cB / (cB + cP)', 'Φ = cB / (cB + cP)'),
      sticky: L('Хлабав болт = **целият** товар в болта.', 'Loose bolt = **all** the load in the bolt.'),
    },
    formula: 'F<sub>S</sub> = F<sub>v</sub> + Φ · F<sub>A</sub>',
    illustration: diagramFig,
  },
  {
    id: 'locking',
    title: L('Защо гайката не се развива сама', 'Why the nut does not undo itself'),
    sentences: [
      L('Разгъната, една обиколка на резбата е ==наклонена равнина== с ъгъл φ.', 'Unrolled, one turn of the thread is an ==inclined plane== at the lead angle φ.'),
      L(`За M10: φ = ${fmt(leadAngle(BOLT.pitch, THREAD.d2), 1)}°, а ъгълът на триене ρ′ = ${fmt(threadFrictionAngle(MU), 1)}°. Щом **φ < ρ′**, резбата е ==самозаключваща==.`, `For M10: φ = ${fmt(leadAngle(BOLT.pitch, THREAD.d2), 1)}°, and the friction angle ρ′ = ${fmt(threadFrictionAngle(MU), 1)}°. As long as **φ < ρ′** the thread is ==self-locking==.`),
      L('Вибрациите и напречните приплъзвания обаче нулират триенето за миг – тогава гайката „пълзи“.', 'Vibration and sideways slip, though, cancel friction for an instant – then the nut “creeps”.'),
      L('Най-сигурното осигуряване е __достатъчна предварителна сила__; после – лепило, шплинт или контрагайка.', 'The surest locking is __enough preload__; after that – thread adhesive, a split pin or a lock nut.'),
    ],
    annotations: {
      caption: L('фиг. 4 – наклонът на резбата (синьо) е по-малък от ъгъла на триене (червено)', 'fig. 4 – the slope of the thread (blue) is smaller than the friction angle (red)'),
      warning: L('Пружинните шайби **не** спират развиването при вибрации (DIN 127 е отменен).', 'Spring washers do **not** stop loosening under vibration (DIN 127 was withdrawn).'),
    },
    formula: 'tg φ = P / (π · d<sub>2</sub>)',
    illustration: lockingFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L('Увеличавай работната сила FA, докато нещо поддаде – това е ==изпитването на претоварване==.', 'Raise the working load FA until something gives way – that is the ==overload test==.'),
      L(`Първо, при ${kN(FL.open * 1000)} kN, **плочите се разделят**: болтът е цял, но вече носи целия товар и фугата не държи.`, `First, at ${kN(FL.open * 1000)} kN, **the plates part**: the bolt is whole, but it now carries all the load and the joint no longer seals.`),
      L(`После болтът ==се провлачва== при ${kN(FL.yield * 1000)} kN и **се къса** при ${kN(FL.fracture * 1000)} kN.`, `Then the bolt ==yields== at ${kN(FL.yield * 1000)} kN and **breaks** at ${kN(FL.fracture * 1000)} kN.`),
      L('Добре проектираното съединение отказва първо __по функция__, а не със счупване – така предупреждава навреме.', 'A well-designed joint fails first __in function__, not by breaking – so it gives a warning in time.'),
    ],
    annotations: {
      caption: L('фиг. 5 – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. 5 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('силата, при която плочите се разделят', 'the force at which the plates part'),
      sticky: L('Инструментът **Претоварване** в Модел показва същото в 3D.', 'The **Overload** tool in Model shows the same in 3D.'),
    },
    formula: 'F<sub>A</sub> = F<sub>v</sub> / (1 − Φ)',
    illustration: overloadPage,
  },
  {
    id: 'fatigue',
    title: L('Умората на болта', 'Fatigue of the bolt'),
    sentences: [
      L('Болтът се уморява не от силата, а от нейната ==промяна==: от амплитудата σa при всеки цикъл.', 'A bolt is worn out not by the force but by its ==change==: by the amplitude σa of every cycle.'),
      L(`Стегнат, той усеща само Φ·FA: σa = ${fmt(CLAMPED.sigmaA, 1)} MPa – далеч под трайната якост на резбата σASV = ${fmt(SIGMA_ASV, 0)} MPa.`, `Clamped, it feels only Φ·FA: σa = ${fmt(CLAMPED.sigmaA, 1)} MPa – far below the endurance limit of the thread σASV = ${fmt(SIGMA_ASV, 0)} MPa.`),
      L(`Хлабав, болтът поема **целия** FA: σa = ${fmt(LOOSE.sigmaA, 0)} MPa и се чупи след около ${lt(cyclesText(LOOSE_LIFE))} цикъла.`, `Loose, the bolt takes **all** of FA: σa = ${fmt(LOOSE.sigmaA, 0)} MPa and it breaks after about ${lt(cyclesText(LOOSE_LIFE))} cycles.`),
      L(`Резба, __накатана след закаляване__, е по-издръжлива: σASG = ${fmt(SIGMA_ASG, 0)} MPa при тази затегнатост.`, `A thread __rolled after hardening__ lasts longer: σASG = ${fmt(SIGMA_ASG, 0)} MPa at this preload.`),
    ],
    annotations: {
      caption: L('фиг. 6 – кривата на Wöhler: под коляното при 2·10⁶ цикъла болтът живее вечно', 'fig. 6 – the Wöhler curve: below the knee at 2·10⁶ cycles the bolt lasts for ever'),
      formulaNote: L('докато плочите са стегнати', 'while the plates stay clamped'),
      warning: L('Хлабав болт под пулсираща сила е **най-честата** причина за счупен болт.', 'A loose bolt under a pulsating load is the **most common** cause of a broken bolt.'),
    },
    formula: 'σ<sub>a</sub> = Φ · F<sub>A</sub> / (2 · A<sub>s</sub>)',
    illustration: fatiguePage,
  },
];
