/**
 * The cylinder blocks: the model's crankcase was cast round a narrower engine, so round these bores its walls
 * had to be cut away (glb.ts, clearMovingRoom) and the block stood open, the liners showing through. Each bank
 * now gets its own closed casting round its two bores, from the crankcase up to the head, its
 * walls drawn in a little as they rise, a deck flange at the top that the head sits on, and the head bolts'
 * bosses standing out down its sides as ribs.
 *
 * Built in mm in the crank's frame (as engine.ts: the banks at 42° and 132°, the bores along them), placed at
 * the crank, shown at the scale S, as part of the engine. The block starts 66 mm out from the crank axis, clear
 * of the crank's room (64 mm), and stops under the liners' flanges and the head gasket (148 mm).
 *
 * The heads had the same trouble at their ends: the front head stood open at both ends (its springs, valves
 * and camshaft ends in plain view), the rear one had slots on its right. Each gets a cast end cover there,
 * screwed on round its edge, with a raised panel in its middle.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { BORE_R, CYLS } from './engine';
import { castCase } from './look';
import { CRANK, S } from './params';
import { mergeAll } from './rearBrake';
import { flangeHex, place } from './fasteners';

const deg = Math.PI / 180;
const BANKS = [
  { bank: 'F', angle: 42 * deg, flip: 1 },
  { bank: 'R', angle: 132 * deg, flip: -1 },
] as const;
/** Out along the bore (mm from the crank axis): the block's foot, its top, the deck flange's top. */
const T = { foot: 66, body: 141.5, deck: 147.7 };
/** The block's wall round the bores, how much it draws in up to the top, how far the deck flange stands out. */
const BLOCK = { wall: 5.5, draft: 2, lip: 6 };
/** The holes: round the liners (r BORE_R + 1), and wider at the deck round their flanges. */
const HOLE = { body: BORE_R + 1.5, deck: BORE_R + 7.3 };

/**
 * The block's outline across the bank (w across, z along the crank): round the end bores in half circles and
 * straight along the sides between them, as a V4's block is cast (it keeps the coolant hose on the left of the
 * front bank and the crank sensor on the right of the rear one clear), grown by `grow`, with the bores' holes.
 */
