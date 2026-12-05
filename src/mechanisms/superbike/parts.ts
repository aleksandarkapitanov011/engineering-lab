/**
 * Parts of the superbike. Every part is built in real millimetres (world frame, or the frame of its wheel /
 * shaft) and scaled into the scene by S. Static parts sit at the origin; rotating parts at their axle.
 */
import * as THREE from 'three';
import type { PartDef, PartMeta, Vec3 } from '../../core/types';
import { circlePath, extrudeCentered as extrudeFine, hexBolt, roundedRect, type ExtrudeOpts } from '../../three/geom';
import { FAIR, NOSE_EDGE, SEAT, SIDE_LOW, SIDE_TOP, TAIL, TAIL_EDGE, TANK, curve2, hullNormal, hullPanel, hullPoint, line2, mirrorZ, thetaAt, type P2 } from './body';
import {
  V,
  bikeMaterials,
  coil,
  mergeAll,
  pitchRadius,
  rimHoop,
  rod,
  shell,
  sprocketShape,
  surface,
  sweepBox,
  tube,
  tyre,
  type BikeMaterials,
} from './geo';
import {
  BORE,
  CHAIN_Z,
  CRANK,
  CS,
  CYL_Z,
  DIR,
  FW,
  F_TYRE,
  LINKS,
  OFFSET,
  PERP,
  PITCH,
  PIVOT,
  RAKE,
  RF_EFF,
  RIM_R,
  ROD,
  RR_EFF,
  RW,
  R_TYRE,
  S,
  STROKE,
  TILT,
  Z_F,
  Z_R,
} from './params';

/** Like extrudeCentered, but with coarse arcs by default: the bike has hundreds of small rounded parts. */
function extrudeCentered(shape: THREE.Shape, width: number, o: ExtrudeOpts = {}): THREE.BufferGeometry {
  return extrudeFine(shape, width, { curveSegments: 6, ...o });
}

/** A round hole as a plain polygon (not refined by curveSegments): for drilled discs and small bores. */
function polyHole(r: number, cx = 0, cy = 0, n = 12): THREE.Path {
  const pts: THREE.Vector2[] = [];
  for (let i = n; i > 0; i--) pts.push(new THREE.Vector2(cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)));
  const path = new THREE.Path(pts);
  path.closePath();
  return path;
}

type Mats = BikeMaterials;
const L = (bg: string, en: string) => ({ bg, en });
const M = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);
/** Wraps millimetre geometry into a group scaled into the scene. */
function scaled(...objs: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(...objs);
  return g;
}
const sc = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];

// ------------------------------------------------------------------ shared positions

/** A point on the fork tube line (t mm up from the front axle), across at z. */
const forkPt = (t: number, z = 0, x = 0): THREE.Vector3 => V(FW.x + DIR.x * t + PERP.x * x, FW.y + DIR.y * t + PERP.y * x, z);
/** Fork-local geometry (y up the fork, x forward perpendicular to it, origin at the front axle) into the world. */
const toFork = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  g.rotateZ(RAKE);
  g.translate(FW.x, FW.y, 0);
  return g;
};
const U = { x: Math.sin(TILT), y: Math.cos(TILT) }; // up the cylinders
const UF = { x: Math.cos(TILT), y: -Math.sin(TILT) }; // forward, across the cylinders
/** Engine-local geometry (y up the cylinders, origin at the crank) into the world. */
const toEngine = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  g.rotateZ(-TILT);
  g.translate(CRANK.x, CRANK.y, 0);
  return g;
};
/** Point in the engine frame: `a` along the cylinders, `f` forward across them. */
const enginePt = (a: number, f: number, z: number): THREE.Vector3 => V(CRANK.x + U.x * a + UF.x * f, CRANK.y + U.y * a + UF.y * f, z);

/** Cylinder along z from z0 to z1. */
function zCyl(r: number, z0: number, z1: number, seg = 32, x = 0, y = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}
/** Domed round cover (lathe) facing +z (or −z), centred at (x, y), base at z0. */
function dome(r: number, h: number, x: number, y: number, z0: number, dir: 1 | -1): THREE.BufferGeometry {
  const pts = [V(0, 0, 0), V(r, 0, 0), V(r + 3, h * 0.25, 0), V(r, h * 0.8, 0), V(r * 0.82, h, 0), V(0, h * 1.04, 0)].map((p) => new THREE.Vector2(p.x, p.y));
  const g = new THREE.LatheGeometry(pts, 48);
  g.rotateX((dir * Math.PI) / 2);
  g.translate(x, y, z0);
  return g;
}
/** Hex bolt heads on a circle, axis along z, facing dir. */
function boltRing(n: number, R: number, x: number, y: number, z: number, dir: 1 | -1, r = 4, h = 4): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const b = hexBolt(r, h);
    b.rotateX((dir * Math.PI) / 2);
    b.translate(x + R * Math.cos(a), y + R * Math.sin(a), z + (dir * h) / 2);
    list.push(b);
  }
  return mergeAll(list);
}
/** Annular sector (r0…r1, angles a0…a1) extruded along z, centred at zc. */
function sector(r0: number, r1: number, a0: number, a1: number, width: number, zc: number, bevel = 2): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, a0, a1, false);
  s.absarc(0, 0, r0, a1, a0, true);
  const g = extrudeCentered(s, width, { bevel, curveSegments: 24 });
  g.translate(0, 0, zc);
  return g;
}

// ------------------------------------------------------------------ builders

function frame(m: Mats): THREE.Object3D {
  const alu = m.framePaint();
  const geos: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const pts = [V(1165, 850, 55), V(1060, 828, 140), V(900, 772, 172), V(760, 684, 168), V(655, 592, 152), V(605, 505, 142), V(592, 400, 140), V(612, 318, 136)].map((p) => V(p.x, p.y, sg * p.z));
    geos.push(sweepBox(pts, (t) => ({ w: 34, h: t < 0.15 ? 125 - t * 200 : t < 0.7 ? 95 - (t - 0.15) * 40 : 78 + (t - 0.7) * 30 }), { n: 5, segs: 64 }));
    // Lower engine hanger from the head to the cylinder head.
    geos.push(sweepBox([V(1172, 800, sg * 50), V(1120, 740, sg * 95), V(1080, 700, sg * 130)], () => ({ w: 22, h: 40 }), { n: 4, segs: 16 }));
  }
  // Head tube along the steering axis.
  const ax0 = forkPt(560, 0, -OFFSET);
  const ax1 = forkPt(705, 0, -OFFSET);
  geos.push(rod(ax0, ax1, 32, 32, 32));
  // Cross member behind the engine (top shock mount) and at the pivot.
  geos.push(zCyl(20, -150, 150, 24, 640, 650));
  geos.push(zCyl(16, -135, 135, 24, 612, 318));
  const g = new THREE.Group();
  g.add(M(mergeAll(geos), alu));
  // Swingarm pivot nuts and engine mount bolts.
  const zinc = m.zinc();
  const bolts: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const b = hexBolt(13, 9, { nut: true });
    b.rotateX((sg * Math.PI) / 2);
    b.translate(PIVOT.x, PIVOT.y, sg * 162);
    bolts.push(b);
    for (const [x, y] of [[612, 318], [640, 650], [1080, 700]]) {
      const e = hexBolt(7, 5);
      e.rotateX((sg * Math.PI) / 2);
      e.translate(x, y, sg * (x === 1080 ? 142 : 156));
      bolts.push(e);
    }
  }
  g.add(M(mergeAll(bolts), zinc));
  return scaled(g);
}

function subframe(m: Mats): THREE.Object3D {
  const geos: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    geos.push(tube([V(660, 760, sg * 125), V(420, 830, sg * 105), V(110, 905, sg * 70)], 11));
    geos.push(tube([V(625, 560, sg * 138), V(430, 690, sg * 112), V(250, 860, sg * 82)], 10));
  }
  geos.push(rod(V(115, 903, -72), V(115, 903, 72), 9));
  return scaled(M(mergeAll(geos), m.blackAnod()));
}

function swingarm(m: Mats): THREE.Object3D {
  const alu = m.alu();
  const geos: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const pts = [V(PIVOT.x, PIVOT.y, sg * 112), V(430, 388, sg * 138), V(200, 352, sg * 150), V(RW.x + 30, RW.y + 2, sg * 150)];
    geos.push(sweepBox(pts, (t) => ({ w: 34, h: 72 - t * 26 }), { n: 5, segs: 48 }));
    // Axle block with the chain adjuster.
    const blk = extrudeCentered(roundedRect(70, 50, 8), 38, { bevel: 2 });
    blk.translate(RW.x + 10, RW.y, sg * 150);
    geos.push(blk);
  }
  geos.push(zCyl(27, -122, 122, 32, PIVOT.x, PIVOT.y));
  // Cross brace in front of the tyre (and the shock link lug under it).
  geos.push(sweepBox([V(440, 392, -125), V(440, 392, 0), V(440, 392, 125)], () => ({ w: 46, h: 54 }), { n: 4, segs: 8 }));
  geos.push(zCyl(9, -190, 190, 20, RW.x, RW.y)); // rear axle
  const g = new THREE.Group();
  g.add(M(mergeAll(geos), alu));
  // Chain slider on top of the left arm and the axle nuts.
  const slider = sweepBox([V(PIVOT.x - 10, PIVOT.y + 38, -112), V(470, 432, -132)], () => ({ w: 26, h: 10 }), { n: 3, segs: 6 });
  g.add(M(slider, m.satinBlack()));
  const nuts: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const n = hexBolt(14, 10, { nut: true });
    n.rotateX((sg * Math.PI) / 2);
    n.translate(RW.x, RW.y, sg * 174);
    nuts.push(n);
  }
  g.add(M(mergeAll(nuts), m.zinc()));
  return scaled(g);
}

