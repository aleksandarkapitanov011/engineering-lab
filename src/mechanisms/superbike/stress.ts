/**
 * Stress analysis of the track bike: finite element models (FEA) of twelve parts that carry its biggest loads, one shown
 * at a time, built and plotted by fea.ts (linear elastic, plane stress, constant-strain triangles). Here the two round
 * plates, held by their bolts; the con rod, the shock's rocker, the swingarm and the fork's tubes are in stressParts.ts, six more in stressMore.ts.
 *
 *  - the carrier of a front brake disc (7075-T6, 5 mm): the ten bobbins bring in the braking torque from the
 *    steel ring, the six bolts on the hub's flange hold it. The torque comes from the braking force of the
 *    Forces view (its deceleration), split between the two discs;
 *  - the rear sprocket (7075-T6, 6 mm, its real teeth): the chain pulls on the teeth where the tight run
 *    leaves the sprocket, the load falling off from tooth to tooth along the wrap; the six studs of the cush
 *    drive hold it. The pull is that of the Forces view: full throttle at the engine speed of the model, in
 *    the chosen gear. Which teeth are loaded follows the wheel's turn.
 *
 * Each model is worked out once (K = L·D·Lᵀ) and solved for a unit load, which is then scaled (the response is linear);
 * a new position of the wheel only needs the last, quick part. Peak stresses are read away
 * from the nodes the loads go in at, where a point load gives a stress of the contact, not of the part.
 * A mesh convergence study refines each mesh four times. Units: mm, N, MPa.
 */
