/**
 * Draws the many pieces of a big mechanism in a few goes. On a phone the time of a frame goes into preparing every
 * mesh for the graphics card, not into drawing it: a bike of 470 pieces costs 470 rounds of that, twice with the
 * shadow. Here the pieces with like materials are put into one THREE.BatchedMesh, which draws them all at once, each
 * with its own position, colour, roughness and metalness.
 *
 * The meshes of the scene stay as they are for everyone else (poses, taps, highlights, sections). Right before each
 * render every piece that looks as it was built (or, around a selected part, faded like the rest) is drawn by its
 * batch and skipped itself; one that is highlighted, cut, painted by a stress field or swapped draws itself.
 */
import * as THREE from 'three';
import { lookOf, usesUv } from './bundle';
import { breathe, inSlices } from './slices';

type Mat = THREE.MeshStandardMaterial;

/** The look of a material apart from what each piece keeps for itself in the batch; null: it has to draw itself. */
function commonLook(m: THREE.Mesh, seen: Map<object, number>, looks: Map<Mat, string | null>): string | null {
  const mat = m.material as Mat;
  // See-through pieces are drawn back to front, one by one; only those with an order of their own (decals) go together.
  if (mat.transparent && (mat.depthWrite || !m.renderOrder)) return null;
  if (!mat.isMeshStandardMaterial || mat.vertexColors || mat.alphaTest) return null;
  let look = looks.get(mat);
  if (look === undefined) looks.set(mat, (look = plainLook(mat, seen)));
  const uv = usesUv(mat) ? Object.keys(m.geometry.attributes).filter((n) => n.startsWith('uv')).sort().join() : '';
  return look && [look, uv, m.castShadow, m.receiveShadow, m.renderOrder].join('|');
}
/** `lookOf` the material without its colour, roughness and metalness. */
function plainLook(mat: Mat, seen: Map<object, number>): string | null {
  const { name, color, roughness, metalness, userData } = mat;
  mat.name = '';
  mat.color = WHITE;
  mat.roughness = mat.metalness = 1;
  mat.userData = userData.finish ? { finish: userData.finish } : {};
  try {
    return lookOf(mat, seen); // (null: a shader of its own, other than a surface finish)
  } finally {
    Object.assign(mat, { name, color, roughness, metalness, userData });
  }
}
const WHITE = new THREE.Color(1, 1, 1);

/** Roughness and metalness travel in the fourth number of the piece's colour. */
const pack = (roughness: number, metalness: number): number => Math.round(roughness * 1000) + 0.25 + metalness * 0.5;
export function readPacked(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= floor( vColor.a ) / 1000.0;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= clamp( ( fract( vColor.a ) - 0.25 ) * 2.0, 0.0, 1.0 );');
}

/** The batches made so far, by the geometries in them: never drawn, each scene gets copies that share the buffers. */
const made = new Map<string, THREE.BatchedMesh>();

function batchOf(list: THREE.Mesh[], material: Mat): THREE.BatchedMesh {
  const key = list.map((m) => m.geometry.id).join();
  let master = made.get(key);
  if (!master) {
    const shapes = [...new Set(list.map((m) => m.geometry))];
    const sum = (n: (g: THREE.BufferGeometry) => number): number => shapes.reduce((a, g) => a + n(g), 0);
    const all = (master = new THREE.BatchedMesh(list.length, sum((g) => g.attributes.position.count), sum((g) => g.index!.count), material));
    const names = ['position', 'normal', ...(usesUv(material) ? Object.keys(shapes[0].attributes).filter((n) => n.startsWith('uv')) : [])];
    const ids = new Map(
      shapes.map((g) => {
        const only = new THREE.BufferGeometry().setIndex(g.index);
        for (const n of names) only.setAttribute(n, g.attributes[n]);
        return [g, all.addGeometry(only)];
      }),
    );
    for (const m of list) all.addInstance(ids.get(m.geometry)!);
    // The colours' table has to be there before the shader is made.
    for (let i = 0; i < list.length; i++) all.setColorAt(i, new THREE.Vector4(1, 1, 1, 1));
    all.perObjectFrustumCulled = false;
    all.sortObjects = false;
    // (BatchedMesh copies its buffers when cloned; they never change here, so the copies use the same.)
    const { geometry } = all;
    geometry.clone = () => geometry;
    made.set(key, all);
  }
  const out = new THREE.BatchedMesh(list.length, 3, 3, material).copy(master);
  out.material = material;
  out.name = 'batch';
  out.frustumCulled = false;
  // (Asked for only to sort the scene; working it out from every piece takes long.)
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  out.boundingBox = new THREE.Box3();
  out.matrixAutoUpdate = false;
  out.matrixWorldAutoUpdate = false; // the pieces give their places in the world
  out.raycast = () => undefined;
  return out;
}