function shock(m: Mats): THREE.Object3D {
  const B = V(498, 348, 0);
  const T = V(612, 655, 0);
  const d = T.clone().sub(B);
  const len = d.length();
  const g = new THREE.Group();
  const body = new THREE.Group();
  // Built along +y from the lower eye, then turned onto B → T.
  body.add(M(mergeAll([zCyl(13, -14, 14, 20, 0, 0), rod(V(0, 0, 0), V(0, len * 0.55, 0), 8)]), m.chrome()));
  body.add(M(mergeAll([rod(V(0, len * 0.42, 0), V(0, len - 6, 0), 24), zCyl(12, -16, 16, 20, 0, len)]), m.goldAnod()));
  body.add(M(rod(V(30, len * 0.55, 0), V(30, len * 0.92, 0), 17), m.goldAnod())); // piggyback reservoir
  const spring = coil(34, 6.2, 7.5, len * 0.62);
  spring.translate(0, len * 0.12, 0);
  body.add(M(spring, m.spring()));
  body.add(M(mergeAll([rod(V(0, len * 0.1, 0), V(0, len * 0.13, 0), 40), rod(V(0, len * 0.74, 0), V(0, len * 0.77, 0), 40)]), m.blackAnod()));
  body.position.copy(B);
  body.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.add(body);
  // Linkage: rocker under the swingarm and the tie rods to the frame.
  const link: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) link.push(sweepBox([V(440, 362, sg * 20), V(470, 340, sg * 20), V(B.x, B.y - 4, sg * 20)], () => ({ w: 10, h: 28 }), { n: 4, segs: 8 }));
  link.push(sweepBox([V(B.x - 5, B.y - 8, 0), V(560, 320, 0), V(610, 316, 0)], () => ({ w: 24, h: 18 }), { n: 4, segs: 8 }));
  g.add(M(mergeAll(link), m.blackAnod()));
  return scaled(g);
}

/** Spokes of a forged wheel: n twin spokes from the hub to the rim (extruded, axis z). */
function spokes(n: number, rHub: number, rRim: number, width: number, zc: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    for (const off of [-0.075, 0.075]) {
      const a = (i / n) * Math.PI * 2 + off;
      const s = new THREE.Shape();
      const p = (r: number, da: number): [number, number] => [r * Math.cos(a + da), r * Math.sin(a + da)];
      const w0 = 11 / rHub;
      const w1 = 7 / rRim;
      const bend = off * 0.9;
      s.moveTo(...p(rHub - 4, -w0));
      s.quadraticCurveTo(...p((rHub + rRim) / 2, bend - w0 * 0.5), ...p(rRim + 4, bend * 1.6 - w1));
      s.lineTo(...p(rRim + 4, bend * 1.6 + w1));
      s.quadraticCurveTo(...p((rHub + rRim) / 2, bend + w0 * 0.5), ...p(rHub - 4, w0));
      s.closePath();
      const g = extrudeCentered(s, width, { bevel: 3, curveSegments: 10 });
      g.translate(0, 0, zc);
      list.push(g);
    }
  }
  return mergeAll(list);
}

function wheel(m: Mats, front: boolean): THREE.Object3D {
  const outer = front ? F_TYRE : R_TYRE;
  const width = front ? 120 : 190;
  const wr = front ? 45 : 76;
  const g = new THREE.Group();
  g.add(M(tyre(RIM_R, outer, width), m.rubber()));
  const rimMat = m.gloss();
  g.add(M(rimHoop(RIM_R, wr), rimMat));
  const hubW = front ? 150 : 170;
  g.add(M(mergeAll([spokes(5, 62, RIM_R - 14, 20, front ? 0 : 18), zCyl(52, -hubW / 2, hubW / 2, 40), zCyl(30, -hubW / 2 - 8, hubW / 2 + 8, 24)]), m.gloss()));
  // Red pinstripe on the rim flanges.
  const stripe = new THREE.TorusGeometry(RIM_R + 2, 1.4, 6, 120);
  const s2 = stripe.clone();
  stripe.translate(0, 0, wr - 5);
  s2.translate(0, 0, -wr + 5);
  g.add(M(mergeAll([stripe, s2]), m.red()));
  // Valve and axle nut.
  g.add(M(rod(V(RIM_R - 14, 0, 10), V(RIM_R + 6, 0, 10), 3), m.chrome()));
  return scaled(g);
}

/** A drilled, floating brake disc of radius R in the plane z = zc (axis z). */
function brakeDisc(m: Mats, R: number, rIn: number, zc: number, nHoles: number): THREE.Object3D {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, 0, Math.PI * 2, false);
  const inner = new THREE.Path();
  // Inner edge with tabs for the floating buttons.
  const tabs = 10;
  for (let i = 0; i <= tabs * 8; i++) {
    const a = (i / (tabs * 8)) * Math.PI * 2;
    const k = (i % 8) / 8;
    const r = k > 0.25 && k < 0.75 ? rIn - 7 : rIn;
    if (i === 0) inner.moveTo(r * Math.cos(a), r * Math.sin(a));
    else inner.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  s.holes.push(inner);
  for (let i = 0; i < nHoles; i++) {
    const row = i % 3;
    const a = (i / nHoles) * Math.PI * 2;
    const r = rIn + 12 + row * ((R - rIn - 22) / 2);
    s.holes.push(polyHole(3.4, r * Math.cos(a + row * 0.05), r * Math.sin(a + row * 0.05), 8));
  }
  const disc = extrudeCentered(s, 5, { bevel: 0.6, curveSegments: 48 });
  disc.translate(0, 0, zc);
  const g = new THREE.Group();
  g.add(M(disc, m.disc()));
  // Carrier: a ring with spokes to the hub, and the floating buttons.
  const c = new THREE.Shape();
  c.absarc(0, 0, rIn - 4, 0, Math.PI * 2, false);
  c.holes.push(circlePath(34));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    c.holes.push(polyHole((rIn - 40) * 0.32, (rIn * 0.58) * Math.cos(a), (rIn * 0.58) * Math.sin(a), 20));
  }
  const carrier = extrudeCentered(c, 6, { bevel: 1, curveSegments: 24 });
  carrier.translate(0, 0, zc - Math.sign(zc || 1) * 3);
  const buttons: THREE.BufferGeometry[] = [];
  for (let i = 0; i < tabs; i++) {
    const a = ((i + 0.5) / tabs) * Math.PI * 2;
    buttons.push(zCyl(5.5, zc - 5, zc + 5, 14, (rIn - 3) * Math.cos(a), (rIn - 3) * Math.sin(a)));
  }
  g.add(M(carrier, m.goldAnod()));
  g.add(M(mergeAll(buttons), m.polishedAlu()));
  return g;
}

/** Radial four-piston caliper on a disc of radius R, centred at angle a (axis z), straddling z = zc. */
function caliper(m: Mats, R: number, a: number, zc: number): THREE.Object3D {
  const g = new THREE.Group();
  const span = 0.42;
  const body = sector(R - 40, R + 10, a - span / 2, a + span / 2, 46, zc, 4);
  g.add(M(body, m.caliper()));
  // Bridge bolts and the pad pin.
  const pins: THREE.BufferGeometry[] = [];
  for (const da of [-span / 3, span / 3]) {
    const r = R + 4;
    pins.push(zCyl(3.2, zc - 27, zc + 27, 12, r * Math.cos(a + da), r * Math.sin(a + da)));
  }
  g.add(M(mergeAll(pins), m.chrome()));
  return g;
}

function sprocket(m: Mats, z: number, rEff: number, zc: number, phase: number, rear: boolean): THREE.Object3D {
  const s = sprocketShape(z, (rEff * 2 * Math.PI) / z, 5.3, phase);
  const R = pitchRadius(z, PITCH);
  if (rear) {
    s.holes.push(circlePath(44));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      s.holes.push(circlePath(17, 76 * Math.cos(a), 76 * Math.sin(a)));
    }
  } else s.holes.push(circlePath(12));
  const g = extrudeCentered(s, rear ? 6 : 8, { bevel: 0.6, curveSegments: 12 });
  g.translate(0, 0, zc);
  const out = new THREE.Group();
  out.add(M(g, rear ? m.goldAnod() : m.steel()));
  if (rear) {
    out.add(M(mergeAll([zCyl(48, zc + 3, zc + 26, 40), boltRing(6, 52, 0, 0, zc - 3, -1, 4.5, 4)]), m.blackAnod()));
  } else {
    out.add(M(mergeAll([zCyl(16, zc - 10, zc + 10, 24)]), m.blackAnod()));
    const nut = hexBolt(11, 7, { nut: true });
    nut.rotateX(-Math.PI / 2);
    nut.translate(0, 0, zc - 8);
    out.add(M(nut, m.zinc()));
  }
  void R;
  return out;
}

// ------------------------------------------------------------------ chain

