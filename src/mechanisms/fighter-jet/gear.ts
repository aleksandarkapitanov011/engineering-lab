/**
 * The landing gear: the lines about which its legs and doors turn, where every piece is in each position, and the legs and
 * bays themselves. The wheels, the doors and the lamps come from the 3D model. The source has no way for the gear to fold:
 * the lines, the shortening of the struts and the jacks are worked out here from the room under the skin. Everything is
 * given for the right side, the left one is its mirror image. Jet's frame, mm; angles in degrees.
 */
import * as THREE from 'three';
import type { Look, Piece } from './engineLooks';
import { lerp, loft, rod, solid, type P, type V3 } from './engineShapes';
import { box, flip, shaped, sign, type Side } from './lines';
import type { Detail } from './surfaces';
import { S } from './params';
import { join, plus, sleeve, tube, track, wire } from './wires';

const vec = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);
const rad = Math.PI / 180;
const clamp = (u: number): number => Math.min(1, Math.max(0, u));
export const smooth = (u: number): number => clamp(u) ** 2 * (3 - 2 * clamp(u));

// ------------------------------------------------------------------------------------------------------ the main leg

/** The leg lies on this line: its top, and the direction down it. */
const TOP: V3 = [2596, 1978, 1462];
export const DOWN: V3 = vec([356, -1541, 0]).normalize().toArray();
/** Square to it, towards the tail: there the torque links are. */
const AFT: V3 = [DOWN[1], -DOWN[0], 0];
/** The point of the leg's middle line at a height; and that point moved towards the tail. */
export const onLeg = (y: number, aft = 0): V3 => plus(plus(TOP, DOWN, (y - TOP[1]) / DOWN[1]), AFT, aft);
/** The leg folds forwards and inwards about one slanting shaft, and the wheel ends up lying over the engine's air duct. */
export const MAIN = {
  pivot: [2492.8, 2091.8, 1414.2] as V3,
  axis: vec([-1.36, 1.441, 1]).normalize().toArray(),
  deg: 123,
  /** The strut is drawn in by this much on the way, or the wheel would not fit in front of the bay's wall. */
  drawn: 121,
  /** Longest way of the piston at touch-down. */
  stroke: 150,
} as const;
/** Pins of the torque links on the barrel and on the foot, and their length. */
export const LINK = { a: onLeg(862, 86), b: onLeg(432, 80), l: 242 };
/**
 * The jack: ball on the frame at the rear end of its channel, ball on the leg. It pushes the leg up as it grows longer. It is
 * thin, because the slot in the skin through which it passes is only 85 mm wide and the jack swings sideways in it.
 */
export const JACK = { foot: [1351, 1948, 1486] as V3, eye: [2625, 1461, 1335] as V3, barrel: 1210, r: 20, rod: 12.5, piped: false };

/** Where the pin between the torque links is when the strut is shorter by `c`. */
export function knee(c: number): V3 {
  const [a, b] = [vec(LINK.a), vec(plus(LINK.b, DOWN, -c))];
  const half = a.distanceTo(b) / 2;
  const n = b.clone().sub(a).normalize();
  return a.add(b).multiplyScalar(0.5).add(new THREE.Vector3(n.y, -n.x, 0).multiplyScalar(Math.sqrt(LINK.l ** 2 - half ** 2))).toArray();
}

// -------------------------------------------------------------------------------------------------------- the nose leg

/** The nose leg folds straight back. Its wheels hang on a lever at its foot, so it rides softly over the joints of a runway. */
export const NOSE = {
  pivot: [6463, 1940, 0] as V3,
  axle: [6320, 305, 0] as V3,
  /** Hinge of the lever, and the pin on it that the piston pushes. */
  knee: [6596, 560, 0] as V3,
  pin: [6452, 432, 0] as V3,
  /** The piston points here, inside the barrel. */
  into: [6463, 900, 0] as V3,
  /** The lever goes up by this angle when folded, and at most at touch-down. */
  drawn: 9,
  most: 19,
  /** Height of the axle when folded: the wheels are then under the shelf of the electronics and above the doors. */
  up: 2152,
};
export const NOSE_JACK = { foot: [5610, 2385, 0] as V3, eye: [6352, 1640, 0] as V3, barrel: 575, r: 36, rod: 21, piped: true };

// ------------------------------------------------------------------------------------------------------------ the doors

/** A door: a point of its hinge, the hinge's direction, the angle that closes it. */
export const DOORS = {
  frontDoor: { p: [3663, 1541, 1196], d: [850, -1, -41], close: -150 },
  /** This one swings further out while the leg passes. */
  legDoor: { p: [2347, 2046, 1692], d: [988, 2, -22], close: 45, wide: -54 },
  jackDoor: { p: [1486, 1868, 1500], d: [0, 0, 1], close: 21.13, by: [-64, 39.5, -24] },
  noseDoor: { p: [5500, 1888, 262], d: [1, 0, 0], close: 72 },
} satisfies Record<string, { p: V3; d: V3; close: number; wide?: number; by?: V3 }>;
export type Door = keyof typeof DOORS;

// --------------------------------------------------------------------------------------- where everything is: matrices

