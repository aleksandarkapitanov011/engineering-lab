/**
 * The rear brake's hydraulics, from the pedal to the caliper.
 *
 * The pedal turns on its boss on the right footrest hanger; inside the hanger a crank on its shaft stands up
 * from the pivot, so that pressing the toe down swings the crank's end forward. There a clevis takes a short
 * pushrod (with its lock nut for the free play) forward through a ribbed rubber boot into the master cylinder,
 * which lies along the bike on the inside of the hanger, in the gap between the hanger and the swingarm, and is
 * bolted to the hanger by a flange. A remote reservoir (smoked plastic, black cap) above it feeds it through a
 * rubber hose with clips; from the banjo on its front end a braided stainless line with crimped steel ends rises
 * to the swingarm's pivot, runs back along the outside of the right arm in rubber-lined clips, and drops to the
 * banjo on the end of the caliper. The line meets the arm on the pivot's axis, the one point of the arm that does
 * not move as it swings, so the piece on the bike and the piece on the arm never part. Built in mm in the bike's frame (x forward, y up, z right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised, rubber, smoke } from './look';
import { PIVOT, armStations } from './swingarm';
import { RW, S } from './params';
import { hexNut } from './fasteners';

/* ------------------------------------------------------------------ layout */

/** The pedal's pivot (its axis runs across the bike) and how far it turns at full braking (rad). */
export const PEDAL_PIVOT = new THREE.Vector2(476, 388);
export const PEDAL_TRAVEL = 0.3;
/** The crank's pin, where the clevis sits (above the pivot: it swings forward as the toe goes down). */
export const MASTER_PIN = new THREE.Vector3(476, 409, 148);
/** Front end of the master cylinder (it lies along the bike). */
export const MASTER_TOP = new THREE.Vector3(562, 409, 146);
/** The reservoir: middle of its body. */
const RESERVOIR = new THREE.Vector3(505, 474, 146);
/** The line beside the arm: its centre this far outside the arm's outer face. */
const LINE_Z = 7;
/** Where the line meets the arm: on the pivot's axis, clear of the end of the pivot spindle. */
/** Where the model's old rear brake line now ends (mm), and the way it was heading. */
const OLD_WIRE_END = new THREE.Vector3(514.4, 537, 95.6);
const OLD_WIRE_DIR = new THREE.Vector3(-0.8, -0.58, -0.19).normalize();
const ON_AXIS = new THREE.Vector3(PIVOT.x, PIVOT.y, 146);
/**
 * There the two lines meet in a swivel union: its hex in the middle and a sleeve from it each way, one on the
 * bike and one on the arm, along JOINT_DIR (the way the line heads up from the pivot). Each line ends inside its
 * own sleeve, clear of the hex; as the arm swings (about 5° at most) its sleeve and line turn about the union's
 * middle and stay clear of the bike's half.
 */
const JOINT_DIR = new THREE.Vector3(-2, 9, 0).normalize();
const UNION = { hex: 1.5, lineEnd: 3, sleeveIn: 2.4, sleeveOut: 10, r: 5.3 };
const onJoint = (s: number): THREE.Vector3 => ON_AXIS.clone().addScaledVector(JOINT_DIR, s);

/** An open sleeve (no ends) of radius r from `a` to `b`. */
function openSleeve(r: number, a: THREE.Vector3, b: THREE.Vector3): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 20, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const c = a.clone().add(b).multiplyScalar(0.5);
  return g.translate(c.x, c.y, c.z);
}

const AXIS = MASTER_TOP.clone().sub(MASTER_PIN);
const BORE_LEN = AXIS.length();
const U = AXIS.clone().normalize();
/** From the pin to the rod's end in the piston, where it tilts as the pin swings (mm). */
const ROD_LEN = BORE_LEN - 42;

/** Box that is the pedal in the model (its own piece among the rearsets' metal), in mm. */
const PEDAL_BOX = { x: [440, 560], y: [325, 410], z: [160, 215] };

/** How far the pin rises along the cylinder's axis at full braking (mm): the pushrod's stroke. */
export function pushrodStroke(k: number): number {
  const r = new THREE.Vector2(MASTER_PIN.x - PEDAL_PIVOT.x, MASTER_PIN.y - PEDAL_PIVOT.y);
  const a = -PEDAL_TRAVEL * k;
  const moved = r.clone().rotateAround(new THREE.Vector2(), a).sub(r);
  return moved.x * U.x + moved.y * U.y;
}