interface Piece {
  mesh: THREE.Mesh;
  mat: Mat;
  geometry: THREE.BufferGeometry;
  id: number;
  glow: THREE.Color;
  /** The material's other settings, as the batch has them. */
  env: number;
  map: THREE.Texture | null;
  clear: boolean;
  opacity: number;
  castShadow: boolean;
  depthWrite: boolean;
  shown: boolean;
  inView: boolean;
  state: number;
  place: Float32Array;
  color: THREE.Vector4;
}

interface Batch {
  mesh: THREE.BatchedMesh;
  own: Mat;
  pieces: Piece[];
  /** The state (see PartBatch.state) it is drawn in. */
  look: number;
}

export class PartBatch {
  private readonly batches: Batch[] = [];
  private skipped: THREE.Mesh[] = [];

  /** `meshes`: the pieces of the mechanism, each with a material of its part, as built. */
  constructor(
    private readonly scene: THREE.Scene,
    meshes: THREE.Mesh[],
  ) {
    const seen = new Map<object, number>();
    const looks = new Map<Mat, string | null>();
    const alike = new Map<string, THREE.Mesh[]>();
    for (const m of meshes) {
      const g = m.geometry;
      if ((m as THREE.InstancedMesh).isInstancedMesh || m.userData.gives || !g.index || !g.attributes.normal) continue;
      const look = commonLook(m, seen, looks);
      if (look) alike.set(look, [...(alike.get(look) ?? []), m]);
    }
    for (const list of alike.values()) {
      if (list.length < 2) continue;
      const first = list[0];
      const src = first.material as Mat;
      const tags = src.userData;
      src.userData = {}; // (three copies them through JSON)
      const material = src.clone();
      src.userData = tags;
      material.color.set(1, 1, 1);
      material.roughness = material.metalness = 1;
      // A surface finish (finish.ts) goes by the position on the piece itself: it stays as it is.
      const finish = Object.hasOwn(src, 'onBeforeCompile') ? src.onBeforeCompile : null;
      const key = finish ? `batch:${src.customProgramCacheKey()}` : 'batch';
      material.onBeforeCompile = (shader, renderer) => {
        finish?.(shader, renderer);
        readPacked(shader);
      };
      material.customProgramCacheKey = () => key;
      const batch = batchOf(list, material);
      batch.castShadow = first.castShadow;
      batch.receiveShadow = first.receiveShadow;
      batch.renderOrder = first.renderOrder;
      const pieces = list.map((mesh, id): Piece => {
        const mat = mesh.material as Mat;
        batch.setVisibleAt(id, true);
        return { mesh, mat, geometry: mesh.geometry, id, glow: mat.emissive.clone(), env: mat.envMapIntensity, map: mat.map, clear: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite, castShadow: mesh.castShadow, shown: true, inView: true, state: 0, place: new Float32Array(16).fill(NaN), color: new THREE.Vector4(NaN) };
      });
      this.batches.push({ mesh: batch, own: material, pieces, look: 0 });
      scene.add(batch);
    }
    this.after();
    batches.set(scene, this);
    scene.onBeforeRender = () => this.before();
    scene.onAfterRender = () => this.after();
  }

