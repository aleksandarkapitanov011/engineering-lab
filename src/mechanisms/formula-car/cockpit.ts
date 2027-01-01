/**
 * The cockpit (mm, the car's frame): the steering wheel with what the fingers reach, the seat, the six-point belts, the
 * throttle pedal, the heel rest, the padding round the legs, the floor panel and the fire extinguisher. The room comes from
 * the walls of the survival cell, measured on the model; shapes and sizes are ours, see docs/formula-car.md.
 */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { revolve } from '../../three/geom';
import { S } from './params';
import { COLUMN, box, group, mesh, plate, rod, v, type Geo, type P3 } from './suspensionParts';
import { tube } from './brakes';

const DEG = Math.PI / 180;
type V3 = THREE.Vector3;
const smooth = THREE.MathUtils.smoothstep;
const cylinder = (r: number, h: number, seg = 16, r2 = r): Geo => new THREE.CylinderGeometry(r2, r, h, seg).rotateX(Math.PI / 2).translate(0, 0, h / 2); // along z, from 0

/** A body between two grids of points: `top` is its face, `back` lies behind it; cells in `holes` (row × 1000 + column) stay open. */
function slabOf(top: V3[][], back: V3[][], holes = new Set<number>()): Geo {
  const pos: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3, out: V3): void => {
    const n = c.clone().sub(a).cross(d.clone().sub(b));
    const list = n.dot(out) > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const p of list) pos.push(p.x, p.y, p.z);
  };
  const [rows, cols] = [top.length - 1, top[0].length - 1];
  const on = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < rows && j < cols && !holes.has(i * 1000 + j);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      if (!on(i, j)) continue;
      const at: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const [t, b] = [at.map(([p, q]) => top[p][q]), at.map(([p, q]) => back[p][q])];
      const up = t[0].clone().sub(b[0]);
      quad(t[0], t[1], t[2], t[3], up);
      quad(b[0], b[1], b[2], b[3], up.clone().negate());
      const middle = t.reduce((m, p) => m.add(p), new THREE.Vector3()).multiplyScalar(0.25);
      ([[i, j - 1], [i + 1, j], [i, j + 1], [i - 1, j]] as const).forEach(([p, q], k) => {
        if (on(p, q)) return;
        const n = (k + 1) % 4;
        quad(t[k], t[n], b[n], b[k], t[k].clone().add(t[n]).multiplyScalar(0.5).sub(middle));
      });
    }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------- steering wheel */

/** Half width of the steering wheel, and the circle its rim stays within; the travel of a shift paddle at its tip. */
export const STEER = { width: 260, height: 140, sweep: 135, paddle: 4 };
/** Frame of the steering wheel: x to the driver's right, y up, z along the column towards the driver, 0 at the column's end. */
function steerFrame(): THREE.Matrix4 {
  const z = COLUMN.dir;
  const x = new THREE.Vector3(0, 0, 1);
  return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(v(COLUMN.to));
}
/** Places (x, y) on the wheel. */
const LIGHTS = Array.from({ length: 15 }, (_, i): [number, number] => [(i - 7) * 6.6, 50.5]);
const SCREEN = { x: 51, y: [-15, 45] as [number, number], z: 27.5 };
const COLOURS = { red: '#c8201c', green: '#1f9a4a', blue: '#2b62d8', yellow: '#e2b21a', orange: '#e0701a', white: '#e8e8e6', grey: '#5a5e64', dark: '#1c1e21' };
type Colour = keyof typeof COLOURS;
/** The lights that tell when to shift: green, then red, then blue. */
const lightColour = (i: number): Colour => (i < 5 ? 'green' : i < 10 ? 'red' : 'blue');
const BUTTONS: [number, number, Colour][] = [[67, 48, 'blue'], [70, 27, 'green'], [70, 6, 'yellow'], [70, -15, 'white'], [-67, 48, 'red'], [-70, 27, 'orange'], [-70, 6, 'white'], [-70, -15, 'green']];
const DIALS: [number, number][] = [[-46, -38], [0, -42], [46, -38]];

/** Colours every corner of a shape (linear, as the scene wants them). */
function tint(g: Geo, colour: string): Geo {
  const c = new THREE.Color(colour);
  const n = g.getAttribute('position').count;
  return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
}
/** Strokes of a figure on a display with seven bars: top, the two upper ones, the middle, the two lower ones, bottom. */
const BARS: Record<string, string> = { '-': 'd', '0': 'abcefg', '1': 'cf', '2': 'acdeg', '3': 'acdfg', '4': 'bcdf', '5': 'abdfg', '6': 'abdefg', '7': 'acf', '8': 'abcdefg', '9': 'abcdfg' };
/** Figures `h` high, centred at x, standing at y, as flat bars at height z of the wheel's frame. */
function figures(text: string, x: number, y: number, h: number, z: number): Geo[] {
  const [w, t] = [h * 0.52, h * 0.13];
  const step = w * 1.45;
  const bar = (cx: number, cy: number, bw: number, bh: number): Geo => new THREE.PlaneGeometry(bw, bh).translate(cx, cy, z);
  return [...text].flatMap((ch, i) => {
    const cx = x + (i - (text.length - 1) / 2) * step;
    const at: Record<string, [number, number, number, number]> = { a: [0, h - t / 2, w - t, t], b: [-w / 2, h * 0.75, t, h / 2 - t], c: [w / 2, h * 0.75, t, h / 2 - t], d: [0, h / 2, w - t, t], e: [-w / 2, h * 0.25, t, h / 2 - t], f: [w / 2, h * 0.25, t, h / 2 - t], g: [0, t / 2, w - t, t] };
    return [...(BARS[ch] ?? '')].map((b) => bar(cx + at[b][0], y + at[b][1], at[b][2], at[b][3]));
  });
}

