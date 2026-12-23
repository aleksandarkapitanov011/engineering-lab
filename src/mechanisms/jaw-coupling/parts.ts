/**
 * Parts of the jaw coupling drive. Fixed: the base plate on its frame, the motor (a fan-cooled induction motor) and
 * the end-suction pump, each with its details. Three turning bodies (local +Z = shaft axis = world X): the motor with its shaft end, key and hub A; the
 * spider; the pump with its shaft, key and hub B. The jaws of hub A are centred at 90°, 210° and 330°, those of
 * hub B at 30°, 150° and 270°, and the six legs of the spider fill the 24° gaps between them at 0°, 60°, … 300°.
 *
 * Intended contacts: each hub on its shaft (bore H7 on k6) and its key; the legs of the spider against the faces of
 * the jaws on both sides; the motor and the pump feet on the base plate. The jaws of one hub never touch the face of
 * the other (gap s = 3 mm), the spider legs stand 1.5 mm off both hub faces.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { circlePath, extrudeCentered, hexBolt, keyedBorePath, merge, revolve, roundedRect, steppedShaft } from '../../three/geom';
import {
  AXIS_H,
  BASE,
  BORE,
  COUPLING,
  J0,
  KEY_MOTOR,
  KEY_PUMP,
  LEG_W,
  MOTOR,
  PUMP,
  SET_SCREW,
  SPIDER,
  X,
  type CouplingJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const MOTOR_COLOR = '#3a4048';
const MOTOR_COLOR_LIGHT = '#4a525c';
const PUMP_COLOR = '#1f63b5';
const BASE_COLOR = '#3a3f45';
export const SPIDER_COLOR = '#d9542f';
/** How many poles a motor of this speed has (50 Hz). */
const poles = (rpm: number): LText => (rpm > 2000 ? L('Двуполюсен', 'two-pole') : rpm > 1200 ? L('Четириполюсен', 'four-pole') : L('Шестполюсен', 'six-pole'));
const deg = Math.PI / 180;

/** Angles (rad, in the body frame) of the jaw centres of hub A and hub B, and of the spider legs. */
export const JAWS_A = [90, 210, 330].map((a) => a * deg);
export const JAWS_B = [30, 150, 270].map((a) => a * deg);
export const LEGS = [0, 60, 120, 180, 240, 300].map((a) => a * deg);

/** A solid of revolution about the world X axis from an (r, x) profile, shifted so that x = x0 is its origin. */
const lathe = (profile: Pt[], x0: number, segments = 72): THREE.BufferGeometry =>
  revolve(profile.map(([r, z]) => [r, z - x0] as Pt), segments).rotateY(Math.PI / 2);

/** An annular sector (ri…ro, centred at angle a, spanning `span` rad) extruded along Z from z0 to z1. */
function sector(ri: number, ro: number, a: number, span: number, z0: number, z1: number, round = 0.6): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, a - span / 2, a + span / 2, false);
  s.absarc(0, 0, ri, a + span / 2, a - span / 2, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * round, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round * 0.8, bevelOffset: -round * 0.8, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, z0 + round);
}

// ------------------------------------------------------------------ Fixed parts

/** A short cylinder along world X from x0 to x1 (radius r), centred at (y, z). */
function rodX(r: number, x0: number, x1: number, y = 0, z = 0, seg = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);
}
/** A short cylinder along world Z from z0 to z1. */
function rodZ(r: number, z0: number, z1: number, x = 0, y = 0, seg = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
}
/** A hex bolt head (with washer) whose axis points along `dir` ('x+', 'x-', 'y+', 'z+'), seated at `at`. */
function boltAt(size: number, at: [number, number, number], dir: 'x+' | 'x-' | 'y+' | 'z+'): THREE.BufferGeometry {
  const h = size * 0.7;
  const g = hexBolt(size / Math.sqrt(3), h, { washer: true }).translate(0, h / 2, 0);
  if (dir === 'x+') g.rotateZ(-Math.PI / 2);
  if (dir === 'x-') g.rotateZ(Math.PI / 2);
  if (dir === 'z+') g.rotateX(Math.PI / 2);
  return g.translate(...at);
}
/** A plate in the (z, y) plane from a polygon, extruded along x from x0 to x1. */
function plateX(pts: Pt[], x0: number, x1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
}
/** A plate in the (x, y) plane from a polygon, extruded along z from z0 to z1. */
function plateZ(pts: Pt[], z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}
/** A rounded block: plan w (x) × d (z), height h, standing on y0, centred at (x, z). */
function block(x: number, z: number, w: number, d: number, y0: number, h: number, r = 4): THREE.BufferGeometry {
  return extrudeCentered(roundedRect(w, d, r), h, { bevel: Math.min(1.2, r / 3), curveSegments: 4 }).rotateX(Math.PI / 2).translate(x, y0 + h / 2, z);
}

