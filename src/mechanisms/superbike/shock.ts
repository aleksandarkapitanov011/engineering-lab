/**
 * Rear shock: a monoshock with a piggyback reservoir, in place of the model's simple one (a bare body with a
 * short ring for a spring), in the colours of a racing shock. From the top eye down: the eye with its spherical
 * bearing, a black head, a gold anodised body, the red preload collar with its black lock ring, the yellow coil
 * spring over the whole stroke, the chrome shaft, the black spring seat with its circlip and the clevis with the
 * bottom eye and the red rebound knob. The gold reservoir sits on the head, beside the spring, with a blue
 * compression knob on its blue end cap.
 * The lower end (shaft, seat, clevis) moves up the axis when the shock is compressed and the spring shortens
 * with it: see setShockTravel.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';

/**
 * The eyes' centres, measured on the model's shock and moved left (−z: 13 mm at the top, 1 mm at the bottom):
 * there the spring clears the exhaust's header pipes on its right and the engine's casting on its left.
 */
export const SHOCK_TOP = new THREE.Vector3(549, 632, -34);
export const SHOCK_BOTTOM = new THREE.Vector3(481, 441, -41);
/** Eye-to-eye length at rest, and the stroke. */
export const SHOCK_LEN = SHOCK_TOP.distanceTo(SHOCK_BOTTOM);
export const SHOCK_STROKE = 60;

/** Along the axis, from the top eye (t = 0) down. */
const SPRING_TOP = 46;
// The spring seat sits 30 mm above the bottom eye, clear of the rocker's plates round it.
const SPRING_BOTTOM = SHOCK_LEN - 30;
const SPRING_LEN = SPRING_BOTTOM - SPRING_TOP;
// A racing spring: 8.4 mm wire on a 44.8 mm inside diameter, 7.5 close turns (clear of coil bind at full
// stroke). Its outside (r 30.8 mm) stays clear of the exhaust header that passes 31.4 mm from the axis beside
// it, also when the turns close up there at full stroke; its inside clears the damper body and its bands
// (all within 22.15 mm).
const COIL_R = 26.6;
const WIRE_R = 4.2;
const TURNS = 7.5;
/** The preload collar and the spring seat, just proud of the spring: the engine casting is 33.3 mm out there. */
const COLLAR_R = COIL_R + WIRE_R + 0.3;

/** A lathe on the local axis (local −y, t down): profile [radius, t]. */
function turned(profile: [number, number][], seg = 56): THREE.BufferGeometry {
  // The lathe faces outwards when its profile runs up (+y): t runs down, so the profile is taken in reverse.
  return new THREE.LatheGeometry(
    profile.map(([r, t]) => new THREE.Vector2(r, -t)).reverse(),
    seg,
  );
}

/** A plain cylinder on the axis from t0 to t1, with small chamfers. */
function band(r: number, t0: number, t1: number, seg = 56): THREE.BufferGeometry {
  const c = Math.min(0.8, (t1 - t0) / 4);
  return turned(
    [
      [0, t0],
      [r - c, t0],
      [r, t0 + c],
      [r, t1 - c],
      [r - c, t1],
      [0, t1],
    ],
    seg,
  );
}

/** An eye across the bike (along z) at distance t, with its bushing. */
function eye(t: number, r: number, width: number): THREE.BufferGeometry[] {
  const ring = new THREE.CylinderGeometry(r, r, width, 28, 1, true).rotateX(Math.PI / 2).translate(0, -t, 0);
  const front = new THREE.RingGeometry(r * 0.52, r, 28).translate(0, -t, width / 2);
  const back = new THREE.RingGeometry(r * 0.52, r, 28).rotateY(Math.PI).translate(0, -t, -width / 2);
  // The bore, facing in: the eye is solid metal round its bearing.
  const bore = new THREE.CylinderGeometry(r * 0.52, r * 0.52, width, 28, 1, true).rotateX(Math.PI / 2).translate(0, -t, 0);
  const idx = bore.index!.array as Uint16Array | Uint32Array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const nor = bore.attributes.normal;
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  return [ring, front, back, bore];
}

