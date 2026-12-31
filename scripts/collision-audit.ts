/**
 * Collision and floating-part audit of a live MechanismScene, run in the browser from a dev build:
 *
 *   const a = await import('/scripts/collision-audit.ts');
 *   a.setUnit(0.15)                         // scene units per mm (the superbike's scale)
 *   a.audit(window.__lab.scene)            // parts that cut into each other in the current pose
 *   a.floating(window.__lab.scene)          // pieces that touch nothing
 *
 * For another pose set `scene.inputAngle` (radians of the input shaft) and call `scene.update(0)`: `scene.update(dt)`
 * alone does not turn the shaft, so the audit would measure the same pose again.
 *
 * Everything is measured in the mechanism's millimetres. A collision is a pair of triangles from two parts that
 * cross at an angle (faces lying flat on each other, a washer on its seat, are contact, not collision); each
 * pair of parts is reported with how many triangles cross and where. A floating piece is a connected piece of a
 * part's mesh whose nearest other surface is further than `tol` away.
 */
import * as THREE from 'three';
import { MeshBVH, ExtendedTriangle } from 'three-mesh-bvh';

interface Surface {
  part: string;
  mesh: THREE.Mesh;
  /** World-space triangle soup in mm and its tree. */
  geo: THREE.BufferGeometry;
  bvh: MeshBVH;
  box: THREE.Box3;
}

interface SceneLike {
  root: THREE.Object3D;
  parts: Map<string, { wrapper: THREE.Object3D }>;
}

/** Scene units per mm of the mechanism (the superbike is shown at 0.15). */
let UNIT = 1;
export const setUnit = (u: number): void => {
  UNIT = u;
};

function surfaces(scene: SceneLike, skip: (m: THREE.Mesh) => boolean = () => false): Surface[] {
  const owner = new Map<THREE.Object3D, string>();
  for (const [id, p] of scene.parts) owner.set(p.wrapper, id);
  scene.root.updateMatrixWorld(true);
  const toMm = new THREE.Matrix4().makeScale(1 / UNIT, 1 / UNIT, 1 / UNIT).multiply(scene.root.matrixWorld.clone().invert());
  const out: Surface[] = [];
  const v = new THREE.Vector3();
  for (const [id, p] of scene.parts) {
    p.wrapper.updateMatrixWorld(true);
    p.wrapper.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.isCap || skip(mesh)) return;
      // Only this part's own meshes (a part may carry another part's wrapper inside it).
      let q: THREE.Object3D | null = mesh;
      while (q && !owner.has(q)) q = q.parent;
      if (!q || owner.get(q) !== id) return;
      const src = mesh.geometry;
      const pos = src.attributes.position;
      if (!pos) return;
      const idx = src.index;
      const n = idx ? idx.count : pos.count;
      // An instanced mesh (the chain's links) is every copy of its geometry, each where its own matrix puts it.
      const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
      const copies = inst ? inst.count : 1;
      const arr = new Float32Array(n * 3 * copies);
      const base = new THREE.Matrix4().multiplyMatrices(toMm, mesh.matrixWorld);
      const one = new THREE.Matrix4();
      const m = new THREE.Matrix4();
      for (let c = 0; c < copies; c++) {
        if (inst) inst.getMatrixAt(c, one);
        m.multiplyMatrices(base, one);
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m);
          const k = (c * n + i) * 3;
          arr[k] = v.x;
          arr[k + 1] = v.y;
          arr[k + 2] = v.z;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      geo.computeBoundingBox();
      if (n < 3) return;
      const bvh = new MeshBVH(geo);
      geo.boundsTree = bvh; // used by closestPointToGeometry on the other side
      out.push({ part: id, mesh, geo, bvh, box: geo.boundingBox!.clone() });
    });
  }
  return out;
}

export interface Clash {
  a: string;
  b: string;
  meshA: string;
  meshB: string;
  crossings: number;
  /** Up to three points (mm, mechanism frame) on the crossing. */
  at: number[][];
  /** Points along the crossing (mm), up to 48, for the visibility check. */
  points: THREE.Vector3[];
  /** Crossing points that can be seen from outside (set by `visible`). */
  seen?: number;
  /** Size of the crossing region (mm): the diagonal of the box round the crossing segments. */
  extent: number;
}

/**
 * Pairs of parts whose surfaces cross. `minExtent` drops crossings smaller than that (mm): a bolt end that
 * grazes a face over a tenth of a millimetre is not worth a report.
 */
