/**
 * Parameter lab of the V-belt drive: the power and the speed of the motor, the service factor of the fan and how hard
 * the fitter tensioned the belts. Every change runs the catalogue method again (the belts needed, the forces, the
 * static tension) and checks the running drive: the number of grooves, the grip at the rated power and at the start,
 * the pull on the motor shaft, the life of the fan bearings and the belt speed. The pulleys and the belt length stay
 * those of the model (ø140 / ø200, SPA 1400, two grooves).
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { BEARING, L10H_REQUIRED, MOTOR_LEVER, beltState } from './loads';
import { CFG0, KS, START_RATIO, driveFor, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** Grooves in the pulleys of the model. */
export const GROOVES = 2;
/** Motor speeds of the lab: six-, four- and two-pole. */
export const RPMS = [960, 1450, 2900];
/** Service factors Ks of the method (fan … crusher, 16–24 h a day). */
export const KSS = [1, 1.1, 1.2, 1.3, 1.4, 1.5];
/** Highest rim speed of grey cast-iron pulleys, m/s. */
export const V_MAX = 30;

/** The model's drive rebuilt for another motor, service factor and tension of the fitter (k·T₀). */
export function labDrive(power: number, rpm: number, Ks: number): Drive {
  return driveFor({ ...CFG0, power, rpm, Ks });
}