export function steeringWheel(ctx: PartBuildContext): THREE.Group {
  const both = (make: (s: number) => Geo[]): Geo[] => [1, -1].flatMap(make);
  const body = (): Geo[] => {
    const half: [number, number][] = [[0, 59], [58, 60], [92, 65], [113, 60], [125, 44], [128, 12], [125, -22], [115, -48], [99, -66], [80, -72], [63, -66], [38, -61], [0, -61]];
    const outline = [...half, ...half.slice(1, -1).map(([x, y]): [number, number] => [-x, y]).reverse()].reverse();
    const shape = new THREE.Shape().setFromPoints(new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(64).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)));
    // The openings through which the fingers reach round the grips.
    for (const s of [1, -1]) {
      const hole: [number, number][] = [[93, 44], [103, 38], [106, 8], [103, -22], [94, -45], [85, -42], [86, -10], [86, 22]];
      const line = new THREE.CatmullRomCurve3(hole.map(([x, y]) => new THREE.Vector3(s * x, y, 0)), true, 'centripetal').getPoints(20).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
      shape.holes.push(new THREE.Path(s > 0 ? line : line.reverse()));
    }
    return [new THREE.ExtrudeGeometry(shape, { depth: 17, bevelEnabled: true, bevelThickness: 2.5, bevelSize: 2.5, bevelOffset: -2.5, bevelSegments: 2 }).translate(0, 0, 6.5)];
  };
  // Grips moulded to the hands stand out from the plate on both faces.
  const grips = (): Geo[] => both((s) => {
    const line = [[97, 58, 15], [112, 51, 16], [117.5, 30, 17], [118, 8, 17], [115, -20, 17], [107, -44, 16], [92, -62, 15]].map(([x, y, z]): P3 => [s * x, y, z]);
    const g = tube(line, 1, 12, 9);
    // A round tube of radius 1 swelled to an oval that changes along the hand.
    const curve = new THREE.CatmullRomCurve3(line.map((q) => v(q)), false, 'centripetal');
    const at = g.getAttribute('position');
    const rings = at.count / 13;
    const [p, c] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < at.count; i++) {
      const u = Math.floor(i / 13) / (rings - 1);
      c.copy(curve.getPointAt(u));
      p.fromBufferAttribute(at, i).sub(c);
      const end = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 8));
      const wide = (10.5 + 1.3 * Math.cos(u * 6 * Math.PI)) * end;
      at.setXYZ(i, c.x + p.x * wide, c.y + p.y * wide, c.z + p.z * 15 * end);
    }
    g.computeVertexNormals();
    return [g];
  });
  const front = 26;
  const screen = (): Geo[] => [box(-SCREEN.x, SCREEN.x, ...SCREEN.y, front - 0.5, SCREEN.z), box(-52, 52, 46.5, 54.5, front - 0.5, front + 0.8)];
  const signs = (): Geo[] => [
    ...LIGHTS.map(([x, y], i) => tint(cylinder(2.2, 1.6, 8).translate(x, y, front), new THREE.Color(COLOURS[lightColour(i)]).multiplyScalar(0.28).getStyle())),
    ...BUTTONS.flatMap(([x, y, c]) => [tint(cylinder(8, 1.5, 14).translate(x, y, front - 0.2), COLOURS.dark), tint(cylinder(5.6, 3.6, 14, 5).translate(x, y, front + 1), COLOURS[c])]),
    // Dials: a scale of twelve marks round a knob with a pointer.
    ...DIALS.flatMap(([x, y], k) => [
      ...Array.from({ length: 12 }, (_, i) => tint(new THREE.PlaneGeometry(1.2, 3).translate(0, 15, front + 0.15).rotateZ((i * Math.PI) / 6).translate(x, y, 0), COLOURS.white)),
      tint(cylinder(11.5, 5, 18, 10).translate(x, y, front - 0.2), [COLOURS.red, COLOURS.grey, COLOURS.blue][k]),
      tint(box(-1.1, 1.1, 2, 10, front + 4.6, front + 5.6).rotateZ([0.6, -0.5, 1.1][k]).translate(x, y, 0), COLOURS.white),
    ]),
    // What the display always shows: frames, the charge of the battery, the four tyres.
    ...[[-50, 50, 44, 44.8], [-50, 50, -14.6, -13.8], [-18.6, -18, -12, 42], [18, 18.6, -12, 42]].map(([a, b, c, d]) => tint(new THREE.PlaneGeometry(b - a, d - c).translate((a + b) / 2, (c + d) / 2, SCREEN.z + 0.15), COLOURS.grey)),
    ...Array.from({ length: 6 }, (_, i) => tint(new THREE.PlaneGeometry(3.6, 7).translate(24 + i * 4.6, -6, SCREEN.z + 0.15), i < 4 ? COLOURS.green : COLOURS.grey)),
    ...[[-41, 2], [-28, 2], [-41, -8], [-28, -8]].map(([x, y], i) => tint(new THREE.PlaneGeometry(8, 6).translate(x, y, SCREEN.z + 0.15), [COLOURS.green, COLOURS.green, COLOURS.yellow, COLOURS.green][i])),
  ];
  const idle = (): Geo[] => [...figures('-', 0, 2, 30, SCREEN.z + 0.15), ...figures('---', -34.5, 21, 13, SCREEN.z + 0.15), ...figures('---', 34.5, 21, 13, SCREEN.z + 0.15)].map((g) => tint(g, COLOURS.white));
  // The socket on the splines of the column, and the posts on which the paddles turn.
  const metal = (): Geo[] => [
    revolve([[17, -15], [22, -15], [22, 2], [32, 2], [32, 4.2], [17, 4.2], [17, -15]], 28),
    ...both((s) => [[s * 50, 14], [s * 50, -24]].map(([x, y]) => cylinder(4.5, 14.2, 12).translate(x, y, -10))),
  ];
  const ring = (): Geo[] => [revolve([[22.6, -11], [34, -11], [34, -7], [26, -5.5], [22.6, -5.5], [22.6, -11]], 32)];
  const paddle = (s: number, y: number): Geo[] => (y > 0 ? [plate([[s * 50, 14, 8], [s * 108, 31, 9], [s * 111, 6, 9]], [[s * 50, 14, 4.8]], -13, -10.2)] : [plate([[s * 50, -24, 8], [s * 101, -24, 7], [s * 94, -47, 8]], [[s * 50, -24, 4.8]], -13, -10.2)]);
  const named = (name: string, m: THREE.Object3D): THREE.Object3D => Object.assign(m, { name });
  const turn = group(
    mesh(ctx, 'plate', 'carbon', body),
    mesh(ctx, 'grips', 'grip', grips),
    mesh(ctx, 'screen', 'screen', screen),
    mesh(ctx, 'signs', 'signs', signs),
    named('idle', mesh(ctx, 'idle', 'signs', idle)),
    mesh(ctx, 'socket', 'metal', metal),
    named('release', mesh(ctx, 'ring', 'anodised', ring)),
    named('up', mesh(ctx, 'paddleup', 'carbon', () => paddle(1, 14))),
    named('down', mesh(ctx, 'paddledown', 'carbon', () => paddle(-1, 14))),
    mesh(ctx, 'clutch', 'titanium', () => both((s) => paddle(s, -24))),
  );
  turn.name = 'turn';
  const g = group(turn);
  const m = steerFrame();
  g.position.setFromMatrixPosition(m).multiplyScalar(S);
  g.quaternion.setFromRotationMatrix(m);
  return group(g);
}
/** Where the paddles turn (x), for the motion. */
const PADDLE_X = 50;
/** Pulls the paddle for the next gear (`up`) or for the one before by the share `k` of its travel. */
export function posePaddle(wheel: THREE.Object3D | undefined, which: 'up' | 'down', k: number): void {
  const o = wheel?.getObjectByName(which);
  if (!o) return;
  const s = which === 'up' ? 1 : -1;
  const a = (-s * k * STEER.paddle) / 60;
  o.rotation.y = a;
  const [x, z] = [s * PADDLE_X * S, -11.6 * S];
  o.position.set(x - (x * Math.cos(a) + z * Math.sin(a)), 0, z - (-x * Math.sin(a) + z * Math.cos(a)));
}
/** Slides the ring of the quick release towards the driver (share `k`). */
export function poseRelease(wheel: THREE.Object3D | undefined, k: number): void {
  const o = wheel?.getObjectByName('release');
  if (o) o.position.z = 4.5 * k * S;
}