import type { LabWarning, LText, StressDef, StressPlot, StressResult, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { CARRIER } from './brakes';
import { CHAIN_Z, PITCH, REAR_SEATS, rearSprocketOutline } from './chain';
import { all, contourPlot, convergencePlot, deformedPlot, gridMesh, loadPlate, locator, modelOf, plateMesh, plateModel, slot, stepOf, type Convergence, type NodeLoad, type PlateMesh, type PlateModel, type PlateSolution, type PlotView, type Pt, type Region } from './fea';
import { bikeForces } from './forces';
import { GEARS } from './gearbox';
import { DISC_Z } from './glb';
import { CS, F_TYRE, RW, S, Z_F, Z_R } from './params';
import { SPROCKET_R, windowAngle } from './sprocketData';
import { sectorSteps } from './heatRing';
import { MORE_STEPS, brakeRing, caliper, crank, handlebar, rearAxle, topClampPart } from './stressMore';
import { AL7075, PART_STEPS, S_REQ, check, conRod, forkLeg, kN, material, nb, shockRocker, size, swingarm, type StressCase } from './stressParts';

const L = (bg: string, en: string): LText => ({ bg, en });

const ALLOWABLE = AL7075.Rp / S_REQ;

/** Element sizes of the convergence study (mm), coarse to fine, and the mesh the view shows. */
const CARRIER_H = [6, 4, 2.8, 2.2];
/** The sprocket's: cells per tooth pitch round the loaded teeth (graded: coarser elsewhere). */
const SPROCKET_M = [4, 6, 10, 14];
const SHOWN = { carrier: 2, sprocket: 2 };
/** The peaks are read this far from the nodes the loads go in at (mm): a bobbin, a roller seat. */
const EXCLUDE = { carrier: 4.5, sprocket: 3 };
/** Share of the chain pull on the teeth along the wrap, from where the tight run leaves. */
const TOOTH_SHARE = [0.5, 0.25, 0.13, 0.07, 0.05];
/** Bolt heads and stud nuts clamp the part within this radius round the bolt (mm). */
const CLAMP = { carrier: 6, sprocket: 6 };

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ the carrier of a front disc

const carrierRegion = (): Region => ({
  rIn: CARRIER.bore,
  rOut: CARRIER.rOut,
  holes: Array.from({ length: CARRIER.windows }, (_, i) => {
    const a = ((i + 0.5) / CARRIER.windows) * TAU;
    return slot(CARRIER.winIn, CARRIER.winOut, a - CARRIER.winHalf, a + CARRIER.winHalf);
  }),
});

const clamped = (mesh: PlateMesh, centres: Pt[], r: number): number[] => {
  const out: number[] = [];
  for (let n = 0; n < mesh.x.length; n++) if (centres.some(([cx, cy]) => Math.hypot(mesh.x[n] - cx, mesh.y[n] - cy) <= r)) out.push(n);
  return out;
};

/** Boundary nodes within `r` of a point; the nearest boundary node if none. */
function nodesAround(mesh: PlateMesh, c: Pt, r: number, keep: (n: number) => boolean = () => true): number[] {
  const out: number[] = [];
  let near = -1;
  let nd = Infinity;
  for (let n = 0; n < mesh.x.length; n++) {
    if (!mesh.boundary[n]) continue;
    const d = (mesh.x[n] - c[0]) ** 2 + (mesh.y[n] - c[1]) ** 2;
    if (d <= r * r && keep(n)) out.push(n);
    if (d < nd) {
      nd = d;
      near = n;
    }
  }
  return out.length ? out : [near];
}

function* carrierModel(h: number): Generator<void, PlateModel> {
  const mesh = plateMesh(carrierRegion(), h);
  const bolts: Pt[] = Array.from({ length: CARRIER.bolts }, (_, i) => {
    const a = (i / CARRIER.bolts) * TAU;
    return [CARRIER.boltR * Math.cos(a), CARRIER.boltR * Math.sin(a)];
  });
  yield;
  return yield* plateModel(mesh, { E: AL7075.E, nu: AL7075.nu, t: CARRIER.t }, clamped(mesh, bolts, CLAMP.carrier));
}

/** The carrier under a unit torque load: 1 N in all, round the axle, split between the ten bobbins. */
function loadCarrier(model: PlateModel): PlateSolution {
  const { mesh } = model;
  const loads: NodeLoad[] = [];
  for (let k = 0; k < CARRIER.bobbins; k++) {
    const a = (k / CARRIER.bobbins) * TAU;
    const nodes = nodesAround(mesh, [CARRIER.rOut * Math.cos(a), CARRIER.rOut * Math.sin(a)], 4.5, (n) => Math.hypot(mesh.x[n], mesh.y[n]) > CARRIER.rOut - 0.5);
    const f = 1 / CARRIER.bobbins / nodes.length;
    // The ring is held back by the pads; the bobbins drive the carrier round the way the wheel's braking
    // torque acts on the disc (anticlockwise seen from the left, +z, as the wheel turns clockwise rolling forward).
    for (const n of nodes) {
      const an = Math.atan2(mesh.y[n], mesh.x[n]);
      loads.push({ node: n, fx: -f * Math.sin(an), fy: f * Math.cos(an) });
    }
  }
  return loadPlate(model, loads, EXCLUDE.carrier);
}
const solveCarrier = (h: number): PlateSolution => loadCarrier(all(carrierModel(h)));

// ------------------------------------------------------------------ the rear sprocket

/** The window between two arms, as the 3D plate cuts it (chain.ts). */
function sprocketWindow(i: number): Pt[] {
  const a = windowAngle(i);
  const pts: Pt[] = [];
  const n = 14;
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    const ang = a - SPROCKET_R.winHalf + 2 * SPROCKET_R.winHalf * t;
    const rr = SPROCKET_R.winIn + (SPROCKET_R.winOut - SPROCKET_R.winIn) * Math.sin(Math.PI * t) ** 0.6;
    pts.push([rr * Math.cos(ang), rr * Math.sin(ang)]);
  }
  return pts;
}

let outline: Pt[] | null = null;
const sprocketRegion = (): Region => {
  outline ??= rearSprocketOutline();
  return {
    rIn: SPROCKET_R.bore / 2,
    rOut: Math.max(...outline.map(([x, y]) => Math.hypot(x, y))) + 0.01,
    outline,
    holes: Array.from({ length: SPROCKET_R.windows }, (_, i) => sprocketWindow(i)),
  };
};