/** The coil spring from local y = 0 down to −SPRING_LEN, closed and ground flat at both ends. */
function coil(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const n = Math.round(TURNS * 24);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    // Closed ends: the first and the last half turn hardly rise.
    const turnsAt = u * TURNS;
    const end = 0.6;
    let h: number;
    const pitch = (SPRING_LEN - 4 * WIRE_R) / (TURNS - 2 * end);
    if (turnsAt < end) h = turnsAt * (2 * WIRE_R / end) * 0.5;
    else if (turnsAt > TURNS - end) h = SPRING_LEN - 2 * WIRE_R - (TURNS - turnsAt) * (2 * WIRE_R / end) * 0.5;
    else h = WIRE_R + (turnsAt - end) * pitch;
    const a = turnsAt * Math.PI * 2;
    pts.push(new THREE.Vector3(COIL_R * Math.cos(a), -(h + WIRE_R), COIL_R * Math.sin(a)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, WIRE_R, 16, false);
}

/** Knurled knob: a short cylinder with flutes, on the local axis at t (or along x if `across`). */
function knob(r: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const n = 36;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = i % 2 ? r : r - 0.9;
    if (i === 0) s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
    else s.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).rotateX(Math.PI / 2);
}

/** Mills a part flat at ±half across the bike (local z): the faces beyond are pressed onto the flats. */
function flats(geo: THREE.BufferGeometry, half: number): THREE.BufferGeometry {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (Math.abs(z) < half) continue;
    p.setZ(i, Math.sign(z) * half);
    n.setXYZ(i, 0, 0, Math.sign(z));
  }
  return geo;
}

const merge = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of flat) {
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count * 2) | 0), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
  }
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
};

