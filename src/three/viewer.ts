/**
 * Reusable 3D viewport: renderer, camera, orbit controls (touch), studio lighting,
 * grid floor with shadows, camera tweens, tap detection and on-demand rendering.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Vec3 } from '../core/types';
import type { Theme } from '../core/storage';
import { compileScene } from './batch';
import { isMobileDevice, studioEnvironment, studioFloor } from './cinematic';
import { StudioPost } from './post';
import { Pace, shadowGap } from './pace';
import { onPicture } from './pictures';
import { breathe } from './slices';

/**
 * Quality steps of the studio view, best first. The viewer starts at the step this device managed last time
 * and steps down by itself while the frame rate stays low (and back up when it has time to spare), so phones
 * keep moving smoothly without going soft.
 */
const QUALITY = [
  { post: true, maxRatio: 2 },
  { post: true, maxRatio: 1.5 },
  { post: false, maxRatio: 1.5 },
] as const;
// Never below 1.5 pixels per CSS pixel: at 1 a phone's picture is soft and the highlights smear. Phones keep
// their detail and aim at a steady 30 frames a second instead (see judgeFrameRate and pace.ts). The key is new so
// that phones which stepped down when the glow cost twice as much start again from the top.
const QUALITY_KEY = 'el-gfx-quality-v3';
/** How long the studio waits for its light and floor pictures before a plain stand-in, ms. */
const MAPS_PATIENCE = 2500;
const savedQuality = (): number => {
  try {
    const q = Number(localStorage.getItem(QUALITY_KEY));
    // One step better than last time: a slow moment once (a hot phone, an app in the background) is not for ever.
    return Number.isInteger(q) && q > 0 && q < QUALITY.length ? q - 1 : 0;
  } catch {
    return 0;
  }
};

/**
 * The light view (outside the Cinematic mode): only the sharpness adapts, from 2 pixels per CSS pixel down to
 * 1.25 while the frame rate stays low (and back up when there is time to spare).
 */
const LITE_RATIOS = [2, 1.5, 1.25] as const;
const LITE_KEY = 'el-gfx-lite-v1';
const savedLite = (): number => {
  try {
    const q = Number(localStorage.getItem(LITE_KEY));
    return Number.isInteger(q) && q > 0 && q < LITE_RATIOS.length ? q - 1 : 0;
  } catch {
    return 0;
  }
};

export type FrameHandler = (dt: number) => boolean;

export interface TapEvent {
  clientX: number;
  clientY: number;
}

