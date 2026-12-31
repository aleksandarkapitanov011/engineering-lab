/**
 * Wheels of the formula car, built here: a slick tyre on a magnesium rim whose spokes are closed by a panel, the flat
 * ring over their ends, the hub and its one nut; and the carbon drum that stands inside each wheel round the brake.
 * Each axle's wheel is built once and used on both sides. Wheel frame, mm: z along the axle, outwards, 0 in the middle.
 */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { creased, merge, revolve, weld } from '../../three/geom';
import { look, type Look } from './glb';
import { AXLES, RIM, R_TYRE, S, WHEELS, type Axle, type Side } from './params';
import { POINTS } from './suspension';
import { hoseHole } from './brakes';
import { mirrored } from './suspensionParts';

type P = [r: number, z: number];

/** A ring turned from a closed outline of [radius, z] corners, in either order. */
function turn(outline: P[], seg = 56): THREE.BufferGeometry {
  const area = outline.reduce((s, [r, z], i) => {
    const [r2, z2] = outline[(i + 1) % outline.length];
    return s + r * z2 - r2 * z;
  }, 0);
  const o = area > 0 ? outline : [...outline].reverse();
  return revolve([...o, o[0]], seg);
}
/** The outline and its mirror image, from one side of the wheel over the middle to the other. */
const both = (half: P[]): P[] => [...half, ...half.map(([r, z]): P => [r, -z]).reverse()];

/** Outside of the tyre, from the bead to the middle of the tread: the side bulges a little, the shoulder is round. */
export function tyreLine(axle: Axle): P[] {
  const { mount, tread } = WHEELS[axle];
  const [b, t] = [mount / 2, tread / 2];
  return [[RIM.seat, b], [246, b], [258, b + 3], [275, b + 4.5], [292, b + 3.5], [308, b - 1], [321, b - (b - t) * 0.5 - 2], [331, t + 1], [337.5, t - 9], [341, t - 24], [342, t - 48], [R_TYRE, t / 3]];
}
function tyre(axle: Axle): THREE.BufferGeometry {
  const { mount, tread } = WHEELS[axle];
  const [b, t] = [mount / 2, tread / 2];
  const inside: P[] = [[RIM.seat, b - 16], [250, b - 9], [280, b - 5], [306, b - 12], [322, t - 14], [328, t - 40]];
  return turn([...both(tyreLine(axle)), ...both(inside).reverse()], 80);
}

/** Depths under the outer face of the rim: the flange on the hub, the panel at the rim, the ring over the spokes. */
const DEPTH = { flange: 185, panel: 80, ring: 9 };
const BARREL = RIM.seat - 3.5;

/** Pins of the hub that drive the wheel. */
export const PINS = { n: 5, at: 43, r: 5 };

function rim(axle: Axle): THREE.BufferGeometry {
  const { width, mount } = WHEELS[axle];
  const [w, b] = [width / 2, mount / 2];
  const barrel = turn([...both([[RIM.lip, w], [RIM.lip, b + 0.3], [RIM.seat - 0.3, b + 0.3]]), ...both([[RIM.lip - 9, w], [BARREL, w - 3]]).reverse()], 80);
  const [flange, panel] = [w - DEPTH.flange, w - DEPTH.panel];
  // The closed panel behind the spokes: no air passes through the wheel.
  const disc = turn([[60, flange], [60, flange + 26], [64, flange + 26], [120, flange + 48], [BARREL + 1, panel + 3], [BARREL + 1, panel], [120, flange + 44], [70, flange]]);
  // The middle: sits on the hub (suspensionParts.ts) and is held by the nut.
  const hub = turn([[25.5, flange + 9], [62, flange + 9], [62, flange + 62], [54, flange + 62], [54, flange + 30], [25.5, flange + 30]], 40);
  // Its face on the hub, with the holes for the driving pins.
  const face = new THREE.Shape().absarc(0, 0, 62, 0, 2 * Math.PI, false);
  face.holes.push(new THREE.Path().absarc(0, 0, 25.5, 0, 2 * Math.PI, true) as THREE.Path);
  for (let i = 0; i < PINS.n; i++) {
    const a = (i * 2 * Math.PI) / PINS.n;
    face.holes.push(new THREE.Path().absarc(PINS.at * Math.cos(a), PINS.at * Math.sin(a), PINS.r + 0.4, 0, 2 * Math.PI, true) as THREE.Path);
  }
  const seat = new THREE.ExtrudeGeometry(face, { depth: 13, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, flange - 4);
  return merge([barrel, disc, hub, seat, ...spokes(w)]);
}

const SPOKES = 10;
/** Tapered spokes from the hub out and up to the rim. */
function spokes(w: number): THREE.BufferGeometry[] {
  // Along a spoke: radius, middle of its depth, half depth, half width.
  const at: [number, number, number, number][] = [[61, w - 142, 16, 13], [90, w - 128, 20, 10], [150, w - 84, 22, 8], [BARREL + 1, w - 44, 26, 12]];
  const section = ([r, z, h, a]: (typeof at)[number]): [number, number, number][] => [[r, -a, z - h], [r, a, z - h], [r, a, z + h - 5], [r, a - 5, z + h], [r, -a + 5, z + h], [r, -a, z + h - 5]];
  const rings = at.map(section);
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => void pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < 6; i++) quad(rings[k][i], rings[k][(i + 1) % 6], rings[k + 1][(i + 1) % 6], rings[k + 1][i]);
  const one = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return Array.from({ length: SPOKES }, (_, i) => one.clone().rotateZ((i * 2 * Math.PI) / SPOKES));
}

