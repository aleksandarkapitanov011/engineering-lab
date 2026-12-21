/**
 * Final drive: 520 roller chain round a 15-tooth front sprocket (gearbox output shaft) and a 41-tooth rear
 * sprocket (rear wheel). The chain links run round their path with the rear wheel; the rollers sit in the
 * seats of both sprockets because the sprockets' effective radius makes one tooth = one pitch of chain.
 * Built in mm (rear sprocket: rear wheel frame; front sprocket: output shaft frame) and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { CS, RW, S, Z_F, Z_R } from './params';
import { SPROCKET_R, boltAngle, windowAngle } from './sprocketData';
import { flangeHex, hexNut, place, threadEnd, washer } from './fasteners';

export const PITCH = 15.875; // chain 520 (5/8″)
/** Across the bike, the plane of the chain (left side): just outside the tyre and the wheel hub, inside the
 *  rear end of the left swingarm arm (the arm passes through the chain loop, between the two runs) and close
 *  to the engine case, where the front sprocket sits on the output shaft. */
export const CHAIN_Z = -140;
const ROLLER_R = 5.1;
/** Effective sprocket radii: circumference = z · pitch, so chain and teeth stay in step. */
const RF = (Z_F * PITCH) / (2 * Math.PI);
const RR = (Z_R * PITCH) / (2 * Math.PI);

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const zCyl = (r: number, z0: number, z1: number, seg = 24, x = 0, y = 0): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const scaledGroup = (...children: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(...children);
  return g;
};
const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);

/**
 * Sag of the slack (lower) run in its middle, mm. The front sprocket pulls the upper run tight; the lower run
 * hangs a little, as the manual asks (25–35 mm of free play measured up and down).
 */
export const SAG = 16;

/**
 * The loop round the rear sprocket (centre 0, 0) and the front one (centre fx, fy), counter-clockwise seen from
 * +z: its four stretches (lower run, front arc, upper run, rear arc) and the place a distance along it.
 */
function loop(fx: number, fy: number) {
  const d = Math.hypot(fx, fy);
  const phi = Math.atan2(fy, fx);
  const b = Math.acos((RR - RF) / d);
  const st = Math.sqrt(d * d - (RR - RF) ** 2);
  const pr = (a: number, r: number, cx = 0, cy = 0): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const lowR = pr(phi - b, RR);
  const lowF = pr(phi - b, RF, fx, fy);
  const upF = pr(phi + b, RF, fx, fy);
  const upR = pr(phi + b, RR);
  // The slack run: a gentle hang (sin² across the span, so it leaves both sprockets along their tangent),
  // measured along its length so the links keep their pitch while they run through the dip.
  const nx = Math.cos(phi - b);
  const ny = Math.sin(phi - b); // outward normal of the lower run (down and slightly back)
  const lowAt = (t: number): [number, number] => {
    const h = SAG * Math.sin(Math.PI * t) ** 2;
    return [lowR[0] + (lowF[0] - lowR[0]) * t + nx * h, lowR[1] + (lowF[1] - lowR[1]) * t + ny * h];
  };
  const SAMPLES = 96;
  const cum = [0];
  for (let i = 1, prev = lowAt(0); i <= SAMPLES; i++) {
    const p = lowAt(i / SAMPLES);
    cum.push(cum[i - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1]));
    prev = p;
  }
  const lowLen = cum[SAMPLES];
  const lowAtS = (s: number): [number, number] => {
    let lo = 0;
    let hi = SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    return lowAt((lo + (s - cum[lo]) / (cum[hi] - cum[lo])) / SAMPLES);
  };
  const lens = [lowLen, RF * 2 * b, st, RR * (2 * Math.PI - 2 * b)];
  const L = lens.reduce((a, c) => a + c, 0);
  const at = (s0: number): [number, number] => {
    let s = ((s0 % L) + L) % L;
    if (s < lens[0]) return lowAtS(s);
    s -= lens[0];
    if (s < lens[1]) return pr(phi - b + s / RF, RF, fx, fy);
    s -= lens[1];
    if (s < lens[2]) {
      const t = s / lens[2];
      return [upF[0] + (upR[0] - upF[0]) * t, upF[1] + (upR[1] - upF[1]) * t];
    }
    s -= lens[2];
    return pr(phi + b + s / RR, RR);
  };
  return { lens, L, at, lowAt, phi, b, upF, upR };
}