const TOOTH = TAU / Z_R;

/**
 * Mesh of the sprocket: m cells per tooth pitch all round, so that one mesh serves every position of the wheel; square
 * cells about the teeth, coarser towards the bore. The grid lines run down the middle of the teeth and of the seats, so
 * every tooth meshes the same.
 */
function sprocketMesh(m: number): PlateMesh {
  const reg = sprocketRegion();
  const angles = Array.from({ length: Z_R * m }, (_, i) => REAR_SEATS.phase + (i / m - 0.5) * TOOTH);
  const drF = (REAR_SEATS.r * TOOTH) / m;
  const rB = REAR_SEATS.r - REAR_SEATS.seat - 4;
  const drC = Math.max(drF, 24 / m);
  const nC = Math.max(2, Math.ceil((rB - reg.rIn) / drC));
  const nF = Math.max(2, Math.ceil((reg.rOut - rB) / drF));
  const radii = [...Array.from({ length: nC }, (_, i) => reg.rIn + ((rB - reg.rIn) * i) / nC), ...Array.from({ length: nF + 1 }, (_, i) => rB + ((reg.rOut - rB) * i) / nF)];
  return gridMesh(reg, radii, angles, drF);
}


/**
 * Angle (wheel frame at rest, rad) where the tight run leaves the rear sprocket: the upper common tangent of
 * the two sprockets, normal n with n·(C_front − C_rear) = R_rear − R_front.
 */
function tightAngle(): number {
  const rf = (Z_F * PITCH) / TAU;
  const dx = CS.x - RW.x;
  const dy = CS.y - RW.y;
  return Math.atan2(dy, dx) + Math.acos((REAR_SEATS.r - rf) / Math.hypot(dx, dy));
}

/** The seat at the tight run (its index round the sprocket) for a turn of the rear wheel by `angle`. */
export function tightSeat(angle: number): number {
  const k = Math.round((tightAngle() - angle - REAR_SEATS.phase) / TOOTH);
  return ((k % Z_R) + Z_R) % Z_R;
}

function* sprocketModel(m: number): Generator<void, PlateModel> {
  const mesh = sprocketMesh(m);
  const studs: Pt[] = Array.from({ length: SPROCKET_R.bolts }, (_, i) => {
    const a = windowAngle(i) - Math.PI / SPROCKET_R.windows;
    return [(SPROCKET_R.pcd / 2) * Math.cos(a), (SPROCKET_R.pcd / 2) * Math.sin(a)];
  });
  yield;
  return yield* plateModel(mesh, { E: AL7075.E, nu: AL7075.nu, t: SPROCKET_R.b }, clamped(mesh, studs, CLAMP.sprocket));
}

/** The sprocket under a unit chain pull (1 N in all), on the teeth from seat k0 back along the wrap. */
function loadSprocket(model: PlateModel, k0: number): PlateSolution {
  const { mesh } = model;
  const h = mesh.h;
  const loads: NodeLoad[] = [];
  TOOTH_SHARE.forEach((share, i) => {
    const a = REAR_SEATS.phase + (k0 + i) * TOOTH;
    const c: Pt = [REAR_SEATS.r * Math.cos(a), REAR_SEATS.r * Math.sin(a)];
    // The roller pulls along the chain: forward at the top, i.e. clockwise round the axle, and presses on the
    // half of its seat that faces that way.
    const dir: Pt = [Math.sin(a), -Math.cos(a)];
    // A pressure over the seat, highest straight ahead of the roller (cos ψ), not a point force: the stress
    // under it then stays finite as the mesh gets finer.
    const facing = (n: number): number => ((mesh.x[n] - c[0]) * dir[0] + (mesh.y[n] - c[1]) * dir[1]) / Math.max(1e-9, Math.hypot(mesh.x[n] - c[0], mesh.y[n] - c[1]));
    const nodes = nodesAround(mesh, c, REAR_SEATS.seat + 0.6 * h, (n) => facing(n) > 0.2);
    const wsum = nodes.reduce((t, n) => t + Math.max(0.2, facing(n)), 0);
    for (const n of nodes) {
      const w = (share * Math.max(0.2, facing(n))) / wsum;
      loads.push({ node: n, fx: w * dir[0], fy: w * dir[1] });
    }
  });
  return loadPlate(model, loads, EXCLUDE.sprocket);
}
const solveSprocket = (m: number, k0: number): PlateSolution => loadSprocket(all(sprocketModel(m)), k0);