export function rearShock(k: MaterialKit): THREE.Group {
  const black = k.paint('#1d1f23', 0.55, 0.38);
  const body = k.paint('#d2a13a', 0.95, 0.2); // gold anodised, machined
  const red = k.paint('#c81e2a', 0.75, 0.26);
  const blue = k.paint('#1f5ccc', 0.75, 0.26);
  const yellow = k.paint('#f2c01a', 0.12, 0.22); // powder-coated, glossy
  const steel = k.steel();
  const chrome = k.chrome();
  const dark = k.darkSteel();
  const rubber = k.paint('#151618', 0, 0.85);

  const add = (parent: THREE.Object3D, name: string, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.name = `shock:${name}`;
    parent.add(m);
    return m;
  };

  // Local frame: the top eye at the origin, the axis along −y, the eyes' pins along z.
  const g = new THREE.Group();
  g.name = 'rear-shock';

  // Upper end, fixed to the frame: eye, head, body, preload collar.
  add(g, 'eye_top', merge([...eye(0, 13, 24), band(5.5, -12, 12).rotateX(Math.PI / 2).translate(0, 0, 0)]), dark);
  add(g, 'bearing_top', new THREE.SphereGeometry(8, 20, 14).scale(1, 1, 0.9), chrome);
  add(
    g,
    'head',
    merge([
      // Narrow under the eye, where the bracket's cheeks hold it, then out to the full head.
      turned([
        [0, 10],
        [11, 10],
        [13, 15],
        [17, 19],
        [26, 21],
        [27, 22],
        [27, 30],
        [25.5, 31],
        [0, 31],
      ]),
    ]),
    black,
  );
  add(g, 'body', band(22.0, 31, 116), body);
  // A black band near the top of the body, and the thread for the preload collar.
  add(g, 'body_band', band(22.15, 62, 70), black);
  // Machined grooves round the body below the collar.
  for (const t of [78, 84, 90]) add(g, 'groove', band(22.1, t, t + 1.6), black);
  add(g, 'thread', band(22.15, 34, 58, 64), steel);
  // The preload collar (red) and its lock ring (black), with the slots for the C-spanner.
  add(g, 'collar', band(COLLAR_R, SPRING_TOP - 8, SPRING_TOP - 1), red);
  add(g, 'lock_ring', band(COLLAR_R - 0.8, SPRING_TOP - 13, SPRING_TOP - 9.5), black);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    // The C-spanner slots: dark notches let into the collar's rim.
    const r = COLLAR_R - 2.2;
    add(g, 'slot', new THREE.BoxGeometry(3, 5, 3).rotateY(-a).translate(r * Math.cos(a), -(SPRING_TOP - 4.5), r * Math.sin(a)), dark);
  }
  add(g, 'body_end', band(22.15, 114, 120), dark);

  // Piggyback reservoir on the head, beside the spring towards the rear wheel (local −x after placing) and a
  // little to the left, where it clears the spring, the exhaust pipes and the tail.
  const RES_D = 54; // 6.6 mm clear of the spring (outer radius 30.8 mm)
  const RES_A = THREE.MathUtils.degToRad(190);
  const res = new THREE.Group();
  res.name = 'reservoir';
  add(res, 'reservoir', band(16, 0, 78), body);
  add(res, 'reservoir_band', band(16.4, 8, 14), black);
  add(res, 'reservoir_cap', band(16.6, 70, 80), blue);
  add(res, 'compression_knob', knob(9, 9).translate(0, -80, 0), blue);
  // The neck from the reservoir in to the head.
  const neckLen = RES_D - 20;
  const toAxis = new THREE.Vector3(-Math.cos(RES_A), 0, -Math.sin(RES_A));
  const neck = new THREE.CylinderGeometry(9, 9, neckLen, 20).translate(0, neckLen / 2, 0);
  // Into the head (t 22, above the thread and the lock ring).
  neck.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), toAxis)).translate(0, -6, 0);
  add(res, 'neck', neck, black);
  res.position.set(RES_D * Math.cos(RES_A), -16, RES_D * Math.sin(RES_A));
  g.add(res);

  // Lower end, on the linkage: shaft, bump stop, spring seat, clevis, bottom eye, rebound knob.
  const lower = new THREE.Group();
  lower.name = 'shock-lower';
  add(lower, 'shaft', band(8, 110, SPRING_BOTTOM + 2, 24), chrome);
  add(lower, 'bump_stop', band(14, 118, 130, 32), rubber);
  add(
    lower,
    'seat',
    turned([
      [0, SPRING_BOTTOM],
      [COLLAR_R, SPRING_BOTTOM],
      [COLLAR_R, SPRING_BOTTOM + 3.5],
      [22, SPRING_BOTTOM + 8],
      [0, SPRING_BOTTOM + 7],
    ]),
    black,
  );
  add(lower, 'circlip', band(21, SPRING_BOTTOM + 8, SPRING_BOTTOM + 10, 32), steel);
  // The clevis is milled flat either side (12.4 mm from the middle), to pass between the rocker's plates.
  add(lower, 'clevis', flats(merge([band(17, SPRING_BOTTOM + 6, SHOCK_LEN - 8), new THREE.BoxGeometry(26, 18, 26).translate(0, -(SHOCK_LEN - 6), 0)]), 12.4), dark);
  add(lower, 'eye_bottom', merge([...eye(SHOCK_LEN, 12, 26), band(5.5, -13, 13).rotateX(Math.PI / 2).translate(0, -SHOCK_LEN, 0)]), steel);
  add(lower, 'rebound_knob', knob(7, 7).rotateZ(Math.PI / 2).translate(-14, -(SHOCK_LEN - 8.5), 0), red);
  add(lower, 'bearing_bottom', new THREE.SphereGeometry(7.5, 20, 14).scale(1, 1, 0.9).translate(0, -SHOCK_LEN, 0), chrome);
  g.add(lower);

  const spring = add(g, 'spring', coil(), yellow);
  spring.userData.solo = true; // shortens with the travel
  spring.position.y = -SPRING_TOP;

  // Place it on the model's eyes: local −y along the axis, the pins across the bike.
  const axis = SHOCK_BOTTOM.clone().sub(SHOCK_TOP).normalize();
  const yAxis = axis.clone().negate();
  const zAxis = new THREE.Vector3(0, 0, 1);
  zAxis.addScaledVector(yAxis, -zAxis.dot(yAxis)).normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis);
  const holder = new THREE.Group();
  holder.name = 'rear-shock-holder';
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  g.position.copy(SHOCK_TOP);
  holder.add(g);
  holder.scale.setScalar(S);
  return holder;
}

/** Compresses the shock by `travel` mm (0 … SHOCK_STROKE): the lower end slides up, the spring shortens. */
export function setShockTravel(obj: THREE.Object3D, travel: number): void {
  const t = Math.max(-10, Math.min(SHOCK_STROKE, travel));
  const lower = obj.getObjectByName('shock-lower');
  const spring = obj.getObjectByName('shock:spring');
  if (lower) lower.position.y = t;
  if (spring) spring.scale.y = (SPRING_LEN - t) / SPRING_LEN;
}

/**
 * The model's own shock meshes this one replaces: body, spring ring and its seat, the arm of its old top
 * mount (it would run through the preload collar of this one) and its old preload ring (through the body).
 */
export function isStockShock(mesh: THREE.Mesh): boolean {
  const name = mesh.name;
  if (name.endsWith(':hard_plastic_black') || name.endsWith(':Material.029') || name.endsWith(':Material.038')) return true;
  return name.endsWith(':heavy_mattle');
}