/* ------------------------------------------------------------------ materials */

let braidTex: THREE.Texture | null = null;
/** Woven stainless wire over the hose: two sets of strands crossing, one tile. */
function braidTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!braidTex) {
    const n = 64;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1e2226';
    g.fillRect(0, 0, n, n);
    for (const dir of [1, -1]) {
      for (let i = -n; i < 2 * n; i += 8) {
        const grad = g.createLinearGradient(i, 0, i + 6, 0);
        grad.addColorStop(0, '#6f767e');
        grad.addColorStop(0.5, '#e8ecef');
        grad.addColorStop(1, '#7c838b');
        g.strokeStyle = grad;
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(i, dir > 0 ? 0 : n);
        g.lineTo(i + n, dir > 0 ? n : 0);
        g.stroke();
      }
    }
    braidTex = new THREE.CanvasTexture(c);
    braidTex.colorSpace = THREE.SRGBColorSpace;
    braidTex.wrapS = braidTex.wrapT = THREE.RepeatWrapping;
    braidTex.anisotropy = 8;
  }
  return braidTex;
}

/** Braided line: the weave repeats every 9 mm along it, three times round. */
function braided(k: MaterialKit, length: number): THREE.Material {
  // A kit that hands out one material for all (the see-through views) keeps it.
  if (k.steel() === k.steel()) return k.steel();
  const tex = braidTexture();
  if (!tex) return k.steel();
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(length / 9, 3);
  return new THREE.MeshStandardMaterial({ name: 'brake_line', map: t, metalness: 0.85, roughness: 0.38 });
}

/* ------------------------------------------------------------------ geometry helpers */

export function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...Array.from(g.attributes.position.array as ArrayLike<number>));
    nrm.push(...Array.from(g.attributes.normal.array as ArrayLike<number>));
    const u = g.attributes.uv;
    for (let i = 0; i < g.attributes.position.count; i++) uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

/** A cylinder of radius r from `a` to `b`. */
export function between(r: number, a: THREE.Vector3, b: THREE.Vector3, seg = 20): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const c = a.clone().add(b).multiplyScalar(0.5);
  return g.translate(c.x, c.y, c.z);
}

/** A hex (nut or bolt head) of radius r, thickness t, on the axis `dir` at `c`. */
export function hexAt(r: number, t: number, c: THREE.Vector3, dir: THREE.Vector3): THREE.BufferGeometry {
  return hexNut(r, t)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()))
    .translate(c.x, c.y, c.z);
}

interface Line {
  tube: THREE.BufferGeometry;
  length: number;
  ends: THREE.BufferGeometry[];
}

/**
 * A hose along a smooth curve through `pts`, radius r, with a crimped ferrule at each end unless left out
 * (`ferrules` false at an end that runs on into another piece).
 */
export function hoseAlong(pts: THREE.Vector3[], r: number, ferrules: [boolean, boolean] = [true, true]): Line {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const length = curve.getLength();
  const tube = new THREE.TubeGeometry(curve, Math.max(24, Math.round(length / 4)), r, 14);
  const ends: THREE.BufferGeometry[] = [];
  for (const [i, t] of [
    [0, 0],
    [1, 1],
  ] as const) {
    if (!ferrules[i]) continue;
    const p = curve.getPointAt(t);
    const d = curve.getTangentAt(t).multiplyScalar(t === 0 ? 1 : -1);
    ends.push(between(r + 1.6, p, p.clone().addScaledVector(d, 15), 18));
    ends.push(between(r + 2.1, p.clone().addScaledVector(d, 3), p.clone().addScaledVector(d, 7), 18)); // crimp ring
  }
  return { tube, length, ends };
}

/** A banjo: the ring round its hollow bolt at `c` (bolt along `axis`), the bolt's head and its copper washers. */
function banjo(c: THREE.Vector3, axis: THREE.Vector3): { steel: THREE.BufferGeometry[]; copper: THREE.BufferGeometry[] } {
  const a = axis.clone().normalize();
  return {
    steel: [between(7, c.clone().addScaledVector(a, -4.5), c.clone().addScaledVector(a, 4.5), 20), hexAt(6, 4.5, c.clone().addScaledVector(a, 8.5), a)],
    copper: [
      between(7.4, c.clone().addScaledVector(a, -6), c.clone().addScaledVector(a, -4.5), 20),
      between(7.4, c.clone().addScaledVector(a, 4.5), c.clone().addScaledVector(a, 6), 20),
    ],
  };
}