// ------------------------------------------------------------------ cached solutions

let carrierShown: PlateSolution | null = null;
const sprocketShown = new Map<number, PlateSolution>();

/** The two models as shown, worked out in small steps: ahead of time (`prepareStress`), the rest when they are asked for. */
const carrierSteps = carrierModel(CARRIER_H[SHOWN.carrier]);
const sprocketSteps = sprocketModel(SPROCKET_M[SHOWN.sprocket]);
/**
 * Works the models out while the page has nothing better to do, a little at a time, so that the panel opens with the
 * results: the two plates first, then the other parts, last the disc's holes for the heat section. A timer that comes late means a busy page (the model is loading): it goes first, for a few seconds at most.
 */
function prepareStress(): void {
  const queue = [carrierSteps, sprocketSteps, ...PART_STEPS, ...MORE_STEPS, sectorSteps];
  let patience = 200;
  let due = 0;
  const wait = (ms: number): void => {
    due = performance.now() + ms;
    setTimeout(turn, ms);
  };
  const turn = (): void => {
    const from = performance.now();
    if (from - due > 10 && patience-- > 0) return wait(40);
    while (performance.now() - from < 6) if (!queue.some(stepOf)) return void carrierSolution();
    wait(12);
  };
  wait(300);
}

const carrierSolution = (): PlateSolution => (carrierShown ??= loadCarrier(modelOf(carrierSteps)));
const sprocketSolution = (k0: number): PlateSolution => {
  let s = sprocketShown.get(k0);
  if (!s) {
    // Keep the last few positions of the wheel.
    if (sprocketShown.size >= 8) sprocketShown.delete(sprocketShown.keys().next().value!);
    sprocketShown.set(k0, (s = loadSprocket(modelOf(sprocketSteps), k0)));
  }
  return s;
};

/** Peak stresses per unit load on each mesh (the sprocket at its reference position, seat 0 at the tight run). */
function solveStudy(): { carrier: Convergence; sprocket: Convergence } {
  const c = CARRIER_H.map((h, i) => (i === SHOWN.carrier ? carrierSolution() : solveCarrier(h)));
  const k0 = tightSeat(0);
  const s = SPROCKET_M.map((m, i) => (i === SHOWN.sprocket ? sprocketSolution(k0) : solveSprocket(m, k0)));
  const of = (r: PlateSolution[]): Pick<Convergence, 'elements' | 'peak'> => ({ elements: r.map((x) => x.mesh.tri.length / 3), peak: r.map((x) => x.peak) });
  return {
    carrier: { ...CONVERGENCE.carrier, ...of(c) },
    sprocket: { ...CONVERGENCE.sprocket, ...of(s) },
  };
}

/** What `solveStudy` gives (a test works it out again): eight models would take a phone several seconds. */
const CONVERGENCE: { carrier: Convergence; sprocket: Convergence } = {
  carrier: {
    title: L('Носач на диска', 'Disc carrier'),
    elements: [2040, 3048, 6192, 10488],
    peak: [0.0125585065, 0.0140673586, 0.0166898321, 0.0170196233],
    shown: SHOWN.carrier,
  },
  sprocket: {
    title: L('Задно зъбно колело', 'Rear sprocket'),
    elements: [2896, 6336, 17288, 33384],
    peak: [0.0232443256, 0.0241674838, 0.028431126, 0.0273758164],
    shown: SHOWN.sprocket,
  },
};