/** Chain path round the rear (centre 0,0) and front sprockets, counter-clockwise seen from +z. */
export function chainPath() {
  const fx = CS.x - RW.x;
  const fy = CS.y - RW.y;
  const d = Math.hypot(fx, fy);
  const phi = Math.atan2(fy, fx);
  const b = Math.acos((RR_EFF - RF_EFF) / d);
  const st = Math.sqrt(d * d - (RR_EFF - RF_EFF) ** 2);
  const lens = [st, RF_EFF * 2 * b, st, RR_EFF * (2 * Math.PI - 2 * b)];
  const L = lens.reduce((a, c) => a + c, 0);
  const pr = (a: number, r: number, cx = 0, cy = 0): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const lowR = pr(phi - b, RR_EFF);
  const lowF = pr(phi - b, RF_EFF, fx, fy);
  const upF = pr(phi + b, RF_EFF, fx, fy);
  const upR = pr(phi + b, RR_EFF);
  const at = (s0: number): [number, number] => {
    let s = ((s0 % L) + L) % L;
    if (s < lens[0]) {
      const t = s / lens[0];
      return [lowR[0] + (lowF[0] - lowR[0]) * t, lowR[1] + (lowF[1] - lowR[1]) * t];
    }
    s -= lens[0];
    if (s < lens[1]) return pr(phi - b + s / RF_EFF, RF_EFF, fx, fy);
    s -= lens[1];
    if (s < lens[2]) {
      const t = s / lens[2];
      return [upF[0] + (upR[0] - upF[0]) * t, upF[1] + (upR[1] - upF[1]) * t];
    }
    s -= lens[2];
    return pr(phi + b + s / RR_EFF, RR_EFF);
  };
  // Angles of the sprocket seats so the rollers (at s = i·L/N) sit in them at angle 0.
  const pitch = L / LINKS;
  const s3 = lens[0] + lens[1] + lens[2];
  const iR = Math.ceil(s3 / pitch);
  const phaseR = phi + b + (iR * pitch - s3) / RR_EFF;
  const iF = Math.ceil(lens[0] / pitch);
  const phaseF = phi - b + (iF * pitch - lens[0]) / RF_EFF;
  return { at, L, pitch, phaseR, phaseF, front: [fx, fy] as [number, number] };
}

/** The chain (in the rear wheel frame): inner and outer links as instanced meshes, moved round the path. */
function chain(m: Mats): THREE.Object3D {
  const path = chainPath();
  const N = LINKS;
  const p = path.pitch;
  const plate = (zc: number, h: number): THREE.BufferGeometry => {
    const g = extrudeCentered(roundedRect(p + 9, h, h / 2 - 0.5), 1.5, { curveSegments: 3 });
    g.translate(p / 2, 0, zc);
    return g;
  };
  const innerG = mergeAll([plate(-4.6, 12), plate(4.6, 12), zCyl(5.1, -3.9, 3.9, 10, 0, 0), zCyl(5.1, -3.9, 3.9, 10, p, 0)]);
  const outerG = mergeAll([plate(-6.6, 11), plate(6.6, 11), zCyl(2.6, -8, 8, 8, 0, 0), zCyl(2.6, -8, 8, 8, p, 0)]);
  const inner = new THREE.InstancedMesh(innerG, m.steel(), N / 2);
  const outer = new THREE.InstancedMesh(outerG, m.goldAnod(), N / 2);
  inner.name = 'links-inner';
  outer.name = 'links-outer';
  const g = scaled(inner, outer);
  driveChain(g, 0);
  inner.computeBoundingSphere();
  outer.computeBoundingSphere();
  return g;
}

const mtx = new THREE.Matrix4();
const q = new THREE.Quaternion();
const one = V(1, 1, 1);
const zAxis = V(0, 0, 1);
let pathCache: ReturnType<typeof chainPath> | null = null;
/** Moves the chain links round their path by the rear wheel angle. */
function driveChain(obj: THREE.Object3D, angle: number): void {
    const path = (pathCache ??= chainPath());
    const N = LINKS;
    const p = path.pitch;
    const shift = angle * RR_EFF;
    const ins = obj.getObjectByName('links-inner') as THREE.InstancedMesh | undefined;
    const outs = obj.getObjectByName('links-outer') as THREE.InstancedMesh | undefined;
    if (!ins || !outs) return;
    for (let i = 0; i < N; i++) {
      const a = path.at(i * p + shift);
      const b = path.at((i + 1) * p + shift);
      q.setFromAxisAngle(zAxis, Math.atan2(b[1] - a[1], b[0] - a[0]));
      mtx.compose(V(a[0], a[1], CHAIN_Z), q, one);
      (i % 2 === 0 ? ins : outs).setMatrixAt(i >> 1, mtx);
    }
    ins.instanceMatrix.needsUpdate = true;
    outs.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ engine

function engine(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const cs = new THREE.Shape();
  cs.moveTo(645, 222);
  cs.lineTo(948, 212);
  cs.quadraticCurveTo(1004, 212, 1006, 262);
  cs.lineTo(1006, 352);
  cs.lineTo(936, 436);
  cs.lineTo(722, 548);
  cs.lineTo(648, 540);
  cs.quadraticCurveTo(614, 532, 614, 498);
  cs.lineTo(614, 300);
  cs.quadraticCurveTo(614, 226, 645, 222);
  const caseG = extrudeCentered(cs, 270, { bevel: 6, curveSegments: 12 });
  const block = toEngine(extrudeCentered(roundedRect(172, 205, 14), 380, { bevel: 5 }).translate(0, 208, 0));
  const head = toEngine(extrudeCentered(roundedRect(190, 88, 12), 372, { bevel: 5 }).translate(0, 354, 0));
  g.add(M(mergeAll([caseG, block, head]), m.engine()));
  // Cooling ribs on the head and the block.
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) ribs.push(toEngine(extrudeCentered(roundedRect(176, 3, 1), 386, { bevel: 0.6 }).translate(0, 128 + i * 30, 0)));
  g.add(M(mergeAll(ribs), m.engine()));
  // Cam cover, coils, covers.
  g.add(M(toEngine(extrudeCentered(roundedRect(168, 62, 26), 356, { bevel: 6 }).translate(0, 424, 0)), m.satinBlack()));
  const coils: THREE.BufferGeometry[] = [];
  for (const z of CYL_Z) coils.push(toEngine(extrudeCentered(roundedRect(32, 30, 6), 46, { bevel: 2 }).translate(-10, 466, z)));
  g.add(M(mergeAll(coils), m.caliper()));
  g.add(M(mergeAll([dome(104, 30, 700, 420, 135, 1), dome(76, 26, CRANK.x, CRANK.y, -135, -1), dome(52, 18, CRANK.x, CRANK.y, 135, 1)]), m.magnesium()));
  g.add(
    M(
      mergeAll([
        boltRing(11, 98, 700, 420, 135, 1, 3.6, 3.5),
        boltRing(8, 70, CRANK.x, CRANK.y, -135, -1, 3.6, 3.5),
        boltRing(5, 47, CRANK.x, CRANK.y, 135, 1, 3, 3),
      ]),
      m.zinc(),
    ),
  );
  // Oil sump with fins and the oil filter.
  const sump = extrudeCentered(roundedRect(250, 34, 8), 210, { bevel: 3 });
  sump.translate(840, 200, 0);
  const fins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const f = extrudeCentered(roundedRect(240, 10, 3), 3, { bevel: 0.5 });
    f.translate(840, 186, -90 + i * 30);
    fins.push(f);
  }
  g.add(M(mergeAll([sump, ...fins]), m.engine()));
  const filter = rod(V(985, 245, 60), V(1030, 238, 60), 34, 34, 28);
  g.add(M(filter, m.gloss()));
  return scaled(g);
}

function crankshaft(m: Mats): THREE.Object3D {
  const a0 = Math.PI / 2 - TILT;
  const r = STROKE / 2;
  const geos: THREE.BufferGeometry[] = [zCyl(20, -200, 200, 24)];
  CYL_Z.forEach((z, i) => {
    const a = a0 + (i === 0 || i === 3 ? 0 : Math.PI);
    const px = r * Math.cos(a);
    const py = r * Math.sin(a);
    geos.push(zCyl(18, z - 12, z + 12, 20, px, py));
    for (const side of [-1, 1]) {
      const w = new THREE.Shape();
      w.absarc(0, 0, 50, a + Math.PI - 1.1, a + Math.PI + 1.1, false);
      w.absarc(px, py, 22, a - 1.4, a + 1.4, false);
      w.closePath();
      geos.push(extrudeCentered(w, 12, { bevel: 1, curveSegments: 16 }).translate(0, 0, z + side * 18));
    }
  });
  return scaled(M(mergeAll(geos), m.steel()));
}

const A0 = Math.PI / 2 - TILT;
const UCYL = V(Math.cos(A0), Math.sin(A0), 0);

function pistons(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const u = UCYL;
  const pistonG = (): THREE.BufferGeometry => {
    const p = new THREE.CylinderGeometry(BORE / 2 - 1, BORE / 2 - 1, 42, 32);
    const rings = [8, 14].map((y) => new THREE.TorusGeometry(BORE / 2 - 0.6, 0.9, 6, 32).rotateX(Math.PI / 2).translate(0, y, 0));
    return mergeAll([p, ...rings]);
  };
  const rodG = (): THREE.BufferGeometry =>
    mergeAll([extrudeCentered(roundedRect(16, ROD, 6), 12, { bevel: 1 }).translate(0, ROD / 2, 0), zCyl(17, -9, 9, 20), zCyl(11, -9, 9, 16, 0, ROD)]);
  CYL_Z.forEach((z, i) => {
    const pm = M(pistonG(), m.polishedAlu());
    pm.name = `piston${i}`;
    pm.quaternion.setFromUnitVectors(V(0, 1, 0), u);
    const rm = M(rodG(), m.steel());
    rm.name = `rod${i}`;
    rm.position.z = z;
    pm.position.z = z;
    g.add(pm, rm);
  });
  const root = scaled(g);
  drivePistons(root, 0);
  return root;
}