/** What glows on the wheel in a motion: lights, gear, speed, revs. Shapes and materials are made once. */
const glowing = new Map<string, [Geo, THREE.Material]>();
function lit(key: string, colour: string, make: () => Geo[]): THREE.Mesh {
  let g = glowing.get(key);
  if (!g) {
    const shape = new THREE.BufferGeometry();
    const list = make().map((q) => (q.index ? q.toNonIndexed() : q).getAttribute('position').array);
    shape.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((a) => [...a]), 3)).scale(S, S, S);
    glowing.set(key, (g = [shape, new THREE.MeshBasicMaterial({ color: colour, toneMapped: false })]));
  }
  return new THREE.Mesh(...g);
}
export interface Dash {
  lights: number;
  gear: number;
  speed: number;
  /** Share of full throttle. */
  throttle: number;
}
/** Shows `d` on the wheel's display; null: as it is without power. */
export function poseDash(wheel: THREE.Object3D | undefined, d: Dash | null): void {
  const turn = wheel?.getObjectByName('turn');
  if (!turn) return;
  const idle = turn.getObjectByName('idle');
  if (idle) idle.visible = !d;
  let dash = turn.getObjectByName('dash') as THREE.Group | undefined;
  if (!d) {
    dash?.removeFromParent();
    return;
  }
  if (!dash) turn.add((dash = Object.assign(new THREE.Group(), { name: 'dash' })));
  const z = SCREEN.z + 0.3;
  const now = `${d.lights} ${d.gear} ${Math.round(d.speed)} ${Math.round(d.throttle * 20)}`;
  if (dash.userData.now === now) return;
  dash.userData.now = now;
  dash.clear();
  const groups: [Colour, string, number, number][] = [['green', '#35ff6a', 0, 5], ['red', '#ff2d22', 5, 10], ['blue', '#4a86ff', 10, 15]];
  for (const [name, colour, a, b] of groups) {
    const n = Math.min(b, d.lights);
    if (n > a) dash.add(lit(`${name} ${n}`, colour, () => LIGHTS.slice(a, n).map(([x, y]) => new THREE.CircleGeometry(2.6, 10).translate(x, y, 28))));
  }
  dash.add(lit(`gear ${d.gear}`, '#ffffff', () => figures(String(d.gear), 0, 2, 30, z)));
  const digits = String(Math.round(d.speed)).padStart(3, ' ');
  [...digits].forEach((ch, i) => ch !== ' ' && dash!.add(lit(`speed ${i} ${ch}`, '#ffe066', () => figures(ch, -34.5 + (i - 1) * 13 * 0.52 * 1.45, 21, 13, z))));
  const k = Math.round(d.throttle * 20);
  if (k) dash.add(lit(`throttle ${k}`, '#35ff6a', () => [new THREE.PlaneGeometry(8, (20 * k) / 20).translate(34, 20 + (10 * k) / 20, z)]));
}