// Exposed for the tests.
export { CONVERGENCE, solveStudy, carrierSolution, sprocketSolution, solveCarrier, solveSprocket, ALLOWABLE, AL7075 };

// ------------------------------------------------------------------ the analysis

const convergence = (c: Convergence, scale: number): StressPlot => convergencePlot(L('Сходимост на мрежата', 'Mesh convergence'), () => [{ ...c, peak: c.peak.map((p) => p * scale) }]);

/** A point of a wheel turned by `a`, in the part as built (the field's points stand still, the mesh turns with the wheel). */
const unturned = (x: number, y: number, a: number): Pt => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];

function discCarrier({ forces, angles }: StressCase): StressResult {
  // Braking torque on each front disc: the road's braking force on the front tyre at its rolling radius.
  const Tdisc = (forces.brake.Bf * F_TYRE) / 1000 / 2;
  const total = (Tdisc * 1000) / CARRIER.bobbinR;
  const sol = carrierSolution();
  const at = locator(sol.mesh);
  const zCarrier = DISC_Z - 3.5;
  const view = (title: LText): PlotView => ({ sol, scale: total, rot: angles.wheelF ?? 0, title });
  return {
    fields: [
      {
        partId: 'wheelF',
        allowable: ALLOWABLE,
        stress: (p: Vec3) => {
          const x = p[0] / S;
          const y = p[1] / S;
          const r = Math.hypot(x, y);
          if (Math.abs(Math.abs(p[2] / S) - zCarrier) > CARRIER.t / 2 + 0.8 || r > CARRIER.rOut + 1 || r < CARRIER.bore - 1) return 0;
          return (at(...unturned(x, y, angles.wheelF ?? 0), sol.fem.nodalVm) ?? 0) * total;
        },
      },
    ],
    checks: [check(AL7075, L('Носач на предния диск', 'Front disc carrier'), sol.peak * total, L('Най-голямото напрежение е в корена на спиците, до болтовете.', 'The highest stress is at the root of the spokes, by the bolts.'))],
    plots: [
      contourPlot(L('Напрежение', 'Stress'), () => view(L('Носач на предния диск: σ по фон Мизес', 'Front disc carrier: von Mises σ'))),
      deformedPlot(L('Деформация', 'Deformation'), () => view(L('Носач на предния диск: деформирана форма', 'Front disc carrier: deformed shape'))),
      convergence(CONVERGENCE.carrier, total),
    ],
    values: [
      { label: L('Спирачна сила на предната гума', 'Braking force at the front tyre'), value: kN(forces.brake.Bf) },
      { label: L('Спирачен момент на един диск', 'Braking torque per disc'), value: `${Math.round(Tdisc)} N·m` },
      { label: L('Сила на една втулка', 'Force per bobbin'), value: kN(total / CARRIER.bobbins) },
      size(L('Елементи / възли', 'Elements / nodes'), sol),
      material(AL7075),
    ],
    warnings: [HELD],
  };
}