/** Slider-crank: piston and con rod positions for the crank angle. */
function drivePistons(obj: THREE.Object3D, angle: number): void {
    const r = STROKE / 2;
    const a0 = A0;
    const u = UCYL;
    CYL_Z.forEach((_z, i) => {
      const ps = angle + (i === 0 || i === 3 ? 0 : Math.PI);
      const pin = V(r * Math.cos(a0 + ps), r * Math.sin(a0 + ps), 0);
      const d = r * Math.cos(ps) + Math.sqrt(ROD * ROD - r * r * Math.sin(ps) ** 2);
      const top = u.clone().multiplyScalar(d);
      const pm = obj.getObjectByName(`piston${i}`);
      const rm = obj.getObjectByName(`rod${i}`);
      if (pm) pm.position.set(top.x + u.x * 14, top.y + u.y * 14, pm.position.z);
      if (rm) {
        rm.position.set(pin.x, pin.y, rm.position.z);
        rm.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(pin).normalize());
      }
    });
}

function radiator(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const core = new THREE.BoxGeometry(40, 330, 340);
  const fins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) fins.push(new THREE.BoxGeometry(3, 1.6, 336).translate(21, -160 + i * 8.2, 0));
  const tanks = [-1, 1].map((sg) => new THREE.BoxGeometry(46, 336, 20).translate(0, 0, sg * 180));
  const place = (geo: THREE.BufferGeometry): THREE.BufferGeometry => geo.rotateZ((15 * Math.PI) / 180).translate(1112, 572, 0);
  g.add(M(place(mergeAll([core, ...fins])), m.radiator()));
  g.add(M(place(mergeAll(tanks)), m.alu()));
  const hoses = mergeAll([tube([V(1080, 735, 150), V(1050, 720, 165), V(990, 690, 160)], 13, 16, 12), tube([V(1150, 420, -150), V(1100, 360, -170), V(1000, 300, -150)], 13, 16, 12)]);
  g.add(M(hoses, m.rubber()));
  return scaled(g);
}

/** Heat colours along an exhaust pipe (TubeGeometry: rings of radial+1 vertices along the length). */
function heatTint(g: THREE.TubeGeometry, start = 0): THREE.BufferGeometry {
  const { tubularSegments, radialSegments } = g.parameters;
  const stops: [number, THREE.Color][] = [
    [0, new THREE.Color('#d0a050')],
    [0.12, new THREE.Color('#8a5aa0')],
    [0.24, new THREE.Color('#4f6bb0')],
    [0.4, new THREE.Color('#b9a582')],
    [0.6, new THREE.Color('#a6a9ae')],
    [1, new THREE.Color('#9da1a6')],
  ];
  const col = (t: number): THREE.Color => {
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) return stops[i - 1][1].clone().lerp(stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    }
    return stops[stops.length - 1][1].clone();
  };
  const colors: number[] = [];
  for (let i = 0; i <= tubularSegments; i++) {
    const c = col(start + (1 - start) * (i / tubularSegments));
    for (let j = 0; j <= radialSegments; j++) colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

/** Rounded-hexagon silencer from a (inlet) to b (outlet): carbon body, titanium inlet cone, clamp and cap. */
function silencer(g: THREE.Group, m: Mats, a: THREE.Vector3, b: THREE.Vector3): void {
  const len = a.distanceTo(b);
  const hex = (r: number, q: number, th: number): [number, number] => {
    // Superelliptic hexagon-ish outline, a little taller than wide.
    const k = 1 + 0.07 * Math.cos(6 * th);
    return [r * 1.08 * k * Math.cos(th), r * 0.9 * k * Math.sin(th) * q];
  };
  const body = surface(48, 24, (u, v) => {
    const th = u * Math.PI * 2;
    const r = 58 - 6 * v; // slight taper towards the outlet
    const [y, z] = hex(r, 1, th);
    return V(v * len * 0.86, y, z);
  }, true);
  const cone = surface(32, 12, (u, v) => {
    const th = u * Math.PI * 2;
    const r = 31 + (58 - 31) * (v * v * (3 - 2 * v));
    const [y, z] = hex(r, 1, th);
    return V(-60 + v * 60, y, z);
  }, true);
  const capOuter = surface(48, 6, (u, v) => {
    const th = u * Math.PI * 2;
    const [y, z] = hex(52 - 10 * v * v, 1, th);
    // Angled cut: the cap is longer at the top.
    return V(len * 0.86 + v * (34 + 16 * Math.sin(th)), y, z);
  }, true);
  const capFace = surface(48, 1, (u, v) => {
    const th = u * Math.PI * 2;
    const [y, z] = hex(42 * (1 - v), 1, th);
    return V(len * 0.86 + 34 + 16 * Math.sin(th) * (1 - v), y, z);
  }, true);
  const clamp = surface(48, 2, (u, v) => {
    const th = u * Math.PI * 2;
    const [y, z] = hex(59.5, 1, th);
    return V(14 + v * 18, y, z);
  }, true);
  const outlet = zCyl(26, 0, 46, 28).rotateY(Math.PI / 2).translate(len * 0.86 + 20, 4, 0);
  const inner = zCyl(22, 0, 47, 28).rotateY(Math.PI / 2).translate(len * 0.86 + 20, 4, 0);
  const rivets: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const th = (i / 8) * Math.PI * 2;
    const [y, z] = hex(53, 1, th);
    rivets.push(new THREE.SphereGeometry(2.4, 8, 6).translate(len * 0.86 + 12, y, z));
  }
  const grp = new THREE.Group();
  grp.add(M(body, m.carbon()));
  grp.add(M(mergeAll([cone, clamp, capOuter]), m.titanium()));
  grp.add(M(mergeAll([capFace, inner]), m.satinBlack()));
  grp.add(M(mergeAll([outlet, ...rivets]), m.polishedAlu()));
  for (const o of grp.children) {
    const mesh = o as THREE.Mesh;
    if (!mesh.geometry.getAttribute('color') && (mesh.material as THREE.MeshStandardMaterial).vertexColors) {
      const n = mesh.geometry.getAttribute('position').count;
      mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(0.66), 3));
    }
  }
  grp.position.copy(a);
  grp.quaternion.setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize());
  g.add(grp);
}

function exhaust(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const ti = m.titanium();
  const port = enginePt(362, 92, 0);
  for (const z of CYL_Z) {
    const pts = [V(port.x - 6, port.y + 4, z), V(port.x + 26, port.y - 50, z * 0.96), V(1096, 430, z * 0.86), V(1078, 300, z * 0.7), V(1030, 212, z * 0.52), V(930, 172, z * 0.36), V(830, 162, z * 0.12)];
    g.add(M(heatTint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 64, 20, 14)), ti));
  }
  const link = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(850, 162, 0), V(720, 166, 20), V(610, 186, 95), V(530, 216, 190), V(500, 226, 214)], false, 'centripetal'), 48, 31, 16);
  g.add(M(heatTint(link, 0.55), ti));
  // Short side silencer under the swingarm: rounded-hexagon carbon can, titanium cone and end cap.
  const a = V(505, 226, 222);
  const b = V(250, 300, 226);
  silencer(g, m, a, b);
  g.add(M(rod(V(380, 268, 226), V(470, 430, 168), 6), m.blackAnod())); // hanger
  // Flange nuts at the ports.
  const nuts: THREE.BufferGeometry[] = [];
  for (const z of CYL_Z) {
    for (const s of [-1, 1]) {
      const n = hexBolt(4, 4, { nut: true });
      n.rotateZ(-TILT - Math.PI / 2);
      n.translate(port.x - 4, port.y + 6, z + s * 26);
      nuts.push(n);
    }
  }
  g.add(M(mergeAll(nuts), m.zinc()));
  return scaled(g);
}

// ------------------------------------------------------------------ front end

