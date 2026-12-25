/**
 * Double-sided swingarm in cast and fabricated aluminium, with the rear brake caliper. It replaces the
 * model's single-sided arm, which held the wheel from the left only, so that from the right the wheel seemed
 * to hang in the air.
 *
 * The two arms run from the pivot behind the engine to the rear axle, either side of the tyre. Each is a
 * hollow box beam, deepest in the middle where the bending moment is largest, and curved up a little
 * ("banana") to clear the exhaust. Near the pivot they step in, inside the footrest hangers; behind the tyre's
 * reach they step out round it. The left arm passes through the chain loop, between its two runs, with a
 * plastic slider where the upper run lies on it. The axle runs through both arm ends; the chain is tensioned
 * by the adjuster bolts at the ends, which pull the axle back.
 * Built in mm in the bike's frame and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { CHAIN_Z, PATH } from './chain';
import { RW, S } from './params';
import { aluminium, anodised, plastic } from './look';
import { DISC_HALF, PAD_GAP, padGroups, type Pad } from './brakes';
import { buttonScrew, flangeHex, hexNut, place as seatOn, threadedRod } from './fasteners';

/** Swingarm pivot (through the engine case, from the model) and the rear axle. */
export const PIVOT = { x: 586, y: 442 };
const AX = RW;
/** Across the bike: arm centres behind (rear) and in front of (front) the step, and the arm width. */
export const Z_REAR = 168;
const Z_FRONT = 109;
const WIDTH = 36;
/** The rear axle's radius. */
export const R_AXLE = 17;

/** Station of the arms (of 44) where the cross tube joins them. */
const CROSS_AT = 28;

export type Station = { x: number; y: number; z: number; h: number; w: number };

const smooth = (a: number, b: number, t: number): number => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** One arm's centre line and section: t = 0 at the axle, 1 at the pivot (slightly past both ends). */
export function armStations(side: 1 | -1): Station[] {
  const dx = PIVOT.x - AX.x;
  const dy = PIVOT.y - AX.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const out: Station[] = [];
  for (let i = 0; i <= 44; i++) {
    const t = -0.06 + (1.06 * i) / 44;
    const tc = Math.min(1, Math.max(0, t));
    const bow = 12 * Math.sin(Math.PI * tc);
    out.push({
      x: AX.x + dx * t + nx * bow,
      y: AX.y + dy * t + ny * bow,
      z: side * (Z_REAR + (Z_FRONT - Z_REAR) * smooth(0.42, 0.6, t)),
      h: 54 + 8 * tc + 30 * Math.sin(Math.PI * tc),
      w: WIDTH - 2 * tc,
    });
  }
  return out;
}

/**
 * One arm's top (edge 1) or underside (edge −1) where it is z deep across the bike, the section's rounded
 * corners taken into account (sweep, below): a line along the arm, in mm in the bike frame.
 */