function section(zs: number[], grow: number, hole: number): THREE.Shape {
  const half = BORE_R + BLOCK.wall + grow;
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  const s = new THREE.Shape();
  s.moveTo(half, z0);
  s.lineTo(half, z1);
  s.absarc(0, z1, half, 0, Math.PI, false);
  s.lineTo(-half, z0);
  s.absarc(0, z0, half, Math.PI, 2 * Math.PI, false);
  for (const z of zs) {
    const p = new THREE.Path();
    p.absarc(0, z, hole, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  return s;
}

/**
 * The heads' end covers: the bank, the plane across the crank (mm) of their inner face, which way out (−1 left,
 * +1 right), and their outline in the bank's frame: t out along the bore (mm from the crank axis), w across it
 * (+ towards the V), just over the head gasket (148.3). Measured on the model: the openings run from the deck to
 * about 235 out, and across
 * the valves; the walls round them stand further out, the camshafts' drive gears and the valves inside.
 */
const END_COVERS = [
  { bank: 'F', z: -95.5, out: -1, t: [149, 243], w: [-58, 44] },
  { bank: 'F', z: 73, out: 1, t: [149, 244], w: [-50, 50] },
  { bank: 'R', z: 94, out: 1, t: [149, 252], w: [-45, 40] },
] as const;
const COVER = { t: 4, r: 14, panel: { inset: 11, t: 1.6, r: 8 }, bolts: 8 };

function rounded(w0: number, w1: number, t0: number, t1: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(w0 + r, t0);
  s.lineTo(w1 - r, t0);
  s.quadraticCurveTo(w1, t0, w1, t0 + r);
  s.lineTo(w1, t1 - r);
  s.quadraticCurveTo(w1, t1, w1 - r, t1);
  s.lineTo(w0 + r, t1);
  s.quadraticCurveTo(w0, t1, w0, t1 - r);
  s.lineTo(w0, t0 + r);
  s.quadraticCurveTo(w0, t0, w0 + r, t0);
  return s;
}

/** The heads' end covers (mm, crank frame) and their bolts. */
function endCovers(): { cast: THREE.BufferGeometry[]; bolts: THREE.BufferGeometry[] } {
  const cast: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  for (const c of END_COVERS) {
    const angle = BANKS.find((b) => b.bank === c.bank)!.angle;
    const u = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
    const w = new THREE.Vector3(Math.cos(angle + 90 * deg), Math.sin(angle + 90 * deg), 0);
    if (c.bank === 'R') w.negate(); // + towards the V on both banks
    const out = new THREE.Vector3(0, 0, c.out);
    // Shape (w, t), extruded outwards from the inner face; a mirrored basis would turn the faces inside out.
    const flip = new THREE.Vector3().crossVectors(w, u).dot(out) < 0 ? -1 : 1;
    const frame = new THREE.Matrix4().makeBasis(w.clone().multiplyScalar(flip), u, out).setPosition(0, 0, c.z);
    const slab = (inset: number, r: number, z0: number, z1: number, bevel: number): THREE.BufferGeometry => {
      const [w0, w1] = flip > 0 ? [c.w[0], c.w[1]] : [-c.w[1], -c.w[0]];
      return new THREE.ExtrudeGeometry(rounded(w0 + inset + bevel, w1 - inset - bevel, c.t[0] + inset + bevel, c.t[1] - inset - bevel, r), {
        depth: z1 - z0 - 2 * bevel,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 10,
      })
        .translate(0, 0, z0 + bevel)
        .applyMatrix4(frame);
    };
    cast.push(slab(0, COVER.r, 0, COVER.t, 0.8), slab(COVER.panel.inset, COVER.panel.r, COVER.t - 0.5, COVER.t + COVER.panel.t, 0.6));
    // Bolts round the edge, evenly along it: four along each long side would crowd; two per short side.
    const tMid = (c.t[0] + c.t[1]) / 2;
    const e = 5.5;
    const spots: [number, number][] = [
      [c.w[0] + e, c.t[0] + e + 2],
      [c.w[1] - e, c.t[0] + e + 2],
      [c.w[0] + e, c.t[1] - e],
      [c.w[1] - e, c.t[1] - e],
      [c.w[0] + e, tMid],
      [c.w[1] - e, tMid],
      [(c.w[0] + c.w[1]) / 2, c.t[0] + e],
      [(c.w[0] + c.w[1]) / 2, c.t[1] - e],
    ];
    for (const [ww, tt] of spots) {
      const at = u.clone().multiplyScalar(tt).addScaledVector(w, ww).setZ(c.z + c.out * (COVER.t - 0.2));
      bolts.push(place(flangeHex(6, 4), at, out));
    }
  }
  return { cast, bolts };
}

export function cylinderBlocks(k: MaterialKit): THREE.Group {
  const geos: THREE.BufferGeometry[] = [];
  for (const { bank, angle, flip } of BANKS) {
    const axis = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
    const inward = new THREE.Vector3(Math.cos(angle + 90 * deg * flip), Math.sin(angle + 90 * deg * flip), 0).multiplyScalar(flip);
    // Shape x → across the bank, shape y → along the crank, depth → up the bore (a right-handed frame).
    const frame = new THREE.Matrix4().makeBasis(inward, new THREE.Vector3(0, 0, 1), axis);
    const zs = CYLS.filter((c) => c.bank === bank).map((c) => c.z);
    const slab = (grow: number, hole: number, t0: number, t1: number, bevel = 0): THREE.BufferGeometry =>
      new THREE.ExtrudeGeometry(section(zs, grow - bevel, hole + bevel), {
        depth: t1 - t0 - 2 * bevel,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 20,
      })
        .translate(0, 0, t0 + bevel)
        .applyMatrix4(frame);
    // The body in three steps drawn in as it rises (a casting's draft), the deck flange proud of it.
    const steps = 3;
    const h = (T.body - 3 - T.foot) / steps;
    for (let i = 0; i < steps; i++) geos.push(slab(-(BLOCK.draft * i) / steps, HOLE.body, T.foot + i * h, T.foot + (i + 1) * h + 0.01));
    geos.push(slab(BLOCK.lip - 1, HOLE.body, T.body - 3, T.body, 0.8));
    geos.push(slab(BLOCK.lip, HOLE.deck, T.body, T.deck, 1));
    // The head bolts' bosses down the outer side (the V side is hidden, and the coolant hose runs in it): two
    // each side of each bore, standing half out of the wall. Shape x points into the V on the front bank and out
    // of it on the rear one.
    const half = BORE_R + BLOCK.wall;
    const side = -flip;
    for (const z of zs)
      for (const dz of [-27, 27]) {
          const at = new THREE.Vector3(side * (half - 1.5), z + dz, 0);
          const boss = new THREE.CylinderGeometry(6.5, 7.5, T.body - 3 - (T.foot + 8), 20)
            .rotateX(Math.PI / 2)
            .translate(at.x, at.y, (T.body - 3 + T.foot + 8) / 2)
            .applyMatrix4(frame);
          geos.push(boss);
        }
  }
  const covers = endCovers();
  const g = new THREE.Group();
  g.name = 'cylinder-blocks';
  const m = new THREE.Mesh(mergeAll([...geos, ...covers.cast]), castCase(k));
  m.name = 'cylinder-blocks';
  const b = new THREE.Mesh(mergeAll(covers.bolts), k.darkSteel());
  b.name = 'cylinder-blocks:bolts';
  g.add(m, b);
  g.position.set(CRANK.x * S, CRANK.y * S, 0);
  g.scale.setScalar(S);
  return g;
}
