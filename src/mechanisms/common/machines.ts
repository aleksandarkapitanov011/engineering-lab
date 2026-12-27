/**
 * Machines shared by the drives of Learn basics: a totally enclosed fan-cooled induction motor of IEC frame 132
 * (7.5 kW, four-pole), built in detail, and the small solids it is made of (rods, plates, blocks and bolt heads
 * placed along the world axes). The motor is built with its shaft along +x, the drive-end face at x = face, the
 * shaft axis at y = 0 and the feet on y = −132; the caller moves or turns it into place.
 */
import * as THREE from 'three';
import type { Pt } from '../../core/involute';
import { extrudeCentered, hexBolt, merge, revolve, roundedRect } from '../../three/geom';
import type { MaterialKit } from '../../three/materials';

const deg = Math.PI / 180;
const MOTOR_COLOR = '#3a4048';
const MOTOR_COLOR_LIGHT = '#4a525c';

/** A solid of revolution about the world X axis from an (r, x) profile, shifted so that x = x0 is its origin. */
export const lathe = (profile: Pt[], x0: number, segments = 72): THREE.BufferGeometry =>
  revolve(profile.map(([r, z]) => [r, z - x0] as Pt), segments).rotateY(Math.PI / 2);

/**
 * IEC frame 132 M (foot mounted, B3): shaft height 132, feet 216 across (A) and 178 apart (B), 89 from the shaft
 * shoulder to the first feet (C); the lengths of the drive-end shield, the finned frame and the fan cowl (estimated).
 */
export const IEC132 = { axisH: 132, shieldL: 40, bodyL: 260, fanL: 75, footA: 216, footB: 178, footC: 89, footH: 18 };
/** The B5 flange of frame 132 (FF265): outside diameter, bolt circle, spigot, thickness, four bolts M12. */
export const FLANGE_FF265 = { D: 300, pcd: 265, spigot: 230, t: 16, bolt: 12 };
/** Overall length of the motor from the drive-end face to the grille of the fan cowl. */
export const MOTOR_LENGTH = IEC132.shieldL + IEC132.bodyL + IEC132.fanL;

export interface MotorOptions {
  /** x of the drive-end face (the shaft shoulder); the motor lies on the −x side of it. */
  face: number;
  color?: string;
  colorLight?: string;
  /** Points of the supply cable from the gland of the terminal box (given) to where it leaves the scene. */
  cable?: (gland: THREE.Vector3) => THREE.Vector3[];
  /** Flange mounted (B5, FF265) instead of standing on its feet (B3): no feet, a flange at the drive-end face. */
  flange?: boolean;
}

/** A short cylinder along world X from x0 to x1 (radius r), centred at (y, z). */
export function rodX(r: number, x0: number, x1: number, y = 0, z = 0, seg = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);
}
/** A short cylinder along world Z from z0 to z1. */
export function rodZ(r: number, z0: number, z1: number, x = 0, y = 0, seg = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
}
/** A hex bolt head (with washer) whose axis points along `dir` ('x+', 'x-', 'y+', 'z+'), seated at `at`. */
export function boltAt(size: number, at: [number, number, number], dir: 'x+' | 'x-' | 'y+' | 'z+'): THREE.BufferGeometry {
  const h = size * 0.7;
  const g = hexBolt(size / Math.sqrt(3), h, { washer: true }).translate(0, h / 2, 0);
  if (dir === 'x+') g.rotateZ(-Math.PI / 2);
  if (dir === 'x-') g.rotateZ(Math.PI / 2);
  if (dir === 'z+') g.rotateX(Math.PI / 2);
  return g.translate(...at);
}
/** A plate in the (z, y) plane from a polygon, extruded along x from x0 to x1. */
export function plateX(pts: Pt[], x0: number, x1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
}
/** A plate in the (x, y) plane from a polygon, extruded along z from z0 to z1. */
export function plateZ(pts: Pt[], z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}
/** A rounded block: plan w (x) × d (z), height h, standing on y0, centred at (x, z). */
export function block(x: number, z: number, w: number, d: number, y0: number, h: number, r = 4): THREE.BufferGeometry {
  return extrudeCentered(roundedRect(w, d, r), h, { bevel: Math.min(1.2, r / 3), curveSegments: 4 }).rotateX(Math.PI / 2).translate(x, y0 + h / 2, z);
}

/** Frame of the motor: the core and the tips of its cooling fins. */
const FRAME = { r: 104, tip: 117, fins: 40, gap: 50 * deg };

