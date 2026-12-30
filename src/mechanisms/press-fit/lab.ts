/**
 * Parameter lab of the shrink-fitted gear: the fit zone of the shaft, the power, the friction of the seat, the
 * outside diameter of the hub and the shocks of the driven machine. Every change works the joint out again – the
 * interference, the pressures, the torque it holds, the stresses of the hub and the shaft, the heating and the
 * pressing – and a new hub diameter rebuilds the gear. The shaft, the pedestal and the teeth stay those of the model.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { lt } from '../../i18n';
import { D, DEFAULT_CONFIG, GEAR_STEEL, HEAT_MAX, HUB_D, MU_SLIP, RPM, SHAFT_STEEL, S_SLIP_REQUIRED, ZONES, analyse, type FitConfig, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const kN = (v: number): number => v / 1000;

/** Friction of the finished seat (DIN 7190 ranges, estimated): pressed on oiled, joined with oil, shrunk dry. */
export const MUS = [0.08, 0.12, 0.15, 0.2];
const MU_NAME: Record<number, LText> = {
  0.08: L('запресовано, гресирано', 'pressed on, greased'),
  0.12: L('набито с масло под налягане', 'joined with pressure oil'),
  0.15: L('горещо, обезмаслено', 'shrunk, degreased'),
  0.2: L('горещо, обезмаслено, горна граница', 'shrunk, degreased, upper value'),
};

/** Zone codes of the lab: 1 = n6 … 5 = u6. */
export const zoneOf = (code: number): FitConfig['zone'] => ZONES[Math.min(ZONES.length, Math.max(1, Math.round(code))) - 1];

export function labConfig(x: Record<string, number>): FitConfig {
  return {
    zone: zoneOf(x.zone ?? ZONES.indexOf(DEFAULT_CONFIG.zone) + 1),
    power: Math.min(40, Math.max(0.5, x.power ?? DEFAULT_CONFIG.power)),
    rpm: RPM,
    mu: MUS.includes(x.mu) ? x.mu : MU_SLIP,
    hubD: Math.min(90, Math.max(65, x.hubD ?? HUB_D)),
    KA: Math.min(2.5, Math.max(1, x.KA ?? 1)),
  };
}