/** Chain path round the rear (centre 0, 0) and the front sprocket, counter-clockwise seen from +z. */
function makePath() {
  const fx = CS.x - RW.x;
  const fy = CS.y - RW.y;
  const { lens, L, at, lowAt, phi, b, upF, upR } = loop(fx, fy);
  // A whole, even number of links. The loop is not a whole number of pitches (1768.5 mm, 111.4 pitches), so
  // a link's place along it is counted in links, λ: round the sprockets a link takes a full PITCH, as their
  // teeth do, and along the two runs a little less, `run` (0.8 % short: the runs take up the odd fraction).
  // (Spread evenly, the rollers drifted up to a millimetre off the seats across a wrap, into the teeth.)
  const links = 2 * Math.round(L / PITCH / 2);
  const pitch = L / links;
  const arcs = (lens[1] + lens[3]) / PITCH;
  const run = (lens[0] + lens[2]) / (links - arcs);
  const spans = [lens[0] / run, lens[1] / PITCH, lens[2] / run, lens[3] / PITCH];
  const steps = [run, PITCH, run, PITCH];
  /** Distance along the loop (mm) of the place λ links round it. */
  const along = (l0: number): number => {
    let l = ((l0 % links) + links) % links;
    let s = 0;
    for (let k = 0; k < 4; k++) {
      if (l < spans[k] || k === 3) return s + Math.min(l, spans[k]) * steps[k];
      l -= spans[k];
      s += lens[k];
    }
    return s;
  };
  // Seat angles so that, at angle 0, the rollers round each sprocket sit in its seats (the first roller on
  // each arc is at the next whole λ past the arc's start).
  const l3 = spans[0] + spans[1] + spans[2];
  const phaseR = phi + b + ((Math.ceil(l3) - l3) * PITCH) / RR;
  const phaseF = phi - b + ((Math.ceil(spans[0]) - spans[0]) * PITCH) / RF;
  return { at, along, lowAt, L, links, pitch, phaseR, phaseF, phi, b, front: [fx, fy] as [number, number], upF, upR, spans };
}
export const PATH = makePath();
export const LINKS = PATH.links;

/** Sprocket outline: roller seats on the pitch circle, teeth with rounded flanks in between. */
function sprocketShape(z: number, r: number, phase: number): THREE.Shape {
  const tip = r + 0.36 * PITCH;
  // The seat is a little wider than the roller: the roller leaving for the upper run lifts off it at the
  // seat's edge, more so as the swingarm swings up (the run then climbs more steeply to the front sprocket).
  const seat = ROLLER_R + 0.45;
  const s = new THREE.Shape();
  let first = true;
  const pt = (x: number, y: number): void => {
    if (first) {
      s.moveTo(x, y);
      first = false;
    } else s.lineTo(x, y);
  };
  for (let k = 0; k < z; k++) {
    const a = phase + (k / z) * Math.PI * 2;
    const cx = r * Math.cos(a);
    const cy = r * Math.sin(a);
    // Seat: the half of the roller towards the centre, up to just under the pitch circle on either side.
    for (let j = 0; j <= 10; j++) {
      const ps = a - Math.PI / 2 - 0.1 - (j / 10) * (Math.PI - 0.2);
      pt(cx + seat * Math.cos(ps), cy + seat * Math.sin(ps));
    }
    // Flank opening out from the seat to a narrow tip halfway to the next seat (f in half tooth spaces): at
    // least 6.3 mm from the roller's centre line at 0.2 PITCH over the pitch circle, and slim above it, so that
    // the rollers coming onto the sprocket and leaving it, which ride up over their seats along the straight
    // runs (up to 5 mm on the small front one), clear the teeth. (The flank used to start inside the roller.)
    const am = a + Math.PI / z;
    const half = Math.PI / z;
    const f0 = Math.max(0.78, (6.3 / (r + 0.2 * PITCH)) * (z / Math.PI));
    for (const [f, rr] of [
      [f0, r + 0.2 * PITCH],
      [0.86, tip - 1.4],
      [0.93, tip],
      [1.07, tip],
      [1.14, tip - 1.4],
      [2 - f0, r + 0.2 * PITCH],
    ] as [number, number][]) {
      const aa = am + (f - 1) * half;
      pt(rr * Math.cos(aa), rr * Math.sin(aa));
    }
  }
  s.closePath();
  return s;
}

const circle = (r: number, x = 0, y = 0, n = 24): THREE.Path => {
  const p = new THREE.Path();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (i === 0) p.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    else p.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  return p;
};

