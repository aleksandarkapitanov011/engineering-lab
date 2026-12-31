/**
 * Parameter lab of the splined joint: the power, the length of the hub, how the gear is shifted, the ISO 14 series,
 * the friction of the flanks and the shocks of the driven machine. Every change works the joint out again – the
 * flank pressure against what is allowed, the hub length needed, the torque it can take, the shear of the teeth,
 * the torsion of the shaft, the force on the fork, one key for comparison and the root of the gear teeth. The 3D
 * model keeps its hub 54 long and its 8 × 42 × 48 spline: the texts and the readouts follow the numbers.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { lt } from '../../i18n';
import { DEFAULT_CONFIG, GEAR_STEEL, HUB_L, MU_FLANK, P_ALLOW, RPM, SHAFT_STEEL, analyse, type SplineConfig, type SplineJoint, type SplineMode } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');

/** The three ways the hub sits, coded 1 … 3 in the lab. */
export const MODES: SplineMode[] = ['fixed', 'idle', 'load'];
export const MODE_NAME: Record<SplineMode, LText> = {
  fixed: L('неподвижна главина', 'a fixed hub'),
  idle: L('превключва се на спрял вал', 'shifted with the shaft stopped'),
  load: L('превключва се под товар', 'shifted under load'),
};
/** Friction of the flanks (estimated): greased, oiled (the model), dry. */
export const MUS = [0.06, MU_FLANK, 0.18];
const MU_NAME: Record<number, LText> = {
  0.06: L('гресирани', 'greased'),
  [MU_FLANK]: L('в масло', 'in oil'),
  0.18: L('сухи', 'dry'),
};
/** Torsion allowed in the shaft for a static check: the shear yield over 2. */
export const TAU_ALLOW = SHAFT_STEEL.Re / Math.sqrt(3) / 2;

export const modeOf = (code: number): SplineMode => MODES[Math.min(3, Math.max(1, Math.round(code))) - 1];

export function labConfig(x: Record<string, number>): SplineConfig {
  return {
    power: Math.min(30, Math.max(1, x.power ?? DEFAULT_CONFIG.power)),
    rpm: RPM,
    hubL: Math.min(90, Math.max(24, x.hubL ?? HUB_L)),
    mode: modeOf(x.mode ?? 2),
    series: (x.series ?? 2) < 1.5 ? 'light' : 'medium',
    mu: MUS.includes(x.mu) ? x.mu : MU_FLANK,
    KA: Math.min(2.5, Math.max(1, x.KA ?? 1)),
  };
}

