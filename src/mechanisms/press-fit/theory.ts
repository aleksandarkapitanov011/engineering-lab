/**
 * Notebook pages of the shrink-fitted gear: the interference of H7/s6 and what the roughness takes from it, the
 * pressure and the Lamé stresses in the hub and the shaft, the torque the friction carries, fitting by heating,
 * pressing on cold and removal with oil. The figures (theoryFigs.ts) are drawn with the model itself; every number
 * comes from params.ts.
 */
import type { TheoryPage } from '../../core/types';
import { L } from '../common/notebook3d';
import { D, GEAR, GEAR_STEEL, HEAT_MAX, HUB_D, J0, L_EFF, MU_PRESS, MU_SLIP, OIL, RZ, S_SLIP_REQUIRED, SHAFT_STEEL, UM_PER_MPA, analyse, DEFAULT_CONFIG } from './params';
import { heatFig, hubFig, interferenceFig, ladderFig, lameFig, pressFig, removalFig, torqueFig } from './theoryFigs';
import { failureTorques } from './overload';
import { EDGE_PEAK } from './stress';

const R6 = analyse({ ...DEFAULT_CONFIG, zone: 'r' });
const U6 = analyse({ ...DEFAULT_CONFIG, zone: 'u' });
const THIN = analyse({ ...DEFAULT_CONFIG, hubD: 65 });
const FAIL = failureTorques(J0);
const f0 = (x: number): string => x.toFixed(0);
const f1 = (x: number): string => x.toFixed(1);
const f2 = (x: number): string => x.toFixed(2);
const FT_TOOTH = J0.T / (GEAR.d / 2000);

