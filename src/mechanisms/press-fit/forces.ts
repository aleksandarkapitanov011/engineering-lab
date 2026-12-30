/**
 * Forces in the shrink-fitted gear, drawn on the model at rest. The shaft is driven (+x turns the top towards +z)
 * and drives the gear through the friction of the seat; the gear drives its mate at the top, whose tooth pushes
 * back against the motion (Ft) and towards the axis (Fr). The friction round the bore carries the same torque at a
 * radius 3.6 times smaller, so its sum is that many times the tooth force – and the pressure that makes it is
 * larger still, since only μ of it becomes friction. The second bearing of the shaft and the motor are out of the
 * picture, so its bearing reactions are not drawn.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { D, GEAR, GEAR_STEEL, HEAT_MAX, HUB_L, L_EFF, SHAFT_STEEL, S_SLIP_REQUIRED, Z, analyse, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const kN = (v: number): string => nb(v / 1000, 1);
const kNe = (v: number): string => ne(v / 1000, 1);

export const COLORS = { tooth: '#ff5a3c', radial: '#ffb020', friction: '#3fb6ff', drive: '#3ddc84', pressure: '#b48cff' };

/** Arrows round the bore. */
const RING = 8;
/** The hub face that goes on last, where the arrows round the bore are drawn (seen from the iso view). */
const FACE = HUB_L / 2;

/** A point at radius r and angle θ round the axis (x along it, θ = 0 at the top) and the direction of the turn there. */
const at = (x: number, r: number, th: number): Vec3 => [x, r * Math.cos(th), r * Math.sin(th)];
const turn = (th: number): Vec3 => [0, -Math.sin(th), Math.cos(th)];
const out = (th: number): Vec3 => [0, Math.cos(th), Math.sin(th)];
const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]];

/** What the seat carries for a load: the friction it must give, the pressure that would need, the radial forces. */
export function seatForces(j: FitJoint) {
  const T = j.Tpeak;
  const area = Math.PI * D * L_EFF;
  /** The friction force round the bore, N, and the shear it puts on the seat, MPa. */
  const friction = (2000 * T) / D;
  const tau = friction / area;
  return {
    T,
    Ft: j.cfg.KA * j.Ftooth,
    Fr: j.cfg.KA * j.Fradial,
    friction,
    tau,
    /** The pressure the torque needs with the asked safety, MPa. */
    pNeeded: (S_SLIP_REQUIRED * tau) / j.cfg.mu,
    /** The force of the pressure on one half of the hub, that its two walls hold in tension: p·d·L, N. */
    burst: { min: j.pMin * D * L_EFF, max: j.pMax * D * L_EFF },
    /** The whole radial force of the pressure round the bore, N (what the ring arrows share). */
    ring: j.pMin * area,
  };
}

