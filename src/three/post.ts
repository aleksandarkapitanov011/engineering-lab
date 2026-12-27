/**
 * Post-processing of the studio view: a soft bloom on the brightest highlights (chrome, polished steel,
 * clear coat), like a product render. The scene is drawn into a multisampled half-float target, so the
 * highlights keep their real brightness (HDR) and only those above the threshold glow.
 *
 * Cheap enough for phones: the large target is written once (its samples are joined once, without the depth), the
 * glow is worked out in small pictures, and one pass over the screen adds it and maps the tones. (three's composer
 * blends the glow into the multisampled target, which then has to be loaded and joined a second time.)
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputShader } from 'three/examples/jsm/shaders/OutputShader.js';

const LEVELS = 5;
const SCREEN = new THREE.PlaneGeometry(2, 2);
const ACROSS = new THREE.Vector2(1, 0);
const DOWN = new THREE.Vector2(0, 1);
/** Strength, radius, threshold (linear HDR): only real highlights glow, the paint and the floor do not. */
const [STRENGTH, RADIUS, THRESHOLD] = [0.1, 0.25, 3.2];
/** How much of each level is added, from the sharpest to the widest (the weights of UnrealBloomPass). */
export const GLOW_WEIGHTS = [1, 0.8, 0.6, 0.4, 0.2].map((f) => 3 * STRENGTH * (f + (1.2 - f - f) * RADIUS));

/** three's bloom up to its blurred levels; putting them together is left to the last pass. */
class Glow extends UnrealBloomPass {
  private readonly quad = new FullScreenQuad();

  constructor() {
    super(new THREE.Vector2(256, 256), STRENGTH, RADIUS, THRESHOLD);
    // A single broken pixel (NaN or infinity, e.g. from a faded see-through part) would spread through the
    // blur over the whole picture and turn it black: the bloom only takes finite, bounded values.
    const hp = this.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(
      'vec4 texel = texture2D( tDiffuse, vUv );',
      'vec4 texel = texture2D( tDiffuse, vUv ); if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 ); texel = clamp( texel, 0.0, 32.0 );',
    );
    hp.needsUpdate = true;
  }

  get levels(): THREE.Texture[] {
    return this.renderTargetsVertical.map((t) => t.texture);
  }

  get materials(): THREE.Material[] {
    return [this.materialHighPassFilter, ...this.separableBlurMaterials];
  }

  private draw(renderer: THREE.WebGLRenderer, material: THREE.Material, to: THREE.WebGLRenderTarget): void {
    this.quad.material = material;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  blur(renderer: THREE.WebGLRenderer, picture: THREE.Texture): void {
    this.materialHighPassFilter.uniforms.tDiffuse.value = picture;
    this.draw(renderer, this.materialHighPassFilter, this.renderTargetBright);
    let from = this.renderTargetBright;
    for (let i = 0; i < LEVELS; i++) {
      const m = this.separableBlurMaterials[i];
      m.uniforms.colorTexture.value = from.texture;
      m.uniforms.direction.value = ACROSS;
      this.draw(renderer, m, this.renderTargetsHorizontal[i]);
      m.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture;
      m.uniforms.direction.value = DOWN;
      this.draw(renderer, m, (from = this.renderTargetsVertical[i]));
    }
  }

  override dispose(): void {
    super.dispose();
    this.quad.dispose();
  }
}

export class StudioPost {
  private readonly glow = new Glow();
  private readonly target: THREE.WebGLRenderTarget;
  /** The last pass: the picture and its glow, through the tone curve, to the screen. */
  private readonly last: THREE.RawShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
  ) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false });
    const names = Array.from({ length: LEVELS }, (_, i) => `glow${i}`);
    this.last = new THREE.RawShaderMaterial({
      name: 'StudioOutput',
      defines: { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' },
      uniforms: {
        tDiffuse: { value: this.target.texture },
        toneMappingExposure: { value: 1 },
        ...Object.fromEntries(this.glow.levels.map((t, i) => [names[i], { value: t }])),
      },
      vertexShader: OutputShader.vertexShader,
      fragmentShader: OutputShader.fragmentShader
        .replace('void main() {', `${names.map((n) => `uniform sampler2D ${n};`).join('\n')}\nvoid main() {`)
        .replace(
          'gl_FragColor = texture2D( tDiffuse, vUv );',
          `gl_FragColor = texture2D( tDiffuse, vUv );\n${names.map((n, i) => `gl_FragColor.rgb += ${GLOW_WEIGHTS[i].toFixed(5)} * texture2D( ${n}, vUv ).rgb;`).join('\n')}`,
        ),
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.last);
  }

  /** CSS size of the canvas and the pixel ratio. */
  setSize(width: number, height: number, pixelRatio: number): void {
    const [w, h] = [width * pixelRatio, height * pixelRatio];
    this.target.setSize(Math.floor(w), Math.floor(h));
    this.glow.setSize(w, h);
  }

  /** Has the shaders of the glow and the last pass compiled in the background, ahead of the first frame. */
  warm(): void {
    for (const m of [...this.glow.materials, this.last]) {
      void this.renderer.compileAsync(new THREE.Mesh(SCREEN, m), this.camera).catch(() => undefined);
    }
  }

  render(): void {
    const { renderer } = this;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    const { autoClear } = renderer;
    renderer.autoClear = false; // (every pass covers its whole picture)
    this.glow.blur(renderer, this.target.texture);
    this.last.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
    renderer.autoClear = autoClear;
  }

  /** Where the scene itself is drawn: shaders for a target differ from those for the screen. */
  get sceneTarget(): THREE.WebGLRenderTarget {
    return this.target;
  }

  dispose(): void {
    this.glow.dispose();
    this.last.dispose();
    this.quad.dispose();
    this.target.dispose();
  }
}
