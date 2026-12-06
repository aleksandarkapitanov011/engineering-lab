/**
 * 3D pictures for the catalogue cards, notebook covers and drawing sheets.
 *
 * Shipped pictures first: public/pictures holds them as image files (listed in pictures.json), so a phone shows
 * them at once – no WebGL work and no big model to download just for a card. They are made in the dev build:
 * open the app with ?pictures=regen, visit the screens, and every picture rendered is saved there by the
 * picture studio (vite.config.ts); then POST /__pictures/done writes the list. Redo it when a model changes.
 *
 * Anything not shipped is drawn on the device as before: one small off-screen renderer draws each model once,
 * on a transparent background, and the image is kept in memory and in localStorage. Jobs run one at a time
 * between frames, so the home screen stays responsive.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Mechanism, Preview3D } from '../core/types';
import { createMaterialKit } from './materials';
import { createCinematicKit, studioEnvironment } from './cinematic';
import { MechanismScene } from './mechanismScene';
import shipped from './pictures.json';

const PICTURES = shipped as Record<string, string>;
/** Dev: render every picture again and send it to the picture studio (see above). */
const REGEN = import.meta.env.DEV && typeof location !== 'undefined' && /[?&]pictures=regen\b/.test(location.search);

/**
 * Bump when the way pictures are drawn changes. Changes to the models themselves need no bump: the key also
 * carries a hash of their code and files (vite.config.ts), so the pictures follow every update.
 */
const VERSION = 12;
const PREFIX = `thumb:v${VERSION}.${typeof __PICTURES_VERSION__ === 'string' ? __PICTURES_VERSION__ : 'dev'}:`;
/** Default picture size (catalogue cards); other sizes can be asked per picture. */
const W = 704;
const H = 320;
export interface ThumbSize {
  w: number;
  h: number;
  /** Studio look (dark-stage materials, studio reflections, rim lights) instead of the plain one. */
  studio?: boolean;
}
/** Catalogue cards: studio look, 1.5× the card size so phones show it sharp. */
export const CARD_PICTURE: ThumbSize = { w: 1056, h: 480, studio: true };

const memory = new Map<string, string>();
const storageKey = (id: string): string => PREFIX + id;

/** Old pictures (an earlier version of the app) are only taking up the storage: drop them, once. */
let swept = false;
function sweep(): void {
  if (swept) return;
  swept = true;
  try {
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('thumb:') && !k.startsWith(PREFIX)) old.push(k);
    }
    old.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Storage blocked.
  }
}

function cached(id: string): string | null {
  const m = memory.get(id);
  if (m) return m;
  sweep();
  try {
    const s = localStorage.getItem(storageKey(id));
    if (s) memory.set(id, s);
    return s;
  } catch {
    return null;
  }
}

function store(id: string, url: string): void {
  memory.set(id, url);
  try {
    localStorage.setItem(storageKey(id), url);
  } catch {
    // Storage full or blocked: the memory copy is enough for this session.
  }
}

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let studioScene: THREE.Scene | null = null;
let envTex: THREE.Texture | null = null;
let studioEnvTex: THREE.Texture | null = null;

function setup(): { renderer: THREE.WebGLRenderer; scene: THREE.Scene } {
  if (renderer && scene) return { renderer, scene };
  const canvas = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight('#ffffff', '#3b3f45', 0.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.4);
  key.position.set(140, 260, 180);
  const rim = new THREE.DirectionalLight('#cfe0ff', 0.9);
  rim.position.set(-200, 120, -160);
  scene.add(key, rim);
  return { renderer, scene };
}

/** The studio stage: studio reflections, a warm key from the front and two rim lights that outline the model. */
function studioSetup(r: THREE.WebGLRenderer): THREE.Scene {
  if (studioScene) return studioScene;
  studioScene = new THREE.Scene();
  studioEnvTex = studioEnvironment(r);
  studioScene.environment = studioEnvTex;
  studioScene.environmentIntensity = 0.75;
  studioScene.add(new THREE.HemisphereLight('#ffffff', '#202328', 0.12));
  const key = new THREE.DirectionalLight('#fff4e6', 2.5);
  key.position.set(140, 260, 180);
  const rimCool = new THREE.DirectionalLight('#b4cfff', 2.2);
  rimCool.position.set(-220, 140, -180);
  const rimWarm = new THREE.DirectionalLight('#ffe2c4', 1.1);
  rimWarm.position.set(240, 90, -160);
  studioScene.add(key, rimCool, rimWarm);
  return studioScene;
}

/** Frees the WebGL context once the queue is empty (phones allow only a few contexts). */
function teardown(): void {
  envTex?.dispose();
  studioEnvTex?.dispose();
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
  scene = null;
  envTex = null;
  studioScene = null;
  studioEnvTex = null;
}

/** Up to ~8000 world-space vertices of the visible meshes: the real silhouette, not the bounding box. */
function samplePoints(obj: THREE.Object3D): THREE.Vector3[] {
  const meshes: THREE.Mesh[] = [];
  let total = 0;
  obj.traverseVisible((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    meshes.push(m);
    total += m.geometry.getAttribute('position').count;
  });
  const step = Math.max(1, Math.floor(total / 8000));
  const pts: THREE.Vector3[] = [];
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
  }
  return pts;
}