  /** How the piece looks now: 0 as built, 0…1 faded to that opacity (the parts around a selected one), -1 neither. */
  private state(p: Piece): number {
    const { mesh, mat } = p;
    if (mesh.material !== mat || mesh.geometry !== p.geometry) return -1;
    if (mat.vertexColors || mat.envMapIntensity !== p.env || mat.map !== p.map || mat.clippingPlanes?.length) return -1;
    const e = mat.emissive;
    if (e.r !== p.glow.r || e.g !== p.glow.g || e.b !== p.glow.b) return -1;
    if (mat.transparent === p.clear && mat.opacity === p.opacity && mat.depthWrite === p.depthWrite) return mesh.castShadow === p.castShadow ? 0 : -1;
    return mat.transparent && !mat.depthWrite && !mesh.castShadow && mat.opacity < 1 ? mat.opacity : -1;
  }

  /** The batch is drawn as most of its pieces are now: as built, or faded; the others draw themselves. */
  private chooseLook(b: Batch): void {
    const votes = new Map<number, number>();
    for (const p of b.pieces) if (p.state >= 0) votes.set(p.state, (votes.get(p.state) ?? 0) + 1);
    let look = 0;
    let most = 0;
    for (const [state, n] of votes) if (n > most) [look, most] = [state, n];
    if (look === b.look) return;
    const [first] = b.pieces;
    const mat = b.own;
    b.look = look;
    mat.opacity = look || first.opacity;
    mat.depthWrite = look ? false : first.depthWrite;
    if (mat.transparent !== (look ? true : first.clear)) {
      mat.transparent = !mat.transparent;
      mat.needsUpdate = true;
    }
    b.mesh.castShadow = look ? false : first.castShadow;
  }

  private before(): void {
    this.after(); // (a render that failed half way)
    for (const b of this.batches) {
      for (const p of b.pieces) {
        p.inView = true;
        for (let o: THREE.Object3D | null = p.mesh; o && p.inView; o = o.parent) p.inView = o.visible;
        p.state = p.inView ? this.state(p) : -1;
      }
      this.chooseLook(b);
      for (const p of b.pieces) this.place(b, p);
      b.mesh.visible = b.pieces.some((p) => p.shown); // (an empty one would still load its shader and pictures)
    }
  }

  private place(b: Batch, p: Piece): void {
    const { mesh, mat, id } = p;
    const shown = p.inView && p.state === b.look;
    if (shown !== p.shown) {
      p.shown = shown;
      b.mesh.setVisibleAt(id, shown);
    }
    if (!shown) return;
    this.skipped.push(mesh);
    mesh.layers.mask = 0;
    const e = mesh.matrixWorld.elements;
    for (let i = 0; i < 16; i++) {
      if (Math.fround(e[i]) === p.place[i]) continue;
      p.place.set(e);
      b.mesh.setMatrixAt(id, mesh.matrixWorld);
      break;
    }
    const { r, g, b: blue } = mat.color;
    const w = pack(mat.roughness, mat.metalness);
    const c = p.color;
    if (c.x !== r || c.y !== g || c.z !== blue || c.w !== w) b.mesh.setColorAt(id, c.set(r, g, blue, w));
  }

  /** Every mesh is itself again between renders: taps and other views of the model see it as usual. */
  private after(): void {
    for (const m of this.skipped) m.layers.mask = 1;
    this.skipped = [];
    for (const b of this.batches) b.mesh.visible = false;
  }

  /** Takes the material off every piece its batch draws now, or would if it were shown; the returned function puts them back. */
  setAside(): () => void {
    this.scene.updateMatrixWorld();
    this.before();
    const taken = this.batches.flatMap((b) => b.pieces.filter((p) => p.shown || !p.inView).map((p) => [p.mesh, p.mesh.material] as const));
    this.after();
    for (const [m] of taken) (m as { material?: THREE.Material }).material = undefined;
    return () => {
      for (const [m, mat] of taken) m.material = mat;
    };
  }

  /** Draws all the batches with this material (null: their own again) and says which pieces they draw: those that look as built. */
  wear(material: THREE.Material | ((own: THREE.MeshStandardMaterial) => THREE.Material) | null): Set<THREE.Mesh> {
    for (const b of this.batches) b.mesh.material = typeof material === 'function' ? material(b.own) : (material ?? b.own);
    return new Set(this.batches.flatMap((b) => b.pieces.filter((p) => this.state(p) === 0).map((p) => p.mesh)));
  }