const XM = MOTOR.face - MOTOR.shieldL - MOTOR.bodyL / 2;
/** Frame of the motor: the core and the tips of its cooling fins. */
const FRAME = { r: 104, tip: 117, fins: 40, gap: 50 * deg };
const yFloor = -AXIS_H;

/** The cross-section of the finned frame in (z, y): a round core with tapered fins, none over the feet. */
function finnedSection(): Pt[] {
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
function motor({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const paint = materials.paint(MOTOR_COLOR, 0.35, 0.45);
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
  for (const xf of [x0 - MOTOR.footC, x0 - MOTOR.footC - MOTOR.footB])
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
  for (const xf of [x0 - MOTOR.footC, x0 - MOTOR.footC - MOTOR.footB])
    for (const s of [-1, 1]) st.push(boltAt(16, [xf, yFloor + MOTOR.footH, (s * MOTOR.footA) / 2], 'y+'));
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
  g.add(new THREE.Mesh(cowl, materials.paint(MOTOR_COLOR_LIGHT, 0.4, 0.4)));
  // Dark: the opening behind the grille, the V-ring on the shaft, the cable.
  const dk: THREE.BufferGeometry[] = [rodX(93, x3 - 0.8, x3 - 0.2, 0, 0, 64)];
  dk.push(lathe([[19.4, x0], [27, x0], [27, x0 + 3], [22, x0 + 6], [19.4, x0 + 6]], 0, 40));
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(tb.x, FRAME.tip + 26, tb.d / 2 + 24),
    new THREE.Vector3(tb.x, FRAME.tip + 14, tb.d / 2 + 50),
    new THREE.Vector3(tb.x - 20, 20, BASE.w / 2 - 14),
    new THREE.Vector3(tb.x - 60, yFloor + 8, BASE.w / 2 - 16),
    new THREE.Vector3(BASE.x0 + 6, yFloor + 6.5, BASE.w / 2 - 22),
  ]);
  dk.push(new THREE.TubeGeometry(cable, 48, 6.5, 10, false));
  g.add(new THREE.Mesh(merge(dk), dark));
  // The nameplate on the side of the terminal box, with its rows of text.
  const plate = [new THREE.BoxGeometry(76, 40, 1).translate(tb.x, FRAME.tip + 31, tb.d / 2 + 0.6)];
  g.add(new THREE.Mesh(merge(plate), materials.paint('#c9ced3', 0.7, 0.35)));
  const rows: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) rows.push(new THREE.BoxGeometry(i === 0 ? 40 : 62 - (i % 2) * 14, 2.2, 0.4).translate(tb.x - (i === 0 ? 11 : 0), FRAME.tip + 45 - i * 6.5, tb.d / 2 + 1.2));
  g.add(new THREE.Mesh(merge(rows), dark));
  g.children.forEach((c) => (c.position.x = -XM));
  return g;
}

const XP = (PUMP.bracket0 + PUMP.casing1) / 2;
/** Volute of the pump: its plane, the radius of its centre line and of its section at the tongue and at the throat. */
const VOLUTE = { x: 272, rc0: 74, rc1: 88, rs0: 9, rs1: 30 };