export function checksOf(j: SplineJoint): LabWarning[] {
  const w: LabWarning[] = [];
  const name = `${j.spline.N} × ${j.spline.d} × ${j.spline.D}`;
  const mode = lt(MODE_NAME[j.cfg.mode]);
  if (j.S < 1)
    w.push({
      level: j.S < 0.6 ? 'error' : 'warn',
      text: L(
        `Фланговете на ${name} носят ${nb(j.p, 1)} MPa, а за „${mode}“ се допускат ${P_ALLOW[j.cfg.mode].p} MPa (S = ${nb(j.S, 2)}). Те ще се износят и колелото ще затрака в шлиците. Трябва главина поне ${nb(j.Lneeded, 0)} mm или друг начин на превключване.`,
        `The flanks of the ${name} carry ${ne(j.p, 1)} MPa, and for “${mode}” ${P_ALLOW[j.cfg.mode].p} MPa are allowed (S = ${ne(j.S, 2)}). They will wear and the gear will rattle on the spline. It needs a hub of at least ${ne(j.Lneeded, 0)} mm or another way of shifting.`,
      ),
    });
  if (j.cfg.mode === 'load')
    w.push({
      level: 'info',
      text: L(
        `Под товар фланговете се плъзгат притиснати с ${nb(j.Fm / 1000, 1)} kN – затова се допускат само ${P_ALLOW.load.range[0]} … ${P_ALLOW.load.range[1]} MPa. Вилката бута с ${nb(j.shiftForce / 1000, 2)} kN. Под товар се плъзгат телескопичните карданни валове и вретената на машините – по еволвентни шлици, често с покритие или на сачми; правите шлици се превключват на спрял вал.`,
        `Under load the flanks slide pressed together with ${ne(j.Fm / 1000, 1)} kN – that is why only ${P_ALLOW.load.range[0]} … ${P_ALLOW.load.range[1]} MPa are allowed. The fork pushes with ${ne(j.shiftForce / 1000, 2)} kN. What slides under load is a telescopic cardan shaft or a machine-tool spindle – on involute splines, often coated or on balls; straight splines are shifted with the shaft stopped.`,
      ),
    });
  if (j.cfg.hubL > 1.5 * j.spline.D)
    w.push({
      level: 'info',
      text: L(
        `Главина ${j.cfg.hubL} mm е над 1,5·D = ${nb(1.5 * j.spline.D, 0)} mm: валът се усуква по дължината ѝ и натискът се събира в края, откъдето идва моментът. Сметката p·L = const тук е твърде оптимистична.`,
        `A ${j.cfg.hubL} mm hub is over 1.5·D = ${ne(1.5 * j.spline.D, 0)} mm: the shaft twists along it and the pressure gathers at the end the torque comes from. The rule p·L = const is too hopeful here.`,
      ),
    });
  if (j.cfg.series === 'light')
    w.push({
      level: 'info',
      text: L(
        `Леката серия ${name}: зъбите са с ${nb((48 - j.spline.D) / 2, 0)} mm по-ниски, носещата височина пада на ${nb(j.h, 1)} mm и натискът расте. Валът е същият – лекото е за неподвижни главини.`,
        `The light series ${name}: the teeth are ${ne((48 - j.spline.D) / 2, 0)} mm lower, the bearing height falls to ${ne(j.h, 1)} mm and the pressure grows. The shaft is the same – the light series is for fixed hubs.`,
      ),
    });
  if (j.tauShaft > TAU_ALLOW)
    w.push({
      level: j.tauShaft > 2 * TAU_ALLOW ? 'error' : 'warn',
      text: L(
        `Валът при d ${j.spline.d} се усуква с ${nb(j.tauShaft, 0)} MPa – над ${nb(TAU_ALLOW, 0)} MPa (Re / √3 / 2).`,
        `The shaft at d ${j.spline.d} is twisted with ${ne(j.tauShaft, 0)} MPa – over ${ne(TAU_ALLOW, 0)} MPa (Re / √3 / 2).`,
      ),
    });
  if (j.rootStress > GEAR_STEEL.Re / 2)
    w.push({
      level: j.rootStress > GEAR_STEEL.Re ? 'error' : 'warn',
      text: L(
        `Зъбите на колелото се огъват в петата с ${nb(j.rootStress, 0)} MPa (статично; Re = ${GEAR_STEEL.Re} MPa) – по-рано от шлиците стига границата на предавката.`,
        `The gear teeth are bent at the root with ${ne(j.rootStress, 0)} MPa (static; Re = ${GEAR_STEEL.Re} MPa) – the gear mesh reaches its limit before the spline.`,
      ),
    });
  if (j.cfg.KA > 1)
    w.push({
      level: 'info',
      text: L(
        `KA = ${nb(j.cfg.KA, 2)}: шлиците носят ${nb(j.Tpeak, 0)} N·m вместо ${nb(j.T, 0)}. Ударите износват фланговете най-бързо – при тях луфтът по B се избива и колелото започва да чука.`,
        `KA = ${ne(j.cfg.KA, 2)}: the spline carries ${ne(j.Tpeak, 0)} N·m instead of ${ne(j.T, 0)}. Shocks wear the flanks fastest – with them the play of B is hammered out and the gear starts to knock.`,
      ),
    });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `${name}, L ${j.cfg.hubL} mm: ${nb(j.p, 1)} MPa по фланговете при ${P_ALLOW[j.cfg.mode].p} MPa допустими (S = ${nb(j.S, 2)}); стигат ${nb(j.Lneeded, 0)} mm главина, а сглобката държи до ${nb(j.Tallow, 0)} N·m.`,
        `${name}, L ${j.cfg.hubL} mm: ${ne(j.p, 1)} MPa on the flanks against ${P_ALLOW[j.cfg.mode].p} MPa allowed (S = ${ne(j.S, 2)}); ${ne(j.Lneeded, 0)} mm of hub would do, and the joint takes up to ${ne(j.Tallow, 0)} N·m.`,
      ),
    });
  return w;
}