export function armEdge(side: 1 | -1, z: number, edge: 1 | -1): [number, number][] {
  const st = armStations(side);
  return st.map((s, i) => {
    const a = st[Math.max(0, i - 1)];
    const b = st[Math.min(st.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = -(b.y - a.y) / l;
    const uy = (b.x - a.x) / l;
    const u = Math.min(1, Math.abs(z - s.z) / (s.w / 2));
    const v = u <= 1 - CORNER ? 1 : 1 - CORNER + CORNER * Math.sqrt(1 - ((u - 1 + CORNER) / CORNER) ** 2);
    const off = (edge * v * s.h) / 2;
    return [s.x + ux * off, s.y + uy * off];
  });
}

/** Height of a line along x (its points in order of x); NaN outside it. */
export function heightAt(line: [number, number][], x: number): number {
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    if ((x - x0) * (x - x1) <= 0 && x1 !== x0) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return NaN;
}

/** How far the rear axle moves in the motions (mm, motion.ts): up over the bump's hump, down as the rear
 *  of the bike rises off it under full braking. */
export const AXLE_TRAVEL = { up: 48, down: 22 };
const ARM_LEN = Math.hypot(RW.x - PIVOT.x, RW.y - PIVOT.y);
const ARM0 = Math.atan2(RW.y - PIVOT.y, RW.x - PIVOT.x);
/** How far the swingarm turns (rad, about its spindle, from rest) when the axle rises by w mm (falls for w < 0). */
export function armTurn(w: number): number {
  const dy = (RW.y + w - PIVOT.y) / ARM_LEN;
  return Math.atan2(dy, -Math.sqrt(Math.max(0, 1 - dy * dy))) - ARM0;
}
/** The most the arm turns up about its spindle (rad): at the top of the bump motion's hump. */
const ARM_SWING = -armTurn(AXLE_TRAVEL.up);

/**
 * The model's right footrest hanger reached down into the top of the right arm with its front tip, and down
 * beside it, its faces slanting across the arm's top corner: its vertices over the arm and up to 8 mm out
 * from it (scene units, bike frame) are lifted to `gap` mm over the arm's top, where the arm's top comes up to
 * when it swings up over a bump (more the further back from the spindle). Returns how many moved.
 */
export function clearArmTop(geo: THREE.BufferGeometry, gap: number): number {
  const p = geo.attributes.position;
  const top = armEdge(1, Z_FRONT, 1);
  let moved = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (z < Z_FRONT - WIDTH / 2 || z > Z_FRONT + WIDTH / 2 + 8 || x < 380 || x > PIVOT.x) continue;
    const lim = heightAt(top, x) + (PIVOT.x - x) * Math.tan(ARM_SWING) + gap;
    if (y < lim && y > lim - 25) {
      p.setY(i, lim * S);
      moved++;
    }
  }
  if (moved) {
    p.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  return moved;
}

/**
 * A box beam swept along the stations: a rounded rectangle (height across the centre line in the side
 * view, width across the bike) at each station, joined into a smooth tube and closed at both ends.
 */
/** Share of the section's half height and half width taken by its rounded corners. */
export const CORNER = 0.32;

function sweep(st: Station[]): THREE.BufferGeometry {
  const ring: [number, number][] = [];
  const corner = CORNER;
  const seg = 5;
  const quads: [number, number, number][] = [
    [1, 1, 0],
    [-1, 1, Math.PI / 2],
    [-1, -1, Math.PI],
    [1, -1, (3 * Math.PI) / 2],
  ];
  // Unit section: corner centres at ±(1 − c), each corner a quarter circle of radius c (scaled per station).
  for (const [sx, sy, a0] of quads) {
    for (let j = 0; j <= seg; j++) {
      const a = a0 + (j / seg) * (Math.PI / 2);
      ring.push([sx * (1 - corner) + corner * Math.cos(a), sy * (1 - corner) + corner * Math.sin(a)]);
    }
  }
  const m = ring.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const frame = (i: number): { ux: number; uy: number } => {
    const a = st[Math.max(0, i - 1)];
    const b = st[Math.min(st.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    return { ux: -(b.y - a.y) / l, uy: (b.x - a.x) / l }; // "up" in the side view, square to the beam
  };
  st.forEach((s, i) => {
    const { ux, uy } = frame(i);
    for (const [u, v] of ring) {
      const across = (u * s.w) / 2;
      const up = (v * s.h) / 2;
      pos.push(s.x + ux * up, s.y + uy * up, s.z + across);
    }
  });
  for (let i = 0; i < st.length - 1; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      const c = a + m;
      const d = b + m;
      idx.push(a, c, b, b, c, d);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  // End caps: their own vertices, so the edge stays crisp.
  const cap = (i: number, flip: boolean): THREE.BufferGeometry => {
    const p: number[] = [];
    const s = st[i];
    p.push(s.x, s.y, s.z);
    for (let j = 0; j < m; j++) p.push(pos[(i * m + j) * 3], pos[(i * m + j) * 3 + 1], pos[(i * m + j) * 3 + 2]);
    const id: number[] = [];
    for (let j = 0; j < m; j++) {
      const a = 1 + j;
      const b = 1 + ((j + 1) % m);
      if (flip) id.push(0, a, b);
      else id.push(0, b, a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(id);
    g.computeVertexNormals();
    return g;
  };
  return merge([body, cap(0, false), cap(st.length - 1, true)]);
}

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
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
  out.userData.smooth = true;
  return out;
}

const zCyl = (r: number, z0: number, z1: number, x: number, y: number, seg = 28): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const slab = (shape: THREE.Shape, z0: number, z1: number, bevel = 0.8): THREE.BufferGeometry =>
  extrudeCentered(shape, Math.abs(z1 - z0), { bevel, curveSegments: 12 }).translate(0, 0, (z0 + z1) / 2);

const scaled = (...children: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(...children);
  return g;
};

/**
 * Chain slider: a plastic strip on top of the left arm where the upper run would otherwise rub on it. Its top
 * is 3 mm under the run's plates: the run comes down towards the arm as the arm drops under braking (the front
 * sprocket stays on the engine).
 */
function slider(): THREE.BufferGeometry {
  const { upR, upF, phi, b } = PATH;
  const len = Math.hypot(upF[0] - upR[0], upF[1] - upR[1]);
  const d = [(upF[0] - upR[0]) / len, (upF[1] - upR[1]) / len];
  const n = [Math.cos(phi + b), Math.sin(phi + b)];
  // Along the run from x ≈ 420 mm to the pivot (rear wheel frame: the run starts at the rear sprocket).
  const s0 = (420 - AX.x - upR[0]) / d[0];
  const s1 = (PIVOT.x + 12 - AX.x - upR[0]) / d[0];
  const at = (s: number, o: number): [number, number] => [AX.x + upR[0] + d[0] * s + n[0] * o, AX.y + upR[1] + d[1] * s + n[1] * o];
  const sh = new THREE.Shape();
  sh.moveTo(...at(s0, -15));
  sh.lineTo(...at(s0 + 12, -9));
  sh.lineTo(...at(s1, -9));
  sh.lineTo(...at(s1, -15));
  sh.closePath();
  return slab(sh, CHAIN_Z - 12, -Z_FRONT + WIDTH / 2 - 4, 0.6);
}

/** The swingarm: both arms, the cross tube, pivot bosses, axle and nuts, adjusters, chain slider. */
export function swingarmArms(k: MaterialKit): THREE.Group {
  const arms = [armStations(-1), armStations(1)];
  const beams = arms.map(sweep);
  // Cross tube just in front of the tyre (behind the exhaust pipes that come down from the rear cylinders,
  // which it would run through further forward), and the bosses round the pivot spindle (r 28: in front of
  // the spindle the engine case's own boss and the belly pan come to 30 mm from it; from 104 mm out, clear of
  // the case's boss, which reaches 103 mm).
  const tube = arms[0][CROSS_AT];
  const cross = zCyl(21, -Z_FRONT, Z_FRONT, tube.x, tube.y);
  const bosses = [-1, 1].map((s) => zCyl(28, s * 104, s * (Z_FRONT + WIDTH / 2 + 1), PIVOT.x, PIVOT.y, 32));
  const zo = Z_REAR + WIDTH / 2; // outer faces of the arm ends
  // (In rings along its length, so that the stress view has points to colour where the axle bends most.)
  const axle = new THREE.CylinderGeometry(R_AXLE, R_AXLE, 2 * (zo + 12), 28, 18).rotateX(Math.PI / 2).translate(AX.x, AX.y, 0);
  const nuts = [-1, 1].flatMap((s) => [
    zCyl(23, s * zo, s * (zo + 2.5), AX.x, AX.y, 32), // washer
    // Axle nut (36 mm across the flats, chamfered both sides): wider than the axle it holds.
    hexNut(20.8, 11).rotateX(Math.PI / 2).translate(AX.x, AX.y, s * (zo + 8)),
  ]);
  // Chain adjusters: a bolt at the back of each arm end that pulls the axle block back, with its lock nut.
  const adjusters = [-1, 1].flatMap((s) => [
    seatOn(threadedRod(8, 30, 1.25), new THREE.Vector3(-66, AX.y, s * Z_REAR), new THREE.Vector3(1, 0, 0)),
    hexNut(7.5, 6).rotateZ(Math.PI / 2).translate(-69, AX.y, s * Z_REAR),
    hexNut(7.5, 5).rotateZ(Math.PI / 2).translate(-41, AX.y, s * Z_REAR),
  ]);
  const spools = standSpools();
  return scaled(
    new THREE.Mesh(merge([...beams, cross, ...bosses]), aluminium(k)),
    new THREE.Mesh(merge([axle, ...nuts, ...adjusters]), k.chrome()),
    new THREE.Mesh(slider(), plastic(k)),
    new THREE.Mesh(merge(spools.body), anodised(k, '#c4141a')),
    new THREE.Mesh(merge(spools.screws), k.darkSteel()),
  );
}

/** Where along the arms the paddock-stand spools sit (mm ahead of the axle). */
const SPOOL_X = AX.x + 150;

/**
 * Paddock-stand spools: a turned bobbin on the outer face of each arm, on an M8 screw, for the hooks of a
 * rear stand to lift the bike by. Placed low on the arm's face, 15.5 mm above its lower edge: the rear brake
 * line runs along the middle of the right arm.
 */
function standSpools(): { body: THREE.BufferGeometry[]; screws: THREE.BufferGeometry[] } {
  const st = armStations(1);
  let i = st.findIndex((p, j) => j + 1 < st.length && (p.x - SPOOL_X) * (st[j + 1].x - SPOOL_X) <= 0);
  if (i < 0) i = 0;
  const [a, b] = [st[i], st[Math.min(i + 1, st.length - 1)]];
  const u = b.x === a.x ? 0 : (SPOOL_X - a.x) / (b.x - a.x);
  const y = a.y + (b.y - a.y) * u - (a.h + (b.h - a.h) * u) / 2 + 15.5;
  const face = a.z + (b.z - a.z) * u + (a.w + (b.w - a.w) * u) / 2;
  const prof = [[4.2, 0], [13, 0], [13, 3.5], [12, 4.5], [9.5, 6.5], [9.5, 18], [11.5, 20], [13, 21.5], [13.5, 23], [13.5, 26], [12.8, 27], [4.2, 27]];
  const body: THREE.BufferGeometry[] = [];
  const screws: THREE.BufferGeometry[] = [];
  for (const sd of [-1, 1]) {
    body.push(new THREE.LatheGeometry(prof.map(([r, t]) => new THREE.Vector2(r, t)), 32).rotateX((sd * Math.PI) / 2).translate(SPOOL_X, y, sd * face));
    for (const g of buttonScrew(8, false)) screws.push(seatOn(g, new THREE.Vector3(SPOOL_X, y, sd * (face + 27)), new THREE.Vector3(0, 0, sd)));
  }
  return { body, screws };
}

/** Middle of the rear disc across the bike (right side): the model's disc is moved here (glb.ts). */
export const REAR_DISC_Z = 125;

/**
 * Rear brake: a two-piston caliper astride the disc on the right, on a carrier plate that sits on the axle
 * and is held against turning by a stop on the arm. Built in mm in the bike's frame.
 */
export function rearCaliper(k: MaterialKit): THREE.Group {
  const zDisc = REAR_DISC_Z;
  const ang = THREE.MathUtils.degToRad(-40);
  const rc = 86;
  const cx = AX.x + rc * Math.cos(ang);
  const cy = AX.y + rc * Math.sin(ang);
  // Section of each caliper half, in its own frame (u along the disc's turning, v outwards), then turned.
  const half = new THREE.Shape();
  const hw = 31;
  // The halves reach in to r = 82 mm: inside that the disc's carrier on the hub (to r 79) turns between them.
  const v0 = -4;
  const v1 = 22;
  half.moveTo(-hw + 8, v0);
  half.lineTo(hw - 8, v0);
  half.quadraticCurveTo(hw, v0, hw, v0 + 8);
  half.lineTo(hw - 4, v1 - 6);
  half.quadraticCurveTo(hw - 6, v1, hw - 14, v1);
  half.lineTo(-hw + 14, v1);
  half.quadraticCurveTo(-hw + 6, v1, -hw + 4, v1 - 6);
  half.lineTo(-hw, v0 + 8);
  half.quadraticCurveTo(-hw, v0, -hw + 8, v0);
  const place = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
    g.rotateZ(ang - Math.PI / 2).translate(cx, cy, 0);
  const inner = place(slab(half, zDisc - 17, zDisc - 3.5, 1.5));
  const outer = place(slab(half, zDisc + 3.5, zDisc + 18, 1.5));
  // Bridge over the outer edge of the disc (its petals reach r = 101 mm), joining the halves.
  const br = new THREE.Shape();
  br.moveTo(-hw + 6, 16.5);
  br.lineTo(hw - 6, 16.5);
  br.lineTo(hw - 10, 22);
  br.lineTo(-hw + 10, 22);
  br.closePath();
  const bridge = place(slab(br, zDisc - 17, zDisc + 18, 1));
  const caliper = merge([inner, outer, bridge]);
  // Carrier plate from the axle to the caliper.
  const plate = new THREE.Shape();
  const r0 = 30;
  const a = Math.atan2(cy - AX.y, cx - AX.x);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = a + Math.PI / 2 + (i / 16) * Math.PI;
    pts.push([AX.x + r0 * Math.cos(t), AX.y + r0 * Math.sin(t)]);
  }
  const tip = (sgn: number): [number, number] => [cx + sgn * 24 * Math.cos(a + Math.PI / 2), cy + sgn * 24 * Math.sin(a + Math.PI / 2)];
  plate.moveTo(...tip(1));
  for (const p of pts) plate.lineTo(...p);
  plate.lineTo(...tip(-1));
  plate.closePath();
  plate.holes.push(new THREE.Path().absarc(AX.x, AX.y, 17.5, 0, Math.PI * 2, true));
  const carrier = slab(plate, 145.5, 149.5, 0.6);
  // Caliper bolts through the carrier, and the bleed nipple on top.
  const bolts = [-1, 1].map((sgn) => {
    const [x, y] = tip(sgn * 0.7);
    return seatOn(flangeHex(7.3, 4), new THREE.Vector3(x, y, 149.5), new THREE.Vector3(0, 0, 1));
  });
  const nipple = new THREE.CylinderGeometry(2.4, 2.4, 9, 8)
    .rotateZ(ang)
    .translate(cx + 25 * Math.cos(ang), cy + 25 * Math.sin(ang), zDisc + 10);
  // A pad on each face of the disc, one piston behind each (seen when the body is made see-through): on the
  // band of the disc outside its carrier, r 84…98 mm.
  const pad = new THREE.Shape();
  pad.moveTo(-22, -2);
  pad.lineTo(22, -2);
  pad.quadraticCurveTo(25, 5, 21, 12);
  pad.lineTo(-21, 12);
  pad.quadraticCurveTo(-25, 5, -22, -2);
  const pads: Pad[] = [-1, 1].map((f) => {
    const z0 = zDisc + f * (DISC_HALF + PAD_GAP);
    return {
      f,
      lining: [place(slab(pad, Math.min(z0, z0 + f * 4), Math.max(z0, z0 + f * 4), 0.4))],
      plate: [place(slab(pad, Math.min(z0 + f * 4, z0 + f * 6), Math.max(z0 + f * 4, z0 + f * 6), 0.3))],
      pistons: [place(new THREE.CylinderGeometry(8.5, 8.5, 8, 24).rotateX(Math.PI / 2).translate(0, 5, z0 + f * 10))],
    };
  });
  const shell = new THREE.Mesh(caliper, anodised(k, '#b8893a'));
  shell.name = 'caliper-body';
  return scaled(
    shell,
    ...padGroups(k, pads),
    new THREE.Mesh(carrier, aluminium(k)),
    new THREE.Mesh(merge([...bolts, nipple]), k.chrome()),
  );
}
