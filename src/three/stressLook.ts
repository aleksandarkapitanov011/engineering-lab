/**
 * The materials of the stress view: the parts with a stress field in the colours of their vertices, everything else
 * faded. They are made once and shared, so the whole view needs only a few shaders, and the materials of the parts
 * stay as they are: opening and closing it compiles nothing again.
 */
import * as THREE from 'three';
import { readPacked } from './batch';

type Mat = THREE.MeshStandardMaterial;

export class StressLook {
  private readonly faded = new Map<string, Mat>();
  /** The far sides of the faded surfaces with two sides (see backFirst). */
  private readonly backs = new Map<Mat, Mat>();
  private readonly painted = new Map<string, Mat>();
  private readonly heated = new Map<string, Mat>();
  private readonly heatMap = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) };

  /** Hardly there, in its own colour. `batched`: for a batch, whose pieces bring their colours along. */
  fade(own: Mat, batched: boolean): Mat {
    const key = `${own.uuid}|${batched}`;
    let m = this.faded.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, map: own.map, side: own.side, envMapIntensity: own.envMapIntensity ?? 1, vertexColors: own.vertexColors });
      if (batched) {
        m.onBeforeCompile = readPacked;
        m.customProgramCacheKey = () => 'faded batch';
      }
      if (own.side === THREE.DoubleSide) this.backs.set(m, backFirst(m));
      this.faded.set(key, m);
    }
    for (const q of [m, this.backs.get(m)]) {
      if (!q) continue;
      q.color.copy(own.color);
      // (A plain material has none of these.)
      q.roughness = own.roughness ?? 1;
      q.metalness = own.metalness ?? 0;
      q.opacity = Math.min(own.opacity, 0.12);
      cut(q, own);
    }
    return m;
  }

  /**
   * Matte and slightly dimmed, so lit faces don't clip to white and the colours stay saturated. The colours carry
   * how solid the part is there: the places left out of an analysis are drawn as a loose grain, to see through.
   */
  paint(own: Mat): Mat {
    // (A picture on the part, e.g. the tread of a tyre, still shows through the colours.)
    const key = [own.map?.uuid, own.side].join('|');
    let m = this.painted.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ vertexColors: true, alphaHash: true, toneMapped: false, roughness: 0.88, metalness: 0, envMapIntensity: 0.22, map: own.map, side: own.side });
      m.color.setRGB(0.8, 0.8, 0.8);
      this.painted.set(key, m);
    }
    return cut(m, own);
  }

  /** The same look, but each vertex carries its place on the heat map (x, y), 1 where there is one (z), and how solid it is. */
  heat(own: Mat): Mat {
    const key = String(own.side);
    let m = this.heated.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ vertexColors: true, alphaHash: true, toneMapped: false, roughness: 0.88, metalness: 0, envMapIntensity: 0.22, side: own.side });
      m.color.setRGB(0.8, 0.8, 0.8);
      m.onBeforeCompile = (shader) => {
        shader.uniforms.heatMap = this.heatMap;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D heatMap;')
          .replace('#include <color_fragment>', 'diffuseColor *= vec4(mix(vec3(0.17, 0.21, 0.3), texture2D(heatMap, vColor.xy).rgb, step(0.5, vColor.z)), vColor.a);');
      };
      m.customProgramCacheKey = () => 'heat map';
      this.heated.set(key, m);
    }
    return cut(m, own);
  }

  setHeatMap(w: number, h: number, colours: Uint8Array): void {
    let map = this.heatMap.value;
    if (map.image.width !== w || map.image.height !== h) {
      map.dispose();
      map = this.heatMap.value = new THREE.DataTexture(new Uint8Array(4 * w * h), w, h);
      map.colorSpace = THREE.SRGBColorSpace;
      map.minFilter = map.magFilter = THREE.LinearFilter;
    }
    (map.image.data as Uint8Array).set(colours);
    map.needsUpdate = true;
  }

  dispose(): void {
    this.heatMap.value.dispose();
    for (const m of [...this.faded.values(), ...this.backs.values(), ...this.painted.values(), ...this.heated.values()]) m.dispose();
  }
}

/**
 * A see-through surface with two sides is drawn twice, the far side first. Left to three, one material changes sides
 * for that and its shader is looked up again both times, in every frame. Here the far side has a material of its own.
 */
function backFirst(m: Mat): Mat {
  const back = m.clone();
  back.onBeforeCompile = m.onBeforeCompile;
  back.customProgramCacheKey = m.customProgramCacheKey;
  back.side = THREE.BackSide;
  m.userData.farSide = back; // (its shader is made ready too)
  m.side = THREE.FrontSide;
  m.onBeforeRender = (renderer, scene, camera, geometry, object, group) => renderer.renderBufferDirect(camera, scene as THREE.Scene, geometry, back, object, group as unknown as THREE.GeometryGroup);
  return back;
}

/** Cut by the section plane like the part itself. */
function cut(m: Mat, own: Mat): Mat {
  m.clippingPlanes = own.clippingPlanes;
  m.clipShadows = own.clipShadows;
  return m;
}