/** Places the camera along `dir` so that the model fills the image with a small margin, centred. */
function frame(camera: THREE.PerspectiveCamera, obj: THREE.Object3D, box: THREE.Box3, dir: THREE.Vector3, size: ThumbSize): void {
  const { w: W, h: H } = size;
  const centre = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  let dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  const pts = samplePoints(obj);
  camera.clearViewOffset();
  const p = new THREE.Vector3();
  for (let it = 0; it < 5; it++) {
    camera.position.copy(centre).addScaledVector(dir, dist);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of pts) {
      p.copy(c).project(camera);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    if (it === 4) {
      // Centre the picture in screen space.
      camera.setViewOffset(W, H, (((minX + maxX) / 2) * W) / 2, (-((minY + maxY) / 2) * H) / 2, W, H);
      camera.updateProjectionMatrix();
    } else dist *= Math.max((maxX - minX) / 2 / 0.9, (maxY - minY) / 2 / 0.84);
  }
}

function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    // Geometry shared with the open model (a loaded model's parts) stays on the GPU.
    if (!m.geometry.userData.keep) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) mat.dispose();
  });
}

function render(p: Preview3D, size: ThumbSize): string {
  const { renderer: r, scene: plain } = setup();
  const s = size.studio ? studioSetup(r) : plain;
  r.setSize(size.w, size.h, false);
  r.toneMappingExposure = size.studio ? 1.0 : 1.1;
  const obj = p.build(size.studio ? createCinematicKit() : createMaterialKit());
  s.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const camera = new THREE.PerspectiveCamera(30, size.w / size.h, 1, 5000);
  frame(camera, obj, box, new THREE.Vector3(...p.dir).normalize(), size);
  camera.near = Math.max(0.5, camera.position.distanceTo(box.getCenter(new THREE.Vector3())) - box.getSize(new THREE.Vector3()).length());
  camera.far = camera.near + box.getSize(new THREE.Vector3()).length() * 3 + 100;
  camera.updateProjectionMatrix();
  r.render(s, camera);
  const url = r.domElement.toDataURL('image/webp', 0.86);
  s.remove(obj);
  disposeTree(obj);
  // Browsers without WebP encoding fall back to PNG.
  return url.startsWith('data:image/webp') ? url : r.domElement.toDataURL('image/png');
}

interface Job {
  id: string;
  preview: Preview3D;
  size: ThumbSize;
  done: (url: string) => void;
}
const queue: Job[] = [];
let running = false;

function pump(): void {
  const job = queue.shift();
  if (!job) {
    running = false;
    teardown();
    return;
  }
  let url: string | null = REGEN ? null : cached(job.id);
  if (!url) {
    try {
      url = render(job.preview, job.size);
      store(job.id, url);
      if (REGEN) void fetch(`/__picture?id=${encodeURIComponent(job.id)}`, { method: 'POST', body: url });
    } catch (e) {
      console.warn('thumbnail failed', job.id, e);
    }
  }
  if (url) job.done(url);
  // Next job after the browser has painted.
  window.setTimeout(pump, 16);
}

/**
 * Calls `done` with the picture of `id`: at once when it is cached, otherwise after rendering.
 * Returns true when it was answered synchronously.
 */
export function thumbnail(id: string, preview: Preview3D, done: (url: string) => void, size: ThumbSize = { w: W, h: H }): boolean {
  if (size.studio) id = `studio:${id}`;
  const file = REGEN ? undefined : PICTURES[id];
  if (file) {
    done(`${import.meta.env.BASE_URL}pictures/${file}`);
    return true;
  }
  const url = REGEN ? null : cached(id);
  if (url) {
    done(url);
    return true;
  }
  const enqueue = (): void => {
    queue.push({ id, preview, done, size });
    if (!running) {
      running = true;
      window.setTimeout(pump, 50);
    }
  };
  // A model that is still to be loaded keeps its drawing until it is there (no picture if it fails).
  if (preview.load) preview.load().then(enqueue, () => undefined);
  else enqueue();
  return false;
}

/** The default card picture of a mechanism: the whole model as the Model tab shows it, from the iso view. */
export function mechanismPreview(mech: Mechanism): Preview3D {
  return (
    mech.preview ?? {
      dir: mech.camera.views.iso,
      load: mech.preload,
      build: (kit) => {
        const s = new MechanismScene(mech, kit);
        s.setArrows(false);
        s.update(0);
        return s.root;
      },
    }
  );
}

/** Cover photo of a mechanism: its moving parts without the housing / base, a little closer. */
export function coverPreview(mech: Mechanism): Preview3D {
  if (mech.cover) return mech.cover;
  return {
    dir: mech.camera.views.iso,
    build: () => {
      const s = new MechanismScene(mech);
      for (const id of ['housing', 'cover', 'base']) {
        const p = s.parts.get(id);
        if (p) p.wrapper.visible = false;
      }
      s.setArrows(false);
      s.update(0);
      return s.root;
    },
  };
}
