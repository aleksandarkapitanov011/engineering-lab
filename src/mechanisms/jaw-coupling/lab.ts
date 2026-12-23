/**
 * Parameter lab of the jaw coupling: the power and speed of the motor, the operating factor of the driven machine,
 * the temperature at the spider, how far the two shafts are out of line, and the hardness of the spider. Every
 * change rebuilds the drive and checks what sizes a flexible coupling: the rated torque against T·KA·St, the start
 * against the maximum torque, the offset against what the spider takes at this speed, and the keys in the hubs.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { BORE, COUPLING, DEFAULT_CONFIG, KAS, KEY_MOTOR, KEY_PUMP, P_ALLOW_KEY, RPMS, START_RATIO, analyse, type CouplingJoint, type Shore } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const deg = (rad: number): number => (rad * 180) / Math.PI;

/** The spider hardnesses of the lab's choice, by index. */
const SHORES: Shore[] = [92, 98];

/** Checks a value against its limit: an error over it, a warning over 85 % of it. */
function limitCheck(w: LabWarning[], v: number, limit: number, over: LText, near: LText): void {
  if (v > limit) w.push({ level: 'error', text: over });
  else if (v > 0.85 * limit) w.push({ level: 'warn', text: near });
}

export function checksOf(j: CouplingJoint): LabWarning[] {
  const w: LabWarning[] = [];
  const g = j.grade;
  const sh = j.cfg.shore;
  // The size: T·KA·St against the rated torque of the spider.
  limitCheck(
    w,
    j.Treq,
    g.TKN,
    L(
      `Нужни са T·KA·St = ${nb(j.T, 1)}·${nb(j.cfg.KA, 2)}·${nb(j.St, 2)} = ${nb(j.Treq, 0)} N·m, а звездата ${sh} Shore A носи T_KN = ${g.TKN} N·m. Краката се претоварват и се стопяват от вътрешното триене: трябва по-твърда звезда или по-голям размер.`,
      `T·KA·St = ${ne(j.T, 1)}·${ne(j.cfg.KA, 2)}·${ne(j.St, 2)} = ${ne(j.Treq, 0)} N·m is needed, and the ${sh} Shore A spider carries T_KN = ${g.TKN} N·m. The legs are overloaded and melt from their own internal friction: a harder spider or a larger size is needed.`,
    ),
    L(`Размерът е близо до границата: ${nb(j.Treq, 0)} от ${g.TKN} N·m.`, `The size is close to its limit: ${ne(j.Treq, 0)} of ${g.TKN} N·m.`),
  );
  // The start: the peak torque of the motor against the maximum torque.
  const peak = j.Tstart * j.St;
  limitCheck(
    w,
    peak,
    g.TKmax,
    L(
      `При пускане двигателят дава около ${nb(START_RATIO, 1)}·T = ${nb(j.Tstart, 0)} N·m, с температурата ${nb(peak, 0)} N·m – над T_Kmax = ${g.TKmax} N·m. Всяко пускане смачква краката.`,
      `At start the motor gives about ${ne(START_RATIO, 1)}·T = ${ne(j.Tstart, 0)} N·m, with the temperature ${ne(peak, 0)} N·m – above T_Kmax = ${g.TKmax} N·m. Every start crushes the legs.`,
    ),
    L(`Пусковият момент е близо до T_Kmax: ${nb(peak, 0)} от ${g.TKmax} N·m.`, `The starting torque is close to T_Kmax: ${ne(peak, 0)} of ${g.TKmax} N·m.`),
  );
  // Temperature.
  if (j.cfg.tempC >= 70)
    w.push({
      level: 'warn',
      text: L(
        `При ${j.cfg.tempC} °C полиуретанът е ${j.cfg.tempC >= 80 ? 'на' : 'близо до'} горната си граница от 80 °C (St = ${nb(j.St, 2)}). Звездата старее бързо – проверете вентилацията около съединителя.`,
        `At ${j.cfg.tempC} °C the polyurethane is ${j.cfg.tempC >= 80 ? 'at' : 'close to'} its upper limit of 80 °C (St = ${ne(j.St, 2)}). The spider ages fast – check the ventilation round the coupling.`,
      ),
    });
  // Misalignment against what the spider takes at this speed.
  if (j.cfg.radial > 0)
    limitCheck(
      w,
      j.cfg.radial,
      j.allowRadial,
      L(
        `Осите са разминати с ${nb(j.cfg.radial, 2)} mm, а при ${j.cfg.rpm} min⁻¹ звездата поема ${nb(j.allowRadial, 2)} mm. Краката се огъват при всеки оборот, загряват и се напукват, а лагерите на двете машини носят ${nb(j.Fmis, 0)} N, които обикалят с вала.`,
        `The axes are ${ne(j.cfg.radial, 2)} mm apart, and at ${j.cfg.rpm} min⁻¹ the spider takes ${ne(j.allowRadial, 2)} mm. The legs flex every turn, warm up and crack, and the bearings of both machines carry ${ne(j.Fmis, 0)} N that run round with the shaft.`,
      ),
      L(
        `Разминаването ${nb(j.cfg.radial, 2)} mm е близо до допустимото ${nb(j.allowRadial, 2)} mm при ${j.cfg.rpm} min⁻¹. Цели се около една четвърт от него.`,
        `The offset of ${ne(j.cfg.radial, 2)} mm is close to the ${ne(j.allowRadial, 2)} mm allowed at ${j.cfg.rpm} min⁻¹. Aim at about a quarter of it.`,
      ),
    );
  // The keys in the hubs.
  for (const [p, name] of [
    [j.keyMotorP, L(`шпонката на двигателя (ø${BORE.motor}, ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L})`, `the motor key (ø${BORE.motor}, ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L})`)],
    [j.keyPumpP, L(`шпонката на помпата (ø${BORE.pump}, ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L})`, `the pump key (ø${BORE.pump}, ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L})`)],
  ] as [number, LText][])
    limitCheck(
      w,
      p,
      P_ALLOW_KEY,
      L(
        `Натискът по ${name.bg} е ${nb(p, 1)} MPa при допустими ${P_ALLOW_KEY} MPa: каналът в главината се смачква по-рано от звездата.`,
        `The pressure on ${name.en} is ${ne(p, 1)} MPa against the ${P_ALLOW_KEY} MPa allowed: the keyway in the hub is crushed before the spider gives.`,
      ),
      L(`Натискът по ${name.bg} е близо до границата: ${nb(p, 1)} от ${P_ALLOW_KEY} MPa.`, `The pressure on ${name.en} is close to its limit: ${ne(p, 1)} of ${P_ALLOW_KEY} MPa.`),
    );
  // Speed of the size.
  if (j.cfg.rpm > COUPLING.nMax)
    w.push({ level: 'error', text: L(`${j.cfg.rpm} min⁻¹ е над ${COUPLING.nMax} min⁻¹ за този размер.`, `${j.cfg.rpm} min⁻¹ is above the ${COUPLING.nMax} min⁻¹ of this size.`) });
  // What the harder spider costs.
  if (sh === 98)
    w.push({
      level: 'info',
      text: L(
        `Звездата 98 Shore A носи ${g.TKN} вместо ${COUPLING.TKN} N·m, но е ${nb(j.CT / analyse({ ...j.cfg, shore: 92 }).CT, 1)} пъти по-корава: гаси по-малко удари, поема само ${nb(j.allowRadial, 2)} mm разминаване и натиска лагерите по-силно при същата несъосност.`,
        `The 98 Shore A spider carries ${g.TKN} instead of ${COUPLING.TKN} N·m, but it is ${ne(j.CT / analyse({ ...j.cfg, shore: 92 }).CT, 1)} times stiffer: it damps fewer shocks, takes only ${ne(j.allowRadial, 2)} mm of offset and pushes the bearings harder for the same misalignment.`,
      ),
    });
  w.push({
    level: 'info',
    text: L(
      `Звездата се усуква с φ = T/C_T = ${nb(deg(j.twist), 2)}°: всеки натоварен крак е свит с ${nb(j.squeeze, 2)} mm. Помпата изостава от двигателя с толкова, но върти със същите обороти.`,
      `The spider twists by φ = T/C_T = ${ne(deg(j.twist), 2)}°: each loaded leg is squeezed by ${ne(j.squeeze, 2)} mm. The pump lags the motor by that much, but turns at the same speed.`,
    ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Съединителят издържа: ${nb(j.Treq, 0)} от ${g.TKN} N·m (резерв ${nb(j.safety, 1)}), при пускане ${nb(peak, 0)} от ${g.TKmax} N·m; натиск по краката ${nb(j.p, 2)} MPa.`,
        `The coupling holds: ${ne(j.Treq, 0)} of ${g.TKN} N·m (a margin of ${ne(j.safety, 1)}), at start ${ne(peak, 0)} of ${g.TKmax} N·m; pressure on the legs ${ne(j.p, 2)} MPa.`,
      ),
    });
  return w;
}

export function createLab(build: (j: CouplingJoint) => Mechanism): LabDef {
  const D0 = DEFAULT_CONFIG;
  const v = (power: number, rpm: number, KA: number, tempC: number, radial: number, shore: number) => ({ power, rpm, KA, tempC, radial, shore });
  return {
    title: L('Лаборатория: съединителят', 'Lab: the coupling'),
    intro: L(
      'Задай двигателя, каква машина върти, колко е топло около съединителя, колко са разминати осите и колко твърда е звездата. Задвижването се построява наново, а проверките отдолу показват дали размерът стига, какво става при пускане и какво стига до лагерите.',
      'Set the motor, the machine it drives, how warm it is round the coupling, how far the axes are apart and how hard the spider is. The drive is built again, and the checks below show whether the size is enough, what happens at start and what reaches the bearings.',
    ),
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1.5, max: 22, step: 0.5, default: D0.power, format: (x) => `${nb(x, 1)} kW` },
      {
        id: 'rpm',
        label: L('Обороти n', 'Speed n'),
        kind: 'choice',
        options: RPMS,
        default: D0.rpm,
        format: (x) => `${x} min⁻¹`,
        hint: L('Шест-, четири- или двуполюсен двигател: по-малко обороти – по-голям момент', 'A six-, four- or two-pole motor: fewer revolutions – a larger torque'),
      },
      {
        id: 'KA',
        label: L('Коефициент на режима KA', 'Operating factor KA'),
        kind: 'choice',
        options: KAS,
        default: D0.KA,
        format: (x) => nb(x, 2),
        hint: L('1,0 вентилатор, 1,25 центробежна помпа, 1,5 транспортьор, 1,75 бутален компресор, 2,0 трошачка', '1.0 fan, 1.25 centrifugal pump, 1.5 conveyor, 1.75 piston compressor, 2.0 crusher'),
      },
      { id: 'tempC', label: L('Температура при звездата', 'Temperature at the spider'), kind: 'range', min: 20, max: 80, step: 5, default: D0.tempC, format: (x) => `${x} °C` },
      {
        id: 'radial',
        label: L('Радиално разминаване ΔKr', 'Radial offset ΔKr'),
        kind: 'range',
        min: 0,
        max: 0.4,
        step: 0.01,
        default: D0.radial,
        format: (x) => `${nb(x, 2)} mm`,
        hint: L('Колко са отместени осите на двигателя и помпата след монтажа', 'How far the axes of the motor and the pump are apart after fitting'),
      },
      {
        id: 'shore',
        label: L('Звезда', 'Spider'),
        kind: 'choice',
        options: [0, 1],
        default: 0,
        format: (x) => `${SHORES[x] ?? 92} Shore A`,
        hint: L('По-твърдата звезда носи повече, но гаси по-малко', 'A harder spider carries more, but damps less'),
      },
    ],
    presets: [
      { label: L('Моделът: 7,5 kW, помпа', 'The model: 7.5 kW, pump'), values: v(D0.power, D0.rpm, D0.KA, D0.tempC, 0, 0) },
      { label: L('Трошачка 11 kW при 60 °C', 'Crusher 11 kW at 60 °C'), values: v(11, D0.rpm, 2, 60, 0, 0) },
      { label: L('Лошо центриране: 0,3 mm', 'Poor alignment: 0.3 mm'), values: v(D0.power, D0.rpm, D0.KA, D0.tempC, 0.3, 0) },
      { label: L('Двуполюсен, 0,15 mm', 'Two-pole, 0.15 mm'), values: v(D0.power, 2900, D0.KA, D0.tempC, 0.15, 0) },
      { label: L('22 kW с 98 Shore A', '22 kW with 98 Shore A'), values: v(22, D0.rpm, D0.KA, D0.tempC, 0, 1) },
      { label: L('Горещо: 80 °C', 'Hot: 80 °C'), values: v(D0.power, D0.rpm, D0.KA, 80, 0, 0) },
    ],
    evaluate(x) {
      const rpm = RPMS.includes(x.rpm) ? x.rpm : D0.rpm;
      const KA = KAS.includes(x.KA) ? x.KA : D0.KA;
      const tempC = Math.min(80, Math.max(20, x.tempC));
      const j = analyse({ power: x.power, rpm, KA, tempC, radial: Math.max(0, x.radial), shore: SHORES[x.shore] ?? 92 });
      const values = [
        { label: L('Момент T = 9549·P / n', 'Torque T = 9549·P / n'), value: `${nb(j.T, 1)} N·m` },
        { label: L('Температурен коефициент St', 'Temperature factor St'), value: nb(j.St, 2) },
        { label: L('Нужен T·KA·St / T_KN', 'Needed T·KA·St / T_KN'), value: `${nb(j.Treq, 0)} / ${j.grade.TKN} N·m` },
        { label: L('Пускане ×St / T_Kmax', 'Start ×St / T_Kmax'), value: `${nb(j.Tstart * j.St, 0)} / ${j.grade.TKmax} N·m` },
        { label: L('Сила и натиск на крак', 'Force and pressure on a leg'), value: `${nb(j.legF, 0)} N, ${nb(j.p, 2)} MPa` },
        { label: L('Коравина C_T, усукване φ', 'Stiffness C_T, twist φ'), value: `${nb(j.CT, 0)} N·m/rad, ${nb(deg(j.twist), 2)}°` },
        { label: L('Допустимо ΔKr при n', 'Offset allowed at n'), value: `${nb(j.allowRadial, 2)} mm` },
        { label: L('Сила в лагерите от ΔKr', 'Force on the bearings from ΔKr'), value: `${nb(j.Fmis, 0)} N` },
        { label: L('Шпонки: двигател / помпа', 'Keys: motor / pump'), value: `${nb(j.keyMotorP, 1)} / ${nb(j.keyPumpP, 1)} MPa` },
        { label: L('Обиколна скорост', 'Peripheral speed'), value: `${nb(j.v, 1)} m/s` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