function rearSprocket({ forces, angles }: StressCase): StressResult {
  const pull = forces.accel.chain;
  const rot = angles.wheelR ?? 0;
  const k0 = tightSeat(rot);
  const sol = sprocketSolution(k0);
  const at = locator(sol.mesh);
  const view = (title: LText, zoom?: { c: Pt; half: number }): PlotView => ({ sol, scale: pull, rot, title, zoom });
  // The loaded teeth, close up: the tight seat with the tooth it pulls on ahead and the wrap behind.
  const aZoom = REAR_SEATS.phase + (k0 + 0.4) * TOOTH;
  const zoom = { c: [(REAR_SEATS.r - 8) * Math.cos(aZoom), (REAR_SEATS.r - 8) * Math.sin(aZoom)] as Pt, half: 34 };
  return {
    fields: [
      {
        partId: 'sprocketR',
        allowable: ALLOWABLE,
        stress: (p: Vec3) => (Math.abs(p[2] / S - CHAIN_Z) > SPROCKET_R.b / 2 + 0.8 ? 0 : (at(...unturned(p[0] / S, p[1] / S, rot), sol.fem.nodalVm) ?? 0) * pull),
      },
    ],
    checks: [check(AL7075, L('Задно зъбно колело', 'Rear sprocket'), sol.peak * pull, L('Най-голямото напрежение е в основата на най-натоварения зъб.', 'The highest stress is at the root of the most loaded tooth.'))],
    plots: [
      contourPlot(L('Напрежение', 'Stress'), () => view(L('Задно зъбно колело: σ по фон Мизес', 'Rear sprocket: von Mises σ'))),
      contourPlot(L('Зъби отблизо', 'Teeth close up'), () => view(L('Натоварените зъби: σ по фон Мизес', 'The loaded teeth: von Mises σ'), zoom)),
      deformedPlot(L('Деформация', 'Deformation'), () => view(L('Задно зъбно колело: деформирана форма', 'Rear sprocket: deformed shape'))),
      convergence(CONVERGENCE.sprocket, pull),
    ],
    values: [
      { label: L('Опън на веригата', 'Chain pull'), value: kN(pull) },
      { label: L('Дял на зъбите по обхвата', 'Share of the teeth along the wrap'), value: TOOTH_SHARE.map((s) => `${Math.round(s * 100)} %`).join(' · ') },
      size(L('Елементи / възли', 'Elements / nodes'), sol),
      material(AL7075),
    ],
    warnings: [
      HELD,
      ...(pull > 0 ? [] : [{ level: 'info' as const, text: L('Двигателят не тегли: задното зъбно колело е ненатоварено. Завъртете плъзгача на оборотите.', 'The engine is not pulling: the rear sprocket carries no load. Move the engine speed slider.') }]),
    ],
  };
}

const HELD: LabWarning = {
  level: 'info',
  text: L(
    'Сивите точки са закрепените възли под болтовете. Пиковете се отчитат извън възлите, в които влизат силите – там точковата сила дава контактно напрежение, а не напрежение в детайла.',
    'Grey dots are the nodes held under the bolts. The peaks are read away from the nodes the forces go in at – there a point force gives a contact stress, not a stress of the part.',
  ),
};

/** The parts to choose from (`part` counts from 1). */
const PARTS: { name: LText; of: (c: StressCase) => StressResult; braked?: boolean }[] = [
  { name: L('Носач на диска', 'Disc carrier'), of: discCarrier, braked: true },
  { name: L('Задно зъбно колело', 'Rear sprocket'), of: rearSprocket },
  { name: L('Мотовилка', 'Con rod'), of: conRod },
  { name: L('Коромисло', 'Shock rocker'), of: shockRocker },
  { name: L('Махало', 'Swingarm'), of: swingarm },
  { name: L('Вилка', 'Fork'), of: forkLeg, braked: true },
  { name: L('Колянов вал', 'Crankshaft'), of: crank },
  { name: L('Спирачен диск', 'Brake disc'), of: brakeRing, braked: true },
  { name: L('Спирачен апарат', 'Brake caliper'), of: caliper, braked: true },
  { name: L('Горна скоба', 'Top clamp'), of: topClampPart, braked: true },
  { name: L('Кормило', 'Handlebar'), of: handlebar, braked: true },
  { name: L('Задна ос', 'Rear axle'), of: rearAxle },
];

