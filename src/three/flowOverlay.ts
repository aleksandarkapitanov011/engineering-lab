/**
 * Draws the air round a model from its flow file (flowPack.ts): the surface coloured by the pressure on it, a slice
 * along the middle, streamlines with marks that travel with the wind, the wake and the rider. The model itself wears
 * `skin`, one material for all its parts. The speed only changes numbers in the shaders, so a slider moves freely.
 */
import * as THREE from 'three';
import { CP_RANGE, SPEED_RANGE, type FlowData, type FlowGrid } from './flowPack';

/** What the colours of the surface and of the slice show. */
export interface FlowLook {
  /** The body: coloured by the pressure, or plain (its own colour), so that the slice or the wake stands out. */
  body: 'pressure' | 'plain';
  slice: 'speed' | 'pressure' | null;
  lines: boolean;
  wake: boolean;
}

/** The scales: which value has the first and the last colour. */
export interface FlowScale {
  cp: [number, number];
  speed: [number, number];
}

const range = (r: readonly [number, number]): string => `vec2(${r[0].toFixed(3)}, ${(r[1] - r[0]).toFixed(3)})`;
const COLOURS = /* glsl */ `
vec3 scaleColour(float t) {
  float x = mix(0.1, 0.92, clamp(t, 0.0, 1.0));
  vec3 c = vec3(
    0.13572138 + x * (4.6153926 + x * (-42.66032258 + x * (132.13108234 + x * (-152.94239396 + x * 59.28637943)))),
    0.09140261 + x * (2.19418839 + x * (4.84296658 + x * (-14.18503333 + x * (4.27729857 + x * 2.82956604)))),
    0.1066733 + x * (12.64194608 + x * (-60.58204836 + x * (110.36276771 + x * (-89.90310912 + x * 27.34824973)))));
  return clamp(c, 0.0, 1.0);
}
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float onScale(float v, vec2 s) { return (v - s.x) / (s.y - s.x); }
const vec2 CP = ${range(CP_RANGE)};
const vec2 SPEED = ${range(SPEED_RANGE)};
`;

/** Light from above and from the viewer, soft: the colours have to stay readable. */
const LIGHT = /* glsl */ `
float lightOn(vec3 n, vec3 toEye) { return 0.5 + 0.4 * abs(dot(n, toEye)) + 0.14 * n.y; }
`;

const PLAIN = new THREE.Color('#a9a4dc');
/** Marks along a streamline: how far apart (mm of free wind). */
const MARKS = 620;

export class FlowOverlay {
  readonly object = new THREE.Group();
  /** For every part of the model. */
  readonly skin: THREE.ShaderMaterial;
  private readonly uniforms;
  private readonly slice: THREE.Mesh;
  private readonly lines: THREE.Mesh;
  private readonly wake: THREE.Mesh;
  private readonly trash: { dispose(): void }[] = [];

