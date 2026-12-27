/**
 * Notebook pages of the relief valve: the two forces on the poppet, the rate of the spring and its F–s line up to the
 * solid length, the shear stress in the wire, the setting with the adjusting screw, buckling and the seating of the
 * ends, and the p–Q characteristic of the valve. The figures (theoryFigs.ts) are drawn with the valve itself; every
 * number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { AREA, BAR, E_WIRE, G_WIRE, RANGE_BAR, SCREW, SEAT, SPRING, V0, WIRE } from './params';
import { balanceFig, buckleFig, characteristicFig, rateFig, settingFig, stressFig } from './theoryFigs';

const L = (bg: string, en: string): LText => ({ bg, en });
const bar = (p: number): number => p / BAR;
const pct = (x: number): string => fmt(100 * x, 1);

export const theory: TheoryPage[] = [
  {
    id: 'balance',
    title: L('Две сили на конуса', 'Two forces on the poppet'),
    sentences: [
      L(`Отдолу маслото натиска площта на седлото: F = p·A. При седло ø${SEAT.d} площта е A = ${fmt(AREA, 1)} mm².`, `From below the oil pushes on the area of the seat: F = p·A. With a ø${SEAT.d} seat the area is A = ${fmt(AREA, 1)} mm².`),
      L(`Отгоре натиска пружината с F₁ = ${fmt(V0.F1, 0)} N. Докато p·A < F₁, конусът стои на седлото – клапанът е ==затворен==.`, `From above the spring pushes with F₁ = ${fmt(V0.F1, 0)} N. While p·A < F₁ the poppet stays on its seat – the valve is ==shut==.`),
      L(`При p = F₁ / A = ${V0.cfg.setBar} bar двете сили се изравняват – това е **настройката**. Над нея конусът се вдига и маслото минава към резервоара.`, `At p = F₁ / A = ${V0.cfg.setBar} bar the two forces are equal – that is the **setting**. Above it the poppet lifts and the oil goes to the tank.`),
      L(`За да мине целият дебит ${V0.cfg.flow} l/min, конусът се вдига само с __${fmt(V0.lift, 2)} mm__.`, `To pass the whole flow of ${V0.cfg.flow} L/min the poppet lifts only __${fmt(V0.lift, 2)} mm__.`),
    ],
    annotations: {
      caption: L('фиг. 1 – налягането расте, клапанът отваря (ходът е преувеличен)', 'fig. 1 – the pressure builds, the valve opens (the lift is exaggerated)'),
      formulaNote: L('1 bar = 0,1 MPa = 0,1 N/mm²', '1 bar = 0.1 MPa = 0.1 N/mm²'),
      sticky: L('Предпазният клапан пази помпата, маркучите и цилиндрите от налягане над настройката.', 'The relief valve guards the pump, the hoses and the cylinders from any pressure above the setting.'),
    },
    formula: 'p<sub>set</sub> = F<sub>1</sub> / A,  A = π·d<sub>s</sub>² / 4',
    illustration: balanceFig,
  },
  {
    id: 'rate',
    title: L('Коравина на пружината', 'Rate of the spring'),
    sentences: [
      L(`Пружината е навита тел: при натиск телта се ==усуква==. Затова в коравината влиза модулът на хлъзгане G = ${fmt(G_WIRE, 0)} MPa.`, `A spring is coiled wire: under load the wire is ==twisted==. That is why the shear modulus G = ${fmt(G_WIRE, 0)} MPa is in the rate.`),
      L(`R = G·d⁴ / (8·D³·n) = ${fmt(V0.R, 1)} N/mm: всеки милиметър сгъстяване добавя ${fmt(V0.R, 1)} N.`, `R = G·d⁴ / (8·D³·n) = ${fmt(V0.R, 1)} N/mm: every millimetre of squeeze adds ${fmt(V0.R, 1)} N.`),
      L('**d** е на четвърта степен: тел ø4,5 вместо ø4 дава 1,6 пъти по-корава пружина. **D** е на трета: по-широката пружина е по-мека.', '**d** is to the fourth power: ø4.5 wire instead of ø4 gives a spring 1.6 times stiffer. **D** is cubed: a wider spring is softer.'),
      L(`За F₁ пружината се сгъстява с s₁ = F₁ / R = ${fmt(V0.s1, 1)} mm: от L₀ = ${SPRING.L0} до L₁ = ${fmt(V0.L1, 1)} mm.`, `For F₁ the spring is squeezed s₁ = F₁ / R = ${fmt(V0.s1, 1)} mm: from L₀ = ${SPRING.L0} to L₁ = ${fmt(V0.L1, 1)} mm.`),
    ],
    annotations: {
      caption: L('фиг. 2 – правата F(s) до блоковата дължина', 'fig. 2 – the F(s) line up to the solid length'),
      formulaNote: L(`n = ${SPRING.nActive} – само работните навивки, без двете крайни`, `n = ${SPRING.nActive} – the active coils only, not the two end coils`),
      warning: L(`Между навивките трябва да остане сума от хлабини Sa ≥ ${fmt(V0.Sa, 2)} mm: под L = Lc + Sa коравината **расте**.`, `A sum of gaps Sa ≥ ${fmt(V0.Sa, 2)} mm must stay between the coils: below L = Lc + Sa the rate **climbs**.`),
    },
    formula: 'R = G·d<sup>4</sup> / (8·D<sup>3</sup>·n),  F = R·s',
    illustration: rateFig,
  },
  {
    id: 'stress',
    title: L('Напрежение в телта', 'Stress in the wire'),
    sentences: [
      L('Силата F на рамо D/2 усуква телта с момент T = F·D/2. Тангенциалното напрежение на повърхността е τ = 8·F·D / (π·d³).', 'The force F on a lever of D/2 twists the wire with a torque T = F·D/2. The shear stress at its surface is τ = 8·F·D / (π·d³).'),
      L(`Отвътре на навивката телта е по-къса и огъната – там напрежението е ==най-голямо==. Коефициентът на Бергщрасер k = (w + 0,5) / (w − 0,75) = ${fmt(V0.k, 3)} го отчита.`, `On the inside of the coil the wire is shorter and curved – the stress is ==highest== there. The Bergsträsser factor k = (w + 0.5) / (w − 0.75) = ${fmt(V0.k, 3)} accounts for it.`),
      L(`При настройката τ₁ = ${fmt(V0.tau1, 0)} MPa, а върхът τ₁k = ${fmt(V0.tau1k, 0)} MPa. Тел ${WIRE.grade} ø${WIRE.d} има Rm ≥ ${WIRE.Rm} MPa и статично допуска 0,5·Rm = ${fmt(V0.allow, 0)} MPa.`, `At the setting τ₁ = ${fmt(V0.tau1, 0)} MPa, with the peak τ₁k = ${fmt(V0.tau1k, 0)} MPa. ${WIRE.grade} wire ø${WIRE.d} has Rm ≥ ${WIRE.Rm} MPa and takes 0.5·Rm = ${fmt(V0.allow, 0)} MPa static.`),
      L(`Дори на блок τc = ${fmt(V0.tauC, 0)} MPa < ${fmt(V0.allow, 0)} MPa: пружината е **блокоустойчива** – не „сяда“, ако винтът се завие докрай.`, `Even solid τc = ${fmt(V0.tauC, 0)} MPa < ${fmt(V0.allow, 0)} MPa: the spring is **solid-safe** – it does not set if the screw is turned all the way in.`),
    ],
    annotations: {
      caption: L('фиг. 3 – напрежението расте към вътрешността на навивката', 'fig. 3 – the stress grows towards the inside of the coil'),
      formulaNote: L('статично – τ без k; при умора – τk с k (EN 13906-1)', 'static – τ without k; for fatigue – τk with k (EN 13906-1)'),
      sticky: L(`Rm пада с дебелината на телта: ø3,6 – ${1770} MPa, ø5 – ${1660} MPa (EN 10270-1, DH).`, `Rm falls with the size of the wire: ø3.6 – ${1770} MPa, ø5 – ${1660} MPa (EN 10270-1, DH).`),
    },
    formula: 'τ = 8·F·D / (π·d<sup>3</sup>),  τ<sub>k</sub> = k·τ,  k = (w + 0,5) / (w − 0,75)',
    illustration: stressFig,
  },
  {
    id: 'setting',
    title: L('Настройка с винта', 'Setting with the screw'),
    sentences: [
      L(`Винтът M${SCREW.d}×${fmt(SCREW.pitch, 1)} влиза с ${fmt(SCREW.pitch, 1)} mm на оборот. Пружината се сгъстява толкова, а силата ѝ расте с R·${fmt(SCREW.pitch, 1)} = ${fmt(V0.R * SCREW.pitch, 0)} N.`, `The M${SCREW.d}×${fmt(SCREW.pitch, 1)} screw goes in ${fmt(SCREW.pitch, 1)} mm a turn. The spring is squeezed as much and its force grows by R·${fmt(SCREW.pitch, 1)} = ${fmt(V0.R * SCREW.pitch, 0)} N.`),
      L(`Разделено на площта на седлото, всеки оборот вдига настройката с ==${fmt(V0.barPerTurn, 1)} bar==. От свободна пружина до ${V0.cfg.setBar} bar са ${fmt(V0.turns, 1)} оборота.`, `Divided by the area of the seat, every turn raises the setting by ==${fmt(V0.barPerTurn, 1)} bar==. From a free spring to ${V0.cfg.setBar} bar it takes ${fmt(V0.turns, 1)} turns.`),
      L(`Обхватът на капака е ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar. Над ${fmt(V0.pGapLimit, 0)} bar хлабините стават по-малки от Sa, а при ${fmt(bar(V0.pSolid), 0)} bar пружината е на блок.`, `The bonnet covers ${RANGE_BAR[0]}…${RANGE_BAR[1]} bar. Above ${fmt(V0.pGapLimit, 0)} bar the gaps get smaller than Sa, and at ${fmt(bar(V0.pSolid), 0)} bar the spring is solid.`),
      L('Настройва се **по манометър**, после контрагайката заключва винта.', 'The setting is made **by a gauge**, then the lock nut locks the screw.'),
    ],
    annotations: {
      caption: L('фиг. 4 – настройката расте с оборотите на винта', 'fig. 4 – the setting grows with the turns of the screw'),
      formulaNote: L('P_h – стъпка на резбата, N – обороти', 'P_h – pitch of the thread, N – turns'),
      warning: L('Винт, завит докрай, слага пружината на блок: клапанът **не може да отвори** напълно и вече не пази.', 'A screw turned all the way in puts the spring solid: the valve **cannot open** fully and no longer protects.'),
    },
    formula: 'Δp = R · P<sub>h</sub> · N / A',
    illustration: settingFig,
  },
  {
    id: 'buckling',
    title: L('Изкълчване', 'Buckling'),
    sentences: [
      L('Дълга тънка пружина под натиск може да се ==изкълчи== встрани като прът. Решава стройността L₀ / D и как са водени краищата.', 'A long slender spring under load can ==buckle== sideways like a strut. What decides is the slenderness L₀ / D and how the ends are held.'),
      L('EN 13906-1 дава коефициент ν: 0,5 – двата края водени и успоредни; 1 – двата края на сфера; 2 – единият край свободен.', 'EN 13906-1 gives a seating coefficient ν: 0.5 – both ends guided and square; 1 – both ends on balls; 2 – one end free.'),
      L(`Тук L₀ / D = ${fmt(SPRING.L0 / SPRING.D, 1)}. При ν = 0,5 пружината не се изкълчва изобщо; при ν = 1 – след s = ${fmt(V0.buckleBalls, 1)} mm; при ν = 2 – още при __${fmt(V0.buckleFree, 1)} mm__.`, `Here L₀ / D = ${fmt(SPRING.L0 / SPRING.D, 1)}. At ν = 0.5 the spring never buckles; at ν = 1 – after s = ${fmt(V0.buckleBalls, 1)} mm; at ν = 2 – already at __${fmt(V0.buckleFree, 1)} mm__.`),
      L('В клапана двата края стоят на шийки, а шайбата се води в отвора на капака: ν = 0,5 и пружината остава права.', 'In the valve both ends sit on spigots and the plate is guided in the bore of the bonnet: ν = 0.5 and the spring stays straight.'),
    ],
    annotations: {
      caption: L(`фиг. 5 – трите пружини се сгъстяват до s₁ = ${fmt(V0.s1, 1)} mm`, `fig. 5 – the three springs are squeezed to s₁ = ${fmt(V0.s1, 1)} mm`),
      formulaNote: L(`G / E = ${fmt(G_WIRE / E_WIRE, 3)} за пружинна стомана`, `G / E = ${fmt(G_WIRE / E_WIRE, 3)} for spring steel`),
      sticky: L('Пружина, която може да се изкълчи, се слага на дорник или в гилза – и се смазва, защото се търка.', 'A spring that could buckle is put on a mandrel or in a sleeve – and greased, because it rubs.'),
    },
    formula: 's<sub>K</sub> = L<sub>0</sub>·0,5/(1 − G/E)·[1 − √(1 − (1 − G/E)/(0,5 + G/E)·(π·D/(ν·L<sub>0</sub>))²)]',
    illustration: buckleFig,
  },
  {
    id: 'characteristic',
    title: L('Характеристика p–Q', 'The p–Q characteristic'),
    sentences: [
      L('Колкото повече масло минава, толкова повече се вдига конусът – и толкова повече се сгъстява пружината. Затова налягането леко ==расте== с дебита.', 'The more oil passes, the more the poppet lifts – and the more the spring is squeezed. So the pressure ==rises== a little with the flow.'),
      L(`Тук от ${V0.cfg.setBar} bar при отваряне до ${fmt(bar(V0.pFull), 2)} bar при ${V0.cfg.flow} l/min – само ${pct(V0.override)} %. По-корава пружина дава по-стръмна линия.`, `Here from ${V0.cfg.setBar} bar at opening to ${fmt(bar(V0.pFull), 2)} bar at ${V0.cfg.flow} L/min – only ${pct(V0.override)} %. A stiffer spring gives a steeper line.`),
      L(`Мощността на дебита през клапана става на топлина: P = p·Q = ${fmt(V0.heatKw, 1)} kW – маслото се грее, ако клапанът прелива дълго.`, `The power of the flow over the valve becomes heat: P = p·Q = ${fmt(V0.heatKw, 1)} kW – the oil warms up if the valve spills for long.`),
      L('Струята в процепа също дърпа конуса (сила на потока). Тук тя е пренебрегната: в истинския клапан наклонът е **по-голям**.', 'The jet in the gap pulls on the poppet too (the flow force). It is left out here: in a real valve the slope is **larger**.'),
    ],
    annotations: {
      caption: L('фиг. 6 – налягане пред клапана според дебита', 'fig. 6 – pressure before the valve against the flow'),
      formulaNote: L(`C_d = 0,7, ρ = 870 kg/m³, конус ${2 * SEAT.halfAngle}°`, `C_d = 0.7, ρ = 870 kg/m³, ${2 * SEAT.halfAngle}° cone`),
      sticky: L(`Собствена честота на пружината ≈ ${fmt(V0.surge, 0)} Hz: пулсациите на помпата трябва да са далеч от нея.`, `Natural frequency of the spring ≈ ${fmt(V0.surge, 0)} Hz: the pump’s pulsation must stay well away from it.`),
    },
    formula: 'Q = C<sub>d</sub>·π·d<sub>s</sub>·h·sin α·√(2Δp / ρ)',
    illustration: characteristicFig,
  },
];
