/**
 * Parameter lab of the screw jack: the load, the friction of the thread, a plain collar or a thrust bearing under
 * the cap, one or two starts, how far the jack is wound up and where the hand pushes (a pipe over the lever reaches
 * further). Every change works the jack out again – the angles, the torques up and down, the hand, the efficiency
 * and self-locking, the nut, the screw and its buckling, the lever – and two starts rebuild the screw and the nut
 * with a thread of twice the lead. The body, the head, the cap and the lever stay those of the model.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { lt } from '../../i18n';
import { ARM, BRG_51105, CFG0, HAND_MAX, LEVER_STEEL, LIFT, MU_BEARING, MU_COLLAR, NUT_Z, P_NUT, SCREW_STEEL, SK_REQUIRED, screwJack, type JackConfig, type ScrewJack } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');

/** Friction of the thread: well greased, greased (the model), poorly greased, dry. */
export const MUS = [0.06, 0.1, 0.14, 0.18];
const MU_NAME: Record<number, LText> = {
  0.06: L('добре гресирана', 'well greased'),
  0.1: L('гресирана', 'greased'),
  0.14: L('слабо гресирана', 'poorly greased'),
  0.18: L('суха', 'dry'),
};

export function labConfig(x: Record<string, number>): JackConfig {
  return {
    load: 1000 * Math.min(80, Math.max(1, x.load ?? CFG0.load / 1000)),
    muThread: MUS.includes(x.mu) ? x.mu : CFG0.muThread,
    collar: (x.bearing ?? 0) >= 0.5 ? 'bearing' : 'plain',
    starts: x.starts === 2 ? 2 : 1,
    lift: Math.min(LIFT, Math.max(0, x.lift ?? CFG0.lift)),
    arm: Math.min(1500, Math.max(300, x.arm ?? CFG0.arm)),
  };
}

