/**
 * Parameter lab of the roller chain drive: the power of the motor, the ratio of the gear unit (and so the speed of
 * the small sprocket), the service factor of the driven machine and the sag the fitter left. Every change works the
 * drive out again – the rated power of the chain on 19 teeth, the pull, the slack side from the sag – and checks it:
 * the chain against its rating, its static strength running and at a start, the wear of the joints, the lubrication
 * the speed needs, the load on the output shaft of the gear unit, the drum bearings and the grip of the conveyor belt
 * on the drum. The sprockets, the chain 16A-1 and its 88 links stay those of the model.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { BEARING, DRUM_BODY, GEAR_LEVER, L10H_REQUIRED, chainState, jointAllowed, lubricationFor } from './loads';
import { CFG0, CHAIN, D0, KS, SAG_RATIO, START_RATIO, driveFor, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** Ratios of the gear unit in the lab. */
export const GEARS = [5, 7, 10, 14];
/** Service factors Ks (ISO 10823 / ACA): smooth, moderate shocks, heavy shocks, very heavy. */
export const KSS = [1, 1.3, 1.5, 1.8];
/** Static safety of a roller chain asked for running, and the least at a start. */
export const STATIC_REQUIRED = 7;
export const START_REQUIRED = 5;
/** Sag the chain should have: between 1 and 4 % of the span is fine, 2 % the usual setting. */
export const SAG_RANGE = [0.01, 0.04];

/** The model's drive for another motor power, gear unit and service factor (the centre distance stays the model's). */
export function labDrive(power: number, gear: number, Ks: number): Drive {
  return driveFor({ ...CFG0, power, gear, Ks }, D0.a);
}

/** Conveyor belt speed on the drum, m/s. */
export const beltSpeed = (d: Drive): number => (Math.PI * DRUM_BODY.D * d.n2) / 60000;

