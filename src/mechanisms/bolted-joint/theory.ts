/**
 * Notebook pages of the bolted joint: the metric thread profile (turning, as on the bolt), the torque that gives the
 * preload (a graph for three friction values), the joint diagram under an external load and why the thread holds
 * by itself (the unrolled thread as an inclined plane). Every number comes from params.ts.
 */
import type { LText, TheoryPage } from '../../core/types';
import { leadAngle, threadFrictionAngle, tighteningTorqueVdi } from '../../core/engineering';
import { animated, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { fmt, lt } from '../../i18n';
import { plot, setLine } from '../common/plot';
import { BOLT, DKM, FA, MU, PHI, PRELOAD, THREAD, TORQUE, analyse, DEFAULT_CONFIG } from './params';
import { failureLoads } from './overload';
import { BOLT_K, BOLT_ND, boltCycle, threadLimit } from './fatigue';
import { wohlerLife } from '../../core/engineering';
import { ladderIllustration, wohlerIllustration } from '../common/studyPages';
import { cyclesText } from '../common/study';

const L = (bg: string, en: string): LText => ({ bg, en });
const INK = 'var(--text)';
const ACC = 'var(--accent)';
const BLUE = '#3c78c8';
const GREEN = '#2f9a58';
const kN = (n: number, d = 1): string => fmt(n / 1000, d);

// ------------------------------------------------------------------ 1. The metric thread

function threadPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'th', INK);
  const P = 64; // screen px per pitch (P = 1,5 mm drawn 43:1)
  const k = P / BOLT.pitch;
  const yMajor = 96;
  const depth = (5 / 8) * THREAD.H * k; // basic profile depth
  const yMinor = yMajor + depth;
  const yPitch = yMajor + (yMinor - yMajor) * (BOLT.d - THREAD.d2) / (BOLT.d - THREAD.D1);
  // Body of the bolt under the profile (hatched in the section).
  const clip = svg('clipPath', { id: 'th-clip' }, svg('defs', {}, root));
  svg('rect', { x: 30, y: 60, width: 340, height: 200 }, clip);
  const moving = svg('g', { 'clip-path': 'url(#th-clip)' }, root);
  const prof = svg('path', { fill: '#dfe8f1', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }, moving);
  const draw = (shift: number): void => {
    // One pitch: crest P/8, flank, root P/4, flank (60° flanks).
    let d = '';
    for (let i = -2; i < 8; i++) {
      const x = 30 + i * P - shift;
      const pts: [number, number][] = [
        [x, yMajor],
        [x + P / 8, yMajor],
        [x + P / 8 + (5 * P) / 16, yMinor],
        [x + P / 8 + (5 * P) / 16 + P / 4, yMinor],
        [x + P, yMajor],
      ];
      d += pts.map(([px, py], j) => `${i === -2 && j === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
    }
    d += 'L400 250L0 250Z';
    prof.setAttribute('d', d);
  };
  // Diameter lines and their names.
  const lineAt = (y: number, name: string, color: string, dash = ''): void => {
    svg('line', { x1: 30, y1: y, x2: 370, y2: y, stroke: color, 'stroke-width': 1.3, 'stroke-dasharray': dash }, root);
    label(root, 376, y + 4, name, { size: 13, anchor: 'start', color, weight: 700 });
  };
  lineAt(yMajor, 'd', ACC);
  lineAt(yPitch, 'd₂', BLUE, '6 4');
  lineAt(yMinor, 'd₁', GREEN);
  // Pitch between two crests and the flank angle.
  const x0 = 30 + P / 16 + P;
  svg('line', { x1: x0, y1: 62, x2: x0 + P, y2: 62, stroke: INK, 'stroke-width': 1.4, 'marker-start': 'url(#ah-th)', 'marker-end': 'url(#ah-th)' }, root);
  label(root, x0 + P / 2, 56, `P = ${fmt(BOLT.pitch, 1)} mm`, { size: 13, weight: 700 });
  label(root, 200, 284, lt(L('Профил на резбата M10 (ISO 68-1), ъгъл между страните 60°', 'Profile of the M10 thread (ISO 68-1), 60° between the flanks')), { size: 12, color: 'var(--text-dim)' });
  let shift = 0;
  return animated(root, (_t, dt) => {
    shift = (shift + dt * 18) % P;
    draw(shift);
  });
}

// ------------------------------------------------------------------ 2. Torque and preload

function torquePage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  const p = plot(root, { x: 52, y: 30, w: 300, h: 214, x0: 0, x1: 30, y0: 0, y1: 70 }, {
    xTicks: [0, 10, 20, 30],
    yTicks: [0, 20, 40, 60],
    xName: lt(L('Fv, kN', 'Fv, kN')),
    yName: lt(L('T, N·m', 'T, N·m')),
    id: 'tq',
  });
  const T = (F: number, mu: number): number => tighteningTorqueVdi(F * 1000, BOLT.pitch, THREAD.d2, mu, mu, DKM);
  const lines: [number, string][] = [
    [0.08, GREEN],
    [MU, BLUE],
    [0.16, ACC],
  ];
  for (const [mu, color] of lines) {
    p.line([[0, 0], [30, T(30, mu)]], color);
    p.text(30, T(30, mu), `μ = ${fmt(mu, 2)}`, { color, dx: -64, dy: mu === 0.16 ? -6 : 14, size: 12 });
  }
  // The design point: 70 % of the yield strength at μ = 0,12.
  const Fv = PRELOAD / 1000;
  p.line([[Fv, 0], [Fv, TORQUE], [0, TORQUE]], INK, { width: 1.2, dash: '4 4' });
  p.dot(Fv, TORQUE, BLUE, 5);
  p.text(Fv, TORQUE, `${fmt(TORQUE, 0)} N·m → ${kN(PRELOAD)} kN`, { dx: -150, dy: -10, size: 12, color: BLUE });
  const run = p.dot(0, 0, ACC, 4);
  return animated(root, (t) => {
    const F = (Math.sin(t * 0.9 - Math.PI / 2) * 0.5 + 0.5) * 30;
    run.setAttribute('cx', p.X(F).toFixed(1));
    run.setAttribute('cy', p.Y(T(F, 0.16)).toFixed(1));
  });
}

// ------------------------------------------------------------------ 3. Joint diagram

function diagramPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  // Drawn not to scale: the plates are about ten times stiffer than the bolt, which would make their line almost
  // vertical. Here the slopes are shown 3 : 1 so that every force can be seen.
  const p = plot(root, { x: 42, y: 30, w: 320, h: 220, x0: 0, x1: 100, y0: 0, y1: 40 }, {
    xTicks: [],
    yTicks: [],
    xName: lt(L('удължение / скъсяване', 'stretch / squeeze')),
    yName: lt(L('сила F', 'force F')),
    id: 'jd',
  });
  const Fv = 26; // kN, rounded for the sketch
  const xb = 60; // bolt stretch at the preload (sketch units)
  const cb = Fv / xb;
  const cp = 3 * cb;
  const xp = xb + Fv / cp;
  p.line([[0, 0], [xb, Fv], [88, 88 * cb]], BLUE); // bolt
  p.line([[xb, Fv], [xp, 0]], GREEN); // plates
  p.text(18, 14, lt(L('болт', 'bolt')), { color: BLUE, size: 13 });
  p.text(xp, 3, lt(L('плочи', 'plates')), { color: GREEN, size: 13, dx: 4 });
  p.line([[0, Fv], [xb, Fv]], INK, { width: 1, dash: '4 4' });
  p.text(0, Fv, 'Fv', { dx: 4, dy: -4, size: 13, color: INK });
  // Moving external load FA: it adds Φ·FA to the bolt and takes (1 − Φ)·FA off the plates.
  const phi = cb / (cb + cp);
  const g = p.g;
  const fsa = svg('line', { stroke: BLUE, 'stroke-width': 4 }, g);
  const fk = svg('line', { stroke: GREEN, 'stroke-width': 4 }, g);
  const fa = svg('line', { stroke: ACC, 'stroke-width': 4 }, g);
  const tFa = label(g, 0, 0, 'FA', { size: 13, color: ACC, weight: 700, anchor: 'start' });
  const tFk = label(g, 0, 0, 'FK', { size: 13, color: GREEN, weight: 700, anchor: 'start' });
  label(root, 200, 290, lt(L(`Схема, не в мащаб. За болта в модела Φ = ${fmt(PHI, 3)}: при FA = ${kN(FA, 0)} kN болтът получава само ${fmt(PHI * FA, 0)} N.`, `Sketch, not to scale. For the bolt of the model Φ = ${fmt(PHI, 3)}: with FA = ${kN(FA, 0)} kN the bolt only gets ${fmt(PHI * FA, 0)} N.`)), { size: 11, color: 'var(--text-dim)' });
  return animated(root, (t) => {
    const load = (Math.sin(t * 0.8 - Math.PI / 2) * 0.5 + 0.5) * 22;
    const dx = (phi * load) / cb; // extra stretch of the bolt
    const x = xb + dx;
    const top = Fv + phi * load;
    const bottom = top - load;
    setLine(fsa, p.X(x), p.Y(Fv), p.X(x), p.Y(top));
    setLine(fa, p.X(x) + 8, p.Y(bottom), p.X(x) + 8, p.Y(top));
    setLine(fk, p.X(x) - 8, p.Y(0), p.X(x) - 8, p.Y(Math.max(0, bottom)));
    tFa.setAttribute('x', (p.X(x) + 14).toFixed(1));
    tFa.setAttribute('y', p.Y((top + bottom) / 2).toFixed(1));
    tFk.setAttribute('x', (p.X(x) - 34).toFixed(1));
    tFk.setAttribute('y', p.Y(Math.max(0, bottom) / 2).toFixed(1));
  });
}

// ------------------------------------------------------------------ 4. Self-locking

function lockingPage(host: HTMLElement) {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'lk', ACC);
  const phi = leadAngle(BOLT.pitch, THREAD.d2);
  const rho = threadFrictionAngle(MU);
  // The unrolled thread: base π·d₂, height P (the angle is drawn three times larger to be seen).
  const x0 = 40;
  const y0 = 230;
  const base = 320;
  const draw = (deg: number, color: string, name: string, dash = ''): void => {
    const a = (deg * 3 * Math.PI) / 180;
    svg('line', { x1: x0, y1: y0, x2: x0 + base, y2: y0 - base * Math.tan(a), stroke: color, 'stroke-width': 2.6, 'stroke-dasharray': dash }, root);
    label(root, x0 + base + 4, y0 - base * Math.tan(a) + 4, name, { size: 13, anchor: 'start', color, weight: 700 });
  };
  svg('line', { x1: x0, y1: y0, x2: x0 + base, y2: y0, stroke: INK, 'stroke-width': 1.6 }, root);
  draw(phi, BLUE, `φ = ${fmt(phi, 1)}°`);
  draw(rho, ACC, `ρ′ = ${fmt(rho, 1)}°`, '7 5');
  label(root, x0 + base / 2, y0 + 20, lt(L('π·d₂ – една обиколка на резбата', 'π·d₂ – one turn of the thread')), { size: 12 });
  label(root, 200, 284, lt(L('Ъглите са начертани три пъти по-големи.', 'The angles are drawn three times larger.')), { size: 11, color: 'var(--text-dim)' });
  // A block (the nut) on the slope: it stays put while the load pushes down.
  const a = (phi * 3 * Math.PI) / 180;
  const block = svg('g', {}, root);
  svg('rect', { x: -20, y: -26, width: 40, height: 26, rx: 3, fill: '#c9d6e3', stroke: INK, 'stroke-width': 1.6 }, block);
  const push = svg('line', { x1: 0, y1: -70, x2: 0, y2: -32, stroke: ACC, 'stroke-width': 3, 'marker-end': 'url(#ah-lk)' }, block);
  label(block, 8, -54, 'F', { size: 14, color: ACC, weight: 700, anchor: 'start' });
  const px = x0 + 200;
  block.setAttribute('transform', `translate(${px} ${y0 - 200 * Math.tan(a)}) rotate(${(-a * 180) / Math.PI})`);
  return animated(root, (t) => {
    const k = 0.6 + 0.4 * Math.abs(Math.sin(t * 2));
    push.setAttribute('y1', String(-32 - 38 * k));
  });
}

// ------------------------------------------------------------------ Pages

// ------------------------------------------------------------------ 5–6. Overload and fatigue

const J = analyse(DEFAULT_CONFIG);
const FL = failureLoads(J);
/** The bolt of the model under FA, clamped, and the same bolt left loose (no preload). */
const CLAMPED = boltCycle(J, FA, J.preload);
const LOOSE = boltCycle(J, FA, 0);
const SIGMA_ASV = threadLimit(J, J.preload, false);
const SIGMA_ASG = threadLimit(J, J.preload, true);
const LOOSE_LIFE = wohlerLife(LOOSE.sigmaA, SIGMA_ASV, BOLT_ND, BOLT_K);

const overloadPage = ladderIllustration({
  rungs: [
    { label: L('Плочите се разделят', 'The plates part'), at: FL.open, kind: 'function' },
    { label: L('Болтът се провлачва', 'The bolt yields'), at: FL.yield, kind: 'yield' },
    { label: L('Болтът се къса', 'The bolt breaks'), at: FL.fracture, kind: 'fracture' },
  ],
  nominal: FA / 1000,
  max: Math.ceil((FL.fracture * 1.15) / 5) * 5,
  unit: 'kN',
  decimals: 1,
  caption: L('фиг. 5 – работната сила FA расте; всяка лента светва, когато бъде достигната', 'fig. 5 – the working load FA grows; each bar lights up once it is reached'),
});

const fatiguePage = wohlerIllustration({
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
  caption: L(`фиг. 6 – един и същ болт при FA = ${kN(FA, 0)} kN: стегнат и хлабав`, `fig. 6 – the same bolt under FA = ${kN(FA, 0)} kN: clamped and loose`),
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
    illustration: threadPage,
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
    illustration: torquePage,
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
    illustration: diagramPage,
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
    illustration: lockingPage,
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