/** The cross-section of the finned frame in (z, y): a round core with tapered fins, none over the feet. */
export function finnedSection(): Pt[] {
  const pts: Pt[] = [];
  const n = FRAME.fins;
  const da = (2 * Math.PI) / n;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * da;
    const fromDown = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)));
    const c = (r: number, t: number): Pt => [r * Math.cos(t), r * Math.sin(t)];
    if (fromDown < FRAME.gap) {
      for (let k = 0; k < 3; k++) pts.push(c(FRAME.r, a - da / 2 + (k * da) / 3));
      continue;
    }
    const wb = 3.2 / FRAME.r;
    const wt = 1.6 / FRAME.tip;
    pts.push(c(FRAME.r, a - da / 2), c(FRAME.r, a - wb), c(FRAME.tip, a - wt), c(FRAME.tip, a + wt), c(FRAME.r, a + wb));
  }
  return pts;
}

/**
 * The motor: a totally enclosed fan-cooled induction motor, IEC frame 132. Finned cast frame with four cast feet,
 * the drive-end shield with its bearing cap and V-ring, the fan cowl with its grille, the terminal box with its lid,
 * cable gland, cable and nameplate, and a lifting eye.
 */
export function buildMotor(materials: MaterialKit, o: MotorOptions): THREE.Group {
  const MOTOR = { ...IEC132, face: o.face };
  const yFloor = -MOTOR.axisH;
  const g = new THREE.Group();
  const paint = materials.paint(o.color ?? MOTOR_COLOR, 0.35, 0.45);
  const steel = materials.steel();
  const dark = materials.paint('#15181b', 0.2, 0.8);
  const x0 = MOTOR.face;
  const x1 = x0 - MOTOR.shieldL;
  const x2 = x1 - MOTOR.bodyL;
  const x3 = x2 - MOTOR.fanL;
  const body: THREE.BufferGeometry[] = [];
  // The finned frame, with a plain band at each end where the shields sit.
  body.push(plateX(finnedSection(), x2 + 6, x1 - 6));
  body.push(lathe([[0, x2 - 4], [FRAME.r + 4, x2 - 4], [FRAME.r + 6, x2 - 2], [FRAME.r + 6, x2 + 8], [0, x2 + 8]], 0, 64));
  body.push(lathe([[0, x1 - 8], [FRAME.r + 6, x1 - 8], [FRAME.r + 6, x1 + 2], [FRAME.r + 4, x1 + 4], [0, x1 + 4]], 0, 64));
  // The drive-end shield: a domed casting from the frame to the bearing boss round the shaft (bore for the ø48 collar).
  body.push(
    lathe([[24.6, x1], [FRAME.r + 2, x1], [FRAME.r, x1 + 6], [92, x1 + 12], [70, x1 + 24], [54, x1 + 31], [48, x1 + 33], [48, x0 - 3], [45, x0], [24.6, x0], [24.6, x1]], 0, 72),
  );
  // Ribs on the shield.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const rib: Pt[] = [[x1 + 2, 56], [x1 + 2, 100], [x1 + 9, 100], [x1 + 15, 93], [x1 + 27, 71], [x1 + 34, 56]];
    body.push(plateZ(rib, -2.5, 2.5).rotateX(a));
  }
  // The non-drive end shield under the cowl.
  body.push(lathe([[0, x2 - 14], [86, x2 - 14], [FRAME.r + 2, x2 - 4], [0, x2 - 4]], 0, 64));
  // Four cast feet: a lug on each side with a flat top for the bolt, and the web up into the frame.
  for (const xf of o.flange ? [] : [x0 - MOTOR.footC, x0 - MOTOR.footC - MOTOR.footB])
    for (const s of [-1, 1]) {
      const lug: Pt[] = [
        [36, -96], [84, yFloor + MOTOR.footH], [MOTOR.footA / 2 + 22, yFloor + MOTOR.footH], [MOTOR.footA / 2 + 22, yFloor], [62, yFloor], [30, -112],
      ];
      body.push(plateX(lug.map(([z, y]) => [s * z, y] as Pt), xf - 28, xf + 28));
    }
  // Terminal box on its pad on top, with the lid.
  const tb = { x: x1 - 92, z: 0, w: 104, d: 124 };
  body.push(block(tb.x, tb.z, tb.w + 16, tb.d - 30, FRAME.r - 6, 22, 6));
  body.push(block(tb.x, tb.z, tb.w, tb.d, FRAME.tip + 2, 58, 8));
  body.push(block(tb.x, tb.z, tb.w + 6, tb.d + 6, FRAME.tip + 60, 7, 10));
  g.add(new THREE.Mesh(merge(body), paint));
  // Steel: bolts of the feet, bearing cap and lid, the cable gland, the lifting eye, the grille.
  const st: THREE.BufferGeometry[] = [];
  for (const xf of o.flange ? [] : [x0 - MOTOR.footC, x0 - MOTOR.footC - MOTOR.footB])
    for (const s of [-1, 1]) st.push(boltAt(16, [xf, yFloor + MOTOR.footH, (s * MOTOR.footA) / 2], 'y+'));
  if (o.flange) {
    // The B5 flange cast on the drive-end shield, with its four bolts into whatever the motor is flanged to.
    const F = FLANGE_FF265;
    g.add(new THREE.Mesh(lathe([[60, x0 - F.t], [F.D / 2 - 2, x0 - F.t], [F.D / 2, x0 - F.t + 2], [F.D / 2, x0], [60, x0], [60, x0 - F.t]], 0, 96), paint));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      st.push(boltAt(F.bolt, [x0 - F.t, (F.pcd / 2) * Math.sin(a), (F.pcd / 2) * Math.cos(a)], 'x-'));
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    st.push(boltAt(8, [x0, 36 * Math.sin(a), 36 * Math.cos(a)], 'x+'));
  }
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) st.push(boltAt(7, [tb.x + dx * (tb.w / 2 - 6), FRAME.tip + 67, tb.z + dz * (tb.d / 2 - 6)], 'y+'));
  st.push(rodZ(11, tb.d / 2, tb.d / 2 + 14, tb.x, FRAME.tip + 26, 6), rodZ(9, tb.d / 2 + 14, tb.d / 2 + 24, tb.x, FRAME.tip + 26, 20));
  // Lifting eye on top of the frame near the drive end.
  const eyeX = x1 - 30;
  st.push(new THREE.CylinderGeometry(7, 9, 14, 16).translate(eyeX, FRAME.tip + 4, 0));
  st.push(new THREE.TorusGeometry(13, 3.6, 10, 28).translate(eyeX, FRAME.tip + 22, 0));
  // Grille of the cowl: rings and spokes in front of the dark opening.
  for (const r of [22, 36, 50, 64, 78, 90]) st.push(new THREE.TorusGeometry(r, 1.5, 6, 56).rotateY(Math.PI / 2).translate(x3 - 1.5, 0, 0));
  for (let i = 0; i < 8; i++) st.push(new THREE.BoxGeometry(2.4, 92, 3).translate(x3 - 1.5, 46, 0).rotateX((i / 8) * Math.PI * 2).translate(0, 0, 0));
  g.add(new THREE.Mesh(merge(st), steel));
  // The fan cowl: sheet steel round the fan, painted like the frame but lighter.
  const cowl = lathe([[0, x3], [92, x3], [104, x3 + 4], [FRAME.tip, x3 + 16], [FRAME.tip, x2 - 6], [FRAME.tip - 4, x2 - 2], [0, x2 - 2]], 0, 72);
  g.add(new THREE.Mesh(cowl, materials.paint(o.colorLight ?? MOTOR_COLOR_LIGHT, 0.4, 0.4)));
  // Dark: the opening behind the grille, the V-ring on the shaft, the cable.
  const dk: THREE.BufferGeometry[] = [rodX(93, x3 - 0.8, x3 - 0.2, 0, 0, 64)];
  dk.push(lathe([[19.4, x0], [27, x0], [27, x0 + 3], [22, x0 + 6], [19.4, x0 + 6]], 0, 40));
  const cable = o.cable?.(new THREE.Vector3(tb.x, FRAME.tip + 26, tb.d / 2 + 24));
  if (cable) dk.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cable), 48, 6.5, 10, false));
  g.add(new THREE.Mesh(merge(dk), dark));
  // The nameplate on the side of the terminal box, with its rows of text.
  const plate = [new THREE.BoxGeometry(76, 40, 1).translate(tb.x, FRAME.tip + 31, tb.d / 2 + 0.6)];
  g.add(new THREE.Mesh(merge(plate), materials.paint('#c9ced3', 0.7, 0.35)));
  const rows: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) rows.push(new THREE.BoxGeometry(i === 0 ? 40 : 62 - (i % 2) * 14, 2.2, 0.4).translate(tb.x - (i === 0 ? 11 : 0), FRAME.tip + 45 - i * 6.5, tb.d / 2 + 1.2));
  g.add(new THREE.Mesh(merge(rows), dark));
  return g;
}