/* --------------------------------------------------------------------- seat */

/** The middle line of the seat from behind the shoulders to under the knees: x, y, half width, height of its sides. */
const SEAT: [number, number, number, number][] = [
  [-238, 548, 165, 12], [-222, 500, 188, 35], [-182, 425, 214, 75], [-110, 343, 216, 108], [-10, 245, 210, 122], [90, 152, 196, 122], [170, 98, 181, 116], [240, 79, 170, 106], [310, 83, 155, 92], [370, 105, 131, 74], [418, 138, 108, 52],
];
const SEAT_T = 5;
/** Angle between the driver's back and the road, from the seat's middle line. */
export const RECLINE = Math.atan2(SEAT[2][1] - SEAT[5][1], SEAT[5][0] - SEAT[2][0]) / DEG;
const line = new THREE.CatmullRomCurve3(SEAT.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
const size = new THREE.CatmullRomCurve3(SEAT.map(([, , w, h]) => new THREE.Vector3(w, h, 0)), false, 'centripetal');
/** Along the middle line: length so far (mm) at 400 places. */
const LONG = ((): number[] => {
  const out = [0];
  for (let i = 1, a = line.getPoint(0); i <= 400; i++) {
    const b = line.getPoint(i / 400);
    out.push(out[i - 1] + a.distanceTo(b));
    a = b;
  }
  return out;
})();
const SEAT_L = LONG[400];
const timeAt = (s: number): number => {
  const i = Math.max(1, LONG.findIndex((l) => l >= Math.min(s, SEAT_L)));
  return (i - 1 + (s - LONG[i - 1]) / (LONG[i] - LONG[i - 1])) / 400;
};
/** The length at which the middle line passes x. */
const lengthAt = (x: number): number => LONG[Array.from({ length: 401 }, (_, i) => line.getPoint(i / 400).x).findIndex((q) => q >= x)];
interface Spot {
  /** The place, the way to the driver, the way along the seat to the knees. */
  p: V3;
  n: V3;
  t: V3;
}
/** A place on the seat: `s` mm along its middle line, `l` mm to the right along its section, `up` mm above it. */
function seatAt(s: number, l: number, up = 0): Spot {
  const u = THREE.MathUtils.clamp(timeAt(THREE.MathUtils.clamp(s, 0, SEAT_L)), 0, 1);
  const t = line.getTangent(u).setZ(0).normalize();
  const n = new THREE.Vector3(-t.y, t.x, 0);
  const { x: w, y: h } = size.getPoint(u);
  const r = Math.min(55, 0.9 * h);
  const flat = w - r;
  const a = Math.abs(l);
  const phi = THREE.MathUtils.clamp((a - flat) / r, 0, Math.PI / 2);
  const side = (a <= flat ? a : flat + r * Math.sin(phi)) * Math.sign(l);
  // Between the thighs the seat rises.
  const ridge = 24 * Math.exp(-((l / 20) ** 2)) * smooth(u, 0.8, 0.97);
  const high = r * (1 - Math.cos(phi)) + Math.max(0, a - flat - (r * Math.PI) / 2) + ridge;
  const out = n.clone().multiplyScalar(Math.cos(phi)).add(new THREE.Vector3(0, 0, -Math.sign(l) * Math.sin(phi)));
  return { p: line.getPoint(u).addScaledVector(n, high).add(new THREE.Vector3(0, 0, side)).addScaledVector(out, up), n: out, t };
}
/** Width of the belts; how far from the middle they pass through the seat; where (length): shoulders, hips, between the legs. */
const BELT = { w: 42, at: 37 };
const SLOT = { shoulder: 58, lap: lengthAt(222), crotch: lengthAt(308) };
const BUCKLE = lengthAt(212);
/** Columns of the seat's grid on the right at a length, mm from the middle. */
function columns(s: number): number[] {
  const { x: w, y: h } = size.getPoint(timeAt(s));
  const r = Math.min(55, 0.9 * h);
  const [flat, arc] = [w - r, (r * Math.PI) / 2];
  return [0, 14, 60, flat, flat + 0.2 * arc, flat + 0.55 * arc, flat + 0.8 * arc, flat + arc, flat + arc + 0.5 * (h - r), flat + arc + h - r];
}
export function seat(ctx: PartBuildContext): THREE.Group {
  const shell = (): Geo[] => {
    const cuts = [SLOT.shoulder - 8, SLOT.shoulder + 8, SLOT.lap - 26, SLOT.lap, SLOT.lap + 26, SLOT.crotch - 7, SLOT.crotch + 7];
    const even = Array.from({ length: 29 }, (_, i) => (i * SEAT_L) / 28).filter((s) => cuts.every((c) => Math.abs(c - s) > 10) && !(s > cuts[2] && s < cuts[4]));
    const rows = [...even, ...cuts].sort((a, b) => a - b);
    const grid = (up: number): V3[][] => rows.map((s) => {
      const c = columns(s);
      return [...c.slice(1).reverse().map((l) => -l), ...c].map((l) => seatAt(s, l, up).p);
    });
    const holes = new Set<number>();
    const cut = (from: number, c: number): void => void [9 + c, 8 - c].forEach((j) => holes.add(rows.indexOf(from) * 1000 + j));
    cut(cuts[0], 1);
    cut(cuts[2], 4);
    cut(cuts[3], 4);
    cut(cuts[5], 1);
    return [slabOf(grid(0), grid(-SEAT_T), holes)];
  };
  // Two lugs beside the shoulders, each held by one upright bolt: nothing else fixes the seat.
  const s0 = lengthAt(-150);
  const lugs = (): Geo[] => [1, -1].flatMap((s) => {
    const edge = columns(s0);
    const { p } = seatAt(s0, s * edge[edge.length - 1]);
    return [box(p.x - 18, p.x + 18, p.y - 12, p.y - 8, Math.min(s * 211, s * 250), Math.max(s * 211, s * 250))];
  });
  const bolts = (): Geo[] => [1, -1].map((s) => {
    const edge = columns(s0);
    const { p } = seatAt(s0, s * edge[edge.length - 1]);
    return revolve([[2.4, 5], [6.5, 5], [6.5, 0], [0, 0], [0, 2], [2.4, 2], [2.4, 5]].reverse() as [number, number][], 12).rotateX(-Math.PI / 2).translate(p.x, p.y - 8, s * 238);
  });
  return group(mesh(ctx, 'seat', 'seat', () => [...shell(), ...lugs()]), mesh(ctx, 'seatbolts', 'metal', bolts));
}

/* -------------------------------------------------------------------- belts */

/** A strap from rows of points under it and the ways up from them. */
function strap(rows: { p: V3; n: V3 }[][], t = 2): Geo {
  return slabOf(rows.map((r) => r.map(({ p, n }) => p.clone().addScaledVector(n, t))), rows.map((r) => r.map(({ p }) => p)));
}
/** A strap laid on the seat along places (length, side): four points across it, each on the seat. */
function laid(way: [number, number][], w = BELT.w, step = 20, up = 1.2): { p: V3; n: V3 }[][] {
  const curve = new THREE.CatmullRomCurve3(way.map(([s, l]) => new THREE.Vector3(s, l, 0)), false, 'centripetal');
  const n = Math.max(2, Math.round(curve.getLength() / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const [c, d] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)];
    return [-0.5, -1 / 6, 1 / 6, 0.5].map((k) => {
      const q = seatAt(c.x - d.y * k * w, c.y + d.x * k * w, up);
      return { p: q.p, n: q.n };
    });
  });
}
/** A free row of the same strap: its middle, the way across it, the way up. */
const free = (p: V3, across: V3, n: V3, w = BELT.w): { p: V3; n: V3 }[] => [-0.5, -1 / 6, 1 / 6, 0.5].map((k) => ({ p: p.clone().addScaledVector(across, k * w), n: n.clone().normalize() }));
/** A flat piece on the seat: `long` along it, `wide` across, from `a` to `b` above it. */
function onSeat(s: number, l: number, g: Geo, turn = 0): Geo {
  const { p, n, t } = seatAt(s, l);
  return g.applyMatrix4(new THREE.Matrix4().makeRotationY(turn)).applyMatrix4(new THREE.Matrix4().makeBasis(t, n, t.clone().cross(n)).setPosition(p));
}
/** Top of the floor panel, and the rear wall of the survival cell. */
const FLOOR = { y: 69, t: 3 };
const WALL = -259.5;
export function harness(ctx: PartBuildContext): THREE.Group {
  const Z = new THREE.Vector3(0, 0, 1);
  const Y = new THREE.Vector3(0, 1, 0);
  const sides = [1, -1];
  const shoulder = (q: number): { at: V3; n: V3; t: V3; end: V3 } => {
    const { p, n, t } = seatAt(SLOT.shoulder, q * BELT.at);
    return { at: p, n, t, end: p.clone().addScaledVector(n, (WALL + 5.6 - p.x) / n.x) };
  };
  const webbing = (): Geo[] => sides.flatMap((q) => {
    const up = shoulder(q);
    const back = up.t.clone().negate();
    const over = laid([[BUCKLE - 44, q * 24], [BUCKLE - 110, q * 30], [BUCKLE - 220, q * BELT.at], [SLOT.shoulder + 90, q * BELT.at], [SLOT.shoulder + 10, q * BELT.at]]);
    const down = laid([[BUCKLE + 44, q * 22], [SLOT.crotch - 30, q * 35], [SLOT.crotch - 8, q * BELT.at]], BELT.w - 2, 14, 2.4);
    const c = seatAt(SLOT.crotch, q * BELT.at);
    // The slot for the hips lies between two columns of the seat's grid, where its side begins to rise.
    const [, , , , low, high] = columns(SLOT.lap);
    const through = (k: number, h: number): V3 => seatAt(SLOT.lap, q * (low + k * (high - low)), h).p;
    const lap = through(0, 0).x;
    const across = laid([[BUCKLE + 3, q * 44], [BUCKLE + 6, q * 70], [SLOT.lap, q * (low - 3)]], 44, 16, 3);
    const X = new THREE.Vector3(-q, 0, 0);
    return [
      // Over the shoulders, through the seat, to the rear wall.
      strap([...over, free(up.at.clone().addScaledVector(up.n, -1), Z, up.n.clone().add(back)), free(up.at.clone().addScaledVector(up.n, -12), Z, back), free(up.end, Z, back)]),
      // Between the legs, through the seat, forwards to the floor.
      strap([...down, free(c.p.clone().addScaledVector(c.n, -3), Z, c.n.clone().add(c.t), BELT.w - 2), free(new THREE.Vector3(c.p.x + 12, FLOOR.y + 4.5, q * BELT.at), Z, new THREE.Vector3(0.3, 1, 0), BELT.w - 2), free(new THREE.Vector3(c.p.x + 36, FLOOR.y + 2, q * BELT.at), Z, Y, BELT.w - 2)]),
      // Over the hips, through the seat's side, down to the floor.
      strap([...across, free(through(0.3, 2.2), X, Y, 44), free(through(0.58, -1.5), X, Y, 44), free(through(0.8, -9), X, Y, 44), free(new THREE.Vector3(lap, FLOOR.y + 9, q * 178), X, Y, 44), free(new THREE.Vector3(lap, FLOOR.y + 9, q * 194), X, Y, 44)]),
    ];
  });
  const metal = (): Geo[] => [
    onSeat(BUCKLE, 0, cylinder(27, 7, 28).rotateX(-Math.PI / 2).translate(0, 3.5, 0)),
    ...sides.flatMap((q) => [
      // Tongues in the buckle, slides that take up the slack, plates on the cell.
      onSeat(BUCKLE - 34, q * 20, box(-16, 15, 2.2, 4.7, -18, 18)),
      onSeat(BUCKLE + 34, q * 18, box(-15, 16, 2.2, 4.7, -16, 16)),
      onSeat(BUCKLE + 3, q * 36, box(-17, 17, 2.2, 4.7, -14, 14)),
      onSeat(SLOT.shoulder + 210, q * BELT.at, box(-9, 9, 3.6, 7, -25, 25)),
      ((e) => box(WALL + 0.6, WALL + 5.2, e.y - 16, e.y + 16, e.z - 26, e.z + 26))(shoulder(q).end),
      box(SLOT_X.crotch + 27, SLOT_X.crotch + 52, FLOOR.y + 0.2, FLOOR.y + 1.8, q * BELT.at - 24, q * BELT.at + 24),
      box(SLOT_X.lap - 26, SLOT_X.lap + 26, FLOOR.y + 0.2, FLOOR.y + 8.6, Math.min(q * 176, q * 198), Math.max(q * 176, q * 198)),
    ]),
  ];
  const cap = group(mesh(ctx, 'cap', 'nut', () => [onSeat(BUCKLE, 0, cylinder(20, 5, 24, 18).rotateX(-Math.PI / 2).translate(0, 10.5, 0)), onSeat(BUCKLE, 0, box(-24, 24, 13, 18, -4.5, 4.5))]));
  return group(mesh(ctx, 'webbing', 'webbing', webbing), mesh(ctx, 'belts', 'metal', metal), cap);
}
const SLOT_X = { crotch: seatAt(SLOT.crotch, 0).p.x, lap: seatAt(SLOT.lap, 0).p.x };