  /** Whether a batch has something to draw now; undefined for every other object. */
  shows(o: THREE.Object3D): boolean | undefined {
    return this.batches.find((b) => b.mesh === o)?.pieces.some((p) => p.shown);
  }

  dispose(): void {
    this.after();
    batches.delete(this.scene);
    this.scene.onBeforeRender = this.scene.onAfterRender = () => undefined;
    for (const { mesh, own } of this.batches) {
      mesh.removeFromParent();
      mesh.dispose();
      own.dispose();
    }
  }
}

const batches = new WeakMap<THREE.Scene, PartBatch>();

/** A few objects for `renderer.compile`, without their children; the lights are those of the scene. */
const some = (list: THREE.Object3D[]): THREE.Object3D => ({ traverse: (each: (o: THREE.Object3D) => void) => list.forEach(each), traverseVisible: () => undefined }) as unknown as THREE.Object3D;

/**
 * Gets a scene ready for its first frame without blocking the page: its shaders (compiled by the GPU driver in the
 * background, where it can) and its pictures, piece by piece. Pieces that a batch draws are left out: their own shaders
 * are needed only once they stand out. What is hidden (a part not mounted yet) follows after the promise is kept.
 * `target`: what the scene will be drawn into, when not the screen (the shaders differ). `alive`: false once the scene
 * is gone. `ms`: how long the pieces are (longer ones are ready sooner, when nobody is reading the page meanwhile).
 */
export async function compileScene(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null = null,
  alive: () => boolean = () => true,
  ms = 12,
): Promise<void> {
  const batch = batches.get(scene);
  const back = batch?.setAside();
  const objects = new Map<string, THREE.Object3D>();
  const hidden = new Map<string, THREE.Object3D>();
  const collect = (o: THREE.Object3D, shown: boolean): void => {
    const seen = batch?.shows(o) ?? (shown && o.visible);
    const m = o as THREE.InstancedMesh & THREE.BatchedMesh;
    for (const mat of [m.material ?? []].flat()) {
      // (The shader depends on these too.)
      const key = [mat.id, m.isInstancedMesh, m.isBatchedMesh, !!m.instanceColor, m.receiveShadow, Object.keys(m.geometry?.attributes ?? {})].join('|');
      const list = seen ? objects : hidden;
      list.set(key, m);
      // (A faded surface draws its far side with a second material: see stressLook.ts.)
      const back = mat.userData.farSide as THREE.Material | undefined;
      if (back) list.set(`${key}|back`, Object.create(m, { material: { value: back } }) as THREE.Mesh);
    }
    for (const c of o.children) collect(c, seen);
  };
  collect(scene, true);
  back?.();
  for (const key of objects.keys()) hidden.delete(key);

  const prepare = async (list: THREE.Object3D[]): Promise<void> => {
    const compiled: Promise<unknown>[] = [];
    const pairs = Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(2 * i, 2 * i + 2));
    await inSlices(
      pairs,
      (few) => {
        const was = renderer.getRenderTarget();
        renderer.setRenderTarget(target);
        try {
          compiled.push(renderer.compileAsync(some(few), camera, scene));
        } finally {
          renderer.setRenderTarget(was);
        }
      },
      alive,
      ms,
    );
    const pictures = new Set<THREE.Texture>();
    for (const o of list)
      for (const mat of [(o as THREE.Mesh).material].flat())
        for (const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture && !v.isRenderTargetTexture && v.version > 0 && v.image) pictures.add(v);
    await inSlices(pictures, (t) => renderer.initTexture(t), alive, ms);
    await Promise.all(compiled);
  };
  await prepare([...objects.values()]);
  // The first use of a shader asks the graphics card for the list of its inputs: for all of them in the first frame.
  await inSlices(alive() ? [...(renderer.info.programs ?? [])] : [], (p) => void p.getUniforms(), alive, ms);
  if (hidden.size) void breathe().then(() => prepare([...hidden.values()])).catch(() => undefined);
}