export function createForces(j0: FitJoint): ForcesDef {
  return {
    title: L('Сили в сглобката', 'Forces in the joint'),
    intro: L(
      'Валът е задвижван и върти колелото само с триенето в седлото; колелото върти съседното горе, чийто зъб бута назад срещу движението (Ft) и към оста (Fr). Триенето около отвора носи същия момент на 3,6 пъти по-малък радиус – затова е 3,6 пъти по-голямо от силата в зъба, а налягането, което го създава, е още по-голямо: само μ от него става триене. Вторият лагер и двигателят са извън картината.',
      'The shaft is driven and turns the gear by the friction in the seat alone; the gear turns its mate at the top, whose tooth pushes back against the motion (Ft) and towards the axis (Fr). The friction round the bore carries the same torque at a radius 3.6 times smaller – so it is 3.6 times the tooth force, and the pressure that makes it is larger still: only μ of it becomes friction. The second bearing and the motor are out of the picture.',
    ),
    legend: [
      { color: COLORS.tooth, label: L('Обиколна сила в зъба Ft', 'Tangential tooth force Ft') },
      { color: COLORS.radial, label: L('Радиална сила в зъба Fr', 'Radial tooth force Fr') },
      { color: COLORS.friction, label: L('Триене в седлото', 'Friction in the seat') },
      { color: COLORS.drive, label: L('Задвижване на вала', 'Drive of the shaft') },
      { color: COLORS.pressure, label: L('Налягане на сглобката', 'Pressure of the fit') },
    ],
    groups: [
      { id: 'gear', label: L('На колелото', 'On the gear'), focus: ['gear'], view: { target: [10, 30, 0], dir: [1, 0.35, 0.55], radius: 110 } },
      { id: 'shaft', label: L('На вала', 'On the shaft'), focus: ['shaft', 'oilPlug'], view: { target: [-70, 0, 0], dir: [0.7, 0.45, 1], radius: 125 } },
      { id: 'pressure', label: L('Налягането', 'The pressure'), focus: ['gear', 'shaft'], view: { target: [FACE, 0, 0], dir: [1, 0.3, 0.3], radius: 62 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1, max: 40, step: 0.5, default: j0.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      {
        id: 'KA',
        label: L('Коефициент на натоварване KA', 'Service factor KA'),
        kind: 'range',
        min: 1,
        max: 2.5,
        step: 0.25,
        default: j0.cfg.KA,
        format: (v) => nb(v, 2),
        hint: L('1 – равномерно, 2 – силни удари', '1 – uniform, 2 – heavy shocks'),
      },
    ],
    evaluate(v) {
      const j = analyse({ ...j0.cfg, power: Math.min(40, Math.max(0.5, v.power ?? j0.cfg.power)), KA: Math.min(2.5, Math.max(1, v.KA ?? j0.cfg.KA)) });
      const s = seatForces(j);
      const r = D / 2;
      const rp = GEAR.d / 2;
      const arrows: ForceArrow[] = [];
      // On the gear: the mate's tooth at the top, the shaft's friction round the bore (with the turn).
      arrows.push(
        { at: at(0, rp, 0), dir: [0, 0, -1], magnitude: s.Ft, label: `Ft = ${kN(s.Ft)} kN`, color: COLORS.tooth, group: 'gear' },
        { at: at(0, rp, 0), dir: [0, -1, 0], magnitude: s.Fr, label: `Fr = ${kN(s.Fr)} kN`, color: COLORS.radial, mode: 'to', group: 'gear' },
      );
      for (let i = 0; i < RING; i++) {
        const th = (2 * Math.PI * i) / RING;
        const label = i === 0 ? lt(L(`Σ триене = ${kN(s.friction)} kN`, `Σ friction = ${kNe(s.friction)} kN`)) : '';
        arrows.push({ at: at(FACE, r, th), dir: turn(th), magnitude: s.friction / RING, label, color: COLORS.friction, group: 'gear' });
        // On the shaft the same friction, against the turn.
        arrows.push({ at: at(FACE, r, th), dir: neg(turn(th)), magnitude: s.friction / RING, label, color: COLORS.friction, group: 'shaft' });
        // The pressure: the shaft pushes the hub out, the hub squeezes the shaft.
        const share = s.ring / RING;
        arrows.push({ at: at(FACE, r, th), dir: out(th), magnitude: share, label: i === 0 ? `p = ${nb(j.pMin, 1)} … ${nb(j.pMax, 1)} MPa` : '', color: COLORS.pressure, group: 'pressure' });
      }
      // On the shaft: the motor's couple at the far end, and the tooth force handed over by the seat.
      const xDrive = Z.shaftStart + 25;
      const couple = (1000 * s.T) / D;
      arrows.push(
        { at: at(xDrive, r, 0), dir: turn(0), magnitude: couple, label: `T = ${nb(s.T, 0)} N·m`, color: COLORS.drive, group: 'shaft' },
        { at: at(xDrive, r, Math.PI), dir: turn(Math.PI), magnitude: couple, label: '', color: COLORS.drive, group: 'shaft' },
        { at: at(0, r, 0), dir: [0, 0, -1], magnitude: s.Ft, label: `Ft = ${kN(s.Ft)} kN`, color: COLORS.tooth, group: 'shaft' },
        { at: at(0, r, 0), dir: [0, -1, 0], magnitude: s.Fr, label: `Fr`, color: COLORS.radial, mode: 'to', group: 'shaft' },
      );

      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(
          L('Приплъзване (най-хлабавата двойка)', 'Slip (the loosest pair)'),
          'T_slip = μ·p_min·π·d²·L / 2',
          s.T,
          j.Tslip,
          'N·m',
          S_SLIP_REQUIRED,
          L(`μ = ${nb(j.cfg.mu, 2)}, ориентировъчно`, `μ = ${ne(j.cfg.mu, 2)}, estimated`),
        ),
        check(L('Главината при отвора', 'The hub at the bore'), 'σt − σr = 2p_max / (1 − Q²)', j.hub.tresca, GEAR_STEEL.Re, 'MPa', 1.2),
        check(L('Валът под седлото', 'The shaft under the seat'), 'σ_eq = p_max', j.pMax, SHAFT_STEEL.Re, 'MPa', 1.2),
        check(L('Зъбът: петата, статично', 'The tooth: its root, static'), 'σF = Ft·YF / (b·m)', j.rootStress, GEAR_STEEL.Re, 'MPa', 2, L('умората – по ISO 6336', 'fatigue – by ISO 6336')),
        check(L('Нагряване за набиване', 'Heating to shrink on'), 'ϑ = 20 + (δ_max + s) / (α·d)', j.heat, HEAT_MAX, '°C', 1, L('без загуба на твърдост', 'without losing hardness')),
      ];
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 0)} N·m` },
        { label: L('Зъб: Ft / Fr на ø180', 'Tooth: Ft / Fr on ø180'), value: `${kN(s.Ft)} / ${kN(s.Fr)} kN` },
        { label: L('Триене в отвора 2T / d', 'Friction in the bore 2T / d'), value: `${kN(s.friction)} kN` },
        { label: L('Срязване на седлото τ', 'Shear on the seat τ'), value: `${nb(s.tau, 2)} MPa` },
        { label: L('Нужно налягане S·τ / μ', 'Pressure needed S·τ / μ'), value: `${nb(s.pNeeded, 1)} MPa` },
        { label: L('Налягане p', 'Pressure p'), value: `${nb(j.pMin, 1)} … ${nb(j.pMax, 1)} MPa` },
        { label: L('Сила, която разпъва главината p·d·L', 'Force spreading the hub p·d·L'), value: `${kN(s.burst.min)} … ${kN(s.burst.max)} kN` },
        { label: L('Задържане по оста', 'Axial hold'), value: `${kN(j.holdForce)} kN` },
      ];
      const warnings: LabWarning[] = [];
      if (j.Sslip < 1)
        warnings.push({
          level: 'error',
          text: L(
            `Моментът ${nb(s.T, 0)} N·m е над ${nb(j.Tslip, 0)} N·m, които държи най-хлабавата двойка: колелото се превърта на вала.`,
            `The torque of ${ne(s.T, 0)} N·m is over the ${ne(j.Tslip, 0)} N·m the loosest pair holds: the gear turns on the shaft.`,
          ),
        });
      warnings.push({
        level: 'info',
        text: L(
          `Силата в зъба ${kN(s.Ft)} kN е на r ${rp}, триенето – на r ${r}: то е ${nb(rp / r, 1)} пъти по-голямо (${kN(s.friction)} kN). За него трябват ${nb(s.pNeeded, 1)} MPa налягане, а най-хлабавата двойка дава ${nb(j.pMin, 1)} MPa.`,
          `The tooth force of ${kNe(s.Ft)} kN is at r ${rp}, the friction at r ${r}: it is ${ne(rp / r, 1)} times larger (${kNe(s.friction)} kN). It needs ${ne(s.pNeeded, 1)} MPa of pressure, and the loosest pair gives ${ne(j.pMin, 1)} MPa.`,
        ),
      });
      warnings.push({
        level: 'info',
        text: L(
          `Налягането разпъва всяка половина на главината с ${kN(s.burst.min)} … ${kN(s.burst.max)} kN – много повече от силите в зъба. То не зависи от момента: главината е натоварена и когато машината стои.`,
          `The pressure spreads each half of the hub with ${kNe(s.burst.min)} … ${kNe(s.burst.max)} kN – far more than the tooth forces. It does not depend on the torque: the hub is loaded even when the machine stands still.`,
        ),
      });
      return { values, checks, arrows, warnings };
    },
    still: true,
  };
}
