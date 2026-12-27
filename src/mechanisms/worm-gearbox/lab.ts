/**
 * Parameter lab of the worm gearbox: the starts of the worm (1, 2 or 4 on the same wheel of 40 teeth, so the same
 * centre distance), the power and the speed of the motor and the fan on or off. Every change works the pair out
 * again – the lead angle, the sliding speed and the friction, the efficiency both ways and whether it locks itself,
 * the losses and the oil temperature, the contact stress of the bronze, the bending of the worm, the bearing lives
 * and the keys – and the regenerated model has the new thread and teeth. The housing, the bearings and the shafts
 * stay those of the model.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { lt } from '../../i18n';
import { KEY_P_ALLOWED, L10H_REQUIRED, wormLoads } from './loads';
import { CFG0, OIL_MAX, SH_MIN, wormDrive, type WormConfig, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const deg = 180 / Math.PI;

/** Starts on the wheel of 40 teeth: i = 40, 20, 10. */
export const STARTS = [1, 2, 4];
/** Motor speeds of four-, two-, six- and eight-pole motors at 50 Hz, min⁻¹. */
export const SPEEDS = [720, 960, 1450, 2900];

export function labConfig(x: Record<string, number>): WormConfig {
  return {
    power: Math.min(15, Math.max(0.25, x.power ?? CFG0.power)),
    rpm: SPEEDS.includes(x.rpm) ? x.rpm : CFG0.rpm,
    z1: STARTS.includes(x.z1) ? x.z1 : CFG0.z1,
    z2: CFG0.z2,
    fan: (x.fan ?? 1) >= 0.5,
  };
}