/** The volute: a tube whose section grows round the impeller and leaves tangentially upwards at the throat. */
function volute(): THREE.BufferGeometry {
  const seg = 72;
  const ring = 18;
  const pos: number[] = [];
  const idx: number[] = [];
  const t0 = 0.35;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const th = t0 + u * (2 * Math.PI - t0);
    const rc = VOLUTE.rc0 + (VOLUTE.rc1 - VOLUTE.rc0) * u;
    const rs = VOLUTE.rs0 + (VOLUTE.rs1 - VOLUTE.rs0) * Math.sqrt(u);
    // Centre (z, y) and the radial unit vector in the plane of the volute.
    const cz = rc * Math.cos(th);
    const cy = rc * Math.sin(th);
    for (let k = 0; k <= ring; k++) {
      const p = (k / ring) * Math.PI * 2;
      const rad = rs * Math.cos(p);
      pos.push(VOLUTE.x + rs * Math.sin(p), cy + rad * Math.sin(th), cz + rad * Math.cos(th));
    }
  }
  for (let i = 0; i < seg; i++)
    for (let k = 0; k < ring; k++) {
      const a = i * (ring + 1) + k;
      const b = a + ring + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo.toNonIndexed();
}

/**
 * The pump: an end-suction centrifugal pump on its bearing bracket. The bracket with its foot, oil sight glass,
 * filler and drain plugs and bearing cover; the open lantern with the mechanical seal on the shaft; the casing cover
 * and its bolts; the spiral volute with its foot, the suction nozzle along the axis and the discharge nozzle upwards
 * with flanges and bolts, and a pressure gauge on the discharge.
 */
