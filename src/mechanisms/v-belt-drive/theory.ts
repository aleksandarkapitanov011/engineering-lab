/**
 * Notebook pages of the V-belt drive: why the wedge grips three times as hard as a flat belt, the tight and the slack
 * strand with Euler–Eytelwein, choosing the number of belts by the catalogue method, tensioning by the deflection
 * test with the load it puts on the shafts, and the fan law that makes a pulley change dangerous. Every number comes
 * from params.ts; the pages on creep, alignment, overload and the life of the belts take theirs from the Model-tab
 * tools (loads.ts, mounting.ts, overload.ts, fatigue.ts). The figures are drawn with the drive itself (theoryFigs.ts,
 * common/studyFigs.ts).
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { ladderFig } from '../common/studyFigs';
import { alignFig, beltsFig, creepFig, fanFig, lifeFig, strandsFig, tensionFig, wedgeFig } from './theoryFigs';
import { vBeltDrive } from './index';
import { BELT_LIFE, fatigueOf } from './fatigue';
import { beltState } from './loads';
import { ALLOWED_DEG, mountedOf } from './mounting';
import { BREAKDOWN, failureTorques } from './overload';
import { BETA1_DEG, D0, D1, D2, KS, LD, MU, MU_EFF, POWER_KW, RPM, SLIP, SPA } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const deg = Math.PI / 180;

// ------------------------------------------------------------------ 6. Creep and the active arc

const RUN = beltState(D0, POWER_KW, 1);

// ------------------------------------------------------------------ 7. Alignment

const OFF3 = mountedOf(D0, 3, 0, 0, 1);
const MIX = mountedOf(D0, 2, 0.3, 0, 1);

// ------------------------------------------------------------------ 8. Overload

const FT = failureTorques(D0);
const overloadPage = ladderFig({
  model: () => vBeltDrive,
  name: 'T',
  rungs: [
    { label: L('Ремъците приплъзват', 'The belts slip'), at: FT.belts, kind: 'function' },
    { label: L('Двигателят спира', 'The motor stalls'), at: FT.motor, kind: 'function' },
    { label: L('Втулката на вентилатора', 'The fan bush slips'), at: FT.bush2, kind: 'function' },
    { label: L('Втулката на двигателя', 'The motor bush slips'), at: FT.bush1, kind: 'function' },
    { label: L('Каналът във вала на вентилатора', 'The keyway in the fan shaft'), at: FT.fanKeyway, kind: 'yield' },
    { label: L('Каналът във вала на двигателя', 'The keyway in the motor shaft'), at: FT.motorKeyway, kind: 'yield' },
    { label: L('Шпонките', 'The keys'), at: Math.min(FT.fanKey, FT.motorKey), kind: 'yield' },
    { label: L('Валовете се усукват', 'The shafts twist'), at: Math.min(FT.fanShaft, FT.motorShaft), kind: 'yield' },
  ],
  nominal: D0.T1,
  max: Math.ceil((1.08 * Math.max(FT.fanShaft, FT.motorShaft)) / 100) * 100,
  unit: 'N·m',
  caption: L('моментът расте – лентите светват една след друга', 'the torque grows – the bars light up one by one'),
});

// ------------------------------------------------------------------ 9. The life of the belts

const LIFE = (k: number, temp = BELT_LIFE.refTemp): number => fatigueOf(D0, POWER_KW, k, temp).belt.hours;

export const theory: TheoryPage[] = [
  {
    id: 'wedge',
    title: L('Защо клинът държи', 'Why the wedge grips'),
    sentences: [
      L('Ремъкът не носи по дъното на канала, а ==по двете му страни==. Ъгълът на канала е 34–38°.', 'The belt does not bear on the bottom of the groove but ==on its two flanks==. The groove angle is 34–38°.'),
      L(`Силата Q, която натиска ремъка навътре, става по страните N = Q / (2·sin ${SPA.angle(D2) / 2}°) – около **${fmt(1 / (2 * Math.sin((SPA.angle(D2) / 2) * deg)), 1)}·Q** на всяка страна.`, `The force Q pressing the belt in becomes N = Q / (2·sin ${SPA.angle(D2) / 2}°) on the flanks – about **${fmt(1 / (2 * Math.sin((SPA.angle(D2) / 2) * deg)), 1)}·Q** on each side.`),
      L(`Триенето расте със силата: при същото опъване клиновият ремък държи като плосък с μ′ = **${fmt(MU_EFF, 2)}** вместо μ = ${fmt(MU, 2)}.`, `The friction grows with the force: with the same tension a V-belt grips like a flat one with μ′ = **${fmt(MU_EFF, 2)}** instead of μ = ${fmt(MU, 2)}.`),
      L('Кордът стои на неутралния слой – по него е __изчислителната ширина bd__ и изчислителният диаметър на шайбата.', 'The cord lies on the neutral layer – the __datum width bd__ and the datum diameter of the pulley are taken there.'),
    ],
    annotations: {
      caption: L('фиг. 1 – разрез през ремъците SPA в каналите на шайбата на двигателя', 'fig. 1 – a cut through the SPA belts in the grooves of the motor pulley'),
      formulaNote: L('α – ъгъл на канала, μ – триене гума–чугун', 'α – groove angle, μ – rubber on cast iron'),
      sticky: L('Ремъкът не трябва да стига дъното: стигне ли го, клинът престава да работи.', 'The belt must not reach the bottom: once it does, the wedge stops working.'),
    },
    formula: 'μ′ = μ / sin(α/2)',
    illustration: wedgeFig,
  },
  {
    id: 'strands',
    title: L('Опънат и отпуснат клон', 'Tight and slack side'),
    sentences: [
      L(`Двигателят навива ==долния клон== на шайбата си и той се опъва до F₁ = ${fmt(D0.forces.F1, 0)} N; горният се отпуска до F₂ = ${fmt(D0.forces.F2, 0)} N.`, `The motor winds ==the lower strand== onto its pulley and it tightens to F₁ = ${fmt(D0.forces.F1, 0)} N; the upper one slackens to F₂ = ${fmt(D0.forces.F2, 0)} N.`),
      L(`Разликата F_u = F₁ − F₂ = **${fmt(D0.forces.Fu, 0)} N** по радиуса ${D1 / 2} mm е моментът на двигателя, разделен между ${D0.z}-та ремъка.`, `The difference F_u = F₁ − F₂ = **${fmt(D0.forces.Fu, 0)} N** times the radius of ${D1 / 2} mm is the motor torque, shared between the ${D0.z} belts.`),
      L(`Колко голяма може да е разликата, казва Ойлер: (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β) = **${fmt(D0.euler, 2)}** на малката шайба с β = ${fmt(BETA1_DEG, 0)}°.`, `How large the difference may be is set by Euler: (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β) = **${fmt(D0.euler, 2)}** on the small pulley with β = ${fmt(BETA1_DEG, 0)}°.`),
      L('Затова отпуснатият клон е горе: като провисне, той __увеличава обхвата__ – а с него и границата.', 'That is why the slack strand is on top: as it sags it __adds to the arc__ – and with it to the limit.'),
    ],
    annotations: {
      caption: L('фиг. 2 – силите в двата клона: опънатият червен, отпуснатият син', 'fig. 2 – the forces in the two strands: the tight one red, the slack one blue'),
      formulaNote: L(`F_c = m′·v² = ${fmt(D0.forces.Fc, 1)} N – опъва и двата клона, без да притиска`, `F_c = m′·v² = ${fmt(D0.forces.Fc, 1)} N – pulls both strands without pressing`),
      warning: L('Над границата ремъкът **приплъзва** по цялата шайба: свири, нагрява се и се изглажда.', 'Past the limit the belt **slips** round the whole pulley: it squeals, heats and glazes.'),
    },
    formula: '(F<sub>1</sub> − F<sub>c</sub>) / (F<sub>2</sub> − F<sub>c</sub>) ≤ e<sup>μ′β</sup>',
    illustration: strandsFig,
  },
  {
    id: 'belts',
    title: L('Колко ремъка', 'How many belts'),
    sentences: [
      L(`Предавката се смята за ==изчислителната мощност== P_d = P·Ks = ${fmt(POWER_KW, 1)}·${fmt(KS, 1)} = **${fmt(D0.Pd, 1)} kW**: вентилатор, 16–24 часа на ден.`, `The drive is designed for ==the design power== P_d = P·Ks = ${fmt(POWER_KW, 1)}·${fmt(KS, 1)} = **${fmt(D0.Pd, 1)} kW**: a fan, 16–24 hours a day.`),
      L(`Каталогът дава мощността на един ремък SPA на шайба ø${D1} при ${RPM} min⁻¹: ${fmt(D0.Pbasic, 2)} + ${fmt(D0.Padd, 2)} kW за отношението.`, `The catalogue gives the power of one SPA belt on a ø${D1} pulley at ${RPM} min⁻¹: ${fmt(D0.Pbasic, 2)} + ${fmt(D0.Padd, 2)} kW for the ratio.`),
      L(`Тя се намалява с c₁ = ${fmt(D0.c1, 3)} за обхвата и c₃ = ${fmt(D0.c3, 2)} за късия ремък ${LD} mm: **${fmt(D0.Pbelt, 2)} kW** на ремък.`, `It is reduced by c₁ = ${fmt(D0.c1, 3)} for the arc and c₃ = ${fmt(D0.c3, 2)} for the short ${LD} mm belt: **${fmt(D0.Pbelt, 2)} kW** a belt.`),
      L(`z = ${fmt(D0.zExact, 2)} → __${D0.z} ремъка__. Винаги нагоре – половин ремък не съществува.`, `z = ${fmt(D0.zExact, 2)} → __${D0.z} belts__. Always up – there is no half belt.`),
    ],
    annotations: {
      caption: L('фиг. 3 – от мощността на двигателя до броя ремъци', 'fig. 3 – from the motor power to the number of belts'),
      formulaNote: L('c₁ – обхват, c₃ – дължина на ремъка, Ks – режим', 'c₁ – arc of contact, c₃ – belt length, Ks – duty'),
      sticky: L('По-голяма малка шайба огъва ремъка по-малко – той носи повече и трябват по-малко ремъци.', 'A larger small pulley bends the belt less – it carries more and fewer belts are needed.'),
    },
    formula: 'z = P · K<sub>s</sub> / (P<sub>N</sub> · c<sub>1</sub> · c<sub>3</sub>)',
    illustration: beltsFig,
  },
  {
    id: 'tension',
    title: L('Опъване и проверка', 'Tension and the test'),
    sentences: [
      L(`Всеки ремък се опъва в покой с ==T₀ = ${fmt(D0.forces.T0, 0)} N== – толкова, че при пълен товар опънатият клон да не надхвърли границата на Ойлер.`, `Each belt is tensioned at rest with ==T₀ = ${fmt(D0.forces.T0, 0)} N== – so that at full load the tight strand stays within Euler’s limit.`),
      L(`T₀ не се мери пряко. По средата на дългия свободен клон (${fmt(D0.span, 0)} mm – долният, защото обтегачът дели горния) се натиска с динамометър, докато ремъкът се огъне с **${fmt(D0.deflection, 1)} mm**.`, `T₀ is not measured directly. The middle of the long free span (${fmt(D0.span, 0)} mm – the lower one, since the idler splits the upper) is pushed with a spring scale until the belt deflects by **${fmt(D0.deflection, 1)} mm**.`),
      L(`Силата трябва да е ${fmt(D0.testMin, 1)}–${fmt(D0.testMax, 1)} N. Новите ремъци се опъват към горната граница: през първия ден __сядат в каналите__.`, `The force must be ${fmt(D0.testMin, 1)}–${fmt(D0.testMax, 1)} N. New belts are tensioned towards the upper limit: during the first day they __seat in the grooves__.`),
      L(`Опъването дърпа двата вала един към друг с **${fmt(D0.forces.shaftMin, 0)}–${fmt(D0.forces.shaftMax, 0)} N** – по тази сила се проверяват лагерите.`, `The tension pulls the two shafts together with **${fmt(D0.forces.shaftMin, 0)}–${fmt(D0.forces.shaftMax, 0)} N** – the bearings are checked against it.`),
    ],
    annotations: {
      caption: L('фиг. 4 – проверка с провисване', 'fig. 4 – the deflection test'),
      formulaNote: L(`Y = ${fmt(SPA.Y, 1)} N за SPA – поправка за коравината на ремъка`, `Y = ${fmt(SPA.Y, 1)} N for SPA – a correction for the belt’s stiffness`),
      warning: L('Прекомерно опъване **не помага** – то товари лагерите и огъва вала на двигателя.', 'Overtensioning **does not help** – it loads the bearings and bends the motor shaft.'),
    },
    formula: 'F = (T<sub>0</sub> + Y) / 16 … (1,5·T<sub>0</sub> + Y) / 16',
    illustration: tensionFig,
  },
  {
    id: 'fan',
    title: L('Шайбата и вентилаторът', 'The pulley and the fan'),
    sentences: [
      L(`Вентилаторът върти с n₂ = ${RPM}·${D1}/${D2}·0,99 = **${fmt(D0.n2, 0)} min⁻¹**. Смяната на шайба е най-евтиният начин да се промени въздухът.`, `The fan turns at n₂ = ${RPM}·${D1}/${D2}·0.99 = **${fmt(D0.n2, 0)} min⁻¹**. Changing a pulley is the cheapest way to change the air.`),
      L('Но вентилаторът е ==кубичен товар==: дебитът расте с n, налягането с n², мощността с **n³**.', 'But a fan is ==a cubic load==: the flow grows with n, the pressure with n², the power with **n³**.'),
      L(`Шайба ø180 вместо ø${D2} – 11 % повече обороти – иска 37 % повече мощност: двигателят от ${fmt(POWER_KW, 1)} kW __прегрява__.`, `A ø180 pulley instead of ø${D2} – 11 % more speed – needs 37 % more power: the ${fmt(POWER_KW, 1)} kW motor __overheats__.`),
      L('След всяка смяна на шайба се проверяват токът на двигателя и броят ремъци.', 'After every pulley change the motor current and the number of belts are checked.'),
    ],
    annotations: {
      caption: L('фиг. 5 – мощност на вентилатора срещу оборотите', 'fig. 5 – fan power against speed'),
      formulaNote: L('законите на подобието за вентилатори и центробежни помпи', 'the affinity laws for fans and centrifugal pumps'),
      sticky: L('По-бавен вентилатор пести енергия по същия закон: 20 % по-малко обороти – почти половината мощност.', 'A slower fan saves energy by the same law: 20 % less speed – almost half the power.'),
    },
    formula: 'P<sub>2</sub> / P<sub>1</sub> = (n<sub>2</sub> / n<sub>1</sub>)<sup>3</sup>',
    illustration: fanFig,
  },
  {
    id: 'creep',
    title: L('Пълзене и работна дъга', 'Creep and the active arc'),
    sentences: [
      L(`Ремъкът е еластичен: на малката шайба влиза с F₁ = ${fmt(RUN.F1, 0)} N, излиза с F₂ = ${fmt(RUN.F2, 0)} N – по пътя ==се скъсява== и пълзи назад по венеца.`, `A belt is elastic: it comes onto the small pulley with F₁ = ${fmt(RUN.F1, 0)} N and leaves with F₂ = ${fmt(RUN.F2, 0)} N – on the way it ==shortens== and creeps back over the rim.`),
      L(`Не по цялата дъга: в **покойната дъга** седи неподвижно, а пълзи и сменя опъването си само в **работната дъга** φ – тук ${fmt((RUN.active * 180) / Math.PI, 0)}° от ${fmt(BETA1_DEG, 0)}°.`, `Not over the whole arc: over the **idle arc** it sits still, and it creeps and changes its tension only over the **active arc** φ – here ${fmt((RUN.active * 180) / Math.PI, 0)}° of ${fmt(BETA1_DEG, 0)}°.`),
      L(`Пълзенето струва около ${fmt(100 * SLIP, 0)} % от оборотите: затова ремъчната предавка няма точно отношение.`, `The creep costs about ${fmt(100 * SLIP, 0)} % of the speed: that is why a belt drive has no exact ratio.`),
      L('С товара работната дъга расте. Когато __запълни цялата дъга__ на малката шайба, пълзенето става приплъзване.', 'The active arc grows with the load. When it __fills the whole arc__ of the small pulley, creep becomes slip.'),
    ],
    annotations: {
      caption: L('фиг. 6 – мощността расте, работната дъга (оранжево) също', 'fig. 6 – the power grows, and so does the active arc (orange)'),
      formulaNote: L('същата формула на Ойлер, решена за ъгъла', 'the same Euler formula, solved for the angle'),
      sticky: L('Инструментът **Дъга** в Модел показва опъването на всяко парче ремък.', 'The **Arc** tool in Model shows the tension of every piece of the belt.'),
    },
    formula: 'φ = ln((F<sub>1</sub> − F<sub>c</sub>) / (F<sub>2</sub> − F<sub>c</sub>)) / μ′ ≤ β<sub>1</sub>',
    illustration: creepFig,
  },
  {
    id: 'align',
    title: L('Шайбите в една равнина', 'The pulleys in one plane'),
    sentences: [
      L('Линия, опряна на челото на малката шайба, трябва да допре ==челото на голямата в две точки==.', 'A straight edge laid on the face of the small pulley must touch ==the face of the large one at two points==.'),
      L(`Клиновият ремък понася около **${fmt(ALLOWED_DEG, 1)}°** общо. Отместване Δ се превръща в ъгъл atan(Δ/a): ${fmt(3, 0)} mm на ${fmt(D0.a, 0)} mm са ${fmt(OFF3.offsetDeg, 2)}°.`, `A V-belt takes about **${fmt(ALLOWED_DEG, 1)}°** in all. An offset Δ becomes an angle atan(Δ/a): ${fmt(3, 0)} mm over ${fmt(D0.a, 0)} mm is ${fmt(OFF3.offsetDeg, 2)}°.`),
      L(`Отместването и ъгълът на вала ==се събират==: 2 mm и 0,3° поотделно минават, заедно са ${fmt(MIX.totalDeg, 2)}° – ${fmt(100 * MIX.use, 0)} %.`, `The offset and the angle of the shaft ==add up==: 2 mm and 0.3° pass each alone, together they are ${fmt(MIX.totalDeg, 2)}° – ${fmt(100 * MIX.use, 0)} %.`),
      L('Разминатият ремък влиза в канала встрани, __трие едната си страна__, обръща се и изскача.', 'A misaligned belt enters the groove to one side, __rubs one of its flanks__, turns over and jumps off.'),
    ],
    annotations: {
      caption: L('фиг. 7 – шайбите отгоре; отместването и ъгълът са преувеличени', 'fig. 7 – the pulleys from above; the offset and the angle exaggerated'),
      formulaNote: L('a – междуосие; α – ъгъл между валовете', 'a – centre distance; α – angle between the shafts'),
      warning: L('Сменя се **целият комплект** ремъци: нов до стар носи повечето товар и се износва бързо.', 'The **whole set** of belts is changed: a new one next to old ones carries most of the load and wears fast.'),
    },
    formula: 'atan(Δ / a) + α ≤ 0,5°',
    illustration: alignFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Номиналният момент е ${fmt(D0.T1, 1)} N·m. Първи поддават ==ремъците== – приплъзват при ${fmt(FT.belts, 0)} N·m, едва ${fmt(FT.belts / D0.T1, 1)} пъти повече.`, `The nominal torque is ${fmt(D0.T1, 1)} N·m. The ==belts== give way first – they slip at ${fmt(FT.belts, 0)} N·m, only ${fmt(FT.belts / D0.T1, 1)} times as much.`),
      L(`Двигателят не дава повече от ${fmt(BREAKDOWN, 1)}·T_N = ${fmt(FT.motor, 0)} N·m. Конусните втулки държат с триене до ${fmt(FT.bush2, 0)} и ${fmt(FT.bush1, 0)} N·m.`, `The motor gives no more than ${fmt(BREAKDOWN, 1)}·T_N = ${fmt(FT.motor, 0)} N·m. The taper bushes grip by friction up to ${fmt(FT.bush2, 0)} and ${fmt(FT.bush1, 0)} N·m.`),
      L('Шпонката във втулката е **резерв**: носи момента едва след като втулката се превърти.', 'The key in a bush is a **reserve**: it carries the torque only after the bush has slipped.'),
      L(`Валовете се усукват чак при около ${fmt(Math.min(FT.fanShaft, FT.motorShaft), 0)} N·m. Предавката е __сама на себе си предпазител__ – докато ремъците не са пренапънати.`, `The shafts twist only at about ${fmt(Math.min(FT.fanShaft, FT.motorShaft), 0)} N·m. The drive is __its own fuse__ – as long as the belts are not over-tensioned.`),
    ],
    annotations: {
      caption: L('фиг. 8 – синьо: спира да работи, оранжево: провлачва се', 'fig. 8 – blue: stops working, orange: yields'),
      formulaNote: L('всички моменти са на вала на двигателя', 'all torques at the motor shaft'),
      warning: L('Пренапънатите ремъци **не приплъзват** – тогава ударът отива в лагерите и валовете.', 'Over-tensioned belts **do not slip** – then the shock goes into the bearings and the shafts.'),
    },
    formula: 'T<sub>grip</sub> = z · F<sub>u,max</sub> · d<sub>1</sub> / 2,  F<sub>u,max</sub> = 2·(T − F<sub>c</sub>)·(e − 1)/(e + 1)',
    illustration: overloadPage,
  },
  {
    id: 'life',
    title: L('Колко живее ремъкът', 'How long a belt lives'),
    sentences: [
      L(`При всяка обиколка ремъкът ==се огъва два пъти==. Най-тежко е там, където опънатият клон завива по малката шайба: F₁ плюс огъването.`, `On every round a belt ==bends twice==. It is hardest where the tight strand turns over the small pulley: F₁ plus the bending.`),
      L(`Животът пада стръмно с тази сила – тук като на ${BELT_LIFE.m}-та степен. Отпуснат ремък **приплъзва и изгаря**, пренапънат **се уморява**.`, `The life falls steeply with that force – here as its ${BELT_LIFE.m}th power. A slack belt **slips and burns**, an over-tight one **tires**.`),
      L(`При T₀ ремъците живеят около ${fmt(LIFE(1), 0)} h, при 1,5·T₀ – ${fmt(LIFE(1.5), 0)} h. Затова опъването на нов комплект се __проверява отново__ след разработването.`, `At T₀ the belts live about ${fmt(LIFE(1), 0)} h, at 1.5·T₀ ${fmt(LIFE(1.5), 0)} h. So the tension of a new set is __checked again__ after the run-in.`),
      L(`Топлината старее гумата: всеки ${BELT_LIFE.halving} °C над ${BELT_LIFE.refTemp} °C разполовяват живота. Предпазителят на ремъците трябва да диша.`, `Heat ages the rubber: every ${BELT_LIFE.halving} °C above ${BELT_LIFE.refTemp} °C halves the life. The belt guard must breathe.`),
    ],
    annotations: {
      caption: L('фиг. 9 – животът според опъването при 30 и 50 °C', 'fig. 9 – the life against the tension at 30 and 50 °C'),
      formulaNote: L('оценка за тенденцията, не каталог', 'an estimate of the trend, not a catalogue'),
      sticky: L('Ремъците са **консуматив**: сменят се по план, а валовете и лагерите остават.', 'Belts are a **consumable**: they are changed on schedule, while the shafts and the bearings stay.'),
    },
    formula: 'H ∝ (F<sub>1</sub> + F<sub>b</sub>)<sup>−11</sup> · 2<sup>−(ϑ − 30)/10</sup>',
    illustration: lifeFig,
  },
];