const M4 = THREE.Matrix4;
/** Puts a named group where the movement `m` (mm) takes what was built on the spot. */
export function place(o: THREE.Object3D | undefined, m: THREE.Matrix4): void {
  if (!o) return;
  m.decompose(o.position, o.quaternion, o.scale);
  o.position.multiplyScalar(S);
}
/** A turn about the line through p along d. */
export const about = (p: V3, d: V3, deg: number): THREE.Matrix4 => new M4().makeTranslation(...p).multiply(new M4().makeRotationAxis(vec(d).normalize(), deg * rad)).multiply(new M4().makeTranslation(-p[0], -p[1], -p[2]));
/** Moves a to a2 and turns the direction from a to b into that from a2 to b2, the shortest way. */
export function carry(a: V3, b: V3, a2: V3, b2: V3): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromUnitVectors(vec(b).sub(vec(a)).normalize(), vec(b2).sub(vec(a2)).normalize());
  return new M4().makeTranslation(...a2).multiply(new M4().makeRotationFromQuaternion(q)).multiply(new M4().makeTranslation(-a[0], -a[1], -a[2]));
}
const move = (m: THREE.Matrix4, p: V3): V3 => vec(p).applyMatrix4(m).toArray();
/** The same movement on the left side. */
export function mirrored(m: THREE.Matrix4): THREE.Matrix4 {
  const e = m.elements.map((v, i) => ((i % 4 === 2) !== (i >> 2 === 2) ? -v : v));
  return new M4().fromArray(e);
}

/** How the gear stands: legs folded 0…1, doors 0…1 closed, the leg's door 0…1 out of the way, main struts pressed in 0…1 (a little below 0 in flight), the nose strut the same, nose wheels turned (degrees, to the right). */
export interface Stance {
  up: number;
  closed: number;
  wide: number;
  press: number;
  dip: number;
  steer: number;
}
export const REST: Stance = { up: 0, closed: 0, wide: 0, press: 0, dip: 0, steer: 0 };

/** Names of the moving groups, by the part they are in; the wheels' groups are filled in parts.ts. */
export type MainPiece = 'swing' | 'strut' | 'upperLink' | 'lowerLink' | 'jackBarrel' | 'jackRod' | 'frontDoor' | 'legDoor' | 'jackDoor';
export type NosePiece = 'noseBarrel' | 'noseTurn' | 'noseLever' | 'nosePiston' | 'noseJackBarrel' | 'noseJackRod' | 'noseDoor';

/** Where the pieces of the right main gear are: movements from the place where they stand on the ground. */
export function mainGear({ up, closed, wide, press }: Stance): Record<MainPiece, THREE.Matrix4> {
  const c = MAIN.drawn * smooth(up / 0.6) + MAIN.stroke * press;
  const swing = about(MAIN.pivot, MAIN.axis, MAIN.deg * up);
  const slide = new M4().makeTranslation(DOWN[0] * -c, DOWN[1] * -c, 0);
  const [k0, k1] = [knee(0), knee(c)];
  const eye = move(swing, JACK.eye);
  const { frontDoor: f, legDoor: l, jackDoor: j } = DOORS;
  // The strip under the jack hangs on it by two links, so it goes up with it and lies in its slot at the end.
  const low = Math.asin((JACK.foot[1] - JACK.eye[1]) / vec(JACK.foot).distanceTo(vec(JACK.eye)));
  const now = Math.asin((JACK.foot[1] - eye[1]) / vec(JACK.foot).distanceTo(vec(eye)));
  const end = move(about(MAIN.pivot, MAIN.axis, MAIN.deg), JACK.eye);
  const high = Math.asin((JACK.foot[1] - end[1]) / vec(JACK.foot).distanceTo(vec(end)));
  const lifted = (low - now) / (low - high);
  return {
    swing,
    strut: swing.clone().multiply(slide),
    upperLink: swing.clone().multiply(carry(LINK.a, k0, LINK.a, k1)),
    lowerLink: swing.clone().multiply(carry(LINK.b, k0, move(slide, LINK.b), k1)),
    jackBarrel: carry(JACK.foot, JACK.eye, JACK.foot, eye),
    jackRod: carry(JACK.eye, JACK.foot, eye, JACK.foot),
    frontDoor: about(f.p, f.d, f.close * closed),
    legDoor: about(l.p, l.d, l.wide * wide + l.close * closed),
    jackDoor: new M4().makeTranslation(...(j.by.map((v) => v * lifted) as V3)).multiply(about(j.p, j.d, j.close * lifted)),
  };
}

/** The nose lever turned up by an angle. */
export const lever = (deg: number): THREE.Matrix4 => about(NOSE.knee, [0, 0, 1], -deg);
/** The angle by which the nose leg folds (it brings the axle to the height NOSE.up). */
export const NOSE_DEG = ((): number => {
  const a = vec(move(lever(NOSE.drawn), NOSE.axle)).sub(vec(NOSE.pivot));
  const r = Math.hypot(a.x, a.y);
  const h = NOSE.up - NOSE.pivot[1];
  return (Math.atan2(-a.x, -a.y) - Math.atan2(Math.sqrt(r * r - h * h), -h)) / rad;
})();
/** The same for the nose gear; the door is the right one. */
export function noseGear({ up, closed, dip, steer }: Stance): Record<NosePiece, THREE.Matrix4> {
  const swing = about(NOSE.pivot, [0, 0, 1], NOSE_DEG * up);
  const turn = swing.clone().multiply(about(NOSE.pivot, [0, 1, 0], -steer));
  const lift = lever(NOSE.drawn * smooth(up / 0.6) + NOSE.most * dip);
  const eye = move(swing, NOSE_JACK.eye);
  const { p, d, close } = DOORS.noseDoor;
  return {
    noseBarrel: swing,
    noseTurn: turn,
    noseLever: turn.clone().multiply(lift),
    nosePiston: turn.clone().multiply(carry(NOSE.pin, NOSE.into, move(lift, NOSE.pin), NOSE.into)),
    noseJackBarrel: carry(NOSE_JACK.foot, NOSE_JACK.eye, NOSE_JACK.foot, eye),
    noseJackRod: carry(NOSE_JACK.eye, NOSE_JACK.foot, eye, NOSE_JACK.foot),
    noseDoor: about(p, d, close * closed),
  };
}

