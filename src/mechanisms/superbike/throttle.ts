/**
 * The throttle butterflies: one in each of the four throttle bodies of the model (two pairs in the vee, under
 * the intake trumpets), a brass disc on a steel spindle across the bore. They open with the engine speed the
 * dash reads (riding.ts, `reading`): nearly shut at idle, wide open towards the red line.
 *
 * Measured: the bores are 64.2 mm across, their axes lean 4° forwards; a pair's bores are at z −54.35 and
 * 47.05. Each bore widens into a cavity of r ≈ 41 below its throat (the model closed the throat with a floor,
 * which glb.ts leaves out, so that the disc can swing down into the cavity). The disc's lower half swings away
 * from what juts into the cavity on the other side (the injector's nose). Built in mm in the bike's frame.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { reading } from './riding';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Each pair: the bore's centre (x at the disc's height y), its lean (dx/dy) and which way the disc opens. */
export const THROTTLES = [
  { x: 778.26, y: 768, lean: 0.068, turn: 1 },
  { x: 925.1, y: 760, lean: 0.073, turn: -1 },
];
export const BORE_Z = [-54.35, 47.05];
/** The model's floors across the throats (mm up): left out (glb.ts). */
export const THROAT_FLOORS = [
  { x: 779.4, y: 765.5 },
  { x: 926, y: 755 },
];
const R_BORE = 32.1;
const R_DISC = 31.6;
/** Opening (rad from shut): at idle and at full throttle, and the engine speeds (min⁻¹) they come at. */
const OPEN = { idle: THREE.MathUtils.degToRad(6), full: THREE.MathUtils.degToRad(84), rpm0: 1200, rpm1: 13000 };

export function throttles(k: MaterialKit): THREE.Group {
  const brass = k.steel() === k.steel() ? k.steel() : new THREE.MeshStandardMaterial({ name: 'throttle_brass', color: '#c8a24a', metalness: 1, roughness: 0.28 });
  const g = new THREE.Group();
  g.name = 'throttles';
  g.scale.setScalar(S);
  for (const t of THROTTLES)
    for (const z of BORE_Z) {
      const pivot = new THREE.Group();
      pivot.name = 'throttle-butterfly';
      pivot.position.set(t.x, t.y, z);
      pivot.userData = { lean: -Math.atan(t.lean), turn: t.turn };
      // The disc (shut: square to the bore's axis), its two screws, and the spindle into both walls.
      const disc = new THREE.CylinderGeometry(R_DISC, R_DISC, 1.4, 48);
      const screws = [-9, 9].map((x) => new THREE.CylinderGeometry(1.7, 1.7, 1.1, 12).translate(x, 1.1, 0));
      const spindle = new THREE.CylinderGeometry(2.6, 2.6, 2 * (R_BORE + 2), 16).rotateX(Math.PI / 2);
      const boss = new THREE.CylinderGeometry(3.6, 3.6, 2 * R_DISC - 6, 16).rotateX(Math.PI / 2).scale(1, 0.55, 1);
      const a = new THREE.Mesh(disc, brass);
      a.name = 'throttle-butterfly:disc';
      const b = new THREE.Mesh(mergeGeometries([spindle, boss, ...screws]), k.darkSteel());
      b.name = 'throttle-butterfly:spindle';
      pivot.add(a, b);
      pivot.rotation.z = pivot.userData.lean + t.turn * OPEN.idle;
      g.add(pivot);
    }
  return g;
}

/** Each frame (the engine part's drive): the butterflies follow the engine speed, eased. */
export function driveThrottles(obj: THREE.Object3D): void {
  const u = THREE.MathUtils.clamp((reading.rpm - OPEN.rpm0) / (OPEN.rpm1 - OPEN.rpm0), 0, 1);
  const target = reading.rpm <= 0 ? OPEN.idle : OPEN.idle + (OPEN.full - OPEN.idle) * u;
  obj.traverse((o) => {
    if (o.name !== 'throttle-butterfly') return;
    const d = o.userData as { lean: number; turn: number; open?: number };
    d.open = (d.open ?? target) + (target - (d.open ?? target)) * 0.15;
    o.rotation.z = d.lean + d.turn * d.open;
  });
}
