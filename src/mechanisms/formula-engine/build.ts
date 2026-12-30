/** From the castings to parts of the scene: still ones, turning ones, and those the crankshaft and the cams drive. */
import * as THREE from 'three';
import type { KinematicBody, KinematicLink, PartBuildContext, Vec3 } from '../../core/types';
import { solveSpeeds } from '../../core/kinematics';
import { compressorWheel, turbineWheel } from '../turbocharger/wheels';
import { CWHEEL, TWHEEL } from '../turbocharger/params';
import { shape } from './glb';
import { look, type Look } from './looks';
import * as P from './params';
import { CYLINDERS, FRONT, S, TIMING, TURBO, type Cylinder, type Kind, type P3, type Side } from './params';

const L = (bg: string, en: string) => ({ bg, en });
export const SIDES: Side[] = ['R', 'L'];

// ------------------------------------------------------------------------------------------------------ what turns
/** Middle of the pumps' outer rotors, beside their shaft, and the teeth of the two rotors. */
export const PUMP = { outer: [P.PUMPS[0], P.PUMPS[1] + 2.4] as [number, number], inner: 6, round: 7 };
/** The turbocharger makes this many turns to one of the crankshaft at full speed (nothing but the gas links them). */
export const TURBO_TURNS = TURBO.maxRpm / P.RPM.max;

/** Every shaft lies along the engine; positive is clockwise seen from the front, as the crankshaft turns. */
const body = (id: string, [y, z]: readonly number[], bg: string, en: string): KinematicBody => ({ id, label: L(bg, en), origin: [0, y * S, z * S], axis: [-1, 0, 0] });
export const BODIES: KinematicBody[] = [
  body('crank', [0, 0], 'Колянов вал', 'Crankshaft'),
  body('centre', P.CENTRE, 'Средно зъбно колело', 'Centre gear'),
  ...SIDES.flatMap((s) => [
    body(`idler${s}`, P.idlerPlace(s), s === 'R' ? 'Дясно междинно колело' : 'Ляво междинно колело', s === 'R' ? 'Right idler' : 'Left idler'),
    body(`camI${s}`, P.camPlace(s, 'I'), s === 'R' ? 'Десен всмукателен вал' : 'Ляв всмукателен вал', s === 'R' ? 'Right intake camshaft' : 'Left intake camshaft'),
    body(`camE${s}`, P.camPlace(s, 'E'), s === 'R' ? 'Десен изпускателен вал' : 'Ляв изпускателен вал', s === 'R' ? 'Right exhaust camshaft' : 'Left exhaust camshaft'),
  ]),
  body('machineIdler', P.MACHINE_IDLER, 'Междинно колело на електрическата машина', 'Idler of the electric machine'),
  body('machine', P.MACHINE, 'Електрическа машина', 'Electric machine'),
  body('pumpIdler', P.PUMP_IDLER, 'Междинно колело на помпите', 'Idler of the pumps'),
  body('pumps', P.PUMPS, 'Помпи', 'Pumps'),
  body('pumpOuter', PUMP.outer, 'Външни ротори на помпите', 'Outer rotors of the pumps'),
  body('turbo', [TURBO.y, 0], 'Турбокомпресор', 'Turbocharger'),
];
const mesh = (from: string, to: string, zFrom: number, zTo: number): KinematicLink => ({ kind: 'external-gear', from, to, zFrom, zTo });
export const LINKS: KinematicLink[] = [
  mesh('crank', 'centre', TIMING.crank, TIMING.centre),
  ...SIDES.flatMap((s) => [mesh('centre', `idler${s}`, TIMING.small, TIMING.idler), mesh(`idler${s}`, `camI${s}`, TIMING.idler, TIMING.cam), mesh(`camI${s}`, `camE${s}`, TIMING.cam, TIMING.cam)]),
  mesh('crank', 'machineIdler', FRONT.machine.crank, FRONT.machine.idler),
  mesh('machineIdler', 'machine', FRONT.machine.idler, FRONT.machine.pinion),
  mesh('crank', 'pumpIdler', FRONT.pumps.crank, FRONT.pumps.idler),
  mesh('pumpIdler', 'pumps', FRONT.pumps.idler, FRONT.pumps.gear),
  { kind: 'internal-gear', from: 'pumps', to: 'pumpOuter', zFrom: PUMP.inner, zTo: PUMP.round },
  // (The ratio at full speed: the gas joins them, not gears.)
  { kind: 'internal-gear', from: 'crank', to: 'turbo', zFrom: TURBO_TURNS, zTo: 1 },
];
/** Turns of every body to one of the crankshaft, with their sign. */
export const TURNS = solveSpeeds({ input: 'crank', output: 'camIR', bodies: BODIES, links: LINKS }, 1);
const TURN = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
const BACK = TURN.clone().invert();