// ------------------------------------------------------------------------------------------------------- the up-locks

/** A roller on each leg goes into a fork in the bay, which holds the folded leg without the jack: its middle, its axis. */
export const LOCK = {
  main: { p: plus(onLeg(1040), [0, 0, 1], 100) as V3, axis: DOWN },
  nose: { p: [NOSE.pivot[0] - 100, 900, 0] as V3, axis: [0, 0, 1] as V3 },
};
/** Where the roller is with the leg folded, and the way it goes in. */
export function locked(leg: keyof typeof LOCK): { p: V3; axis: V3; way: V3 } {
  const at = (up: number): THREE.Matrix4 => (leg === 'main' ? mainGear({ ...REST, up }).swing : noseGear({ ...REST, up }).noseBarrel);
  const { p, axis } = LOCK[leg];
  const end = move(at(1), p);
  const turnedAxis = vec(axis).transformDirection(at(1));
  const way = vec(end).sub(vec(move(at(0.995), p)));
  way.addScaledVector(turnedAxis, -way.dot(turnedAxis)).normalize();
  return { p: end, axis: turnedAxis.toArray(), way: way.toArray() };
}
/** The roller between its two ears; `from` is the way out of the leg. */
const roller = ({ p, axis }: { p: V3; axis: V3 }, from: V3, s = 1): Piece => {
  const at = (k: number, out: number): V3 => flip(s, [plus(plus(p, axis, k), from, out)])[0];
  return { gear: [-17, 17].map((k) => rod(at(k, -42), at(k, 0), 9, 10)), steel: [rod(at(-24, 0), at(24, 0), 6, 10)], bearing: [rod(at(-12, 0), at(12, 0), 10, 14)] };
};
/** The fork: two prongs and a block behind them, with stays to the points `to`. */
function fork(leg: keyof typeof LOCK, to: V3[], s = 1): Piece {
  const { p, axis, way } = locked(leg);
  const across = vec(axis).cross(vec(way)).toArray();
  const brick = ([a0, a1]: P, [b0, b1]: P, h: number): THREE.BufferGeometry =>
    loft([-h, h].map((k) => flip(s, ([[a0, b0], [a1, b0], [a1, b1], [a0, b1]] as P[]).map(([a, b]) => plus(plus(plus(p, way, a), across, b), axis, k)))));
  const block = flip(s, [plus(p, way, 24)])[0];
  return {
    steel: [brick([-22, 13], [12, 21], 7), brick([-22, 13], [-21, -12], 7)],
    unit: [brick([12, 40], [-26, 26], 16)],
    gear: to.map((q) => rod(block, flip(s, [q])[0], 9, 10)),
  };
}

// ------------------------------------------------------------------------------------------------------------ the legs

/** A moving piece; it is built where it stands on the ground. */
const moving = (name: MainPiece | NosePiece, shape: () => Piece): Detail => ({ name, at: [0, 0, 0], shape });
/** A flat bar with round ends between two points of a plane z = const., from z0 to z1. */
function bar(a: V3, b: V3, ra: number, rb: number, z0: number, z1: number): THREE.BufferGeometry {
  const at = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const arc = (p: V3, r: number, from: number): P[] => Array.from({ length: 7 }, (_, i): P => [p[0] + r * Math.cos(from + (i * Math.PI) / 6), p[1] + r * Math.sin(from + (i * Math.PI) / 6)]);
  const outline = [...arc(b, rb, at - Math.PI / 2), ...arc(a, ra, at + Math.PI / 2)];
  return loft([z0, z1].map((z) => outline.map(([x, y]): V3 => [x, y, z])));
}
/** A ring round the line from p along d. */
const collar = (p: V3, d: V3, r0: number, r1: number, long: number, seg = 24): THREE.BufferGeometry => shaped(plus(p, d, -long / 2), d, [[r0, 0], [r1, 0], [r1, long], [r0, long], [r0, 0]], seg);
const ball = (p: V3, r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 16, 10).translate(...p);
/** A jack from its foot to its eye: the barrel with its end caps and oil unions, and the rod. */
function jackPieces({ foot, eye, barrel, r, rod: r2, piped }: typeof JACK, s: number, names: ['jackBarrel', 'jackRod'] | ['noseJackBarrel', 'noseJackRod'], up: V3): Detail[] {
  const [f, e] = flip(s, [foot, eye]);
  const d = vec(e).sub(vec(f)).normalize().toArray();
  const long = vec(e).distanceTo(vec(f));
  const side = vec(up).addScaledVector(vec(d), -vec(up).dot(vec(d))).normalize().toArray();
  return [
    moving(names[0], () => join(
      {
        gear: [shaped(f, d, [[0.5, 8], [r * 0.6, 8], [r * 0.6, 30], [r, 40], [r, 70], [r - 4, 74], [r - 4, barrel - 46], [r, barrel - 42], [r, barrel - 6]], 22)],
        steel: [ball(f, r * 0.62), shaped(plus(f, d, barrel - 6), d, [[r, 0], [r * 0.9, 8], [r2 + 1, 8]], 22), ...(piped ? [90, barrel - 70] : [52]).map((h) => rod(plus(f, d, h), plus(plus(f, d, h), side, r + 5), 8, 6))],
      },
      !piped ? {} : { pressure: [tube(track([plus(plus(f, d, barrel - 70), side, r + 3), plus(plus(f, d, barrel - 100), side, r + 6), plus(plus(f, d, barrel / 2), side, r + 4), plus(plus(f, d, 120), side, r + 6), plus(plus(f, d, 90), side, r + 3)]).curve, 4)] },
    )),
    moving(names[1], () => ({
      bearing: [rod(plus(e, d, -26), plus(f, d, Math.max(60, long - barrel + 50)), r2, 18)],
      steel: [ball(e, r2 * 1.45), rod(plus(e, d, -20), plus(e, d, -50), r2 + 5, 6)],
    })),
  ];
}

