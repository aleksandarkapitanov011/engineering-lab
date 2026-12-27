/**
 * Notebook pages of the worm gearbox: how one turn of a two-start worm moves the wheel two teeth, the lead angle and
 * the starts, the sliding that makes the friction, the efficiency both ways, the load running the two-start worm back
 * and when a worm locks itself, the forces on the worm and its bearings, the heat of the losses and the fan, and why
 * the wheel is bronze. Every number comes from params.ts and core/engineering/worms.ts; the pages on the contact print,
 * the end play of the worm, overload and what sets the life take theirs from the Model-tab tools (mounting.ts,
 * measure.ts, overload.ts, fatigue.ts). The figures are drawn with the gearbox itself (theoryFigs.ts,
 * common/studyFigs.ts).
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { wormFriction } from '../../core/engineering';
import { ladderFig } from '../common/studyFigs';
import { bronzeFig, endPlayFig, etaFig, forcesFig, heatFig, leadFig, livesFig, lockFig, meshFig, printFig, slideFig } from './theoryFigs';
import { wormGearbox } from './index';
import { ALLOWED, angleAllowed, mountedOf } from './mounting';
import { PLAY } from './measure';
import { failureTorques } from './overload';
import { OIL_LIFE, S_REQUIRED, lifeOf } from './fatigue';
import { BREAKDOWN, L10H_REQUIRED } from './loads';
import { A, CFG0, D0, LIFE_H, OIL_MAX, PAIR, POWER_KW, R2, RPM, wormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const deg = 180 / Math.PI;
const STILL = wormDrive({ ...CFG0, fan: false });
const ONE = wormDrive({ ...CFG0, z1: 1, z2: PAIR.z2 / 2 });
const FOUR = wormDrive({ ...CFG0, z1: 4, z2: PAIR.z2 * 2 });
const MU0 = wormFriction(0);
/** Hours to three significant figures. */
const sig3 = (H: number): number => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(H, 1))) - 2);
  return Math.round(H / p) * p;
};

// ------------------------------------------------------------------ 9. The contact print

const A_MAX = angleAllowed(PAIR.b2);
const RIGHT = mountedOf(D0, 0, 0, 0, 0.03, 1);
const MIX = mountedOf(D0, 0.03, 0.03, 0.02, 0.03, 1);
const OFF = mountedOf(D0, 0.15, 0, 0, 0.03, 1);

// ------------------------------------------------------------------ 10. The end play of the worm

/** The turn of the output (°) when the worm travels through an end play s (mm). */
const deadDeg = (s: number): number => (s / R2) * deg;
const LOOSE = 0.25;

// ------------------------------------------------------------------ 11. Overload

const FT = failureTorques(D0);
const k2 = (T: number): string => fmt(T / D0.T2, 1);
const overloadPage = ladderFig({
  model: () => wormGearbox,
  name: 'T₂',
  rungs: [
    { label: L('Каналът в главината', 'The keyway in the hub'), at: FT.hubKeyway, kind: 'yield' },
    { label: L('Двигателят спира', 'The motor stalls'), at: FT.motor, kind: 'function' },
    { label: L('Шпонката на главината', 'The hub key'), at: FT.hubKey, kind: 'yield' },
    { label: L('Бронзовите зъби се огъват', 'The bronze teeth bend'), at: FT.teethYield, kind: 'yield' },
    { label: L('Бронзовите зъби се чупят', 'The bronze teeth break'), at: FT.teethBreak, kind: 'fracture' },
    { label: L('Каналите във вала', 'The keyways in the shaft'), at: Math.min(FT.outKeyway, FT.shaftKeyway), kind: 'yield' },
    { label: L('Валът се усуква', 'The shaft twists'), at: FT.shaft, kind: 'yield' },
  ],
  nominal: D0.T2,
  max: Math.ceil((1.08 * FT.shaft) / 100) * 100,
  unit: 'N·m',
  caption: L('моментът на изходящия вал расте – лентите светват една след друга', 'the torque on the output shaft grows – the bars light up one by one'),
});

// ------------------------------------------------------------------ 12. What sets the life

