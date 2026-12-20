/**
 * The gearbox's case where the model's crankcase leaves it open: behind the cylinders the case's top had a
 * window over the shafts (x 656–722, z −70…+80, measured) and on the right, between the case's back wall and
 * the clutch cover, the countershaft's gears stood in the open. A cast lid closes the top, sloping down
 * forwards from the back wall's top to the crankcase's top between the cylinder banks, with three ribs on it
 * and bolted round its edges; a cast side cover closes the right, from the back wall round the clutch cover's
 * rim, bolted round its edge. Both stand clear of the gears inside: the countershaft's gears reach 482 mm up
 * and 81 mm out to the right, the clutch basket (inside the clutch cover's rim) 53 mm round the main shaft.
 * Built in mm in the bike's frame, on the engine, and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { castCase } from './look';
import { flangeHex, place } from './fasteners';
import { mergeAll } from './rearBrake';
import { S } from './params';

/** The lid's top along x (mm): from the back wall's top down to the crankcase's top in front. */
const LID = { x0: 648, x1: 727, y0: 519, slope: -0.22, z0: -77, z1: 87, t: 6 };
const lidTop = (x: number): number => LID.y0 + LID.slope * (x - LID.x0);
/** The side cover: its plane (inner and outer face), its back and bottom edges, and the clutch cover's rim. */
const SIDE = { zIn: 83, zOut: 87, back: 612, bottom: 430 };
const RIM = { x: 709, y: 410, r: 84 };

/** A box between two corners (mm). */
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** The lid: a slab under the sloping top, its edges rounded over, and three ribs along it. */
function lid(): THREE.BufferGeometry[] {
  const { x0, x1, z0, z1, t } = LID;
  // Drawn in the x–y plane as the slab's side view (rounded at its top corners), pushed along z.
  const s = new THREE.Shape();
  const r = 3;
  s.moveTo(x0, lidTop(x0) - t);
  s.lineTo(x1, lidTop(x1) - t);
  s.lineTo(x1, lidTop(x1) - r);
  s.quadraticCurveTo(x1, lidTop(x1), x1 - r, lidTop(x1 - r));
  s.lineTo(x0 + r, lidTop(x0 + r));
  s.quadraticCurveTo(x0, lidTop(x0), x0, lidTop(x0) - r);
  s.closePath();
  const slab = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelOffset: -1.5, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, z0);
  // A skirt down the left edge onto the left wall's top (about 496 mm there).
  const skirt = box(x0 + 4, 490, z0, x1 - 2, lidTop(x1) - t + 1, z0 + 4);
  // Ribs: along x, 4 mm wide and 3.5 high, stopped short of the bolts at the ends.
  const ribs = [-30, 12, 54].map((z) => {
    const rs = new THREE.Shape();
    const a = x0 + 14;
    const b = x1 - 14;
    rs.moveTo(a, lidTop(a) - 1);
    rs.lineTo(b, lidTop(b) - 1);
    rs.lineTo(b - 3, lidTop(b) + 3.5);
    rs.lineTo(a + 3, lidTop(a) + 3.5);
    rs.closePath();
    return new THREE.ExtrudeGeometry(rs, { depth: 4, bevelEnabled: false }).translate(0, 0, z - 2);
  });
  return [slab, skirt, ...ribs];
}

/** The side cover's outline (x, y): from the back wall up and along under the lid, then round the clutch cover's rim. */
function sideOutline(): THREE.Shape {
  const { back, bottom } = SIDE;
  const s = new THREE.Shape();
  const a0 = Math.PI - Math.asin((bottom - RIM.y) / RIM.r); // where the rim meets the bottom edge
  const xEnd = LID.x1 - 1;
  const a1 = Math.acos((xEnd - RIM.x) / RIM.r); // where it meets the front edge
  s.moveTo(back, bottom);
  s.lineTo(RIM.x + RIM.r * Math.cos(a0), bottom);
  s.absarc(RIM.x, RIM.y, RIM.r, a0, a1, true);
  s.lineTo(xEnd, lidTop(xEnd) - 3);
  s.lineTo(back + 10, lidTop(back + 10) - 3);
  s.quadraticCurveTo(back, lidTop(back) - 3, back, lidTop(back) - 13);
  s.closePath();
  return s;
}

function side(): THREE.BufferGeometry[] {
  const { zIn, zOut } = SIDE;
  return [
    new THREE.ExtrudeGeometry(sideOutline(), { depth: zOut - zIn, bevelEnabled: true, bevelThickness: 1, bevelSize: 1.2, bevelOffset: -1.2, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, zIn),
  ];
}

/** Flange bolts round the lid's edges (heads up) and the side cover's (heads out to the right). */
function bolts(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(-LID.slope, 1, 0).normalize(); // square to the sloping top
  for (const x of [LID.x0 + 7, LID.x1 - 7])
    for (const z of [-62, -20, 24, 70]) out.push(place(flangeHex(8, 5), new THREE.Vector3(x, lidTop(x) - 0.2, z), up));
  const right = new THREE.Vector3(0, 0, 1);
  for (const [x, y] of [
    [SIDE.back + 7, SIDE.bottom + 9],
    [SIDE.back + 7, 476],
    [630, lidTop(630) - 10],
    [672, lidTop(672) - 9],
    [LID.x1 - 8, lidTop(LID.x1 - 8) - 7],
  ])
    out.push(place(flangeHex(8, 5), new THREE.Vector3(x, y, SIDE.zOut + 0.8), right));
  return out;
}

export function gearCase(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'gearbox-case';
  g.scale.setScalar(S);
  const shell = new THREE.Mesh(mergeAll([...lid(), ...side()]), castCase(k));
  shell.name = 'gearbox-case:shell';
  const heads = new THREE.Mesh(mergeAll(bolts()), k.darkSteel());
  heads.name = 'gearbox-case:bolts';
  g.add(shell, heads);
  return g;
}