/** Lathe outline of the barrel: [radius, height on the leg]. */
const BARREL: P[] = [[0.5, 1992], [54, 1992], [84, 1972], [84, 1806], [91, 1800], [91, 1776], [84, 1770], [84, 1536], [91, 1530], [91, 1392], [84, 1386], [84, 1292], [62, 1256], [62, 1108], [66, 1104], [66, 1084], [62, 1080], [62, 972], [59, 968], [59, 902], [63, 898], [63, 832], [58, 826], [58, 806], [47, 804]];
const spin = (list: P[], z: number, seg = 28): THREE.BufferGeometry => shaped([TOP[0], TOP[1], z], DOWN, list.map(([r, y]): P => [r, (y - TOP[1]) / DOWN[1]]), seg);

/** The right (or left) main leg: what turns with its shaft, the strut with the axle, the links, the jack. */
export function mainLeg(w: Side): Detail[] {
  const s = sign(w);
  const m = (p: V3): V3 => [p[0], p[1], s * p[2]];
  const z = s * TOP[2];
  const shaft = (k: number): V3 => m(plus(MAIN.pivot, MAIN.axis, k));
  const span = (a: number, b: number): [number, number] => (s > 0 ? [z + a, z + b] : [z - b, z - a]);
  const d = m(DOWN);
  /** A line beside the leg: `aft` towards the tail, `out` towards the wheel. */
  const beside = (y: number, aft: number, out: number): V3 => plus(m(onLeg(y, aft)), [0, 0, s], out);
  const strap = (y: number, r: number): THREE.BufferGeometry => collar(m(onLeg(y)), d, r - 4, r + 2, 14);
  /** Two pipes and a wire down the inner side of the leg. */
  const down = (dx: number, y0: number, y1: number): V3[] => {
    const at = (y: number): V3 => {
      const r = (y > 1292 ? 84 : y < 1256 ? 62 : lerp(62, 84, (y - 1256) / 36)) + 14;
      const a = 0.35 + dx / r;
      return beside(y, r * Math.sin(a), -r * Math.cos(a));
    };
    return [y0, ...[1700, 1500, 1310, 1240, 1000].filter((y) => y < y0 - 40 && y > y1 + 40), y1].map(at);
  };
  const eye = m(JACK.eye);
  const [a, b, k] = [LINK.a, LINK.b, knee(0)].map(m);
  const foot = m(onLeg(402));
  return [
    moving('swing', () =>
      join(
        {
          gear: [spin(BARREL, z), rod(m(onLeg(1925)), shaft(-116), 48, 20), rod(m(onLeg(1790)), shaft(-215), 30, 16), rod(shaft(70), shaft(-296), 38, 24), rod(m(onLeg(1475)), plus(eye, d, 0), 25, 16), bar(a, onLeg(862, 40), 24, 34, ...span(-26, 26))],
          steel: [rod(shaft(104), shaft(-332), 30, 20), collar(m(onLeg(815)), d, 48, 61, 12, 8), rod(plus(a, [0, 0, -s], 52), plus(a, [0, 0, s], 52), 13, 12), strap(1640, 86), strap(1180, 64), strap(1000, 64), sleeve(eye, [0, 0, s], 22, 46, 14)],
          brass: [rod(m(onLeg(1960, 0)), plus(m(onLeg(1998, 0)), d, -8), 16, 10)],
        },
        { pressure: [wire(down(0, 1880, 880), 6)], bolt: [wire(down(17, 1880, 880), 6)], cable: [wire(down(36, 1880, 880), 6)] },
        roller(LOCK.main, [0, 0, 1], s),
        { steel: [box(...ends(beside(885, 32, -78)[0], 34), 862, 896, s * (TOP[2] - 100), s * (TOP[2] - 60))] },
      ),
    ),
    moving('strut', () => ({
      bearing: [rod(m(onLeg(1080)), m(onLeg(500)), 46, 28)],
      gear: [
        shaped(m(onLeg(520)), d, [[46, 0], [54, 4], [58, 24], [58, 96], [50, 118], [0.5, 120]], 24),
        rod([foot[0], foot[1], s * (TOP[2] - 62)], [foot[0], foot[1], s * (TOP[2] + 50)], 56, 24),
        bar(b, onLeg(425, 20), 20, 30, ...span(-15, 15)),
      ],
      steel: [rod([foot[0], foot[1], s * (TOP[2] + 45)], [foot[0], foot[1], s * 1551], 42, 24), rod([foot[0], foot[1], s * (TOP[2] - 62)], [foot[0], foot[1], s * (TOP[2] - 72)], 34, 8), rod(plus(b, [0, 0, -s], 48), plus(b, [0, 0, s], 48), 12, 12)],
      // The brake's own pipe, from the lower link to the disc pack.
      pressure: [wire([[b[0] + 4, b[1] - 20, s * (TOP[2] - 52)], [b[0] + 30, b[1] - 62, s * (TOP[2] - 60)], [foot[0] - 20, foot[1] - 74, s * (TOP[2] - 40)], [foot[0], foot[1] - 72, s * (TOP[2] + 20)], [foot[0], foot[1] - 60, s * (TOP[2] + 46)]], 5)],
    })),
    // (Without the plate between its bars a link would fold sideways like a parallelogram: stressGear.ts.)
    moving('upperLink', () => ({ gear: [...[-1, 1].map((i) => bar(a, k, 20, 16, ...span(i * 38 - 8, i * 38 + 8))), bar(between(a, k, WEB.upper[0]), between(a, k, WEB.upper[1]), WEB.r, WEB.r, ...span(-31, 31))], steel: [rod(plus(k, [0, 0, -s], 50), plus(k, [0, 0, s], 50), 9, 10)], pressure: [linkPipe(a, k, s, 53)] })),
    moving('lowerLink', () => ({ gear: [...[-1, 1].map((i) => bar(b, k, 20, 16, ...span(i * 22 - 7, i * 22 + 7))), bar(between(b, k, WEB.lower[0]), between(b, k, WEB.lower[1]), WEB.r, WEB.r, ...span(-16, 16))], pressure: [linkPipe(b, k, s, 38)] })),
    ...jackPieces(JACK, s, ['jackBarrel', 'jackRod'], [0, 1, 0]),
  ];
}
/** The plate between the two bars of a torque link: from and to (parts of the link's length), half its thickness. */
export const WEB = { upper: [0.18, 0.8], lower: [0.17, 0.85], r: 7 };
const between = (a: V3, b: V3, f: number): V3 => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
const ends = (x: number, w: number): [number, number] => [x - w / 2, x + w / 2];
/** A stiff pipe along a torque link, with a turning joint at each pin. */
function linkPipe(a: V3, b: V3, s: number, off: number): THREE.BufferGeometry {
  const at = (p: V3): V3 => [p[0], p[1], p[2] - s * off];
  return rod(at(a), at(b), 5, 7);
}