/** Front sprocket on the gearbox output shaft (its own frame). */
export function frontSprocket(k: MaterialKit): THREE.Group {
  const s = sprocketShape(Z_F, RF, PATH.phaseF);
  s.holes.push(circle(13, 0, 0, 6)); // splined bore, drawn as a hexagon
  const teeth = extrudeCentered(s, 7.6, { bevel: 0.5, curveSegments: 4 }).translate(0, 0, CHAIN_Z);
  const hub = zCyl(19, CHAIN_Z - 9, CHAIN_Z + 9, 32);
  // Lock washer, the nut (chamfered both sides) and the threaded end of the shaft standing out of it.
  const out = new THREE.Vector3(0, 0, -1);
  const nut = mergeAll([
    place(washer(20.5, 34, 1), new THREE.Vector3(0, 0, CHAIN_Z - 9), out),
    hexNut(12.5, 7).rotateX(Math.PI / 2).translate(0, 0, CHAIN_Z - 13.5),
    place(threadEnd(20, 2.6, 1.5), new THREE.Vector3(0, 0, CHAIN_Z - 17), out),
  ]);
  const shaft = zCyl(12, CHAIN_Z - 10, -70, 20); // out of the engine case (its face is at z -71 … -79)
  return scaledGroup(mesh(teeth, k.darkSteel()), mesh(hub, k.steel()), mesh(nut, k.chrome()), mesh(shaft, k.bearingSteel()));
}

/** Outline of the rear sprocket's teeth (rear wheel frame, mm), as the 3D plate is cut: for its stress analysis. */
export function rearSprocketOutline(): [number, number][] {
  return sprocketShape(Z_R, RR, PATH.phaseR)
    .getPoints()
    .map((p) => [p.x, p.y] as [number, number]);
}

/** Pitch radius of the rear sprocket as the model draws it, and the angle of its first roller seat (rad). */
export const REAR_SEATS = { r: RR, phase: PATH.phaseR, seat: ROLLER_R + 0.45 };

/** Rear sprocket on the rear hub (rear wheel frame): lightened aluminium with its carrier bolts. */
export function rearSprocket(k: MaterialKit): THREE.Group {
  const s = sprocketShape(Z_R, RR, PATH.phaseR);
  s.holes.push(circle(SPROCKET_R.bore / 2, 0, 0, 40));
  for (let i = 0; i < SPROCKET_R.windows; i++) {
    const a = windowAngle(i);
    // Rounded-triangle windows between the arms.
    const w = new THREE.Path();
    const n = 14;
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const ang = a - SPROCKET_R.winHalf + 2 * SPROCKET_R.winHalf * t;
      const rr = SPROCKET_R.winIn + (SPROCKET_R.winOut - SPROCKET_R.winIn) * Math.sin(Math.PI * t) ** 0.6;
      const x = rr * Math.cos(ang);
      const y = rr * Math.sin(ang);
      if (j === 0) w.moveTo(x, y);
      else w.lineTo(x, y);
    }
    w.closePath();
    s.holes.push(w);
  }
  const plate = extrudeCentered(s, SPROCKET_R.b, { bevel: 0.5, curveSegments: 4 }).translate(0, 0, CHAIN_Z);
  const bolts: THREE.BufferGeometry[] = [];
  // Six M8 nuts on the arms between the windows (drawings/sprocket.ts: SPROCKET_R).
  for (let i = 0; i < SPROCKET_R.bolts; i++) {
    const a = boltAngle(i);
    // Flange nut on the face of the sprocket, the stud's thread standing out of it: all of it 1 mm short of
    // the swingarm's inner face (z −150), which the nuts pass under as the wheel turns.
    const seat = new THREE.Vector3((SPROCKET_R.pcd / 2) * Math.cos(a), (SPROCKET_R.pcd / 2) * Math.sin(a), CHAIN_Z - SPROCKET_R.b / 2);
    const out = new THREE.Vector3(0, 0, -1);
    bolts.push(place(flangeHex(12, 5), seat, out), place(threadEnd(8, 1, 1.25), seat.clone().addScaledVector(out, 5), out));
  }
  // Carrier (cush drive) from the sprocket in to the hub.
  const carrier = zCyl(50, CHAIN_Z + 3, -86, 40); // into the wheel hub (its left face is at z -88)
  return scaledGroup(mesh(plate, k.paint('#b9bec5', 0.85, 0.28)), mesh(mergeAll(bolts), k.chrome()), mesh(carrier, k.paint('#1c1d20', 0.6, 0.4)));
}

