/** The engine and system pages. Numbers: cycle.ts, gas.ts, oil.ts and landing.ts; figures: engineFigs.ts. */
import { DRY, N1_MAX, N2_MAX, REHEAT, consumption } from '../cycle';
import { STROKES } from '../drawings/scheme';
import { LANDING, impact } from '../landing';
import { AIR_BURNT, AIR_EXACT, BLADE, BLADE_G, BLADE_SPEED, COOLING, EXIT, FAN_TIP_SPEED, HEAT, HPR, METAL, STAGES, STAGE_RATIO, TURBINE_R, celsius, normalShock, ram, rampsAt, recovery, throatOf, useful } from './gas';
import { afterburnerFig, burnFig, bypassFig, compressorFig, cycleFig, intakeFig, nozzleFig, oilFig, pushFig, strutFig, surgeFig, turbineFig } from './engineFigs';
import { SERVO } from './oil';
import { n, type Page } from './page';

const kN = (v: number): string => (v / 1000).toFixed(0);
const C = (k: string): string => n(celsius(DRY.st[k as '2'].t), 5);
const kPa = (k: string): string => n(DRY.st[k as '2'].p / 1000, 5);
const st = DRY.st;
const cores = st['13'].m - st['16'].m;
const V = 250;
const most = impact.reduce((a, b) => (b.force > a.force ? b : a));
const deepest = Math.max(...impact.slice(0, 200).map((i) => i.s));
const stop = (LANDING.sink ** 2 / 2 / deepest / 9.81).toFixed(1);