const cover = (axle: Axle): THREE.BufferGeometry => {
  const z = WHEELS[axle].width / 2 - DEPTH.ring;
  return turn([[155, z - 2], [BARREL + 1, z - 2], [BARREL + 1, z], [155, z]], 80);
};

/** The one nut: a cone that pulls the wheel onto the hub, with lugs for the gun's socket. */
function nut(axle: Axle): THREE.BufferGeometry {
  const z = WHEELS[axle].width / 2 - DEPTH.flange + 30;
  const lug = new THREE.BoxGeometry(12, 13, 20);
  const lugs = Array.from({ length: 6 }, (_, i) => lug.clone().translate(44, 0, z + 22).rotateZ((i * Math.PI) / 3));
  lug.dispose();
  return merge([turn([[25, z], [52, z], [52, z + 6], [42, z + 14], [42, z + 34], [38, z + 38], [25, z + 38]], 48), ...lugs]);
}

/** The drum's ends, from the car's middle plane: it takes up the brake duct inside and stops short of the wheel's panel. */
const DRUM: Record<Axle, [number, number]> = { front: [597, 764], rear: [500, 706] };
/** Where the outer face begins at the hub: further in than the drum's end, because the wheel's panel lies over it like a cone. */
const FACE: Record<Axle, number> = { front: 719, rear: 706 };
export const R_DRUM = 212;
/** Radii of the holes towards the car: for the drive shaft and the joints of the arms. */
const HOLE = { hub: 60, shaft: 43, joint: 18 };
/** Round the brake: closed but for the drive shaft and the joints; it stands still while the wheel turns. */
function drum(axle: Axle): THREE.BufferGeometry {
  const [z0, z1] = DRUM[axle];
  const f = FACE[axle];
  const shell = turn([[R_DRUM - 9, z0], [R_DRUM - 8, z0], [R_DRUM, z0 + 8], [R_DRUM, z1 - 8], [R_DRUM - 8, z1], [106, z1], [68, f], [HOLE.hub, f], [HOLE.hub, f - 3], [69, f - 3], [107, z1 - 3], [R_DRUM - 10, z1 - 3], [R_DRUM - 3, z1 - 10], [R_DRUM - 3, z0 + 10], [R_DRUM - 9, z0 + 3]], 40);
  const { upperBall, lowerBall, rod, push } = POINTS[axle];
  const face = new THREE.Shape().absarc(0, 0, R_DRUM - 8.5, 0, 2 * Math.PI, false);
  const hole = (x: number, y: number, r: number): void => void face.holes.push(new THREE.Path().absarc(x, y, r, 0, 2 * Math.PI, true) as THREE.Path);
  if (axle === 'rear') hole(0, 0, HOLE.shaft); // the drive shaft
  hole(upperBall[0] - AXLES[axle].x, upperBall[1] - R_TYRE, HOLE.joint);
  if (axle === 'front') {
    // The lower arm and the pushrod end side by side: one long hole.
    const [a, b] = [lowerBall, push[1]].map(([x, y]) => new THREE.Vector2(x - AXLES[axle].x, y - R_TYRE));
    const across = b.clone().sub(a).angle();
    face.holes.push(new THREE.Path().absarc(a.x, a.y, 17, across - Math.PI / 2, across - (3 * Math.PI) / 2, true).absarc(b.x, b.y, 17, across + Math.PI / 2, across - Math.PI / 2, true) as THREE.Path);
  } else for (const [x, y] of [lowerBall, push[1]]) hole(x - AXLES[axle].x, y - R_TYRE, HOLE.joint);
  hole(rod[1][0] - AXLES[axle].x, rod[1][1] - R_TYRE, 13);
  const [hx, hy, hr] = hoseHole(axle);
  hole(hx - AXLES[axle].x, hy - R_TYRE, hr);
  return merge([shell, new THREE.ExtrudeGeometry(face, { depth: 3, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, z0)]);
}

const made = new Map<string, THREE.BufferGeometry>();
/** A finished shape: smooth across shallow angles, every corner once, in scene units; made once. */
function shape(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const known = made.get(key);
  if (known) return known;
  const g = make();
  g.deleteAttribute('uv');
  const out = weld(creased(g, 34).scale(S, S, S));
  Object.assign(out.userData, { smooth: true, keep: true });
  made.set(key, out);
  return out;
}

const WHEEL: [string, Look, (axle: Axle) => THREE.BufferGeometry][] = [
  ['tyre', 'rubber', tyre],
  ['rim', 'magnesium', rim],
  ['cover', 'carbon', cover],
  ['nut', 'nut', nut],
];
/** A wheel in the frame of its body, whose axis points to the left: the right one is turned round to face outwards. */
export function wheel(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const g = new THREE.Group();
  const facing = new THREE.Group();
  if (side === 'R') facing.rotation.y = Math.PI;
  for (const [name, material, make] of WHEEL) {
    const mesh = new THREE.Mesh(shape(`${name} ${axle}`, () => make(axle)), look(ctx, material));
    mesh.name = `${name}:${material}`;
    facing.add(mesh);
  }
  return g.add(facing) as THREE.Group;
}
/** A drum where it stands in the car. */
export function brakeDrum(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(shape(`drum ${axle}`, () => drum(axle)), look(ctx, 'carbon'));
  mesh.name = 'drum:carbon';
  mesh.position.set(AXLES[axle].x * S, R_TYRE * S, 0);
  // A mirror image: the holes of the left drum face the other way.
  if (side === 'L') mesh.geometry = shape(`drum ${axle} L`, () => mirrored(drum(axle)));
  return g.add(mesh) as THREE.Group;
}