/** A group in which shapes of the engine's frame stand right: in the scene, or on a body. */
function placed(bodyId?: string): THREE.Group {
  const g = new THREE.Group();
  const b = BODIES.find((x) => x.id === bodyId);
  if (b) {
    g.quaternion.copy(BACK);
    g.position.set(...b.origin).multiplyScalar(-1).applyQuaternion(BACK);
  }
  return g;
}
/** An offset given in the engine's frame (mm), in the frame of a body and in scene units. */
export function offset(v: P3, bodyId?: string): Vec3 {
  const o = new THREE.Vector3(...v).multiplyScalar(S);
  return (bodyId ? o.applyQuaternion(BACK) : o).toArray() as Vec3;
}

// --------------------------------------------------------------------------------------------------------- meshes
export type Shapes = [Look, string[]][];
/** What a part shows: names of castings for each metal. */
function meshes(ctx: PartBuildContext, list: Shapes): THREE.Mesh[] {
  return list.flatMap(([l, names]) => {
    const material = look(ctx, l);
    return names.map((n) => {
      const g = WHEELS[n]?.() ?? shape(n);
      const m = new THREE.Mesh(g, g.attributes.color ? look(ctx, l, S, true) : material);
      m.name = n;
      return m;
    });
  });
}
export function solid(ctx: PartBuildContext, list: Shapes, bodyId?: string): THREE.Group {
  const g = placed(bodyId);
  g.add(...meshes(ctx, list));
  return new THREE.Group().add(g);
}
/** The wheels of the turbocharger module (their front is +z there), at the size of this engine. */
const wheel = (make: () => THREE.BufferGeometry, k: readonly [number, number], x: number, back: number): (() => THREE.BufferGeometry) => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (!g) {
      g = make();
      g.deleteAttribute('uv');
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).scale(new THREE.Vector3(k[0], k[0], k[1])).multiply(new THREE.Matrix4().makeTranslation(0, 0, -back)));
      g.translate(x, TURBO.y, 0).scale(S, S, S);
      Object.assign(g.userData, { smooth: true, keep: true });
    }
    return g;
  };
};
const WHEELS: Record<string, () => THREE.BufferGeometry> = {
  compressorWheel: wheel(compressorWheel, TURBO.compressor.k, TURBO.compressor.x, CWHEEL.back),
  turbineWheel: wheel(turbineWheel, TURBO.turbine.k, TURBO.turbine.x, TWHEEL.back),
};

/** While a motion plays, it says where the crankshaft is (`userData.held` of a part), not the speed on the slider. */
const drive = (pose: (root: THREE.Object3D, theta: number) => void) => (root: THREE.Object3D, theta: number): void => pose(root, (root.userData.held as number | undefined) ?? theta);

// ------------------------------------------------------------------------------- pistons, con rods, valves, followers
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).multiplyScalar(S);
const child = (o: THREE.Object3D, i: number): THREE.Object3D => o.children[0].children[i];
const of = (side: Side): Cylinder[] => CYLINDERS.filter((c) => c.side === side);
/** Up a bore (or a stem) of a bank and out to its exhaust side, engine frame. */
const dir = (side: Side, d: number, w: number): THREE.Vector3 => new THREE.Vector3(...P.bank(side, 0, d, w));

/** Copies of some shapes for the three cylinders of a bank, each in a group of its own that `pose` puts in place. */
function three(ctx: PartBuildContext, side: Side, list: Shapes, bodyId: string, pose: (o: THREE.Object3D, theta: number) => void): THREE.Group {
  const g = placed(bodyId);
  for (const c of of(side)) {
    const one = new THREE.Group();
    one.name = `cylinder${c.n}`;
    one.add(...meshes(ctx, list));
    g.add(one);
  }
  const root = new THREE.Group().add(g);
  pose(root, 0);
  return root;
}
const basis = new THREE.Matrix4();
/** Pistons with what is in them: up and down the bores. */
export const posePistons = (side: Side) => drive((root, theta) =>
  of(side).forEach((c, i) => {
    const o = child(root, i);
    o.position.set(...P.bank(side, c.x, P.pistonPin(c, theta), 0)).multiplyScalar(S);
    // (the left bank's are the same pieces turned round, so that the exhaust side stays outside)
    o.quaternion.setFromRotationMatrix(basis.makeBasis(new THREE.Vector3(side === 'R' ? 1 : -1, 0, 0), dir(side, 1, 0), dir(side, 0, 1)));
  }));
/** Con rods between crank pin and piston pin. */
export const poseRods = (side: Side) => drive((root, theta) =>
  of(side).forEach((c, i) => {
    const o = child(root, i);
    const [y, z] = P.crankPin(c.throwNo, theta);
    const foot = new THREE.Vector3(c.x, y, z);
    const up = new THREE.Vector3(...P.bank(side, c.x, P.pistonPin(c, theta), 0)).sub(foot).normalize();
    const x = new THREE.Vector3(side === 'R' ? 1 : -1, 0, 0);
    o.position.copy(foot).multiplyScalar(S);
    o.quaternion.setFromRotationMatrix(basis.makeBasis(x, up, new THREE.Vector3().crossVectors(x, up)));
  }));