function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
    return n;
  });
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

/** The chain (rear wheel frame): inner and outer links as instanced meshes, moved round the path. */
export function chain(k: MaterialKit): THREE.Group {
  const p = PITCH; // a link's own length: its rollers sit a PITCH apart round the sprockets (PATH.along)
  const plate = (zc: number, h: number, waist: number): THREE.BufferGeometry => {
    // Figure-of-eight side plate: round ends, a waist in the middle.
    const s = new THREE.Shape();
    const r = h / 2;
    s.moveTo(0, -r);
    s.quadraticCurveTo(p / 2, -waist, p, -r);
    s.absarc(p, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.quadraticCurveTo(p / 2, waist, 0, r);
    s.absarc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
    return extrudeCentered(s, 1.5, { curveSegments: 6 }).translate(0, 0, zc);
  };
  const innerG = mergeAll([plate(-4.7, 12, 4.6), plate(4.7, 12, 4.6), zCyl(ROLLER_R, -3.95, 3.95, 14, 0, 0), zCyl(ROLLER_R, -3.95, 3.95, 14, p, 0)]);
  // Outer link: its plates, the pins, and the pins' riveted (spread) heads outside the plates.
  const outerG = mergeAll([
    plate(-6.7, 11.4, 4.4),
    plate(6.7, 11.4, 4.4),
    zCyl(2.6, -7.6, 7.6, 10, 0, 0),
    zCyl(2.6, -7.6, 7.6, 10, p, 0),
    ...[0, p].flatMap((x) => [rivet(x, 1), rivet(x, -1)]),
  ]);
  // O-rings between the inner and the outer plates: they seal the grease in round each pin.
  const ringG = mergeAll(
    [0, p].flatMap((x) => [-5.7, 5.7].map((z) => new THREE.TorusGeometry(3.7, 0.55, 6, 14).translate(x, 0, z))),
  );
  const inner = new THREE.InstancedMesh(innerG, k.darkSteel(), LINKS / 2);
  const outer = new THREE.InstancedMesh(outerG, k.bearingSteel(), LINKS / 2);
  const rings = new THREE.InstancedMesh(ringG, k.paint('#121315', 0, 0.62), LINKS / 2);
  inner.name = 'links-inner';
  outer.name = 'links-outer';
  rings.name = 'links-rings';
  for (const m of [inner, outer, rings]) {
    // Instanced: a section cap (one plain mesh) would show a single stray link.
    (m.material as THREE.Material).userData.noCap = true;
    m.geometry.userData.smooth = true;
  }
  const g = scaledGroup(inner, outer, rings);
  driveChain(g, 0);
  for (const m of [inner, outer, rings]) m.computeBoundingSphere();
  return g;
}

/** Spread head of a chain pin outside an outer plate (side ±1). */
function rivet(x: number, side: 1 | -1): THREE.BufferGeometry {
  const head = new THREE.CylinderGeometry(2.45, 2.95, 0.9, 10).rotateX((side * Math.PI) / 2);
  return head.translate(x, 0, side * 7.9);
}

/**
 * The path for the swingarm turned by `d` (rad, about its spindle at `pivot`, mm, chassis frame) from rest.
 * The chain goes round with the arm, but the front sprocket stays on the engine, 66 mm ahead of the spindle:
 * seen from the arm, its centre swings round the spindle by −d and its teeth turn by −d. The loop is laid
 * round it there, and the links are counted along it so that the rollers stay in the seats of both sprockets:
 * round the rear one as at rest, round the front one turned on with its teeth; the two runs take up the
 * difference (a few hundredths of a millimetre a link).
 */
function armPath(d: number, pivot: { x: number; y: number }) {
  const geo = armLoop(d, pivot);
  const [s0, s1, s2] = PATH.spans;
  const n = LINKS;
  // Where the front and the rear arcs begin, in links round the loop.
  const l1 = s0 + (geo.phi - geo.b - (PATH.phi - PATH.b) + d) * (RF / PITCH);
  const l3 = s0 + s1 + s2 + (geo.phi + geo.b - (PATH.phi + PATH.b)) * (RR / PITCH);
  const f = geo.lens[1] / PITCH;
  const start = l3 + geo.lens[3] / PITCH - n; // the lower run's start: the rear arc's end
  const [a, b, c2] = [geo.lens[0], geo.lens[0] + geo.lens[1], geo.lens[0] + geo.lens[1] + geo.lens[2]];
  const along = (l0: number): number => {
    const l = ((((l0 - start) % n) + n) % n) + start;
    if (l < l1) return ((l - start) / (l1 - start)) * a;
    if (l < l1 + f) return a + (l - l1) * PITCH;
    if (l < l3) return b + ((l - l1 - f) / (l3 - l1 - f)) * geo.lens[2];
    return c2 + (l - l3) * PITCH;
  };
  return { at: geo.at, along };
}

/** The loop seen from the swingarm turned by `d` about its spindle: round the front sprocket turned by −d. */
function armLoop(d: number, pivot: { x: number; y: number }) {
  const [x, y] = turn(CS.x, CS.y, -d, pivot);
  return loop(x - RW.x, y - RW.y);
}

/** The point (x, y) turned by `a` (rad) about `c`. */
const turn = (x: number, y: number, a: number, c: { x: number; y: number }): [number, number] => {
  const co = Math.cos(a);
  const si = Math.sin(a);
  return [c.x + (x - c.x) * co - (y - c.y) * si, c.y + (x - c.x) * si + (y - c.y) * co];
};

/**
 * The lower run's line (mm, bike frame, the chassis's: the place of the roller centres) with the swingarm turned
 * by `d` about its spindle at `pivot`: from the rear sprocket, which goes with the arm, to the front one, which
 * stays on the engine. For what has to stand clear of the run as it moves (guards.ts).
 */
export function lowerRun(d: number, pivot: { x: number; y: number }, samples = 64): [number, number][] {
  const geo = armLoop(d, pivot);
  return Array.from({ length: samples + 1 }, (_, i) => {
    const [x, y] = geo.lowAt(i / samples);
    return turn(x + RW.x, y + RW.y, d, pivot);
  });
}

/** The chain's state for driveChain: the wheel angle it was last driven by and the swingarm's turn. */
type ChainState = { angle: number; arm: number; pivot: { x: number; y: number } };

/**
 * Lays the chain round the front sprocket for the swingarm turned by `d` (rad, from rest, about its spindle at
 * `pivot`, mm) as the suspension moves (motion.ts); 0 puts it back.
 */
export function setChainArm(obj: THREE.Object3D, d: number, pivot: { x: number; y: number }): void {
  const st = obj.userData.chain as ChainState | undefined;
  obj.userData.chain = { angle: st?.angle ?? 0, arm: d, pivot } satisfies ChainState;
  driveChain(obj, st?.angle ?? 0);
}

const mtx = new THREE.Matrix4();
const q = new THREE.Quaternion();
const one = V(1, 1, 1);
const zAxis = V(0, 0, 1);
/** Moves the chain links round their path by the rear wheel angle. */
export function driveChain(obj: THREE.Object3D, angle: number): void {
  // The sprockets turn by a tooth for each PITCH the chain runs: the links move on by that, counted in links
  // (PATH.along), so the rollers stay in the seats however far the wheel turns. (Carried round by the
  // distance itself, they came back 0.4 of a pitch off the seats on every lap and ended up on the teeth.)
  const shift = (angle * RR) / PITCH;
  const ins = obj.getObjectByName('links-inner') as THREE.InstancedMesh | undefined;
  const outs = obj.getObjectByName('links-outer') as THREE.InstancedMesh | undefined;
  const rings = obj.getObjectByName('links-rings') as THREE.InstancedMesh | undefined;
  if (!ins || !outs) return;
  const st = obj.userData.chain as ChainState | undefined;
  obj.userData.chain = { angle, arm: st?.arm ?? 0, pivot: st?.pivot ?? { x: 0, y: 0 } } satisfies ChainState;
  const path = st?.arm ? armPath(st.arm, st.pivot) : PATH;
  for (let i = 0; i < LINKS; i++) {
    const a = path.at(path.along(i + shift));
    const b = path.at(path.along(i + 1 + shift));
    q.setFromAxisAngle(zAxis, Math.atan2(b[1] - a[1], b[0] - a[0]));
    mtx.compose(V(a[0], a[1], CHAIN_Z), q, one);
    if (i % 2 === 0) ins.setMatrixAt(i >> 1, mtx);
    else {
      outs.setMatrixAt(i >> 1, mtx);
      rings?.setMatrixAt(i >> 1, mtx);
    }
  }
  ins.instanceMatrix.needsUpdate = true;
  outs.instanceMatrix.needsUpdate = true;
  if (rings) rings.instanceMatrix.needsUpdate = true;
}