/** The nose leg: a straight barrel that folds, under it a part that steers, the lever with the axle, the piston, the jack. */
export function noseLeg(): Detail[] {
  const [x, y, z] = NOSE.pivot;
  const { knee: k, pin, axle, into } = NOSE;
  const turned = (list: P[], seg = 28): THREE.BufferGeometry => shaped([x, 0, 0], [0, 1, 0], [...list].reverse(), seg);
  const eye = NOSE_JACK.eye;
  const zs = [-1, 1];
  return [
    moving('noseBarrel', () =>
      join(
        {
          gear: [
            turned([[0.5, y + 38], [50, y + 38], [72, y + 22], [72, 1690], [78, 1686], [78, 1590], [72, 1586], [72, 1440], [79, 1436], [79, 1372], [72, 1368], [72, 1180], [80, 1176], [80, 1120], [64, 1116]]),
            rod([x, y, z - 238], [x, y, z + 238], 34, 24),
            ...zs.map((i) => rod([x, y - 8, i * 214], [x, 1404, i * 72], 15, 12)),
            ...zs.map((i) => bar(eye, [x - 40, 1640, 0], 24, 32, i * 32 - 7, i * 32 + 7)),
          ],
          steel: [rod([x, y, -258], [x, y, 258], 25, 20), ...zs.map((i) => ball([x, 1404, i * 78], 20)), rod([eye[0], eye[1], -44], [eye[0], eye[1], 44], 11, 12)],
        },
        // The two small cylinders that turn the wheels.
        { unit: zs.map((i) => rod([x + 20, 1220, i * 96], [x - 62, 1220, i * 96], 19, 14)), bearing: zs.map((i) => rod([x - 62, 1220, i * 96], [x - 96, 1220, i * 92], 9, 10)), steel: zs.flatMap((i) => [box(x - 30, x + 6, 1206, 1234, i * 66, i * 90)]) },
        { pressure: [wire([[x + 20, 1900, 74], [x + 24, 1700, 84], [x + 24, 1420, 86], [x + 22, 1300, 84], [x + 14, 1240, 88]], 6)], wire: [wire([[x + 20, 1900, -74], [x + 24, 1700, -84], [x + 24, 1420, -86], [x + 20, 1190, -82]], 6)] },
      ),
    ),
    moving('noseTurn', () => join(roller(LOCK.nose, [-1, 0, 0]), {
      gear: [turned([[62, 1116], [74, 1114], [74, 1062], [66, 1058], [66, 720], [72, 716], [72, 664], [58, 658], [41, 656]]), ...zs.map((i) => loft([i * 34, i * 58].map((h): V3[] => [[x + 40, 800, h], [k[0] + 8, 640, h], [k[0] + 30, k[1], h], [k[0] - 10, k[1] - 30, h], [x + 46, 662, h]])))],
      steel: [collar([x, 700, 0], [0, 1, 0], 66, 75, 10, 6), rod([k[0], k[1], -66], [k[0], k[1], 66], 14, 14), rod([x, 1090, -90], [x, 1090, 90], 10, 10)],
      wire: [wire([[x - 4, 1062, -76], [x + 6, 1000, -74], [x + 14, 820, -73], [x + 40, 700, -72], [k[0] - 14, 590, -70]], 6)],
    })),
    moving('noseLever', () => ({
      gear: [
        bar(k, [x + 20, 452, 0], 28, 40, -29, 29),
        ...zs.map((i) => bar([x + 24, 455, 0], [axle[0], axle[1], 0], 38, 34, i * 34 - 14, i * 34 + 14)),
        rod([axle[0], axle[1], -56], [axle[0], axle[1], 56], 45, 22),
      ],
      steel: [rod([axle[0], axle[1], -76], [axle[0], axle[1], 76], 33, 20), rod([pin[0], pin[1], -54], [pin[0], pin[1], 54], 12, 12)],
      wire: [wire([[k[0] - 14, 556, -58], [x + 60, 512, -56], [x + 34, 480, -52]], 5)],
    })),
    moving('nosePiston', () => ({ bearing: [rod([pin[0], pin[1] + 16, 0], plus(into, [0, 1, 0], -40), 38, 24)], steel: [ball(pin, 19)] })),
    ...jackPieces(NOSE_JACK, 1, ['noseJackBarrel', 'noseJackRod'], [0, 0, 1]),
  ];
}

