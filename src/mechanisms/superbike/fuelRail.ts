/**
 * Fuel injection: two fuel rails, one behind the rear throttle bodies and one in front of the front ones, each
 * feeding the two injectors of its bank. An injector sits in its body's outer wall below the airbox, pointed
 * down into the bore under the butterfly; its top is held in a cup on the rail, its plug faces out. A hose on
 * the left joins the two rails; on the right the rear rail ends in the pressure regulator, the front one in the
 * inlet for the feed from the tank's pump.
 *
 * Built in mm in the bike's frame, on the engine, and shown at the scale S. Measured on the model: the bodies'
 * rear wall stands at x 737–738 for y 775–795 (a lip runs back to x 724.7 at the top, 805), their front wall at
 * x 966–968 for y 755–775 (a lip runs out to 982 at 785); the bores are at z −54.35 and 47.05. The space behind
 * and in front of them is clear across, inside the frame's sides (|z| ≥ 114).
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised, plastic, rubber, aluminium } from './look';
import { BORE_Z } from './throttle';
import { between, hexAt, hoseAlong, mergeAll } from './rearBrake';
import { S } from './params';

/**
 * Each bank: where its injectors seat on the body's wall (x, y; z from the bores), the way they point into it,
 * and the rail's ends across.
 */
const BANKS = [
  { name: 'rear', seat: new THREE.Vector2(737.6, 778), dir: new THREE.Vector3(0.85, -0.53, 0), ends: [-82, 68] },
  { name: 'front', seat: new THREE.Vector2(967.2, 761), dir: new THREE.Vector3(-0.77, -0.64, 0), ends: [-82, 68] },
] as const;
/** From the seat back along the injector: its body's length, the cup on the rail, the rail's middle. */
const INJ = { body: 26, cup: 6, rail: 36, r: 6.8 };
/** The rail's section (mm). */
const RAIL = { w: 15, h: 14 };

/** A rounded square bar along z from z0 to z1 at (x, y), its section turned so its width lies square to `d`. */
function bar(x: number, y: number, z0: number, z1: number, d: THREE.Vector3): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const { w, h } = RAIL;
  const r = 3;
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const a = Math.atan2(d.y, d.x);
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelOffset: -1, bevelSegments: 2, curveSegments: 4 })
    .rotateZ(a)
    .translate(x, y, z0);
}

