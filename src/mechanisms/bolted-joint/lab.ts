/**
 * Parameter lab of the bolted joint: bolt size, property class, friction and tightening torque. Every change
 * rebuilds the joint (M8, M10 or M12 with its own nut, washers and holes) and checks the tightening: the
 * equivalent stress against the yield strength, a joint that opens under the working load, and how little of
 * the torque actually stretches the bolt.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { boltedJointForces } from '../../core/engineering';
import { BOLT_SIZES, DEFAULT_CONFIG, FA, analyse, gradeName, type Joint, type JointConfig } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
/** A number with a decimal comma (Bulgarian) and with a point (English). */
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const pct = (v: number): number => Math.round(v * 100);

/** The torque of the model, rounded to the slider’s step. */
const T0 = Math.round(DEFAULT_CONFIG.torque * 10) / 10;

/** Torque that loads the bolt to 70 % of Re (the usual table value) for a configuration. */
function tableTorque(cfg: Omit<JointConfig, 'torque'>): number {
  const per1 = analyse({ ...cfg, torque: 1 });
  const target = 0.7 * per1.strength.Re * per1.As;
  return Math.round((target / per1.preload) * 10) / 10;
}

export function checksOf(j: Joint): LabWarning[] {
  const w: LabWarning[] = [];
  const u = pct(j.utilisation);
  const Re = j.strength.Re;
  const sr = Math.round(j.sigmaRed);
  if (j.utilisation > 1) {
    w.push({
      level: 'error',
      text: L(
        `Болтът се провлачва още при затягането: σred = ${sr} MPa > Re = ${Re} MPa. Той остава удължен завинаги и при развиване не може да се ползва отново. Намали момента, избери по-висок клас на якост или по-голям болт.`,
        `The bolt yields while it is being tightened: σred = ${sr} MPa > Re = ${Re} MPa. It stays stretched for good and cannot be used again once undone. Lower the torque, or choose a higher property class or a larger bolt.`,
      ),
    });
  } else if (j.utilisation > 0.9) {
    w.push({
      level: 'warn',
      text: L(
        `Много близо до провлачване: ν = ${u} % от Re. Ако триенето се окаже по-малко (смазка, нова гайка), същият момент ще провлачи болта.`,
        `Very close to yielding: ν = ${u} % of Re. If the friction turns out lower (grease, a new nut), the same torque will make the bolt yield.`,
      ),
    });
  }
  const service = boltedJointForces(j.preload, FA, j.phi);
  if (service.opens) {
    w.push({
      level: 'error',
      text: L(
        `Слабо затегнат: при работна сила FA = ${nb(FA / 1000)} kN плочите се отделят една от друга (остатъчна сила FK ≤ 0). Тогава целият товар минава през болта и той бързо се уморява.`,
        `Too loose: under a working load FA = ${ne(FA / 1000)} kN the plates separate (residual clamp force FK ≤ 0). Then the whole load goes through the bolt and it soon fails by fatigue.`,
      ),
    });
  } else if (j.utilisation < 0.5) {
    w.push({
      level: 'warn',
      text: L(
        `Слабо затегнат: ν = ${u} % от Re. Обикновено болтът се затяга до 70–90 %: така плочите остават стегнати и при вибрации гайката не се развива.`,
        `Loosely tightened: ν = ${u} % of Re. A bolt is usually tightened to 70–90 %: then the plates stay clamped and the nut does not work loose under vibration.`,
      ),
    });
  }
  w.push({
    level: 'info',
    text: L(
      `Само ${pct(j.usefulShare)} % от момента разтяга болта; останалото отива за триене в резбата и под гайката. Затова триенето решава колко сила дава ключът – смазката с един и същ момент дава много повече сила.`,
      `Only ${pct(j.usefulShare)} % of the torque stretches the bolt; the rest goes into friction in the thread and under the nut. That is why the friction decides how much force the spanner gives – with grease the same torque gives far more force.`,
    ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn')) {
    w.unshift({
      level: 'ok',
      text: L(
        `Добре затегнат: σred = ${sr} MPa, ν = ${u} % от Re (препоръчва се 70–90 %), и плочите остават стегнати при FA = ${nb(FA / 1000)} kN.`,
        `Well tightened: σred = ${sr} MPa, ν = ${u} % of Re (70–90 % is usual), and the plates stay clamped under FA = ${ne(FA / 1000)} kN.`,
      ),
    });
  }
  return w;
}

export function createLab(build: (j: Joint) => Mechanism): LabDef {
  return {
    title: L('Лаборатория: затягане на болта', 'Lab: tightening the bolt'),
    intro: L(
      'Избери болта и колко силно да го затегнеш. Моделът се построява наново, а проверките отдолу показват дали болтът се провлачва, дали плочите остават стегнати и колко от момента отива за триене.',
      'Choose the bolt and how hard to tighten it. The model is built again, and the checks below show whether the bolt yields, whether the plates stay clamped and how much of the torque goes into friction.',
    ),
    params: [
      {
        id: 'd',
        label: L('Размер на болта', 'Bolt size'),
        kind: 'choice',
        options: BOLT_SIZES,
        default: DEFAULT_CONFIG.d,
        format: (v) => `M${v}`,
        hint: L('С него се сменят гайката, шайбите и отворите', 'The nut, the washers and the holes change with it'),
      },
      {
        id: 'grade',
        label: L('Клас на якост', 'Property class'),
        kind: 'choice',
        options: [5.6, 8.8, 10.9, 12.9],
        default: DEFAULT_CONFIG.grade,
        format: gradeName,
        hint: L('a.b: Rm = 100·a MPa, Re = 10·a·b MPa', 'a.b: Rm = 100·a MPa, Re = 10·a·b MPa'),
      },
      {
        id: 'mu',
        label: L('Триене μ (резба и под гайката)', 'Friction μ (thread and under the nut)'),
        kind: 'range',
        min: 0.08,
        max: 0.2,
        step: 0.01,
        default: DEFAULT_CONFIG.mu,
        format: (v) => nb(v, 2),
        hint: L('0,08 смазано · 0,12 леко омаслено · 0,16 и повече сухо', '0.08 greased · 0.12 lightly oiled · 0.16 and more dry'),
      },
      {
        id: 'torque',
        label: L('Момент на затягане T', 'Tightening torque T'),
        kind: 'range',
        min: 5,
        max: 150,
        step: 0.1,
        default: T0,
        format: (v) => `${nb(v, 1)} N·m`,
      },
    ],
    presets: [
      { label: L('M10 – 8.8 по таблица', 'M10 – 8.8 from the table'), values: { d: 10, grade: 8.8, mu: 0.12, torque: T0 } },
      { label: L('Сух болт', 'Dry bolt'), values: { d: 10, grade: 8.8, mu: 0.16, torque: T0 } },
      { label: L('Смазан, същият момент', 'Greased, same torque'), values: { d: 10, grade: 8.8, mu: 0.08, torque: T0 } },
      { label: L('M8 с момента на M10', 'M8 with the torque of M10'), values: { d: 8, grade: 8.8, mu: 0.12, torque: T0 } },
      { label: L('M12 – 10.9 по таблица', 'M12 – 10.9 from the table'), values: { d: 12, grade: 10.9, mu: 0.12, torque: tableTorque({ d: 12, grade: 10.9, mu: 0.12 }) } },
      { label: L('Затегнат на ръка', 'Tightened by hand'), values: { d: 10, grade: 8.8, mu: 0.12, torque: 12 } },
    ],
    evaluate(v) {
      const d = BOLT_SIZES.includes(v.d as 8) ? (v.d as 8 | 10 | 12) : DEFAULT_CONFIG.d;
      const j = analyse({ d, grade: v.grade, mu: Math.round(v.mu * 100) / 100, torque: v.torque });
      const table = tableTorque({ d, grade: v.grade, mu: j.cfg.mu });
      const values = [
        { label: L('Резба, As', 'Thread, As'), value: `${j.g.bolt.thread} × ${nb(j.g.bolt.pitch, 2).replace(/0$/, '')}, ${nb(j.As, 1)} mm²` },
        { label: L('Re / Rm', 'Re / Rm'), value: `${j.strength.Re} / ${j.strength.Rm} MPa` },
        { label: L('Предварителна сила Fv', 'Preload Fv'), value: `${nb(j.preload / 1000, 1)} kN` },
        { label: L('Опън σM = Fv / As', 'Tension σM = Fv / As'), value: `${Math.round(j.sigma)} MPa` },
        { label: L('Усукване τ от резбата', 'Torsion τ from the thread'), value: `${Math.round(j.tau)} MPa` },
        { label: L('Еквивалентно σred', 'Equivalent σred'), value: `${Math.round(j.sigmaRed)} MPa` },
        { label: L('Използване ν = σred / Re', 'Utilisation ν = σred / Re'), value: `${pct(j.utilisation)} %` },
        { label: L('Момент за 70 % Re', 'Torque for 70 % Re'), value: `${nb(table, 1)} N·m` },
        { label: L('Полезна част от момента', 'Share of the torque that stretches'), value: `${pct(j.usefulShare)} %` },
        { label: L('Фактор на натоварване Φ', 'Load factor Φ'), value: nb(j.phi, 3) },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
