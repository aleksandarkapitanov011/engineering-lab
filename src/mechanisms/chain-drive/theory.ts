/**
 * Notebook pages of the roller chain drive: how the rollers in the seats carry the drive without slip, the polygon
 * effect that makes the chain speed pulse with every tooth, choosing the chain from its rating curves, the number of
 * links with the centre distance and the sag, and how the joints wear until the chain rides up the teeth. Every
 * number comes from params.ts and the engineering library; the pages on the teeth sharing the pull, the alignment,
 * overload and the two lives of a chain take theirs from the Model-tab tools (loads.ts, closeup.ts, mounting.ts,
 * overload.ts, fatigue.ts). The figures are drawn with the drive itself (theoryFigs.ts, common/studyFigs.ts).
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { chainLinks, polygonVariation } from '../../core/engineering';
import { ladderFig } from '../common/studyFigs';
import { alignFig, lengthFig, livesFig, meshFig, polygonFig, ratingFig, teethFig, wearFig } from './theoryFigs';
import { chainDrive } from './index';
import { teethCarrying } from './closeup';
import { PLATE_K, RATED_HOURS, fatigueOf } from './fatigue';
import { chainState, toothShare } from './loads';
import { ANGLE_ALLOWED, OFFSET_ALLOWED, mountedOf } from './mounting';
import { BREAKDOWN, CHAIN_YIELD, failureTorques } from './overload';
import { BETA1_DEG, CHAIN, D0, KS, LINKS, POWER_KW, SAG, SAG_RATIO, Z1, Z2 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });

// ------------------------------------------------------------------ 6. The teeth share the pull

const RUN = chainState(D0, POWER_KW);
const Q1 = toothShare(Z1);
const CARRY1 = teethCarrying(Z1);
/** Teeth in the wrap of the small sprocket. */
const WRAP_TEETH = (D0.beta1 * Z1) / (2 * Math.PI);

// ------------------------------------------------------------------ 7. The sprockets in one plane

const MIXED = mountedOf(D0, 0.75, 0.1, 2, 1, 1);
const TIGHT = mountedOf(D0, 0, 0, 0.2, 1, 1);

// ------------------------------------------------------------------ 8. Overload

const FT = failureTorques(D0);
const overloadPage = ladderFig({
  model: () => chainDrive,
  name: 'T',
  rungs: [
    { label: L('Мотор-редукторът спира', 'The gearmotor stalls'), at: FT.motor, kind: 'function' },
    { label: L('Каналите в главините', 'The keyways in the hubs'), at: Math.min(FT.hub1, FT.hub2), kind: 'yield' },
    { label: L('Шпонките', 'The keys'), at: Math.min(FT.key1, FT.key2), kind: 'yield' },
    { label: L('Каналите във валовете', 'The keyways in the shafts'), at: Math.min(FT.drumKeyway, FT.outKeyway), kind: 'yield' },
    { label: L('Веригата се удължава трайно', 'The chain stretches for good'), at: FT.chainYield, kind: 'yield' },
    { label: L('Валовете се усукват', 'The shafts twist'), at: Math.min(FT.drumShaft, FT.outShaft), kind: 'yield' },
    { label: L('Веригата се къса', 'The chain breaks'), at: FT.chainBreak, kind: 'fracture' },
  ],
  nominal: D0.T1,
  max: Math.ceil((1.08 * FT.chainBreak) / 500) * 500,
  unit: 'N·m',
  caption: L('моментът на малкото колело расте – лентите светват една след друга', 'the torque at the small sprocket grows – the bars light up one by one'),
});

// ------------------------------------------------------------------ 9. The two lives of a chain

const LIFE = fatigueOf(D0, POWER_KW, 1);
const round100 = (x: number): number => Math.round(x / 100) * 100;

const rated = D0.rating;
/** The wanted centre distance of the design and the exact number of links it gives before rounding. */
const A_WANTED = 750;
const xExact = (2 * A_WANTED) / CHAIN.p + (Z1 + Z2) / 2 + ((Z2 - Z1) / (2 * Math.PI)) ** 2 * (CHAIN.p / A_WANTED);