/* ---------------------------------------------------------- pedal and floor */

/** Throttle pedal: its pivot, the middle of its pad above it, its place across the car, how far it turns (rad). */
export const THROTTLE = { x: 1232, y: 380, pad: 196, z: 75, turn: 0.24 };
const BASE = 361;
export function throttlePedal(ctx: PartBuildContext): THREE.Group {
  const { x, y, pad, z } = THROTTLE;
  const across = (r: number, a: number, b: number, seg = 16): Geo => cylinder(r, b - a, seg).translate(x, y, a);
  const turn = group(
    mesh(ctx, 'throttlelever', 'alloy', () => [plate([[x, y, 13], [x - 10, y + pad - 40, 6]], [[x, y, 7.2]], z - 6, z + 6), plate([[x, y, 11], [x + 30, y + 24, 5]], [[x, y, 7.2]], z - 5.9, z + 5.9)]),
    mesh(ctx, 'throttleface', 'carbon', () => [
      box(x - 21, x - 15, y + pad - 66, y + pad + 30, z - 27, z + 27),
      ...[-1, 1].map((s) => box(x - 32, x - 15, y + pad - 66, y + pad + 30, z + s * 28 - 1.5, z + s * 28 + 1.5)),
      ...Array.from({ length: 6 }, (_, i) => box(x - 23, x - 20, y + pad - 56 + i * 14, y + pad - 52 + i * 14, z - 23, z + 23)),
    ]),
  );
  turn.name = 'turn';
  const stand = (): Geo[] => [
    box(x - 18, x + 62, BASE, BASE + 5, z - 38, z + 40),
    ...([[x - 8, z - 30, 350.4], [x - 8, z + 32, 356.3], [x + 50, z - 30, 354], [x + 50, z + 32, 357.8]] as P3[]).map(([a, q, h]) => cylinder(6, BASE + 1 - h, 12).rotateX(-Math.PI / 2).translate(a, h, q)),
    ...[-1, 1].map((s) => plate([[x, y, 11], [x - 12, BASE + 6, 4], [x + 14, BASE + 6, 4]], [[x, y, 6.2]], z + s * 13 - 3.5, z + s * 13 + 3.5)),
    // The stop under full throttle.
    box(x + 44, x + 52, BASE + 4, BASE + 18, z - 8, z + 8),
  ];
  return group(
    turn,
    mesh(ctx, 'throttlestand', 'alloy', stand),
    mesh(ctx, 'throttlepin', 'metal', () => [across(6, z - 20, z + 20)]),
    // Two sensors measure the angle, one on each side; the spring brings the pedal back.
    mesh(ctx, 'throttlesensors', 'rubber', () => [across(13, z + 17, z + 33, 20), across(13, z - 33, z - 17, 20), box(x - 7, x + 7, y + 8, y + 20, z + 19, z + 31), box(x - 7, x + 7, y + 8, y + 20, z - 31, z - 19)]),
  );
}
export function poseThrottle(part: THREE.Object3D | undefined, k: number): void {
  const turn = part?.getObjectByName('turn');
  if (!turn) return;
  const a = -k * THROTTLE.turn;
  const [x, y] = [THROTTLE.x * S, THROTTLE.y * S];
  turn.rotation.z = a;
  turn.position.set(x - (x * Math.cos(a) - y * Math.sin(a)), y - (x * Math.sin(a) + y * Math.cos(a)), 0);
}