// ------------------------------------------------------------------------------------------------------------- the bays

/** A single sheet between lines of equally many points. */
export function sheet(rows: V3[][]): THREE.BufferGeometry {
  const n = rows[0].length;
  const faces: number[][] = [];
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i + 1 < n; i++) faces.push([k * n + i, k * n + i + 1, k * n + n + i + 1], [k * n + i, k * n + n + i + 1, k * n + n + i]);
  return solid(rows.flat(), faces);
}
/** Height of a line [z, y] of corners at the place z. */
function height(line: P[], z: number): number {
  const i = Math.max(1, line.findIndex(([u]) => u >= z));
  const [[a, p], [b, q]] = [line[i - 1], line[i]];
  return lerp(p, q, clamp((z - a) / (b - a || 1)));
}
/** A wall across the bay between two lines [z, y]. */
function across(x: number, low: P[], high: P[]): THREE.BufferGeometry {
  const [from, to] = [Math.max(low[0][0], high[0][0]), Math.min(low[low.length - 1][0], high[high.length - 1][0])];
  const zs = [...new Set([...low, ...high].map(([z]) => z).filter((z) => z >= from && z <= to))].sort((a, b) => a - b);
  return sheet([zs.map((z): V3 => [x, height(low, z), z]), zs.map((z): V3 => [x, height(high, z), z])]);
}
/** The bay of the main gear: rear box with the leg, front box with the wheel, channel of the jack. Lines [z, y] across it. */
const REAR = { x0: 2364, x1: 3665, roof: [[985, 2235], [1300, 2206], [1480, 2186], [1600, 2122], [1668, 2054]] as P[], floor: 1802 };
const FRONT = { x0: 3665, x1: 4545, floor: [[600, 1786], [640, 1786], [850, 1776], [985, 1722], [1110, 1636], [1136, 1622], [1140, 1554]] as P[], roof: [[600, 2205], [780, 2215], [1000, 2262], [1300, 2272], [1480, 2215], [1600, 2140], [1640, 2078]] as P[] };
const CHANNEL = { x0: 1312, y: 2000, z0: [1424, 1374], z1: [1540, 1506] };
/** Walls against which the pipes and plugs of the other systems stand (hydraulics.ts, wiring.ts). */
export const BAY_WALL = { inner: REAR.roof[0][0], front: FRONT.x1, nose: 284 };
/** The edge of the floor lies on the shoulder of the air duct's cowling: (y, z) there. */
const shoulder = (x: number): P => [1814 - 0.0323 * (x - REAR.x0), x < 3301 ? lerp(1332, 1284, (x - REAR.x0) / 937) : lerp(1284, 1246, (x - 3301) / 364)];