export function checksOf(j: FitJoint): LabWarning[] {
  const w: LabWarning[] = [];
  const fit = `H7/${j.cfg.zone}6`;
  // No grip at all with the loosest pair.
  if (j.effMin <= 0)
    w.push({
      level: 'error',
      text: L(
        `${fit}: най-хлабавата двойка има стегнатост ${nb(j.fit.min, 0)} µm, а заглаждането на грапавините взема ${nb(j.loss, 1)} µm – не остава нищо. Такова колело може да се завърти на вала без товар: ${fit} е за центроване, не за предаване на момент.`,
        `${fit}: the loosest pair has an interference of ${ne(j.fit.min, 0)} µm, and smoothing the roughness takes ${ne(j.loss, 1)} µm – nothing is left. Such a gear can turn on the shaft with no load: ${fit} is for centring, not for passing torque.`,
      ),
    });
  else if (j.Sslip < 1)
    w.push({
      level: 'error',
      text: L(
        `Най-хлабавата двойка държи ${nb(j.Tslip, 0)} N·m, а върховият момент е ${nb(j.Tpeak, 0)} N·m: колелото се превърта на вала и седлото се надира. Трябват поне ${nb(j.measuredNeeded, 0)} µm стегнатост (измерена).`,
        `The loosest pair holds ${ne(j.Tslip, 0)} N·m and the peak torque is ${ne(j.Tpeak, 0)} N·m: the gear turns on the shaft and the seat galls. It needs at least ${ne(j.measuredNeeded, 0)} µm of interference (as measured).`,
      ),
    });
  else if (!j.holds)
    w.push({
      level: 'warn',
      text: L(
        `Сигурност срещу приплъзване ${nb(j.Sslip, 2)} < ${nb(S_SLIP_REQUIRED, 1)}: малко по-малко триене (омаслено седло) или удар и колелото се превърта.`,
        `A safety of ${ne(j.Sslip, 2)} against slip, under ${S_SLIP_REQUIRED.toFixed(1)}: a little less friction (an oily seat) or a shock and the gear turns.`,
      ),
    });
  // The hub at the bore.
  if (j.Shub < 1.2)
    w.push({
      level: j.Shub < 1 ? 'error' : 'warn',
      text: L(
        `Главината при отвора: σt − σr = ${nb(j.hub.tresca, 0)} MPa при Re = ${GEAR_STEEL.Re} MPa (S = ${nb(j.Shub, 2)}).${j.Shub < 1 ? ' Тя се провлича при набиването и след първия демонтаж държи по-слабо.' : ''}`,
        `The hub at the bore: σt − σr = ${ne(j.hub.tresca, 0)} MPa against Re = ${GEAR_STEEL.Re} MPa (S = ${ne(j.Shub, 2)}).${j.Shub < 1 ? ' It yields when shrunk on and grips less after the first removal.' : ''}`,
      ),
    });
  if (j.Sshaft < 1.2)
    w.push({
      level: j.Sshaft < 1 ? 'error' : 'warn',
      text: L(`Валът под седлото е натиснат с ${nb(j.pMax, 0)} MPa при Re = ${SHAFT_STEEL.Re} MPa.`, `The shaft under the seat is pressed with ${ne(j.pMax, 0)} MPa against Re = ${SHAFT_STEEL.Re} MPa.`),
    });
  // Heating.
  if (!j.heatOk)
    w.push({
      level: 'warn',
      text: L(
        `За да се надене свободно, колелото трябва да се нагрее до ${nb(j.heat, 0)} °C – над ${HEAT_MAX} °C подобрената стомана губи твърдост. Вместо това валът се охлажда в течен азот (−196 °C) или колелото се запресова с масло под налягане.`,
        `To slide on freely the gear must be heated to ${ne(j.heat, 0)} °C – above ${HEAT_MAX} °C the quenched and tempered steel loses hardness. Instead the shaft is cooled in liquid nitrogen (−196 °C) or the gear is pressed on with pressure oil.`,
      ),
    });
  // A thinner hub.
  if (j.cfg.hubD < HUB_D)
    w.push({
      level: 'info',
      text: L(
        `Главина ø${j.cfg.hubD}: σt − σr при отвора остава ${nb(j.hub.tresca, 0)} MPa – за еднакви стомани то е δ·E / d и не зависи от главината. Тънката главина обаче отстъпва: налягането пада на ${nb(j.pMin, 1)} … ${nb(j.pMax, 1)} MPa и с него моментът.`,
        `A ø${j.cfg.hubD} hub: σt − σr at the bore stays ${ne(j.hub.tresca, 0)} MPa – for equal steels it is δ·E / d and does not depend on the hub. A thin hub gives way, though: the pressure falls to ${ne(j.pMin, 1)} … ${ne(j.pMax, 1)} MPa and the torque with it.`,
      ),
    });
  if (j.cfg.mu < 0.12)
    w.push({
      level: 'info',
      text: L(
        `μ = ${nb(j.cfg.mu, 2)}: запресованото на студено седло остава омаслено и заглажда грапавините повече – държи около половината от горещо набитото.`,
        `μ = ${ne(j.cfg.mu, 2)}: a seat pressed on cold stays oily and smooths its roughness further – it holds about half of a shrunk one.`,
      ),
    });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `${fit} държи ${nb(j.Tslip, 0)} N·m при най-хлабавата двойка – ${nb(j.Sslip, 2)} пъти върховия момент; главината е със сигурност ${nb(j.Shub, 2)}, нагряване до ${nb(j.heat, 0)} °C.`,
        `${fit} holds ${ne(j.Tslip, 0)} N·m with the loosest pair – ${ne(j.Sslip, 2)} times the peak torque; the hub has a safety of ${ne(j.Shub, 2)}, heating to ${ne(j.heat, 0)} °C.`,
      ),
    });
  return w;
}