export const engine: Page[] = [
  {
    id: 'push',
    title: ['Как бута реактивният двигател', 'How a jet engine pushes'],
    text: [
      ['Двигателят поема въздух отпред и го ==изхвърля назад много по-бързо==. Газът отива назад, а двигателят и самолетът – напред.', 'The engine takes in air at the front and ==throws it out at the back much faster==. The gas goes backwards, the engine and the jet forwards.'],
      [`При пълна тяга без форсаж минават ((${st['2'].m.toFixed(1)} kg въздух в секунда)) и излизат с ${n(DRY.jet, 10)} m/s. Тягата е ${kN(DRY.thrust)} kN от всеки двигател.`, `At full thrust without the afterburner ((${st['2'].m.toFixed(1)} kg of air a second)) go through and leave at ${n(DRY.jet, 10)} m/s. The thrust is ${kN(DRY.thrust)} kN from each engine.`],
      ['Струята __не се опира на въздуха отзад__. Силата е от промяната на движението вътре: налягането бута стените, компресора и горивната камера.', 'The jet does __not push against the air behind it__. The force comes from the change of motion inside: the pressure pushes on the walls, the compressor and the combustion chamber.'],
      ['В полет въздухът вече идва със скорост v, затова печалбата е само разликата. При по-голяма скорост ==тягата на килограм въздух намалява==, но въздухът е повече.', 'In flight the air already comes in at speed v, so the gain is only the difference. At a higher speed there is ==less thrust for a kilogram of air==, but more air.'],
    ],
    caption: ['десният двигател в разрез', 'the right engine cut open'],
    formula: 'F = ṁ · (w – v)',
    note: ['ṁ – въздух за секунда, w – струята, v – самолетът', 'ṁ – air per second, w – the jet of gas, v – the aircraft'],
    sticky: ['Пусни надут балон с отворено гърло: бута го същото. Само че двигателят се „надува“ сам, непрекъснато.', 'Let go of a blown-up balloon: the same thing pushes it. Only the engine “blows itself up”, all the time.'],
    figure: pushFig,
  },
  {
    id: 'cycle',
    title: ['Пътят на газа', 'The way of the gas'],
    text: [
      ['Четири стъпки, като в автомобилния двигател: ==всмукване, сгъстяване, горене, разширение==. Но тук стават **едновременно**, всяка на своето място.', 'Four steps, as in a car engine: ==intake, compression, burning, expansion==. But here they go on **at the same time**, each in its own place.'],
      [`Вентилаторът и компресорът вдигат налягането от ${kPa('2')} на ((${kPa('3')} kPa)), над 20 пъти. Само от сгъстяването въздухът става ${C('3')} °C.`, `The fan and the compressor raise the pressure from ${kPa('2')} to ((${kPa('3')} kPa)), more than 20 times. The squeezing alone makes the air ${C('3')} °C hot.`],
      [`Горивото го загрява до ${C('4')} °C при __почти същото налягане__. Турбините взимат работа и газът пада на ${C('5')} °C.`, `The fuel heats it to ${C('4')} °C at __nearly the same pressure__. The turbines take work out, and the gas falls to ${C('5')} °C.`],
      [`Високо налягане и горещ газ дават повече работа от същото гориво. От ==${HEAT.toFixed(0)} MW топлина== обаче голяма част излиза с горещата струя.`, `High pressure and hot gas give more work for the same fuel. Still, of ==${HEAT.toFixed(0)} MW of heat== a large part leaves with the hot jet.`],
    ],
    caption: ['температура и налягане по пътя през ядрото', 'temperature and pressure on the way through the core'],
    formula: 'T₂ / T₁ = (p₂ / p₁)<sup>(k–1)/k</sup>',
    note: ['при сгъстяване без загуби; k = 1.4 за въздух', 'compression without losses; k = 1.4 for air'],
    sticky: ['Числата са сметнати за двигателя в приложението, не са от документи на истински двигател.', 'The numbers are worked out for the engine in the app; they are not from the papers of a real one.'],
    figure: cycleFig,
  },
  {
    id: 'compressor',
    title: ['Компресорът', 'The compressor'],
    text: [
      ['Всяко стъпало има два реда лопатки. **Въртящият** ред хвърля въздуха настрани и му дава скорост, а **неподвижният** го изправя и ==превръща скоростта в налягане==.', 'Each stage has two rows of blades. The **turning** row throws the air round and gives it speed; the **still** row straightens it and ==turns the speed into pressure==.'],
      [`Едно стъпало прави малко, средно ×${STAGE_RATIO.toFixed(2)}. Но ${STAGES} едно след друго се умножават: ${STAGE_RATIO.toFixed(2)}⁹ ≈ ((${HPR.toFixed(1)})).`, `One stage does little, ×${STAGE_RATIO.toFixed(2)} on average. But ${STAGES} in a row multiply: ${STAGE_RATIO.toFixed(2)}⁹ ≈ ((${HPR.toFixed(1)})).`],
      ['Лопатките стават ==все по-къси==: сгъстеният въздух заема по-малко място, а скоростта му напред трябва да остане същата.', 'The blades get ==shorter and shorter==: the squeezed air takes up less room, and its speed forwards has to stay the same.'],
      [`При ${n(N2_MAX)} min⁻¹ средата на първите лопатки се движи с ${n(BLADE_SPEED, 10)} m/s, а върховете на вентилатора (${n(N1_MAX)} min⁻¹) с __${n(FAN_TIP_SPEED, 10)} m/s – по-бързо от звука__.`, `At ${n(N2_MAX)} min⁻¹ the middle of the first blades moves at ${n(BLADE_SPEED, 10)} m/s, and the tips of the fan (${n(N1_MAX)} min⁻¹) at __${n(FAN_TIP_SPEED, 10)} m/s, faster than sound__.`],
    ],
    caption: ['три стъпала, развити в равнина, и налягането след всяко', 'three stages rolled flat, and the pressure after each'],
    formula: 'π = π₁ · π₂ · … · π₉',
    note: [`${STAGES} стъпала има компресорът на модела`, `the model’s compressor has ${STAGES} stages`],
    sticky: ['Турбината прави същото с много по-малко стъпала. Газът сам тече към ниското налягане, а в компресора трябва да се бута „нагоре“.', 'A turbine does as much with far fewer stages. Gas flows towards low pressure by itself; in a compressor it has to be pushed “uphill”.'],
    figure: compressorFig,
  },
  {
    id: 'surge',
    title: ['Помпаж', 'Surge'],
    text: [
      ['Лопатките на компресора са малки крила и също могат да ==изпаднат в срив==. Това става, когато въздухът е малко, а налягането зад тях е високо.', 'The blades of a compressor are small wings, and they can ==stall, too==. This happens when there is little air and the pressure behind them is high.'],
      ['Тогава сгъстеният въздух __се връща назад__, налягането пада, потокът тръгва пак, и така **много пъти в секунда**. Чуват се гърмежи и двигателят се тресе.', 'Then the compressed air __runs back__, the pressure falls, the flow starts again, and so on **many times a second**. There are bangs, and the engine shakes.'],
      ['Причината често е твърде много гориво наведнъж: газът се разширява и ==запушва турбината==, а компресорът още не се е завъртял по-бързо.', 'Often the cause is too much fuel at once: the gas expands and ==chokes the turbine==, while the compressor has not sped up yet.'],
      ['Затова автоматиката добавя горивото **постепенно**, а между работната линия и границата се оставя запас. Тук той е приет ((25 %)).', 'So the control unit adds the fuel **bit by bit**, and a margin is kept between the working line and the limit. Here it is assumed to be ((25%)).'],
    ],
    caption: ['картата на компресора: плавно и рязко ускоряване', 'the map of the compressor: speeding up gently, and too fast'],
    formula: 'Δ = π<sub>s</sub> / π – 1',
    note: ['запас: πs на границата, π на работната линия, при един и същ дебит', 'margin: πs at the limit and π on the working line at one flow'],
    warning: ['Помпажът удря лопатките с всеки тласък. Ако не спре веднага, може да ги счупи.', 'Surge hits the blades with every beat. If it is not stopped at once, it can break them.'],
    figure: surgeFig,
  },
  {
    id: 'burning',
    title: ['Горивната камера', 'The combustion chamber'],
    text: [
      [`За да изгори 1 kg керосин, трябват ${AIR_EXACT.toFixed(1)} kg въздух. През камерата минават ((${AIR_BURNT.toFixed(0)} kg)): ==над половината не гори==.`, `To burn 1 kg of kerosene takes ${AIR_EXACT.toFixed(1)} kg of air. Through the chamber go ((${AIR_BURNT.toFixed(0)} kg)): ==more than half of it does not burn==.`],
      ['Чистият пламък е около 2000 °C – нищо зад него не би издържало. Останалият въздух влиза през отворите в стената, __пази я__ и смесва газа до поносима температура.', 'The bare flame is at about 2000 °C, and nothing behind it would stand that. The rest of the air comes in through the holes in the wall, __protects it__, and thins the gas to a bearable temperature.'],
      ['Въздухът идва по-бързо, отколкото пламъкът може да се движи. Затова в началото на камерата той се ==завърта==: в средата става бавен и пламъкът има къде да стои.', 'The air comes in faster than a flame can travel. So at the head of the chamber it is ==made to whirl==: the middle becomes slow, and the flame has a place to stay.'],
      [`Един двигател гори ${DRY.fuel.toFixed(1)} kg керосин **в секунда**, това са ${n(DRY.fuel * 60)} kg в минута и ${HEAT.toFixed(0)} MW топлина.`, `One engine burns ${DRY.fuel.toFixed(1)} kg of kerosene **a second**: ${n(DRY.fuel * 60)} kg a minute, and ${HEAT.toFixed(0)} MW of heat.`],
    ],
    caption: ['къде отива въздухът в камерата', 'where the air goes in the chamber'],
    formula: 'Q = ṁ<sub>f</sub> · H',
    note: ['H = 43.1 MJ/kg – топлина от 1 kg керосин', 'H = 43.1 MJ/kg – heat of 1 kg of kerosene'],
    sticky: ['След пускането свещите вече не са нужни: новото гориво се пали от стария пламък.', 'Once the engine has started, the igniters are no longer needed: the new fuel is lit by the old flame.'],
    figure: burnFig,
  },
  {
    id: 'turbine',
    title: ['Турбината и нейното охлаждане', 'The turbine and its cooling'],
    text: [
      [`Турбината с високо налягане взима от газа ((${(DRY.power.high / 1e6).toFixed(0)} MW)) и върти компресора. Тази с ниско налягане взима още ${(DRY.power.low / 1e6).toFixed(0)} MW за вентилатора.`, `The high-pressure turbine takes ((${(DRY.power.high / 1e6).toFixed(0)} MW)) out of the gas and turns the compressor. The low-pressure one takes another ${(DRY.power.low / 1e6).toFixed(0)} MW for the fan.`],
      [`Газът пред нея е ${C('4')} °C, а сплавта се топи при около ${n(METAL.melts)} °C. Лопатките са живи само защото са ==кухи и се охлаждат отвътре==.`, `The gas in front of it is at ${C('4')} °C, and the alloy melts at about ${n(METAL.melts)} °C. The blades live only because they are ==hollow and cooled from inside==.`],
      [`Около ${(100 * COOLING).toFixed(0)} % от въздуха на ядрото заобикаля камерата. „Студеният“ въздух е ${C('3')} °C! Той минава през лопатката и излиза през дупчици като __тънък защитен слой__.`, `About ${(100 * COOLING).toFixed(0)}% of the air of the core goes round the chamber. The “cold” air is at ${C('3')} °C! It passes through the blade and leaves through small holes as a __thin protecting film__.`],
      [`И това при ${n(N2_MAX)} min⁻¹: лопатка от ${1000 * BLADE} g се дърпа навън ${n(BLADE_G, 1000)} пъти по-силно от тежестта си, колкото ((${((BLADE_G * BLADE) / 1000).toFixed(1)} t)).`, `And all this at ${n(N2_MAX)} min⁻¹: a blade of ${1000 * BLADE} g is pulled outwards ${n(BLADE_G, 1000)} times harder than it weighs, like ((${((BLADE_G * BLADE) / 1000).toFixed(1)} t)).`],
    ],
    caption: ['охлаждана лопатка в разрез', 'a cooled blade cut open'],
    formula: 'a = ω² · r',
    note: [`r = ${(1000 * TURBINE_R).toFixed(0)} mm; масата на лопатката и ${METAL.hot} °C на метала са приети`, `r = ${(1000 * TURBINE_R).toFixed(0)} mm; the blade’s mass and ${METAL.hot} °C of the metal are assumed`],
    sticky: ['Най-добрите лопатки се отливат като един-единствен кристал: без граници между зърната няма къде да започне бавното им разтягане.', 'The best blades are cast as one single crystal: with no borders between grains there is nowhere for their slow stretching to begin.'],
    figure: turbineFig,
  },
  {
    id: 'bypass',
    title: ['Два потока', 'Two streams'],
    text: [
      [`След вентилатора въздухът се дели: ${cores.toFixed(0)} kg/s минават през ядрото, а ${st['16'].m.toFixed(0)} kg/s го **заобикалят**. Отношението им е ((${(st['16'].m / cores).toFixed(2)})) – двуконтурност.`, `Behind the fan the air divides: ${cores.toFixed(0)} kg/s go through the core, ${st['16'].m.toFixed(0)} kg/s go **round it**. Their ratio is ((${(st['16'].m / cores).toFixed(2)})), the bypass ratio.`],
      ['За една и съща тяга е ==по-изгодно да се бута много въздух бавно==, отколкото малко въздух бързо: по-малко енергия остава в струята.', 'For the same thrust it is ==better to push much air slowly== than little air fast: less energy stays in the jet of gas.'],
      [`При ${n(V * 3.6)} km/h този двигател превръща в полезна работа ${(100 * useful(DRY.jet, V)).toFixed(0)} % от енергията на струята, а с форсаж ${(100 * useful(REHEAT.jet, V)).toFixed(0)} %. Пътническите двигатели с голям вентилатор стигат __над 80 %__.`, `At ${n(V * 3.6)} km/h this engine turns ${(100 * useful(DRY.jet, V)).toFixed(0)}% of the energy of its jet into useful work, with the afterburner ${(100 * useful(REHEAT.jet, V)).toFixed(0)}%. The engines of airliners with their large fans reach __over 80%__.`],
      ['Защо тогава изтребителят няма голям вентилатор? Той би бил ==широк и тежък==, а при свръхзвуков полет е нужна бърза струя.', 'So why has a fighter no large fan? It would be ==wide and heavy==, and supersonic flight needs a fast jet.'],
    ],
    caption: ['ядрото, потокът около него и ползата от струята', 'the core, the stream round it, and the use of the jet'],
    formula: 'η = 2 / (1 + w / v)',
    note: ['w – струята, v – самолетът', 'w – the jet of gas, v – the aircraft'],
    sticky: ['Студеният поток има още две задачи: охлажда стените на задната част и дава пресен кислород за форсажа.', 'The cold stream has two more tasks: it cools the walls of the rear part and brings fresh oxygen for the afterburner.'],
    figure: bypassFig,
  },
  {
    id: 'afterburner',
    title: ['Форсаж', 'The afterburner'],
    text: [
      ['Зад турбината в газа има още много кислород. Форсажната камера ==впръсква гориво в него== и го пали втори път, но вече без турбина отзад.', 'Behind the turbine there is still plenty of oxygen in the gas. The afterburner ==sprays fuel into it== and lights it a second time, now with no turbine behind it.'],
      [`Газът става от ${C('6')} на ((${n(celsius(REHEAT.st['7'].t), 10)} °C)). Налягането не се качва, но горещият газ излиза по-бързо: ${n(REHEAT.jet, 10)} вместо ${n(DRY.jet, 10)} m/s.`, `The gas goes from ${C('6')} to ((${n(celsius(REHEAT.st['7'].t), 10)} °C)). The pressure does not rise, but hot gas leaves faster: at ${n(REHEAT.jet, 10)} in place of ${n(DRY.jet, 10)} m/s.`],
      [`Тягата расте ${(REHEAT.thrust / DRY.thrust).toFixed(1)} пъти, до ${kN(REHEAT.thrust)} kN, а горивото __${(REHEAT.fuel / DRY.fuel).toFixed(1)} пъти__. За всеки нютон тяга отива ${(consumption(REHEAT) / consumption(DRY)).toFixed(1)} пъти повече керосин.`, `The thrust grows ${(REHEAT.thrust / DRY.thrust).toFixed(1)} times, to ${kN(REHEAT.thrust)} kN, the fuel __${(REHEAT.fuel / DRY.fuel).toFixed(1)} times__. Each newton of thrust takes ${(consumption(REHEAT) / consumption(DRY)).toFixed(1)} times more kerosene.`],
      ['Затова форсажът се ползва ==за кратко==: при излитане, бързо изкачване и при преминаване през скоростта на звука.', 'So the afterburner is used ==for a short time==: at take-off, for a fast climb, and to pass through the speed of sound.'],
    ],
    caption: ['соплото се отваря, когато форсажът светне', 'the nozzle opens as the afterburner lights'],
    formula: 'w ~ √T',
    note: ['при едно и също налягане пред соплото', 'at the same pressure ahead of the nozzle'],
    sticky: [`Двата двигателя с форсаж изгарят ${n(2 * REHEAT.fuel * 60, 10)} kg в минута. С 3 t гориво това е само около ${(3000 / (2 * REHEAT.fuel * 60)).toFixed(0)} минути.`, `Two engines with their afterburners burn ${n(2 * REHEAT.fuel * 60, 10)} kg a minute. With 3 t of fuel that is only about ${(3000 / (2 * REHEAT.fuel * 60)).toFixed(0)} minutes.`],
    figure: afterburnerFig,
  },
  {
    id: 'nozzle',
    title: ['Соплото', 'The nozzle'],
    text: [
      ['Когато каналът се стеснява, бавният газ се ускорява – но ==най-много до скоростта на звука== в най-тясното място, **гърлото**.', 'When a channel narrows, slow gas speeds up, but ==at most to the speed of sound== in the narrowest place, the **throat**.'],
      [`След гърлото става обратното: в **разширяващ** се канал свръхзвуковият газ се ускорява __още__. Тук излиза с M ${EXIT.dry.toFixed(1)} спрямо собствения си звук.`, `Behind the throat it is the other way round: in a **widening** channel supersonic gas speeds up __even more__. Here it leaves at M ${EXIT.dry.toFixed(1)} of its own speed of sound.`],
      [`Горещият газ от форсажа заема повече място. Затова пластините отварят гърлото от ø${n(throatOf(DRY.throat), 5)} на ((ø${n(throatOf(REHEAT.throat), 5)} mm)), ${(REHEAT.throat / DRY.throat).toFixed(1)} пъти повече площ.`, `The hot gas of the afterburner takes up more room. So the plates open the throat from ø${n(throatOf(DRY.throat), 5)} to ((ø${n(throatOf(REHEAT.throat), 5)} mm)), ${(REHEAT.throat / DRY.throat).toFixed(1)} times the area.`],
      ['Ако гърлото остане тясно, газът ще се натрупа пред него, налягането ще се върне до вентилатора и ==той ще влезе в помпаж==.', 'If the throat stayed narrow, the gas would pile up ahead of it, the pressure would reach back to the fan, and ==the fan would surge==.'],
    ],
    caption: ['газът през гърлото и налягането му', 'the gas through the throat, and its pressure'],
    formula: 'dA / A = (M² – 1)·dv / v',
    note: ['при M < 1 скоростта расте в стеснение, при M > 1 в разширение', 'for M < 1 the speed grows where it narrows, for M > 1 where it widens'],
    sticky: ['Най-голяма тяга има, когато газът излиза с налягането на въздуха отвън. Затова се мени и отворът в края.', 'The thrust is greatest when the gas leaves at the pressure of the air outside. So the opening at the end changes as well.'],
    figure: nozzleFig,
  },
  {
    id: 'intake',
    title: ['Свръхзвуков въздухозаборник', 'The supersonic intake'],
    text: [
      ['Вентилаторът иска въздух с около ==половината от скоростта на звука==. При M 2 въздухът трябва да се забави четири пъти, преди да стигне до него.', 'The fan wants its air at about ==half the speed of sound==. At M 2 the air has to be slowed down four times before it gets there.'],
      [`Забавя го ударна вълна. Една единствена силна вълна при M 2 вдига налягането ${normalShock(2).p.toFixed(1)} пъти, но __губи ${(100 * (1 - normalShock(2).total)).toFixed(0)} %__ от онова, което скоростта може да даде.`, `A shock wave does it. One strong shock at M 2 raises the pressure ${normalShock(2).p.toFixed(1)} times, but it __wastes ${(100 * (1 - normalShock(2).total)).toFixed(0)}%__ of what the speed could give.`],
      [`Рампите в тавана правят първо ==две слаби наклонени вълни==, а силната идва накрая, когато въздухът вече е по-бавен. Така се запазват ((${(100 * recovery(2, rampsAt(2))).toFixed(0)} %)).`, `The ramps in the roof first make ==two weak slanting shocks==; the strong one comes last, when the air is slower already. So ((${(100 * recovery(2, rampsAt(2))).toFixed(0)}%)) is kept.`],
      [`При M 2 само скоростта може да сгъсти въздуха до **${ram(2).toFixed(1)} пъти**, без нито една въртяща се част. Рампите се накланят със скоростта, за да стоят вълните на място.`, `At M 2 the speed alone can compress the air up to **${ram(2).toFixed(1)} times**, without a single turning part. The ramps tilt with the speed to keep the shocks in place.`],
    ],
    caption: ['вълните пред въздухозаборника между M 1.45 и M 2.1', 'the shocks ahead of the intake between M 1.45 and M 2.1'],
    formula: 'p₀ / p = (1 + b)<sup>k/(k–1)</sup><br>b = ½·(k–1)·M²',
    note: [`ъглите на рампите при M 2 са приети: ${rampsAt(2).join('° + ')}°`, `the angles of the ramps at M 2 are assumed: ${rampsAt(2).join('° + ')}°`],
    sticky: ['На земята същата рампа затваря входа изцяло, за да не влизат камъчета, а въздухът идва през жалузите отгоре.', 'On the ground the same ramp shuts the mouth, so that no stones get in, and the air comes through the louvres on top.'],
    figure: intakeFig,
  },
  {
    id: 'hydraulics',
    title: ['Хидравлика', 'Hydraulics'],
    text: [
      ['Въздухът натиска кормилата с тонове. Човек не може да ги движи с ръка, затова ==силата идва от масло под налягане==, а лостът само казва накъде.', 'The air presses on the control surfaces with tonnes. Nobody can move them by hand, so ==the force comes from oil under pressure==, and the stick only says which way.'],
      [`Помпата държи ((${SERVO.pressure} MPa)), около 200 пъти налягането на въздуха. Върху ${SERVO.area.toFixed(0)} cm² това са **${SERVO.force.toFixed(0)} kN**, колкото тежат ${(SERVO.force / 9.81).toFixed(1)} t.`, `The pump keeps up ((${SERVO.pressure} MPa)), about 200 times the pressure of the air. On ${SERVO.area.toFixed(0)} cm² that makes **${SERVO.force.toFixed(0)} kN**, the weight of ${(SERVO.force / 9.81).toFixed(1)} t.`],
      ['В разпределителя малък плунжер отваря едната или другата страна на цилиндъра. Когато се затвори, маслото __няма къде да отиде__ и кормилото стои твърдо.', 'In the valve a small slide opens one side of the cylinder or the other. When it shuts, the oil __has nowhere to go__ and the surface stands firm.'],
      [`Кръговете са два, по един на двигател. Ходът на буталото на стабилизатора е ${STROKES.stab.toFixed(0)} mm: ==малко движение, голяма сила==.`, `There are two circuits, one for each engine. The piston of a stabiliser moves by ${STROKES.stab.toFixed(0)} mm: ==a small way, a great force==.`],
    ],
    caption: ['помпа, разпределител и цилиндър на стабилизатора', 'pump, valve and cylinder of a stabiliser'],
    formula: 'F = p · A',
    note: [`бутало ø${SERVO.piston} (прието), прът ø${SERVO.rod} mm`, `piston ø${SERVO.piston} (assumed), rod ø${SERVO.rod} mm`],
    sticky: ['Маслото почти не се свива. Затова кормилото не „пружинира“, както би станало с въздух.', 'Oil hardly gives at all. So the surface does not “bounce”, as it would with air.'],
    figure: oilFig,
  },
  {
    id: 'strut',
    title: ['Амортисьорът на колесника', 'The landing gear strut'],
    text: [
      [`При допиране самолетът слиза с ${LANDING.sink} m/s. Ако краката бяха твърди, силата щеше да е огромна. Амортисьорът спира падането ==на ${(1000 * deepest).toFixed(0)} mm път==.`, `At touch-down the jet sinks at ${LANDING.sink} m/s. With stiff legs the force would be huge. The strut stops the fall ==over a way of ${(1000 * deepest).toFixed(0)} mm==.`],
      ['Вътре има **газ** и **масло**. Газът е пружината: колкото повече се свива, толкова по-силно бута. Той носи самолета и когато стои.', 'Inside there are **gas** and **oil**. The gas is the spring: the more it is pressed together, the harder it pushes. It also carries the jet when it stands.'],
      ['Маслото минава през малък отвор и ==превръща удара в топлина==. Навън отворът е още по-тесен, затова самолетът __не подскача__.', 'The oil passes through a small hole and ==turns the blow into heat==. On the way out the hole is even narrower, so the jet does __not bounce__.'],
      [`Най-голямата сила в един крак е ((${kN(most.force)} kN)), колкото тежат ${(most.force / 9810).toFixed(1)} t. Без маслото същият газ щеше да изстреля самолета обратно нагоре.`, `The largest force in one leg is ((${kN(most.force)} kN)), the weight of ${(most.force / 9810).toFixed(1)} t. Without the oil the same gas would throw the jet up again.`],
    ],
    caption: ['десният крак при допиране', 'the right leg at touch-down'],
    formula: 'F = F<sub>g</sub>(s) + c · ṡ²',
    note: ['Fg – газът, s – свиването, ṡ – скоростта му; приети данни', 'Fg – the gas, s – how far it is pressed in, ṡ – how fast; assumed data'],
    sticky: [`По-дълъг път значи по-малка сила: ½·v² = a·s. При ${(1000 * deepest).toFixed(0)} mm спирането е средно ${stop} g.`, `A longer way means a smaller force: ½·v² = a·s. Over ${(1000 * deepest).toFixed(0)} mm the stop is ${stop} g on average.`],
    figure: strutFig,
  },
];