function pump({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const paint = materials.paint(PUMP_COLOR, 0.3, 0.45);
  const steel = materials.steel();
  const dark = materials.paint('#15181b', 0.2, 0.8);
  const rs = 20.5; // clearance round the ø40 shaft
  const B = PUMP;
  const zc = VOLUTE.rc1; // the discharge stands over the throat of the volute
  const yTop = 118;
  const body: THREE.BufferGeometry[] = [];
  // Bearing cover and bearing bracket up to the lantern flange.
  body.push(lathe([[rs, B.seal0], [40, B.seal0], [44, B.seal0 + 4], [44, B.bracket0], [rs, B.bracket0], [rs, B.seal0]], 0, 56));
  body.push(lathe([[rs, B.bracket0], [48, B.bracket0], [B.bracketR - 1, B.bracket0 + 8], [B.bracketR, B.bracket0 + 14], [B.bracketR, 182], [64, 186], [64, 200], [rs, 200], [rs, B.bracket0]], 0, 64));
  // Lantern: four struts between the bracket flange and the seal plate, open between them.
  for (let i = 0; i < 4; i++) body.push(new THREE.BoxGeometry(40, 16, 12).translate(220, 54, 0).rotateX(Math.PI / 4 + (i * Math.PI) / 2));
  // Seal plate and casing cover with its flange.
  body.push(lathe([[rs, 236], [48, 236], [52, 240], [112, 240], [114, 242], [114, 248], [rs, 248], [rs, 236]], 0, 72));
  // Casing core round the impeller and the volute round it.
  body.push(lathe([[0, 246], [86, 246], [90, 252], [90, 292], [80, 300], [B.suctionR, 300], [0, 300]], 0, 64));
  body.push(volute());
  // Suction nozzle along the axis with its flange.
  body.push(lathe([[0, 298], [B.suctionR + 4, 298], [B.suctionR + 4, 300], [B.suctionR, 306], [B.suctionR, 338], [62, 338], [62, 352], [0, 352]], 0, 56));
  // Discharge: a cone from the throat to the nozzle, the nozzle and its flange (axis vertical at z = zc).
  body.push(revolve([[0, 0], [VOLUTE.rs1, 0], [B.dischargeR + 2, 40], [B.dischargeR, 46], [B.dischargeR, yTop - 14], [54, yTop - 14], [54, yTop], [0, yTop]], 48).rotateX(-Math.PI / 2).translate(VOLUTE.x, 0, zc));
  // Feet: the bracket foot with its web, the casing foot.
  body.push(block(170, 0, 110, 150, yFloor, 16, 6));
  body.push(plateZ([[132, yFloor + 15], [208, yFloor + 15], [190, -46], [150, -46]], -12, 12));
  body.push(block(275, 0, 50, 120, yFloor, 14, 5));
  body.push(plateZ([[256, yFloor + 13], [294, yFloor + 13], [292, -96], [258, -96]], -40, 40));
  // Bosses: oil sight glass (side), filler (top), drain (bottom); the gauge tapping on the discharge.
  body.push(rodZ(13, 40, B.bracketR + 6, 150, -18, 24), new THREE.CylinderGeometry(11, 11, 16, 20).translate(128, B.bracketR + 1, 0));
  body.push(rodZ(9, zc + 20, zc + 40, VOLUTE.x, 74, 16));
  g.add(new THREE.Mesh(merge(body), paint));
  // Steel: bolts of the feet, the bearing cover, the casing, both flanges; the plugs; the seal on the shaft.
  const st: THREE.BufferGeometry[] = [];
  for (const xb of [130, 210]) for (const s of [-1, 1]) st.push(boltAt(16, [xb, yFloor + 16, s * 58], 'y+'));
  for (const s of [-1, 1]) st.push(boltAt(16, [275, yFloor + 14, s * 46], 'y+'));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    st.push(boltAt(8, [B.seal0, 33 * Math.sin(a), 33 * Math.cos(a)], 'x-'));
    st.push(boltAt(16, [352, 52 * Math.sin(a), 52 * Math.cos(a)], 'x+'));
    st.push(boltAt(16, [VOLUTE.x + 44 * Math.cos(a), yTop, zc + 44 * Math.sin(a)], 'y+'));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    st.push(boltAt(14, [240, 104 * Math.sin(a), 104 * Math.cos(a)], 'x-'));
  }
  st.push(hexBolt(7, 6, { washer: true }).translate(128, B.bracketR + 9, 0));
  st.push(hexBolt(6, 5, { washer: true }).rotateZ(Math.PI).translate(150, -B.bracketR - 4, 0));
  // Mechanical seal: the rotating ring with its spring on the shaft inside the lantern.
  st.push(lathe([[20.2, 212], [27, 212], [27, 216], [25, 216], [25, 228], [29, 228], [29, 234], [20.2, 234]], 0, 40));
  // Gauge: stem, case and bezel.
  st.push(rodZ(4, zc + 40, zc + 46, VOLUTE.x, 74, 12), rodZ(23, zc + 46, zc + 58, VOLUTE.x, 74, 40));
  g.add(new THREE.Mesh(merge(st), steel));
  // The dial, the glass of the sight glass, the spring of the seal.
  g.add(new THREE.Mesh(rodZ(20, zc + 58, zc + 58.6, VOLUTE.x, 74, 40), materials.paint('#f2f2ee', 0, 0.6)));
  const dk: THREE.BufferGeometry[] = [new THREE.BoxGeometry(1.4, 15, 0.6).translate(0, 6, 0).rotateZ(-0.9).translate(VOLUTE.x, 74, zc + 59.1)];
  dk.push(lathe([[25.2, 216], [26.4, 216], [26.4, 228], [25.2, 228]], 0, 32));
  for (let i = 0; i < 9; i++) {
    const a = -2.2 + (i / 8) * 4.4;
    dk.push(new THREE.BoxGeometry(0.8, 3.5, 0.4).translate(0, 16, 0).rotateZ(a).translate(VOLUTE.x, 74, zc + 58.8));
  }
  g.add(new THREE.Mesh(merge(dk), dark));
  g.add(new THREE.Mesh(rodZ(9, B.bracketR + 6, B.bracketR + 7, 150, -18, 24), materials.translucent('#d9a441', 0.75)));
  g.children.forEach((c) => (c.position.x = -XP));
  return g;
}

/**
 * The base plate: a steel plate on a frame of channels, with machined pads under the feet of both machines and
 * anchor bolts into the foundation.
 */