export function fuelRails(k: MaterialKit): THREE.Group {
  const rail: THREE.BufferGeometry[] = [];
  const bodies: THREE.BufferGeometry[] = [];
  const seals: THREE.BufferGeometry[] = [];
  const plugs: THREE.BufferGeometry[] = [];
  const fittings: THREE.BufferGeometry[] = [];
  const railEnds: THREE.Vector3[][] = [];
  for (const b of BANKS) {
    const d = b.dir.clone().normalize();
    const out = d.clone().negate();
    const R = new THREE.Vector3(b.seat.x, b.seat.y, 0).addScaledVector(out, INJ.rail);
    rail.push(bar(R.x, R.y, b.ends[0], b.ends[1], d));
    // The plugs face away from the rail, up and out (square to the injector, in the bike's x–y plane).
    const side = new THREE.Vector3(-d.y, d.x, 0);
    if (side.y < 0) side.negate();
    for (const z of BORE_Z) {
      const seat = new THREE.Vector3(b.seat.x, b.seat.y, z);
      const at = (s: number): THREE.Vector3 => seat.clone().addScaledVector(out, s);
      // Nozzle into the wall, the body (fat in the middle where the coil is), its upper O-ring and the cup.
      bodies.push(between(3.6, at(-7), at(1.5), 16));
      bodies.push(between(INJ.r - 1.6, at(1.5), at(5), 20));
      bodies.push(between(INJ.r, at(5), at(INJ.body - 6), 24));
      bodies.push(between(INJ.r - 1.8, at(INJ.body - 6), at(INJ.body), 20));
      seals.push(between(INJ.r - 0.6, at(1.6), at(3.8), 20), between(INJ.r - 1.2, at(INJ.body - 1.5), at(INJ.body + 0.5), 20));
      fittings.push(between(INJ.r + 1.2, at(INJ.body), at(INJ.rail - RAIL.h / 2 + 1), 24)); // the rail's cup
      // The plug: a block on the body's side with its latch.
      const c = at(INJ.body - 12).addScaledVector(side, INJ.r + 3.5);
      const box = new THREE.BoxGeometry(11, 7, 10);
      box.applyMatrix4(new THREE.Matrix4().makeBasis(out, side, new THREE.Vector3(0, 0, 1)).setPosition(c));
      plugs.push(box);
      const latch = new THREE.BoxGeometry(6, 1.6, 4);
      latch.applyMatrix4(new THREE.Matrix4().makeBasis(out, side, new THREE.Vector3(0, 0, 1)).setPosition(c.clone().addScaledVector(side, 4.2)));
      plugs.push(latch);
    }
    // End fittings: a hex union on the left end (the crossover), and on the right a regulator (rear) or the
    // inlet union (front).
    const left = new THREE.Vector3(R.x, R.y, b.ends[0] - 1);
    const right = new THREE.Vector3(R.x, R.y, b.ends[1] + 1);
    fittings.push(hexAt(8, 6, left.clone().setZ(left.z - 3), new THREE.Vector3(0, 0, -1)), between(4.5, left.clone().setZ(left.z - 6), left.clone().setZ(left.z - 14), 16));
    if (b.name === 'rear') {
      fittings.push(between(13, right, right.clone().setZ(right.z + 12), 32), between(11, right.clone().setZ(right.z + 12), right.clone().setZ(right.z + 20), 32));
      fittings.push(between(3, right.clone().setZ(right.z + 20), right.clone().setZ(right.z + 26), 12)); // its vacuum nipple
    } else {
      fittings.push(hexAt(8, 6, right.clone().setZ(right.z + 3), new THREE.Vector3(0, 0, 1)), between(4.5, right.clone().setZ(right.z + 6), right.clone().setZ(right.z + 14), 16));
    }
    railEnds.push([left.clone().setZ(left.z - 14), right.clone().setZ(right.z + 14)]);
  }
  // The crossover on the left: out of the rear rail's union, along outside the throttle bodies, into the front
  // rail's.
  const [rearL] = railEnds[0];
  const [frontL] = railEnds[1];
  const hose = hoseAlong(
    [rearL, rearL.clone().add(new THREE.Vector3(8, -3, -12)), new THREE.Vector3(760, 790, -108), new THREE.Vector3(860, 787, -108), new THREE.Vector3(955, 782, -108), frontL.clone().add(new THREE.Vector3(-8, -1, -12)), frontL],
    3.6,
  );
  const g = new THREE.Group();
  g.name = 'fuel-injection';
  const mesh = (name: string, list: THREE.BufferGeometry[], m: THREE.Material): void => {
    const o = new THREE.Mesh(mergeAll(list), m);
    o.name = `fuel-injection:${name}`;
    g.add(o);
  };
  mesh('rails', rail, anodised(k, '#b01a1f'));
  mesh('injectors', [...bodies, ...plugs], plastic(k));
  mesh('seals', seals, anodised(k, '#6b2f1e'));
  mesh('fittings', [...fittings, ...hose.ends], aluminium(k));
  mesh('hose', [hose.tube], rubber(k));
  g.scale.setScalar(S);
  return g;
}

/** The front rail's inlet (mm): where the feed from the pump joins it. */
export const RAIL_INLET = (() => {
  const b = BANKS[1];
  const R = new THREE.Vector3(b.seat.x, b.seat.y, 0).addScaledVector(b.dir.clone().normalize().negate(), INJ.rail);
  return new THREE.Vector3(R.x, R.y, b.ends[1] + 15);
})();