const copperMat = (k: MaterialKit): THREE.Material => anodised(k, '#c06a3a');

/* ------------------------------------------------------------------ the parts */

/**
 * On the bike (the 'exhaust' part carries it, as it carried the model's own cylinder): the master cylinder
 * with its pushrod, the reservoir and its hose, and the line from the cylinder to the swingarm's pivot.
 */
export function rearMaster(k: MaterialKit): THREE.Group {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), U);
  const on = (g: THREE.BufferGeometry, s0: number, s1: number): THREE.BufferGeometry => {
    const c = MASTER_PIN.clone().addScaledVector(U, (s0 + s1) / 2);
    return g.applyQuaternion(q).translate(c.x, c.y, c.z);
  };
  const cyl = (r: number, s0: number, s1: number, seg = 24): THREE.BufferGeometry => on(new THREE.CylinderGeometry(r, r, s1 - s0, seg), s0, s1);
  const len = BORE_LEN;
  const bodyTop = len - 6;
  // Body, collar at the boot end, a cap on top; the lug bolted to the hanger.
  const bore = ROD_LEN; // where the body starts
  const body = [cyl(10.5, bore, bodyTop), cyl(12, bore, bore + 6), cyl(9, bodyTop, len, 20)];
  // Flange against the hanger (a web from the body, a plate on the hanger's inner face) and its two bolts.
  const lugAt = MASTER_PIN.clone().addScaledVector(U, len - 20);
  body.push(new THREE.BoxGeometry(30, 12, 8).translate(lugAt.x, lugAt.y, 154));
  body.push(new THREE.BoxGeometry(34, 36, 4).translate(lugAt.x, lugAt.y, 160));
  const bolts = [-1, 1].map((sg) => hexAt(5, 4, new THREE.Vector3(lugAt.x + sg * 9, lugAt.y + sg * 13, 156), new THREE.Vector3(0, 0, 1)));
  // Boot between the rod and the collar.
  // Its ends 0.8 mm round the rod, which tilts a little in them as the pin swings.
  const ribs: THREE.Vector2[] = [new THREE.Vector2(4.3, 0)];
  for (let i = 0; i <= 8; i++) ribs.push(new THREE.Vector2(i % 2 ? 9 : 6.5, 1 + (16 * i) / 8));
  ribs.push(new THREE.Vector2(4.3, 18));
  const boot = on(new THREE.LatheGeometry(ribs, 24).translate(0, -9, 0), bore - 18, bore);
  // The pushrod, lock nut and clevis: their own group, pushed up the bore when braking (setMasterRod). The
  // clevis is a fork: two cheeks either side of the crank's eye, the pin through holes in both, and the
  // block joining them that the rod screws into.
  // The lock nut stays out of the boot at full stroke.
  const rodParts = [cyl(3.5, 14, bore, 16), on(hexNut(6, 4), 15.5, 19.5), ...clevis()];
  // Banjo on top of the front end: bolt upright, the line leaving forwards.
  const top = MASTER_PIN.clone().addScaledVector(U, len - 7).add(new THREE.Vector3(0, 15, 0));
  const bj = banjo(top, new THREE.Vector3(0, 1, 0));
  // Inlet from the reservoir: an elbow on top of the body.
  const inlet = MASTER_PIN.clone().addScaledVector(U, len - 32).add(new THREE.Vector3(0, 9, 0));
  const elbowOut = inlet.clone().add(new THREE.Vector3(-8, 16, 0));
  const elbow = [between(4.5, inlet, inlet.clone().add(new THREE.Vector3(0, 9, 0)), 14), between(4.2, inlet.clone().add(new THREE.Vector3(0, 9, 0)), elbowOut, 14)];
  // Reservoir: smoked body, black cap with its screws, a tab to the hanger, the outlet below.
  const R = RESERVOIR;
  const pot = [between(14, R.clone().add(new THREE.Vector3(0, -19, 0)), R.clone().add(new THREE.Vector3(0, 19, 0)), 28)];
  const cap = [between(15.5, R.clone().add(new THREE.Vector3(0, 19, 0)), R.clone().add(new THREE.Vector3(0, 26, 0)), 28)];
  const potOut = R.clone().add(new THREE.Vector3(0, -19, 0));
  cap.push(between(4.2, potOut, potOut.clone().add(new THREE.Vector3(0, -9, 0)), 14));
  const tab = [new THREE.BoxGeometry(18, 22, 5).translate(R.x, R.y - 6, 162.5), new THREE.BoxGeometry(14, 10, 8).translate(R.x, R.y - 6, 157)];
  const feed = hoseAlong(
    feedPts(potOut, elbowOut),
    4,
    [false, false],
  );
  const clips = [0.12, 0.88].map((t) => {
    const c = new THREE.CatmullRomCurve3(feedPts(potOut, elbowOut), false, 'centripetal');
    const p = c.getPointAt(t);
    const d = c.getTangentAt(t);
    return between(5.6, p.clone().addScaledVector(d, -2.5), p.clone().addScaledVector(d, 2.5), 16);
  });
  // The line: forward out of the banjo, sweeping up in one arc into the union on the pivot's axis (the arm's
  // line carries on from it round and back along the arm).
  const line = hoseAlong(
    [
      top.clone().add(new THREE.Vector3(7, 0, 0)),
      top.clone().add(new THREE.Vector3(17, 1, 0)),
      onJoint(-UNION.sleeveOut - 4),
      onJoint(-UNION.sleeveOut),
      onJoint(-UNION.lineEnd),
    ],
    3.8,
    [true, false],
  );
  const union = [hexAt(6.5, 2 * UNION.hex, ON_AXIS, JOINT_DIR), openSleeve(UNION.r, onJoint(-UNION.sleeveOut), onJoint(-UNION.hex - 0.05))];

  // Brake light switch: the banjo's hollow bolt is a pressure switch; its wire is the model's old line from the
  // front, carried on round and down onto it (a sleeve over the joint).
  const up = new THREE.Vector3(0, 1, 0);
  const at = (h: number): THREE.Vector3 => top.clone().addScaledVector(up, h);
  const switchSteel = [hexAt(5, 3, at(12), up)]; // on the banjo bolt's head
  const switchBody = [between(5, at(13.5), at(18), 20)];
  // A right-angled plug: the wire leaves it outwards, clear of the brake line that runs back just above.
  const out = new THREE.Vector3(0, 0, 1);
  const plugAt = at(19.5);
  const switchBoot = [between(4.4, at(18), at(21), 16), between(3.8, plugAt, plugAt.clone().addScaledVector(out, 8), 16)];
  const J = OLD_WIRE_END.clone();
  const jd = OLD_WIRE_DIR.clone();
  const wire = hoseAlong(
    [
      J,
      J.clone().addScaledVector(jd, 10),
      new THREE.Vector3(504, 518, 104),
      new THREE.Vector3(519, 502, 128),
      new THREE.Vector3(537, 482, 150),
      plugAt.clone().add(new THREE.Vector3(-4, 16, 11)),
      plugAt.clone().add(new THREE.Vector3(-1, 2, 11)),
      plugAt.clone().addScaledVector(out, 6),
    ],
    3.45,
    [false, false],
  );
  // Open-ended, so the old wire and the new one run on into it instead of through its ends.
  const sleeve = [openSleeve(4.4, J.clone().addScaledVector(jd, -3), J.clone().addScaledVector(jd, 7))];

  const g = new THREE.Group();
  g.name = 'rear-master';
  const add = (parent: THREE.Object3D, name: string, list: THREE.BufferGeometry[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `rear-master:${name}`;
    parent.add(m);
  };
  add(g, 'body', body, anodised(k, '#b8954f'));
  add(g, 'tab', tab, anodised(k, '#17181b'));
  add(g, 'steel', [...bolts, ...elbow, ...bj.steel, ...line.ends, ...union], k.chrome());
  add(g, 'copper', bj.copper, copperMat(k));
  add(g, 'boot', [boot], rubber(k));
  add(g, 'reservoir', pot, smoke(k));
  add(g, 'cap', [...cap, ...clips], rubber(k));
  add(g, 'feed', [feed.tube], rubber(k));
  add(g, 'switch', [...switchSteel], k.chrome());
  add(g, 'switch-body', [...switchBody], anodised(k, '#17181b'));
  add(g, 'wire', [wire.tube, ...switchBoot, ...sleeve], rubber(k));
  add(g, 'line', [line.tube], braided(k, line.length));
  const rod = new THREE.Group();
  rod.name = 'rear-master-rod';
  add(rod, 'rod', rodParts, k.chrome());
  g.add(rod);
  g.scale.setScalar(S);
  return g;
}

