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

export const PITCH = 15.875; // chain 520 (5/8″)
/** Across the bike, the plane of the chain (left side): outboard of the swingarm (outer face z -172) and of the
 *  left rearset hanger and heel guard (z -173), so nothing crosses the chain's path. */
export const CHAIN_Z = -184;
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

/** Chain path round the rear (centre 0, 0) and the front sprocket, counter-clockwise seen from +z. */
function makePath() {
  const fx = CS.x - RW.x;
  const fy = CS.y - RW.y;
  const d = Math.hypot(fx, fy);
  const phi = Math.atan2(fy, fx);
  const b = Math.acos((RR - RF) / d);
  const st = Math.sqrt(d * d - (RR - RF) ** 2);
  const lens = [st, RF * 2 * b, st, RR * (2 * Math.PI - 2 * b)];
  const L = lens.reduce((a, c) => a + c, 0);
  const pr = (a: number, r: number, cx = 0, cy = 0): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const lowR = pr(phi - b, RR);
  const lowF = pr(phi - b, RF, fx, fy);
  const upF = pr(phi + b, RF, fx, fy);
  const upR = pr(phi + b, RR);
  const at = (s0: number): [number, number] => {
    let s = ((s0 % L) + L) % L;
    if (s < lens[0]) {
      const t = s / lens[0];
      return [lowR[0] + (lowF[0] - lowR[0]) * t, lowR[1] + (lowF[1] - lowR[1]) * t];
    }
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
  // A whole, even number of links; the rollers are at s = i · L / N.
  const links = 2 * Math.round(L / PITCH / 2);
  const pitch = L / links;
  // Seat angles so that, at angle 0, the rollers on each sprocket sit in its seats.
  const s3 = lens[0] + lens[1] + lens[2];
  const phaseR = phi + b + (Math.ceil(s3 / pitch) * pitch - s3) / RR;
  const phaseF = phi - b + (Math.ceil(lens[0] / pitch) * pitch - lens[0]) / RF;
  return { at, L, links, pitch, phaseR, phaseF };
}
export const PATH = makePath();
export const LINKS = PATH.links;

/** Sprocket outline: roller seats on the pitch circle, teeth with rounded flanks in between. */
function sprocketShape(z: number, r: number, phase: number): THREE.Shape {
  const tip = r + 0.36 * PITCH;
  const seat = ROLLER_R + 0.25;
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
    // Seat: the half of the roller towards the centre.
    for (let j = 0; j <= 8; j++) {
      const ps = a - Math.PI / 2 - 0.25 - (j / 8) * (Math.PI - 0.5);
      pt(cx + seat * Math.cos(ps), cy + seat * Math.sin(ps));
    }
    // Flank up to a narrow rounded tip halfway to the next seat.
    const am = a + Math.PI / z;
    const half = Math.PI / z;
    for (const [f, rr] of [
      [0.42, r + 0.2 * PITCH],
      [0.72, tip - 1.2],
      [0.88, tip],
      [1.12, tip],
      [1.28, tip - 1.2],
      [1.58, r + 0.2 * PITCH],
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
  const nut = new THREE.CylinderGeometry(12.5, 12.5, 8, 6).rotateX(Math.PI / 2).translate(0, 0, CHAIN_Z - 13);
  const shaft = zCyl(12, CHAIN_Z - 10, -70, 20); // out of the engine case (its face is at z -71 … -79)
  return scaledGroup(mesh(teeth, k.darkSteel()), mesh(hub, k.steel()), mesh(nut, k.chrome()), mesh(shaft, k.bearingSteel()));
}

/** Rear sprocket on the rear hub (rear wheel frame): lightened aluminium with its carrier bolts. */
export function rearSprocket(k: MaterialKit): THREE.Group {
  const s = sprocketShape(Z_R, RR, PATH.phaseR);
  s.holes.push(circle(46, 0, 0, 40));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    // Rounded-triangle windows between the arms.
    const w = new THREE.Path();
    const n = 14;
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const ang = a - 0.36 + 0.72 * t;
      const rr = 56 + 22 * Math.sin(Math.PI * t) ** 0.6;
      const x = rr * Math.cos(ang);
      const y = rr * Math.sin(ang);
      if (j === 0) w.moveTo(x, y);
      else w.lineTo(x, y);
    }
    w.closePath();
    s.holes.push(w);
  }
  const plate = extrudeCentered(s, 6, { bevel: 0.5, curveSegments: 4 }).translate(0, 0, CHAIN_Z);
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    bolts.push(new THREE.CylinderGeometry(5.5, 5.5, 5, 6).rotateX(Math.PI / 2).translate(52 * Math.cos(a), 52 * Math.sin(a), CHAIN_Z - 5));
  }
  // Carrier (cush drive) from the sprocket in to the hub.
  const carrier = zCyl(50, CHAIN_Z + 3, -108, 40); // into the swingarm hub (its face is at z -110)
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
  const p = PATH.pitch;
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
  const outerG = mergeAll([plate(-6.7, 11.4, 4.4), plate(6.7, 11.4, 4.4), zCyl(2.6, -8.2, 8.2, 8, 0, 0), zCyl(2.6, -8.2, 8.2, 8, p, 0)]);
  const inner = new THREE.InstancedMesh(innerG, k.darkSteel(), LINKS / 2);
  const outer = new THREE.InstancedMesh(outerG, k.steel(), LINKS / 2);
  inner.name = 'links-inner';
  outer.name = 'links-outer';
  // Instanced: a section cap (one plain mesh) would show a single stray link.
  inner.material.userData.noCap = true;
  outer.material.userData.noCap = true;
  innerG.userData.smooth = true;
  outerG.userData.smooth = true;
  const g = scaledGroup(inner, outer);
  driveChain(g, 0);
  inner.computeBoundingSphere();
  outer.computeBoundingSphere();
  return g;
}

const mtx = new THREE.Matrix4();
const q = new THREE.Quaternion();
const one = V(1, 1, 1);
const zAxis = V(0, 0, 1);
/** Moves the chain links round their path by the rear wheel angle. */
export function driveChain(obj: THREE.Object3D, angle: number): void {
  const p = PATH.pitch;
  const shift = angle * RR;
  const ins = obj.getObjectByName('links-inner') as THREE.InstancedMesh | undefined;
  const outs = obj.getObjectByName('links-outer') as THREE.InstancedMesh | undefined;
  if (!ins || !outs) return;
  for (let i = 0; i < LINKS; i++) {
    const a = PATH.at(i * p + shift);
    const b = PATH.at((i + 1) * p + shift);
    q.setFromAxisAngle(zAxis, Math.atan2(b[1] - a[1], b[0] - a[0]));
    mtx.compose(V(a[0], a[1], CHAIN_Z), q, one);
    (i % 2 === 0 ? ins : outs).setMatrixAt(i >> 1, mtx);
  }
  ins.instanceMatrix.needsUpdate = true;
  outs.instanceMatrix.needsUpdate = true;
}