export function createStress(): StressDef {
  if (typeof document !== 'undefined') prepareStress();
  return {
    title: L('Якост – FEA', 'Strength – FEA'),
    intro: L(
      'Дванадесет детайла, през които минават най-големите сили – изберете един. Цветовете върху модела са напрежението по фон Мизес, сметнато с крайни елементи (FEA). Оборотите идват от плъзгача на модела.',
      'Twelve parts that carry the biggest forces – choose one. The colours on the model are the von Mises stress, worked out with finite elements (FEA). The engine speed comes from the model slider.',
    ),
    note: L(
      'Равнинно напрегнато състояние, линейно-еластичен материал. Моделите са разделени на триъгълни елементи; цветовете са на ивици, всяка с една дванадесета от скалата вдясно. Белите стрелки са силите, сивите точки – закрепените възли (само при носача и зъбното колело), кръгчето е най-голямото напрежение. Деформацията е увеличена, за да се види; пунктирът е формата без натоварване. „Сходимост на мрежата“: същият модел с четири все по-фини мрежи; синята точка е мрежата в изгледите, а Δ е разликата на нейния пик от този на най-фината. „Сравнение с греда“: същото напрежение, сметнато по формулата за огъване σ = M·y / I.',
      'Plane stress, linear elastic material. The models are divided into triangular elements; the colours come in bands, each a twelfth of the scale on the right. White arrows are the forces, grey dots the fixed nodes (only on the carrier and the sprocket), the circle is the highest stress. The deformation is magnified to be seen; the dashed line is the shape without load. “Mesh convergence”: the same model on four ever finer meshes; the blue point is the mesh of the views, Δ how far its peak is from that of the finest. “Against a beam”: the same stress worked out with the bending formula σ = M·y / I.',
    ),
    params: [
      { id: 'part', label: L('Детайл', 'Part'), kind: 'choice', options: PARTS.map((_, i) => i + 1), default: 1, format: (v) => lt(PARTS[v - 1].name) },
      { id: 'k', label: L('Предавка', 'Gear'), kind: 'choice', options: GEARS.map((_, i) => i + 1), default: 1, format: (v) => `${v}`, hint: L('За зъбното колело, коромислото, махалото и задната ос.', 'For the sprocket, the rocker, the swingarm and the rear axle.') },
      {
        id: 'brake',
        label: L('Спиране – закъснение', 'Braking – deceleration'),
        kind: 'range',
        min: 0.2,
        max: 1.4,
        step: 0.05,
        default: 1.1,
        format: (v) => `${nb(v, 2)} g`,
        hint: L('За диска, носача му, спирачния апарат, вилката, горната скоба и кормилото.', 'For the disc, its carrier, the caliper, the fork, the top clamp and the handlebar.'),
      },
      {
        id: 'bump',
        label: L('Неравност – товар на задното колело', 'Bump – load on the rear wheel'),
        kind: 'range',
        min: 1,
        max: 3,
        step: 0.1,
        default: 1.4,
        format: (v) => `× ${nb(v, 1)}`,
        hint: L('За коромислото, махалото и задната ос. 1 е гладък път.', 'For the rocker, the swingarm and the rear axle. 1 is a smooth road.'),
      },
    ],
    evaluate(values, rpm, angles): StressResult {
      const val = (id: string, d: number): number => (Number.isFinite(values[id]) ? values[id] : d);
      const k = Math.max(0, Math.min(GEARS.length - 1, Math.round(val('k', 1)) - 1));
      const brakeG = Math.max(0.05, val('brake', 1.1));
      rpm = Number.isFinite(rpm) ? Math.max(0, rpm) : 0;
      const part = PARTS[Math.round(val('part', 1)) - 1] ?? PARTS[0];
      const forces = bikeForces(rpm, k, brakeG, 80, 60);
      const r = part.of({ forces, rpm, angles, brakeG, bump: Math.max(0, val('bump', 1.4)) });
      if (part.braked && forces.brake.stoppie)
        r.warnings.push({ level: 'info', text: L('При това закъснение задното колело се вдига: предната спирачка поема цялото спиране.', 'At this deceleration the rear wheel lifts: the front brake does all the braking.') });
      for (const c of r.checks)
        if (c.safety < c.required)
          r.warnings.push({ level: c.safety < 1 ? 'error' : 'warn', text: { bg: `${c.label.bg}: сигурността ${nb(c.safety, 2)} е под ${nb(c.required, 1)}.`, en: `${c.label.en}: the safety ${c.safety.toFixed(2)} is below ${c.required.toFixed(1)}.` } });
      return r;
    },
  };
}