export function audit(scene: SceneLike, opts: { minExtent?: number; ignore?: [string, string][]; skip?: (m: THREE.Mesh) => boolean } = {}): Clash[] {
  const list = surfaces(scene, opts.skip);
  const ignore = new Set((opts.ignore ?? []).map(([a, b]) => [a, b].sort().join('|')));
  const clashes: Clash[] = [];
  const ident = new THREE.Matrix4();
  const seg = new THREE.Line3();
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const A = list[i];
      const B = list[j];
      if (A.part === B.part) continue;
      if (ignore.has([A.part, B.part].sort().join('|'))) continue;
      if (!A.box.intersectsBox(B.box)) continue;
      let crossings = 0;
      const pts: THREE.Vector3[] = [];
      const box = new THREE.Box3();
      A.bvh.bvhcast(B.bvh, ident, {
        intersectsTriangles(t1: ExtendedTriangle, t2: ExtendedTriangle) {
          const n1 = t1.getNormal(new THREE.Vector3());
          const n2 = t2.getNormal(new THREE.Vector3());
          // Faces lying on each other: contact, not a collision.
          if (Math.abs(n1.dot(n2)) > 0.985) return false;
          if (!t1.intersectsTriangle(t2, seg)) return false;
          if (seg.distance() < 1e-4) return false;
          crossings++;
          box.expandByPoint(seg.start).expandByPoint(seg.end);
          pts.push(seg.getCenter(new THREE.Vector3()));
          return false;
        },
      });
      if (!crossings) continue;
      const extent = box.getSize(new THREE.Vector3()).length();
      if (extent < (opts.minExtent ?? 0.5)) continue;
      clashes.push({
        a: A.part,
        b: B.part,
        meshA: A.mesh.name,
        meshB: B.mesh.name,
        crossings,
        at: pts.slice(0, 3).map((p) => [p.x, p.y, p.z].map((n) => Math.round(n))),
        points: pts.filter((_, k) => k % Math.max(1, Math.floor(pts.length / 48)) === 0).slice(0, 48),
        extent: Math.round(extent * 10) / 10,
      });
    }
  }
  return clashes.sort((x, y) => y.extent - x.extent);
}

/** Connected pieces of a triangle soup (vertices welded at 0.01 mm). */
function pieces(geo: THREE.BufferGeometry): number[][] {
  const pos = geo.attributes.position.array as Float32Array;
  const n = pos.length / 9;
  const key = (i: number): string =>
    `${Math.round(pos[i * 3] * 100)},${Math.round(pos[i * 3 + 1] * 100)},${Math.round(pos[i * 3 + 2] * 100)}`;
  const vid = new Map<string, number>();
  const parent: number[] = [];
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const tv: number[] = [];
  for (let i = 0; i < n * 3; i++) {
    const k = key(i);
    let id = vid.get(k);
    if (id === undefined) {
      id = parent.length;
      parent.push(id);
      vid.set(k, id);
    }
    tv.push(id);
  }
  for (let t = 0; t < n; t++) {
    const a = find(tv[t * 3]);
    parent[find(tv[t * 3 + 1])] = a;
    parent[find(tv[t * 3 + 2])] = a;
  }
  const groups = new Map<number, number[]>();
  for (let t = 0; t < n; t++) {
    const r = find(tv[t * 3]);
    let g = groups.get(r);
    if (!g) groups.set(r, (g = []));
    g.push(t);
  }
  return [...groups.values()];
}

export interface Floater {
  part: string;
  mesh: string;
  triangles: number;
  /** Centre of the piece (mm) and the gap to the nearest other surface (mm). */
  at: number[];
  gap: number;
  /** Move (mm) that brings the piece onto the nearest surface (from the exact pass). */
  to?: number[];
}

/**
 * Pieces (connected parts of a mesh) that touch no other surface within `tol` mm: nothing holds them. Pieces
 * smaller than `minTris` triangles are left out (a rivet head on its own is still a piece of the part).
 */
