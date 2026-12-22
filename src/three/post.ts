/**
 * Post-processing of the studio view: a soft bloom on the brightest highlights (chrome, polished steel,
 * clear coat), like a product render. The scene is drawn into a multisampled half-float target, so the
 * highlights keep their real brightness (HDR) and only those above the threshold glow.
 * Cheap enough for phones: the bloom starts at half (or a quarter of) the resolution and has few levels.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Bloom that can work at a fraction of the resolution (`scale`): the glow is blurred anyway. */
class ScaledBloom extends UnrealBloomPass {
  scale = 1;
  override setSize(width: number, height: number): void {
    super.setSize(Math.max(2, Math.round(width * this.scale)), Math.max(2, Math.round(height * this.scale)));
  }
}

export class StudioPost {
  private readonly composer: EffectComposer;
  private readonly bloom: ScaledBloom;
  private readonly target: THREE.WebGLRenderTarget;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, this.target);
    this.composer.addPass(new RenderPass(scene, camera));
    // Strength, radius, threshold (linear HDR): only real highlights glow, the paint and the floor do not.
    this.bloom = new ScaledBloom(new THREE.Vector2(size.x, size.y), 0.1, 0.25, 3.2);
    // A single broken pixel (NaN or infinity, e.g. from a faded see-through part) would spread through the
    // blur over the whole picture and turn it black: the bloom only takes finite, bounded values.
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(
      'vec4 texel = texture2D( tDiffuse, vUv );',
      'vec4 texel = texture2D( tDiffuse, vUv ); if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 ); texel = clamp( texel, 0.0, 32.0 );',
    );
    hp.needsUpdate = true;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  /** CSS size of the canvas, pixel ratio and the fraction of the resolution the bloom works at. */
  setSize(width: number, height: number, pixelRatio: number, bloomScale: number): void {
    this.bloom.scale = bloomScale;
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
  }

  render(): void {
    this.composer.render();
  }

  /** Where the scene itself is drawn: shaders for a target differ from those for the screen. */
  get sceneTarget(): THREE.WebGLRenderTarget {
    return this.composer.readBuffer;
  }

  dispose(): void {
    this.bloom.dispose();
    this.composer.dispose();
    this.target.dispose();
  }
}