export function heelRest(ctx: PartBuildContext): THREE.Group {
  // A plate with a stop behind each heel, on four feet on the floor of the cell.
  const plateOf = (): Geo[] => [box(1062, 1182, 364, 367, -148, 148), ...[-1, 1].flatMap((s) => [box(1062, 1068, 366.5, 392, s * 75 - 36, s * 75 + 36), ...[-1, 1].map((q) => box(1068, 1096, 366.5, 380, s * 75 + q * 36 - 2, s * 75 + q * 36 + 2))])];
  const feet = (): Geo[] => ([[1080, -130, 356.2], [1080, 130, 356.2], [1080, 0, 337.8], [1168, -130, 358.4], [1168, 130, 358.4], [1168, 0, 344.6]] as P3[]).map(([x, z, y]) => cylinder(6, 365 - y, 12).rotateX(-Math.PI / 2).translate(x, y, z));
  return group(mesh(ctx, 'heelplate', 'carbon', plateOf), mesh(ctx, 'heelfeet', 'alloy', feet));
}

/** The pan under the seat, right half from the rear wall to the front: its floor's edge (x, z); its rim inside the lower edge of the cell's wall (x, y, z), measured. */
const PAN: [[number, number], P3][] = [
  [[-256, 0], [-256.5, 134, 0]], [[-256, 130], [-256.5, 134, 130]], [[-256, 240], [-256, 128, 233]], [[-250, 259], [-250, 112, 250]], [[-150, 251], [-150, 118, 238.5]], [[-50, 242], [-50, 124, 226.5]], [[50, 231], [50, 130, 213.5]],
  [[150, 219], [150, 136, 198.5]], [[250, 206], [250, 142, 180.5]], [[350, 192], [350, 148, 154.5]], [[420, 179], [400, 152, 131]], [[470, 163], [460.5, 150.5, 98]], [[505, 123], [486.4, 150.5, 70.5]], [[522, 63], [498.8, 150.5, 33]], [[526, 0], [501.8, 151, 0]],
];
export function cockpitFloor(ctx: PartBuildContext): THREE.Group {
  const round = [...PAN, ...PAN.slice(1, -1).reverse().map(([[x, z], [a, b, c]]): (typeof PAN)[number] => [[x, -z], [a, b, -c]])];
  const shape = new THREE.Shape(round.map(([[x, z]]) => new THREE.Vector2(x, -z)));
  const middle = new THREE.Vector3(120, 0, 0);
  // Walls 2 mm thick, built inwards from the floor's edge to the rim.
  const loop = [...round, round[0]];
  const inward = (p: V3): V3 => p.clone().sub(middle).setY(0).normalize().multiplyScalar(-2).add(p);
  const outside = [loop.map(([[x, z]]) => new THREE.Vector3(x, FLOOR.y - FLOOR.t, z)), loop.map(([, rim]) => v(rim))];
  return group(mesh(ctx, 'panel', 'carbon', () => [new THREE.ExtrudeGeometry(shape, { depth: FLOOR.t, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, FLOOR.y - FLOOR.t, 0), slabOf(outside.map((r) => r.map(inward)), outside)]));
}

/* ------------------------------------------------------- padding, extinguisher */

/** The walls round the legs (measured): at x, how far they stand from a place beside the knee (y, z) at these angles from sideways (°). */
const KNEE: [number, number] = [470, 70];
const ROUND = [-35, -15, 5, 25, 40, 55, 70, 85, 100];
const WALLS: [number, number[]][][] = [
  [
    [625, [134.2, 117.9, 111.7, 114.3, 120.4, 126.5, 130, 132.4, 138.1]],
    [660, [133.1, 117.4, 111.4, 114, 119.8, 125.8, 129.5, 131.9, 137.7]],
    [700, [132.3, 117.1, 111.3, 114.1, 119.4, 125.6, 129.1, 130.8, 137.5]],
    [740, [131.5, 116.5, 111, 114, 119.3, 125.2, 128.9, 131, 137.1]],
    [780, [128.8, 114.2, 109.1, 112.2, 117.4, 123.2, 127.1, 129.3, 135.5]],
    [815, [124.5, 110.7, 105.5, 108.3, 113.7, 119.4, 122.9, 124.9, 131.6]],
    [845, [116.8, 104.2, 99.5, 101.7, 106.4, 110.8, 114.8, 118.2, 124.5]],
  ],
  [
    [965, [141.7, 126.8, 127.5, 144.7, 174.2, 214.5, 197.5, 187.7, 190.2]],
    [985, [140.2, 125.5, 126.1, 143.2, 172.5, 212.1, 195.1, 185.5, 187.8]],
    [1020, [137.9, 123.1, 123.7, 140.5, 169.7, 207.2, 190.4, 181, 183.4]],
    [1055, [135.7, 120.8, 121.4, 137.8, 166.7, 202.4, 185.6, 176.5, 178.8]],
    [1068, [135, 120.1, 120.6, 136.8, 165.6, 200.3, 183.6, 174.7, 176.8]],
  ],
];
/** Thickness of the padding; the published rules ask for at least 25 mm. */
export const PADDING = 25;
/** The opening in the wall ahead of the knees (scripts/cut-formula.mjs), x of the wall at 24 places of its rim. */
const RIM_X = [886.1, 877.4, 872, 869.3, 870.1, 874.6, 875.4, 871.3, 871, 872.1, 879.7, 887.8, 896.9, 894.4, 893.1, 891.6, 890.9, 890.8, 890.7, 890.4, 891.1, 891.7, 893.6, 895.4];
export function legPadding(ctx: PartBuildContext): THREE.Group {
  const foam = (): Geo[] => [1, -1].flatMap((s) => WALLS.map((rows) => {
    const grid = (d: number): V3[][] => rows.map(([x, r]) => ROUND.map((a, i) => new THREE.Vector3(x, KNEE[0] + (r[i] - d) * Math.sin(a * DEG), s * (KNEE[1] + (r[i] - d) * Math.cos(a * DEG)))));
    return slabOf(grid(3 + PADDING), grid(3));
  }));
  // The edge of the opening is covered by a soft ring.
  const ring = (): Geo[] => {
    const at = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], q) => Array.from({ length: 6 }, (_, i): P3 => {
      const w = ((q + i / 5) * Math.PI) / 2;
      return [RIM_X[6 * q + i] + 1, 475 + 45 * b + 41 * Math.sin(w), 84 * a + 41 * Math.cos(w)];
    }));
    return [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map((p) => v(p)), true, 'centripetal'), 60, 6, 8, true)];
  };
  return group(mesh(ctx, 'foam', 'padding', foam), mesh(ctx, 'edge', 'rubber', ring));
}