export function checksOf(d: WormDrive): LabWarning[] {
  const w: LabWarning[] = [];
  const s = wormLoads(d.cfg);
  const P = d.pair;
  // The heat: most often the limit of a worm gearbox.
  if (!d.oilOk)
    w.push({
      level: 'error',
      text: L(
        `Маслото стига ${nb(d.oil, 0)} °C – над ${OIL_MAX} °C. ${nb(d.lossW, 0)} W загуби не излизат през корпуса${d.cfg.fan ? '' : ' без вентилатор'}: маслото се разгражда, уплътненията се втвърдяват, бронзът се износва бързо. ${d.cfg.fan ? 'Нужен е по-голям корпус, водно охлаждане или повече заходи (по-висок к.п.д.).' : 'Сложи вентилатора – той удвоява топлоотдаването.'}`,
        `The oil reaches ${ne(d.oil, 0)} °C – over ${OIL_MAX} °C. ${ne(d.lossW, 0)} W of losses do not get out through the housing${d.cfg.fan ? '' : ' without a fan'}: the oil breaks down, the seals harden, the bronze wears fast. ${d.cfg.fan ? 'It needs a larger housing, water cooling or more starts (a higher efficiency).' : 'Fit the fan – it doubles the heat transfer.'}`,
      ),
    });
  else if (d.oil > OIL_MAX - 10)
    w.push({
      level: 'warn',
      text: L(`Маслото е ${nb(d.oil, 0)} °C – близо до ${OIL_MAX} °C. Сменяй го по-често.`, `The oil is at ${ne(d.oil, 0)} °C – close to ${OIL_MAX} °C. Change it more often.`),
    });
  // The bronze.
  if (d.SH < SH_MIN)
    w.push({
      level: 'error',
      text: L(
        `Контактното напрежение ${nb(d.sigmaH, 0)} MPa е над допустимото ${nb(d.sigmaHG, 0)} MPa (S_H = ${nb(d.SH, 2)}): бронзът ще се изкърти на ямки много преди 25 000 h. Нужен е по-голям редуктор (междуосие).`,
        `The contact stress of ${ne(d.sigmaH, 0)} MPa is above the allowed ${ne(d.sigmaHG, 0)} MPa (S_H = ${ne(d.SH, 2)}): the bronze will pit long before 25,000 h. It needs a larger gearbox (centre distance).`,
      ),
    });
  else if (d.SH < 1.15)
    w.push({ level: 'warn', text: L(`Запасът на бронза е само ${nb(d.SH, 2)}.`, `The bronze has a safety of only ${ne(d.SH, 2)}.`) });
  // The worm bends.
  if (d.Sdelta < 1)
    w.push({
      level: 'error',
      text: L(
        `Червякът се огъва с ${nb(d.deflection * 1000, 0)} µm – над ${nb(d.deflectionLimit * 1000, 0)} µm. Зацепването се измества и контактът отива към ръба на зъбите.`,
        `The worm bends by ${ne(d.deflection * 1000, 0)} µm – over ${ne(d.deflectionLimit * 1000, 0)} µm. The mesh shifts and the contact moves to the edge of the teeth.`,
      ),
    });
  // The bearings.
  const worst = Math.min(...s.worm.L10h, ...s.wheel.L10h);
  if (worst < L10H_REQUIRED)
    w.push({
      level: worst < 0.5 * L10H_REQUIRED ? 'error' : 'warn',
      text: L(
        `Лагер 30211 на червяка поема осовата сила F_a1 = ${nb(d.forces.Fa1, 0)} N и издържа L10h = ${nb(worst / 1000, 1)}·10³ h – под ${nb(L10H_REQUIRED / 1000, 0)}·10³ h.`,
        `The 30211 on the worm takes the axial force F_a1 = ${ne(d.forces.Fa1, 0)} N and lasts L10h = ${ne(worst / 1000, 1)}·10³ h – under ${ne(L10H_REQUIRED / 1000, 0)}·10³ h.`,
      ),
    });
  // The keys of the wheel.
  if (s.hubKeyP > KEY_P_ALLOWED)
    w.push({
      level: 'error',
      text: L(
        `Шпонката на главината натиска с ${nb(s.hubKeyP, 0)} MPa – над ${KEY_P_ALLOWED} MPa: каналът в главината се смачква. Моментът T₂ = ${nb(d.T2, 0)} N·m е твърде голям за вала ø62.`,
        `The hub key presses with ${ne(s.hubKeyP, 0)} MPa – over ${KEY_P_ALLOWED} MPa: the keyway in the hub is crushed. The torque T₂ = ${ne(d.T2, 0)} N·m is too large for the ø62 shaft.`,
      ),
    });
  // Self-locking: a fact, not a fault – but say what it costs and what it does not do.
  if (d.atRest.selfLocking)
    w.push({
      level: 'info',
      text: L(
        `γ = ${nb(P.gamma * deg, 1)}° < ρ′ = ${nb(d.atRest.rho * deg, 1)}°: в покой двойката се самозадържа (η′ = ${nb(d.atRest.etaBack, 2)}). Цената: к.п.д. ${nb(d.eta, 2)}. Вибрациите могат да я отпуснат – за товар, който пада, трябва спирачка.`,
        `γ = ${ne(P.gamma * deg, 1)}° < ρ′ = ${ne(d.atRest.rho * deg, 1)}°: at rest the pair locks itself (η′ = ${ne(d.atRest.etaBack, 2)}). The price: an efficiency of ${ne(d.eta, 2)}. Vibration can release it – a load that can fall needs a brake.`,
      ),
    });
  else
    w.push({
      level: 'info',
      text: L(
        `γ = ${nb(P.gamma * deg, 1)}° > ρ′ = ${nb(d.atRest.rho * deg, 1)}°: не се самозадържа – товар на изходящия вал върти червяка обратно с η′ = ${nb(d.atRest.etaBack, 2)}.`,
        `γ = ${ne(P.gamma * deg, 1)}° > ρ′ = ${ne(d.atRest.rho * deg, 1)}°: it does not lock – a load on the output shaft turns the worm back with η′ = ${ne(d.atRest.etaBack, 2)}.`,
      ),
    });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Редукторът работи: к.п.д. ${nb(d.eta, 2)}, маслото ${nb(d.oil, 0)} °C, бронзът със запас ${nb(d.SH, 2)}, лагерите над ${nb(worst / 1000, 0)}·10³ h.`,
        `The gearbox works: efficiency ${ne(d.eta, 2)}, oil at ${ne(d.oil, 0)} °C, the bronze with a safety of ${ne(d.SH, 2)}, the bearings above ${ne(worst / 1000, 0)}·10³ h.`,
      ),
    });
  return w;
}

export function createLab(build: (d: WormDrive) => Mechanism): LabDef {
  const v = (z1: number, power: number, rpm: number, fan: number) => ({ z1, power, rpm, fan });
  return {
    title: L('Лаборатория: червячната двойка', 'Lab: the worm pair'),
    intro: L(
      'Задай броя заходи на червяка, мощността и оборотите на двигателя и дали вентилаторът е сложен. Колелото остава с 40 зъба и междуосието 125 mm, затова повече заходи значи по-малко предавателно число. Двойката се смята наново – ъгъл на подема, плъзгане, триене, к.п.д. в двете посоки, топлина, бронз, лагери – а моделът се прегенерира с новата нарезка и новите зъби.',
      'Set the starts of the worm, the power and the speed of the motor and whether the fan is fitted. The wheel keeps its 40 teeth and the 125 mm centre distance, so more starts mean a smaller ratio. The pair is worked out again – lead angle, sliding, friction, efficiency both ways, heat, bronze, bearings – and the model is rebuilt with the new thread and teeth.',
    ),
    params: [
      {
        id: 'z1',
        label: L('Заходи на червяка z₁', 'Starts of the worm z₁'),
        kind: 'choice',
        options: STARTS,
        default: CFG0.z1,
        format: (x) => `z₁ = ${x} → i = ${CFG0.z2 / x}`,
        hint: L('1 – самозадържа се, но к.п.д. е нисък; 4 – бърз и ефективен', '1 – locks itself, but a low efficiency; 4 – fast and efficient'),
      },
      { id: 'power', label: L('Мощност на двигателя P', 'Motor power P'), kind: 'range', min: 0.5, max: 11, step: 0.25, default: CFG0.power, format: (x) => `${nb(x, 2)} kW` },
      {
        id: 'rpm',
        label: L('Обороти на двигателя n₁', 'Motor speed n₁'),
        kind: 'choice',
        options: SPEEDS,
        default: CFG0.rpm,
        format: (x) => `${x} min⁻¹`,
        hint: L('8, 6, 4 и 2 полюса при 50 Hz', '8, 6, 4 and 2 poles at 50 Hz'),
      },
      { id: 'fan', label: L('Вентилатор на червяка', 'Fan on the worm'), kind: 'choice', options: [1, 0], default: 1, format: (x) => lt(x ? L('да', 'yes') : L('не', 'no')) },
    ],
    presets: [
      { label: L('Моделът: z₁ = 2, 5,5 kW', 'The model: z₁ = 2, 5.5 kW'), values: v(2, CFG0.power, CFG0.rpm, 1) },
      { label: L('Без вентилатора', 'Without the fan'), values: v(2, CFG0.power, CFG0.rpm, 0) },
      { label: L('Самозадържащ: z₁ = 1', 'Self-locking: z₁ = 1'), values: v(1, 3, CFG0.rpm, 1) },
      { label: L('Бърз: z₁ = 4', 'Fast: z₁ = 4'), values: v(4, CFG0.power, CFG0.rpm, 1) },
      { label: L('Бавен двигател 960 min⁻¹', 'A slow motor 960 min⁻¹'), values: v(2, 4, 960, 1) },
      { label: L('Претоварен: 9 kW', 'Overloaded: 9 kW'), values: v(2, 9, CFG0.rpm, 1) },
    ],
    evaluate(x) {
      const d = wormDrive(labConfig(x));
      const s = wormLoads(d.cfg);
      const P = d.pair;
      const values = [
        { label: L('Предавателно число, изход', 'Ratio, output'), value: `i = ${P.i}, n₂ = ${nb(d.n2, 1)} min⁻¹` },
        { label: L('Ъгъл на подема γ', 'Lead angle γ'), value: `${nb(P.gamma * deg, 2)}°` },
        { label: L('Плъзгане v_s, триене μ', 'Sliding v_s, friction μ'), value: `${nb(d.vs, 2)} m/s, ${nb(d.mu, 3)}` },
        { label: L('К.п.д.: зъби / общ', 'Efficiency: mesh / total'), value: `${nb(d.mesh.eta, 3)} / ${nb(d.eta, 3)}` },
        { label: L('Обратен к.п.д. в покой η′', 'Back efficiency at rest η′'), value: d.atRest.selfLocking ? lt(L(`${nb(d.atRest.etaBack, 2)} – самозадържа се`, `${ne(d.atRest.etaBack, 2)} – locks itself`)) : nb(d.atRest.etaBack, 2) },
        { label: L('Моменти T₁ / T₂', 'Torques T₁ / T₂'), value: `${nb(d.T1, 1)} / ${nb(d.T2, 0)} N·m` },
        { label: L('Загуби, масло', 'Losses, oil'), value: `${nb(d.lossW, 0)} W, ${nb(d.oil, 0)} °C` },
        { label: L('Бронз σ_H / σ_HG', 'Bronze σ_H / σ_HG'), value: `${nb(d.sigmaH, 0)} / ${nb(d.sigmaHG, 0)} MPa` },
        { label: L('Огъване на червяка / граница', 'Worm deflection / limit'), value: `${nb(d.deflection * 1000, 0)} / ${nb(d.deflectionLimit * 1000, 0)} µm` },
        { label: L('Осова сила F_a1, лагер 30211', 'Axial force F_a1, bearing 30211'), value: `${nb(d.forces.Fa1, 0)} N, ${nb(s.worm.L10h[0] / 1000, 1)}·10³ h` },
        { label: L('Шпонка на главината', 'Hub key'), value: `${nb(s.hubKeyP, 0)} / ${KEY_P_ALLOWED} MPa` },
      ];
      return { values, warnings: checksOf(d), mechanism: build(d) };
    },
  };
}
