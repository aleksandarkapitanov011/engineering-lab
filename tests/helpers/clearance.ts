/** Measure the nearest pair of triangle surfaces in a frozen pose, in model millimetres. */
import { Matrix4, Mesh, type Object3D } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

function surfaces(part: Object3D) {
  part.updateWorldMatrix(true, true);
  const meshes: Mesh[] = [];
  part.traverseVisible(o => {
    if (o instanceof Mesh && !o.userData.isCap) {
      if ('isInstancedMesh' in o || 'isSkinnedMesh' in o || o.morphTargetInfluences) {
        throw new Error('Bake animated or instanced surfaces before measuring clearance');
      }
      meshes.push(o);
    }
  });
  if (!meshes.length) throw new Error('No visible mesh for ' + part.name);
  return meshes.map(mesh => {
    // World-space copies handle nested scales and protect shared GLB indices from BVH reordering.
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geometry.clearGroups();
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    const tree = new MeshBVH(geometry);
    geometry.boundsTree = tree;
    return { geometry, bounds, tree };
  });
}

/** Zero includes intentional contact. A positive gap does not rule out complete containment. */
export function surfaceGap(a: Object3D, b: Object3D, unitsPerMm = 1): number {
  if (!Number.isFinite(unitsPerMm) || unitsPerMm <= 0) throw new RangeError('Invalid scale');
  const left = surfaces(a), right = surfaces(b);
  const identity = new Matrix4();
  let gap = Infinity;
  for (const x of left) for (const y of right) {
    if (Number.isFinite(gap) && !x.bounds.clone().expandByScalar(gap).intersectsBox(y.bounds)) continue;
    const match = x.tree.closestPointToGeometry(y.geometry, identity, undefined, undefined, 0, gap);
    if (match) gap = Math.min(gap, match.distance);
    if (gap === 0) return 0;
  }
  if (!Number.isFinite(gap)) throw new Error('Cannot measure these surfaces');
  return gap / unitsPerMm;
}
