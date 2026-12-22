/**
 * Parameter lab of the keyed joint: the power and speed of the drive, the key length and form and the hub
 * material. Every change rebuilds the joint (the key and its keyway, the hub) and checks the pressure on the key
 * flank in the hub – the check that decides a parallel key – against the material of the hub.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { lt } from '../../i18n';
import { DEFAULT_CONFIG, FORMS, KEY, KEY_LENGTHS, PULLEY, analyse, type HubMaterial, type KeyForm, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** Lab codes of the choices. */
export const formOf = (v: number): KeyForm => FORMS[Math.round(v) - 1] ?? 'B';
export const hubOf = (v: number): HubMaterial => (Math.round(v) === 2 ? 'castIron' : 'steel');
const HUB_NAME: Record<HubMaterial, LText> = { steel: L('стомана', 'steel'), castIron: L('чугун', 'cast iron') };

export function checksOf(j: KeyJoint): LabWarning[] {
  const w: LabWarning[] = [];
  const p = nb(j.p, 1);
  const pe = ne(j.p, 1);
  const hub = HUB_NAME[j.cfg.hub];
  const tooLongForHub = j.Lreq > PULLEY.hubL;
  if (j.p > j.pAllow) {
    w.push({
      level: 'error',
      text: L(
        `Натискът по шпонката е ${p} MPa, а главината от ${hub.bg} издържа ${j.pAllow} MPa. Ръбовете на канала в главината се смачкват, шпонката се разхлабва и започва да удря. ${
          tooLongForHub
            ? `Трябва шпонка от ${nb(j.Lreq, 0)} mm – по-дълга от цялата главина (${PULLEY.hubL} mm). Нужни са две шпонки на 180°, шлицово съединение (тук ${nb(j.splineP, 1)} MPa) или по-дебел вал.`
            : `Нужна е шпонка от поне ${nb(j.Lreq, 0)} mm (форма ${j.cfg.form}).`
        }`,
        `The pressure on the key is ${pe} MPa, and a ${hub.en} hub takes ${j.pAllow} MPa. The edges of the keyway in the hub are crushed, the key works loose and starts to hammer. ${
          tooLongForHub
            ? `It needs a key of ${ne(j.Lreq, 0)} mm – longer than the whole hub (${PULLEY.hubL} mm). Two keys at 180°, a spline (here ${ne(j.splineP, 1)} MPa) or a thicker shaft are needed.`
            : `A key of at least ${ne(j.Lreq, 0)} mm is needed (form ${j.cfg.form}).`
        }`,
      ),
    });
  } else if (j.p > 0.85 * j.pAllow) {
    w.push({
      level: 'warn',
      text: L(
        `Близо до границата: ${p} MPa от допустимите ${j.pAllow} MPa. Удар при пускане или по-тежък режим ще смачка канала.`,
        `Close to the limit: ${pe} MPa of the allowed ${j.pAllow} MPa. A shock at start-up or a heavier duty will crush the keyway.`,
      ),
    });
  }
  if (j.cfg.form !== 'B') {
    w.push({
      level: 'info',
      text: L(
        `Шпонка форма ${j.cfg.form}: заоблените краища не носят, затова носещата дължина е lw = ${nb(j.lw, 0)} mm, а не ${j.cfg.L} mm.`,
        `A form ${j.cfg.form} key: the round ends do not bear, so the bearing length is lw = ${ne(j.lw, 0)} mm, not ${j.cfg.L} mm.`,
      ),
    });
  }
  w.push({
    level: 'info',
    text: L(
      `Срязването на шпонката е само τ = ${nb(j.tau, 1)} MPa – шпонката от C45 издържа много повече. При призматичната шпонка решава натискът в главината, където шпонката стърчи само h − t1 = ${nb(KEY.h - KEY.t1, 0)} mm.`,
      `The shear of the key is only τ = ${ne(j.tau, 1)} MPa – a C45 key takes far more. With a parallel key the pressure in the hub decides, where the key stands out only h − t1 = ${ne(KEY.h - KEY.t1, 0)} mm.`,
    ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn')) {
    w.unshift({
      level: 'ok',
      text: L(
        `Шпонката издържа: p = ${p} MPa ≤ ${j.pAllow} MPa (${hub.bg}), S = ${nb(j.safety, 2)}. Достатъчна би била и шпонка от ${nb(j.Lreq, 0)} mm.`,
        `The key holds: p = ${pe} MPa ≤ ${j.pAllow} MPa (${hub.en}), S = ${ne(j.safety, 2)}. A key of ${ne(j.Lreq, 0)} mm would be enough too.`,
      ),
    });
  }
  return w;
}

export function createLab(build: (j: KeyJoint) => Mechanism): LabDef {
  const D0 = DEFAULT_CONFIG;
  const v = (power: number, rpm: number, L0: number, form: number, hub: number) => ({ power, rpm, L: L0, form, hub });
  return {
    title: L('Лаборатория: шпонката и главината', 'Lab: the key and the hub'),
    intro: L(
      'Задай задвижването (мощност и обороти), дължината и формата на шпонката и от какво е главината. Моделът се построява наново, а проверките отдолу показват дали каналът в главината издържа натиска.',
      'Set the drive (power and speed), the length and form of the key and what the hub is made of. The model is built again, and the checks below show whether the keyway in the hub takes the pressure.',
    ),
    params: [
      {
        id: 'power',
        label: L('Мощност P', 'Power P'),
        kind: 'range',
        min: 2,
        max: 30,
        step: 0.5,
        default: D0.power,
        format: (x) => `${nb(x, 1)} kW`,
      },
      {
        id: 'rpm',
        label: L('Обороти n', 'Speed n'),
        kind: 'choice',
        options: [480, 960, 1450, 2900],
        default: D0.rpm,
        format: (x) => `${x} min⁻¹`,
        hint: L('Същата мощност при по-малко обороти дава по-голям момент', 'The same power at a lower speed gives a larger torque'),
      },
      {
        id: 'L',
        label: L('Дължина на шпонката L', 'Key length L'),
        kind: 'choice',
        options: KEY_LENGTHS,
        default: D0.L,
        format: (x) => `${x} mm`,
        hint: L(`Главината е дълга ${PULLEY.hubL} mm`, `The hub is ${PULLEY.hubL} mm long`),
      },
      {
        id: 'form',
        label: L('Форма на шпонката', 'Key form'),
        kind: 'choice',
        options: [1, 2, 3],
        default: FORMS.indexOf(D0.form) + 1,
        format: (x) => formOf(x),
        hint: L('A – двата края заоблени, B – прави, C – единият заоблен', 'A – both ends round, B – square, C – one end round'),
      },
      {
        id: 'hub',
        label: L('Материал на главината', 'Hub material'),
        kind: 'choice',
        options: [1, 2],
        default: 1,
        format: (x) => lt(x === 2 ? L('Чугун (55 MPa)', 'Cast iron (55 MPa)') : L('Стомана (100 MPa)', 'Steel (100 MPa)')),
      },
    ],
    presets: [
      { label: L('Моделът: 15 kW, B 40, стомана', 'The model: 15 kW, B 40, steel'), values: v(15, 960, 40, 2, 1) },
      { label: L('Чугунена главина', 'Cast iron hub'), values: v(15, 960, 40, 2, 2) },
      { label: L('Чугун, 7,5 kW', 'Cast iron, 7.5 kW'), values: v(7.5, 960, 40, 2, 2) },
      { label: L('Форма A, същата дължина', 'Form A, same length'), values: v(15, 960, 40, 1, 1) },
      { label: L('Къса шпонка 25 mm', 'Short key 25 mm'), values: v(15, 960, 25, 2, 1) },
      { label: L('Бавен ход 480 min⁻¹', 'Slow drive 480 min⁻¹'), values: v(15, 480, 45, 2, 1) },
    ],
    evaluate(x) {
      const L0 = KEY_LENGTHS.includes(x.L) ? x.L : D0.L;
      const j = analyse({ power: x.power, rpm: x.rpm, L: L0, form: formOf(x.form), hub: hubOf(x.hub) });
      const values = [
        { label: L('Момент T = 9549·P / n', 'Torque T = 9549·P / n'), value: `${nb(j.T, 1)} N·m` },
        { label: L('Сила по шпонката F = 2T / d', 'Force on the key F = 2T / d'), value: `${nb(j.F / 1000, 2)} kN` },
        { label: L('Носеща дължина lw', 'Bearing length lw'), value: `${nb(j.lw, 0)} mm` },
        { label: L('Натиск в главината p', 'Pressure in the hub p'), value: `${nb(j.p, 1)} MPa` },
        { label: L('Допустим натиск', 'Allowed pressure'), value: `${j.pAllow} MPa` },
        { label: L('Сигурност S = p_доп / p', 'Safety S = p_allow / p'), value: nb(j.safety, 2) },
        { label: L('Натиск във вала (t1)', 'Pressure in the shaft (t1)'), value: `${nb(j.pShaft, 1)} MPa` },
        { label: L('Срязване на шпонката τ', 'Shear of the key τ'), value: `${nb(j.tau, 1)} MPa` },
        { label: L('Нужна дължина L', 'Length needed L'), value: `${nb(j.Lreq, 0)} mm` },
        { label: L('Шлици 6 × 26 × 30, същата дължина', 'Spline 6 × 26 × 30, same length'), value: `${nb(j.splineP, 1)} MPa` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