const LIFE = lifeOf(D0, POWER_KW, true);
const HALF = lifeOf(D0, POWER_KW / 2, true);
const NINE = lifeOf(D0, 9, true);
const STILL_LIFE = lifeOf(D0, POWER_KW, false);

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
  {
    id: 'print',
    title: L('Отпечатъкът на контакта', 'The contact print'),
    sentences: [
      L('Гърлото на колелото обхваща червяка: средната равнина на колелото трябва да ==минава през оста на червяка==. Затова при монтажа колелото се нагласява по своята ос – с подложки под капаците на лагерите му.', 'The throat of the wheel wraps the worm: the mid-plane of the wheel must ==hold the worm axis==. So in mounting the wheel is set along its own axis – with shims under the covers of its bearings.'),
      L(`Монтьорът боядисва червяка със синя боя и го завърта. Отпечатъкът по зъбите на колелото трябва да е около ${fmt(100 * RIGHT.width, 0)} % от ширината, **към страната на излизане** – страната на влизане остава свободна, за да вкарва нарезката масло.`, `The fitter paints the worm with marking blue and turns it. The print on the wheel teeth should cover about ${fmt(100 * RIGHT.width, 0)} % of the face, **towards the leaving side** – the entering side stays free so that the thread draws the oil in.`),
      L(`Допуските (оценка): Δz и Δa по ±${fmt(ALLOWED.shift, 2)} mm, ъгълът между осите – ${fmt(A_MAX, 3)}°. ==Трите грешки се събират==: 0,03 mm, 0,03 mm и 0,02° поотделно минават, заедно са **${fmt(100 * MIX.use, 0)} %**.`, `The limits (estimated): Δz and Δa ±${fmt(ALLOWED.shift, 2)} mm each, the shaft angle ${fmt(A_MAX, 3)}°. ==The three errors add up==: 0.03 mm, 0.03 mm and 0.02° each pass alone, together they are **${fmt(100 * MIX.use, 0)} %**.`),
      L(`Колело, изместено с 0,15 mm (${fmt(100 * OFF.use, 0)} %), гони отпечатъка към ръба на влизане: маслото не влиза, филмът се къса и бронзът се изкъртва __още при разработването__.`, `A wheel shifted by 0.15 mm (${fmt(100 * OFF.use, 0)} %) drives the print to the entering edge: the oil cannot get in, the film breaks and the bronze spalls __already in running in__.`),
    ],
    annotations: {
      caption: L('фиг. 9 – колелото се измества по оста си; отпечатъкът по зъба', 'fig. 9 – the wheel shifts along its axis; the print on the tooth'),
      formulaNote: L('Δz – изместване на колелото, Δa – грешка на междуосието, ΔΣ – ъгъл между осите ≠ 90°', 'Δz – shift of the wheel, Δa – error of the centre distance, ΔΣ – shaft angle off 90°'),
      warning: L(`Отдушникът отива **най-отгоре** за положението на редуктора, а транспортната тапа се маха: при ${fmt(D0.oil, 0)} °C въздухът вътре натиска уплътненията с ${fmt(RIGHT.pressureKPa, 0)} kPa.`, `The breather goes **at the top** for the position the gearbox stands in, and the transport plug comes out: at ${fmt(D0.oil, 0)} °C the air inside presses on the seals with ${fmt(RIGHT.pressureKPa, 0)} kPa.`),
    },
    formula: 'Δz / Δz_max + Δa / Δa_max + ΔΣ / ΔΣ_max ≤ 1',
    illustration: printFig,
  },
  {
    id: 'end-play',
    title: L('Осовата хлабина на червяка', 'The end play of the worm'),
    sentences: [
      L(`Двата конусни лагера на червяка поемат осовата сила – всеки в своята посока. Между тях се оставя ==малка осова хлабина==: ${fmt(PLAY.min, 2)}–${fmt(PLAY.max, 2)} mm (оценка).`, `The two tapered bearings of the worm take the axial force – each one way. Between them a ==small end play== is left: ${fmt(PLAY.min, 2)}–${fmt(PLAY.max, 2)} mm (estimated).`),
      L('Мери се с **индикаторен часовник** (0,01 mm) на края на червяка: червякът се натиска силно навън, после навътре, а колелото се завърта леко насам-натам, за да освободи зъбите. Ходът на стрелката е хлабината.', 'It is measured with a **dial indicator** (0.01 mm) on the end of the worm: the worm is pushed hard outwards, then inwards, the wheel turned slightly each way to free the teeth. The travel of the needle is the play.'),
      L('Без хлабина: при работа валът и вътрешните пръстени се затоплят повече от корпуса и растат – нулата става **натяг** и лагерите прегряват. Под капака откъм вентилатора се слага подложка 0,05 mm.', 'No play: running, the shaft and the inner rings get warmer than the housing and grow – zero becomes a **preload** and the bearings overheat. A shim of 0.05 mm goes under the cap at the fan end.'),
      L(`Твърде много: при всяка смяна на посоката червякът минава хлабината и удря лагера, а изходът се завърта __без да е задвижен__ – ${fmt(deadDeg(LOOSE), 2)}° при ${fmt(LOOSE, 2)} mm срещу ${fmt(deadDeg(0.03), 3)}° при 0,03 mm.`, `Too much: at every reversal the worm travels through the play and knocks the bearing, and the output turns __without being driven__ – ${fmt(deadDeg(LOOSE), 2)}° with ${fmt(LOOSE, 2)} mm against ${fmt(deadDeg(0.03), 3)}° with 0.03 mm.`),
    ],
    annotations: {
      caption: L('фиг. 10 – индикаторът на края на червяка: годен, без хлабина, хлабав', 'fig. 10 – the dial indicator on the end of the worm: right, no play, loose'),
      formulaNote: L(`s – осова хлабина, r₂ = ${fmt(R2, 0)} mm – делителен радиус на колелото`, `s – end play, r₂ = ${fmt(R2, 0)} mm – reference radius of the wheel`),
      sticky: L('Хлабината се мери **отново след затягането** на болтовете на капака – уплътнението сяда.', 'The play is measured **again after the cap bolts are tightened** – the gasket settles.'),
    },
    formula: 'Δφ₂ = s / r₂',
    illustration: endPlayFig,
  },
  {
    id: 'overload',
    title: L('Кое поддава първо', 'What gives way first'),
    sentences: [
      L(`Задвижваната машина се заклинва и моментът на изходящия вал расте. Червякът вижда само T₂ / (i·η) от него – ==всичко след зацепването носи целия момент==. Номиналният е T₂ = ${fmt(D0.T2, 0)} N·m.`, `The driven machine jams and the torque on the output shaft grows. The worm sees only T₂ / (i·η) of it – ==everything after the mesh carries the whole torque==. The nominal is T₂ = ${fmt(D0.T2, 0)} N·m.`),
      L(`Пръв се смачква **каналът в нормализираната главина** – при ${fmt(FT.hubKeyway, 0)} N·m (${k2(FT.hubKeyway)}·T₂), малко преди двигателят да спре при ${fmt(BREAKDOWN, 1)}·T₂ = ${fmt(FT.motor, 0)} N·m.`, `First **the keyway in the normalised hub** crushes – at ${fmt(FT.hubKeyway, 0)} N·m (${k2(FT.hubKeyway)}·T₂), just before the motor stalls at ${fmt(BREAKDOWN, 1)}·T₂ = ${fmt(FT.motor, 0)} N·m.`),
      L(`При рязко заклинване инерцията на ротора продължава, умножена по i = ${PAIR.i}: поддават шпонката и бронзовите зъби (${k2(FT.teethYield)}·T₂), зъбите се чупят при ${k2(FT.teethBreak)}·T₂. Валът се усуква последен – при ${k2(FT.shaft)}·T₂.`, `In a sudden jam the inertia of the rotor goes on, multiplied by i = ${PAIR.i}: the key and the bronze teeth give way (${k2(FT.teethYield)}·T₂), the teeth break at ${k2(FT.teethBreak)}·T₂. The shaft twists last – at ${k2(FT.shaft)}·T₂.`),
      L('Затова на изхода на транспортьор се слага __фрикционен ограничител на момента__, настроен под първия отказ.', 'That is why the output of a conveyor gets __a friction torque limiter__, set below the first failure.'),
    ],
    annotations: {
      caption: L('фиг. 11 – синьо: спира да работи, оранжево: провлачва се, червено: чупи се', 'fig. 11 – blue: stops working, orange: yields, red: breaks'),
      formulaNote: L('всички моменти са на изходящия вал; σ_lim – границата на смачкване на по-мекия материал', 'all torques on the output shaft; σ_lim – the crushing limit of the softer material'),
      warning: L('Спирането на двигателя **не пази** редуктора: каналът в главината поддава преди него.', 'The stall of the motor **does not protect** the gearbox: the keyway in the hub gives way before it.'),
    },
    formula: 'T = σ_lim · d · (h − t₁) · l_w / 2',
    illustration: overloadPage,
  },
  {
    id: 'lives',
    title: L('Какво определя живота', 'What sets the life'),
    sentences: [
      L(`В червячния редуктор стоманата рядко се уморява: валът на колелото при канала на главината има S = ${fmt(LIFE.shaft.S, 0)} при нужни ${fmt(S_REQUIRED, 1)}. Валовете са дебели заради огъването.`, `In a worm gearbox the steel seldom tires: the wheel shaft at the hub keyway has S = ${fmt(LIFE.shaft.S, 0)} against the ${fmt(S_REQUIRED, 1)} needed. The shafts are thick for their deflection.`),
      L(`**Бронзът** получава ямки: животът расте с шестата степен на запаса. При ${fmt(POWER_KW, 1)} kW – ${fmt(sig3(LIFE.pitting), 0)} h, при половин товар – ${fmt(sig3(HALF.pitting), 0)} h, при 9 kW – само ${fmt(sig3(NINE.pitting), 0)} h.`, `**The bronze** pits: its life grows with the sixth power of the margin. At ${fmt(POWER_KW, 1)} kW – ${fmt(sig3(LIFE.pitting), 0)} h, at half load – ${fmt(sig3(HALF.pitting), 0)} h, at 9 kW – only ${fmt(sig3(NINE.pitting), 0)} h.`),
      L(`**Маслото** старее с топлината: около ${fmt(OIL_LIFE.hours, 0)} h при ${OIL_LIFE.at} °C и наполовина за всеки ${OIL_LIFE.halving} K повече (оценка). С вентилатора – ${fmt(D0.oil, 0)} °C и ${fmt(sig3(LIFE.oil), 0)} h; ==без него – ${fmt(STILL_LIFE.dd.oil, 0)} °C и само ${fmt(sig3(STILL_LIFE.oil), 0)} h==.`, `**The oil** ages with the heat: about ${fmt(OIL_LIFE.hours, 0)} h at ${OIL_LIFE.at} °C and half as long for every ${OIL_LIFE.halving} K more (estimated). With the fan – ${fmt(D0.oil, 0)} °C and ${fmt(sig3(LIFE.oil), 0)} h; ==without it – ${fmt(STILL_LIFE.dd.oil, 0)} °C and only ${fmt(sig3(STILL_LIFE.oil), 0)} h==.`),
      L(`Първи свършват **лагерите на червяка**: ${fmt(sig3(LIFE.worm), 0)} h при нужни ${fmt(L10H_REQUIRED, 0)} h – осовата сила е голяма. Маслото се сменя, а редукторът свършва с лагерите или с бронза.`, `The first to end are **the worm bearings**: ${fmt(sig3(LIFE.worm), 0)} h against the ${fmt(L10H_REQUIRED, 0)} h needed – the axial force is large. The oil is changed, but the gearbox ends with its bearings or its bronze.`),
    ],
    annotations: {
      caption: L('фиг. 12 – животът според мощността: бронзът, маслото и лагерите', 'fig. 12 – the life against the power: the bronze, the oil and the bearings'),
      formulaNote: L(`L_h – часове до ямките по DIN 3996; ${fmt(LIFE_H, 0)} h – при σ_H = σ_HG`, `L_h – hours to pitting after DIN 3996; ${fmt(LIFE_H, 0)} h – at σ_H = σ_HG`),
      sticky: L('Първата смяна на маслото е **след разработването**: с него излиза бронзовият прах.', 'The first oil change is **after running in**: the bronze dust goes out with it.'),
    },
    formula: 'L_h = 25 000 · (σ_Hlim · Z_v · Z_s / σ_H)⁶',
    illustration: livesFig,
  },
];

