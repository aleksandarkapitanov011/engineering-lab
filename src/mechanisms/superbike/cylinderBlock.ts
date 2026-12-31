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
import { GENERATOR } from './electrics';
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
const T = { foot: 66, body: 141.5, deck: 148.2 };
/** The block's wall round the bores, how much it draws in up to the top, how far the deck flange stands out. */
const BLOCK = { wall: 5.5, draft: 2, lip: 6 };
/** The holes: round the liners (r BORE_R + 1), and wider at the deck round their flanges. */
const HOLE = { body: BORE_R + 1.5, deck: BORE_R + 7.3 };
/** The deck's caps past the heads' ends, thick (mm); they sit just over the liners' flanges (their tops). */
const DECK_CAP = 4;
const LINER_TOP = 148.3;
/** The top of the head's cast base over the deck, out along the bore (mm from the crank axis). */
const HEAD_BASE = 160;
/**
 * The heads' side walls (mm, in each bank's frame): how far out from the bank's middle the lower wall stands
 * and, round the camshafts, the upper one; their thickness; how far up the bore the step between them and the
 * top come; where along the crank they run (the model's heads: the front one between its end covers, the rear
 * one from 100 mm left of the middle to its right cover), the walls closing their ends, and the tops over the
 * ends the cam covers leave open (along the crank, and how far up: just over the camshafts), and a ceiling
 * under the cam covers all along (how far out each side, and up: under the covers' lowest tops).
 */
const HEAD_SHELL = {
  low: 52,
  high: 64,
  t: 3,
  step: 209,
  top: 256,
  ends: { F: [-95.5, 74.6], R: [-100, 95] },
  endWalls: {
    F: [
      [-95.5, -93.5],
      [72.6, 74.6],
    ],
    R: [
      [-100, -97],
      [92.5, 95],
    ],
  },
  ceiling: { F: 60, R: 52 },
  ceilingT: 263,
  roofs: {
    F: [
      [-95.5, -77, 262],
      [64, 74.6, 263],
    ],
    R: [[68, 95, 263]],
  },
} as const;
/**
 * The crankcase's roof under each block's foot, along the crank (mm, from the left side wall's inner face to the
 * right one's; the front one stops short on the left under the coolant hose, where the inner strip takes over),
 * and thick.
 */
const ROOF = { F: [-100, 103], R: [-119.5, 103], t: 2.5 } as const;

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
  { bank: 'F', z: -95.5, out: -1, t: [149, 250], w: [-58, 60], rim: 0, bolts: true },
  { bank: 'F', z: 73, out: 1, t: [149, 244], w: [-50, 60], rim: 0, bolts: true },
  { bank: 'R', z: 94, out: 1, t: [149, 252], w: [-45, 60], rim: 1.5, bolts: true },
  // The rear head's right end reaches further out at the back, high up; low down the crank sensor stands there.
  { bank: 'R', z: 94, out: 1, t: [196, 252], w: [-58, -36], rim: 1.5, bolts: false },
] as const;
/**
 * The cover plate, its corners, the raised panel and the bolts; and its rim: a wall round its edge running in
 * towards the head (`rim` mm), so the gap between the cover and the cut end of the head is closed from above
 * and from the front and back as well as from the side, as deep as the valve gear inside lets it (its `rim`; none on the front head, whose valve gear
 * comes right out to its ends).
 */
const COVER = { t: 4, r: 14, panel: { inset: 11, t: 1.6, r: 8 }, bolts: 8, rimT: 3 };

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
    // The rim, in towards the head: the outline less its inset by the rim's thickness.
    if (c.rim > 0) {
      const [w0, w1] = flip > 0 ? [c.w[0], c.w[1]] : [-c.w[1], -c.w[0]];
      const ring = rounded(w0, w1, c.t[0], c.t[1], COVER.r);
      ring.holes.push(rounded(w0 + COVER.rimT, w1 - COVER.rimT, c.t[0] + COVER.rimT, c.t[1] - COVER.rimT, COVER.r - COVER.rimT));
      cast.push(new THREE.ExtrudeGeometry(ring, { depth: c.rim, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -c.rim + 0.5).applyMatrix4(frame));
    }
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
    for (const [ww, tt] of c.bolts ? spots : []) {
      const at = u.clone().multiplyScalar(tt).addScaledVector(w, ww).setZ(c.z + c.out * (COVER.t - 0.2));
      bolts.push(place(flangeHex(6, 4), at, out));
    }
  }
  return { cast, bolts };
}