export function checksOf(d: ScrewJack): LabWarning[] {
  const w: LabWarning[] = [];
  const kN = d.cfg.load / 1000;
  // Self-locking first: without it the jack is not a jack.
  if (!d.selfLocking)
    w.push({
      level: 'error',
      text: L(
        `φ = ${nb(d.phi, 2)}° > ρ′ = ${nb(d.rho, 2)}°: резбата не се самоспира. Пуснат, лостът се завърта обратно и товарът слиза сам – в резбата той бута с ${nb(-d.thread.lower, 1)} N·m.${d.Tlower > 0 ? ` Засега го държи само триенето под капачката (${nb(d.Tcollar, 1)} N·m) – вибрация или гресиране и товарът пада.` : ''} Нужна е тресчотка или спирачка.`,
        `φ = ${ne(d.phi, 2)}° > ρ′ = ${ne(d.rho, 2)}°: the thread does not lock itself. Let go, the lever turns back and the load runs down by itself – in the thread it pushes with ${ne(-d.thread.lower, 1)} N·m.${d.Tlower > 0 ? ` For now only the friction under the cap (${ne(d.Tcollar, 1)} N·m) holds it – a vibration or some grease and the load falls.` : ''} It needs a ratchet or a brake.`,
      ),
    });
  else if (d.rho - d.phi < 1)
    w.push({
      level: 'warn',
      text: L(
        `φ = ${nb(d.phi, 2)}° е само на ${nb(d.rho - d.phi, 2)}° под ρ′: вибрациите могат да развият винта.`,
        `φ = ${ne(d.phi, 2)}° is only ${ne(d.rho - d.phi, 2)}° below ρ′: vibration can wind the screw down.`,
      ),
    });
  // The hand.
  if (!d.handOk)
    w.push({
      level: d.hand > 1.6 * HAND_MAX ? 'error' : 'warn',
      text: L(
        `Ръката трябва да бута с ${nb(d.hand, 0)} N – над ${HAND_MAX} N, които човек носи продължително. ${d.cfg.collar === 'plain' ? `Лагер ${BRG_51105.code} под капачката би я свалил с ${nb(d.Tcollar / d.Traise * 100, 0)} %.` : 'Нужен е по-дълъг лост или зъбна предавка.'}`,
        `The hand must push with ${ne(d.hand, 0)} N – over the ${HAND_MAX} N a man can keep up. ${d.cfg.collar === 'plain' ? `A ${BRG_51105.code} bearing under the cap would cut it by ${ne((d.Tcollar / d.Traise) * 100, 0)} %.` : 'It needs a longer lever or a gear train.'}`,
      ),
    });
  // The nut.
  if (!d.nutOk)
    w.push({
      level: d.pNut > 1.5 * P_NUT ? 'error' : 'warn',
      text: L(
        `Налягането по фланковете на гайката е ${nb(d.pNut, 1)} MPa – над ${P_NUT} MPa: гресът се изстисква и бронзът се износва бързо. Трябват ${d.zNeeded} навивки, а гайката има ${NUT_Z}.`,
        `The pressure on the flanks of the nut is ${ne(d.pNut, 1)} MPa – over ${P_NUT} MPa: the grease is squeezed out and the bronze wears fast. It needs ${d.zNeeded} threads, and the nut has ${NUT_Z}.`,
      ),
    });
  // The screw.
  if (d.S < 1.5)
    w.push({
      level: d.S < 1 ? 'error' : 'warn',
      text: L(
        `Винтът: σv = ${nb(d.sigmaV, 0)} MPa при Re = ${SCREW_STEEL.Re} MPa – сигурност ${nb(d.S, 2)}.${d.S < 1 ? ' Той се провлича под товара.' : ''}`,
        `The screw: σv = ${ne(d.sigmaV, 0)} MPa against Re = ${SCREW_STEEL.Re} MPa – a safety of ${ne(d.S, 2)}.${d.S < 1 ? ' It yields under the load.' : ''}`,
      ),
    });
  if (d.Sk < SK_REQUIRED)
    w.push({
      level: d.Sk < 1.5 ? 'error' : 'warn',
      text: L(
        `Изкълчване при ${nb(d.cfg.lift, 0)} mm ход: σ_k = ${nb(d.column.sigmaK, 0)} MPa, σ = ${nb(d.sigma, 0)} MPa – сигурност ${nb(d.Sk, 2)} под изискваните ${nb(SK_REQUIRED, 1)}. Наклонен товар може да огъне винта встрани.`,
        `Buckling at a lift of ${ne(d.cfg.lift, 0)} mm: σ_k = ${ne(d.column.sigmaK, 0)} MPa, σ = ${ne(d.sigma, 0)} MPa – a safety of ${ne(d.Sk, 2)}, under the ${SK_REQUIRED.toFixed(1)} asked. A tilted load can bend the screw sideways.`,
      ),
    });
  // The lever.
  if (d.Slever < 1.2)
    w.push({
      level: d.Slever < 1 ? 'error' : 'warn',
      text: L(
        `Лостът се огъва с ${nb(d.sigmaLever, 0)} MPa при Re = ${LEVER_STEEL.Re} MPa (S = ${nb(d.Slever, 2)}).${d.Slever < 1 ? ' Той остава крив – предупреждение, че крикът е претоварен.' : ''}`,
        `The lever bends with ${ne(d.sigmaLever, 0)} MPa against Re = ${LEVER_STEEL.Re} MPa (S = ${ne(d.Slever, 2)}).${d.Slever < 1 ? ' It stays bent – a warning that the jack is overloaded.' : ''}`,
      ),
    });
  // A pipe over the lever.
  if (d.cfg.arm > ARM)
    w.push({
      level: 'info',
      text: L(
        `Ръката е на ${nb(d.cfg.arm, 0)} mm – с тръба върху лоста. Силата пада, но със същата ръка крикът вдига ${nb(d.cfg.arm / ARM, 1)} пъти повече – и претоварва гайката и винта, без да се усети.`,
        `The hand is at ${ne(d.cfg.arm, 0)} mm – a pipe over the lever. The force drops, but the same hand now lifts ${ne(d.cfg.arm / ARM, 1)} times more – and overloads the nut and the screw without being felt.`,
      ),
    });
  if (d.cfg.muThread >= 0.18)
    w.push({ level: 'info', text: L('Суха резба: стомана по бронз без грес задира и износва гайката за часове.', 'A dry thread: steel on bronze without grease galls and wears the nut in hours.') });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Крикът вдига ${nb(kN, 0)} kN с ${nb(d.hand, 0)} N на ръката и сам държи товара; гайката е на ${nb(d.pNut, 1)} MPa, винтът със сигурност ${nb(d.S, 1)} и ${nb(d.Sk, 1)} срещу изкълчване.`,
        `The jack lifts ${ne(kN, 0)} kN with ${ne(d.hand, 0)} N at the hand and holds the load by itself; the nut is at ${ne(d.pNut, 1)} MPa, the screw has a safety of ${ne(d.S, 1)} and ${ne(d.Sk, 1)} against buckling.`,
      ),
    });
  return w;
}

export function createLab(build: (d: ScrewJack) => Mechanism): LabDef {
  const v = (load: number, mu: number, bearing: number, starts: number, lift: number, arm: number) => ({ load, mu, bearing, starts, lift, arm });
  const base = CFG0.load / 1000;
  return {
    title: L('Лаборатория: ходовият винт', 'Lab: the power screw'),
    intro: L(
      'Задай товара, триенето в резбата, обикновен пръстен или аксиален лагер под капачката, един или два захода, докъде е вдигнат крикът и къде бута ръката. Крикът се смята наново – ъгли, моменти нагоре и надолу, ръка, к.п.д. и самоспиране, гайка, винт, изкълчване, лост. Два захода прегенерират винта и гайката с двоен ход; корпусът, капачката и лостът остават.',
      'Set the load, the friction in the thread, a plain ring or a thrust bearing under the cap, one or two starts, how far the jack is wound up and where the hand pushes. The jack is worked out again – angles, torques up and down, the hand, efficiency and self-locking, the nut, the screw, buckling, the lever. Two starts rebuild the screw and the nut with twice the lead; the body, the cap and the lever stay.',
    ),
    params: [
      { id: 'load', label: L('Товар F', 'Load F'), kind: 'range', min: 5, max: 80, step: 1, default: base, format: (x) => `${nb(x, 0)} kN` },
      {
        id: 'mu',
        label: L('Триене в резбата μ', 'Friction in the thread μ'),
        kind: 'choice',
        options: MUS,
        default: CFG0.muThread,
        format: (x) => `${nb(x, 2)} – ${lt(MU_NAME[x] ?? L('', ''))}`,
        hint: L('стомана по бронз', 'steel on bronze'),
      },
      {
        id: 'bearing',
        label: L('Под капачката', 'Under the cap'),
        kind: 'choice',
        options: [0, 1],
        default: 0,
        format: (x) => lt(x ? L(`лагер ${BRG_51105.code}, μ ${nb(MU_BEARING, 3)}`, `bearing ${BRG_51105.code}, μ ${ne(MU_BEARING, 3)}`) : L(`пръстен, μ ${nb(MU_COLLAR, 2)}`, `plain ring, μ ${ne(MU_COLLAR, 2)}`)),
      },
      {
        id: 'starts',
        label: L('Заходи на резбата', 'Starts of the thread'),
        kind: 'choice',
        options: [1, 2],
        default: 1,
        format: (x) => (x === 1 ? 'Tr 32×6' : 'Tr 32×12 (P6)'),
        hint: L('два захода – двоен ход на оборот', 'two starts – twice the travel a turn'),
      },
      { id: 'lift', label: L('Вдигнат на', 'Wound up to'), kind: 'range', min: 0, max: LIFT, step: 10, default: CFG0.lift, format: (x) => `${nb(x, 0)} mm` },
      {
        id: 'arm',
        label: L('Ръката на', 'The hand at'),
        kind: 'range',
        min: 300,
        max: 1500,
        step: 50,
        default: CFG0.arm,
        format: (x) => `${nb(x, 0)} mm`,
        hint: L(`лостът е ${ARM} mm; над него – тръба`, `the lever is ${ARM} mm; beyond it – a pipe`),
      },
    ],
    presets: [
      { label: L('Моделът: 30 kN, гресиран', 'The model: 30 kN, greased'), values: v(base, CFG0.muThread, 0, 1, LIFT, ARM) },
      { label: L('С лагер под капачката', 'With a bearing under the cap'), values: v(base, CFG0.muThread, 1, 1, LIFT, ARM) },
      { label: L('Суха резба', 'A dry thread'), values: v(base, 0.18, 0, 1, LIFT, ARM) },
      { label: L('Два захода', 'Two starts'), values: v(base, CFG0.muThread, 0, 2, LIFT, ARM) },
      { label: L('Два захода и лагер', 'Two starts and a bearing'), values: v(base, CFG0.muThread, 1, 2, LIFT, ARM) },
      { label: L('Тръба 1,2 m, 65 kN', 'A 1.2 m pipe, 65 kN'), values: v(65, CFG0.muThread, 0, 1, LIFT, 1200) },
    ],
    evaluate(x) {
      const d = screwJack(labConfig(x));
      const values = [
        { label: L('Ход на оборот, обороти', 'Travel a turn, turns'), value: lt(L(`${d.lead} mm, ${nb(d.turns, 1)} оборота за ${nb(d.cfg.lift, 0)} mm`, `${d.lead} mm, ${ne(d.turns, 1)} turns for ${ne(d.cfg.lift, 0)} mm`)) },
        { label: L('Ъгъл на подема φ / на триене ρ′', 'Lead angle φ / friction angle ρ′'), value: `${nb(d.phi, 2)}° / ${nb(d.rho, 2)}°` },
        { label: L('Момент: резба + капачка', 'Torque: thread + cap'), value: `${nb(d.thread.raise, 1)} + ${nb(d.Tcollar, 1)} = ${nb(d.Traise, 1)} N·m` },
        { label: L('Момент за спускане', 'Torque to lower'), value: `${nb(d.Tlower, 1)} N·m` },
        { label: L('Сила на ръката', 'Force of the hand'), value: lt(L(`${nb(d.hand, 0)} N на ${nb(d.cfg.arm, 0)} mm`, `${ne(d.hand, 0)} N at ${ne(d.cfg.arm, 0)} mm`)) },
        { label: L('К.п.д.: резба / крик', 'Efficiency: thread / jack'), value: `${nb(100 * d.eff.eta, 1)} / ${nb(100 * d.eta, 1)} %` },
        { label: L('Самоспиране', 'Self-locking'), value: lt(d.selfLocking ? L('да', 'yes') : L('не – слиза сам', 'no – runs down')) },
        { label: L('Гайка: p / навивки нужни', 'Nut: p / threads needed'), value: `${nb(d.pNut, 1)} MPa / ${d.zNeeded} (${NUT_Z})` },
        { label: L('Винт: σ / τ / σv, S', 'Screw: σ / τ / σv, S'), value: `${nb(d.sigma, 0)} / ${nb(d.tau, 0)} / ${nb(d.sigmaV, 0)} MPa, ${nb(d.S, 2)}` },
        { label: L('Изкълчване: L, λ, σ_k, S_k', 'Buckling: L, λ, σ_k, S_k'), value: `${nb(d.free, 0)} mm, ${nb(d.column.lambda, 0)}, ${nb(d.column.sigmaK, 0)} MPa, ${nb(d.Sk, 2)}` },
        { label: L('Лост: σ, S', 'Lever: σ, S'), value: `${nb(d.sigmaLever, 0)} MPa, ${nb(d.Slever, 2)}` },
      ];
      return { values, warnings: checksOf(d), mechanism: build(d) };
    },
  };
}