function basePlate({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const L0 = BASE.x1 - BASE.x0;
  const top = extrudeCentered(roundedRect(L0, BASE.w, 6), BASE.t, { bevel: 1.5, curveSegments: 4 }).rotateX(Math.PI / 2);
  const frame: THREE.BufferGeometry[] = [top];
  const h = 70;
  for (const s of [-1, 1]) {
    frame.push(new THREE.BoxGeometry(L0 - 20, h, 8).translate(0, -BASE.t / 2 - h / 2, s * (BASE.w / 2 - 4)));
    frame.push(new THREE.BoxGeometry(L0 - 20, 8, 50).translate(0, -BASE.t / 2 - h + 4, s * (BASE.w / 2 - 25)));
  }
  for (const s of [-1, 1]) frame.push(new THREE.BoxGeometry(8, h, BASE.w - 16).translate(s * (L0 / 2 - 14), -BASE.t / 2 - h / 2, 0));
  g.add(new THREE.Mesh(merge(frame), materials.paint(BASE_COLOR, 0.4, 0.55)));
  // Machined pads (bright) under the feet; positions relative to the plate centre.
  const cx = (BASE.x0 + BASE.x1) / 2;
  const pads: THREE.BufferGeometry[] = [];
  const y = BASE.t / 2 + 0.15;
  for (const xf of [MOTOR.face - MOTOR.footC, MOTOR.face - MOTOR.footC - MOTOR.footB]) for (const s of [-1, 1]) pads.push(new THREE.BoxGeometry(70, 0.3, 60).translate(xf - cx, y, (s * MOTOR.footA) / 2 + s * 10));
  pads.push(new THREE.BoxGeometry(124, 0.3, 164).translate(170 - cx, y, 0), new THREE.BoxGeometry(64, 0.3, 134).translate(275 - cx, y, 0));
  const bolts: THREE.BufferGeometry[] = [];
  for (const xa of [BASE.x0 + 30, (BASE.x0 + BASE.x1) / 2 - 40, BASE.x1 - 30]) for (const s of [-1, 1]) bolts.push(boltAt(20, [xa - cx, BASE.t / 2, s * (BASE.w / 2 - 22)], 'y+'));
  g.add(new THREE.Mesh(merge(pads), materials.steel()));
  g.add(new THREE.Mesh(merge(bolts), materials.darkSteel()));
  return g;
}

// ------------------------------------------------------------------ Turning parts

/** A shaft end with its keyway on top (+Y). Segments in body z. */
const shaftEnd = (segs: { z0: number; z1: number; r: number }[], key: { z0: number; z1: number; b: number; t1: number }) => ({ materials }: PartBuildContext) =>
  new THREE.Mesh(steppedShaft(segs, 1, key).rotateZ(Math.PI / 2), materials.steel());

/** A parallel key form A (round ends) of b × h × L, sitting in the keyway of a shaft of diameter d. */
const key = (k: { b: number; h: number; t1: number; L: number }, d: number) => ({ materials }: PartBuildContext) => {
  const s = roundedRect(k.b - 0.1, k.L - 0.1, k.b / 2 - 0.06);
  const g = extrudeCentered(s, k.h - 0.05, { bevel: 0.3, curveSegments: 10 }).rotateX(Math.PI / 2);
  return new THREE.Mesh(g.translate(0, d / 2 - k.t1 + k.h / 2, 0), materials.darkSteel());
};

/**
 * A hub: the body with its keyed bore (keyway on top) from −hubL/2 to +hubL/2 in its own frame, three jaws standing
 * on the face at `side` (+1: towards +z, hub A; −1: hub B), and a set screw over the key.
 */
const hub = (bore: number, k: { b: number; t2: number }, side: 1 | -1, jaws: number[]) => ({ materials }: PartBuildContext) => {
  const h = COUPLING.hubL / 2;
  const R = COUPLING.D / 2;
  const s = new THREE.Shape();
  s.absarc(0, 0, R - 0.8, 0, Math.PI * 2, false);
  s.holes.push(keyedBorePath(bore / 2 + 0.05, k.b + 0.1, k.t2 + 0.1));
  const body = extrudeCentered(s, COUPLING.hubL, { bevel: 0.8, curveSegments: 64 }).rotateZ(Math.PI / 2);
  const lj = COUPLING.E - COUPLING.s;
  const span = COUPLING.jawDeg * deg;
  const teeth = jaws.map((a) => (side > 0 ? sector(COUPLING.jawRi, COUPLING.jawRo, a, span, h - 0.5, h + lj) : sector(COUPLING.jawRi, COUPLING.jawRo, a, span, -h - lj, -h + 0.5)));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge([body, ...teeth]), materials.steel()));
  // The set screw: a socket head flush with the hub over the key.
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(SET_SCREW.d / 2, SET_SCREW.d / 2, 6, 20).translate(0, R - 2.6, -side * 6), materials.darkSteel());
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.6, 6).translate(0, R + 0.35, -side * 6), materials.paint('#1d2024', 0.2, 0.8));
  g.add(screw, socket);
  return g;
};