/** Clevis cheeks: how far each one's inner face stands off the cylinder's axis, and how thick it is (mm). */
const CHEEK_IN = 4.2;
const CHEEK_T = 3.5;
/** The crank's eye between the cheeks: its half-thickness (mm), 0.7 mm clear of each. */
const EYE_HALF = 3.5;

/**
 * The clevis, about the pin (mm, in the bike's frame): two cheeks, rounded round the pin, out to the block that
 * joins them 5 mm past the crank's eye. The pin's holes leave 0.4 mm round it, as the cheeks lie square to the
 * cylinder, which leans 1.3° off the pin.
 */
function clevis(): THREE.BufferGeometry[] {
  const cheek = new THREE.Shape();
  cheek.moveTo(0, -7);
  cheek.lineTo(11, -7);
  cheek.lineTo(11, 7);
  cheek.lineTo(0, 7);
  cheek.absarc(0, 0, 7, Math.PI / 2, (3 * Math.PI) / 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 3.4, 0, Math.PI * 2, true);
  cheek.holes.push(hole);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), U);
  const place = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.applyQuaternion(turn).translate(MASTER_PIN.x, MASTER_PIN.y, MASTER_PIN.z);
  const out: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(cheek, { depth: CHEEK_T, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, sg > 0 ? CHEEK_IN : -CHEEK_IN - CHEEK_T);
    out.push(place(g));
  }
  out.push(place(new THREE.BoxGeometry(4.5, 14, 2 * (CHEEK_IN + CHEEK_T)).translate(13.25, 0, 0)));
  return out;
}