export function mainBay(w: Side): Piece {
  const s = sign(w);
  const m = (rows: V3[][]): THREE.BufferGeometry => sheet(rows.map((r) => flip(s, r)));
  const mw = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    if (s > 0) return g;
    g.scale(1, 1, -1);
    return g;
  };
  /** The outer edge of the front floor keeps clear of the big door, which lies nearer the middle towards the nose. */
  const floorAt = (x: number): P[] => FRONT.floor.map(([z, y]) => [z > 1000 ? z - 0.03 * (x - FRONT.x0) : z, y]);
  // Behind the shaft the roof is a little higher than under the frames in front of it.
  const roofAt = (x: number): P[] => REAR.roof.map(([z, y]) => [z, z === 1480 && x > REAR.x0 ? y - 14 : y]);
  const rear = (x: number): V3[] => [[x, ...shoulder(x)], ...[14, 60].map((in_): V3 => [x, shoulder(x)[0] - 26, shoulder(x)[1] - in_]), [x, REAR.floor - 14 * ((x - REAR.x0) / 1300), 985], ...roofAt(x).map(([z, y]): V3 => [x, y, z])];
  const front = (x: number): V3[] => [...floorAt(x).reverse().map(([z, y]): V3 => [x, y, z]), ...FRONT.roof.map(([z, y]): V3 => [x, y, z])];
  const channel = (x: number): V3[] => {
    const f = (x - CHANNEL.x0) / (REAR.x0 - CHANNEL.x0);
    const [a, b] = [lerp(...(CHANNEL.z0 as [number, number]), f), lerp(...(CHANNEL.z1 as [number, number]), f)];
    return [[x, 1886, a], [x, CHANNEL.y, a], [x, CHANNEL.y, b], [x, 1910, b]];
  };
  // Stiffeners on the sheets: a shallow strip that follows the section.
  const rib = (line: V3[], deep = 5, wide = 14): THREE.BufferGeometry => {
    const mid = line.reduce((c, p) => c.add(vec(p)), new THREE.Vector3()).multiplyScalar(1 / line.length);
    const inset = line.map((p, i): V3 => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const n = new THREE.Vector3(0, b[2] - a[2], a[1] - b[1]).normalize();
      if (n.dot(mid.clone().sub(vec(p))) < 0) n.negate();
      return plus(p, n.toArray(), deep);
    });
    const at = (list: V3[], dx: number): V3[] => list.map(([x, y, z]) => [x + dx, y, z]);
    return m([at(line, -wide / 2), at(inset, -wide / 2), at(inset, wide / 2), at(line, wide / 2)]);
  };
  const rearLow: P[] = [[985, 1802], [1332, 1814], [1345, 1878], [1374, 1888], [1375, CHANNEL.y], [1505, CHANNEL.y], [1506, 1892], [1571, 1938], [1602, 1960], [1650, 2016], [1668, 2054]];
  const step: P[] = [[600, 1786], [850, 1776], [985, 1722], [1110, 1636], [1136, 1622], [1174, 1570], [1238, 1754]];
  const frontLow: P[] = [...floorAt(FRONT.x1), [1158, 1792], [1225, 1828], [1300, 1869], [1426, 1930], [1499, 1965], [1570, 2007], [1603, 2030], [1640, 2055]];
  const ball1 = flip(s, [JACK.foot])[0];
  const shaft = (k: number): V3 => flip(s, [plus(MAIN.pivot, MAIN.axis, k)])[0];
  const axis = flip(s, [[...MAIN.axis] as V3])[0];
  const stand = (k: number, to: V3): THREE.BufferGeometry[] => [collar(shaft(k), axis, 31.5, 52, 30), rod(plus(shaft(k), vec(flip(s, [to])[0]).sub(vec(shaft(k))).normalize().toArray(), 40), flip(s, [to])[0], 17, 8)];
  return join(
    {
      bay: [
        m([REAR.x0, 2700, REAR.x1].map(rear)), m([FRONT.x0, 4100, FRONT.x1].map(front)), m([CHANNEL.x0, 1850, REAR.x0].map(channel)),
        mw(across(REAR.x0, rearLow, REAR.roof)),
        // Between the two boxes: beside the rear one, over it and under it.
        mw(across(REAR.x1, step.slice(0, 3), FRONT.roof)),
        mw(across(REAR.x1, roofAt(REAR.x1), FRONT.roof)),
        mw(across(REAR.x1, step.slice(2), [[985, 1788], [1196, 1756], [1238, 1756]])),
        mw(across(FRONT.x1, frontLow, FRONT.roof)),
        m([[channel(CHANNEL.x0)[0], channel(CHANNEL.x0)[1]], [channel(CHANNEL.x0)[3], channel(CHANNEL.x0)[2]]]),
        ...[2700, 2950, 3200, 3450].map((x) => rib(rear(x).slice(3, 9))),
        ...[3800, 3960, 4120, 4280, 4440].map((x) => rib(front(x).slice(5))),
        ...[1500, 1700, 1900, 2100, 2300].map((x) => rib(channel(x).slice(1, 3), 4)),
      ],
    },
    { gear: [...stand(88, [2404, 2180, 1452]), ...stand(-316, [2700, 1800, 1255])], steel: [rod(plus(ball1, [0, 0, -1], 46), plus(ball1, [0, 0, 1], 46), 13, 12), ...[-1, 1].map((i) => box(1314, 1366, 1926, 1986, s * (JACK.foot[2] + i * 38 - 6), s * (JACK.foot[2] + i * 38 + 6)))] },
    // Pipes to the jack, along the corners of the bay.
    { pressure: [wire(flip(s, [[3012, 1850, 985], [3012, 1846, 1002], [2990, 1840, 1006], [2700, 1836, 1006], [2420, 1836, 1006], [2380, 1840, 1024], [2376, 1870, 1200], [2374, 1960, 1360], [2350, 1989, 1386], [2100, 1990, 1397], [1700, 1990, 1416], [1420, 1988, 1430], [1384, 1976, 1440], [1356, 1962, 1455]]), 6)] },
    { bolt: [wire(flip(s, [[3048, 1850, 985], [3048, 1862, 1004], [2990, 1864, 1008], [2700, 1862, 1008], [2420, 1862, 1008], [2388, 1866, 1026], [2380, 1896, 1200], [2374, 1950, 1340], [2350, 1974, 1386], [2100, 1974, 1397], [1700, 1974, 1416], [1420, 1970, 1430], [1384, 1956, 1440], [1356, 1944, 1455]]), 6)] },
    // Wires: to the leg through the end of its hollow shaft, and down the front wall and through the floor to the hinge of the big door, for the lamp.
    { cable: [wire([[2950, 1950, 985], [2950, 1950, 1002], [2936, 1940, 1016], [2820, 1880, 1090]].map((p) => flip(s, [p as V3])[0]).concat([shaft(-400), shaft(-326)]), 6)] },
    { sleeve: [wire(flip(s, [[4545, 2050, 1060], [4534, 2046, 1060], [4531, 1970, 1060], [4531, 1800, 1060], [4531, 1652, 1060]]), 6)], steel: [collar(flip(s, [[4531, 1664, 1060]])[0], [0, 1, 0], 6, 14, 10, 10)] },
    fork('main', [-50, 50].map((dx): V3 => [locked('main').p[0] + dx, 2218, locked('main').p[2] - 24]), s),
  );
}