export function createLab(build: (j: SplineJoint) => Mechanism): LabDef {
  const P0 = DEFAULT_CONFIG.power;
  const v = (power: number, hubL: number, mode: number, series: number, mu: number, KA: number) => ({ power, hubL, mode, series, mu, KA });
  return {
    title: L('Лаборатория: шлицовото съединение', 'Lab: the splined joint'),
    intro: L(
      `Избери мощността при ${RPM} min⁻¹, дължината на главината, как се превключва колелото, серията по ISO 14, триенето по фланговете и ударите на работната машина. Съединението се смята наново: натиск, нужна дължина, допустим момент, срязване, усукване, сила на вилката. 3D моделът остава 8 × 42 × 48 с главина ${HUB_L} mm.`,
      `Choose the power at ${RPM} min⁻¹, the length of the hub, how the gear is shifted, the ISO 14 series, the friction of the flanks and the shocks of the driven machine. The joint is worked out again: pressure, length needed, torque allowed, shear, torsion, force on the fork. The 3D model stays 8 × 42 × 48 with a ${HUB_L} mm hub.`,
    ),
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1, max: 30, step: 0.5, default: P0, format: (x) => `${nb(x, 1)} kW` },
      { id: 'hubL', label: L('Дължина на главината L', 'Length of the hub L'), kind: 'range', min: 24, max: 90, step: 6, default: HUB_L, format: (x) => `${nb(x, 0)} mm` },
      {
        id: 'mode',
        label: L('Главината', 'The hub'),
        kind: 'choice',
        options: [1, 2, 3],
        default: 2,
        format: (x) => `${lt(MODE_NAME[modeOf(x)])} – ${P_ALLOW[modeOf(x)].p} MPa`,
        hint: L('допустимият натиск, ориентировъчно', 'the allowable pressure, estimated'),
      },
      {
        id: 'series',
        label: L('Серия по ISO 14', 'Series of ISO 14'),
        kind: 'choice',
        options: [1, 2],
        default: 2,
        format: (x) => lt(x < 1.5 ? L('лека 8 × 42 × 46', 'light 8 × 42 × 46') : L('средна 8 × 42 × 48', 'medium 8 × 42 × 48')),
      },
      {
        id: 'mu',
        label: L('Триене по фланговете μ', 'Friction on the flanks μ'),
        kind: 'choice',
        options: MUS,
        default: MU_FLANK,
        format: (x) => `${nb(x, 2)} – ${lt(MU_NAME[x] ?? L('', ''))}`,
        hint: L('за силата на вилката, ориентировъчно', 'for the force on the fork, estimated'),
      },
      {
        id: 'KA',
        label: L('Коефициент на натоварване KA', 'Service factor KA'),
        kind: 'range',
        min: 1,
        max: 2.5,
        step: 0.25,
        default: 1,
        format: (x) => nb(x, 2),
        hint: L('1 – равномерно, 1,5 – умерени удари, 2 – силни удари', '1 – uniform, 1.5 – moderate shocks, 2 – heavy shocks'),
      },
    ],
    presets: [
      { label: L('Моделът: 11 kW, L 54, на спряло', 'The model: 11 kW, L 54, stopped'), values: v(P0, HUB_L, 2, 2, MU_FLANK, 1) },
      { label: L('Превключване под товар', 'Shifting under load'), values: v(P0, HUB_L, 3, 2, MU_FLANK, 1) },
      { label: L('Неподвижна главина', 'A fixed hub'), values: v(P0, HUB_L, 1, 2, MU_FLANK, 1) },
      { label: L('Къса главина L 30', 'A short hub L 30'), values: v(P0, 30, 2, 2, MU_FLANK, 1) },
      { label: L('Лека серия 8 × 42 × 46', 'Light series 8 × 42 × 46'), values: v(P0, HUB_L, 2, 1, MU_FLANK, 1) },
      { label: L('Удари: KA 2', 'Shocks: KA 2'), values: v(P0, HUB_L, 2, 2, MU_FLANK, 2) },
      { label: L('Двойна мощност 22 kW', 'Double the power, 22 kW'), values: v(22, HUB_L, 2, 2, MU_FLANK, 1) },
    ],
    evaluate(x) {
      const j = analyse(labConfig(x));
      const values = [
        { label: L('Момент: номинален / с ударите', 'Torque: nominal / with the shocks'), value: `${nb(j.T, 0)} / ${nb(j.Tpeak, 0)} N·m` },
        { label: L('Сила по фланговете 2T / dm', 'Force on the flanks 2T / dm'), value: `${nb(j.Fm / 1000, 1)} kN` },
        { label: L('Натиск p / допустим', 'Pressure p / allowed'), value: `${nb(j.p, 1)} / ${j.pAllow} MPa` },
        { label: L('Сигурност по натиск', 'Safety on the pressure'), value: nb(j.S, 2) },
        { label: L('Нужна дължина / допустим момент', 'Length needed / torque allowed'), value: `${nb(j.Lneeded, 0)} mm / ${nb(j.Tallow, 0)} N·m` },
        { label: L('Срязване на шлиците τ', 'Shear of the splines τ'), value: `${nb(j.tau, 1)} MPa` },
        { label: L('Усукване на вала при d', 'Torsion of the shaft at d'), value: `${nb(j.tauShaft, 1)} MPa` },
        { label: L('Сила на вилката: спрял / под товар', 'Force on the fork: stopped / under load'), value: `≈ 0 / ${nb(j.shiftForce / 1000, 2)} kN` },
        { label: L(`Една шпонка ${j.key.b} × ${j.key.h} в същата главина`, `One key ${j.key.b} × ${j.key.h} in the same hub`), value: `${nb(j.keyP, 0)} MPa` },
        { label: L('Зъбите на колелото: петата', 'The gear teeth: the root'), value: `${nb(j.rootStress, 0)} MPa` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