/** The reservoir's hose: down from the pot, round to the elbow on the cylinder. */
function feedPts(potOut: THREE.Vector3, elbowOut: THREE.Vector3): THREE.Vector3[] {
  const a = potOut.clone().add(new THREE.Vector3(0, -9, 0));
  return [a, a.clone().add(new THREE.Vector3(1, -5, 0)), elbowOut.clone().add(new THREE.Vector3(-7, 5, 0)), elbowOut];
}

/** z of the line's centre beside the right arm at station i (just outside its outer face). */
function armOuterZ(i: number): number {
  const s = armStations(1)[i];
  return s.z + s.w / 2 + LINE_Z;
}

/** The line's centre beside the right arm at station i. */
function alongArm(i: number): THREE.Vector3 {
  const s = armStations(1)[i];
  return new THREE.Vector3(s.x, s.y, armOuterZ(i));
}

/** On the swingarm (the rear brake part carries it): the line from the pivot's axis to the caliper's banjo. */
export function rearLineArm(k: MaterialKit): THREE.Group {
  // From the pivot's axis (past the spindle's end) back along the arm's outer face, at its middle.
  // Out of the arm's half of the union on the pivot's axis, then round and back.
  const pts: THREE.Vector3[] = [
    onJoint(UNION.lineEnd),
    onJoint(UNION.sleeveOut),
    onJoint(UNION.sleeveOut + 3).add(new THREE.Vector3(-6, 0, -0.5)),
    ON_AXIS.clone().add(new THREE.Vector3(-28, 12, -2)),
  ];
  for (let i = 38; i >= 10; i -= 2) pts.push(alongArm(i));
  // Then down off the arm to the banjo on the caliper's front end.
  const ang = THREE.MathUtils.degToRad(-40);
  const radial = new THREE.Vector2(Math.cos(ang), Math.sin(ang));
  const tangent = new THREE.Vector2(-radial.y, radial.x);
  const cc = new THREE.Vector2(RW.x + 86 * radial.x, RW.y + 86 * radial.y);
  const eye = new THREE.Vector3(cc.x + tangent.x * 37, cc.y + tangent.y * 37, 140);
  const last = pts[pts.length - 1];
  pts.push(new THREE.Vector3(last.x - 3, last.y - 28, last.z + 2));
  pts.push(new THREE.Vector3(eye.x + 5, eye.y - 8, last.z - 6));
  pts.push(new THREE.Vector3(eye.x + 1, eye.y, eye.z + 20));
  pts.push(eye.clone().add(new THREE.Vector3(0, 0, 9)));
  const line = hoseAlong(pts, 3.8, [false, true]);
  const bj = banjo(eye, new THREE.Vector3(-tangent.x, -tangent.y, 0));
  // P-clips holding it to the arm.
  const CLIPS = [36, 30, 18, 13];
  const clipAt = CLIPS.map((i) => {
    const p = alongArm(i);
    return new THREE.BoxGeometry(10, 12, 2).translate(p.x, p.y, p.z - 5.5);
  });
  const clipRing = CLIPS.map((i) => {
    const p = alongArm(i);
    return new THREE.TorusGeometry(5, 1.2, 8, 20).rotateY(Math.PI / 2).translate(p.x, p.y, p.z);
  });
  const g = new THREE.Group();
  g.name = 'rear-line';
  const mk = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `rear-line:${name}`;
    return m;
  };
  g.add(
    mk('line', [line.tube], braided(k, line.length)),
    mk('steel', [...line.ends, ...bj.steel, ...clipRing, openSleeve(UNION.r, onJoint(UNION.sleeveIn), onJoint(UNION.sleeveOut))], k.chrome()),
    mk('copper', bj.copper, copperMat(k)),
    mk('clips', clipAt, rubber(k)),
  );
  g.scale.setScalar(S);
  return g;
}