/** The bottle lies across the car under the knees. */
const BOTTLE = { x: 453, y: 107.4, r: 36, z: [-84, 58] as [number, number] };
export function extinguisher(ctx: PartBuildContext): THREE.Group {
  const { x, y, r, z: [a, b] } = BOTTLE;
  const end: P3 = [449, 344, 157];
  const aim = v([190, 240, 0]).sub(v(end)).normalize();
  const bottle = (): Geo[] => [revolve([[0, a], [20, a + 3], [31, a + 11], [r, a + 24], [r, b - 24], [31, b - 11], [14, b - 2], [0, b]], 28).translate(x, y, 0)];
  const metal = (): Geo[] => [
    cylinder(11, 20, 16).translate(x, y, b - 2),
    cylinder(7, 16, 12).rotateX(-Math.PI / 2).translate(x, y + 6, b + 9),
    // Two saddles on the floor, each with a band round the bottle.
    ...[a + 34, b - 34].flatMap((z) => [box(x - 26, x + 26, FLOOR.y + 0.1, y - r + 8, z - 9, z + 9), revolve([[r + 0.3, z - 8], [r + 1.8, z - 8], [r + 1.8, z + 8], [r + 0.3, z + 8], [r + 0.3, z - 8]], 28).translate(x, y, 0)]),
  ];
  const line = (): Geo[] => [
    tube([[x, y + 20, b + 9], [x + 1, y + 48, b + 11], [x + 1, 220, 92], [x - 1, 290, 130], [x - 3, 330, 152], end], 3.2, 7, 14),
    rod(v(end).addScaledVector(aim, -4), v(end).addScaledVector(aim, 14), 6, 12),
  ];
  return group(mesh(ctx, 'bottle', 'nut', bottle), mesh(ctx, 'valvehead', 'alloy', metal), mesh(ctx, 'nozzle', 'metal', line));
}