/** The spider: a ring in the middle and six legs between the jaws, preloaded – the legs fill the gaps. */
const spider = (color: string) => ({ materials }: PartBuildContext) => {
  const span = (LEG_W / ((COUPLING.jawRi + COUPLING.jawRo) / 2)) - 0.004;
  const legs = LEGS.map((a) => sector(COUPLING.jawRi + 0.4, COUPLING.jawRo - 0.4, a, span, X.spider0, X.spider1, 1));
  const ring = new THREE.Shape();
  ring.absarc(0, 0, SPIDER.ringRo + 0.6, 0, Math.PI * 2, false);
  ring.holes.push(circlePath(SPIDER.ringRi));
  const r = extrudeCentered(ring, 16, { bevel: 0.8, curveSegments: 48 });
  return new THREE.Mesh(merge([...legs, r]), materials.paint(color, 0, 0.75));
};

// ------------------------------------------------------------------ Part list

const keyMeta = (side: 'motor' | 'pump', k: { b: number; h: number; L: number }, p: number): PartDef['meta'] => ({
  name: L(`Шпонка A ${k.b} × ${k.h} × ${k.L}`, `Key A ${k.b} × ${k.h} × ${k.L}`),
  label: side === 'motor' ? L('Шпонка на двигателя', 'Motor key') : L('Шпонка на помпата', 'Pump key'),
  material: L('Стомана C45+C', 'Steel C45+C'),
  func: L(
    `Предава момента от вала на главината. Натискът по страната ѝ в главината е ${nb(p, 1)} MPa – далеч под 100 MPa.`,
    `Passes the torque from the shaft to the hub. The pressure on its side in the hub is ${p.toFixed(1)} MPa – far below 100 MPa.`,
  ),
  dims: [{ label: L('b × h × L', 'b × h × L'), value: `${k.b} × ${k.h} × ${k.L} mm` }],
});

const hubMeta = (side: 'A' | 'B', j: CouplingJoint): PartDef['meta'] => ({
  name: side === 'A' ? L('Главина A с гърбици – към двигателя', 'Hub A with jaws – motor side') : L('Главина B с гърбици – към помпата', 'Hub B with jaws – pump side'),
  label: side === 'A' ? L('Главина A', 'Hub A') : L('Главина B', 'Hub B'),
  material: L('Стомана C45', 'Steel C45'),
  func:
    side === 'A'
      ? L(
          `Седи на вала на двигателя ø${BORE.motor} с шпонка и винт M8 отгоре. Трите ѝ гърбици бутат трите крака на звездата пред тях: всеки с ${nb(j.legF, 0)} N при ${nb(j.T, 1)} N·m.`,
          `Sits on the ø${BORE.motor} motor shaft with a key and an M8 set screw on top. Its three jaws push the three spider legs in front of them: ${j.legF.toFixed(0)} N each at ${j.T.toFixed(1)} N·m.`,
        )
      : L(
          `Седи на вала на помпата ø${BORE.pump}. Гърбиците ѝ поемат момента от другата страна на краката – между двете главини няма метален допир.`,
          `Sits on the ø${BORE.pump} pump shaft. Its jaws take the torque from the other side of the legs – there is no metal contact between the two hubs.`,
        ),
  dims: [
    { label: L('Отвор', 'Bore'), value: `ø${side === 'A' ? BORE.motor : BORE.pump} H7` },
    { label: L('D × дължина', 'D × length'), value: `ø${COUPLING.D} × ${COUPLING.hubL} mm` },
    { label: L('Гърбици', 'Jaws'), value: `3 × ${COUPLING.jawDeg}°` },
  ],
});