export function checksOf(d: Drive, k: number): LabWarning[] {
  const w: LabWarning[] = [];
  const s = beltState(d, d.cfg.power, k);
  const start = beltState(d, d.cfg.power * START_RATIO, k);
  // The belts the method asks for against the grooves of the pulleys.
  if (d.z > GROOVES)
    w.push({
      level: 'error',
      text: L(
        `Методът иска z = ${nb(d.zExact, 2)} → ${d.z} ремъка, а шайбите имат ${GROOVES} канала. С ${GROOVES} ремъка всеки носи ${nb((100 * d.zExact) / GROOVES, 0)} % от допустимото – приплъзват, нагряват се и се износват за седмици. Нужни са шайби с ${d.z} канала или по-голяма малка шайба (по-голяма скорост и по-малко огъване на ремъка).`,
        `The method asks for z = ${ne(d.zExact, 2)} → ${d.z} belts, and the pulleys have ${GROOVES} grooves. With ${GROOVES} belts each carries ${ne((100 * d.zExact) / GROOVES, 0)} % of its rating – they slip, warm up and wear out in weeks. Pulleys with ${d.z} grooves are needed, or a larger small pulley (a faster belt that bends less).`,
      ),
    });
  else if (d.z < GROOVES)
    w.push({
      level: 'info',
      text: L(
        `Стига и ${d.z} ремък (z = ${nb(d.zExact, 2)}). Вторият канал остава за резерв – или шайбите могат да са по-тесни и по-евтини.`,
        `${d.z} belt is enough (z = ${ne(d.zExact, 2)}). The second groove is a reserve – or the pulleys could be narrower and cheaper.`,
      ),
    });
  // The grip at the rated power.
  if (s.slipSafety < 0.99)
    w.push({
      level: 'error',
      text: L(
        `При ${nb(k, 2)}·T₀ ремъците могат да дърпат ${nb(s.FuMax, 0)} N, а при ${nb(d.cfg.power, 1)} kW трябва да дърпат ${nb(s.Fu, 0)} N. Приплъзват постоянно: свирят, гланцират страните си и изгарят, а вентилаторът се върти по-бавно. Ремъците се опъват поне до T₀ = ${nb(d.forces.T0, 0)} N.`,
        `At ${ne(k, 2)}·T₀ the belts can pull ${ne(s.FuMax, 0)} N, and at ${ne(d.cfg.power, 1)} kW they must pull ${ne(s.Fu, 0)} N. They slip all the time: they squeal, glaze their sides and burn, and the fan turns slower. The belts are tensioned to at least T₀ = ${ne(d.forces.T0, 0)} N.`,
      ),
    });
  else if (s.slipSafety < d.cfg.Ks - 0.01)
    w.push({
      level: 'warn',
      text: L(
        `Резервът срещу приплъзване е ${nb(s.slipSafety, 2)}, по-малък от Ks = ${nb(d.cfg.Ks, 2)}: при по-тежък режим или след като ремъците се поразтегнат, ще започнат да приплъзват.`,
        `The reserve against slip is ${ne(s.slipSafety, 2)}, less than Ks = ${ne(d.cfg.Ks, 2)}: under a heavier duty, or once the belts have stretched a little, they will begin to slip.`,
      ),
    });
  // Over-tension.
  if (k > 1.5)
    w.push({
      level: 'warn',
      text: L(
        `${nb(k, 2)}·T₀ е над 1,5·T₀ за нов комплект. Ремъците се разтягат и стареят по-бързо, а валовете и лагерите носят ${nb(s.shaftLoad, 0)} вместо ${nb(beltState(d, d.cfg.power, 1).shaftLoad, 0)} N.`,
        `${ne(k, 2)}·T₀ is above the 1.5·T₀ of a new set. The belts stretch and age faster, and the shafts and the bearings carry ${ne(s.shaftLoad, 0)} instead of ${ne(beltState(d, d.cfg.power, 1).shaftLoad, 0)} N.`,
      ),
    });
  // The fan bearings.
  if (s.lifeFront < L10H_REQUIRED)
    w.push({
      level: s.lifeFront < 0.5 * L10H_REQUIRED ? 'error' : 'warn',
      text: L(
        `Предният лагер ${BEARING.name} носи ${nb(s.front, 0)} N и издържа L10h = ${nb(s.lifeFront / 1000, 0)}·10³ h – по-малко от ${nb(L10H_REQUIRED / 1000, 0)}·10³ h за вентилатор, който работи денонощно. Силата на ремъците е тази, която го износва, не теглото на колелото.`,
        `The front bearing ${BEARING.name} carries ${ne(s.front, 0)} N and lasts L10h = ${ne(s.lifeFront / 1000, 0)}·10³ h – less than the ${ne(L10H_REQUIRED / 1000, 0)}·10³ h of a fan that runs day and night. It is the pull of the belts that wears it out, not the weight of the impeller.`,
      ),
    });
  // The motor shaft end.
  if (s.shaftLoad > s.motorFrAllowed)
    w.push({
      level: 'error',
      text: L(
        `Ремъците дърпат вала на двигателя с ${nb(s.shaftLoad, 0)} N на ${nb(MOTOR_LEVER, 1)} mm от рамото, а двигателят е за ${nb(s.motorFrAllowed, 0)} N там. Предният му лагер ще се износи рано, а валът може да се скъса от умора.`,
        `The belts pull the motor shaft with ${ne(s.shaftLoad, 0)} N at ${ne(MOTOR_LEVER, 1)} mm from the shoulder, and the motor is rated for ${ne(s.motorFrAllowed, 0)} N there. Its front bearing will wear early, and the shaft may break from fatigue.`,
      ),
    });
  // Belt speed.
  if (d.v > V_MAX)
    w.push({
      level: 'error',
      text: L(`Ремъкът тича с ${nb(d.v, 1)} m/s – над ${V_MAX} m/s за чугунени шайби.`, `The belt runs at ${ne(d.v, 1)} m/s – above the ${V_MAX} m/s of cast-iron pulleys.`),
    });
  // The fan's own law: its power grows with the cube of its speed.
  if (d.cfg.rpm !== CFG0.rpm) {
    const r = (d.cfg.rpm / CFG0.rpm) ** 3;
    w.push({
      level: d.cfg.rpm > CFG0.rpm ? 'warn' : 'info',
      text: L(
        `Вентилаторът вече върти с ${nb(d.n2, 0)} min⁻¹. Мощността му расте с куба на оборотите: същото колело иска ${nb(r, 2)} пъти мощността от ${CFG0.rpm} min⁻¹. ${d.cfg.rpm > CFG0.rpm ? 'Двигателят трябва да е много по-голям – или шайбите се сменят, за да остане n₂ същото.' : 'Двигателят е по-голям от нужното.'}`,
        `The fan now turns at ${ne(d.n2, 0)} min⁻¹. Its power grows with the cube of the speed: the same impeller needs ${ne(r, 2)} times the power of ${CFG0.rpm} min⁻¹. ${d.cfg.rpm > CFG0.rpm ? 'The motor must be much larger – or the pulleys are changed so that n₂ stays the same.' : 'The motor is larger than needed.'}`,
      ),
    });
  }
  // The start.
  w.push({
    level: 'info',
    text: start.slipSafety < 1 ? L(
      `При пускане направо двигателят дърпа до ${nb(START_RATIO, 1)}·T = ${nb(start.T1, 0)} N·m, а ремъците държат ${nb(s.Tgrip, 0)} N·m: колелото има голяма инерция и ремъците се хлъзгат за миг – кратко изсвирване при пускане е нормално. Ако свирят по-дълго, опъването е паднало.`,
      `At a direct start the motor pulls up to ${ne(START_RATIO, 1)}·T = ${ne(start.T1, 0)} N·m, and the belts hold ${ne(s.Tgrip, 0)} N·m: the impeller has a large inertia and the belts slip for a moment – a short squeal at start is normal. If they squeal longer, the tension has dropped.`,
    ) : L(
      `Ремъците държат ${nb(s.Tgrip, 0)} N·m – повече от ${nb(start.T1, 0)} N·m при пускане направо: тръгват без да свирят.`,
      `The belts hold ${ne(s.Tgrip, 0)} N·m – more than the ${ne(start.T1, 0)} N·m of a direct start: they start without a squeal.`,
    ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Предавката работи: ${d.z} ремъка SPA, резерв срещу приплъзване ${nb(s.slipSafety, 2)}, ${nb(s.shaftLoad, 0)} N по валовете, предният лагер L10h = ${nb(s.lifeFront / 1000, 0)}·10³ h.`,
        `The drive works: ${d.z} SPA belts, a reserve of ${ne(s.slipSafety, 2)} against slip, ${ne(s.shaftLoad, 0)} N on the shafts, the front bearing L10h = ${ne(s.lifeFront / 1000, 0)}·10³ h.`,
      ),
    });
  return w;
}

export function createLab(build: (d: Drive) => Mechanism): LabDef {
  const v = (power: number, rpm: number, Ks: number, k: number) => ({ power, rpm, Ks, k });
  return {
    title: L('Лаборатория: предавката', 'Lab: the drive'),
    intro: L(
      'Задай двигателя, колко тежък е режимът на вентилатора и колко силно монтажникът е опънал ремъците. Методът от каталога смята наново колко ремъка трябват и какво е най-малкото опъване T₀, а проверките отдолу показват дали ремъците държат, какво стига до лагерите и до вала на двигателя. Шайбите ø140 / ø200 и ремъците SPA 1400 остават тези на модела.',
      'Set the motor, how heavy the duty of the fan is and how hard the fitter tensioned the belts. The catalogue method works out again how many belts are needed and the least tension T₀, and the checks below show whether the belts grip and what reaches the bearings and the motor shaft. The ø140 / ø200 pulleys and the SPA 1400 belts stay those of the model.',
    ),
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1.5, max: 15, step: 0.5, default: CFG0.power, format: (x) => `${nb(x, 1)} kW` },
      {
        id: 'rpm',
        label: L('Обороти на двигателя n₁', 'Motor speed n₁'),
        kind: 'choice',
        options: RPMS,
        default: CFG0.rpm,
        format: (x) => `${x} min⁻¹`,
        hint: L('Шест-, четири- или двуполюсен двигател', 'A six-, four- or two-pole motor'),
      },
      {
        id: 'Ks',
        label: L('Коефициент на режима Ks', 'Service factor Ks'),
        kind: 'choice',
        options: KSS,
        default: KS,
        format: (x) => nb(x, 1),
        hint: L('1,0–1,1 вентилатор 8 h; 1,2 вентилатор денонощно; 1,4 транспортьор; 1,5 трошачка', '1.0–1.1 fan 8 h; 1.2 fan day and night; 1.4 conveyor; 1.5 crusher'),
      },
      {
        id: 'k',
        label: L('Опъване при монтажа T / T₀', 'Tension as fitted T / T₀'),
        kind: 'range',
        min: 0.5,
        max: 2,
        step: 0.05,
        default: 1,
        format: (x) => `${nb(x, 2)}·T₀`,
        hint: L('1 – най-малкото по чертеж; нов комплект до 1,5', '1 – the least on the drawing; a new set up to 1.5'),
      },
    ],
    presets: [
      { label: L('Моделът: 7,5 kW, T₀', 'The model: 7.5 kW, T₀'), values: v(CFG0.power, CFG0.rpm, KS, 1) },
      { label: L('Нов комплект: 1,5·T₀', 'A new set: 1.5·T₀'), values: v(CFG0.power, CFG0.rpm, KS, 1.5) },
      { label: L('Отпуснати: 0,7·T₀', 'Slack: 0.7·T₀'), values: v(CFG0.power, CFG0.rpm, KS, 0.7) },
      { label: L('Пренапънати: 2·T₀', 'Over-tight: 2·T₀'), values: v(CFG0.power, CFG0.rpm, KS, 2) },
      { label: L('11 kW със същите шайби', '11 kW on the same pulleys'), values: v(11, CFG0.rpm, KS, 1) },
      { label: L('Двуполюсен двигател', 'A two-pole motor'), values: v(CFG0.power, 2900, KS, 1) },
    ],
    evaluate(x) {
      const rpm = RPMS.includes(x.rpm) ? x.rpm : CFG0.rpm;
      const Ks = KSS.includes(x.Ks) ? x.Ks : KS;
      const k = Math.min(2, Math.max(0.5, x.k ?? 1));
      const d = labDrive(Math.max(0.5, x.power), rpm, Ks);
      const s = beltState(d, d.cfg.power, k);
      const values = [
        { label: L('Момент на двигателя T₁', 'Motor torque T₁'), value: `${nb(d.T1, 1)} N·m` },
        { label: L('Отношение i, обороти на вентилатора n₂', 'Ratio i, fan speed n₂'), value: `${nb(d.i, 2)}, ${nb(d.n2, 0)} min⁻¹` },
        { label: L('Скорост на ремъка v', 'Belt speed v'), value: `${nb(d.v, 2)} m/s` },
        { label: L('Изчислителна мощност P·Ks', 'Design power P·Ks'), value: `${nb(d.Pd, 2)} kW` },
        { label: L('Един ремък носи (P_N + ΔP)·c₁·c₃', 'One belt carries (P_N + ΔP)·c₁·c₃'), value: `${nb(d.Pbelt, 2)} kW` },
        { label: L('Ремъци: нужни / в шайбите', 'Belts: needed / in the pulleys'), value: `${nb(d.zExact, 2)} → ${d.z} / ${GROOVES}` },
        { label: L('Опъване на ремък T₀ / при монтажа', 'Tension per belt T₀ / as fitted'), value: `${nb(d.forces.T0, 0)} / ${nb(s.Tfit, 0)} N` },
        { label: L('Проверка: провисване / сила', 'Test: deflection / force'), value: `${nb(d.deflection, 1)} mm / ${nb(d.testMin, 1)}–${nb(d.testMax, 1)} N` },
        { label: L('Клонове при работа F₁ / F₂', 'Strands running F₁ / F₂'), value: `${nb(s.F1, 0)} / ${nb(s.F2, 0)} N` },
        { label: L('Резерв срещу приплъзване', 'Reserve against slip'), value: `${nb(s.slipSafety, 2)} (${nb(s.Tgrip, 0)} N·m)` },
        { label: L('Сила по валовете', 'Load on the shafts'), value: `${nb(s.shaftLoad, 0)} N` },
        { label: L(`Преден лагер ${BEARING.name}: сила, L10h`, `Front bearing ${BEARING.name}: load, L10h`), value: `${nb(s.front, 0)} N, ${nb(s.lifeFront / 1000, 0)}·10³ h` },
      ];
      return { values, warnings: checksOf(d, k), mechanism: build(d) };
    },
  };
}