const THEME_COLORS: Record<Theme, { bg: string; grid1: string; grid2: string }> = {
  dark: { bg: '#15171b', grid1: '#3a4048', grid2: '#262a30' },
  light: { bg: '#e9ecef', grid1: '#aab2bb', grid2: '#cfd5db' },
};

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const _from = new THREE.Spherical();
const _to = new THREE.Spherical();
const _v = new THREE.Vector3();
/** The camera a share k of the way from p0 to p1 on an arc round the point looked at (`target` at k). */
export function roundPoint(out: THREE.Vector3, tw: { p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3 }, target: THREE.Vector3, k: number): THREE.Vector3 {
  _from.setFromVector3(_v.subVectors(tw.p0, tw.t0));
  _to.setFromVector3(_v.subVectors(tw.p1, tw.t1));
  // The shorter way round.
  const turn = THREE.MathUtils.euclideanModulo(_to.theta - _from.theta + Math.PI, 2 * Math.PI) - Math.PI;
  _from.set(THREE.MathUtils.lerp(_from.radius, _to.radius, k), THREE.MathUtils.lerp(_from.phi, _to.phi, k), _from.theta + turn * k);
  return out.setFromSpherical(_from).add(target);
}

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly canvas: HTMLCanvasElement;

  private readonly handlers = new Set<FrameHandler>();
  private readonly tapListeners = new Set<(e: TapEvent) => void>();
  private needsRender = true;
  private raf = 0;
  private last = performance.now();
  private tween: { t: number; dur: number; p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; round: boolean } | null =
    null;
  private readonly ro: ResizeObserver;
  private grid: THREE.GridHelper | null = null;
  private envTex: THREE.Texture | null = null;
  private down: { x: number; y: number; time: number; id: number } | null = null;
  private multiTouch = false;
  private disposed = false;
  private hemi!: THREE.HemisphereLight;
  private key!: THREE.DirectionalLight;
  private rim!: THREE.DirectionalLight;
  /** Key light of the realistic mode: a spotlight that throws a pool of light (created when first needed). */
  private spot: THREE.SpotLight | null = null;
  /** Cinematic (realistic) mode: studio environment and floor. */
  private cinema = false;
  private studioEnv: THREE.Texture | null = null;
  private cinemaFloor: THREE.Mesh | null = null;
  private floorFinish: THREE.Texture | null = null;
  /** Bloom of the studio view (null outside it or on the lower quality steps). */
  private post: StudioPost | null = null;
  private quality = savedQuality();
  private liteQuality = savedLite();
  /** Recent intervals between frames drawn one after another (ms), to judge the frame rate. */
  private frameTimes: number[] = [];
  private lastDraw = 0;
  /** The studio view and the light one: a phone may keep up with 60 frames a second only in the second. */
  private readonly pace = new Pace();
  private readonly litePace = new Pace();
  /** Something that lasts only a moment is moving (a motion, a run of the heat): phones draw it at 60, if they can. */
  brisk = false;
  /** The last step of the loop left something moving; the view itself moved. */
  private running = false;
  private turned = false;
  /** The shadow no longer fits the model; when it was last drawn, and whether parts were moving then. */
  private shadowOld = true;
  private lastShadow = 0;
  private partsMoved = false;
  /** Phones draw a running animation at an even pace (see pace.ts). */
  private readonly mobile = isMobileDevice();
  /** The user is turning or zooming the view: draw every frame, so it follows the finger. */
  private interacting = false;
  /** When the quality last stepped down, and how many judged windows in a row were fast enough to step up. */
  private steppedDownAt = 0;
  private fastWindows = 0;

  constructor(
    private host: HTMLElement,
    theme: Theme,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // (Asking for shader errors makes the page wait for the graphics card, once per shader.)
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.setPixelRatio(this.liteRatio());
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.localClippingEnabled = true;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'viewer-canvas';
    host.appendChild(this.canvas);

    this.camera = new THREE.PerspectiveCamera(38, 1, 2, 5000);
    this.camera.position.set(220, 180, 260);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 60;
    this.controls.maxDistance = 1200;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.addEventListener('change', () => (this.needsRender = this.turned = true));
    this.controls.addEventListener('start', () => (this.interacting = true));
    this.controls.addEventListener('end', () => (this.interacting = false));

    this.scene.environmentIntensity = 0.85;

    this.setupLights();
    this.setTheme(theme);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();

    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onCancel);
    this.canvas.addEventListener('touchstart', this.onTouch, { passive: true });

    this.raf = requestAnimationFrame(this.loop);
  }

  /** One made ahead by `prepare`, waiting for a tab. */
  private static spare: Viewer | null = null;

  /**
   * Makes a viewer while a model still downloads: the graphics context and the light take a while on a phone. The
   * next `take` gets it; `drop` when nobody will.
   */
  static async prepare(theme: Theme): Promise<void> {
    await breathe();
    if (Viewer.spare) return;
    try {
      Viewer.spare = new Viewer(document.createElement('div'), theme);
    } catch {
      return; // No WebGL: the tab will say so.
    }
    const v = Viewer.spare;
    v.pause();
    await breathe();
    if (v.disposed) return;
    v.roomLight();
    // (One in a turn: the needle of the loading screen keeps moving.)
    let last = Promise.resolve();
    onPicture((t) => {
      last = last.then(breathe).then(() => {
        if (!v.disposed) v.renderer.initTexture(t);
      });
    });
  }

  /** A viewer in `host`: the one made ahead, or a new one. */
  static take(host: HTMLElement, theme: Theme): Viewer {
    const v = Viewer.spare;
    if (!v) return new Viewer(host, theme);
    Viewer.spare = null;
    onPicture(null);
    v.ro.unobserve(v.host);
    v.host = host;
    host.appendChild(v.canvas);
    v.ro.observe(host);
    if (v.theme !== theme) v.setTheme(theme);
    v.resume();
    return v;
  }

  static drop(): void {
    onPicture(null);
    Viewer.spare?.dispose();
    Viewer.spare = null;
  }

  /** The reflections of the light view (made in `warmUp`: they take a while). */
  private roomLight(): THREE.Texture {
    if (this.envTex) return this.envTex;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return this.envTex;
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight('#ffffff', '#3b3f45', 0.55);
    this.hemi = hemi;
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight('#ffffff', 2.2);
    this.key = key;
    key.position.set(140, 260, 180);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = -170;
    sc.right = 170;
    sc.top = 170;
    sc.bottom = -170;
    sc.near = 50;
    sc.far = 700;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.6;
    key.target.position.set(30, 0, 0);
    this.scene.add(key, key.target);
    const rim = new THREE.DirectionalLight('#cfe0ff', 0.7);
    this.rim = rim;
    rim.position.set(-200, 120, -160);
    this.scene.add(rim);
  }

  /** Adds a grid floor and a shadow catcher at height y. */
  setFloor(y: number, size: number, center: Vec3 = [0, 0, 0]): void {
    const old = this.scene.getObjectByName('floor-shadow') as THREE.Mesh | undefined;
    if (old) {
      this.scene.remove(old);
      old.geometry.dispose();
      (old.material as THREE.Material).dispose();
    }
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(center[0], y, center[2]);
    shadow.receiveShadow = true;
    shadow.name = 'floor-shadow';
    this.scene.add(shadow);
    this.gridY = y;
    this.gridCenter = center;
    this.gridSize = size;
    this.rebuildGrid();
    if (this.cinema) {
      shadow.visible = false;
      this.placeCinemaFloor();
    }
  }

  /**
   * Studio look: spotlight with soft shadows, cool rim light, studio reflections and a dark floor that fades
   * out. The caller builds the scene with the studio materials (createCinematicKit).
   */
  setStudio(on: boolean): void {
    if (on === this.cinema) return;
    const shadowObj = this.scene.getObjectByName('floor-shadow');
    if (on) {
      this.cinema = true;
      this.studioMaps ??= this.loadStudioMaps(); // (`warmUp` waits for them)
      this.scene.environment = this.studioEnv;
      this.scene.environmentIntensity = 0.7;
      this.scene.background = new THREE.Color('#060708');
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.0;
      this.hemi.intensity = 0.06;
      // The directional key steps back; a spotlight from above-front throws a pool of light with soft shadows.
      this.key.intensity = 0;
      this.key.castShadow = false;
      if (!this.spot) {
        const s = new THREE.SpotLight('#fff4e6', 3.6, 0, 0.25, 0.8, 0);
        s.castShadow = true;
        s.shadow.bias = -0.0004;
        s.shadow.normalBias = 0.5;
        s.shadow.camera.near = 100;
        s.shadow.camera.far = 1500;
        this.spot = s;
        this.scene.add(s, s.target);
      }
      // Full-size shadow map on phones too (it is renewed only every other frame there): crisp contact shadows.
      this.spot.shadow.mapSize.set(2048, 2048);
      this.spot.shadow.radius = 5;
      this.spot.visible = true;
      this.aimSpot();
      this.rim.color.set('#b4cfff');
      this.rim.intensity = 1.9;
      this.applyQuality();
      if (this.grid) this.grid.visible = false;
      if (shadowObj) shadowObj.visible = false;
      this.placeCinemaFloor();
    } else {
      this.cinema = false;
      this.frameTimes = [];
      this.scene.environment = this.roomLight();
      this.scene.environmentIntensity = 0.85;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.post?.dispose();
      this.post = null;
      this.renderer.setPixelRatio(this.liteRatio());
      this.hemi.intensity = 0.55;
      this.key.castShadow = true;
      if (this.spot) this.spot.visible = false;
      this.key.color.set('#ffffff');
      this.key.intensity = 2.2;
      this.key.shadow.mapSize.set(1024, 1024);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
      this.rim.color.set('#cfe0ff');
      this.rim.intensity = 0.7;
      this.removeCinemaFloor();
      if (this.grid) this.grid.visible = true;
      if (shadowObj) shadowObj.visible = true;
      this.setTheme(this.theme);
    }
    // A phone can skip shadow updates, but the new light needs its map on the first frame.
    this.renderer.shadowMap.needsUpdate = true;
    // The set of shadow-casting lights is compiled into every material.
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true));
      else if (m) m.needsUpdate = true;
    });
    this.resize();
    this.requestRender();
  }

  /** Puts the spotlight above and in front of the model (around the floor centre) and aims it at the model. */
  private aimSpot(): void {
    if (!this.spot) return;
    const c = new THREE.Vector3(this.gridCenter[0], this.gridY, this.gridCenter[2]);
    const t = this.controls.target;
    // From the side the model is looked at, high above; farther for bigger models.
    const d = new THREE.Vector3(this.studioDir[0], 0, this.studioDir[2]);
    if (d.lengthSq() < 1e-6) d.set(0.6, 0, 0.8);
    d.normalize();
    const k = Math.max(1, this.studioRadius / 110);
    this.spot.position.set(t.x + d.x * 420 * k, this.gridY + 540 * k, t.z + d.z * 420 * k);
    this.spot.target.position.set(t.x, (t.y + c.y) / 2, t.z);
    this.spot.target.updateMatrixWorld();
    this.spot.shadow.camera.far = 1500 * k;
    this.spot.shadow.camera.updateProjectionMatrix();
  }

  /** Sets up the current quality step: bloom on or off, pixel ratio (studio view only). */
  private applyQuality(): void {
    const q = QUALITY[this.quality];
    // Phones render as sharp as computers on the top step (pixel ratio up to 2): at 1.5 the highlights go soft.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.maxRatio));
    if (q.post && !this.post) this.post = new StudioPost(this.renderer, this.scene, this.camera);
    if (!q.post && this.post) {
      this.post.dispose();
      this.post = null;
    }
    this.frameTimes = [];
    this.pace.restart();
    this.resize();
  }

  /**
   * Called for every frame drawn right after another one: steps the quality down when the median frame
   * takes longer than ~42 fps allows. (A steady 30 fps also steps down: with vsync an overloaded phone lands
   * on exactly 30 fps too, so it cannot be told from a power saving cap.)
   */
  private liteRatio(): number {
    return Math.min(window.devicePixelRatio || 1, LITE_RATIOS[this.liteQuality]);
  }

  /**
   * The light view's own judge: only the pixel ratio steps (below ~40 fps down, above ~55 fps up again; on phones,
   * where the animation runs at 30 fps on purpose, below ~26 and above ~29.5).
   */
  private judgeLite(ms: number): void {
    const f = this.frameTimes;
    f.push(ms);
    if (f.length < 90) return;
    const median = [...f].sort((a, b) => a - b)[45];
    f.length = 0;
    let q = this.liteQuality;
    const [slow, fast] = this.mobile ? [1000 / 26, 1000 / 29.5] : [1000 / 40, 1000 / 55];
    if (median > slow && q < LITE_RATIOS.length - 1) {
      q++;
      this.steppedDownAt = performance.now();
      this.fastWindows = 0;
    } else if (median <= fast) {
      this.fastWindows++;
      if (q > 0 && this.fastWindows >= 3 && performance.now() - this.steppedDownAt > 45000) {
        q--;
        this.fastWindows = 0;
      }
    } else this.fastWindows = 0;
    if (q === this.liteQuality) return;
    this.liteQuality = q;
    try {
      localStorage.setItem(LITE_KEY, String(q));
    } catch {
      /* private mode */
    }
    this.renderer.setPixelRatio(this.liteRatio());
    this.resize();
  }

  private judgeFrameRate(ms: number): void {
    if (!this.cinema) {
      if (this.lively && !this.interacting) this.litePace.drawn(ms);
      this.judgeLite(ms);
      return;
    }
    if (!this.interacting) this.pace.drawn(ms);
    const f = this.frameTimes;
    f.push(ms);
    if (f.length < 90) return;
    const sorted = [...f].sort((a, b) => a - b);
    f.length = 0;
    const median = sorted[45];
    // Phones may draw the animation at 30 fps on purpose: they step down only below ~27 fps.
    const slow = this.mobile ? 1000 / 27 : 1000 / 42;
    const fast = this.mobile ? 1000 / 29.5 : 1000 / 55;
    if (median <= slow) {
      // Fast for a while (and not just after a step down): one step better again.
      this.fastWindows = median <= fast ? this.fastWindows + 1 : 0;
      if (this.quality > 0 && this.fastWindows >= 3 && performance.now() - this.steppedDownAt > 45000) {
        this.quality--;
        this.fastWindows = 0;
        this.saveQuality();
        this.applyQuality();
      }
      return;
    }
    this.fastWindows = 0;
    if (this.quality >= QUALITY.length - 1) return;
    this.quality++;
    this.steppedDownAt = performance.now();
    this.saveQuality();
    this.applyQuality();
  }

  private saveQuality(): void {
    try {
      localStorage.setItem(QUALITY_KEY, String(this.quality));
    } catch {
      /* private mode: only for this session */
    }
  }

  private studioDir: Vec3 = [1, 0.85, 1.25];
  private studioRadius = 100;
  /** Where the studio light comes from: the side of the model's main view, scaled to its size. */
  aimStudio(dir: Vec3, radius: number): void {
    this.studioDir = dir;
    this.studioRadius = radius;
    this.aimSpot();
    this.requestRender();
  }

  /**
   * The light and the floor of the studio, before its first frame: made once, from the pictures shipped with the app.
   * A plain studio built here stands in for them when they cannot be had, or while they take long to come.
   */
  private async studioLight(): Promise<void> {
    this.studioMaps ??= this.loadStudioMaps();
    await Promise.race([this.studioMaps, new Promise((r) => window.setTimeout(r, MAPS_PATIENCE))]);
    if (this.disposed || !this.cinema) return;
    this.studioEnv ??= studioEnvironment(this.renderer);
    this.scene.environment = this.studioEnv;
  }
  private studioMaps: Promise<void> | null = null;

  private async loadStudioMaps(): Promise<void> {
    try {
      const maps = await import('./studio/maps');
      if (this.disposed) return;
      const [lighting, floor] = await Promise.allSettled([maps.reflections(), maps.floorFinish(this.renderer)]);
      await breathe();
      if (this.disposed) {
        if (lighting.status === 'fulfilled') lighting.value.dispose();
        if (floor.status === 'fulfilled') floor.value.dispose();
        return;
      }
      if (lighting.status === 'fulfilled') {
        this.studioEnv?.dispose();
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.studioEnv = pmrem.fromEquirectangular(lighting.value).texture;
        pmrem.dispose();
        lighting.value.dispose();
        if (this.cinema) this.scene.environment = this.studioEnv;
      } else console.warn('Studio lighting unavailable', lighting.reason);
      if (floor.status === 'fulfilled') {
        this.floorFinish = floor.value;
        this.applyFloorFinish();
      } else console.warn('Studio roughness unavailable', floor.reason);
      if (lighting.status === 'fulfilled' && floor.status === 'fulfilled') performance.mark('studio-maps-ready');
      if (this.cinema) this.requestRender();
    } catch (error) {
      console.warn('Studio maps unavailable', error);
    }
  }

  private applyFloorFinish(): void {
    if (!this.cinemaFloor || !this.floorFinish) return;
    const material = this.cinemaFloor.material as THREE.MeshStandardMaterial;
    material.roughnessMap = this.floorFinish;
    material.needsUpdate = true;
  }

  private removeCinemaFloor(): void {
    if (!this.cinemaFloor) return;
    this.scene.remove(this.cinemaFloor);
    this.cinemaFloor.geometry.dispose();
    const material = this.cinemaFloor.material as THREE.MeshStandardMaterial;
    // The fade belongs to this floor. Only the viewer owns the reusable roughness map.
    material.alphaMap?.dispose();
    material.dispose();
    this.cinemaFloor = null;
  }

  private placeCinemaFloor(): void {
    this.aimSpot();
    this.removeCinemaFloor();
    const size = Math.max(600, this.gridSize * 1.4);
    this.cinemaFloor = studioFloor(size);
    this.applyFloorFinish();
    this.cinemaFloor.position.set(this.gridCenter[0], this.gridY - 0.02, this.gridCenter[2]);
    this.scene.add(this.cinemaFloor);
  }

  private gridY = 0;
  private gridSize = 0;
  private gridCenter: Vec3 = [0, 0, 0];
  private theme: Theme = 'dark';

  private rebuildGrid(): void {
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      (this.grid.material as THREE.Material).dispose();
      this.grid = null;
    }
    if (!this.gridSize) return;
    const c = THEME_COLORS[this.theme];
    this.grid = new THREE.GridHelper(this.gridSize, this.gridSize / 10, c.grid1, c.grid2);
    this.grid.position.set(this.gridCenter[0], this.gridY - 0.05, this.gridCenter[2]);
    const mat = this.grid.material as THREE.Material;
    mat.transparent = true;
    mat.opacity = 0.55;
    this.grid.visible = !this.cinema;
    this.scene.add(this.grid);
  }

  setTheme(theme: Theme): void {
    this.theme = theme;
    if (this.cinema) return; // the cinematic studio keeps its own dark background
    this.scene.background = new THREE.Color(THEME_COLORS[theme].bg);
    this.rebuildGrid();
    this.requestRender();
  }

  addFrameHandler(fn: FrameHandler): () => void {
    this.handlers.add(fn);
    this.requestRender();
    return () => this.handlers.delete(fn);
  }

  onTap(fn: (e: TapEvent) => void): () => void {
    this.tapListeners.add(fn);
    return () => this.tapListeners.delete(fn);
  }

  requestRender(): void {
    this.needsRender = this.shadowOld = true;
  }

  /** Stops drawing (the view is hidden) and keeps everything on the GPU, for `resume`. */
  pause(): void {
    cancelAnimationFrame(this.raf);
    this.paused = true;
  }

  /** Draws again after `pause`, at once. */
  resume(): void {
    if (!this.paused || this.disposed) return;
    this.paused = false;
    this.last = performance.now();
    this.resize();
    this.requestRender();
    this.raf = requestAnimationFrame(this.loop);
  }
  private paused = false;

  /** Camera distance so that a sphere of `radius` fits the current viewport. */
  fitDistance(radius: number): number {
    // camera.fov spans the full (possibly offset) frame; only the part between the insets is free.
    const view = this.camera.view;
    const fullH = view?.enabled ? view.fullHeight : Math.max(1, this.host.clientHeight);
    const fullW = view?.enabled ? view.fullWidth : Math.max(1, this.host.clientWidth);
    const visibleH = Math.max(80, this.host.clientHeight - this.insetTop - this.insetBottom);
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const half = Math.min(Math.atan((t * visibleH) / fullH), Math.atan((t * fullW) / fullH));
    return (radius / Math.sin(half)) * 1.02;
  }

  /** Current viewing direction (from the orbit target to the camera). */
  viewDirection(): Vec3 {
    const d = this.camera.position.clone().sub(this.controls.target).normalize();
    return [d.x, d.y, d.z];
  }

  /**
   * Looks at `target` from the side `dir`, far enough to fit `radius`. With `round` (s) the camera takes that long
   * and goes round the model on an arc, not straight through it: for the turn from one side to the other.
   */
  viewFrom(dir: Vec3, target: Vec3, radius: number, animate = true, round?: number): void {
    const d = new THREE.Vector3(...dir).normalize();
    const tgt = new THREE.Vector3(...target);
    const dist = this.fitDistance(radius);
    const pos = tgt.clone().addScaledVector(d, dist);
    // A big frame (e.g. an exploded model on a narrow phone) may need the camera further out than the
    // default limit: let the zoom-out reach a bit beyond it.
    this.controls.maxDistance = Math.max(1200, dist * 1.5);
    // Keep the whole frame inside the far plane even at the furthest zoom (deep models seen end-on).
    const far = Math.max(5000, this.controls.maxDistance + 2 * radius);
    if (far !== this.camera.far) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
    if (!animate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(tgt);
      this.controls.update();
      this.requestRender();
      return;
    }
    this.tween = {
      t: 0,
      dur: round ?? 0.7,
      p0: this.camera.position.clone(),
      p1: pos,
      t0: this.controls.target.clone(),
      t1: tgt,
      round: round !== undefined,
    };
    this.requestRender();
  }

  /** Leaves the camera where it is on its way to a view. */
  stopTurning(): void {
    this.tween = null;
  }

  raycast(clientX: number, clientY: number, objects: THREE.Object3D[]): THREE.Intersection[] {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, this.camera);
    return rc.intersectObjects(objects, true);
  }

  /** World point to client (CSS pixel) coordinates. */
  project(p: THREE.Vector3): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const v = p.clone().project(this.camera);
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  private onTouch = (e: TouchEvent): void => {
    if (e.touches.length > 1) this.multiTouch = true;
  };

  private onDown = (e: PointerEvent): void => {
    if (e.isPrimary) {
      this.multiTouch = false;
      this.down = { x: e.clientX, y: e.clientY, time: performance.now(), id: e.pointerId };
    } else {
      this.multiTouch = true;
    }
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.down;
    if (!d || d.id !== e.pointerId) return;
    this.down = null;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (!this.multiTouch && moved < 8 && performance.now() - d.time < 450) {
      for (const fn of this.tapListeners) fn({ clientX: e.clientX, clientY: e.clientY });
    }
  };

  private onCancel = (): void => {
    this.down = null;
  };

  private insetTop = 0;
  private insetBottom = 0;

  /**
   * Shifts the optical centre so the model is centred in the area not covered by overlays
   * (top toolbar / bottom panel), without changing the canvas size.
   */
  setInsets(top: number, bottom: number): void {
    this.insetTop = top;
    this.insetBottom = bottom;
    this.resize();
  }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.post?.setSize(w, h, this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    const shift = this.insetBottom - this.insetTop;
    if (shift !== 0 && h - Math.abs(shift) > 60) {
      const fullH = h + Math.abs(shift);
      this.camera.aspect = w / fullH;
      // Render the lower part of a taller virtual frame: the optical centre moves up by shift/2.
      this.camera.setViewOffset(w, fullH, 0, shift > 0 ? shift : 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  private get lively(): boolean {
    return this.cinema || this.brisk || !!this.tween;
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    // Phones: the view follows the finger (and glides after it) at full rate, and a single change (a tap, a colour)
    // is drawn at once; an animation keeps its pace, and nothing is worked out for the refreshes between.
    if (this.mobile && this.running && !this.interacting && !this.needsRender && now - this.lastDraw < (this.cinema ? this.pace : this.litePace).gap(this.lively)) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    let active = false;
    for (const h of this.handlers) if (h(dt)) active = true;
    // The shadow changes with the moving parts, not with the view: the camera does not move the light.
    if (this.partsMoved && !active) this.shadowOld = true; // (where they stopped)
    this.partsMoved = active;
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const k = tw.t < 0.5 ? 4 * tw.t ** 3 : 1 - (-2 * tw.t + 2) ** 3 / 2;
      this.controls.target.lerpVectors(tw.t0, tw.t1, k);
      if (tw.round) roundPoint(this.camera.position, tw, this.controls.target, k);
      else this.camera.position.lerpVectors(tw.p0, tw.p1, k);
      if (tw.t >= 1) this.tween = null;
      active = true;
    }
    // Damping keeps emitting 'change' while the camera settles.
    this.turned = false;
    this.controls.update(dt);
    this.running = active || (this.controls.autoRotate && this.turned);
    if (this.turned && !this.controls.autoRotate) this.running = false;
    if ((active || this.needsRender) && this.ready && !this.warming) {
      this.needsRender = false;
      this.renderer.shadowMap.autoUpdate = false;
      if (this.shadowOld || (this.partsMoved && now - this.lastShadow >= shadowGap(this.cinema, this.mobile))) {
        this.shadowOld = false;
        this.lastShadow = now;
        this.renderer.shadowMap.needsUpdate = true;
      }
      if (this.post) this.post.render();
      else this.renderer.render(this.scene, this.camera);
      const gap = now - this.lastDraw;
      this.lastDraw = now;
      if (gap < 100) this.judgeFrameRate(gap);
    }
  };

  /** While the shaders of a new scene compile (warmUp), nothing is drawn: the page stays responsive. */
  private warming: Promise<void> | null = null;
  /** Warmed up once; nothing is drawn before that. */
  private ready = false;

  /**
   * Prepares the light, the shaders and the pictures of everything in the scene without blocking the page, then
   * draws. Call after a model is built, always the first time: the first frame then comes without a long stall.
   */
  warmUp(): Promise<void> {
    if (this.warming) return this.warming;
    const done = (): void => {
      this.warming = null;
      this.ready = true;
      this.requestRender();
    };
    const alive = (): boolean => !this.disposed;
    const work = async (): Promise<void> => {
      if (!this.cinema) {
        if (!this.envTex) await breathe();
        if (alive()) this.scene.environment = this.roomLight();
        await breathe();
      } else {
        // The light comes from a file: meanwhile the shaders get ready with the light of the plain view in its place
        // (they are the same for both).
        this.post?.warm();
        this.scene.environment = this.studioEnv ?? this.roomLight();
      }
      const light = this.cinema ? this.studioLight() : null;
      if (alive()) await compileScene(this.renderer, this.scene, this.camera, this.post?.sceneTarget, alive, 50);
      await light;
    };
    this.warming = work().then(done, done);
    return this.warming;
  }

  dispose(): void {
    this.disposed = true;
    this.removeCinemaFloor();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    this.canvas.removeEventListener('touchstart', this.onTouch);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.post?.dispose();
    this.studioEnv?.dispose();
    this.floorFinish?.dispose();
    this.envTex?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
