/**
 * Cinematic mode: physically based materials with procedural wear (lacquer with chipped edges, rust on
 * cast iron, oil film on gear teeth, machining marks on steel), a studio light rig, soft shadows and a
 * post-processing chain (ambient occlusion, bloom, depth of field, colour grade, vignette, film grain).
 *
 * The parts of the app are built in code without UV maps, so all surface detail is projected
 * "triplanar" in each mesh's own coordinates (it turns with the part) and edge wear comes from the
 * screen-space curvature of the normals. Everything is procedural: no texture files are downloaded.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { MaterialKit } from './materials';

// ------------------------------------------------------------------------------------------ noise
let noiseTex: THREE.DataTexture | null = null;

/** Tileable fractal value noise, 256×256: R = fine fbm, G = coarse blotches, B = streaks along one axis. */
export function grungeTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  // Periodic lattice value noise.
  const hash = (x: number, y: number, p: number): number => {
    const xi = ((x % p) + p) % p;
    const yi = ((y % p) + p) % p;
    let h = (xi * 374761393 + yi * 668265263 + p * 982451653) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const vnoise = (x: number, y: number, p: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash(x0, y0, p);
    const b = hash(x0 + 1, y0, p);
    const c = hash(x0, y0 + 1, p);
    const d = hash(x0 + 1, y0 + 1, p);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const fbm = (u: number, v: number, base: number, oct: number): number => {
    let s = 0;
    let amp = 0.5;
    let p = base;
    for (let o = 0; o < oct; o++) {
      s += amp * vnoise(u * p, v * p, p);
      amp *= 0.5;
      p *= 2;
    }
    return s;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const i = 4 * (y * N + x);
      data[i] = Math.round(255 * Math.min(1, fbm(u, v, 16, 5) * 1.25));
      data[i + 1] = Math.round(255 * Math.min(1, fbm(u, v, 4, 4) * 1.3));
      data[i + 2] = Math.round(255 * Math.min(1, fbm(u * 0.25, v * 8, 4, 4) * 1.3)); // stretched: streaks along u
      data[i + 3] = 255;
    }
  }
  noiseTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

// ------------------------------------------------------------------------------------------ materials
/** How a surface ages. */
interface Wear {
  /** Scale of the grain (1/mm). */
  scale: number;
  /** Roughness variation (±). */
  rough: number;
  /** Paint chipped off at edges and in blotches, showing `under` (0 = none). */
  chip: number;
  /** Rust in the chipped areas and in cavities (0…1). */
  rust: number;
  /** Fine circumferential machining marks (turned surfaces). */
  turned: number;
  /** Darker oily film in blotches (gear teeth). */
  oil: number;
  /** Fine bump strength (cast grain, orange peel). */
  bump: number;
  /** Colour of the bare metal under the paint. */
  under: THREE.Color;
}

const NO_WEAR: Wear = { scale: 0.08, rough: 0.05, chip: 0, rust: 0, turned: 0, oil: 0, bump: 0, under: new THREE.Color('#9aa2aa') };

/** Adds the triplanar wear shader to a physical material. Stress colours (vertex colours) switch it off. */
function weather(mat: THREE.MeshPhysicalMaterial, w: Wear): THREE.MeshPhysicalMaterial {
  const tex = grungeTexture();
  mat.customProgramCacheKey = () => `wear:${w.chip > 0}:${w.rust > 0}:${w.turned > 0}:${w.oil > 0}:${w.bump > 0}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNoise: { value: tex },
      uScale: { value: w.scale },
      uRough: { value: w.rough },
      uChip: { value: w.chip },
      uRust: { value: w.rust },
      uTurned: { value: w.turned },
      uOil: { value: w.oil },
      uBump: { value: w.bump },
      uUnder: { value: w.under },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvObjNrm = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vObjPos;
varying vec3 vObjNrm;
uniform sampler2D uNoise;
uniform float uScale, uRough, uChip, uRust, uTurned, uOil, uBump;
uniform vec3 uUnder;
vec4 tri(vec3 p, vec3 n, float s) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z + 1e-5);
  return texture2D(uNoise, p.yz * s) * w.x + texture2D(uNoise, p.xz * s) * w.y + texture2D(uNoise, p.xy * s) * w.z;
}
vec3 wPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN);
  vec3 R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float wFine = 0.5, wBlot = 0.5, wChipM = 0.0, wRustM = 0.0, wOilM = 0.0, wTurn = 0.5;
#ifndef USE_COLOR
{
  vec3 on = normalize(vObjNrm);
  vec4 g1 = tri(vObjPos, on, uScale);
  vec4 g2 = tri(vObjPos, on, uScale * 0.23);
  wFine = g1.r;
  wBlot = g2.g;
  // Curvature from the screen-space change of the normal per mm: high on bevels and rounded edges.
  vec3 nV = normalize(vNormal);
  float curv = length(fwidth(nV)) / max(length(fwidth(vViewPosition)), 1e-4);
  float edge = smoothstep(0.25, 0.9, curv);
  // Chips: mostly on edges, rarely on flat faces; their amount follows uChip.
  float base = wBlot * 0.55 + wFine * 0.45;
  wChipM = uChip > 0.0 ? smoothstep(0.80, 0.86, base + edge * 0.42 * uChip + (uChip - 1.0) * 0.3) : 0.0;
  // Rust only where the lacquer is gone, plus faint stains.
  wRustM = uRust * clamp(wChipM * (0.3 + 0.7 * g2.r) + smoothstep(0.84, 0.94, g2.b * 0.6 + wBlot * 0.5) * 0.15, 0.0, 1.0);
  wOilM = uOil * smoothstep(0.35, 0.75, wBlot);
  // Turned surfaces: fine rings around the local z axis (about 0,15 mm apart), faded out where they would
  // be smaller than a pixel (otherwise they alias into coarse stripes).
  float ph = vObjPos.z * 42.0;
  wTurn = 0.5 + 0.5 * sin(ph) * clamp(1.0 - fwidth(ph) * 0.6, 0.0, 1.0);
  vec3 rustCol = mix(vec3(0.32, 0.13, 0.05), vec3(0.55, 0.27, 0.10), g1.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, uUnder * (0.85 + 0.3 * wFine), wChipM);
  diffuseColor.rgb = mix(diffuseColor.rgb, rustCol, wRustM);
  diffuseColor.rgb *= 1.0 - 0.28 * wOilM;
  diffuseColor.rgb *= 1.0 + (wFine - 0.5) * 2.0 * uRough;
}
#endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
#ifndef USE_COLOR
roughnessFactor = clamp(roughnessFactor + (wFine - 0.5) * 2.0 * uRough + uTurned * (wTurn - 0.5) * 0.1 + wRustM * 0.5 + wChipM * 0.1 - wOilM * 0.25, 0.04, 1.0);
#endif`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
#ifndef USE_COLOR
metalnessFactor = mix(metalnessFactor, 0.95, wChipM * (1.0 - wRustM));
metalnessFactor = mix(metalnessFactor, 0.15, wRustM);
#endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
#ifndef USE_COLOR
if (uBump > 0.0) {
  float h = wFine + wRustM * 1.5 - wChipM * 0.6;
  normal = wPerturb(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)) * uBump, faceDirection);
}
#endif`,
      );
  };
  return mat;
}