export const theory: TheoryPage[] = [
  {
    id: 'mesh',
    title: L('Как веригата предава', 'How a chain transmits'),
    sentences: [
      L('Ролките на веригата ==сядат в гнездата== между зъбите – колелото ги бута, без да разчита на триене.', 'The rollers of the chain ==sit in the seats== between the teeth – the sprocket pushes them without relying on friction.'),
      L(`Затова веригата не приплъзва: на всеки зъб минава едно звено и отношението е **точно ${Z2}/${Z1} = ${fmt(D0.i, 0)}**.`, `That is why the chain cannot slip: one link passes per tooth and the ratio is **exactly ${Z2}/${Z1} = ${fmt(D0.i, 0)}**.`),
      L(`Няма нужда от опъване: ремъкът трябва да притиска, за да държи – веригата не. Обхват от 120° стига; тук е ${fmt(BETA1_DEG, 0)}°.`, `No pretension is needed: a belt has to press to grip – a chain does not. An arc of 120° is enough; here it is ${fmt(BETA1_DEG, 0)}°.`),
      L('Цената: метал по метал – веригата иска __смазване__ и шуми повече от ремък.', 'The price: metal on metal – the chain needs __lubrication__ and is noisier than a belt.'),
    ],
    annotations: {
      caption: L('фиг. 1 – ролките в гнездата на колелото', 'fig. 1 – the rollers in the seats of the sprocket'),
      formulaNote: L('z₁, z₂ – брой зъби на малкото и голямото колело', 'z₁, z₂ – teeth of the small and the large sprocket'),
      sticky: L('Отношението е цяло число зъби – не може да се донастрои, както при ремък с друга шайба на милиметър.', 'The ratio is whole teeth – it cannot be fine-tuned the way a belt pulley can, by the millimetre.'),
    },
    formula: 'i = n<sub>1</sub> / n<sub>2</sub> = z<sub>2</sub> / z<sub>1</sub>',
    illustration: meshFig,
  },
  {
    id: 'polygon',
    title: L('Полигонен ефект', 'The polygon effect'),
    sentences: [
      L('Веригата не обвива колелото като кръг, а като ==многоъгълник== със страна една стъпка.', 'The chain does not wrap the sprocket as a circle but as a ==polygon== with a side of one pitch.'),
      L(`Докато колелото се върти, звеното на върха се вдига и сваля, а скоростта на веригата пулсира с всеки зъб – с 1 − cos(180°/z): при ${Z1} зъба **${fmt(100 * D0.polygon, 2)} %**.`, `As the sprocket turns, the link at the top rises and falls and the chain speed pulses with every tooth – by 1 − cos(180°/z): with ${Z1} teeth **${fmt(100 * D0.polygon, 2)} %**.`),
      L(`При 7 зъба пулсацията е ${fmt(100 * polygonVariation(7), 1)} % – удари, шум, вибрации. Затова малкото колело има поне 17–19 зъба при средни обороти.`, `With 7 teeth the pulse is ${fmt(100 * polygonVariation(7), 1)} % – impacts, noise, vibration. That is why the small sprocket has at least 17–19 teeth at moderate speeds.`),
      L(`Хордата се вдига с ${fmt(D0.rise, 2)} mm – клонът трепти. Нечетен брой зъби на малкото колело разпределя износването по всички зъби.`, `The chord rises by ${fmt(D0.rise, 2)} mm – the span vibrates. An odd number of teeth on the small sprocket spreads the wear over all the teeth.`),
    ],
    annotations: {
      caption: L('фиг. 2 – многоъгълникът на ролките и скоростта на веригата за три зъба', 'fig. 2 – the polygon of the rollers and the chain speed over three teeth'),
      formulaNote: L('z – брой зъби на колелото', 'z – teeth of the sprocket'),
      warning: L('При високи обороти и малко зъби ударите на ролките **разрушават втулките** – ограничението на каталога вдясно на кривата.', 'At high speed with few teeth the roller impacts **break up the bushes** – the limit on the right of the rating curve.'),
    },
    formula: 'Δv / v = 1 − cos(180° / z)',
    illustration: polygonFig,
  },
  {
    id: 'rating',
    title: L('Избор на веригата', 'Choosing the chain'),
    sentences: [
      L(`Предавката се смята за ==P·Ks==: конвейер с равномерен товар, Ks = ${fmt(KS, 1)} – **${fmt(D0.Pd, 1)} kW** на малкото колело при ${fmt(D0.n1, 0)} min⁻¹.`, `The drive is designed for ==P·Ks==: a conveyor with an even load, Ks = ${fmt(KS, 1)} – **${fmt(D0.Pd, 1)} kW** on the small sprocket at ${fmt(D0.n1, 0)} min⁻¹.`),
      L('Всяка стъпка има крива на мощността: отляво я ограничава умората на пластините, отдясно – ударите по ролките и втулките.', 'Each pitch has a rating curve: on the left it is limited by fatigue of the plates, on the right by the impacts on the rollers and bushes.'),
      L(`${CHAIN.name} при ${Z1} зъба носи **${fmt(rated.rated, 2)} kW** – запас ${fmt(D0.ratingSafety, 2)}. По-малката 12A не стига, 20A е излишно тежка.`, `${CHAIN.name} on ${Z1} teeth carries **${fmt(rated.rated, 2)} kW** – a reserve of ${fmt(D0.ratingSafety, 2)}. The smaller 12A is not enough, 20A is needlessly heavy.`),
      L(`Проверка на якостта: F_u / F₁ = ${fmt(CHAIN.Fu / 1000, 1)} kN / ${fmt(D0.forces.F1, 0)} N = **${fmt(D0.staticSafety, 1)}** – веригата не се къса, а се __износва__.`, `Strength check: F_u / F₁ = ${fmt(CHAIN.Fu / 1000, 1)} kN / ${fmt(D0.forces.F1, 0)} N = **${fmt(D0.staticSafety, 1)}** – a chain is not broken, it __wears out__.`),
    ],
    annotations: {
      caption: L('фиг. 3 – мощност на веригите от серия A на 19 зъба', 'fig. 3 – rated power of A-series chains on 19 teeth'),
      formulaNote: L('кривите – по уравненията на ACA, основата на ISO 10823', 'the curves – by the ACA equations, the basis of ISO 10823'),
      sticky: L('Кривите важат при правилно смазване. Без смазка веригата носи няколко пъти по-малко.', 'The curves hold with proper lubrication. Without it a chain carries several times less.'),
    },
    formula: 'P · K<sub>s</sub> ≤ P<sub>rated</sub>(p, z<sub>1</sub>, n<sub>1</sub>)',
    illustration: ratingFig,
  },
  {
    id: 'length',
    title: L('Звена, междуосие, провисване', 'Links, centre distance, sag'),
    sentences: [
      L(`Дължината се брои в ==звена==: от желаното междуосие ${A_WANTED} mm излизат ${fmt(xExact, 2)} → **${chainLinks(CHAIN.p, Z1, Z2, A_WANTED)}** звена, четен брой – без прехвърлено звено.`, `The length is counted in ==links==: the wanted centre distance of ${A_WANTED} mm gives ${fmt(xExact, 2)} → **${chainLinks(CHAIN.p, Z1, Z2, A_WANTED)}** links, an even number – no offset link.`),
      L(`От цялото число звена се смята обратно точното междуосие: **${fmt(D0.aTaut, 1)} mm**. Веригата не може да е с половин звено.`, `From the whole number of links the exact centre distance is worked back: **${fmt(D0.aTaut, 1)} mm**. A chain cannot have half a link.`),
      L(`Междуосието се скъсява малко, докато отпуснатият клон провисне с **${fmt(100 * SAG_RATIO, 0)} %** – тук ~${fmt(SAG, 0)} mm. Опъната веригата се износва и товари лагерите.`, `The centre distance is shortened a little until the slack side sags by **${fmt(100 * SAG_RATIO, 0)} %** – here ~${fmt(SAG, 0)} mm. Pulled tight, a chain wears and loads the bearings.`),
      L('Опънатият клон е __горе__: провисналият долен клон се отделя от зъбите сам. Обърнато, провисналото горе се навива на колелата и може да прескочи.', 'The tight side is __on top__: the sagging lower side leaves the teeth by itself. The other way round, the sag on top folds into the sprockets and may jump the teeth.'),
    ],
    annotations: {
      caption: L('фиг. 4 – провисване на отпуснатия клон', 'fig. 4 – sag of the slack side'),
      formulaNote: L('X – брой звена, p – стъпка, a – междуосие', 'X – number of links, p – pitch, a – centre distance'),
      sticky: L('Ако не може да се мести нито един вал, провисването се настройва с обтегач на отпуснатия клон.', 'If neither shaft can move, the sag is set with a tensioner idler on the slack side.'),
    },
    formula: 'X = 2a/p + (z<sub>1</sub> + z<sub>2</sub>)/2 + p·((z<sub>2</sub> − z<sub>1</sub>)/2π)² / a',
    illustration: lengthFig,
  },
  {
    id: 'wear',
    title: L('Износване и смазване', 'Wear and lubrication'),
    sentences: [
      L('Под товар щифтът се върти във втулката при всяко навиване на колелото. Износва ли се шарнирът, ==стъпката расте== – веригата се удължава.', 'Under load the pin turns in the bush every time the link wraps a sprocket. As the joint wears ==the pitch grows== – the chain lengthens.'),
      L('Удължената верига вече не пасва на гнездата: ролките се качват по зъбите, на голямото колело – най-високо.', 'A lengthened chain no longer fits the seats: the rollers ride up the teeth, highest on the large sprocket.'),
      L(`Границата е **${fmt(100 * Math.min(0.03, 2 / Z2), 0)} %** (200/z₂ % при големи колела). Тук ${LINKS} звена растат с ${fmt(D0.wearLimit, 0)} mm, преди веригата да се смени.`, `The limit is **${fmt(100 * Math.min(0.03, 2 / Z2), 0)} %** (200/z₂ % for large sprockets). Here ${LINKS} links grow by ${fmt(D0.wearLimit, 0)} mm before the chain is replaced.`),
      L(`Натискът в шарнира е ${fmt(D0.jointP, 0)} MPa – маслото го носи. При ${fmt(D0.v, 1)} m/s стига капково или ръчно смазване; над ~4 m/s – маслена баня.`, `The pressure in the joint is ${fmt(D0.jointP, 0)} MPa – the oil carries it. At ${fmt(D0.v, 1)} m/s drip or manual lubrication is enough; above ~4 m/s – an oil bath.`),
    ],
    annotations: {
      caption: L('фиг. 5 – удължена верига на зъбите', 'fig. 5 – a lengthened chain on the teeth'),
      formulaNote: L('z₂ – зъби на голямото колело', 'z₂ – teeth of the large sprocket'),
      warning: L('Суха верига се износва за **седмици** вместо години. Ръждиви петна по пластините = шарнирите са сухи.', 'A dry chain wears out in **weeks** instead of years. Rust stains on the plates = the joints are dry.'),
    },
    formula: 'Δp / p ≤ min(3 %, 200 / z<sub>2</sub> %)',
    illustration: wearFig,
  },
  {
    id: 'teeth',
    title: L('Зъбите си делят силата', 'The teeth share the pull'),
    sentences: [
      L(`Опънатият клон идва на малкото колело с F₁ = ${fmt(RUN.F1, 0)} N, отпуснатият го напуска с F₂ = ${fmt(RUN.F2, 0)} N. Разликата ==предават зъбите в обхвата==.`, `The tight side comes onto the small sprocket with F₁ = ${fmt(RUN.F1, 0)} N and the slack side leaves it with F₂ = ${fmt(RUN.F2, 0)} N. The difference ==is passed on by the teeth in the wrap==.`),
      L(`Не поравно: всяка ролка, седнала в гнездото си, подава на следващото звено само дял q от силата си – при ${Z1} зъба **q = ${fmt(Q1, 2)}**.`, `Not evenly: each roller seated in its seat hands on to the next link only a share q of its pull – with ${Z1} teeth **q = ${fmt(Q1, 2)}**.`),
      L(`Затова първите **${CARRY1} от ${fmt(WRAP_TEETH, 0)}** зъба в обхвата носят 90 % от товара, а първият – ${fmt(100 * (1 - Q1), 0)} %. Обхват над 120° почти не помага.`, `So the first **${CARRY1} of the ${fmt(WRAP_TEETH, 0)}** teeth in the wrap carry 90 % of the load, and the first one ${fmt(100 * (1 - Q1), 0)} %. A wrap beyond 120° hardly helps.`),
      L('Повече зъби – по-голям q: товарът се разпределя по __повече зъби__ и всеки от тях се износва по-бавно.', 'More teeth – a larger q: the load spreads over __more teeth__ and each of them wears more slowly.'),
    ],
    annotations: {
      caption: L('фиг. 6 – звената по опъване: червено F₁, синьо F₂; лентите са дяловете на зъбите', 'fig. 6 – the links by their tension: red F₁, blue F₂; the bars are the shares of the teeth'),
      formulaNote: L('α – ъгъл на гнездото (тук 35°), k – номер на зъба от опънатия клон', 'α – seat angle (here 35°), k – number of the tooth from the tight side'),
      sticky: L('Инструментът **Зацепване** в Модел показва силата във всяко звено по целия контур.', 'The **Mesh** tool in Model shows the pull in every link round the whole loop.'),
    },
    formula: 'F<sub>k</sub> = (F<sub>1</sub> − F<sub>2</sub>) · q<sup>k−1</sup> · (1 − q),  q = sin α / sin(α + 360°/z)',
    illustration: teethFig,
  },
  {
    id: 'align',
    title: L('Колелата в една равнина', 'The sprockets in one plane'),
    sentences: [
      L('Линия, опряна на челото на малкото колело, трябва да допре ==челото на голямото в две точки==.', 'A straight edge laid on the face of the small sprocket must touch ==the face of the large one at two points==.'),
      L(`Веригата е корава встрани: допуска се до **${fmt(OFFSET_ALLOWED, 0)} mm** отместване при междуосие до 1 m и валове, успоредни до **1/300** (${fmt(ANGLE_ALLOWED, 2)}°) – много по-строго от ремък.`, `A chain is stiff sideways: up to **${fmt(OFFSET_ALLOWED, 0)} mm** of offset at a centre distance up to 1 m and shafts parallel to **1/300** (${fmt(ANGLE_ALLOWED, 2)}°) are allowed – much stricter than for a belt.`),
      L(`Двете грешки ==се събират==: 0,75 mm и 0,1° поотделно минават, заедно са **${fmt(100 * MIXED.use, 0)} %** – веригата стъпва ${fmt(MIXED.sideways, 1)} mm встрани.`, `The two errors ==add up==: 0.75 mm and 0.1° each pass alone, together they are **${fmt(100 * MIXED.use, 0)} %** – the chain comes on ${fmt(MIXED.sideways, 1)} mm to one side.`),
      L(`Вътрешните пластини трият зъбите отстрани и ги изострят. А опъната като струна (0,2 %) веригата дърпа валовете с ${fmt(TIGHT.s.shaftLoad, 0)} N вместо ${fmt(TIGHT.usual.shaftLoad, 0)} N – __провисването се нагласява__, не се маха.`, `The inner plates rub the teeth sideways and sharpen them. And pulled tight as a string (0.2 %) the chain pulls the shafts with ${fmt(TIGHT.s.shaftLoad, 0)} N instead of ${fmt(TIGHT.usual.shaftLoad, 0)} N – __the sag is set__, not taken out.`),
    ],
    annotations: {
      caption: L('фиг. 7 – колелата отгоре; отместването и ъгълът са преувеличени', 'fig. 7 – the sprockets from above; the offset and the angle exaggerated'),
      formulaNote: L('Δ – отместване на челата, α – ъгъл между валовете', 'Δ – offset of the faces, α – angle between the shafts'),
      warning: L('Клипсът на съединителното звено се слага със **затворения край напред** – иначе го закача и сваля.', 'The spring clip of the connecting link goes on with its **closed end leading** – otherwise something catches it and pulls it off.'),
    },
    formula: 'Δ / 1 mm + α / (1/300) ≤ 1',
    illustration: alignFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Веригата ==не може да приплъзне==: целият момент минава през нея. Номиналният е ${fmt(D0.T1, 0)} N·m на малкото колело.`, `A chain ==cannot slip==: the whole torque goes through it. The nominal is ${fmt(D0.T1, 0)} N·m at the small sprocket.`),
      L(`Мотор-редукторът спира при ${fmt(BREAKDOWN, 1)}·T = ${fmt(FT.motor, 0)} N·m. Но при рязко заклинване инерцията на ротора минава през него – и първи се смачкват **каналите в главините** (${fmt(Math.min(FT.hub1, FT.hub2) / D0.T1, 1)}·T), после шпонките.`, `The gearmotor stalls at ${fmt(BREAKDOWN, 1)}·T = ${fmt(FT.motor, 0)} N·m. But in a sudden jam the inertia of the rotor goes through it – and first **the keyways in the hubs** crush (${fmt(Math.min(FT.hub1, FT.hub2) / D0.T1, 1)}·T), then the keys.`),
      L(`Веригата се удължава трайно при ${fmt(FT.chainYield / D0.T1, 1)}·T (около ${fmt(100 * CHAIN_YIELD, 0)} % от якостта ѝ) и се къса чак при ${fmt(FT.chainBreak / D0.T1, 1)}·T. Удължена, тя се сменя, дори да не е скъсана.`, `The chain stretches for good at ${fmt(FT.chainYield / D0.T1, 1)}·T (about ${fmt(100 * CHAIN_YIELD, 0)} % of its strength) and breaks only at ${fmt(FT.chainBreak / D0.T1, 1)}·T. Once stretched, it is replaced even if it has not broken.`),
      L('Затова верижната предавка на транспортьор получава __срязващ щифт или фрикционен ограничител__ на момента, настроен на 1,5–2·T.', 'That is why the chain drive of a conveyor gets __a shear pin or a friction torque limiter__ set to 1.5–2·T.'),
    ],
    annotations: {
      caption: L('фиг. 8 – синьо: спира да работи, оранжево: провлачва се, червено: къса се', 'fig. 8 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('всички моменти са на малкото колело; на барабана са 1,96 пъти по-големи', 'all torques at the small sprocket; at the drum they are 1.96 times as large'),
      warning: L('Ремъкът е сам на себе си предпазител – веригата **не е**.', 'A belt is its own fuse – a chain **is not**.'),
    },
    formula: 'T<sub>break</sub> = (F<sub>u</sub> − F<sub>2</sub>) · d<sub>1</sub> / 2',
    illustration: overloadPage,
  },
  {
    id: 'lives',
    title: L('Двата живота на веригата', 'The two lives of a chain'),
    sentences: [
      L(`Пластините ==се уморяват==: всяко звено се опъва до F₁ и се отпуска ${fmt(LIFE.chain.rounds, 0)} пъти в час. Мощността на веригата е тази, при която издържат ${fmt(RATED_HOURS, 0)} h; под нея животът расте като ${PLATE_K}-та степен.`, `The plates ==tire==: every link is pulled to F₁ and let go ${fmt(LIFE.chain.rounds, 0)} times an hour. The rating of a chain is where they last ${fmt(RATED_HOURS, 0)} h; below it the life grows as the ${PLATE_K}th power.`),
      L(`Шарнирите ==се износват==: при всяко влизане в колело щифтът се завърта във втулката под товар. Този живот зависи от натиска (${fmt(RUN.jointP, 0)} MPa) и най-вече **от смазването**.`, `The joints ==wear==: each time a link enters a sprocket the pin turns in the bush under load. This life depends on the pressure (${fmt(RUN.jointP, 0)} MPa) and above all **on the lubrication**.`),
      L(`В модела смазваната верига се износва за около **${fmt(round100(LIFE.chain.wearHours), 0)} h**, преди пластините да се уморят (${fmt(round100(LIFE.chain.plateHours), 0)} h). Суха и прашна – за около ${fmt(round100(fatigueOf(D0, POWER_KW, 3).chain.hours), 0)} h.`, `In the model the oiled chain wears out in about **${fmt(round100(LIFE.chain.wearHours), 0)} h**, before the plates tire (${fmt(round100(LIFE.chain.plateHours), 0)} h). Dry and dusty – in about ${fmt(round100(fatigueOf(D0, POWER_KW, 3).chain.hours), 0)} h.`),
      L('Претоварена или опъната като струна, веригата сменя причината: тогава __пластините се пукат__ от отворите – а пукнатата пластина къса веригата без предупреждение.', 'Overloaded or pulled tight as a string, the chain changes its cause: then __the plates crack__ from the holes – and a cracked plate breaks the chain without warning.'),
    ],
    annotations: {
      caption: L('фиг. 9 – животът според мощността: пластините и износването при три вида смазване', 'fig. 9 – the life against the power: the plates and the wear with three ways of lubricating'),
      formulaNote: L('оценка за тенденцията, не каталог; k_l – коефициент на смазването', 'an estimate of the trend, not a catalogue; k_l – lubrication factor'),
      sticky: L('Веригата е **консуматив**: удължението се мери по план и тя се сменя, преди да прескочи.', 'A chain is a **consumable**: its elongation is measured on schedule and it is replaced before it jumps the teeth.'),
    },
    formula: 'H<sub>plates</sub> = 15 000 · (σ<sub>R</sub> / σ)<sup>6</sup>,  H<sub>wear</sub> = 15 000 · (p<sub>a</sub> / p) · k<sub>l</sub>',
    illustration: livesFig,
  },
];