export function createLab(build: (j: FitJoint) => Mechanism): LabDef {
  const z0 = ZONES.indexOf(DEFAULT_CONFIG.zone) + 1;
  const v = (zone: number, power: number, mu: number, hubD: number, KA: number) => ({ zone, power, mu, hubD, KA });
  const P0 = DEFAULT_CONFIG.power;
  return {
    title: L('Лаборатория: пресовата сглобка', 'Lab: the interference fit'),
    intro: L(
      `Избери полето на вала, мощността при ${RPM} min⁻¹, триенето в седлото, диаметъра на главината и ударите на работната машина. Сглобката се смята наново – стегнатост, налягания, момент, напрежения, нагряване, пресоване; нов диаметър прегенерира главината. Валът и зъбите остават.`,
      `Choose the zone of the shaft, the power at ${RPM} min⁻¹, the friction in the seat, the diameter of the hub and the shocks of the driven machine. The joint is worked out again – interference, pressures, torque, stresses, heating, pressing; a new diameter rebuilds the hub. The shaft and the teeth stay.`,
    ),
    params: [
      {
        id: 'zone',
        label: L('Поле на вала', 'Zone of the shaft'),
        kind: 'choice',
        options: [1, 2, 3, 4, 5],
        default: z0,
        format: (x) => `ø${D} H7/${zoneOf(x)}6`,
        hint: L('отворът е винаги H7', 'the bore is always H7'),
      },
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1, max: 40, step: 0.5, default: P0, format: (x) => `${nb(x, 1)} kW` },
      {
        id: 'mu',
        label: L('Триене в седлото μ', 'Friction in the seat μ'),
        kind: 'choice',
        options: MUS,
        default: MU_SLIP,
        format: (x) => `${nb(x, 2)} – ${lt(MU_NAME[x] ?? L('', ''))}`,
        hint: L('DIN 7190, ориентировъчно', 'DIN 7190, estimated'),
      },
      { id: 'hubD', label: L('Главина D', 'Hub D'), kind: 'range', min: 65, max: 90, step: 5, default: HUB_D, format: (x) => `ø${nb(x, 0)} mm` },
      {
        id: 'KA',
        label: L('Коефициент на натоварване KA', 'Service factor KA'),
        kind: 'range',
        min: 1,
        max: 2.5,
        step: 0.25,
        default: 1,
        format: (x) => nb(x, 2),
        hint: L('1 – равномерно, 1,5 – умерени удари, 2 – силни удари (трошачка)', '1 – uniform, 1.5 – moderate shocks, 2 – heavy shocks (crusher)'),
      },
    ],
    presets: [
      { label: L('Моделът: H7/s6, 11 kW', 'The model: H7/s6, 11 kW'), values: v(z0, P0, MU_SLIP, HUB_D, 1) },
      { label: L('H7/r6 – твърде хлабаво', 'H7/r6 – too loose'), values: v(3, P0, MU_SLIP, HUB_D, 1) },
      { label: L('H7/u6 – много здраво, горещо', 'H7/u6 – very tight, hot'), values: v(5, P0, MU_SLIP, HUB_D, 1) },
      { label: L('Запресовано на студено', 'Pressed on cold'), values: v(z0, P0, 0.08, HUB_D, 1) },
      { label: L('Тънка главина ø65', 'A thin ø65 hub'), values: v(z0, P0, MU_SLIP, 65, 1) },
      { label: L('Трошачка: KA 2', 'A crusher: KA 2'), values: v(z0, P0, MU_SLIP, HUB_D, 2) },
      { label: L('H7/n6 – само центроване', 'H7/n6 – centring only'), values: v(1, P0, MU_SLIP, HUB_D, 1) },
    ],
    evaluate(x) {
      const j = analyse(labConfig(x));
      const values = [
        { label: L('Стегнатост: измерена / действителна', 'Interference: measured / effective'), value: `${nb(j.fit.min, 0)} … ${nb(j.fit.max, 0)} / ${nb(j.effMin, 1)} … ${nb(j.effMax, 1)} µm` },
        { label: L('Налягане p', 'Pressure p'), value: `${nb(j.pMin, 1)} … ${nb(j.pMax, 1)} MPa` },
        { label: L('Момент: номинален / върхов', 'Torque: nominal / peak'), value: `${nb(j.T, 0)} / ${nb(j.Tpeak, 0)} N·m` },
        { label: L('Момент на приплъзване', 'Slip torque'), value: `${nb(j.Tslip, 0)} … ${nb(j.TslipMax, 0)} N·m` },
        { label: L('Сигурност срещу приплъзване', 'Safety against slip'), value: j.effMin > 0 ? nb(j.Sslip, 2) : '0' },
        { label: L('Нужна стегнатост (измерена)', 'Interference needed (measured)'), value: `${nb(j.measuredNeeded, 1)} µm` },
        { label: L('Главина: σt при отвора / σt − σr, S', 'Hub: σt at the bore / σt − σr, S'), value: `${nb(j.hub.hoopBore, 0)} / ${nb(j.hub.tresca, 0)} MPa, ${nb(j.Shub, 2)}` },
        { label: L('Главина: σt отвън', 'Hub: σt outside'), value: `${nb(j.hub.hoopOutside, 0)} MPa` },
        { label: L('Вал: натиск p, S', 'Shaft: pressure p, S'), value: `${nb(j.pMax, 0)} MPa, ${nb(j.Sshaft, 2)}` },
        { label: L('Нагряване за набиване', 'Heating to shrink on'), value: `${nb(j.heat, 0)} °C` },
        { label: L('Пресоване на студено / задържане по оста', 'Pressing on cold / axial hold'), value: `${nb(kN(j.pressForce), 0)} / ${nb(kN(j.holdForce), 1)} kN` },
        { label: L('Масло за демонтаж', 'Oil to take it off'), value: `${j.oilPressure} MPa` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
