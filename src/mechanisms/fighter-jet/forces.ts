/**
 * Forces panel of the fighter jet: what acts on the whole jet in four situations – the take-off run, a steady climb,
 * a level turn and the run after touch-down. The same simple jet as in the notebook (physics.ts, notebook/aero.ts):
 *  - one rigid body with its centre of gravity `CG`; the wheel loads follow from the moments about the main wheels;
 *  - in the air the lift is square to the path and the drag along it; the stabilisers balance the moments (not shown);
 *  - the thrust is that of the engines on the bench, less a little for the intakes, at any speed (assumed);
 *  - the model stands level in the 3D view, so it is the weight that leans: the arrows are drawn in the jet's own axes.
 * Units: N, m/s, m; mm for places; km/h and kN for display.
 */
import type { ForceArrow, ForcesDef, ForcesResult, LText, LabValue, LabWarning, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { DRY, REHEAT, engineAt } from './cycle';
import { LANDING } from './landing';
import { BRAKING, CD_BRAKES, CD_RUN, CHUTE, CL_MAX, CL_RUN, INSTALLED, N_MAX, ROLLING, STALL, V_LIFT_OFF, angleFor, rad, stallSpeed, turning, wingLimit } from './notebook/aero';
import { NOZZLE } from './nozzles';
import { PARACHUTE } from './outside';
import { MAIN_AXLE, NOSE_AXLE, S, WHEELBASE } from './params';
import { ASPECT, C_D0, G, MASS, OSWALD, RHO, WEIGHT, WING, level } from './physics';

const L = (bg: string, en: string): LText => ({ bg, en });
/** With a comma: values, labels and formats go through `tr`, which makes it a point in English. In an `L` the English text needs the point itself. */
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (F: number): string => `${nb(F / 1000, Math.abs(F) < 9950 ? 1 : 0)} kN`;

export const COLOURS = { weight: '#8a63d2', lift: '#3c9dff', ground: '#2fbf71', thrust: '#ff7a1a', drag: '#ff5a3c', inertia: '#f0c030' };

/** Centre of gravity with half the fuel (as in the notebook), mm, and how far it is ahead of the main wheels at landing (they carry 90 %). */
export const CG = { x: 3400, y: 1900 };
export const CG_LANDING = MAIN_AXLE.x + 0.1 * WHEELBASE;
/** Friction of a braked tyre on a dry runway (assumed). */
export const MU_TYRE = 0.7;

const pressure = (v: number): number => 0.5 * RHO * (v / 3.6) ** 2;
const polar = (cl: number): number => C_D0 + cl ** 2 / (Math.PI * ASPECT * OSWALD);

/** Thrust of both engines in the jet, N. */
export const thrustAt = (rpm: number, reheat: boolean): number => 2 * INSTALLED * (reheat ? REHEAT.thrust : (engineAt(rpm)?.thrust ?? 0));

/** Loads of the nose wheels and of both main wheels, N: `down` is what presses on the runway, `ahead` the moment about the main wheels that presses the nose down, N·m. */
const wheels = (down: number, arm: number, ahead: number): { nose: number; main: number } => {
  const nose = (down * arm + ahead) / (WHEELBASE / 1000);
  return { nose, main: down - nose };
};

/** The take-off run at v km/h with all wheels on the runway. */
export function runUp(v: number, thrust: number) {
  const q = pressure(v);
  const lift = q * WING * CL_RUN;
  const drag = q * WING * CD_RUN;
  const down = WEIGHT - lift;
  // Before the thrust overcomes the friction, the wheels stand still.
  const rolling = Math.min(ROLLING * down, Math.max(0, thrust - drag));
  const push = thrust - drag - rolling;
  const h = CG.y / 1000;
  const load = wheels(down, (CG.x - MAIN_AXLE.x) / 1000, (thrust * NOZZLE.y) / 1000 - (drag + push) * h);
  return { lift, drag, rolling, push, a: push / MASS, ...load };
}

/** A climb at a steady v km/h, as steep as the thrust allows; path and jet's angle in degrees. Straight up it still speeds up by `push`. */
export function climb(v: number, thrust: number) {
  const qS = pressure(v) * WING;
  let [path, alpha, lift, drag] = [0, 0, 0, 0];
  // The lift needed depends on the climb, the climb on the drag of that lift: settles within some tens of rounds.
  for (let i = 0; i < 200; i++) {
    lift = Math.max(0, WEIGHT * Math.cos(path * rad) - thrust * Math.sin(alpha * rad));
    const cl = Math.min(CL_MAX, lift / qS);
    lift = cl * qS;
    alpha += (angleFor(cl) - alpha) / 2;
    drag = qS * polar(cl);
    const sin = (thrust * Math.cos(alpha * rad) - drag) / WEIGHT;
    path += (Math.asin(Math.max(-1, Math.min(1, sin))) / rad - path) / 2;
  }
  const push = thrust * Math.cos(alpha * rad) - drag - WEIGHT * Math.sin(path * rad);
  return { path, alpha, lift, drag, push: Math.abs(push) < 1 ? 0 : push, cl: lift / qS, up: (v / 3.6) * Math.sin(path * rad) };
}

/** A level turn at v km/h and n times the weight, or as much of it as the wing can give. */
export function turnAt(v: number, wanted: number, thrust: number) {
  const n = Math.min(wanted, wingLimit(v));
  const t = turning(v, Math.max(1, n));
  const drag = pressure(v) * WING * polar(t.cl);
  return { ...t, n, lift: n * WEIGHT, side: WEIGHT * Math.sqrt(Math.max(0, n * n - 1)), drag, gain: (thrust - drag) / MASS };
}

/** The run after touch-down at v km/h with air brakes and wheel brakes, engines at idle (their push left out). */
export function rollOut(v: number, chute: boolean) {
  const q = pressure(v);
  const W = LANDING.mass * G;
  const lift = q * WING * CL_RUN;
  const drag = q * WING * CD_BRAKES;
  const cloth = chute ? q * CHUTE : 0;
  const brakes = BRAKING * (W - lift);
  const slow = drag + cloth + brakes;
  const h = CG.y / 1000;
  const load = wheels(W - lift, (CG_LANDING - MAIN_AXLE.x) / 1000, slow * h - drag * h - (cloth * PARACHUTE.y) / 1000);
  return { weight: W, lift, drag, cloth, brakes, slow, a: slow / LANDING.mass, ...load };
}

// ------------------------------------------------------------------------------------------------------------ arrows

const sc = (p: Vec3): Vec3 => [p[0] * S, p[1] * S, p[2] * S];
const OFF = Math.round(V_LIFT_OFF / 10) * 10;
/** Where the drag is drawn: above the back, clear of the other arrows (it is worked out at the height of the centre of gravity). */
const AIR: Vec3 = [CG.x, CG.y + 1100, 0];

const GEAR = /^(nose(Leg|Wheels|Doors|Bay|GearWiring)|main(Leg|Door)|gearWiring|hydGear|wheel|bay|lights)/;

export function createForces(partIds: string[]): ForcesDef {
  // In the air the wheels are put away: here they fade, since the panel shows the model at rest.
  const flying = partIds.filter((id) => !GEAR.test(id));
  const onOff = (v: number): string => lt(v ? L('с', 'on') : L('без', 'off'));
  return {
    title: L('Сили върху самолета', 'Forces on the jet'),
    intro: L(
      'Какво действа на целия самолет при излитане, изкачване, завой и кацане. Оборотите на двигателите идват от плъзгача на модела. Моделът стои изправен, затова в полет се накланя стрелката на тежестта, а не самолетът.',
      'What acts on the whole jet in take-off, climb, turn and landing. The engines’ speed comes from the model slider. The model stays level, so in flight it is the weight’s arrow that leans, not the jet.',
    ),
    params: [
      { id: 'reheat', label: L('Форсаж', 'Afterburners'), kind: 'choice', options: [0, 1], default: 0, format: onOff },
      { id: 'run', label: L('Излитане – скорост', 'Take-off – speed'), kind: 'range', min: 0, max: 240, step: 10, default: 100, format: (v) => `${v} km/h`, hint: L(`Отлепя се при около ${OFF} km/h, щом вдигне носа.`, `It lifts off at about ${OFF} km/h, once the nose is raised.`) },
      { id: 'climb', label: L('Изкачване – скорост', 'Climb – speed'), kind: 'range', min: 300, max: 900, step: 20, default: 600, format: (v) => `${v} km/h` },
      { id: 'v', label: L('Завой – скорост', 'Turn – speed'), kind: 'range', min: 300, max: 900, step: 20, default: 700, format: (v) => `${v} km/h` },
      { id: 'n', label: L('Завой – претоварване', 'Turn – load factor'), kind: 'range', min: 1.1, max: 9.5, step: 0.1, default: 3, format: (v) => `n = ${nb(v, 1)}`, hint: L('Колко пъти по-тежко става всичко в самолета.', 'How many times heavier everything in the jet becomes.') },
      { id: 'land', label: L('Кацане – скорост', 'Landing – speed'), kind: 'range', min: 20, max: LANDING.speed, step: 5, default: 180, format: (v) => `${v} km/h` },
      { id: 'chute', label: L('Спирачен парашут', 'Braking parachute'), kind: 'choice', options: [0, 1], default: 1, format: onOff },
    ],
    arrowScale: 2.7,
    groups: [
      { id: 'takeoff', label: L('Излитане', 'Take-off'), view: { target: sc([4600, 1300, 0]), dir: [0.3, 0.16, 1], radius: 150 } },
      { id: 'climb', label: L('Изкачване', 'Climb'), focus: flying, view: { target: sc([4600, 1900, 0]), dir: [0.3, 0.16, 1], radius: 165 } },
      { id: 'turn', label: L('Завой', 'Turn'), focus: flying, view: { target: sc([3400, 1900, 0]), dir: [-1, 0.16, 0.1], radius: 165 } },
      { id: 'landing', label: L('Кацане', 'Landing'), view: { target: sc([4200, 1300, 0]), dir: [0.3, 0.16, 1], radius: 150 } },
    ],
    legend: [
      { color: COLOURS.weight, label: L('Тежест m·g', 'Weight m·g') },
      { color: COLOURS.lift, label: L('Подемна сила L', 'Lift L') },
      { color: COLOURS.thrust, label: L('Тяга F', 'Thrust F') },
      { color: COLOURS.drag, label: L('Съпротивление D и спирачки B', 'Drag D and brakes B') },
      { color: COLOURS.ground, label: L('Пистата върху колелата N', 'Runway on the wheels N') },
      { color: COLOURS.inertia, label: L('Инерция m·a', 'Inertia m·a') },
    ],
    evaluate(inputs, rpm): ForcesResult {
      const val = (id: string, d: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(inputs[id]) ? inputs[id] : d));
      const reheat = val('reheat', 0, 0, 1) >= 0.5;
      const chute = val('chute', 1, 0, 1) >= 0.5;
      const [vr, vc, vt, vl] = [val('run', 100, 0, 240), val('climb', 600, 300, 900), val('v', 700, 300, 900), val('land', 180, 0, LANDING.speed)];
      const wanted = val('n', 3, 1, 9.5);
      const F = thrustAt(Number.isFinite(rpm) ? Math.max(0, rpm) : 0, reheat);
      const R = runUp(vr, F);
      const C = climb(vc, F);
      const T = turnAt(vt, wanted, F);
      const B = rollOut(vl, chute);

      const arrows: ForceArrow[] = [];
      const put = (group: string, at: Vec3, dir: Vec3, N: number, name: string, color: string, mode: 'from' | 'to' = 'from', labelAt?: number): void => {
        // (Too small to be drawn to scale, and zero has no direction.)
        if (Math.abs(N) < 50) return;
        arrows.push({ group, at: sc(at), dir: N < 0 ? [-dir[0], -dir[1], -dir[2]] : dir, magnitude: Math.abs(N), label: name && `${name} ${kN(Math.abs(N))}`, color, mode, gap: mode === 'to' ? 1.5 : undefined, labelAt });
      };
      const cg: Vec3 = [CG.x, CG.y, 0];
      const nose: Vec3 = [NOSE_AXLE.x, 0, 0];
      /** The same on both main wheels; the name on the near one. */
      const mains = (group: string, dir: Vec3, N: number, name: string, color: string, mode: 'from' | 'to'): void => {
        for (const side of [1, -1]) put(group, [MAIN_AXLE.x, 0, side * MAIN_AXLE.z], dir, N / 2, side > 0 ? `${name} 2 ×` : '', color, mode);
      };
      const tail: Vec3 = [NOZZLE.rear, NOZZLE.y, 0];

      put('takeoff', cg, [0, -1, 0], WEIGHT, 'm·g', COLOURS.weight);
      put('takeoff', cg, [0, 1, 0], R.lift, 'L', COLOURS.lift);
      put('takeoff', tail, [1, 0, 0], F, '2·F', COLOURS.thrust, 'to');
      put('takeoff', AIR, [-1, 0, 0], R.drag, 'D', COLOURS.drag);
      mains('takeoff', [0, 1, 0], R.main, 'N₂', COLOURS.ground, 'to');
      put('takeoff', nose, [0, 1, 0], R.nose, 'N₁', COLOURS.ground, 'to', 0.4);
      put('takeoff', cg, [-1, 0, 0], R.push, 'm·a', COLOURS.inertia, 'to');

      // In the jet's axes: the path lies α below the nose, straight up is `up`.
      const [sa, ca, sp, cp] = [Math.sin(C.alpha * rad), Math.cos(C.alpha * rad), Math.sin(C.path * rad), Math.cos(C.path * rad)];
      const along: Vec3 = [ca, -sa, 0];
      const square: Vec3 = [sa, ca, 0];
      const up: Vec3 = [sp * along[0] + cp * square[0], sp * along[1] + cp * square[1], 0];
      const back: Vec3 = [-along[0], -along[1], 0];
      put('climb', cg, [-up[0], -up[1], 0], WEIGHT, 'm·g', COLOURS.weight);
      put('climb', cg, square, C.lift, 'L', COLOURS.lift);
      put('climb', tail, [1, 0, 0], F, '2·F', COLOURS.thrust, 'to');
      put('climb', AIR, back, C.drag, 'D', COLOURS.drag);
      put('climb', cg, back, C.push, 'm·a', COLOURS.inertia, 'to');

      // A turn to the right, seen from behind: the jet's own "up" leans over the centre of the turn (+z).
      const bank = T.bank * rad;
      put('turn', cg, [0, 1, 0], T.lift, 'L = n·m·g', COLOURS.lift);
      put('turn', cg, [0, -Math.cos(bank), Math.sin(bank)], WEIGHT, 'm·g', COLOURS.weight);
      put('turn', cg, [0, -Math.sin(bank), -Math.cos(bank)], T.side, 'm·v²/R', COLOURS.inertia);

      put('landing', cg, [0, -1, 0], B.weight, 'm·g', COLOURS.weight);
      put('landing', cg, [0, 1, 0], B.lift, 'L', COLOURS.lift);
      put('landing', AIR, [-1, 0, 0], B.drag, 'D', COLOURS.drag);
      put('landing', [PARACHUTE.x0, PARACHUTE.y, 0], [-1, 0, 0], B.cloth, 'D₂', COLOURS.drag);
      mains('landing', [-1, 0, 0], B.brakes, 'B', COLOURS.drag, 'from');
      mains('landing', [0, 1, 0], B.main, 'N₂', COLOURS.ground, 'to');
      put('landing', nose, [0, 1, 0], B.nose, 'N₁', COLOURS.ground, 'to', 0.4);
      put('landing', cg, [1, 0, 0], B.slow, 'm·a', COLOURS.inertia);

      const g = (a: number): string => `${nb(a, 1)} m/s² = ${nb(a / G, 2)} g`;
      const values: LabValue[] = [
        { label: L('Тяга на двата двигателя', 'Thrust of both engines'), value: kN(F) },
        { label: L('Излитане: ускорение', 'Take-off: acceleration'), value: g(R.a) },
        { label: L('Излитане: носово / основни колела', 'Take-off: nose / main wheels'), value: `${kN(R.nose)} / ${kN(R.main)}` },
        { label: L('Излитане: въздух / търкаляне', 'Take-off: air / rolling'), value: `${kN(R.drag)} / ${kN(R.rolling)}` },
        { label: L('Изкачване: ъгъл на пътя', 'Climb: angle of the path'), value: `${nb(C.path)}°` },
        { label: L('Изкачване: нагоре всяка секунда', 'Climb: up every second'), value: `${nb(C.up)} m/s` },
        { label: L('Завой: наклон', 'Turn: bank'), value: `${nb(T.bank)}°` },
        { label: L('Завой: радиус', 'Turn: radius'), value: `${Math.round(T.radius / 10) * 10} m` },
        { label: L('Завой: съпротивление', 'Turn: drag'), value: kN(T.drag) },
        { label: L('Завой: скорост за секунда', 'Turn: speed each second'), value: `${T.gain < 0 ? '–' : '+'}${nb(Math.abs(T.gain) * 3.6)} km/h` },
        { label: L('Кацане: закъснение', 'Landing: deceleration'), value: g(B.a) },
        { label: L('Кацане: въздух / колела', 'Landing: air / wheels'), value: `${kN(B.drag + B.cloth)} / ${kN(B.brakes)}` },
        { label: L('Кацане: носово / основни колела', 'Landing: nose / main wheels'), value: `${kN(B.nose)} / ${kN(B.main)}` },
      ];

      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({ label, formula, stress, limit, unit, safety: limit / Math.max(stress, 1e-9), required, note });
      const checks: StrengthCheck[] = [
        check(L('Изкачване – ъгъл към въздуха', 'Climb – angle to the air'), 'α < α_max', C.alpha, STALL.vortices, '°', 1.2, L('Над този ъгъл въздухът се откъсва от крилото.', 'Above this angle the air breaks away from the wing.')),
        check(L('Полет с един двигател', 'Flight on one engine'), 'D < F', level(vc).drag / 1000, F / 2000, 'kN', 1, L('Тягата на единия двигател спрямо съпротивлението при скоростта на изкачване.', 'The thrust of one engine against the drag at the speed of the climb.')),
        check(L('Завой – срив', 'Turn – stall'), 'v > v_min·√n', stallSpeed() * Math.sqrt(wanted), vt, 'km/h', 1, L('Крилото не може да даде повече подемна сила при тази скорост.', 'The wing cannot give more lift at this speed.')),
        check(L('Завой – якост', 'Turn – strength'), 'n < 9', wanted, N_MAX, '', 1, L('Границата е приета, обичайна за класа.', 'The limit is assumed, usual for the class.')),
        check(L('Кацане – сцепление на гумите', 'Landing – grip of the tyres'), 'μ = B / N₂', B.brakes / B.main, MU_TYRE, '', 1.2, L('Суха писта (прието). На мокра сцеплението е около половината.', 'Dry runway (assumed). On a wet one the grip is about half.')),
      ];

      const warnings: LabWarning[] = [];
      if (!reheat && F < 0.5 * 2 * INSTALLED * DRY.thrust) warnings.push({ level: 'info', text: L('Двигателите са на малка тяга. Дай повече обороти с плъзгача на модела или включи форсажа.', 'The engines give little thrust. Raise their speed with the model slider or switch the afterburners on.') });
      if (C.path < -0.5) warnings.push({ level: 'warn', text: L(`Тягата е по-малка от съпротивлението: самолетът се спуска под ${nb(-C.path)}°.`, `The thrust is less than the drag: the jet comes down at ${nb(-C.path)}°.`) });
      if (C.push > 0) warnings.push({ level: 'info', text: L('Тягата е повече от тежестта и съпротивлението: самолетът се ускорява право нагоре.', 'The thrust is more than the weight and the drag: the jet speeds up straight upwards.') });
      if (wanted > wingLimit(vt)) warnings.push({ level: 'error', text: L(`Срив: при ${vt} km/h крилото дава най-много n = ${nb(wingLimit(vt), 1)}. Стрелките са за толкова.`, `Stall: at ${vt} km/h the wing gives at most n = ${wingLimit(vt).toFixed(1)}. The arrows are for that.`) });
      if (wanted > N_MAX) warnings.push({ level: 'error', text: L('Над n = 9 конструкцията може да се повреди, а пилотът да загуби съзнание.', 'Above n = 9 the structure may be damaged and the pilot may pass out.') });
      if (T.gain < -0.5) warnings.push({ level: 'info', text: L('В този завой съпротивлението е по-голямо от тягата: самолетът губи скорост.', 'In this turn the drag is larger than the thrust: the jet loses speed.') });
      if (vr >= stallSpeed()) warnings.push({ level: 'info', text: L('Почти е време за вдигане на носа: с по-голям ъгъл крилото ще поеме цялата тежест.', 'It is almost time to raise the nose: at a larger angle the wing will take the whole weight.') });
      if (!warnings.some((w) => w.level === 'error' || w.level === 'warn')) warnings.push({ level: 'ok', text: L('И в четирите случая самолетът е в границите си.', 'In all four cases the jet is within its limits.') });
      return { values, checks, arrows, warnings };
    },
  };
}
