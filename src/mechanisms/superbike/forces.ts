/**
 * Forces panel of the superbike: what acts on the whole bike, and on its drive, in three situations –
 * accelerating in a gear at the engine speed set by the model slider, braking at a chosen deceleration,
 * and riding through a turn. All from the same simple model as the notebook (physics.ts):
 *  - the bike with rider is one rigid body (mass m, centre of gravity at height h and distance b in front of
 *    the rear axle); the wheel loads follow from the moments about the contact points (load transfer);
 *  - the tractive force is the engine torque through the drive, limited by the wheelie limit (the front wheel
 *    lifts first on a bike this short and high); the chain carries it from the gearbox to the rear wheel;
 *  - braking: the deceleration is shared between the wheels in proportion to their loads (ideal braking);
 *  - turning: the tyres must push the bike towards the centre with m·v²/R, the bike leans so that the
 *    weight and that force make a resultant through the contact patches.
 * Units: N, mm for positions (arrows in scene units, S per mm), m/s, km/h for display.
 */
import type { ForceArrow, ForcesDef, ForcesResult, LabValue, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { CHAIN_Z } from './chain';
import { GEARS } from './gearbox';
import { CS, FW, F_ROLL, I_PRIMARY, RW, R_ROLL, S, WHEELBASE, Z_F, Z_R } from './params';
import { sprocketDims } from './sprocketData';
import {
  B_CG,
  CDA,
  CHAIN_STRENGTH,
  CLUTCH_F,
  C_ROLL,
  G,
  H_CG,
  MASS,
  MU_TYRE,
  R_DYN,
  RHO,
  STOPPIE_G,
  WHEELIE_F,
  clutchTorque,
  leanBike,
  speedKmh,
  torque,
  tractive,
} from './physics';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Colours: the weight, the road on the tyres (normal and friction), inertia and drag, the drive. */
export const C_WEIGHT = '#8a63d2';
export const C_NORMAL = '#2fbf71';
export const C_GRIP = '#ff5a3c';
export const C_INERTIA = '#f0a030';
export const C_DRIVE = '#3c9dff';

/** Ground under the wheels and the centre of gravity, model mm. */
const GY = RW.y - R_ROLL;
const CG: Vec3 = [RW.x + B_CG, GY + H_CG, 0];
const P_REAR: Vec3 = [RW.x, GY, 0];
const P_FRONT: Vec3 = [FW.x, FW.y - F_ROLL, 0];
/** Centre of pressure of the air drag, a little above the centre of gravity. */
const P_AIR: Vec3 = [RW.x + B_CG + 330, GY + H_CG + 330, 0];
const RF = sprocketDims(Z_F).d / 2;
const RR = sprocketDims(Z_R).d / 2;
/** Top run of the chain: leaves the front sprocket at its top, reaches the rear one at its top. */
const CHAIN_F: Vec3 = [CS.x, CS.y + RF, CHAIN_Z];
const CHAIN_R: Vec3 = [RW.x, RW.y + RR, CHAIN_Z];

const sc = (p: Vec3): Vec3 => [p[0] * S, p[1] * S, p[2] * S];
const arrow = (group: string, at: Vec3, dir: Vec3, F: number, label: string, color: string, mode: 'from' | 'to' = 'from', labelAt?: number): ForceArrow => ({
  group,
  at: sc(at),
  dir,
  magnitude: Math.abs(F),
  label,
  color,
  mode,
  gap: mode === 'to' ? 1.5 : undefined,
  labelAt,
});
const kN = (F: number): string => (F >= 1000 ? `${nb(F / 1000, 2)} kN` : `${Math.round(F)} N`);

/** The bike's state in each of the three situations. */
export interface BikeForces {
  accel: { v: number; Feng: number; F: number; drag: number; roll: number; a: number; Nf: number; Nr: number; chain: number; wheelie: boolean; Mclutch: number };
  brake: { a: number; Nf: number; Nr: number; Bf: number; Br: number; stoppie: boolean };
  corner: { v: number; R: number; Fc: number; lean: number; mu: number };
}

/** Wheel loads at a longitudinal acceleration a (m/s², braking negative), from the moments about the contact points. */
function loads(a: number): { Nf: number; Nr: number } {
  const W = MASS * G;
  const L = WHEELBASE / 1000;
  const b = B_CG / 1000;
  const h = H_CG / 1000;
  const Nf = (W * b - MASS * a * h) / L;
  return { Nf, Nr: W - Nf };
}

export function bikeForces(n: number, k: number, brakeG: number, vCornerKmh: number, Rm: number): BikeForces {
  // ----- accelerating
  const v = speedKmh(n, k) / 3.6;
  const Feng = n > 0 ? tractive(n, k) : 0;
  const drag = 0.5 * RHO * CDA * v * v;
  const roll = C_ROLL * MASS * G;
  // The front wheel lifts when the net accelerating force exceeds the wheelie limit: the drive cannot push harder.
  const F = Math.min(Feng, WHEELIE_F + drag + roll);
  const a = Math.max(0, (F - drag - roll) / MASS);
  const { Nf, Nr } = loads(a);
  // Chain pull: the torque at the rear wheel over the radius of the rear sprocket (top run).
  const chain = (F * R_DYN * 1000) / RR;
  // Torque at the clutch: the crank torque through the primary drive.
  const Mclutch = n > 0 ? torque(n) * I_PRIMARY : 0;
  // ----- braking (deceleration as a share of g)
  const ab = Math.min(brakeG, STOPPIE_G) * G;
  const lb = loads(-ab);
  const stoppie = brakeG >= STOPPIE_G - 1e-9;
  const Bf = (MASS * ab * Math.max(lb.Nf, 0)) / (MASS * G);
  const Br = MASS * ab - Bf;
  // ----- turning
  const vc = vCornerKmh / 3.6;
  const Fc = (MASS * vc * vc) / Rm;
  return {
    accel: { v: v * 3.6, Feng, F, drag, roll, a, Nf, Nr, chain, wheelie: Feng >= WHEELIE_F + drag + roll, Mclutch },
    brake: { a: ab, Nf: lb.Nf, Nr: lb.Nr, Bf, Br, stoppie },
    corner: { v: vCornerKmh, R: Rm, Fc, lean: leanBike(vc, Rm), mu: Fc / (MASS * G) },
  };
}

export function createForces(): ForcesDef {
  return {
    title: L('Сили върху мотора', 'Forces on the bike'),
    intro: L(
      'Какво действа на мотора с водача: тежестта, пътят върху гумите, инерцията и въздухът – и как задвижването носи силата до задното колело. Оборотите на двигателя идват от плъзгача на модела; избери предавка, спиране или завой.',
      'What acts on the bike with its rider: the weight, the road on the tyres, inertia and the air – and how the drive carries the force to the rear wheel. The engine speed comes from the model slider; choose a gear, a stop or a turn.',
    ),
    params: [
      { id: 'k', label: L('Предавка', 'Gear'), kind: 'choice', options: GEARS.map((_, i) => i + 1), default: 2, format: (v) => `${v}` },
      {
        id: 'brake',
        label: L('Спиране – закъснение', 'Braking – deceleration'),
        kind: 'range',
        min: 0.2,
        max: 1.4,
        step: 0.05,
        default: 1,
        format: (v) => `${nb(v, 2)} g`,
        hint: L(`Над ≈ ${nb(STOPPIE_G, 2)} g задното колело се отлепя (stoppie).`, `Above ≈ ${STOPPIE_G.toFixed(2)} g the rear wheel lifts (stoppie).`),
      },
      { id: 'v', label: L('Завой – скорост', 'Turn – speed'), kind: 'range', min: 30, max: 200, step: 5, default: 80, format: (v) => `${v} km/h` },
      { id: 'R', label: L('Завой – радиус', 'Turn – radius'), kind: 'range', min: 20, max: 250, step: 5, default: 60, format: (v) => `${v} m` },
    ],
    arrowScale: 1.9,
    groups: [
      { id: 'accel', label: L('Ускорение', 'Accelerating'), view: { target: [700 * S, 420 * S, 0], dir: [0.1, 0.16, -1], radius: 175 } },
      { id: 'drive', label: L('Задвижване', 'Drive'), focus: ['engine', 'clutch', 'mainshaft', 'countershaft', 'sprocketF', 'chain', 'sprocketR', 'wheelR', 'swingarm'], view: { target: [330 * S, 400 * S, CHAIN_Z * S], dir: [0.08, 0.2, -1], radius: 110 } },
      { id: 'brake', label: L('Спиране', 'Braking'), view: { target: [700 * S, 420 * S, 0], dir: [0.1, 0.16, -1], radius: 175 } },
      { id: 'corner', label: L('Завой', 'Turning'), view: { target: [700 * S, 380 * S, 0], dir: [-1, 0.22, -0.12], radius: 120 } },
    ],
    legend: [
      { color: C_WEIGHT, label: L('Тежест m·g', 'Weight m·g') },
      { color: C_NORMAL, label: L('Нормални реакции на пътя', 'Road normal loads') },
      { color: C_GRIP, label: L('Сцепление на гумите', 'Tyre grip') },
      { color: C_INERTIA, label: L('Инерция и въздух', 'Inertia and air') },
      { color: C_DRIVE, label: L('Задвижване (верига)', 'Drive (chain)') },
    ],
    evaluate(inputs, rpm): ForcesResult {
      // Missing or invalid inputs fall back to the defaults.
      const val = (id: string, d: number): number => (Number.isFinite(inputs[id]) ? inputs[id] : d);
      inputs = { k: val('k', 2), brake: val('brake', 1), v: val('v', 80), R: Math.max(1, val('R', 60)) };
      rpm = Number.isFinite(rpm) ? Math.max(0, rpm) : 0;
      const k = Math.max(0, Math.min(GEARS.length - 1, Math.round(inputs.k) - 1));
      const r = bikeForces(rpm, k, inputs.brake, inputs.v, inputs.R);
      const W = MASS * G;
      const A = r.accel;
      const B = r.brake;
      const C = r.corner;
      const arrows: ForceArrow[] = [];
      // Accelerating.
      arrows.push(
        arrow('accel', CG, [0, -1, 0], W, `m·g ${kN(W)}`, C_WEIGHT),
        arrow('accel', P_REAR, [0, 1, 0], A.Nr, `N₂ ${kN(A.Nr)}`, C_NORMAL, 'to'),
        arrow('accel', P_FRONT, [0, 1, 0], A.Nf, `N₁ ${kN(Math.max(A.Nf, 0))}`, C_NORMAL, 'to'),
        arrow('accel', P_REAR, [1, 0, 0], A.F, `Fₜ ${kN(A.F)}`, C_GRIP),
        arrow('accel', CG, [-1, 0, 0], MASS * A.a, `m·a ${kN(MASS * A.a)}`, C_INERTIA),
        arrow('accel', P_AIR, [-1, 0, 0], A.drag, `F_air ${kN(A.drag)}`, C_INERTIA),
      );
      // The drive: the chain pulls the rear sprocket forward and the front one back; the tyre pushes the road.
      arrows.push(
        arrow('drive', CHAIN_R, [CHAIN_F[0] - CHAIN_R[0], CHAIN_F[1] - CHAIN_R[1], 0], A.chain, `F_chain ${kN(A.chain)}`, C_DRIVE),
        arrow('drive', CHAIN_F, [CHAIN_R[0] - CHAIN_F[0], CHAIN_R[1] - CHAIN_F[1], 0], A.chain, `F_chain ${kN(A.chain)}`, C_DRIVE),
        arrow('drive', P_REAR, [1, 0, 0], A.F, `Fₜ ${kN(A.F)}`, C_GRIP),
      );
      // Braking.
      arrows.push(
        arrow('brake', CG, [0, -1, 0], W, `m·g ${kN(W)}`, C_WEIGHT),
        arrow('brake', P_REAR, [0, 1, 0], B.Nr, `N₂ ${kN(Math.max(B.Nr, 0))}`, C_NORMAL, 'to'),
        arrow('brake', P_FRONT, [0, 1, 0], B.Nf, `N₁ ${kN(B.Nf)}`, C_NORMAL, 'to'),
        arrow('brake', P_FRONT, [-1, 0, 0], B.Bf, `B₁ ${kN(B.Bf)}`, C_GRIP),
        arrow('brake', P_REAR, [-1, 0, 0], B.Br, `B₂ ${kN(B.Br)}`, C_GRIP),
        arrow('brake', CG, [1, 0, 0], MASS * B.a, `m·a ${kN(MASS * B.a)}`, C_INERTIA),
      );
      // Turning (a left turn: the centre is to the left, −z).
      const shareF = loads(0).Nf / W;
      arrows.push(
        arrow('corner', CG, [0, -1, 0], W, `m·g ${kN(W)}`, C_WEIGHT),
        arrow('corner', CG, [0, 0, 1], C.Fc, `m·v²/R ${kN(C.Fc)}`, C_INERTIA),
        arrow('corner', P_FRONT, [0, 0, -1], C.Fc * shareF, `S₁ ${kN(C.Fc * shareF)}`, C_GRIP),
        arrow('corner', P_REAR, [0, 0, -1], C.Fc * (1 - shareF), `S₂ ${kN(C.Fc * (1 - shareF))}`, C_GRIP),
        arrow('corner', P_FRONT, [0, 1, 0], W * shareF, `N₁ ${kN(W * shareF)}`, C_NORMAL, 'to'),
        arrow('corner', P_REAR, [0, 1, 0], W * (1 - shareF), `N₂ ${kN(W * (1 - shareF))}`, C_NORMAL, 'to'),
      );

      const values: LabValue[] = [
        { label: L(`Ускорение: скорост в ${k + 1}-ва`, `Accelerating: speed in gear ${k + 1}`), value: `${Math.round(A.v)} km/h` },
        { label: L('Теглителна сила от двигателя', 'Tractive force from the engine'), value: kN(A.Feng) },
        { label: L('Използваема (до вдигане на предното колело)', 'Usable (up to the wheelie limit)'), value: kN(A.F) },
        { label: L('Въздух + търкаляне', 'Air + rolling'), value: `${kN(A.drag)} + ${kN(A.roll)}` },
        { label: L('Ускорение a', 'Acceleration a'), value: `${nb(A.a, 1)} m/s² = ${nb(A.a / G, 2)} g` },
        { label: L('Натоварване: предно / задно', 'Wheel loads: front / rear'), value: `${kN(Math.max(A.Nf, 0))} / ${kN(A.Nr)}` },
        { label: L('Опън на веригата (горен клон)', 'Chain pull (top run)'), value: kN(A.chain) },
        { label: L(`Спиране ${nb(B.a / G, 2)} g: предно / задно`, `Braking ${(B.a / G).toFixed(2)} g: front / rear`), value: `${kN(B.Nf)} / ${kN(Math.max(B.Nr, 0))}` },
        { label: L('Спирачна сила: предна / задна', 'Braking force: front / rear'), value: `${kN(B.Bf)} / ${kN(B.Br)}` },
        { label: L('Завой: центробежна сила', 'Turn: centripetal force'), value: kN(C.Fc) },
        { label: L('Наклон на мотора', 'Lean angle'), value: `${Math.round((C.lean * 180) / Math.PI)}°` },
      ];

      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(stress, 1e-9),
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(
          L('Верига 520 – опън', 'Chain 520 – tension'),
          'F = Fₜ·r_wheel / r_sprocket',
          A.chain,
          CHAIN_STRENGTH,
          'N',
          3,
          L('Спрямо якостта на скъсване на веригата; ударите при смяна на предавка искат голям запас.', 'Against the chain’s breaking strength; the shocks when shifting need a large margin.'),
        ),
        check(
          L('Съединител – момент без приплъзване', 'Clutch – torque without slip'),
          'M = μ·F·z·rₘ',
          Math.max(A.Mclutch, 1),
          clutchTorque(CLUTCH_F),
          'N·m',
          1.2,
          L('Моментът на двигателя на първичния вал спрямо момента, който пружините на съединителя могат да предадат.', 'The engine torque on the input shaft against the torque the clutch springs can carry.'),
        ),
        check(L('Сцепление при спиране', 'Grip when braking'), 'μ_need = a / g', Math.max(B.a / G, 1e-3), MU_TYRE, '', 1),
        check(L('Сцепление в завоя', 'Grip in the turn'), 'μ_need = v² / (g·R)', Math.max(C.mu, 1e-3), MU_TYRE, '', 1),
        check(
          L('Спиране без вдигане на задното колело', 'Braking without lifting the rear wheel'),
          'a < g·(L − b)/h',
          Math.max(inputs.brake, 1e-3),
          STOPPIE_G,
          'g',
          1,
        ),
      ];

      const warnings: LabWarning[] = [];
      if (rpm < 10) warnings.push({ level: 'info', text: L('Пусни двигателя с плъзгача на модела, за да видиш силите при ускорение.', 'Start the engine with the model slider to see the forces when accelerating.') });
      if (A.wheelie) warnings.push({ level: 'warn', text: L(`В ${k + 1}-ва предавка двигателят може да вдигне предното колело: силата е ограничена до ${kN(A.F)}.`, `In gear ${k + 1} the engine can lift the front wheel: the force is limited to ${kN(A.F)}.`) });
      if (B.stoppie) warnings.push({ level: 'warn', text: L('Задното колело се отлепя от пътя – цялото спиране е на предното.', 'The rear wheel leaves the road – all the braking is on the front.') });
      if (C.mu > MU_TYRE) warnings.push({ level: 'error', text: L(`Гумите не държат: нужно μ = ${nb(C.mu, 2)} > ${nb(MU_TYRE, 1)}. По-бавно или по-широк завой.`, `The tyres cannot hold: μ needed ${C.mu.toFixed(2)} > ${MU_TYRE}. Slower, or a wider turn.`) });
      if (!warnings.some((w) => w.level === 'error' || w.level === 'warn')) warnings.push({ level: 'ok', text: L('Моторът държи пътя във всички три случая.', 'The bike keeps to the road in all three cases.') });
      return { values, checks, arrows, warnings };
    },
  };
}