const NOSE_BAY = { x0: 4531, x1: 6556, roof: 2441, high: 2462 };
export function noseBay(): Piece {
  const { x0, x1, roof, high } = NOSE_BAY;
  const w = BAY_WALL.nose;
  // Over the wheels the roof is higher, right under the shelf.
  const tops: P[] = [[x0, roof], [4752, roof], [4766, high], [4990, high], [5004, roof], [x1, roof]];
  const section = (x: number, y: number): V3[] => [[x, 1902, -278], [x, 1908, -w], [x, y, -w], [x, y, w], [x, 1908, w], [x, 1902, 278]];
  const both = (list: P[]): P[] => [...list.map(([z, y]): P => [-z, y]).reverse(), ...list];
  const lid: P[] = [[-w, roof], [w, roof]];
  const wallRib = (x: number): THREE.BufferGeometry[] => [-1, 1].map((i) => box(x - 7, x + 7, 1910, roof - 2, i * (w - 7), i * (w - 1)));
  const [f, y] = [NOSE_JACK.foot, NOSE.pivot[1]];
  return join(
    {
      bay: [
        sheet(tops.map(([x, h]) => section(x, h))),
        across(x0, both([[0, 1746], [42, 1750], [91, 1768], [181, 1810], [246, 1854], [266, 1875], [270, 1890], [w, 1906]]), lid),
        across(x1, both([[0, 1746], [81, 1777], [119, 1790], [163, 1802], [189, 1812], [240, 1858], [265, 1880], [270, 1894], [w, 1906]]), lid),
        ...[4700, 5080, 5300, 5520, 5740, 5960, 6180, 6330].flatMap(wallRib),
        ...[5080, 5300, 5520, 5740, 5960, 6180, 6400].map((x) => box(x - 7, x + 7, roof - 8, roof - 1, -w + 8, w - 8)),
      ],
    },
    {
      gear: [-1, 1].flatMap((i) => [collar([NOSE.pivot[0], y, i * 268], [0, 0, 1], 26.5, 33, 24), box(NOSE.pivot[0] - 60, NOSE.pivot[0] + 60, y + 38, y + 62, i * 258, i * 282)]).concat([-1, 1].map((i) => bar(f, [f[0] - 4, roof - 14, 0], 24, 36, i * 34 - 7, i * 34 + 7))),
      steel: [rod([f[0], f[1], -46], [f[0], f[1], 46], 12, 12), box(f[0] - 60, f[0] + 60, roof - 9, roof - 2, -60, 60)],
      pressure: [wire([[5880, 2210, w - 2], [5880, 2212, w - 18], [5868, 2300, w - 20], [5850, 2400, w - 40], [5760, 2418, 150], [5700, 2414, 80], [5680, 2392, 52]], 6)],
      bolt: [wire([[5880, 2210, -w + 2], [5880, 2212, -w + 18], [5868, 2300, -w + 20], [5850, 2400, -w + 40], [5760, 2418, -150], [5690, 2414, -90], [5656, 2392, -56]], 6)],
      // To the bearing of the shaft, from where the leg's own wires go on.
      wire: [wire([[6330, 2300, -w], [6332, 2298, -w + 16], [6342, 2280, -w + 18], [6420, 2080, -w + 18], [6456, 1990, -w + 16], [NOSE.pivot[0], y + 32, -w + 16]], 6)],
    },
    fork('nose', [[-90, 0], [90, 0], [0, -w + 60], [0, w - 60]].map(([dx, z]): V3 => [locked('nose').p[0] + dx, roof - 4, z])),
  );
}
/** The wire of a landing light, up the inner face of the big door to its hinge; it is built with the door open. */
export const lampWire = (w: Side): Piece => ({ sleeve: [wire(flip(sign(w), [[4470, 1543, 1168], [4470, 1541, 1192], [4469, 1501, 1223], [4466, 1414, 1274], [4466, 1340, 1318], [4466, 1297, 1316], [4466, 1254, 1294], [4466, 1210, 1246], [4465, 1178, 1214], [4460, 1146, 1196]]), 4.5)] });
/** Looks of the legs and the bays, as the source paints them. */
export type GearLook = Extract<Look, 'gear' | 'bay'>;