export const theory: TheoryPage[] = [
  {
    id: 'interference',
    title: L('Стегнатост', 'Interference'),
    sentences: [
      L(
        `Колелото няма шпонка. Отворът му ø${D} H7 е от 0 до +${J0.hole.upper} µm, а валът s6 – от +${J0.shaft.lower} до +${J0.shaft.upper} µm: **валът винаги е по-дебел**.`,
        `The gear has no key. Its ø${D} H7 bore is 0 to +${J0.hole.upper} µm, the s6 shaft +${J0.shaft.lower} to +${J0.shaft.upper} µm: **the shaft is always thicker**.`,
      ),
      L(
        `Разликата е **стегнатостта** δ: от ==${J0.fit.min} до ${J0.fit.max} µm== според това кои два детайла се срещнат. Смята се и с двата края.`,
        `The difference is the **interference** δ: ==${J0.fit.min} to ${J0.fit.max} µm== depending on which two parts meet. Both ends are worked with.`,
      ),
      L(
        `При сглобяване върховете на грапавините се смачкват: 0.4·(Rz ${RZ.shaft} + Rz ${RZ.bore}) = ${f1(J0.loss)} µm се губят. Действат ${f1(J0.effMin)} … ${f1(J0.effMax)} µm.`,
        `On fitting, the peaks of the roughness are flattened: 0.4·(Rz ${RZ.shaft} + Rz ${RZ.bore}) = ${f1(J0.loss)} µm are lost. ${f1(J0.effMin)} … ${f1(J0.effMax)} µm do the work.`,
      ),
      L(
        `По-хлабавото r6 (${R6.fit.min}…${R6.fit.max} µm) не стига за момента, а u6 (${U6.fit.min}…${U6.fit.max}) иска нагряване над __${HEAT_MAX} °C__. s6 е най-лекото, което държи.`,
        `The looser r6 (${R6.fit.min}…${R6.fit.max} µm) is not enough for the torque, and u6 (${U6.fit.min}…${U6.fit.max}) needs heating above __${HEAT_MAX} °C__. s6 is the lightest that holds.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – колелото пред седлото; полетата на допуските в мащаб', 'fig. 1 – the gear in front of its seat; the tolerance zones to scale'),
      formulaNote: L('ISO 286: H – отвор с долно отклонение 0; s – вал над нулевата линия', 'ISO 286: H – a bore with a lower deviation of 0; s – a shaft above the zero line'),
      sticky: L('Един микрометър е хилядна от милиметъра – колкото 1/70 от косъм. Тук цялата сглобка се решава в 41 µm.', 'A micrometre is a thousandth of a millimetre – about 1/70 of a hair. Here the whole joint is decided within 41 µm.'),
    },
    formula: 'δ<sub>min</sub> = ei − ES,  δ<sub>max</sub> = es − EI,  δ<sub>eff</sub> = δ − 0.4·(Rz<sub>s</sub> + Rz<sub>b</sub>)',
    illustration: interferenceFig,
  },
  {
    id: 'lame',
    title: L('Налягане и напрежения (Ламе)', 'Pressure and stresses (Lamé)'),
    sentences: [
      L(
        `Стегнатостта се поема от двата детайла: главината се разтяга, валът се свива. Всеки 1 MPa налягане изразходва ${UM_PER_MPA.toFixed(3)} µm.`,
        `The interference is taken up by both parts: the hub stretches, the shaft shrinks. Every 1 MPa of pressure takes ${UM_PER_MPA.toFixed(3)} µm.`,
      ),
      L(
        `Така налягането в седлото е p = δ / (d·K) = ==${f1(J0.pMin)} … ${f1(J0.pMax)} MPa==. Плътният вал е стиснат равномерно: σ = −p навсякъде.`,
        `So the pressure on the seat is p = δ / (d·K) = ==${f1(J0.pMin)} … ${f1(J0.pMax)} MPa==. The solid shaft is squeezed evenly: σ = −p everywhere.`,
      ),
      L(
        `В главината **уравненията на Ламе** дават опън по обиколката: ${f0(J0.hub.hoopBore)} MPa на отвора, ${f0(J0.hub.hoopOutside)} MPa отвън – най-натоварен е отворът.`,
        `In the hub **Lamé’s equations** give a tension round the circumference: ${f0(J0.hub.hoopBore)} MPa at the bore, ${f0(J0.hub.hoopOutside)} MPa outside – the bore is loaded most.`,
      ),
      L(
        `σt − σr = ${f0(J0.hub.tresca)} MPa срещу Re ${GEAR_STEEL.Re} на ${GEAR_STEEL.name}: сигурност __${f2(J0.Shub)}__. Валът: ${f0(J0.pMax)} MPa при Re ${SHAFT_STEEL.Re}, ${f1(J0.Sshaft)}.`,
        `σt − σr = ${f0(J0.hub.tresca)} MPa against Re ${GEAR_STEEL.Re} of ${GEAR_STEEL.name}: a safety of __${f2(J0.Shub)}__. The shaft: ${f0(J0.pMax)} MPa at Re ${SHAFT_STEEL.Re}, ${f1(J0.Sshaft)}.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 2 – разрез, оцветен по σt − σr; кривите по радиуса', 'fig. 2 – section painted by σt − σr; the curves across the radius'),
      formulaNote: L(`K = (1/E)·((1 + Q²)/(1 − Q²) + ν) + (1 − ν)/E, Q = d/D = ${D}/${HUB_D}`, `K = (1/E)·((1 + Q²)/(1 − Q²) + ν) + (1 − ν)/E, Q = d/D = ${D}/${HUB_D}`),
      sticky: L('Колкото по-тънка е главината, толкова по-голям е опънът на отвора – при D ≈ d тя се пука като пръстен.', 'The thinner the hub, the higher the tension at the bore – with D ≈ d it cracks like a ring.'),
    },
    formula: 'p = δ / (d·K),  σ<sub>t</sub> = p·(1 + Q²) / (1 − Q²),  σ<sub>r</sub> = −p',
    illustration: lameFig,
  },
  {
    id: 'torque',
    title: L('Момент чрез триене', 'Torque by friction'),
    sentences: [
      L(
        `Налягането притиска целия отвор: π·d·L = π·${D}·${L_EFF} = ${f0(Math.PI * D * L_EFF)} mm² (каналът в средата не носи). Триенето по него държи колелото.`,
        `The pressure presses on the whole bore: π·d·L = π·${D}·${L_EFF} = ${f0(Math.PI * D * L_EFF)} mm² (the groove in the middle carries nothing). The friction on it holds the gear.`,
      ),
      L(
        `При μ = ${MU_SLIP} и най-малкото p = ${f1(J0.pMin)} MPa сглобката предава ==${f0(J0.Tslip)} N·m==, преди да се превърти.`,
        `At μ = ${MU_SLIP} and the smallest p = ${f1(J0.pMin)} MPa the joint passes ==${f0(J0.Tslip)} N·m== before it slips.`,
      ),
      L(
        `Двигателят дава ${f0(J0.T)} N·m (11 kW при 250 min⁻¹) – зъбът тегли с ${(FT_TOOTH / 1000).toFixed(2)} kN. Сигурност ${f2(J0.Sslip)} ≥ ${S_SLIP_REQUIRED}: стига за пусканията.`,
        `The motor gives ${f0(J0.T)} N·m (11 kW at 250 min⁻¹) – the tooth pulls with ${(FT_TOOTH / 1000).toFixed(2)} kN. A safety of ${f2(J0.Sslip)} ≥ ${S_SLIP_REQUIRED}: enough for the starts.`,
      ),
      L(
        `Същото триене държи колелото и по оста: до __${f1(J0.holdForce / 1000)} kN__ – затова шийката е само за точно място, не за сила.`,
        `The same friction holds the gear along the axis too: up to __${f1(J0.holdForce / 1000)} kN__ – so the shoulder is only for the position, not for a force.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 3 – отпред: силата в зъба срещу триенето по отвора, докато колелото се превърти', 'fig. 3 – end on: the tooth force against the friction round the bore, until the gear slips'),
      formulaNote: L(`μ = ${MU_SLIP} – стомана по стомана, сухо (ориентировъчно); при най-голямото δ: ${f0(J0.TslipMax)} N·m`, `μ = ${MU_SLIP} – steel on steel, dry (estimated); at the largest δ: ${f0(J0.TslipMax)} N·m`),
      warning: L('Масло или грес в отвора при сглобяване свалят μ наполовина – и моментът, който сглобката държи, пада под работния.', 'Oil or grease in the bore when fitting halves μ – and the torque the joint holds falls below the duty.'),
    },
    formula: 'T<sub>slip</sub> = μ·p<sub>min</sub>·π·d·L·d/2 ≥ S·T',
    illustration: torqueFig,
  },
  {
    id: 'heat',
    title: L('Нагряване', 'Heating'),
    sentences: [
      L(
        `Колелото се нагрява и отворът расте: Δd = α·d·Δϑ, с α = 11·10⁻⁶ 1/K – ${f0(11e-6 * D * 1000 * 100)} µm на всеки 100 °C при ø${D}.`,
        `The gear is heated and the bore grows: Δd = α·d·Δϑ, with α = 11·10⁻⁶ 1/K – ${f0(11e-6 * D * 1000 * 100)} µm every 100 °C at ø${D}.`,
      ),
      L(
        `Трябва да изчезне най-голямата стегнатост ${J0.fit.max} µm и да остане хлабина за поставяне, около d/1000 = ${D} µm: ==ϑ ≈ ${f0(J0.heat)} °C==.`,
        `The largest interference of ${J0.fit.max} µm must vanish and leave a play to fit it by, about d/1000 = ${D} µm: ==ϑ ≈ ${f0(J0.heat)} °C==.`,
      ),
      L(
        `Колелото се плъзга свободно до шийката и се държи, докато изстине и **хване**. Студено, то стиска вала с пълната стегнатост.`,
        `The gear slides freely up to the shoulder and is held there until it cools and **grips**. Cold, it squeezes the shaft with the full interference.`,
      ),
      L(
        `Над ${HEAT_MAX} °C подобрената стомана ${GEAR_STEEL.name} губи якост – нагрява се равномерно с индукционен нагревател или в пещ, __не с горелка__.`,
        `Above ${HEAT_MAX} °C the quenched and tempered ${GEAR_STEEL.name} loses hardness – it is heated evenly by an induction heater or in an oven, __not with a torch__.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 4 – нагрява се, влиза свободно, изстива и стяга', 'fig. 4 – heated, slides on freely, cools and grips'),
      formulaNote: L('ϑ = 20 °C + (δ_макс + хлабина) / (α·d)', 'ϑ = 20 °C + (δ_max + play) / (α·d)'),
      sticky: L('Може и обратното: валът се охлажда с течен азот (−196 °C) и се свива. Така се прави, когато колелото не бива да се грее.', 'It can be done the other way round: the shaft is cooled in liquid nitrogen (−196 °C) and shrinks. That is done when the gear must not be heated.'),
    },
    formula: 'Δd = α·d·(ϑ − ϑ<sub>0</sub>) ≥ δ<sub>max</sub> + s',
    illustration: heatFig,
  },
  {
    id: 'press',
    title: L('Пресоване на студено', 'Pressed on cold'),
    sentences: [
      L(
        `Студено колело може и да се натисне с преса. Силата расте с дължината, която е влязла: F = μ·p·π·d·x.`,
        `A cold gear can also be pushed on with a press. The force grows with the length already on: F = μ·p·π·d·x.`,
      ),
      L(
        `С намаслени повърхности (μ = ${MU_PRESS}) накрая трябват от ${f0(J0.pressForceMin / 1000)} до ==${f0(J0.pressForce / 1000)} kN== – колкото тежат ${f1(J0.pressForce / 9810)} t.`,
        `With oiled surfaces (μ = ${MU_PRESS}) the end takes from ${f0(J0.pressForceMin / 1000)} to ==${f0(J0.pressForce / 1000)} kN== – the weight of ${f1(J0.pressForce / 9810)} t.`,
      ),
      L(
        'Ръбът на отвора бръсне грапавините, вместо да ги смачка: губи се повече стегнатост и сглобката държи **по-слабо**. Затова на вала има заходна фаска.',
        'The edge of the bore shaves the peaks instead of flattening them: more interference is lost and the joint holds **less**. That is why the shaft has a lead-in chamfer.',
      ),
      L(
        'Удар с чук не е пресоване: колелото тръгва накриво, задира седлото и може да се пукне. Горещото набиване е по-доброто решение тук.',
        'A hammer blow is not pressing: the gear starts askew, galls the seat and may crack. Shrinking is the better way here.',
      ),
    ],
    annotations: {
      caption: L('фиг. 5 – пресата бута колелото; силата расте по седлото', 'fig. 5 – the press pushes the gear; the force grows along the seat'),
      formulaNote: L(`по DIN 7190 при пресоване се смята с μ ≈ 0,07…0,1 и по-голяма загуба от грапавините (ориентировъчно)`, `DIN 7190 takes μ ≈ 0.07…0.1 for pressing and a larger loss to the roughness (estimated)`),
      warning: L('Колело, пресовано наполовина и спряло, не се изтегля обратно – налягането вече е пълно по влязлата дължина.', 'A gear pressed halfway and stuck does not come back off – the pressure is already full over the length that went in.'),
    },
    formula: 'F = μ<sub>p</sub>·p·π·d·L',
    illustration: pressFig,
  },
  {
    id: 'removal',
    title: L('Демонтаж с масло', 'Removal with oil'),
    sentences: [
      L(
        `Във вала има канал: ø${OIL.axialD} по оста от края, ø${OIL.radialD} навън до канала в средата на седлото. В края е резба за тапата – или за маркуча на помпата.`,
        `The shaft has a duct: ø${OIL.axialD} along the axis from the end, ø${OIL.radialD} out to the groove in the middle of the seat. The end is tapped for the plug – or for the pump’s hose.`,
      ),
      L(
        `Помпата дава ==${J0.oilPressure} MPa==, повече от най-голямото p = ${f0(J0.pMax)} MPa. Маслото разтваря отвора от вала и колелото плава на филм.`,
        `The pump gives ==${J0.oilPressure} MPa==, more than the largest p = ${f0(J0.pMax)} MPa. The oil opens the bore off the shaft and the gear floats on a film.`,
      ),
      L(
        'Съемникът изтегля колелото без задиране – седлото остава годно за ново колело.',
        'The puller draws the gear off without galling – the seat is good for a new gear.',
      ),
      L(
        `Сухо съемникът би теглил около ${f0((1.5 * J0.pressForce) / 1000)} kN и би одрал седлото. Каналът струва малко и спасява вала.`,
        `Dry the puller would pull about ${f0((1.5 * J0.pressForce) / 1000)} kN and score the seat. The duct costs little and saves the shaft.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 6 – маслото пълни канала и седлото, съемникът изтегля колелото', 'fig. 6 – the oil fills the duct and the seat, the puller draws the gear off'),
      formulaNote: L('p_масло ≈ 1,25·p_макс, закръглено нагоре (ориентировъчно)', 'p_oil ≈ 1.25·p_max, rounded up (estimated)'),
      sticky: L('Тапата G 1/8 пази канала от мръсотия: преди демонтаж се вади, каналът се продухва и се завинтва маркучът.', 'The G 1/8 plug keeps dirt out of the duct: before removal it comes out, the duct is blown clean and the hose is screwed in.'),
    },
    formula: 'p<sub>oil</sub> > p<sub>max</sub>',
    illustration: removalFig,
  },
  {
    id: 'ladder',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(
        `Работната машина се заклинва и моментът расте. Най-хлабавата двойка се превърта при ==${f0(FAIL.slipMin)} N·m== – ${f1(FAIL.slipMin / J0.T)} пъти номинала.`,
        `The driven machine jams and the torque climbs. The loosest pair slips at ==${f0(FAIL.slipMin)} N·m== – ${f1(FAIL.slipMin / J0.T)} times the nominal.`,
      ),
      L(
        `Щом седлото се плъзне, моментът пада до триенето при плъзгане и не расте повече: валът (${f0(FAIL.shaft)} N·m) и зъбът (${f0(FAIL.tooth)} N·m) не се стигат.`,
        `Once the seat slides, the torque falls to the sliding friction and climbs no further: the shaft (${f0(FAIL.shaft)} N·m) and the tooth (${f0(FAIL.tooth)} N·m) are never reached.`,
      ),
      L(
        `Но най-здравата двойка държи до ${f0(FAIL.slipMax)} N·m – **четири пъти повече** от най-хлабавата. Такова разсейване не става за ограничител на момента.`,
        `But the tightest pair holds up to ${f0(FAIL.slipMax)} N·m – **four times** the loosest. A spread like that is no use as a torque limiter.`,
      ),
      L(
        'Превъртяното седло е __надрано__: колелото се сваля с масло, валът се шлифова. За защита се слага фрикционен съединител.',
        'A slipped seat is __scored__: the gear comes off with oil, the shaft is ground. A friction clutch is what protects.',
      ),
    ],
    annotations: {
      caption: L('фиг. 7 – моментът расте до превъртане: първо най-хлабавата, после най-здравата двойка', 'fig. 7 – the torque climbs until the seat slips: the loosest pair first, then the tightest'),
      formulaNote: L(`σF = Ft·YF / (b·m) = Rm ${GEAR_STEEL.Rm} MPa; σv = √(σb² + 3τ²) = Re ${SHAFT_STEEL.Re} MPa`, `σF = Ft·YF / (b·m) = Rm ${GEAR_STEEL.Rm} MPa; σv = √(σb² + 3τ²) = Re ${SHAFT_STEEL.Re} MPa`),
      sticky: L('Главината не усеща момента: тя е натоварена от стегнатостта и когато машината стои.', 'The hub does not feel the torque: it is loaded by the interference even when the machine stands still.'),
    },
    formula: 'T<sub>slip,min</sub> < T<sub>slip,max</sub> < T<sub>shaft</sub> < T<sub>tooth</sub>',
    illustration: ladderFig,
  },
  {
    id: 'hub',
    title: L('Дебелина и ръб на главината', 'The thickness and the edge of the hub'),
    sentences: [
      L(
        `Тънка главина ø65 вместо ø${HUB_D} отстъпва повече: налягането пада на ${f1(THIN.pMin)} … ${f1(THIN.pMax)} MPa и сглобката държи само ${f0(THIN.Tslip)} N·m – __под номинала__.`,
        `A thin ø65 hub instead of ø${HUB_D} gives way more: the pressure falls to ${f1(THIN.pMin)} … ${f1(THIN.pMax)} MPa and the joint holds only ${f0(THIN.Tslip)} N·m – __below the nominal__.`,
      ),
      L(
        `Напрежението при отвора обаче не расте: за еднакви стомани σt − σr = δ·E / d = ==${f0(J0.hub.tresca)} MPa== при всяка главина. Расте само опънът отвън.`,
        `The stress at the bore does not grow, though: for equal steels σt − σr = δ·E / d = ==${f0(J0.hub.tresca)} MPa== whatever the hub. Only the tension outside grows.`,
      ),
      L(
        `При ръба на главината валът минава от стиснат към свободен: налягането има връх около ${f1(EDGE_PEAK)}·p, а огъването го кара да се плъзга с микрони при всеки оборот.`,
        `At the edge of the hub the shaft goes from squeezed to free: the pressure peaks at about ${f1(EDGE_PEAK)}·p, and bending makes it slide by microns every turn.`,
      ),
      L(
        'Това е **фретинг**: кафява ръжда от триене и началото на умората. Помагат изтънен край на главината, разтоварващ канал и по-дълга главина.',
        'That is **fretting**: brown rust from rubbing and the start of fatigue. A thinned hub end, a relief groove and a longer hub help.',
      ),
    ],
    annotations: {
      caption: L('фиг. 8 – разрезът, оцветен по напреженията; p и σt − σr според диаметъра на главината', 'fig. 8 – the section coloured by the stresses; p and σt − σr against the hub diameter'),
      formulaNote: L(`Q = d / D; p = δ·E·(1 − Q²) / (2d); върхът ×${f1(EDGE_PEAK)} при ръба е ориентировъчен`, `Q = d / D; p = δ·E·(1 − Q²) / (2d); the ×${f1(EDGE_PEAK)} peak at the edge is estimated`),
      sticky: L('Валовете се чупят от умора почти винаги точно при ръба на набитата главина – там се гледа първо.', 'Shafts break by fatigue almost always right at the edge of a shrunk hub – that is where to look first.'),
    },
    formula: 'σ<sub>t</sub> − σ<sub>r</sub> = 2p / (1 − Q²) = δ·E / d',
    illustration: hubFig,
  },
];
