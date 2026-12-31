/** The current in the notebook (page 24) and in the starting motion: bright beads along the bike's own cables. */
import * as THREE from 'three';
import { STARTER_STUD } from './electrics';
import { SINGLES, STARTER_LEAD } from './harnessRoutes';
import { S } from './params';

const curve = (pts: readonly (readonly number[])[]): THREE.CatmullRomCurve3 =>
  new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] * S, p[1] * S, p[2] * S)), false, 'centripetal');
/** From the battery to the starter's stud, inside the engine too. */
export const starterPath = (): THREE.CatmullRomCurve3 => curve([...SINGLES.starter, ...STARTER_LEAD, STARTER_STUD]);
/** From the regulator to the battery. */
export const chargePath = (): THREE.CatmullRomCurve3 => curve(SINGLES.charge);
/** The three phases, over the cables harness.ts lays between the engine's posts and the regulator. */
export const phasePaths = (): THREE.CatmullRomCurve3[] =>
  ([[808, 540, 574], [818, 526, 558], [830, 512, 542]] as const).map(([x, y, y1]) => curve([[x - 12, 505, -122], [x, y, -126], [x, y + 13, -140], [x + 5, y1 - 4, -151], [851, y1, -152]]));

export interface Beads {
  mesh: THREE.InstancedMesh;
  /** At time t, faded in to `on` (0…1). Alternating current (`swing`) only goes to and fro; direct current runs on. */
  run(t: number, on: number, swing?: boolean): void;
}

/** Beads of radius r (mm), a `gap` (mm) apart, in one draw call; seen through whatever stands in front. */
export function beadsAlong(path: THREE.CatmullRomCurve3, color: string, gap = 34, r = 6.2): Beads {
  const at = new THREE.Vector3();
  const place = new THREE.Matrix4();
  const n = Math.max(2, Math.round(path.getLength() / S / gap));
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r * S, 12, 10), mat, n);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  return {
    mesh,
    run(t, on, swing) {
      mat.opacity = on;
      mesh.visible = on > 0.03;
      if (!mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const q = swing ? (i + 0.5 + 0.32 * Math.sin(t * 9)) / n : ((i + t * 1.7) % n) / n;
        mesh.setMatrixAt(i, place.setPosition(path.getPointAt(q, at)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