  /** `unit`: scene units per mm of the model. */
  constructor(data: FlowData, unit: number) {
    const { volume, slice } = data;
    const cp = new THREE.Data3DTexture(data.cp as Uint8Array<ArrayBuffer>, ...volume.n);
    cp.format = THREE.RedFormat;
    cp.minFilter = cp.magFilter = THREE.LinearFilter;
    cp.unpackAlignment = 1;
    cp.needsUpdate = true;
    const plane = new THREE.DataTexture(data.plane as Uint8Array<ArrayBuffer>, slice.n[0], slice.n[1]);
    plane.minFilter = plane.magFilter = THREE.LinearFilter;
    plane.needsUpdate = true;
    this.trash.push(cp, plane);
    const first = (g: FlowGrid): THREE.Vector3 => new THREE.Vector3(...g.from).addScaledVector(new THREE.Vector3(...g.step), -0.5);
    const size = (g: FlowGrid): THREE.Vector3 => new THREE.Vector3(...g.step).multiply(new THREE.Vector3(...g.n));
    this.uniforms = {
      cpMap: { value: cp },
      cpFrom: { value: first(volume) },
      cpSize: { value: size(volume) },
      plane: { value: plane },
      toFlow: { value: new THREE.Matrix4() },
      cpScale: { value: new THREE.Vector2(-1, 1) },
      speedScale: { value: new THREE.Vector2(0, 1.4) },
      painted: { value: 1 },
      plain: { value: PLAIN.clone() },
      off: { value: data.cell * 0.9 },
      field: { value: 0 },
      gone: { value: 0 },
      wakeFrom: { value: new THREE.Vector2(...data.wakeFrom) },
      wide: { value: 1 },
      screen: { value: new THREE.Vector2(1, 1) },
    };
    this.object.scale.setScalar(unit);
    this.object.name = 'flow';

    this.skin = this.keep(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
#include <common>
#include <batching_pars_vertex>
uniform mat4 toFlow;
varying vec3 vAt;
varying vec3 vN;
varying vec3 vEye;
void main() {
  #include <batching_vertex>
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_BATCHING
    p = batchingMatrix * p;
    n = mat3(batchingMatrix) * n;
  #endif
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  p = modelMatrix * p;
  vN = mat3(modelMatrix) * n;
  vAt = (toFlow * p).xyz;
  vEye = cameraPosition - p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`,
        fragmentShader: /* glsl */ `
precision highp sampler3D;
uniform sampler3D cpMap;
uniform vec3 cpFrom;
uniform vec3 cpSize;
uniform vec2 cpScale;
uniform float painted;
uniform float off;
uniform vec3 plain;
varying vec3 vAt;
varying vec3 vN;
varying vec3 vEye;
${COLOURS}${LIGHT}
void main() {
  vec3 eye = normalize(vEye);
  vec3 n = normalize(vN);
  if (dot(n, eye) < 0.0) n = -n;
  vec3 colour = plain;
  if (painted > 0.5) {
    vec3 at = (vAt + n * off - cpFrom) / cpSize;
    colour = toLinear(scaleColour(onScale(CP.x + CP.y * texture(cpMap, clamp(at, 0.0, 1.0)).r, cpScale)));
  }
  gl_FragColor = vec4(colour * lightOn(n, eye), 1.0);
  #include <colorspace_fragment>
}`,
      }),
    );

    // The rider.
    const body = new THREE.Mesh(this.surface(data.body, data.bodyIndex, 0.25), this.skin);
    body.name = 'rider';
    this.slice = this.makeSlice(slice);
    this.lines = new THREE.Mesh(this.ribbons(data), this.lineMaterial());
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 3;
    this.wake = this.makeWake(data);
    this.object.add(body, this.slice, this.lines, this.wake);
    // The size of the picture sets how wide the lines are.
    this.lines.onBeforeRender = (renderer) => {
      const s = renderer.getDrawingBufferSize(this.uniforms.screen.value);
      this.uniforms.wide.value = Math.max(1.5, 1.35 * renderer.getPixelRatio(), s.x / 900);
    };
  }

  private keep<T extends { dispose(): void }>(o: T): T {
    this.trash.push(o);
    return o;
  }

  private surface(points: Int16Array, index: Uint32Array, k: number): THREE.BufferGeometry {
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(points, (v) => v * k), 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeVertexNormals();
    return g;
  }

  private makeSlice(s: FlowGrid): THREE.Mesh {
    const [w, h] = [Math.abs(s.step[0] * s.n[0]), s.step[1] * s.n[1]];
    const geometry = this.keep(new THREE.PlaneGeometry(w, h));
    const x0 = s.from[0] - s.step[0] / 2;
    geometry.translate(x0 - w / 2, s.from[1] - s.step[1] / 2 + h / 2, 0);
    const material = this.keep(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vAt; void main() { vAt = vec2(1.0 - uv.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
uniform sampler2D plane;
uniform float field;
uniform vec2 cpScale;
uniform vec2 speedScale;
varying vec2 vAt;
${COLOURS}
void main() {
  vec4 v = texture2D(plane, vAt);
  if (v.b < 0.3) discard;
  float t = field < 0.5 ? onScale(SPEED.x + SPEED.y * v.r, speedScale) : onScale(CP.x + CP.y * v.g, cpScale);
  vec2 rim = smoothstep(vec2(0.0), vec2(0.05, 0.09), vec2(min(vAt.x, 1.0 - vAt.x), 1.0 - vAt.y));
  gl_FragColor = vec4(toLinear(scaleColour(t)), rim.x * rim.y);
  #include <colorspace_fragment>
}`,
      }),
    );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 1;
    return mesh;
  }

  /** Every streamline as a ribbon that the shader turns to the viewer: two corners a point. */
  private ribbons(d: FlowData): THREE.BufferGeometry {
    const total = d.lineSpeed.length;
    const at = new Float32Array(6 * total);
    const along = new Float32Array(6 * total);
    const info = new Float32Array(8 * total);
    const index: number[] = [];
    let first = 0;
    for (const n of d.lines) {
      for (let i = 0; i < n; i++) {
        const p = first + i;
        const a = first + Math.max(0, i - 1);
        const b = first + Math.min(n - 1, i + 1);
        const end = Math.min(1, Math.min(i, n - 1 - i) / 9);
        for (const side of [0, 1]) {
          for (let c = 0; c < 3; c++) {
            at[6 * p + 3 * side + c] = d.linePoints[3 * p + c];
            along[6 * p + 3 * side + c] = d.linePoints[3 * b + c] - d.linePoints[3 * a + c];
          }
          info.set([2 * side - 1, d.lineSpeed[p] / 255, d.lineTime[p] / 4, end], 8 * p + 4 * side);
        }
        if (i) index.push(2 * p - 2, 2 * p - 1, 2 * p, 2 * p, 2 * p - 1, 2 * p + 1);
      }
      first += n;
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('along', new THREE.BufferAttribute(along, 3));
    g.setAttribute('info', new THREE.BufferAttribute(info, 4));
    g.setIndex(index);
    return g;
  }

  private lineMaterial(): THREE.ShaderMaterial {
    return this.keep(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
attribute vec3 along;
attribute vec4 info;
uniform vec2 screen;
uniform float wide;
uniform float gone;
varying vec4 vInfo;
varying float vMark;
void main() {
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec4 q = projectionMatrix * modelViewMatrix * vec4(position + along, 1.0);
  vec2 dir = (q.xy / q.w - p.xy / p.w) * screen;
  dir = length(dir) > 1e-4 ? normalize(dir) : vec2(1.0, 0.0);
  vMark = info.z / ${MARKS.toFixed(1)} - gone;
  vInfo = info;
  p.xy += vec2(-dir.y, dir.x) * info.x * wide * 1.6 / screen * p.w;
  gl_Position = p;
}`,
        fragmentShader: /* glsl */ `
uniform vec2 speedScale;
varying vec4 vInfo;
varying float vMark;
${COLOURS}
void main() {
  float mark = smoothstep(0.55, 0.97, fract(vMark)) * (1.0 - smoothstep(0.97, 1.0, fract(vMark)));
  float edge = 1.0 - smoothstep(mix(0.35, 0.75, mark), mix(0.6, 1.0, mark), abs(vInfo.x));
  vec3 c = toLinear(scaleColour(onScale(SPEED.x + SPEED.y * vInfo.y, speedScale)));
  gl_FragColor = vec4(mix(c * 0.8, mix(c, vec3(1.0), 0.45), mark), edge * vInfo.w * mix(0.5, 1.0, mark));
  #include <colorspace_fragment>
}`,
      }),
    );
  }

  private makeWake(d: FlowData): THREE.Mesh {
    const g = this.surface(d.wake, d.wakeIndex, 1);
    g.setAttribute('speed', new THREE.BufferAttribute(d.wakeSpeed, 1, true));
    const m = new THREE.Mesh(
      g,
      this.keep(
        new THREE.ShaderMaterial({
          uniforms: this.uniforms,
          transparent: true,
          side: THREE.FrontSide,
          vertexShader: /* glsl */ `
attribute float speed;
uniform vec2 wakeFrom;
varying float vShown;
varying float vSpeed;
varying vec3 vN;
varying vec3 vEye;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vSpeed = speed;
  vShown = clamp((position.x - wakeFrom.x) / (wakeFrom.y - wakeFrom.x), 0.0, 1.0);
  vN = mat3(modelMatrix) * normal;
  vEye = cameraPosition - p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`,
          fragmentShader: /* glsl */ `
uniform vec2 speedScale;
varying float vShown;
varying float vSpeed;
varying vec3 vN;
varying vec3 vEye;
${COLOURS}${LIGHT}
void main() {
  vec3 n = normalize(vN);
  vec3 eye = normalize(vEye);
  float rim = 1.0 - abs(dot(n, eye));
  gl_FragColor = vec4(toLinear(scaleColour(onScale(SPEED.x + SPEED.y * vSpeed, speedScale))) * lightOn(n, eye), (0.62 + 0.3 * rim) * vShown);
  #include <colorspace_fragment>
}`,
        }),
      ),
    );
    m.renderOrder = 2;
    return m;
  }

  setLook(look: FlowLook): void {
    this.uniforms.painted.value = look.body === 'pressure' ? 1 : 0;
    this.uniforms.field.value = look.slice === 'pressure' ? 1 : 0;
    this.slice.visible = !!look.slice;
    this.lines.visible = look.lines;
    this.wake.visible = look.wake;
  }

  setScale(s: FlowScale): void {
    this.uniforms.cpScale.value.set(...s.cp);
    this.uniforms.speedScale.value.set(...s.speed);
  }

  /** Moves the marks on the streamlines as far as the free wind gets (mm). True: there is something moving. */
  advance(mm: number): boolean {
    if (!this.lines.visible) return false;
    this.uniforms.gone.value = (this.uniforms.gone.value + mm / MARKS) % 1;
    return true;
  }

  /** Follows the model (it may be lifted onto its floor). */
  place(origin: THREE.Vector3): void {
    if (this.object.position.equals(origin) && this.uniforms.toFlow.value.elements[0] !== 1) return;
    this.object.position.copy(origin);
    this.object.updateMatrixWorld(true);
    this.uniforms.toFlow.value.copy(this.object.matrixWorld).invert();
  }

  dispose(): void {
    this.object.removeFromParent();
    for (const o of this.trash) o.dispose();
  }
}
