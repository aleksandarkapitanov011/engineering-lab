/**
 * Notebook pages of the worm gearbox: how one turn of a two-start worm moves the wheel two teeth, the lead angle and
 * the starts, the sliding that makes the friction, the efficiency both ways, the load running the two-start worm back
 * and when a worm locks itself, the forces on the worm and its bearings, the heat of the losses and the fan, and why
 * the wheel is bronze. Every number comes from params.ts and core/engineering/worms.ts; the figures are drawn with the
 * gearbox itself (theoryFigs.ts).
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { wormFriction } from '../../core/engineering';
import { bronzeFig, etaFig, forcesFig, heatFig, leadFig, lockFig, meshFig, slideFig } from './theoryFigs';
import { A, CFG0, D0, OIL_MAX, PAIR, POWER_KW, RPM, wormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const deg = 180 / Math.PI;
const STILL = wormDrive({ ...CFG0, fan: false });
const ONE = wormDrive({ ...CFG0, z1: 1, z2: PAIR.z2 / 2 });
const FOUR = wormDrive({ ...CFG0, z1: 4, z2: PAIR.z2 * 2 });
const MU0 = wormFriction(0);

export const theory: TheoryPage[] = [
  {
    id: 'mesh',
    title: L('Червяк и колело', 'Worm and wheel'),
    sentences: [
      L('**Червякът** е винт, **колелото** – зъбно колело, което го обхваща. Осите им са ==кръстосани на 90°== и не се пресичат.', 'The **worm** is a screw, the **wheel** a gear that wraps round it. Their axes ==cross at 90°== and do not meet.'),
      L(`За един оборот двузаходният червяк избутва колелото с **${PAIR.z1} зъба**. Колелото има ${PAIR.z2} зъба – трябват ${PAIR.i} оборота за един негов.`, `In one turn the two-start worm pushes the wheel on by **${PAIR.z1} teeth**. The wheel has ${PAIR.z2} – it takes ${PAIR.i} turns for one of its own.`),
      L(`Така една предавка дава i = ${PAIR.i}: от ${RPM} на ${fmt(D0.n2, 1)} min⁻¹ при междуосие само ${A} mm. Цилиндрични колела биха искали две степени.`, `So one stage gives i = ${PAIR.i}: from ${RPM} to ${fmt(D0.n2, 1)} min⁻¹ on a centre distance of only ${A} mm. Spur gears would need two stages.`),
      L('Предавката е тиха: нарезката влиза в зъбите плавно, без удари.', 'The drive is quiet: the thread enters the teeth smoothly, without impacts.'),
    ],
    annotations: {
      caption: L('фиг. 1 – червякът и бронзовият венец', 'fig. 1 – the worm and the bronze rim'),
      formulaNote: L('z₁ – заходи на червяка, z₂ – зъби на колелото', 'z₁ – starts of the worm, z₂ – teeth of the wheel'),
      sticky: L('Предавателното число не зависи от диаметрите – само от z₁ и z₂.', 'The ratio does not depend on the diameters – only on z₁ and z₂.'),
    },
    formula: 'i = n₁ / n₂ = z₂ / z₁',
    illustration: meshFig,
  },
  {
    id: 'lead',
    title: L('Ъгъл на подема и заходи', 'Lead angle and starts'),
    sentences: [
      L(`Нарезката се навива под **ъгъл на подема γ**. За един оборот тя напредва с хода p_z = z₁·π·m = ${fmt(PAIR.pz, 1)} mm.`, `The thread winds at the **lead angle γ**. In one turn it advances by the lead p_z = z₁·π·m = ${fmt(PAIR.pz, 1)} mm.`),
      L(`**q = d₁ / m** е коефициентът на диаметъра: тук q = ${PAIR.q}, d₁ = ${PAIR.d1} mm. Тогава tan γ = z₁ / q и γ = ${fmt(PAIR.gamma * deg, 2)}°.`, `**q = d₁ / m** is the diameter factor: here q = ${PAIR.q}, d₁ = ${PAIR.d1} mm. Then tan γ = z₁ / q and γ = ${fmt(PAIR.gamma * deg, 2)}°.`),
      L(`Повече заходи – по-стръмна нарезка и ==по-висок к.п.д.==, но по-малко предавателно число: z₁ = 4 дава γ = ${fmt(FOUR.pair.gamma * deg, 1)}°.`, `More starts – a steeper thread and ==a higher efficiency==, but a smaller ratio: z₁ = 4 gives γ = ${fmt(FOUR.pair.gamma * deg, 1)}°.`),
      L('Червякът и колелото са **една двойка**: колелото се нарязва с фреза, копие на своя червяк.', 'The worm and the wheel are **one pair**: the wheel is cut with a hob that copies its own worm.'),
    ],
    annotations: {
      caption: L('фиг. 2 – ходът на нарезката за един оборот', 'fig. 2 – the lead of the thread in one turn'),
      formulaNote: L('q – колко модула е делителният диаметър', 'q – how many modules the reference diameter is'),
    },
    formula: 'tan γ = z₁ / q = p_z / (π · d₁)',
    illustration: leadFig,
  },
  {
    id: 'slide',
    title: L('Плъзгане и триене', 'Sliding and friction'),
    sentences: [
      L('Зъбите на цилиндрични колела се търкалят един по друг. Червякът ==се плъзга== по зъбите на колелото – като винт в гайка.', 'The teeth of spur gears roll on each other. The worm ==slides== on the teeth of the wheel – like a screw in a nut.'),
      L(`Скоростта на плъзгане е обиколната скорост на червяка, наклонена с γ: v_s = ${fmt(D0.vs, 2)} m/s.`, `The sliding speed is the peripheral speed of the worm tilted by γ: v_s = ${fmt(D0.vs, 2)} m/s.`),
      L(`Колкото по-бързо се плъзга, толкова по-дебел е масленият слой: μ пада от ${fmt(MU0, 2)} в покой до **${fmt(D0.mu, 3)}** в ход.`, `The faster it slides, the thicker the oil film: μ falls from ${fmt(MU0, 2)} at rest to **${fmt(D0.mu, 3)}** running.`),
      L('Затова маслото е __синтетично, с добавки за висок натиск__ – с него плъзгането не изтрива бронза.', 'That is why the oil is __synthetic, with extreme-pressure additives__ – with it the sliding does not wear the bronze away.'),
    ],
    annotations: {
      caption: L('фиг. 3 – триенето пада със скоростта', 'fig. 3 – the friction falls with the speed'),
      formulaNote: L('v_s в m/s, d₁ в mm, n₁ в min⁻¹', 'v_s in m/s, d₁ in mm, n₁ in min⁻¹'),
      warning: L('μ тук е приблизително – типично за шлифован червяк по бронз; DIN 3996 го уточнява.', 'μ here is an estimate – typical of a ground worm on bronze; DIN 3996 refines it.'),
    },
    formula: 'v_s = π · d₁ · n₁ / (60 000 · cos γ)',
    illustration: slideFig,
  },
  {
    id: 'efficiency',
    title: L('Коефициент на полезно действие', 'Efficiency'),
    sentences: [
      L('Червякът работи като винт: нарезката е клин, който бута зъба. Триенето взема част от работата – като при затягане на болт.', 'The worm works like a screw: the thread is a wedge that pushes the tooth. Friction takes part of the work – as when a bolt is tightened.'),
      L(`С ъгъла на триене ρ′ = ${fmt(D0.mesh.rho * deg, 2)}° (tan ρ′ = μ / cos αₙ) к.п.д. на зъбите е η = ${fmt(D0.mesh.eta, 3)}; с лагерите и маслото – **${fmt(D0.eta, 2)}**.`, `With the friction angle ρ′ = ${fmt(D0.mesh.rho * deg, 2)}° (tan ρ′ = μ / cos αₙ) the teeth give η = ${fmt(D0.mesh.eta, 3)}; with the bearings and the oil – **${fmt(D0.eta, 2)}**.`),
      L(`Еднозаходен червяк би дал само ${fmt(ONE.eta, 2)}, четиризаходен – ${fmt(FOUR.eta, 2)}. ==Малкият ъгъл на подема е скъп.==`, `A single-start worm would give only ${fmt(ONE.eta, 2)}, a four-start one ${fmt(FOUR.eta, 2)}. ==A small lead angle is expensive.==`),
      L(`Останалото е топлина: ${fmt(D0.lossW, 0)} W от ${fmt(POWER_KW, 1)} kW.`, `The rest is heat: ${fmt(D0.lossW, 0)} W of ${fmt(POWER_KW, 1)} kW.`),
    ],
    annotations: {
      caption: L('фиг. 4 – к.п.д. в двете посоки срещу ъгъла на подема', 'fig. 4 – the efficiency both ways against the lead angle'),
      formulaNote: L('ρ′ – ъгъл на триене, tan ρ′ = μ / cos αₙ', 'ρ′ – friction angle, tan ρ′ = μ / cos αₙ'),
    },
    formula: 'η = tan γ / tan(γ + ρ′)',
    illustration: etaFig,
  },
  {
    id: 'lock',
    title: L('Самозадържане', 'Self-locking'),
    sentences: [
      L('Ако колелото задвижва червяка (товарът натиска изходящия вал), к.п.д. е **η′ = tan(γ − ρ′) / tan γ**.', 'If the wheel drives the worm (the load presses on the output shaft), the efficiency is **η′ = tan(γ − ρ′) / tan γ**.'),
      L(`При γ ≤ ρ′ η′ ≤ 0: никакъв момент на колелото не върти червяка – ==двойката се самозадържа==. В покой ρ′ ≈ ${fmt(D0.atRest.rho * deg, 1)}°.`, `When γ ≤ ρ′, η′ ≤ 0: no torque on the wheel turns the worm – ==the pair locks itself==. At rest ρ′ ≈ ${fmt(D0.atRest.rho * deg, 1)}°.`),
      L(`Двузаходният червяк на модела (γ = ${fmt(PAIR.gamma * deg, 1)}°) не се самозадържа: η′ = ${fmt(D0.atRest.etaBack, 2)}. Еднозаходният (γ = ${fmt(ONE.pair.gamma * deg, 1)}°) – да.`, `The two-start worm of the model (γ = ${fmt(PAIR.gamma * deg, 1)}°) does not lock: η′ = ${fmt(D0.atRest.etaBack, 2)}. The single-start one (γ = ${fmt(ONE.pair.gamma * deg, 1)}°) does.`),
      L('Цената на самозадържането: к.п.д. под 50 % и много топлина.', 'The price of self-locking: an efficiency under 50 % and a lot of heat.'),
    ],
    annotations: {
      caption: L('фиг. 5 – товарът връща двузаходния червяк', 'fig. 5 – the load runs the two-start worm back'),
      warning: L('Вибрациите намаляват триенето в покой. За повдигане на товари самозадържането __не замества спирачката__.', 'Vibration lowers the friction at rest. For lifting loads self-locking __does not replace a brake__.'),
    },
    formula: 'γ ≤ ρ′  ⇔  η′ ≤ 0',
    illustration: lockFig,
  },
  {
    id: 'forces',
    title: L('Силите върху червяка', 'The forces on the worm'),
    sentences: [
      L(`Моментът на червяка е малък (${fmt(D0.T1, 1)} N·m) и дава обиколна сила F_t1 = ${fmt(D0.forces.Ft1, 0)} N.`, `The torque of the worm is small (${fmt(D0.T1, 1)} N·m) and gives a tangential force F_t1 = ${fmt(D0.forces.Ft1, 0)} N.`),
      L(`Но колелото носи ${fmt(D0.T2, 0)} N·m и натиска нарезката по оста на червяка: **F_a1 = ${fmt(D0.forces.Fa1, 0)} N** – ${fmt(D0.forces.Fa1 / D0.forces.Ft1, 1)} пъти повече.`, `But the wheel carries ${fmt(D0.T2, 0)} N·m and presses the thread along the worm axis: **F_a1 = ${fmt(D0.forces.Fa1, 0)} N** – ${fmt(D0.forces.Fa1 / D0.forces.Ft1, 1)} times more.`),
      L(`Радиалната сила F_r = ${fmt(D0.forces.Fr, 0)} N отблъсква червяка от колелото и го огъва: ${fmt(D0.deflection * 1000, 0)} µm при граница ${fmt(D0.deflectionLimit * 1000, 0)} µm.`, `The radial force F_r = ${fmt(D0.forces.Fr, 0)} N pushes the worm away from the wheel and bends it: ${fmt(D0.deflection * 1000, 0)} µm against a limit of ${fmt(D0.deflectionLimit * 1000, 0)} µm.`),
      L('Голямата осова сила иска ==конусни ролкови лагери==, които я поемат в двете посоки.', 'The large axial force calls for ==tapered roller bearings== that take it both ways.'),
    ],
    annotations: {
      caption: L('фиг. 6 – трите сили в зацепването', 'fig. 6 – the three forces at the mesh'),
      formulaNote: L('силите на червяка и колелото са една двойка: F_a1 = F_t2, F_t1 = F_a2', 'the forces of the worm and the wheel pair up: F_a1 = F_t2, F_t1 = F_a2'),
      sticky: L('При обратна посока на въртене осовата сила сменя посоката си – затова двата лагера са насрещни.', 'When the direction of rotation reverses the axial force reverses too – hence two bearings, facing each other.'),
    },
    formula: 'F_a1 = F_t2 = F_t1 / tan(γ + ρ′)',
    illustration: forcesFig,
  },
  {
    id: 'heat',
    title: L('Топлина и вентилатор', 'Heat and the fan'),
    sentences: [
      L(`Загубите стават топлина в маслото: ${fmt(D0.lossW, 0)} W – колкото малка печка.`, `The losses become heat in the oil: ${fmt(D0.lossW, 0)} W – like a small heater.`),
      L('Корпусът я предава на въздуха през повърхността си – ребрата я увеличават.', 'The housing gives it to the air through its surface – the fins make it larger.'),
      L(`В спокоен въздух маслото би стигнало ${fmt(STILL.oil, 0)} °C – над границата ${OIL_MAX} °C. Вентилаторът на червяка удвоява топлоотдаването: **${fmt(D0.oil, 0)} °C**.`, `In still air the oil would reach ${fmt(STILL.oil, 0)} °C – over the limit of ${OIL_MAX} °C. The fan on the worm doubles the heat transfer: **${fmt(D0.oil, 0)} °C**.`),
      L('Червячните редуктори често се ограничават ==от топлината, а не от якостта==.', 'Worm gearboxes are often limited ==by heat, not by strength==.'),
    ],
    annotations: {
      caption: L('фиг. 7 – въздухът на вентилатора по корпуса', 'fig. 7 – the air of the fan along the housing'),
      formulaNote: L('k – коефициент на топлоотдаване, A – повърхност на корпуса', 'k – heat transfer coefficient, A – surface of the housing'),
      warning: L('Над 90 °C маслото старее бързо, а уплътненията се втвърдяват.', 'Above 90 °C the oil ages fast and the seals harden.'),
    },
    formula: 'ϑ = ϑ₀ + P · (1 − η) / (k · A)',
    illustration: heatFig,
  },
  {
    id: 'bronze',
    title: L('Защо колелото е бронзово', 'Why the wheel is bronze'),
    sentences: [
      L('Плъзгането иска двойка материали, които ==не залепват==: твърд, шлифован стоманен червяк и мек калаен бронз.', 'Sliding calls for a pair of materials that ==do not seize==: a hard, ground steel worm and a soft tin bronze.'),
      L(`Бронзът е скъп – затова е само **венецът**, болтнат към стоманена главина.`, `Bronze is expensive – so only the **rim** is bronze, bolted to a steel hub.`),
      L(`Контактното налягане σ_H = ${fmt(D0.sigmaH, 0)} MPa е под допустимото ${fmt(D0.sigmaHG, 0)} MPa (S_H = ${fmt(D0.SH, 2)}): иначе бронзът се изкъртва на ямки.`, `The contact stress σ_H = ${fmt(D0.sigmaH, 0)} MPa is below the allowed ${fmt(D0.sigmaHG, 0)} MPa (S_H = ${fmt(D0.SH, 2)}): otherwise the bronze pits.`),
      L('Първите часове – на половин товар: зъбите на колелото се __разработват__ по червяка.', 'The first hours – at half load: the wheel teeth __run in__ to the worm.'),
    ],
    annotations: {
      caption: L('фиг. 8 – разрез през зацепването', 'fig. 8 – a section through the mesh'),
      formulaNote: L('по DIN 3996, p*ₘ – приблизително', 'after DIN 3996, p*ₘ – an estimate'),
    },
    formula: 'σ_H = (4/π) · √(p*ₘ · T₂ · E_red / a³)',
    illustration: bronzeFig,
  },
];