/**
 * The pedal, out of the model's rearsets (its own piece among their metal), on a group turning about its
 * pivot, with the shaft through the hanger and the crank inside it that works the pushrod.
 */
/**
 * Takes the pieces of the part's heavy_mattle meshes that lie wholly in `box` (mm) out into a group of their own,
 * named `name`, that turns about the z axis through `at`: a pedal or lever of the model's rearsets.
 */
export function takeOut(part: THREE.Object3D, box: { x: number[]; y: number[]; z: number[] }, at: THREE.Vector2, name: string): THREE.Group {
  const meshes: THREE.Mesh[] = [];
  part.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name.endsWith(':heavy_mattle')) meshes.push(o as THREE.Mesh);
  });
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(at.x * S, at.y * S, 0);
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const index = geo.index;
    if (!index) continue;
    const pos = geo.attributes.position;
    // Pieces joined by shared corners (welded by position).
    const key = new Map<string, number>();
    const id: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const kk = `${Math.round(pos.getX(i) * 1e3)},${Math.round(pos.getY(i) * 1e3)},${Math.round(pos.getZ(i) * 1e3)}`;
      if (!key.has(kk)) key.set(kk, key.size);
      id.push(key.get(kk)!);
    }
    const parent = [...Array(key.size).keys()];
    const find = (a: number): number => {
      while (parent[a] !== a) a = parent[a] = parent[parent[a]];
      return a;
    };
    const a = index.array;
    for (let i = 0; i < a.length; i += 3) {
      const r = find(id[a[i]]);
      parent[find(id[a[i + 1]])] = r;
      parent[find(id[a[i + 2]])] = r;
    }
    const bounds = new Map<number, THREE.Box3>();
    for (let i = 0; i < pos.count; i++) {
      const r = find(id[i]);
      if (!bounds.has(r)) bounds.set(r, new THREE.Box3());
      bounds.get(r)!.expandByPoint(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).multiplyScalar(1 / S));
    }
    const isPedal = (r: number): boolean => {
      const b = bounds.get(r)!;
      return (
        b.min.x > box.x[0] && b.max.x < box.x[1] && b.min.y > box.y[0] && b.max.y < box.y[1] && b.min.z > box.z[0] && b.max.z < box.z[1]
      );
    };
    const keep: number[] = [];
    const pedal: number[] = [];
    for (let i = 0; i < a.length; i += 3) (isPedal(find(id[a[i]])) ? pedal : keep).push(a[i], a[i + 1], a[i + 2]);
    if (!pedal.length) continue;
    // The model's geometry is shared: the part gets its own copy without the pedal.
    const rest = geo.clone();
    rest.setIndex(keep);
    rest.userData = { ...geo.userData, keep: false };
    mesh.geometry = rest;
    const own = geo.clone();
    own.setIndex(pedal);
    own.userData = { ...geo.userData, keep: false };
    own.translate(-at.x * S, -at.y * S, 0);
    const m = new THREE.Mesh(own, mesh.material);
    m.name = mesh.name;
    pivot.add(m);
  }
  part.add(pivot);
  return pivot;
}