/** The two valves of each cylinder, `lift` mm open. The shapes stand shut in the right bank at x = 0. */
const atCylinder = (o: THREE.Object3D, c: Cylinder): void => {
  o.position.set(c.x * S, 0, 0);
  o.rotation.set(0, c.side === 'R' ? 0 : Math.PI, 0);
};
export const poseValves = (side: Side) => drive((root, theta) =>
  of(side).forEach((c, i) => {
    const o = child(root, i);
    atCylinder(o, c);
    KINDS.forEach((k, j) => {
      const [d, w] = P.valveAxis(k);
      const l = P.valveLift(c, k, theta);
      o.children[j].position.copy(V(...P.bank('R', 0, -d * l, -w * l)));
    });
  }));
const KINDS: Kind[] = ['I', 'E'];
export const poseFollowers = (side: Side) => drive((root, theta) =>
  of(side).forEach((c, i) => {
    const o = child(root, i);
    atCylinder(o, c);
    KINDS.forEach((k, j) => {
      const q = o.children[j].quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), P.followerTurn(k, P.valveLift(c, k, theta)));
      const at = V(...P.bank('R', 0, ...P.pivotAt(k)));
      o.children[j].position.copy(at).sub(at.clone().applyQuaternion(q));
    });
  }));
/** Plunger of a fuel pump on its three-cornered cam: how far it has risen from where it is drawn (crank at 0), mm. */
export function plungerRise(side: Side, theta: number): number {
  // The cam turns at half the crank's speed; its rounded corners (10.6) point along d, then every 120°, 6.2 out.
  const turn = (P.camSense(side, 'I') * theta) / 2;
  const [r, e] = [10.6 + 6.6, 6.2];
  const reach = [0, 1, 2].flatMap((i) => {
    const corner = turn + (i * 2 * Math.PI) / 3;
    const face = corner + Math.PI / 3;
    // The roller on a corner; on the flat side between two of them, where it touches the side at all.
    const flat = (r + e / 2) / Math.cos(face);
    const on = Math.cos(face) > 0.5 && Math.abs(flat * Math.sin(face)) <= e * Math.sin(Math.PI / 3);
    return [e * Math.cos(corner) + Math.sqrt(r ** 2 - (e * Math.sin(corner)) ** 2), ...(on ? [flat] : [])];
  });
  return Math.max(...reach) - r - e;
}
export const posePlunger = (side: Side) => drive((root, theta) => {
  child(root, 0).position.copy(V(...P.bank(side, 0, plungerRise(side, theta), 0)));
});

export const pistons = (ctx: PartBuildContext, side: Side, list: Shapes): THREE.Group => three(ctx, side, list, 'crank', posePistons(side));
export const rods = (ctx: PartBuildContext, side: Side, list: Shapes): THREE.Group => three(ctx, side, list, 'crank', poseRods(side));
/** Valves and followers: the shapes of the intake side, then of the exhaust side, each in a group that moves. */
function pairs(ctx: PartBuildContext, side: Side, list: Record<Kind, Shapes>, pose: (o: THREE.Object3D, theta: number) => void): THREE.Group {
  const g = placed('crank');
  for (const c of of(side)) {
    const one = new THREE.Group();
    one.name = `cylinder${c.n}`;
    for (const k of KINDS) {
      const m = new THREE.Group();
      m.name = k;
      m.add(...meshes(ctx, list[k]));
      one.add(m);
    }
    g.add(one);
  }
  const root = new THREE.Group().add(g);
  pose(root, 0);
  return root;
}
export const valves = (ctx: PartBuildContext, side: Side): THREE.Group => pairs(ctx, side, { I: [['titanium', ['valvesI']]], E: [['steel', ['valvesE']]] }, poseValves(side));
export const springs = (ctx: PartBuildContext, side: Side): THREE.Group => pairs(ctx, side, { I: [['alu', ['springsI']]], E: [['alu', ['springsE']]] }, poseValves(side));
export const followers = (ctx: PartBuildContext, side: Side): THREE.Group => pairs(ctx, side, { I: [['cams', ['followersI']]], E: [['cams', ['followersE']]] }, poseFollowers(side));
export function plunger(ctx: PartBuildContext, side: Side): THREE.Group {
  const g = placed('crank');
  const one = new THREE.Group();
  one.name = 'plunger';
  one.add(...meshes(ctx, [['bright', [`plunger${side}`]]]));
  return new THREE.Group().add(g.add(one));
}
/** A still piece that a motion moves: its group has the name. */
export function moving(ctx: PartBuildContext, name: string, list: Shapes): THREE.Group {
  const g = placed();
  const one = new THREE.Group();
  one.name = name;
  one.add(...meshes(ctx, list));
  return new THREE.Group().add(g.add(one));
}