/**
 * The crankcase's sides between the crank and the blocks' feet: the model's case is cut away there too (the
 * crank's webs, the rods and the pistons at the bottom of their stroke showed through from both sides). A cast
 * wall on each side, in the bike's frame (mm): its outline runs under the blocks' feet, its face just outside
 * the crank's ends and the pistons' skirts (left −118, right +100.5). On the left the coolant hose crosses over
 * its top (HOSE, z −99…−126): there the outer wall's top follows it, 3 mm under it, a strip under the hose closes
 * the corner over the crankcase between the wall and the front block's end, and a second, inner wall (z −100…−96.5, clear of the hose and, between the banks,
 * of the rods, pistons and liners: it keeps 25 mm off the front bank's axis, where the pistons' skirts reach out
 * to −100.5) closes the strip up to the feet. Over the crank, between the banks, a plate closes the valley where
 * the feet of the two blocks almost meet (from the inner strip across to the right wall: the hose passes over
 * its left end).
 */
/** The coolant hose's underside over the crankcase's left corner (mm forward, up; z −119…−99), measured. */
const HOSE: [number, number][] = [
  [815, 578],
  [825, 568],
  [835, 560],
  [845, 553],
  [855, 544],
  [865, 537],
  [875, 529],
  [885, 521],
  [895, 513],
  [905, 506],
  [912, 499.5],
];
const SIDES = [
  { z: [-124, -119.5], top: 545 },
  { z: [103, 107], top: 556 },
] as const;
function caseSides(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const plate = (pts: [number, number][], z0: number, z1: number): THREE.BufferGeometry =>
    new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - CRANK.x, y - CRANK.y))), {
      depth: z1 - z0 - 1,
      bevelEnabled: true,
      bevelThickness: 0.5,
      bevelSize: 0.5,
      bevelSegments: 1,
    }).translate(0, 0, z0 + 0.5);
  for (const { z, top } of SIDES)
    out.push(
      plate(
        z[0] < 0
          ? // On the left its top runs up under the rear block's foot, then follows the hose's underside; low down
            // it reaches as far as the belly pan's and the fairing's sides let it.
            [
              [752, 356],
              [790, 356],
              [790, 382],
              [870, 382],
              [870, 421],
              [912, 421],
              ...HOSE.map(([x, y]) => [x, y - 3] as [number, number]).reverse(),
              [815, 556],
              [752, 497],
            ]
          : // On the right it reaches down towards the front, as far as the belly pan's inner sheet lets it.
            [
              [752, 460],
              [820, 460],
              [820, 440],
              [860, 440],
              [860, 420],
              [912, 420],
              [912, 489],
              [912 - (912 - 846) * ((top - 489) / (561 - 489)), top],
              [752 + (823 - 752) * ((top - 497) / (562 - 497)), top],
              [752, 497],
            ],
        z[0],
        z[1],
      ),
    );
  // The crankcase's front at both ends, under the front block: the model's front face only runs from 85 mm
  // left of the middle to 40 right (the oil filter's boss in it). On the right it runs down to the floor; below
  // 420 mm the fairing's lower edges and the belly's sides come in from 98 mm out on the left and 95 on the right.
  const front = (y0: number, z0: number, z1: number): THREE.BufferGeometry =>
    plate(
      [
        [909, y0],
        [912.5, y0],
        [912.5, 491],
        [909, 491],
      ],
      z0,
      z1,
    );
  out.push(front(420, -119.5, -98), front(360, -98, -85), front(300, 40, 95), front(420, 95, 107));
  // The crankcase's floor, under the crank, from the gearbox's floor to the front (the model's sump is open in
  // places): it stops where the belly pan's sides come up under it (108 mm out on the left, 75 on the right).
  out.push(
    plate(
      [
        [752, 300],
        [905, 300],
        [905, 303],
        [752, 303],
      ],
      -108,
      75,
    ),
  );
  // Its right side, low down: the belly pan's inner sheet comes up there from 74 mm out, so the wall stands just
  // inside it, under the crank's room (64 mm round the crank) and left of the idler, up to the front plate.
  out.push(
    plate(
      [
        [752, 300],
        [905, 300],
        [905, 491],
        [896, 470],
        [890, 445],
        [880, 435],
        [860, 418],
        [830, 410],
        [752, 410],
      ],
      70,
      73,
    ),
  );
  // Between it and the right wall, under the crank's room in front of the idler: a shelf.
  out.push(
    plate(
      [
        [834, 410],
        [862, 410],
        [862, 417],
        [912, 417],
        [912, 420],
        [859, 420],
        [859, 413],
        [834, 413],
      ],
      72,
      104,
    ),
  );
  // Over the gap between the gearbox's lid and the rear block's foot, right of the lid (over the idler).
  out.push(
    plate(
      [
        [724, 499.5],
        [754, 499.5],
        [754, 503],
        [724, 503],
      ],
      84,
      107,
    ),
  );
  // Under the hose, over the crankcase's left corner (between the wall and the front block's end): a curved
  // strip following the hose 2.5 mm under it.
  out.push(
    plate(
      [...HOSE.map(([x, y]) => [x, y - 2.5] as [number, number]), ...HOSE.map(([x, y]) => [x, y - 5.5] as [number, number]).reverse()],
      -119.5,
      -102,
    ),
  );
  // The inner strip on the left, between the blocks' feet over the outer wall and under the hose.
  out.push(
    plate(
      [
        [777, 518],
        ...Array.from({ length: 13 }, (_, i): [number, number] => {
          const a = ((140 - i * 6) * Math.PI) / 180; // round the generator's cup (electrics.ts), 2.5 mm off it
          return [CRANK.x + (GENERATOR.r + 2.5) * Math.cos(a), CRANK.y + (GENERATOR.r + 2.5) * Math.sin(a)];
        }),
        [863, 543],
        [848, 558],
        [812, 557],
      ],
      -100,
      -96.5,
    ),
  );
  // Behind the crank's left end, between the gearbox's left wall and the crankcase's: a wall facing back.
  out.push(
    plate(
      [
        [748, 455],
        [753, 455],
        [753, 497],
        [748, 497],
      ],
      -119.5,
      -82,
    ),
  );
  // The valley plate between the blocks' feet, across the whole case.
  out.push(
    plate(
      [
        [822, 557],
        [846, 557],
        [849, 566],
        [819, 566],
      ],
      -99.5,
      103,
    ),
  );
  return out;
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
    // The head's base on the deck: the model's head was cut away round the combustion chambers too, and
    // between the deck and what is left of the head the liners' flanges and the pistons showed. A cast band
    // round the chambers, as wide as the deck, up to HEAD_BASE.
    geos.push(
      new THREE.ExtrudeGeometry(section(zs, BLOCK.lip, BORE_R + 1), { depth: HEAD_BASE - LINER_TOP - 0.05, bevelEnabled: false, curveSegments: 24 })
        .translate(0, 0, LINER_TOP + 0.05)
        .applyMatrix4(frame),
    );
    // The head's sides: above its base the model's head was cut away down both sides and at its ends as well,
    // the valve gear in plain view. Walls along both sides, stepped out round the camshafts (the valve gear
    // below them stays within 48 mm of the bank's middle, the camshafts and their gears within 62), from one end
    // of the head to the other, closed at both ends; at the ends, where the cam covers stop short, a top as well.
    {
      const H = HEAD_SHELL;
      const [z0, z1] = H.ends[bank];
      const box = (w0: number, w1: number, za: number, zb: number, t0: number, t1: number): THREE.BufferGeometry =>
        new THREE.BoxGeometry(w1 - w0, zb - za, t1 - t0).translate((w0 + w1) / 2, (za + zb) / 2, (t0 + t1) / 2).applyMatrix4(frame);
      for (const sgn of [-1, 1]) {
        const side = (a: number, b: number): [number, number] => (sgn > 0 ? [a, b] : [-b, -a]);
        geos.push(box(...side(H.low, H.low + H.t), z0, z1, HEAD_BASE - 2, H.step));
        geos.push(box(...side(H.low, H.high + H.t), z0, z1, H.step - H.t, H.step));
        geos.push(box(...side(H.high, H.high + H.t), z0, z1, H.step - H.t, H.top));
      }
      for (const [za, zb] of H.endWalls[bank]) geos.push(box(-H.high - H.t, H.high + H.t, za, zb, HEAD_BASE - 2, H.top));
      // Under the cam cover all along, a ceiling (where the cover's top is whole it stays out of sight).
      geos.push(box(-H.ceiling[bank], H.ceiling[bank], z0, z1, H.ceilingT, H.ceilingT + 2.5));
      for (const [za, zb, roof] of H.roofs[bank]) {
        for (const sgn of [-1, 1]) geos.push(box(sgn > 0 ? H.high : -H.high - H.t, sgn > 0 ? H.high + H.t : -H.high, za, zb, H.top - 1, roof + H.t));
        geos.push(box(-H.high - H.t, H.high + H.t, za, zb, roof, roof + H.t));
        // Its outer end closed down to the end wall.
        const outer = Math.abs(za - z0) < Math.abs(zb - z1) ? [za, za + 2.5] : [zb - 2.5, zb];
        geos.push(box(-H.high - H.t, H.high + H.t, outer[0], outer[1], H.top - 1, roof + H.t));
      }
    }
    // Past the heads' ends the deck stood open (the liners' flanges and the pistons showed from above): a cast
    // cap over it from the end cover's face out to the block's end, as thick as the gasket and a little more.
    const half0 = BORE_R + BLOCK.wall + BLOCK.lip;
    for (const c of END_COVERS.filter((e) => e.bank === bank && e.bolts)) {
      const zb = c.out > 0 ? Math.max(...zs) : Math.min(...zs);
      // The round end's segment past the cover's face.
      const a = Math.acos(Math.min(1, Math.abs(c.z - zb) / half0));
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 24; i++) {
        const th = Math.PI / 2 - a + (2 * a * i) / 24;
        pts.push(new THREE.Vector2(half0 * Math.cos(th), zb + c.out * half0 * Math.sin(th)));
      }
      const cap = new THREE.Shape(pts);
      geos.push(new THREE.ExtrudeGeometry(cap, { depth: DECK_CAP, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, LINER_TOP + 0.05).applyMatrix4(frame));
    }
    // The crankcase's roof round the block's foot: the model's case was cut away round the bores, and past the
    // block's round ends (and its corners) the crank showed from above. A plate from side wall to side wall, as
    // wide as the foot, the bores' holes through it.
    {
      const [z0, z1] = ROOF[bank];
      const hw = BORE_R + BLOCK.wall;
      // Where a bore's hole runs past the roof's left end (the front bank's, under the hose) its edge follows
      // the hole round instead.
      const open = zs.find((z) => z - HOLE.body < z0);
      const pts: THREE.Vector2[] = [new THREE.Vector2(hw, z1), new THREE.Vector2(-hw, z1), new THREE.Vector2(-hw, z0)];
      if (open !== undefined) {
        const from = Math.atan2(z0 - open, -Math.sqrt(HOLE.body ** 2 - (z0 - open) ** 2));
        const to = Math.atan2(z0 - open, Math.sqrt(HOLE.body ** 2 - (z0 - open) ** 2)) - 2 * Math.PI;
        for (let i = 0; i <= 48; i++) {
          const th = from + ((to - from) * i) / 48;
          pts.push(new THREE.Vector2(HOLE.body * Math.cos(th), open + HOLE.body * Math.sin(th)));
        }
      }
      pts.push(new THREE.Vector2(hw, z0));
      const r = new THREE.Shape(pts);
      for (const z of zs.filter((z) => z !== open)) {
        const h = new THREE.Path();
        h.absarc(0, z, HOLE.body, 0, Math.PI * 2, true);
        r.holes.push(h);
      }
      geos.push(new THREE.ExtrudeGeometry(r, { depth: ROOF.t, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, T.foot + 0.5 - ROOF.t).applyMatrix4(frame));
    }
  }
  const covers = endCovers();
  const g = new THREE.Group();
  g.name = 'cylinder-blocks';
  const m = new THREE.Mesh(mergeAll([...geos, ...covers.cast, ...caseSides()]), castCase(k));
  m.name = 'cylinder-blocks';
  const b = new THREE.Mesh(mergeAll(covers.bolts), k.darkSteel());
  b.name = 'cylinder-blocks:bolts';
  g.add(m, b);
  g.position.set(CRANK.x * S, CRANK.y * S, 0);
  g.scale.setScalar(S);
  return g;
}