export function checksOf(d: Drive, sag: number): LabWarning[] {
  const w: LabWarning[] = [];
  const s = chainState(d, d.cfg.power, sag);
  const governs = d.rating.linkPlate <= d.rating.rollerBush;
  // The rated power of the chain on the small sprocket.
  if (d.ratingSafety < 1)
    w.push({
      level: 'error',
      text: governs
        ? L(
            `Веригата носи ${nb(d.rating.rated, 2)} kW при ${nb(d.n1, 0)} min⁻¹, а трябва да носи P·Ks = ${nb(d.Pd, 2)} kW. Пластините ще се уморят и пукнат при отворите много преди 15 000 h. Нужна е по-голяма стъпка (20A), двуредова верига 16A-2 или по-голямо малко колело – то върти веригата по-бързо и силата пада.`,
            `The chain carries ${ne(d.rating.rated, 2)} kW at ${ne(d.n1, 0)} min⁻¹, and it must carry P·Ks = ${ne(d.Pd, 2)} kW. The plates will tire and crack at their holes long before 15,000 h. A larger pitch (20A), a duplex chain 16A-2 or a larger small sprocket is needed – it runs the chain faster and the pull falls.`,
          )
        : L(
            `Веригата носи ${nb(d.rating.rated, 2)} kW при ${nb(d.n1, 0)} min⁻¹, а трябва ${nb(d.Pd, 2)} kW. При тези обороти управляват ударите на ролките в зъбите: ролките и втулките се пукат. Нужна е по-малка стъпка или повече зъби.`,
            `The chain carries ${ne(d.rating.rated, 2)} kW at ${ne(d.n1, 0)} min⁻¹, and it must carry ${ne(d.Pd, 2)} kW. At this speed the impacts of the rollers on the teeth govern: the rollers and the bushes crack. A smaller pitch or more teeth are needed.`,
          ),
    });
  else if (d.ratingSafety < 1.1)
    w.push({
      level: 'warn',
      text: L(
        `Веригата е на ${nb(100 / d.ratingSafety, 0)} % от мощността си – резервът е малък. Лошо смазване или прах я износват бързо.`,
        `The chain runs at ${ne(100 / d.ratingSafety, 0)} % of its rating – a small margin. Poor lubrication or dust wear it out fast.`,
      ),
    });
  // Static strength.
  if (s.staticSafety < STATIC_REQUIRED)
    w.push({
      level: 'error',
      text: L(
        `Опънатият клон носи ${nb(s.F1, 0)} N – запасът до скъсване (${nb(CHAIN.Fu / 1000, 1)} kN) е ${nb(s.staticSafety, 1)}, под ${STATIC_REQUIRED}. Пластините се провличат при всеки удар и веригата се удължава.`,
        `The tight side carries ${ne(s.F1, 0)} N – the safety to breaking (${ne(CHAIN.Fu / 1000, 1)} kN) is ${ne(s.staticSafety, 1)}, under ${STATIC_REQUIRED}. The plates yield at every shock and the chain grows longer.`,
      ),
    });
  else if (s.startSafety < START_REQUIRED)
    w.push({
      level: 'warn',
      text: L(
        `При пускане направо (${nb(START_RATIO, 1)}·T) клонът носи ${nb(START_RATIO * s.F + s.F2, 0)} N – запас ${nb(s.startSafety, 1)}. Веригата не приплъзва като ремък: целият удар минава през нея. Мек пускач или честотен регулатор помагат.`,
        `At a direct start (${ne(START_RATIO, 1)}·T) the side carries ${ne(START_RATIO * s.F + s.F2, 0)} N – a safety of ${ne(s.startSafety, 1)}. A chain does not slip like a belt: the whole shock goes through it. A soft starter or a frequency inverter helps.`,
      ),
    });
  // Wear of the joints.
  const pa = jointAllowed(d.v);
  if (s.jointP > pa)
    w.push({
      level: 'warn',
      text: L(
        `Натискът в шарнирите е ${nb(s.jointP, 1)} MPa – над ${nb(pa, 0)} MPa за тази скорост. Щифтовете и втулките се износват бързо, веригата се удължава и започва да се качва по зъбите.`,
        `The pressure in the joints is ${ne(s.jointP, 1)} MPa – above ${ne(pa, 0)} MPa at this speed. The pins and the bushes wear fast, the chain grows longer and begins to ride up the teeth.`,
      ),
    });
  // Lubrication.
  const lub = lubricationFor(d.v);
  if (lub.id === 'bath' || lub.id === 'stream')
    w.push({
      level: 'warn',
      text: L(
        `При ${nb(d.v, 2)} m/s веригата иска смазване ${lub.name.bg}: капковото не стига, нужен е затворен картер с масло.`,
        `At ${ne(d.v, 2)} m/s the chain needs lubrication ${lub.name.en}: drip is not enough, a closed oil-tight casing is needed.`,
      ),
    });
  // The output shaft of the gear unit.
  if (s.shaftLoad > s.gearFrAllowed)
    w.push({
      level: 'error',
      text: L(
        `Веригата дърпа изходящия вал с ${nb(s.shaftLoad, 0)} N на ${nb(GEAR_LEVER, 1)} mm от челото, а редукторът е за ${nb(s.gearFrAllowed, 0)} N там. Лагерът му ще се износи рано, а валът може да се скъса от умора.`,
        `The chain pulls the output shaft with ${ne(s.shaftLoad, 0)} N at ${ne(GEAR_LEVER, 1)} mm from the face, and the gear unit is rated for ${ne(s.gearFrAllowed, 0)} N there. Its bearing will wear early, and the shaft may break from fatigue.`,
      ),
    });
  // The drum bearings.
  const worst = Math.min(s.lifeFront, s.lifeRear);
  if (worst < L10H_REQUIRED)
    w.push({
      level: worst < 0.5 * L10H_REQUIRED ? 'error' : 'warn',
      text: L(
        `Лагер ${BEARING.name} на барабана издържа L10h = ${nb(worst / 1000, 0)}·10³ h – под ${nb(L10H_REQUIRED / 1000, 0)}·10³ h.`,
        `A drum bearing ${BEARING.name} lasts L10h = ${ne(worst / 1000, 0)}·10³ h – under ${ne(L10H_REQUIRED / 1000, 0)}·10³ h.`,
      ),
    });
  // The conveyor belt on the drum.
  if (s.belt.Fu > s.belt.grip)
    w.push({
      level: 'error',
      text: L(
        `Лентата на транспортьора трябва да тегли ${nb(s.belt.Fu, 0)} N, а с тежестта на опъвача държи ${nb(s.belt.grip, 0)} N: тя приплъзва по барабана и гумата се изтрива. Опъвачът се натоварва повече – или барабанът се облича с керамична гума.`,
        `The conveyor belt must pull ${ne(s.belt.Fu, 0)} N, and with the weight of the take-up it grips ${ne(s.belt.grip, 0)} N: it slips on the drum and the lagging wears. The take-up is loaded more – or the drum gets a ceramic lagging.`,
      ),
    });
  // The sag.
  if (sag < SAG_RANGE[0])
    w.push({
      level: 'warn',
      text: L(
        `Веригата е опъната с провисване ${nb(100 * sag, 1)} %: отпуснатият клон дърпа с ${nb(s.F2, 0)} N вместо с около 120 N. Валовете, лагерите и шарнирите носят това постоянно, а при всяко удължение веригата се опъва още.`,
        `The chain is pulled tight with a sag of ${ne(100 * sag, 1)} %: the slack side pulls with ${ne(s.F2, 0)} N instead of about 120 N. The shafts, the bearings and the joints carry it all the time, and every bit of stretch makes the chain tighter.`,
      ),
    });
  else if (sag > SAG_RANGE[1])
    w.push({
      level: 'warn',
      text: L(
        `Провисване ${nb(100 * sag, 1)} %: отпуснатият клон се люлее и удря, а при пускане може да прескочи зъб на голямото колело – особено щом веригата се поизноси.`,
        `A sag of ${ne(100 * sag, 1)} %: the slack side whips and slaps, and at a start it may jump a tooth on the large sprocket – the more so once the chain has worn a little.`,
      ),
    });
  w.push({
    level: 'info',
    text: L(
      `Смазване при ${nb(d.v, 2)} m/s: ${lub.name.bg}. Лентата на транспортьора тича с ${nb(beltSpeed(d), 2)} m/s.`,
      `Lubrication at ${ne(d.v, 2)} m/s: ${lub.name.en}. The conveyor belt runs at ${ne(beltSpeed(d), 2)} m/s.`,
    ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Предавката работи: ${CHAIN.name} на ${nb(100 / d.ratingSafety, 0)} % от мощността си, запас до скъсване ${nb(s.staticSafety, 1)}, ${nb(s.shaftLoad, 0)} N по валовете, лагерите на барабана над ${nb(worst / 1000, 0)}·10³ h.`,
        `The drive works: ${CHAIN.name} at ${ne(100 / d.ratingSafety, 0)} % of its rating, a safety of ${ne(s.staticSafety, 1)} to breaking, ${ne(s.shaftLoad, 0)} N on the shafts, the drum bearings above ${ne(worst / 1000, 0)}·10³ h.`,
      ),
    });
  return w;
}

export function createLab(build: (d: Drive) => Mechanism): LabDef {
  const v = (power: number, gear: number, Ks: number, sag: number) => ({ power, gear, Ks, sag });
  return {
    title: L('Лаборатория: предавката', 'Lab: the drive'),
    intro: L(
      'Задай двигателя, предавателното число на редуктора, колко тежък е режимът и колко провисва веригата. Мощността на веригата 16A-1 на 19 зъба се смята наново по оборотите, а проверките отдолу показват дали веригата я носи, колко е запасът до скъсване, как се износват шарнирите, какво стига до вала на редуктора и до лагерите на барабана. Колелата, веригата и междуосието остават тези на модела.',
      'Set the motor, the ratio of the gear unit, how heavy the duty is and how much the chain sags. The rated power of the 16A-1 chain on 19 teeth is worked out again for the speed, and the checks below show whether the chain carries the load, its safety to breaking, how the joints wear and what reaches the shaft of the gear unit and the drum bearings. The sprockets, the chain and the centre distance stay those of the model.',
    ),
    params: [
      { id: 'power', label: L('Мощност на двигателя P', 'Motor power P'), kind: 'range', min: 1.5, max: 15, step: 0.5, default: CFG0.power, format: (x) => `${nb(x, 1)} kW` },
      {
        id: 'gear',
        label: L('Предавателно число на редуктора', 'Ratio of the gear unit'),
        kind: 'choice',
        options: GEARS,
        default: CFG0.gear,
        format: (x) => `i = ${x} → ${nb(CFG0.rpm / x, 0)} min⁻¹`,
        hint: L('По-голямо число – по-бавна верига и по-голяма сила', 'A larger ratio – a slower chain and a larger pull'),
      },
      {
        id: 'Ks',
        label: L('Коефициент на режима Ks', 'Service factor Ks'),
        kind: 'choice',
        options: KSS,
        default: KS,
        format: (x) => nb(x, 1),
        hint: L('1,0 равномерен транспортьор; 1,3 умерени удари; 1,5 тежки удари; 1,8 трошачка', '1.0 an even conveyor; 1.3 moderate shocks; 1.5 heavy shocks; 1.8 a crusher'),
      },
      {
        id: 'sag',
        label: L('Провисване на долния клон', 'Sag of the lower side'),
        kind: 'range',
        min: 0.2,
        max: 6,
        step: 0.1,
        default: 100 * SAG_RATIO,
        format: (x) => `${nb(x, 1)} %`,
        hint: L('2 % – обичайното; 1–4 % е добре', '2 % – the usual; 1–4 % is fine'),
      },
    ],
    presets: [
      { label: L('Моделът: 7,5 kW, i = 7', 'The model: 7.5 kW, i = 7'), values: v(CFG0.power, CFG0.gear, KS, 2) },
      { label: L('11 kW със същата верига', '11 kW on the same chain'), values: v(11, CFG0.gear, KS, 2) },
      { label: L('По-бавна лента: i = 14', 'A slower belt: i = 14'), values: v(CFG0.power, 14, KS, 2) },
      { label: L('Трошачка: Ks = 1,8', 'A crusher: Ks = 1.8'), values: v(CFG0.power, CFG0.gear, 1.8, 2) },
      { label: L('Опъната „като струна“', 'Pulled “like a string”'), values: v(CFG0.power, CFG0.gear, KS, 0.2) },
      { label: L('Много отпусната: 6 %', 'Very slack: 6 %'), values: v(CFG0.power, CFG0.gear, KS, 6) },
    ],
    evaluate(x) {
      const gear = GEARS.includes(x.gear) ? x.gear : CFG0.gear;
      const Ks = KSS.includes(x.Ks) ? x.Ks : KS;
      const sag = Math.min(0.06, Math.max(0.002, (x.sag ?? 100 * SAG_RATIO) / 100));
      const d = labDrive(Math.max(0.5, x.power), gear, Ks);
      const s = chainState(d, d.cfg.power, sag);
      const values = [
        { label: L('Малко колело: обороти, момент', 'Small sprocket: speed, torque'), value: `${nb(d.n1, 1)} min⁻¹, ${nb(d.T1, 0)} N·m` },
        { label: L('Скорост на веригата v', 'Chain speed v'), value: `${nb(d.v, 2)} m/s` },
        { label: L('Изчислителна мощност P·Ks', 'Design power P·Ks'), value: `${nb(d.Pd, 2)} kW` },
        {
          label: L('Мощност на веригата: пластини / ролки', 'Rating of the chain: plates / rollers'),
          value: `${nb(d.rating.linkPlate, 2)} / ${nb(d.rating.rollerBush, 1)} kW`,
        },
        { label: L('Използване на веригата P·Ks / P_N', 'Use of the chain P·Ks / P_N'), value: `${nb(100 / d.ratingSafety, 0)} %` },
        { label: L('Клонове F₁ / F₂', 'Sides F₁ / F₂'), value: `${nb(s.F1, 0)} / ${nb(s.F2, 0)} N` },
        { label: L('Запас до скъсване: работа / пуск', 'Safety to breaking: running / start'), value: `${nb(s.staticSafety, 1)} / ${nb(s.startSafety, 1)}` },
        { label: L('Натиск в шарнира / допустим', 'Pressure in a joint / allowed'), value: `${nb(s.jointP, 1)} / ${nb(jointAllowed(d.v), 0)} MPa` },
        { label: L('Сила по валовете', 'Load on the shafts'), value: `${nb(s.shaftLoad, 0)} N` },
        { label: L('Лагери на барабана: преден / заден L10h', 'Drum bearings: front / rear L10h'), value: `${nb(s.lifeFront / 1000, 0)} / ${nb(s.lifeRear / 1000, 0)}·10³ h` },
        { label: L('Лента: обороти на барабана, скорост', 'Belt: drum speed, belt speed'), value: `${nb(d.n2, 1)} min⁻¹, ${nb(beltSpeed(d), 2)} m/s` },
      ];
      return { values, warnings: checksOf(d, sag), mechanism: build(d) };
    },
  };
}