export function makeParts(j: CouplingJoint = J0): PartDef[] {
  return [
    {
      id: 'base',
      position: [(BASE.x0 + BASE.x1) / 2, -AXIS_H - BASE.t / 2, 0],
      fixed: true,
      explode: { offset: [0, -60, 0], order: 0 },
      build: basePlate,
      meta: {
        name: L('Основна плоча', 'Base plate'),
        label: L('Основа', 'Base'),
        material: L('Стомана S235, заварена и обработена', 'Steel S235, welded and machined'),
        func: L(
          'Носи двигателя и помпата на обща равнина. Опорните ѝ площадки са обработени, за да може двете оси да се изравнят с подложки под краката.',
          'Carries the motor and the pump on one plane. Its pads are machined so that the two axes can be lined up with shims under the feet.',
        ),
        dims: [{ label: L('Дължина × ширина', 'Length × width'), value: `${BASE.x1 - BASE.x0} × ${BASE.w} mm` }],
      },
    },
    {
      id: 'motor',
      position: [XM, 0, 0],
      fixed: true,
      explode: { offset: [-260, 0, 0], order: 1 },
      build: motor,
      meta: {
        name: L('Асинхронен електродвигател', 'Induction motor'),
        label: L('Двигател', 'Motor'),
        material: L('Корпус от чугун или алуминий, IEC габарит 132', 'Cast iron or aluminium frame, IEC frame 132'),
        func: L(
          `${poles(j.cfg.rpm).bg} двигател ${nb(j.cfg.power, 1)} kW при ${j.cfg.rpm} min⁻¹: дава T = ${nb(j.T, 1)} N·m, а при пускане около ${nb(j.Tstart, 0)} N·m.`,
          `A ${poles(j.cfg.rpm).en} motor of ${j.cfg.power.toFixed(1)} kW at ${j.cfg.rpm} min⁻¹: it gives T = ${j.T.toFixed(1)} N·m, and about ${j.Tstart.toFixed(0)} N·m when it starts.`,
        ),
        dims: [
          { label: L('Височина на оста', 'Shaft height'), value: `${AXIS_H} mm` },
          { label: L('Крака A × B', 'Feet A × B'), value: `${MOTOR.footA} × ${MOTOR.footB} mm` },
        ],
      },
    },
    {
      id: 'pump',
      position: [XP, 0, 0],
      fixed: true,
      explode: { offset: [260, 0, 0], order: 1 },
      build: pump,
      meta: {
        name: L('Центробежна помпа', 'Centrifugal pump'),
        label: L('Помпа', 'Pump'),
        material: L('Чугунен спирален корпус и лагерен носач', 'Cast iron volute casing and bearing bracket'),
        func: L(
          'Засмуква по оста и изтласква нагоре. Моментът ѝ расте плавно с оборотите – лек режим за съединителя (KA = 1,25).',
          'Draws in along the axis and delivers upwards. Its torque rises smoothly with the speed – an easy duty for the coupling (KA = 1.25).',
        ),
        dims: [{ label: L('Вал', 'Shaft'), value: `ø${BORE.pump} k6` }],
      },
    },
    {
      id: 'motorShaft',
      body: 'motor',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, -260], order: 1 },
      build: shaftEnd(
        [{ z0: X.motorShoulder - 45, z1: X.motorShoulder, r: 24 }, { z0: X.motorShoulder, z1: X.motorShaftEnd, r: BORE.motor / 2 }],
        { z0: X.keyA - KEY_MOTOR.L / 2, z1: X.keyA + KEY_MOTOR.L / 2, b: KEY_MOTOR.b, t1: KEY_MOTOR.t1 },
      ),
      meta: {
        name: L('Вал на двигателя ø38 × 80', 'Motor shaft end ø38 × 80'),
        label: L('Вал на двигателя', 'Motor shaft'),
        material: L('Стомана C45', 'Steel C45'),
        func: L('Краят на ротора, стандартен за габарит 132: ø38 k6 с шпонков канал.', 'The end of the rotor, standard for frame 132: ø38 k6 with a keyway.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.motor} k6` }],
      },
    },
    {
      id: 'keyA',
      body: 'motor',
      position: [0, 0, X.keyA],
      explode: { offset: [0, 70, 0], order: 3 },
      approach: [0, 50, 0],
      build: key(KEY_MOTOR, BORE.motor),
      meta: keyMeta('motor', KEY_MOTOR, j.keyMotorP),
    },
    {
      id: 'hubA',
      body: 'motor',
      position: [0, 0, (X.hubA0 + X.hubA1) / 2],
      explode: { offset: [0, 150, -20], order: 4 },
      approach: [0, 0, 110],
      build: hub(BORE.motor, KEY_MOTOR, 1, JAWS_A),
      meta: hubMeta('A', j),
    },
    {
      id: 'spider',
      body: 'spider',
      position: [0, 0, 0],
      explode: { offset: [0, 210, 0], order: 5 },
      approach: [0, 0, 90],
      build: spider(j.grade.color),
      meta: {
        name: L(`Еластична звезда, полиуретан ${j.cfg.shore} Shore A`, `Elastic spider, polyurethane ${j.cfg.shore} Shore A`),
        label: L('Звезда', 'Spider'),
        material: L(`Полиуретан ${j.cfg.shore} Shore A`, `Polyurethane ${j.cfg.shore} Shore A`),
        func: L(
          `Шестте крака стоят между гърбиците; в едната посока натиск поемат трите. При ${nb(j.T, 1)} N·m натискът по тях е ${nb(j.p, 2)} MPa и звездата се усуква с ${nb((j.twist * 180) / Math.PI, 2)}°. Гаси ударите и позволява малка несъосност.`,
          `The six legs stand between the jaws; in one direction three of them take the pressure. At ${j.T.toFixed(1)} N·m the pressure on them is ${j.p.toFixed(2)} MPa and the spider twists by ${((j.twist * 180) / Math.PI).toFixed(2)}°. It damps shocks and allows a small misalignment.`,
        ),
        dims: [
          { label: L('Крака', 'Legs'), value: '6' },
          { label: L('Твърдост', 'Hardness'), value: `${j.cfg.shore} Shore A` },
        ],
      },
    },
    {
      id: 'pumpShaft',
      body: 'pump',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 260], order: 1 },
      build: shaftEnd(
        [{ z0: X.pumpShaftEnd, z1: X.pumpStep, r: BORE.pump / 2 }, { z0: X.pumpStep, z1: PUMP.bracket1, r: 20 }],
        { z0: X.keyB - KEY_PUMP.L / 2, z1: X.keyB + KEY_PUMP.L / 2, b: KEY_PUMP.b, t1: KEY_PUMP.t1 },
      ),
      meta: {
        name: L('Вал на помпата ø32', 'Pump shaft ø32'),
        label: L('Вал на помпата', 'Pump shaft'),
        material: L('Неръждаема стомана 1.4021', 'Stainless steel 1.4021'),
        func: L('Върти работното колело на помпата; лагерите му са в лагерния носач.', 'Turns the impeller of the pump; its bearings are in the bearing bracket.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.pump} k6` }],
      },
    },
    {
      id: 'keyB',
      body: 'pump',
      position: [0, 0, X.keyB],
      explode: { offset: [0, 70, 0], order: 3 },
      approach: [0, 50, 0],
      build: key(KEY_PUMP, BORE.pump),
      meta: keyMeta('pump', KEY_PUMP, j.keyPumpP),
    },
    {
      id: 'hubB',
      body: 'pump',
      position: [0, 0, (X.hubB0 + X.hubB1) / 2],
      explode: { offset: [0, 150, 20], order: 4 },
      approach: [0, 0, -110],
      build: hub(BORE.pump, KEY_PUMP, -1, JAWS_B),
      meta: hubMeta('B', j),
    },
  ];
}