export function floating(scene: SceneLike, opts: { tol?: number; minTris?: number; only?: string[]; skip?: (m: THREE.Mesh) => boolean } = {}): Floater[] {
  const tol = opts.tol ?? 0.6;
  const list = surfaces(scene, opts.skip);
  const out: Floater[] = [];
  const q = new THREE.Vector3();
  /** Nearest surface of O to p within reach (mm), leaving out the triangles in `own`; Infinity if none. */
  const nearest = (O: Surface, p: THREE.Vector3, reach: number, own: Set<number> | null): number => {
    let best = reach;
    const index = O.geo.index!.array;
    O.bvh.shapecast({
      intersectsBounds: (box: THREE.Box3) => box.distanceToPoint(p) < best,
      intersectsTriangle: (t: ExtendedTriangle, ti: number) => {
        if (own && own.has(Math.floor(index[ti * 3] / 3))) return false;
        const d = t.closestPointToPoint(p, q).distanceTo(p);
        if (d < best) best = d;
        return best <= tol;
      },
    });
    return best;
  };
  for (const S of list) {
    if (opts.only && !opts.only.includes(S.part)) continue;
    const pos = S.geo.attributes.position.array as Float32Array;
    for (const piece of pieces(S.geo)) {
      if (piece.length < (opts.minTris ?? 1)) continue;
      const own = new Set(piece);
      const box = new THREE.Box3();
      const pts: THREE.Vector3[] = [];
      for (const t of piece) {
        for (let k = 0; k < 3; k++) {
          const p = new THREE.Vector3(pos[t * 9 + k * 3], pos[t * 9 + k * 3 + 1], pos[t * 9 + k * 3 + 2]);
          box.expandByPoint(p);
          pts.push(p);
        }
      }
      const near = box.clone().expandByScalar(tol);
      const others = list.filter((O) => O.box.intersectsBox(near));
      // Quick pass: from the piece's vertices. Most pieces are held at a vertex and stop here.
      let gap = Infinity;
      let move: THREE.Vector3 | null = null;
      for (const p of pts) {
        for (const O of others) gap = Math.min(gap, nearest(O, p, Math.min(gap, 60), O === S ? own : null));
        if (gap <= tol) break;
      }
      // Exact pass for what is left: true surface-to-surface distance to the other meshes (a piece may rest
      // on a face between that face's vertices, which the quick pass cannot see).
      if (gap > tol) {
        const soup = new Float32Array(piece.length * 9);
        piece.forEach((t, i) => soup.set(pos.subarray(t * 9, t * 9 + 9), i * 9));
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', new THREE.BufferAttribute(soup, 3));
        const pb = new MeshBVH(pg);
        const t1 = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
        const t2 = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
        gap = Infinity;
        for (const O of others) {
          let geo = O.geo;
          if (O === S) {
            // The rest of the same mesh, without this piece.
            const rest = new Float32Array(pos.length - soup.length);
            let o = 0;
            for (let t = 0; t < pos.length / 9; t++) if (!own.has(t)) rest.set(pos.subarray(t * 9, t * 9 + 9), (o++) * 9);
            if (!o) continue;
            geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(rest, 3));
            geo.boundsTree = new MeshBVH(geo);
          }
          const hit = pb.closestPointToGeometry(geo, new THREE.Matrix4(), t1 as never, t2 as never, 0, Math.min(gap, 60)) as { distance: number } | null;
          if (hit && hit.distance < gap) {
            gap = hit.distance;
            move = t2.point.clone().sub(t1.point);
          }
          if (gap <= tol) break;
        }
      }
      if (gap > tol) {
        const c = box.getCenter(new THREE.Vector3());
        out.push({ part: S.part, mesh: S.mesh.name, triangles: piece.length, at: [c.x, c.y, c.z].map((n) => Math.round(n)), gap: gap === Infinity ? 99 : Math.round(gap * 10) / 10, to: move ? [move.x, move.y, move.z].map((n) => Math.round(n * 10) / 10) : undefined });
      }
    }
  }
  return out.sort((x, y) => y.gap - x.gap);
}

/**
 * Marks how many crossing points of each clash can be seen from outside: from 14 directions (axes and
 * diagonals) a ray comes in from far away and reaches the point before any other surface. See-through
 * materials (glass) do not block. Returns the clashes with at least one point in sight.
 */
export function visible(scene: SceneLike, clashes: Clash[], skip: (m: THREE.Mesh) => boolean = () => false): Clash[] {
  const list = surfaces(scene, (m) => skip(m) || (m.material as THREE.Material).transparent === true);
  const dirs: THREE.Vector3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    const n = Math.abs(x) + Math.abs(y) + Math.abs(z);
    if (n === 1 || n === 3) dirs.push(new THREE.Vector3(x, y, z).normalize());
  }
  const ray = new THREE.Ray();
  for (const c of clashes) {
    let seen = 0;
    for (const p of c.points) {
      for (const d of dirs) {
        ray.origin.copy(p).addScaledVector(d, 4000);
        ray.direction.copy(d).negate();
        let first = Infinity;
        for (const S of list) {
          if (!ray.intersectsBox(S.box)) continue;
          const hit = S.bvh.raycastFirst(ray, THREE.DoubleSide, 0, first);
          if (hit && hit.distance < first) first = hit.distance;
        }
        if (first > 4000 - 1.5) {
          seen++;
          break;
        }
      }
    }
    c.seen = seen;
  }
  return clashes.filter((c) => (c.seen ?? 0) > 0);
}