function fork(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const gold: THREE.BufferGeometry[] = [];
  const dlc: THREE.BufferGeometry[] = [];
  const black: THREE.BufferGeometry[] = [];
  const alu: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const z = sg * 105;
    dlc.push(toFork(rod(V(0, 40, z), V(0, 330, z), 21.5, 21.5, 28)));
    gold.push(toFork(rod(V(0, 300, z), V(0, 740, z), 28, 28, 32)));
    gold.push(toFork(rod(V(0, 296, z), V(0, 306, z), 31, 31, 32)));
    // Axle lug with the radial caliper mounts.
    black.push(toFork(rod(V(0, -36, z), V(0, 72, z), 26, 25, 24)));
    black.push(toFork(zCyl(27, z - 18, z + 18, 24)));
    black.push(toFork(sweepBox([V(-10, 40, z - sg * 4), V(-62, 70, z - sg * 18), V(-92, 92, z - sg * 28)], () => ({ w: 14, h: 26 }), { n: 4, segs: 10 })));
    // Preload adjuster on top.
    alu.push(toFork(rod(V(0, 740, z), V(0, 756, z), 22, 18, 6)));
  }
  // Triple clamps (lower and upper) round the tubes and the steering stem.
  const clamp = (t: number, th: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-OFFSET - 34, -60);
    s.lineTo(18, -142);
    s.quadraticCurveTo(44, -142, 40, -105);
    s.lineTo(40, 105);
    s.quadraticCurveTo(44, 142, 18, 142);
    s.lineTo(-OFFSET - 34, 60);
    s.quadraticCurveTo(-OFFSET - 50, 0, -OFFSET - 34, -60);
    for (const z of [-105, 105]) s.holes.push(circlePath(26, 0, z));
    const e = extrudeCentered(s, th, { bevel: 2.5, curveSegments: 16 });
    e.rotateX(Math.PI / 2);
    e.translate(0, t, 0);
    return toFork(e);
  };
  alu.push(clamp(560, 38));
  alu.push(clamp(706, 24));
  black.push(toFork(rod(V(-OFFSET, 718, 0), V(-OFFSET, 732, 0), 18, 18, 6)));
  g.add(M(mergeAll(gold), m.goldAnod()));
  g.add(M(mergeAll(dlc), m.dlc()));
  g.add(M(mergeAll(black), m.blackAnod()));
  g.add(M(mergeAll(alu), m.polishedAlu()));
  g.add(M(zCyl(11, -130, 130, 20, FW.x, FW.y), m.steel())); // front axle
  return scaled(g);
}

function bars(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const black: THREE.BufferGeometry[] = [];
  const grips: THREE.BufferGeometry[] = [];
  const levers: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const c = forkPt(650, sg * 105);
    black.push(rod(V(c.x, c.y, sg * 70), V(c.x, c.y, sg * 135), 34, 34, 24));
    const end = V(c.x - 70, c.y - 34, sg * 345);
    black.push(rod(V(c.x, c.y, sg * 120), V(c.x - 30, c.y - 14, sg * 210), 11));
    grips.push(rod(V(c.x - 30, c.y - 14, sg * 210), end, 16, 16, 18));
    // Lever in front of the grip and the reservoir.
    levers.push(tube([V(c.x - 14, c.y - 6, sg * 215), V(c.x + 30, c.y - 8, sg * 260), V(c.x + 18, c.y - 24, sg * 330)], 4, 16, 8));
    levers.push(rod(V(c.x - 5, c.y + 10, sg * 200), V(c.x - 8, c.y + 50, sg * 200), 12, 11, 16));
  }
  g.add(M(mergeAll(black), m.blackAnod()));
  g.add(M(mergeAll(grips), m.rubber()));
  g.add(M(mergeAll(levers), m.polishedAlu()));
  // TFT dash.
  const dash = new THREE.BoxGeometry(34, 92, 150);
  dash.rotateZ(-0.75);
  dash.translate(1182, 958, 0);
  g.add(M(dash, m.gloss()));
  const screen = new THREE.PlaneGeometry(76, 128);
  screen.rotateY(-Math.PI / 2);
  screen.rotateZ(-0.75);
  screen.translate(1164, 945, 0);
  const sm = m.led();
  if (!m.ghost) {
    const mat = sm as THREE.MeshStandardMaterial;
    mat.color.set('#0c0f14');
    mat.userData.glow = new THREE.Color('#2a6fd6').multiplyScalar(0.5);
    mat.emissive.copy(mat.userData.glow as THREE.Color);
  }
  g.add(M(screen, sm));
  return scaled(g);
}

function fender(m: Mats): THREE.Object3D {
  const r = F_TYRE + 22;
  const geo = surface(10, 40, (u, v) => {
    const a = THREE.MathUtils.degToRad(28 + v * 100);
    const z = (u - 0.5) * 132;
    const rr = r + 14 * (1 - (2 * (u - 0.5)) ** 2);
    return V(rr * Math.cos(a), rr * Math.sin(a), z);
  });
  return scaled(M(toFork(geo), m.red()));
}

// ------------------------------------------------------------------ bodywork

/** Points of a side-view outline moved up by dy (for stripes that follow an edge). */
const lift = (pts: P2[], dy: number): P2[] => pts.map(([x, y]) => [x, y + dy]);

/** Outline of the headlight 'eye' on the +z side of the nose (side view). */
const EYE_TOP: P2[] = [[1392, 888], [1470, 868], [1534, 842], [1582, 816]];
const EYE_LOW: P2[] = [[1410, 800], [1480, 778], [1540, 784], [1584, 806]];

/**
 * Twin headlight units: a chrome reflector bowl in a black bezel, two LED projector modules each, the
 * daytime light strip along the top edge and a clear glass cover standing proud of the nose.
 */
function headlights(g: THREE.Group, m: Mats): void {
  const top = curve2(EYE_TOP);
  const low = curve2(EYE_LOW);
  const inset = (dy0: number, dy1: number): [ReturnType<typeof curve2>, ReturnType<typeof curve2>] => [
    curve2(EYE_LOW.map(([x, y], i) => [x, y + dy0 * (1 - i / 4)] as P2)),
    curve2(EYE_TOP.map(([x, y], i) => [x, y - dy1 * (1 - i / 4)] as P2)),
  ];
  // Black housing (the whole eye), then the chrome reflector inside it.
  g.add(M(hullPanel(FAIR, low, top, { mode: 'side', off: 0.6, edge: 0, nu: 28, nv: 8, mirror: true }), m.gloss()));
  const [rl, rt] = inset(10, 16);
  g.add(M(hullPanel(FAIR, rl, rt, { mode: 'side', off: 1.2, edge: 0, nu: 24, nv: 6, mirror: true }), m.lampChrome()));
  // DRL: a sharp light line just under the top edge, and a short one along the bottom.
  const [dl, dt] = inset(0, 6);
  void dl;
  const drlB = curve2(EYE_TOP.map(([x, y], i) => [x, y - (6 + 9) * (1 - i / 4) - 1] as P2));
  g.add(M(hullPanel(FAIR, drlB, dt, { mode: 'side', off: 1.8, edge: 0, nu: 30, nv: 1, mirror: true }), m.led()));
  const lowA = curve2(EYE_LOW.slice(0, 3).map(([x, y]) => [x + 10, y + 3] as P2));
  const lowB = curve2(EYE_LOW.slice(0, 3).map(([x, y]) => [x + 10, y + 7] as P2));
  g.add(M(hullPanel(FAIR, lowA, lowB, { mode: 'side', off: 1.8, edge: 0, nu: 16, nv: 1, mirror: true }), m.led()));
  // Projector modules: chrome ring, dark lens.
  const rings: THREE.BufferGeometry[] = [];
  const lenses: THREE.BufferGeometry[] = [];
  for (const [x, y, r] of [[1450, 826, 17], [1503, 814, 14]] as [number, number, number][]) {
    const th = thetaAt(FAIR, x, y);
    const p = hullPoint(FAIR, x, th, 1.2);
    const n = hullNormal(FAIR, x, th);
    // Projectors look forward: lean the axis from the surface normal towards +x.
    const ax = n.clone().lerp(V(1, 0, 0), 0.45).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ax);
    const ring = new THREE.CylinderGeometry(r + 3, r + 4, 5, 32, 1, true);
    ring.translate(0, 2.5, 0);
    const dome = new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 0.42, 1);
    dome.translate(0, 3, 0);
    for (const [geo, list] of [[ring, rings], [dome, lenses]] as [THREE.BufferGeometry, THREE.BufferGeometry[]][]) {
      geo.applyQuaternion(q);
      geo.translate(p.x, p.y, p.z);
      list.push(geo, mirrorZ(geo));
    }
  }
  g.add(M(mergeAll(rings), m.chrome()));
  g.add(M(mergeAll(lenses), m.projLens()));
  // Clear glass cover with its walls down to the nose.
  g.add(M(hullPanel(FAIR, low, top, { mode: 'side', off: 8, edge: 7.4, nu: 28, nv: 8, mirror: true }), m.lampGlass()));
  // Front indicators in the side fairing.
  const ia = curve2([[1352, 672], [1398, 700]]);
  const ib = curve2([[1346, 683], [1392, 711]]);
  g.add(M(hullPanel(FAIR, ia, ib, { mode: 'side', off: 1.5, edge: 1.5, nu: 6, nv: 2, mirror: true }), m.amberLed()));
}

/** Angular black mirror pods on slim stalks, glass towards the rider. */
function mirrors(g: THREE.Group, m: Mats): void {
  const th = 0.5;
  const p = hullPoint(FAIR, 1345, th, 0);
  const n = hullNormal(FAIR, 1345, th);
  const elbow = p.clone().addScaledVector(n, 34).add(V(-6, 26, 0));
  const c = elbow.clone().add(V(-14, 30, 52));
  const pod = extrudeCentered(roundedRect(112, 46, 16), 42, { bevel: 7, curveSegments: 6 });
  // Taper: narrower towards the bike.
  const pos = pod.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const k = 1 - 0.22 * ((z + 21) / 42);
    pos.setY(i, pos.getY(i) * (1 - 0.3 * ((pos.getX(i) + 56) / 112)) * 1);
    pos.setX(i, pos.getX(i) * k);
  }
  pod.computeVertexNormals();
  pod.rotateY(Math.PI / 2); // length across the bike
  pod.rotateZ(-0.12);
  pod.translate(c.x, c.y, c.z + 30);
  const glass = new THREE.PlaneGeometry(92, 32);
  glass.rotateY(-Math.PI / 2);
  glass.rotateX(-0.12);
  glass.translate(c.x - 22, c.y + 1, c.z + 30);
  const stalk = mergeAll([rod(p, elbow, 7, 6, 12), rod(elbow, c.clone().add(V(-4, 0, 4)), 6, 5, 12)]);
  g.add(M(mergeAll([pod, mirrorZ(pod)]), m.gloss()));
  g.add(M(mergeAll([glass, mirrorZ(glass)]), m.chrome()));
  g.add(M(mergeAll([stalk, mirrorZ(stalk)]), m.blackAnod()));
}