export function splitPedal(part: THREE.Object3D, k: MaterialKit): void {
  const pivot = takeOut(part, PEDAL_BOX, PEDAL_PIVOT, 'brake-pedal');
  // Shaft through the hanger and the crank back to the pin, in the pedal's frame (mm, about the pivot).
  const p = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x - PEDAL_PIVOT.x, y - PEDAL_PIVOT.y, z);
  const shaft = between(7, p(PEDAL_PIVOT.x, PEDAL_PIVOT.y, MASTER_PIN.z - 7), p(PEDAL_PIVOT.x, PEDAL_PIVOT.y, 172), 20);
  // The crank: a flat arm from the shaft up to its eye round the pin, between the clevis's cheeks. Round the
  // shaft it is no wider than the shaft, which turns in the hanger's boss: the arm leaves the shaft only above
  // the boss.
  const arm = new THREE.Shape();
  const up = MASTER_PIN.y - PEDAL_PIVOT.y;
  const w = 6;
  const hub = 7;
  const a0 = Math.asin(Math.sqrt(hub * hub - w * w) / hub);
  arm.moveTo(-w, hub * Math.sin(a0));
  arm.lineTo(-w, up);
  arm.absarc(0, up, w, Math.PI, 0, true);
  arm.lineTo(w, hub * Math.sin(a0));
  arm.absarc(0, 0, hub, a0, Math.PI - a0, true);
  const crank = new THREE.ExtrudeGeometry(arm, { depth: 2 * EYE_HALF, bevelEnabled: false, curveSegments: 16 }).translate(
    MASTER_PIN.x - PEDAL_PIVOT.x,
    0,
    MASTER_PIN.z - EYE_HALF,
  );
  const pin = between(3, p(MASTER_PIN.x, MASTER_PIN.y, MASTER_PIN.z - 9), p(MASTER_PIN.x, MASTER_PIN.y, MASTER_PIN.z + 12), 12);
  const crankMesh = new THREE.Mesh(mergeAll([shaft, crank]).scale(S, S, S), anodised(k, '#17181b'));
  crankMesh.name = 'brake-pedal:crank';
  const pinMesh = new THREE.Mesh(pin.scale(S, S, S), k.chrome());
  pinMesh.name = 'brake-pedal:pin';
  pivot.add(crankMesh, pinMesh);
}

/** Pedal pressed by k (0 … 1). */
export function setPedal(part: THREE.Object3D | undefined, k: number): void {
  const p = part?.getObjectByName('brake-pedal');
  if (p) p.rotation.z = -PEDAL_TRAVEL * k;
}

/**
 * Pushrod pushed up the bore with the pedal. Its clevis stays on the crank's pin, which swings on an arc (forward
 * and a little down), so the rod both slides up the bore and tilts about its end in the piston.
 */
export function setMasterRod(part: THREE.Object3D | undefined, k: number): void {
  const r = part?.getObjectByName('rear-master-rod');
  if (!r) return;
  const arm = new THREE.Vector2(MASTER_PIN.x - PEDAL_PIVOT.x, MASTER_PIN.y - PEDAL_PIVOT.y);
  const m2 = arm.clone().rotateAround(new THREE.Vector2(), -PEDAL_TRAVEL * k).sub(arm);
  const moved = new THREE.Vector3(m2.x, m2.y, 0);
  const pin = MASTER_PIN.clone().add(moved);
  // The rod's end stays on the axis, ROD_LEN from the pin.
  const um = U.dot(moved);
  const t = um + Math.sqrt(um * um - moved.lengthSq() + ROD_LEN * ROD_LEN);
  const end = MASTER_PIN.clone().addScaledVector(U, t);
  const q = new THREE.Quaternion().setFromUnitVectors(U, end.sub(pin).normalize());
  r.quaternion.copy(q);
  r.position.copy(pin).sub(MASTER_PIN.clone().applyQuaternion(q));
}
