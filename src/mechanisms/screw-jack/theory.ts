/**
 * Notebook pages of the screw jack: the thread as a wedge and its lead angle, the torque of the thread and of the
 * collar and the hand on the lever, self-locking and the efficiency, the flank pressure of the bronze nut, the
 * stress in the screw and the lever, and the screw as a column. The figures (theoryFigs.ts) are drawn with the jack
 * itself; every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { fmt } from '../../i18n';
import { ARM, BRG_51105, CAP, CFG0, D0, LEVER, LEVER_STEEL, LOAD, LIFT, MU_COLLAR, NUT_Z, P_NUT, SCREW_STEEL, SK_REQUIRED, TETMAJER_LINE, THREAD, screwJack } from './params';
import { bucklingFig, lockingFig, nutFig, strengthFig, torqueFig, wedgeFig } from './theoryFigs';

const L = (bg: string, en: string): LText => ({ bg, en });
const pct = (x: number): string => fmt(100 * x, 1);
const TAU = Math.PI * 2;
const kN = LOAD / 1000;
const TWO = screwJack({ ...CFG0, starts: 2 });
const BRG = screwJack({ ...CFG0, collar: 'bearing' });

export const theory: TheoryPage[] = [
  {
    id: 'wedge',
    title: L('Резбата е клин', 'A thread is a wedge'),
    sentences: [
      L(`Една навивка, разгъната на хартия, е наклонена равнина: дълга π·d₂ = ${fmt(Math.PI * THREAD.d2, 1)} mm и висока колкото стъпката P = ${THREAD.P} mm.`, `One turn of the thread, rolled out on paper, is an incline: π·d₂ = ${fmt(Math.PI * THREAD.d2, 1)} mm long and as high as the pitch P = ${THREAD.P} mm.`),
      L(`Ъгълът ѝ е **ъгълът на подема** φ: tan φ = P / (π·d₂), тук φ = ==${fmt(D0.phi, 2)}°==. Толкова полегат клин дава огромна сила с малко усилие.`, `Its angle is the **lead angle** φ: tan φ = P / (π·d₂), here φ = ==${fmt(D0.phi, 2)}°==. So flat a wedge gives a huge force for a small effort.`),
      L(`Ръката минава 2π·${ARM} = ${fmt((TAU * ARM) / 1000, 2)} m на оборот, а товарът се качва ${THREAD.P} mm – ${fmt((TAU * ARM) / THREAD.P, 0)} пъти по-малко. Без триене това би било и отношението на силите.`, `The hand goes 2π·${ARM} = ${fmt((TAU * ARM) / 1000, 2)} m a turn while the load climbs ${THREAD.P} mm – ${fmt((TAU * ARM) / THREAD.P, 0)} times less. Without friction that would also be the ratio of the forces.`),
      L(`За целия ход ${LIFT} mm лостът се завърта __${fmt(D0.turns, 0)} пъти__.`, `For the whole lift of ${LIFT} mm the lever goes round __${fmt(D0.turns, 0)} times__.`),
    ],
    annotations: {
      caption: L('фиг. 1 – лостът обикаля, капачката се качва по 6 mm на оборот', 'fig. 1 – the lever goes round, the cap climbs 6 mm a turn'),
      formulaNote: L(`Tr ${THREAD.d}×${THREAD.P}: d₂ = ${THREAD.d2} mm, ход P_h = n·P (n – заходи)`, `Tr ${THREAD.d}×${THREAD.P}: d₂ = ${THREAD.d2} mm, lead P_h = n·P (n – starts)`),
      sticky: L('Трапецовидната резба (30°) носи товар в една посока по-добре от метричната (60°): фланкът е почти перпендикулярен на оста и триенето е по-малко.', 'A trapezoidal thread (30°) carries a load one way better than a metric one (60°): its flank is nearly square to the axis and the friction is lower.'),
    },
    formula: 'tan φ = P<sub>h</sub> / (π·d<sub>2</sub>)',
    illustration: wedgeFig,
  },
  {
    id: 'torque',
    title: L('Момент и ръка', 'Torque and the hand'),
    sentences: [
      L(`Триенето по фланковете добавя към φ **ъгъла на триене** ρ′ = atan(μ / cos 15°) = ${fmt(D0.rho, 2)}° при μ = ${CFG0.muThread}. Моментът в резбата е T_р = F·d₂/2·tan(φ + ρ′) = ${fmt(D0.thread.raise, 1)} N·m.`, `The friction on the flanks adds the **friction angle** ρ′ = atan(μ / cos 15°) = ${fmt(D0.rho, 2)}° at μ = ${CFG0.muThread} to φ. The torque in the thread is T_t = F·d₂/2·tan(φ + ρ′) = ${fmt(D0.thread.raise, 1)} N·m.`),
      L(`Капачката не се върти с винта: главата се търка под нея. Пръстенът ø${2 * CAP.ringR}/ø${fmt(2 * CAP.boreR, 1)} с μ = ${MU_COLLAR} иска още T_п = ${fmt(D0.Tcollar, 1)} N·m – ==почти колкото резбата==.`, `The cap does not turn with the screw: the head rubs under it. The ø${2 * CAP.ringR}/ø${fmt(2 * CAP.boreR, 1)} ring at μ = ${MU_COLLAR} asks another T_c = ${fmt(D0.Tcollar, 1)} N·m – ==almost as much as the thread==.`),
      L(`Общо ${fmt(D0.Traise, 1)} N·m. На ${ARM} mm ръката бута с **${fmt(D0.hand, 0)} N** – колкото човек може да държи известно време.`, `${fmt(D0.Traise, 1)} N·m in all. At ${ARM} mm the hand pushes with **${fmt(D0.hand, 0)} N** – what a man can keep up for a while.`),
      L(`Аксиален лагер ${BRG_51105.code} под капачката маха почти целия T_п: ръката пада на __${fmt(BRG.hand, 0)} N__.`, `A ${BRG_51105.code} thrust bearing under the cap removes nearly all of T_c: the hand drops to __${fmt(BRG.hand, 0)} N__.`),
    ],
    annotations: {
      caption: L('фиг. 2 – товарът отгоре, ръката на края на лоста и двата момента', 'fig. 2 – the load on top, the hand at the end of the lever and the two torques'),
      formulaNote: L('r_μ = (D³ − d³) / (3·(D² − d²)) – средният радиус на триене на пръстена', 'r_μ = (D³ − d³) / (3·(D² − d²)) – the mean friction radius of the ring'),
      warning: L(`Тръба върху лоста удвоява рамото – и силата на винта: крикът вдига много над ${kN} kN, а винтът се изкълчва.`, `A pipe over the lever doubles the arm – and the force in the screw: the jack lifts far above ${kN} kN and the screw buckles.`),
    },
    formula: 'T = F·d<sub>2</sub>/2·tan(φ + ρ′) + μ<sub>c</sub>·F·r<sub>μ</sub>',
    illustration: torqueFig,
  },
  {
    id: 'locking',
    title: L('Самоспиране', 'Self-locking'),
    sentences: [
      L(`Надолу товарът сам бута по клина. Ако φ < ρ′, триенето е по-силно от него и винтът ==стои== без ръка: крикът е **самоспиращ**.`, `Downwards the load pushes along the wedge by itself. If φ < ρ′ the friction is stronger and the screw ==stays put== with no hand on it: the jack is **self-locking**.`),
      L(`КПД на резбата η = tan φ / tan(φ + ρ′) = ${pct(D0.eff.eta)} %, на целия крик с пръстена – ${pct(D0.eta)} %. Самоспиращата резба винаги има η < 50 %.`, `The efficiency of the thread η = tan φ / tan(φ + ρ′) = ${pct(D0.eff.eta)} %, of the whole jack with its collar ${pct(D0.eta)} %. A self-locking thread always has η < 50 %.`),
      L(`Резба с два захода има двоен ход: φ = ${fmt(TWO.phi, 2)}° > ρ′, η = ${pct(TWO.eff.eta)} %. Тя вдига два пъти по-бързо, но пусната – __слиза сама__.`, `A thread of two starts has twice the lead: φ = ${fmt(TWO.phi, 2)}° > ρ′, η = ${pct(TWO.eff.eta)} %. It lifts twice as fast but, let go, it __runs down by itself__.`),
      L('Разчита се на самоспирането само без удари и вибрации: те намаляват триенето за миг и винтът „пълзи“ надолу.', 'Self-locking is relied on only without knocks and vibration: they cut the friction for a moment and the screw creeps down.'),
    ],
    annotations: {
      caption: L('фиг. 3 – η според φ; една резба спира, двуходовата не', 'fig. 3 – η against φ; one thread holds, the two-start one does not'),
      formulaNote: L(`спуска се с T = F·d₂/2·tan(ρ′ − φ) = ${fmt(D0.thread.lower, 1)} N·m (+ пръстена)`, `lowering takes T = F·d₂/2·tan(ρ′ − φ) = ${fmt(D0.thread.lower, 1)} N·m (+ the collar)`),
      sticky: L('Сферичните винтове (с търкалящи се топки) имат η ≈ 90 % и никога не спират сами – затова машините с тях имат спирачка.', 'Ball screws (with rolling balls) reach η ≈ 90 % and never hold by themselves – that is why machines with them have a brake.'),
    },
    formula: 'η = tan φ / tan(φ + ρ′),  φ < ρ′',
    illustration: lockingFig,
  },
  {
    id: 'nut',
    title: L('Гайката', 'The nut'),
    sentences: [
      L(`Товарът минава от винта в гайката по фланковете на всички ${NUT_Z} навивки. Средното налягане по тях е p = F / (z·π·d₂·H₁) = ==${fmt(D0.pNut, 1)} MPa==.`, `The load goes from the screw into the nut over the flanks of all ${NUT_Z} threads. The mean pressure on them is p = F / (z·π·d₂·H₁) = ==${fmt(D0.pNut, 1)} MPa==.`),
      L(`При бавно, рядко движение бронзът по стомана търпи до ${P_NUT} MPa. Затова са нужни поне ${D0.zNeeded} навивки – гайката е висока ${NUT_Z}·${THREAD.P} = ${NUT_Z * THREAD.P} mm.`, `For slow, occasional motion bronze on steel takes up to ${P_NUT} MPa. So at least ${D0.zNeeded} threads are needed – the nut is ${NUT_Z}·${THREAD.P} = ${NUT_Z * THREAD.P} mm high.`),
      L('Не якостта, а **износването** определя гайката: при по-голямо налягане маслото се изстисква и бронзът се трие.', 'Not strength but **wear** decides the nut: at a higher pressure the grease is squeezed out and the bronze wears away.'),
      L('Гайката е от бронз нарочно: тя се износва, а не винтът, и се сменя евтино. Пресована е в корпуса и застопорена с винт.', 'The nut is bronze on purpose: it wears, not the screw, and it is cheap to replace. It is pressed into the body and locked by a grub screw.'),
    ],
    annotations: {
      caption: L('фиг. 4 – разрез: всяка навивка предава част от товара', 'fig. 4 – section: every thread passes on a share of the load'),
      formulaNote: L(`H₁ = P/2 = ${THREAD.H1} mm – височината на допиране на фланковете`, `H₁ = P/2 = ${THREAD.H1} mm – the height over which the flanks touch`),
      sticky: L('В действителност първите навивки откъм товара носят повече; формулата смята със средно налягане – затова допустимото е ниско.', 'In reality the first threads on the load side carry more; the formula uses the mean pressure – that is why the allowed value is low.'),
    },
    formula: 'p = F / (z·π·d<sub>2</sub>·H<sub>1</sub>)',
    illustration: nutFig,
  },
  {
    id: 'strength',
    title: L('Якост на винта и лоста', 'Strength of the screw and the lever'),
    sentences: [
      L(`Над гайката винтът е натиснат: σ = F / A₃ = ${fmt(D0.sigma, 1)} MPa в сечението на дъното на резбата (d₃ = ${THREAD.d3} mm).`, `Above the nut the screw is compressed: σ = F / A₃ = ${fmt(D0.sigma, 1)} MPa in the section at the root of the thread (d₃ = ${THREAD.d3} mm).`),
      L(`Моментът на резбата го усуква: τ = 16·T_р / (π·d₃³) = ${fmt(D0.tau, 1)} MPa. Моментът на пръстена не минава през винта – той отива от лоста направо в капачката.`, `The torque of the thread twists it: τ = 16·T_t / (π·d₃³) = ${fmt(D0.tau, 1)} MPa. The collar torque does not pass through the screw – it goes from the lever straight into the cap.`),
      L(`Заедно σv = √(σ² + 3τ²) = ${fmt(D0.sigmaV, 1)} MPa срещу Re = ${SCREW_STEEL.Re} MPa: сигурност ==${fmt(D0.S, 1)}==.`, `Together σv = √(σ² + 3τ²) = ${fmt(D0.sigmaV, 1)} MPa against Re = ${SCREW_STEEL.Re} MPa: a safety of ==${fmt(D0.S, 1)}==.`),
      L(`Лостът ø${2 * LEVER.r} се огъва при главата: σ = ${fmt(D0.sigmaLever, 0)} MPa, сигурност __${fmt(D0.Slever, 2)}__ при Re ${LEVER_STEEL.Re}. Той е най-слабото място – нарочно: огъва се видимо, преди да пострада винтът.`, `The ø${2 * LEVER.r} lever is bent at the head: σ = ${fmt(D0.sigmaLever, 0)} MPa, a safety of __${fmt(D0.Slever, 2)}__ at Re ${LEVER_STEEL.Re}. It is the weakest link – on purpose: it bends where you can see it before the screw is harmed.`),
    ],
    annotations: {
      caption: L('фиг. 5 – напрежения при пълен ход (цвят: σ / Re на лоста)', 'fig. 5 – stresses at full lift (colour: σ / Re of the lever)'),
      formulaNote: L('σv – по хипотезата на най-голямата енергия на изменение на формата (фон Мизес)', 'σv – by the distortion energy hypothesis (von Mises)'),
      sticky: L('Под гайката винтът не носи нищо: товарът вече е минал в корпуса. Затова краят му е само за ограничителната шайба.', 'Below the nut the screw carries nothing: the load has already gone into the body. So its end only holds the stop washer.'),
    },
    formula: 'σ<sub>v</sub> = √(σ² + 3τ²),  σ = F / A<sub>3</sub>,  τ = 16·T / (π·d<sub>3</sub>³)',
    illustration: strengthFig,
  },
  {
    id: 'buckling',
    title: L('Винтът като колона', 'The screw as a column'),
    sentences: [
      L('Натиснат дълъг тънък прът може да се ==изкълчи== встрани много преди да се смачка. Решава **стройността** λ = L_k / i, i = d₃/4.', 'A long slender bar under compression can ==buckle== sideways long before it is crushed. What decides is the **slenderness** λ = L_k / i, i = d₃/4.'),
      L(`Винтът е запънат в гайката и свободен при капачката: L_k = 2·L. При пълен ход L = ${fmt(D0.free, 0)} mm и λ = ${fmt(D0.column.lambda, 1)}.`, `The screw is held in the nut and free at the cap: L_k = 2·L. At full lift L = ${fmt(D0.free, 0)} mm and λ = ${fmt(D0.column.lambda, 1)}.`),
      L(`Между λ₀ = ${TETMAJER_LINE.lambda0} и λ_p = ${TETMAJER_LINE.lambdaP} важи правата на Тетмайер σ_k = ${TETMAJER_LINE.a} − ${TETMAJER_LINE.b}·λ = ${fmt(D0.column.sigmaK, 0)} MPa; над λ_p – хиперболата на Ойлер π²E/λ².`, `Between λ₀ = ${TETMAJER_LINE.lambda0} and λ_p = ${TETMAJER_LINE.lambdaP} the Tetmajer line holds, σ_k = ${TETMAJER_LINE.a} − ${TETMAJER_LINE.b}·λ = ${fmt(D0.column.sigmaK, 0)} MPa; above λ_p – Euler’s hyperbola π²E/λ².`),
      L(`Сигурност σ_k / σ = ==${fmt(D0.Sk, 2)}== ≥ ${SK_REQUIRED}: голяма, защото товарът на крика рядко е точно по оста.`, `Safety σ_k / σ = ==${fmt(D0.Sk, 2)}== ≥ ${SK_REQUIRED}: large, because the load on a jack is seldom exactly on the axis.`),
    ],
    annotations: {
      caption: L('фиг. 6 – докато винтът се качва, λ расте и σ_k пада', 'fig. 6 – as the screw climbs, λ grows and σ_k falls'),
      formulaNote: L(`E = 210 000 MPa; правата на Тетмайер е за E335, взета за C45 (ориентировъчно)`, `E = 210 000 MPa; the Tetmajer line is that of E335, used for C45 (estimated)`),
      warning: L('Крик, вдигнат докрай и натоварен накриво, е най-близо до изкълчване – не се работи под товар, държан само от крика.', 'A jack wound right up and loaded off centre is closest to buckling – never work under a load held by the jack alone.'),
    },
    formula: 'λ = 4·L<sub>k</sub> / d<sub>3</sub>,  σ<sub>k</sub> = a − b·λ,  σ<sub>k</sub> = π²E / λ²',
    illustration: bucklingFig,
  },
];