function nose(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const red = m.red();
  g.add(M(hullPanel(FAIR, curve2(NOSE_EDGE), null, { mode: 'over', nu: 72, nv: 44, edge: 6 }), red));
  // Chin under the beak (with the opening towards the radiator behind it).
  g.add(M(hullPanel(FAIR, curve2([[1440, 726], [1470, 712], [1520, 722], [1562, 760], [1592, 803]]), null, { mode: 'under', nu: 24, nv: 16, off: -3, edge: 4 }), m.satinBlack()));
  headlights(g, m);
  // Ram-air intake slot in the tip.
  const intake = new THREE.SphereGeometry(1, 28, 14);
  intake.scale(8, 10, 26);
  intake.translate(1590, 800, 0);
  g.add(M(intake, m.satinBlack()));
  mirrors(g, m);
  return scaled(g);
}

/** Top of the screen in side view (rear edge rising, then down to the nose). */
const SCREEN_TOP = curve2([[1138, 905], [1200, 1070], [1268, 1158], [1345, 1128], [1420, 1048], [1480, 935]]);

function screenGeo(phi0: number, phi1: number, off: number): THREE.BufferGeometry {
  const thS = 0.92;
  const topAt = (x: number): number => {
    // Invert the arc-length curve by sampling (monotonic in x).
    let best = 0;
    let dmin = 1e9;
    for (let i = 0; i <= 200; i++) {
      const [px] = SCREEN_TOP(i / 200);
      if (Math.abs(px - x) < dmin) {
        dmin = Math.abs(px - x);
        best = i / 200;
      }
    }
    return SCREEN_TOP(best)[1];
  };
  const tops: number[] = [];
  const N = 40;
  for (let i = 0; i <= N; i++) tops.push(topAt(1140 + (i / N) * 338));
  return surface(36, N, (u, v) => {
    const x = 1140 + v * 338;
    const b = hullPoint(FAIR, x, thS, 2 + off);
    const s = hullPoint(FAIR, x, Math.PI / 2, 4 + off);
    const yt = Math.max(tops[Math.round(v * N)], s.y) + off;
    const phi = phi0 + (phi1 - phi0) * u;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    const e = 2.6;
    const k = Math.pow(Math.abs(sn), 2 / e);
    return V(x, b.y + (yt - b.y) * k, b.z * (1 - 0.18 * k) * Math.sign(c) * Math.pow(Math.abs(c), 2 / e));
  });
}

function screen(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  g.add(M(screenGeo(0, Math.PI, 0), m.screen()));
  // Black screen-printed border along the lower edges.
  g.add(M(mergeAll([screenGeo(0, 0.2, 0.6), screenGeo(Math.PI - 0.2, Math.PI, 0.6)]), m.gloss()));
  return scaled(g);
}

/** Vent in the side panel: a dark opening crossed by three body-coloured louvres. */
function vent(): THREE.BufferGeometry[] {
  const A0: P2 = [1150, 425];
  const A1: P2 = [1222, 600];
  const B0: P2 = [1218, 408];
  const B1: P2 = [1292, 584];
  const a = line2(A0, A1);
  const b = line2(B0, B1);
  const dark = hullPanel(FAIR, a, b, { mode: 'side', off: 0.7, edge: 0, nu: 10, nv: 6 });
  const louvres: THREE.BufferGeometry[] = [];
  for (const t of [0.2, 0.47, 0.74]) {
    louvres.push(hullPanel(FAIR, line2(a(t), a(t + 0.09)), line2(b(t), b(t + 0.09)), { mode: 'side', off: 5, edge: 5, nu: 2, nv: 6 }));
  }
  return [dark, mergeAll(louvres)];
}

function side(m: Mats, left: boolean): THREE.Object3D {
  const g = new THREE.Group();
  const flip = (geo: THREE.BufferGeometry): THREE.BufferGeometry => (left ? mirrorZ(geo) : geo);
  g.add(M(flip(hullPanel(FAIR, curve2(SIDE_LOW), curve2(SIDE_TOP), { mode: 'side', nu: 110, nv: 40, edge: 6 })), m.red()));
  const [dark, louvres] = vent();
  g.add(M(flip(dark), m.satinBlack()));
  g.add(M(flip(louvres), m.red()));
  // White pinstripe following the lower edge.
  const low: P2[] = [[690, 352], [800, 312], [1000, 308], [1140, 340], [1200, 410], [1240, 482]];
  g.add(M(flip(hullPanel(FAIR, curve2(low), curve2(lift(low, 7)), { mode: 'side', off: 0.6, edge: 0, nu: 60, nv: 1 })), m.white()));
  return scaled(g);
}

function belly(m: Mats): THREE.Object3D {
  const edge = curve2([[640, 306], [800, 276], [1000, 272], [1140, 304], [1205, 372]]);
  return scaled(M(hullPanel(FAIR, edge, null, { mode: 'under', off: -2, nu: 48, nv: 28, edge: 5 }), m.carbon()));
}

function tank(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  g.add(M(shell(TANK, { mode: 'closed', x0: 575, x1: 1128, nu: 64, nv: 56 }), m.red()));
  // Flush aero fuel cap: polished ring, black lid, four screws.
  const top = hullPoint(TANK, 905, Math.PI / 2, 0);
  const capG = (r: number, h: number): THREE.BufferGeometry => zCyl(r, 0, h, 40).rotateX(-Math.PI / 2).translate(905, top.y - 1, 0);
  g.add(M(capG(40, 3), m.polishedAlu()));
  g.add(M(capG(30, 3.6), m.gloss()));
  const screws: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    screws.push(zCyl(2.6, 0, 4, 10).rotateX(-Math.PI / 2).translate(905 + 35 * Math.cos(a), top.y, 35 * Math.sin(a)));
  }
  g.add(M(mergeAll(screws), m.zinc()));
  return scaled(g);
}

function seat(m: Mats): THREE.Object3D {
  return scaled(M(shell(SEAT, { mode: 'closed', x0: 222, x1: 612, nu: 48, nv: 36 }), m.seat()));
}

function tail(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const edge = curve2(TAIL_EDGE);
  g.add(M(hullPanel(TAIL, edge, null, { mode: 'over', nu: 72, nv: 36, edge: 6 }), m.red()));
  // Undertray between the lower edges.
  g.add(
    M(
      surface(48, 8, (u, v) => {
        const [x, y] = edge(u * 0.97);
        const p = hullPoint(TAIL, x, thetaAt(TAIL, x, y), -4);
        return V(x, p.y - 4 - 10 * Math.sin(Math.PI * v), p.z * (1 - 2 * v));
      }),
      m.satinBlack(),
    ),
  );
  // LED tail light strips under the tip.
  const la = curve2(lift(TAIL_EDGE.slice(0, 3), 5));
  const lb = curve2(lift(TAIL_EDGE.slice(0, 3), 13));
  g.add(M(hullPanel(TAIL, la, lb, { mode: 'side', off: 0.8, edge: 0, nu: 20, nv: 1, mirror: true }), m.tailLed()));
  // Number plate hanger with the plate light and the plate holder.
  const hanger = sweepBox([V(90, 958, 0), V(-30, 930, 0), V(-140, 858, 0), V(-196, 800, 0)], (t) => ({ w: 74 - t * 20, h: 12 }), { n: 4, segs: 24 });
  g.add(M(hanger, m.satinBlack()));
  const plate = new THREE.BoxGeometry(6, 150, 200);
  plate.rotateZ(-0.25);
  plate.translate(-212, 735, 0);
  g.add(M(plate, m.gloss()));
  const ind: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) ind.push(rod(V(-150, 852, sg * 30), V(-160, 852, sg * 72), 7, 6, 14));
  g.add(M(mergeAll(ind), m.blackAnod()));
  return scaled(g);
}

function rearsets(m: Mats): THREE.Object3D {
  const g = new THREE.Group();
  const plates: THREE.BufferGeometry[] = [];
  const pegs: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const s = new THREE.Shape();
    s.moveTo(-40, -22);
    s.quadraticCurveTo(0, -40, 40, -10);
    s.lineTo(70, 40);
    s.quadraticCurveTo(60, 60, 40, 46);
    s.lineTo(-30, 18);
    s.quadraticCurveTo(-52, 0, -40, -22);
    s.holes.push(circlePath(10, 10, 0), circlePath(8, 52, 36));
    const p = extrudeCentered(s, 8, { bevel: 1.2, curveSegments: 12 });
    p.translate(500, 420, sg * 166);
    plates.push(p);
    pegs.push(zCyl(11, sg * 170, sg * 230, 20, 470, 410));
    // Shift lever (left) / brake lever (right).
    pegs.push(tube([V(500, 412, sg * 176), V(560, 396, sg * 188), V(600, 410, sg * 196)], 4.5, 12, 8));
  }
  g.add(M(mergeAll(plates), m.blackAnod()));
  g.add(M(mergeAll(pegs), m.polishedAlu()));
  return scaled(g);
}