const phys = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => new THREE.MeshPhysicalMaterial(p);

/**
 * The cinematic material kit: same calls as the normal kit, physically based results.
 * Paint with metalness ≥ 0.5 is read as a coated, oiled steel part (gears); lower as enamel on cast
 * iron (bases, housings, caps) that chips and rusts a little.
 */
export function createCinematicKit(): MaterialKit {
  return {
    steel: () =>
      weather(phys({ color: '#c3c8cd', metalness: 1, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.2 }), {
        ...NO_WEAR,
        scale: 0.12,
        rough: 0.025,
        turned: 1,
        oil: 0.25,
      }),
    darkSteel: () =>
      // Black-oxide bolts, nuts and keys: smooth satin, a little wear on the corners.
      weather(phys({ color: '#6b7178', metalness: 0.95, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.25 }), { ...NO_WEAR, scale: 0.3, rough: 0.05, chip: 0.25, rust: 0.12, under: new THREE.Color('#c9ced3') }),
    bearingSteel: () => weather(phys({ color: '#dfe3e7', metalness: 1, roughness: 0.14, clearcoat: 0.4, clearcoatRoughness: 0.08 }), { ...NO_WEAR, turned: 0.6, rough: 0.03 }),
    chrome: () => phys({ color: '#f5f7f9', metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
    paint: (color, metalness = 0.35, roughness = 0.42) => {
      if (metalness >= 0.5) {
        // Coated, oiled steel (gears, rotors): metallic body, glossy oil film, worn tips.
        return weather(phys({ color, metalness: 0.75, roughness: Math.min(roughness, 0.36), clearcoat: 0.9, clearcoatRoughness: 0.06 }), {
          ...NO_WEAR,
          scale: 0.14,
          rough: 0.08,
          chip: 0.3,
          oil: 0.7,
          turned: 0.4,
          under: new THREE.Color('#c9ced3'),
        });
      }
      // Enamel lacquer on cast iron: deep gloss with orange peel, chipped edges, a little rust.
      return weather(phys({ color: new THREE.Color(color).multiplyScalar(0.8), metalness: 0.05, roughness: Math.max(0.22, roughness * 0.55), clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.15, sheenRoughness: 0.6 }), {
        ...NO_WEAR,
        scale: 0.06,
        rough: 0.1,
        chip: 0.8,
        rust: 0.6,
        bump: 0.35,
        under: new THREE.Color('#7d848b'),
      });
    },
    translucent: (color, opacity) =>
      phys({ color, metalness: 0, roughness: 0.08, transparent: true, opacity: Math.min(1, opacity * 0.9), depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.49 }),
  };
}

// ------------------------------------------------------------------------------------------ studio
/** Studio environment for reflections: dark room with a big soft top light, two strip lights and a warm fill. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c0e11');
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: '#23272d', side: THREE.BackSide }));
  room.position.y = 6;
  scene.add(room);
  const panel = (w: number, h: number, color: string, intensity: number, pos: THREE.Vector3, look: THREE.Vector3): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(look);
    scene.add(m);
  };
  const o = new THREE.Vector3(0, 0, 0);
  panel(14, 10, '#ffffff', 6, new THREE.Vector3(0, 15, 2), o); // big softbox above
  panel(2, 14, '#dfe9ff', 9, new THREE.Vector3(-16, 6, -6), o); // cool strip, back left
  panel(2, 14, '#ffffff', 7, new THREE.Vector3(16, 6, -4), o); // strip, right
  panel(10, 4, '#ffd9b0', 3, new THREE.Vector3(6, 2, 16), o); // warm fill, front
  panel(30, 0.6, '#ffffff', 4, new THREE.Vector3(0, 1, -19), o); // horizon line for long reflections
  panel(1.5, 12, '#ffffff', 6, new THREE.Vector3(-8, 6, 17), o); // thin strip behind the camera: highlights along shafts
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  scene.traverse((x) => {
    const mesh = x as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
  return tex;
}

/** Floor of the studio: dark polished concrete that fades out at the edges. */
export function studioFloor(size: number): THREE.Mesh {
  const N = 128;
  const a = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const r = Math.hypot(x / (N - 1) - 0.5, y / (N - 1) - 0.5) * 2;
      const v = Math.round(255 * Math.max(0, Math.min(1, (1 - r) / 0.55)));
      const i = 4 * (y * N + x);
      a[i] = a[i + 1] = a[i + 2] = v;
      a[i + 3] = 255;
    }
  }
  const alpha = new THREE.DataTexture(a, N, N, THREE.RGBAFormat);
  alpha.needsUpdate = true;
  const mat = weather(
    phys({ color: '#121417', metalness: 0, roughness: 0.7, alphaMap: alpha, transparent: true, depthWrite: false, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    { ...NO_WEAR, scale: 0.02, rough: 0.12, bump: 0.25 },
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'cinema-floor';
  return floor;
}

// ------------------------------------------------------------------------------------------ post FX
const GradeShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
void main() {
  vec2 d = vUv - 0.5;
  float r2 = dot(d, d);
  vec3 c;
  c.r = texture2D(tDiffuse, vUv - d * 0.0035).r;
  c.g = texture2D(tDiffuse, vUv).g;
  c.b = texture2D(tDiffuse, vUv + d * 0.0035).b;
  // Teal shadows, warm highlights.
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c * vec3(0.93, 1.0, 1.05), c * vec3(1.06, 1.0, 0.92), smoothstep(0.15, 0.75, l));
  c = mix(vec3(l), c, 1.08);
  c *= mix(1.0, 0.55, smoothstep(0.06, 0.5, r2));
  float g = fract(sin(dot(vUv * uRes + fract(uTime) * 91.0, vec2(12.9898, 78.233))) * 43758.5453);
  c += (g - 0.5) * 0.03;
  gl_FragColor = vec4(c, 1.0);
}`,
};

/** The post-processing chain of the cinematic mode. Lighter on phones (no depth of field, smaller buffers). */
export class CinematicFX {
  readonly composer: EffectComposer;
  private readonly gtao: GTAOPass;
  private readonly bokeh: BokehPass | null;
  private readonly grade: ShaderPass;
  private readonly bloom: UnrealBloomPass;
  private time = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    w: number,
    h: number,
    readonly mobile: boolean,
  ) {
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    this.composer.addPass(new RenderPass(scene, camera));
    this.gtao = new GTAOPass(scene, camera, w, h);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.blendIntensity = 1;
    this.gtao.updateGtaoMaterial({ radius: 9, distanceExponent: 1.4, thickness: 3, scale: 1.15, samples: mobile ? 8 : 16 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: mobile ? 8 : 16 });
    this.composer.addPass(this.gtao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.5, 0.96);
    this.composer.addPass(this.bloom);
    this.bokeh = mobile ? null : new BokehPass(scene, camera, { focus: 400, aperture: 0.00012, maxblur: 0.0045 });
    if (this.bokeh) this.composer.addPass(this.bokeh);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  setSize(w: number, h: number): void {
    this.composer.setSize(w, h);
    this.grade.uniforms.uRes.value.set(w, h);
  }

  render(dt: number, focus: number): void {
    this.time += dt;
    this.grade.uniforms.uTime.value = this.time;
    if (this.bokeh) (this.bokeh.uniforms as Record<string, THREE.IUniform>).focus.value = focus;
    this.composer.render(dt);
  }

  dispose(): void {
    this.composer.passes.forEach((p) => (p as { dispose?: () => void }).dispose?.());
    this.composer.renderTarget1.dispose();
    this.composer.renderTarget2.dispose();
    void this.renderer;
    void this.camera;
  }
}

/** A phone or small tablet: lighter effects. */
export const isMobileDevice = (): boolean => (navigator.maxTouchPoints ?? 0) > 0 && Math.min(screen.width, screen.height) < 900;
