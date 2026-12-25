import * as THREE from 'three';

/**
 * Pieces of a part (triangles joined at their corners) that neither pass through nor touch any other piece of it.
 * Gives the middle of each, mm. `scale`: scene units per mm.
 */
export function loosePieces(part: THREE.Object3D, scale: number): string[] {
  const tris: THREE.Vector3[][] = [];
  const toMm = new THREE.Matrix4().makeScale(1 / scale, 1 / scale, 1 / scale);
  part.updateMatrixWorld(true);
  part.traverse((o) => {
    const mesh = o as THREE.Mesh;
    // The holes are dark spots laid on the walls.
    if (!mesh.isMesh || mesh.name.endsWith(':hole')) return;
    const copies = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
    const p = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry).attributes.position;
    const one = new THREE.Matrix4();
    for (let c = 0; c < (copies?.count ?? 1); c++) {
      if (copies) copies.getMatrixAt(c, one);
      const at = mesh.matrixWorld.clone().multiply(one).premultiply(toMm);
      for (let i = 0; i < p.count; i += 3) tris.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(at)));
    }
  });
  const up = tris.map((_, i) => i);
  const root = (i: number): number => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const corner = new Map<string, number>();
  tris.forEach((t, i) =>
    t.forEach((v) => {
      const key = v.toArray().map((c) => Math.round(c * 20)).join();
      const j = corner.get(key);
      if (j === undefined) corner.set(key, i);
      else up[root(i)] = root(j);
    }),
  );
  const pieces = new Map<number, number[]>();
  tris.forEach((_, i) => pieces.set(root(i), [...(pieces.get(root(i)) ?? []), i]));
  if (pieces.size === 1) return [];
  const boxes = tris.map((t) => new THREE.Box3().setFromPoints(t));
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  /** Whether an edge of the triangles `a` meets one of the triangles `b`, within half a millimetre. */
  const meets = (a: number[], b: number[]): boolean =>
    a.some((i) =>
      [0, 1, 2].some((k) => {
        const [from, to] = [tris[i][k], tris[i][(k + 1) % 3]];
        const length = from.distanceTo(to);
        if (length < 1e-6) return false;
        ray.origin.copy(from);
        ray.direction.copy(to).sub(from).normalize();
        return b.some((j) => ray.intersectTriangle(tris[j][0], tris[j][1], tris[j][2], false, hit) !== null && hit.distanceTo(from) <= length + 0.5);
      }),
    );
  const loose: string[] = [];
  for (const own of pieces.values()) {
    const mine = new Set(own);
    const box = own.reduce((b, i) => b.union(boxes[i]), new THREE.Box3()).expandByScalar(0.5);
    const near = boxes.flatMap((b, i) => (!mine.has(i) && box.intersectsBox(b) ? [i] : []));
    if (!meets(own, near) && !meets(near, own)) loose.push(own.reduce((b, i) => b.union(boxes[i]), new THREE.Box3()).getCenter(new THREE.Vector3()).toArray().map(Math.round).join(', '));
  }
  return loose;
}