// ------------------------------------------------------------------ part list

const meta = (name: [string, string], material: [string, string], func: [string, string], dims: [string, string, string][], label?: [string, string]): PartMeta => ({
  name: L(...name),
  label: label ? L(...label) : undefined,
  material: L(...material),
  func: L(...func),
  dims: dims.map(([bg, en, value]) => ({ label: L(bg, en), value })),
});

const rearW = { x: RW.x, y: RW.y };
export function makeParts(): PartDef[] {
  const path = chainPath();
  return [
    {
      id: 'frame',
      meta: meta(['Рама', 'Frame'], ['Алуминиева сплав, лят и пресован профил', 'Aluminium alloy, cast and extruded'], ['Двойна гредова рама: свързва главата на кормилото с оста на махалото и носи двигателя.', 'Twin-spar frame: links the steering head to the swingarm pivot and carries the engine.'], [['Маса', 'Mass', '≈ 10 kg'], ['Ъгъл на кормилото', 'Rake', '24°']]),
      build: (c) => frame(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: [0, 0, 0], order: 0 },
      fixed: true,
    },
    {
      id: 'crankshaft',
      meta: meta(['Колянов вал', 'Crankshaft'], ['Кована стомана 42CrMo4, азотирана', 'Forged steel 42CrMo4, nitrided'], ['Превръща движението на буталата във въртене. Плосък вал: шийки 1 и 4 са срещу 2 и 3 (180°).', 'Turns the motion of the pistons into rotation. Flat-plane crank: pins 1 and 4 are opposite 2 and 3 (180°).'], [['Ход', 'Stroke', `${STROKE} mm`], ['Макс. обороти', 'Max speed', '14 000 min⁻¹']]),
      build: (c) => crankshaft(bikeMaterials(c.materials)),
      body: 'crank',
      position: [0, 0, 0],
      explode: { offset: sc(0, -420, 0), order: 4 },
    },
    {
      id: 'pistons',
      meta: meta(['Бутала и мотовилки', 'Pistons and con rods'], ['Кован алуминий, титанови мотовилки', 'Forged aluminium, titanium con rods'], ['Налягането на горенето бута буталата; мотовилките предават силата на коляновия вал.', 'The combustion pressure pushes the pistons; the con rods pass the force to the crankshaft.'], [['Диаметър', 'Bore', `${BORE} mm`], ['Работен обем', 'Displacement', '999 cm³']], ['Бутала', 'Pistons']),
      build: (c) => pistons(bikeMaterials(c.materials)),
      body: 'crank',
      drive: drivePistons,
      position: [0, 0, 0],
      explode: { offset: sc(0, -420, 0), order: 4 },
    },
    {
      id: 'engine',
      meta: meta(['Двигател', 'Engine'], ['Алуминиев картер и блок, магнезиеви капаци', 'Aluminium crankcase and block, magnesium covers'], ['Редови четирицилиндров, четиритактов, течно охлаждане. Носещ елемент на рамата.', 'Inline four, four-stroke, liquid-cooled. A stressed member of the frame.'], [['Работен обем', 'Displacement', '999 cm³'], ['Мощност', 'Power', '≈ 150 kW'], ['Наклон на цилиндрите', 'Cylinder tilt', '32°']]),
      build: (c) => engine(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, -420, 0), order: 4 },
    },
    {
      id: 'sprocketF',
      meta: meta(['Предно зъбно колело', 'Front sprocket'], ['Закалена стомана', 'Hardened steel'], [`Задвижващото колело на веригата, на изходящия вал на скоростната кутия (z = ${Z_F}).`, `The driving sprocket of the chain, on the gearbox output shaft (z = ${Z_F}).`], [['Зъби', 'Teeth', `${Z_F}`], ['Стъпка', 'Pitch', '15.875 mm (520)']], ['Пиньон', 'Front sprocket']),
      build: (c) => scaled(sprocket(bikeMaterials(c.materials), Z_F, RF_EFF, CHAIN_Z, path.phaseF, false)),
      body: 'cs',
      position: [0, 0, 0],
      explode: { offset: sc(0, 0, -260), order: 2 },
    },
    {
      id: 'radiator',
      meta: meta(['Радиатор', 'Radiator'], ['Алуминий', 'Aluminium'], ['Охлажда течността на двигателя с въздуха, който минава през него.', 'Cools the engine coolant with the air flowing through it.'], [['Площ', 'Area', '≈ 0.13 m²']]),
      build: (c) => radiator(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(300, 60, 0), order: 2 },
    },
    {
      id: 'exhaust',
      meta: meta(['Ауспух', 'Exhaust'], ['Титан, карбонов заглушител', 'Titanium, carbon silencer'], ['Четири колектора се събират в един (4-2-1) и извеждат газовете към късия страничен заглушител.', 'Four headers merge into one (4-2-1) and lead the gases to the short side silencer.'], [['Колектори', 'Headers', 'ø 40 mm'], ['Маса', 'Mass', '≈ 5 kg']]),
      build: (c) => exhaust(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, -280, 160), order: 3 },
    },
    {
      id: 'swingarm',
      meta: meta(['Махало', 'Swingarm'], ['Алуминиева сплав', 'Aluminium alloy'], ['Носи задното колело и се люлее около оста си; така колелото следва неравностите.', 'Carries the rear wheel and swings about its pivot, so the wheel follows the road.'], [['Дължина', 'Length', '≈ 590 mm']]),
      build: (c) => swingarm(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(-300, -60, 0), order: 3 },
    },
    {
      id: 'shock',
      meta: meta(['Заден амортисьор', 'Rear shock'], ['Стомана, алуминий, газ азот', 'Steel, aluminium, nitrogen gas'], ['Пружината носи тежестта, а хидравликата гаси люлеенето. Лостовият механизъм прави окачването прогресивно.', 'The spring carries the weight and the damper stops the bouncing. The linkage makes the suspension progressive.'], [['Ход на колелото', 'Wheel travel', '120 mm'], ['Пружина', 'Spring', '95 N/mm']], ['Амортисьор', 'Shock']),
      build: (c) => shock(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(-80, 380, 0), order: 3 },
    },
    {
      id: 'wheelR',
      meta: meta(['Задно колело', 'Rear wheel'], ['Кована алуминиева джанта, гума 190/55 ZR17', 'Forged aluminium rim, 190/55 ZR17 tyre'], ['Предава тягата на пътя. Гумата е широка заради мощността и наклона в завой.', 'Puts the drive onto the road. The tyre is wide for the power and for leaning into bends.'], [['Гума', 'Tyre', '190/55 ZR17'], ['Радиус', 'Radius', `${R_TYRE} mm`]]),
      build: (c) => wheel(bikeMaterials(c.materials), false),
      body: 'wheelR',
      position: [0, 0, 0],
      explode: { offset: sc(-420, 0, 0), order: 2 },
    },
    {
      id: 'sprocketR',
      meta: meta(['Задно зъбно колело', 'Rear sprocket'], ['Ергал (алуминий 7075), анодиран', 'Ergal (aluminium 7075), anodised'], [`Задвижваното колело на веригата (z = ${Z_R}); i = ${Z_R}/${Z_F}.`, `The driven sprocket of the chain (z = ${Z_R}); i = ${Z_R}/${Z_F}.`], [['Зъби', 'Teeth', `${Z_R}`]], ['Венец', 'Rear sprocket']),
      build: (c) => scaled(sprocket(bikeMaterials(c.materials), Z_R, RR_EFF, CHAIN_Z, path.phaseR, true)),
      body: 'wheelR',
      position: [0, 0, 0],
      explode: { offset: sc(-420, 0, -230), order: 2 },
    },
    {
      id: 'chain',
      meta: meta(['Верига', 'Chain'], ['Стомана, O-пръстени', 'Steel, O-rings'], [`Ролкова верига 520 с ${LINKS} звена: предава въртенето от предното към задното колело.`, `520 roller chain with ${LINKS} links: carries the rotation from the front to the rear sprocket.`], [['Стъпка', 'Pitch', '15.875 mm'], ['Звена', 'Links', `${LINKS}`]]),
      build: (c) => chain(bikeMaterials(c.materials)),
      body: 'wheelR',
      drive: driveChain,
      position: [0, 0, 0],
      explode: { offset: sc(-150, -200, -300), order: 2 },
    },
    {
      id: 'discR',
      meta: meta(['Заден спирачен диск', 'Rear brake disc'], ['Неръждаема стомана', 'Stainless steel'], ['Задната спирачка стабилизира мотора; основната спирачна сила е отпред.', 'The rear brake steadies the bike; most of the braking is done at the front.'], [['Диаметър', 'Diameter', '220 mm']]),
      build: (c) => scaled(brakeDisc(bikeMaterials(c.materials), 110, 76, 92, 24)),
      body: 'wheelR',
      position: [0, 0, 0],
      explode: { offset: sc(-420, 0, 230), order: 2 },
    },
    {
      id: 'caliperR',
      meta: meta(['Заден спирачен апарат', 'Rear caliper'], ['Алуминий', 'Aluminium'], ['Двубутален апарат: притиска накладките към диска.', 'Two-piston caliper: presses the pads onto the disc.'], [['Бутала', 'Pistons', '2']]),
      build: (c) => {
        const k = bikeMaterials(c.materials);
        const g = new THREE.Group();
        const cal = caliper(k, 110, -0.6, 92);
        cal.position.set(rearW.x, rearW.y, 0);
        g.add(cal);
        g.add(M(sweepBox([V(rearW.x, rearW.y, 100), V(rearW.x + 60, rearW.y - 50, 112), V(rearW.x + 80, rearW.y - 76, 112)], () => ({ w: 8, h: 26 }), { n: 4, segs: 8 }), k.blackAnod()));
        return scaled(g);
      },
      position: [0, 0, 0],
      explode: { offset: sc(-300, -120, 200), order: 2 },
    },
    {
      id: 'fork',
      meta: meta(['Предна вилка', 'Front fork'], ['Алуминий, стомана с DLC покритие', 'Aluminium, steel with DLC coating'], ['Обърната (USD) телескопична вилка: дебелите тръби горе са по-твърди на огъване.', 'Upside-down (USD) telescopic fork: the thick tubes at the top are stiffer in bending.'], [['Тръби', 'Tubes', 'ø 43 mm'], ['Ход', 'Travel', '120 mm']]),
      build: (c) => fork(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(320, 220, 0), order: 3 },
    },
    {
      id: 'wheelF',
      meta: meta(['Предно колело', 'Front wheel'], ['Кована алуминиева джанта, гума 120/70 ZR17', 'Forged aluminium rim, 120/70 ZR17 tyre'], ['Управлява мотора и поема по-голямата част от спирачната сила.', 'Steers the bike and takes most of the braking force.'], [['Гума', 'Tyre', '120/70 ZR17'], ['Радиус', 'Radius', `${F_TYRE} mm`]]),
      build: (c) => wheel(bikeMaterials(c.materials), true),
      body: 'wheelF',
      position: [0, 0, 0],
      explode: { offset: sc(420, 0, 0), order: 2 },
    },
    {
      id: 'discsF',
      meta: meta(['Предни спирачни дискове', 'Front brake discs'], ['Неръждаема стомана, плаващи на алуминиеви носачи', 'Stainless steel, floating on aluminium carriers'], ['Два плаващи диска по 330 mm: свободно се разширяват от топлината и не се изкривяват.', 'Two floating 330 mm discs: they expand freely with the heat and do not warp.'], [['Диаметър', 'Diameter', '330 mm']], ['Дискове', 'Discs']),
      build: (c) => {
        const k = bikeMaterials(c.materials);
        return scaled(brakeDisc(k, 165, 116, 75, 42), brakeDisc(k, 165, 116, -75, 42));
      },
      body: 'wheelF',
      position: [0, 0, 0],
      explode: { offset: sc(420, 0, 0), order: 2 },
    },
    {
      id: 'calipersF',
      meta: meta(['Предни спирачни апарати', 'Front calipers'], ['Монолитен алуминий', 'Monoblock aluminium'], ['Радиално закрепени четирибутални апарати: скобата е по-твърда, спирането – по-точно.', 'Radially mounted four-piston calipers: a stiffer mount, more precise braking.'], [['Бутала', 'Pistons', '4 × ø 30 mm']], ['Апарати', 'Calipers']),
      build: (c) => {
        const k = bikeMaterials(c.materials);
        const g = new THREE.Group();
        for (const z of [-75, 75]) {
          const cal = caliper(k, 165, THREE.MathUtils.degToRad(138) + RAKE, z);
          cal.position.set(FW.x, FW.y, 0);
          g.add(cal);
        }
        return scaled(g);
      },
      position: [0, 0, 0],
      explode: { offset: sc(200, 100, 0), order: 2 },
    },
    {
      id: 'fender',
      meta: meta(['Преден калник', 'Front mudguard'], ['Карбон', 'Carbon fibre'], ['Пази вилката и радиатора от камъчета и вода от гумата.', 'Keeps stones and water from the tyre off the fork and radiator.'], [['Маса', 'Mass', '0.3 kg']], ['Калник', 'Mudguard']),
      build: (c) => fender(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(320, 160, 0), order: 1 },
    },
    {
      id: 'bars',
      meta: meta(['Кормило и табло', 'Handlebars and dash'], ['Кован алуминий', 'Forged aluminium'], ['Ниски полукормила (clip-on) на вилката: ездачът е наведен напред, над предното колело.', 'Low clip-on bars on the fork: the rider leans forward over the front wheel.'], [['Ширина', 'Width', '690 mm']], ['Кормило', 'Bars']),
      build: (c) => bars(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(160, 320, 0), order: 1 },
    },
    {
      id: 'subframe',
      meta: meta(['Задна подрамка', 'Subframe'], ['Алуминиеви тръби', 'Aluminium tubes'], ['Носи седалката, опашката и ездача; не поема силите от колелото.', 'Carries the seat, the tail and the rider; it takes no wheel loads.'], [['Маса', 'Mass', '≈ 1.5 kg']]),
      build: (c) => subframe(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(-200, 200, 0), order: 2 },
    },
    {
      id: 'rearsets',
      meta: meta(['Стъпенки', 'Rearsets'], ['Алуминий', 'Aluminium'], ['Стъпенки със скоростен (ляво) и спирачен (дясно) лост, високо и назад – за наклон в завой.', 'Footrests with the gear lever (left) and brake lever (right), high and back for leaning.'], [['Наклон до допир', 'Lean angle', '≈ 58°']]),
      build: (c) => rearsets(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, -160, 0), order: 2 },
    },
    {
      id: 'tank',
      meta: meta(['Резервоар', 'Fuel tank'], ['Алуминий', 'Aluminium'], ['17 литра гориво над центъра на тежестта; ездачът се притиска с колене в него.', '17 litres of fuel above the centre of mass; the rider grips it with the knees.'], [['Обем', 'Capacity', '17 l']]),
      build: (c) => tank(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, 340, 0), order: 1 },
    },
    {
      id: 'seat',
      meta: meta(['Седалка', 'Seat'], ['Пяна, алкантара', 'Foam, Alcantara'], ['Тънка и висока: ездачът се мести лесно в завой.', 'Thin and high: the rider moves easily in bends.'], [['Височина', 'Height', '≈ 870 mm']]),
      build: (c) => seat(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, 420, 0), order: 1 },
    },
    {
      id: 'tail',
      meta: meta(['Опашка', 'Tail'], ['Пластмаса ABS', 'ABS plastic'], ['Покрива подрамката и носи стопа; формата ѝ отделя чисто въздуха зад мотора.', 'Covers the subframe and carries the tail light; its shape lets the air leave cleanly.'], [['Стоп', 'Tail light', 'LED']]),
      build: (c) => tail(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(-280, 280, 0), order: 1 },
    },
    {
      id: 'nose',
      meta: meta(['Преден обтекател', 'Front fairing'], ['Пластмаса ABS, LED фарове', 'ABS plastic, LED headlights'], ['Разцепва въздуха пред ездача; отпред е входът за въздух към въздушната кутия (ram air).', 'Parts the air in front of the rider; in the tip is the ram-air intake to the airbox.'], [['Фарове', 'Headlights', 'LED']], ['Нос', 'Nose']),
      build: (c) => nose(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(320, 160, 0), order: 0 },
    },
    {
      id: 'screen',
      meta: meta(['Слюда', 'Windscreen'], ['Поликарбонат', 'Polycarbonate'], ['Отклонява въздуха над каската на наведения ездач.', 'Deflects the air over the helmet of the tucked-in rider.'], [['Дебелина', 'Thickness', '3 mm']]),
      build: (c) => screen(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(260, 320, 0), order: 0 },
    },
    {
      id: 'sideL',
      meta: meta(['Ляв страничен обтекател', 'Left side fairing'], ['Пластмаса ABS', 'ABS plastic'], ['Покрива двигателя и насочва въздуха през радиатора и покрай ездача.', 'Covers the engine and guides the air through the radiator and past the rider.'], [['Маса', 'Mass', '≈ 1.2 kg']], ['Обтекател Л', 'Fairing L']),
      build: (c) => side(bikeMaterials(c.materials), true),
      position: [0, 0, 0],
      explode: { offset: sc(0, 40, -380), order: 0 },
    },
    {
      id: 'sideR',
      meta: meta(['Десен страничен обтекател', 'Right side fairing'], ['Пластмаса ABS', 'ABS plastic'], ['Покрива двигателя и насочва въздуха през радиатора и покрай ездача.', 'Covers the engine and guides the air through the radiator and past the rider.'], [['Маса', 'Mass', '≈ 1.2 kg']], ['Обтекател Д', 'Fairing R']),
      build: (c) => side(bikeMaterials(c.materials), false),
      position: [0, 0, 0],
      explode: { offset: sc(0, 40, 380), order: 0 },
    },
    {
      id: 'belly',
      meta: meta(['Долен обтекател', 'Belly pan'], ['Карбон', 'Carbon fibre'], ['Затваря долу и задържа маслото при авария (задължителен на писта).', 'Closes the bottom and holds the oil in a crash (required on track).'], [['Маса', 'Mass', '0.6 kg']], ['Корито', 'Belly pan']),
      build: (c) => belly(bikeMaterials(c.materials)),
      position: [0, 0, 0],
      explode: { offset: sc(0, -300, 0), order: 0 },
    },
  ];
}

export const FAIRINGS = ['nose', 'screen', 'sideL', 'sideR', 'belly'];
