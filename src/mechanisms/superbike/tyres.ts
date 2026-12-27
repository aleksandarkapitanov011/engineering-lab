/**
 * Tyres: sport radials in place of the model's coarse ones. A lathe of a real profile (round crown, sidewalls
 * bulging over the rim, the bead on the rim flange), closed on the inside along the rim so it is a solid ring
 * of rubber, with enough segments for a smooth silhouette. On it, drawn on canvases: the tread (sweeping
 * grooves from the shoulders to near the crown, cut into the rubber through a normal map so they catch the
 * light like real grooves), a scrubbed band where the tyre runs, the raised sidewall lettering and the moulding
 * rings: colour, relief and roughness. Built in the axle frame (z across), in mm, shown at the scale S.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';

export interface TyreSpec {
  /** Outer radius, section width, the radius and half-width where the bead sits on the rim. */
  ro: number;
  width: number;
  bead: number;
  rimHalf: number;
  /** Size on the sidewall, e.g. "200/60 ZR17", and how many tread pitches round the tyre. */
  size: string;
  pitches: number;
}

export const REAR_TYRE: TyreSpec = { ro: 322, width: 200, bead: 205, rimHalf: 50, size: '200/60 ZR17 M/C 79W', pitches: 15 };
export const FRONT_TYRE: TyreSpec = { ro: 280, width: 114, bead: 192, rimHalf: 36, size: '120/70 ZR17 M/C 58W', pitches: 13 };

const SEG = 160;

/** The profile from one bead over the crown to the other: [radius, z], and where the tread starts/ends (v). */
export function profile(t: TyreSpec): { pts: THREE.Vector2[]; treadV: [number, number] } {
  const h = t.ro - t.bead;
  const w = t.width / 2;
  // Half profile from the bead to the crown, smoothed by a spline.
  const half = [
    new THREE.Vector2(t.bead, t.rimHalf),
    new THREE.Vector2(t.bead + 0.1 * h, t.rimHalf + 5),
    new THREE.Vector2(t.bead + 0.32 * h, w - 2),
    new THREE.Vector2(t.bead + 0.5 * h, w),
    new THREE.Vector2(t.bead + 0.68 * h, w - 3),
    new THREE.Vector2(t.bead + 0.84 * h, w * 0.78),
    new THREE.Vector2(t.bead + 0.95 * h, w * 0.46),
    new THREE.Vector2(t.ro, 0),
  ];
  const curve = new THREE.SplineCurve(half);
  const n = 40;
  const a = curve.getSpacedPoints(n); // bead → crown
  const pts = [...a, ...a.slice(0, -1).reverse().map((p) => new THREE.Vector2(p.x, -p.y))];
  // The tread reaches down to the shoulder (≈ 0.68 h of the section height): v ≈ 0.27 / 0.73.
  const k = 0.27;
  return { pts, treadV: [k, 1 - k] };
}

const W = 2048;
const H = 512;

function ctx(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

function noise(g: CanvasRenderingContext2D, amount: number, seed: number): void {
  const img = g.getImageData(0, 0, W, H);
  let s = seed;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const n = (s / 4294967296 - 0.5) * amount;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

type Mode = 'colour' | 'height' | 'rough';

/**
 * One groove: a cubic curve (canvas px) drawn as a chain of discs whose width swells from thin at the ends to
 * `w` in the middle, as moulded tread grooves do. Drawn three times across the seam so it wraps round.
 */
function groove(g: CanvasRenderingContext2D, p: [number, number][], w: number): void {
  const N = 48;
  for (const shift of [-W, 0, W]) {
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const u = 1 - t;
      const x = u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0];
      const y = u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1];
      const r = (w / 2) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)));
      g.beginPath();
      g.arc(x + shift, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/**
 * Canvas rows: v = 0 at one bead, 0.5 on the crown, 1 at the other (row y = (1 − v)·H, the canvas is flipped
 * onto the texture). Columns: round the tyre. 'height' is the relief (white high), made into the normal map.
 */
function draw(g: CanvasRenderingContext2D, t: TyreSpec, treadV: [number, number], mode: Mode): void {
  const y = (v: number): number => (1 - v) * H;
  const c = {
    colour: { base: '#141416', scrub: '#212125', groove: '#040405', text: '#3c3d41', ring: '#0e0e10' },
    height: { base: '#a0a0a0', scrub: '#a0a0a0', groove: '#000000', text: '#d8d8d8', ring: '#7a7a7a' },
    rough: { base: 'rgb(0,200,0)', scrub: 'rgb(0,240,0)', groove: 'rgb(0,255,0)', text: 'rgb(0,150,0)', ring: 'rgb(0,175,0)' },
  }[mode];
  g.fillStyle = c.base;
  g.fillRect(0, 0, W, H);
  // The band the tyre runs on: scrubbed, dull, a touch lighter (a used track tyre).
  const [t0, t1] = treadV;
  const grad = g.createLinearGradient(0, y(t1), 0, y(t0));
  grad.addColorStop(0, c.base);
  grad.addColorStop(0.2, c.scrub);
  grad.addColorStop(0.8, c.scrub);
  grad.addColorStop(1, c.base);
  g.fillStyle = grad;
  g.fillRect(0, y(t1), W, y(t0) - y(t1));
  // Tread: on each side, every pitch, a long groove sweeping from the shoulder in towards the crown and a
  // short one on the shoulder between them; the two sides are offset by half a pitch, so the crown always has
  // rubber on the road and the grooves interlock across it.
  g.fillStyle = c.groove;
  const pitch = W / t.pitches;
  for (const side of [1, -1]) {
    const edge = side > 0 ? t1 - 0.015 : t0 + 0.015;
    const v = (f: number): number => y(edge + (0.5 - edge) * f);
    for (let i = 0; i < t.pitches; i++) {
      const x0 = i * pitch + (side > 0 ? 0 : pitch / 2);
      // Long groove: from the shoulder, sweeping round and in to ≈ 1/7 of the way short of the crown.
      groove(g, [[x0, v(0)], [x0 + pitch * 0.25, v(0.35)], [x0 + pitch * 0.45, v(0.7)], [x0 + pitch * 0.85, v(0.88)]], 24);
      // Short shoulder groove, half a pitch on.
      const xs = x0 + pitch * 0.5;
      groove(g, [[xs, v(0.04)], [xs + pitch * 0.12, v(0.24)], [xs + pitch * 0.22, v(0.4)], [xs + pitch * 0.36, v(0.5)]], 15);
    }
  }
  // Moulding rings near the rims, and the rim protector line.
  g.fillStyle = c.ring;
  for (const vr of [0.035, 0.07, 1 - 0.035, 1 - 0.07]) g.fillRect(0, y(vr) - 2, W, 4);
  // Sidewall lettering, twice round on each side, in the middle of the sidewall (raised).
  g.fillStyle = c.text;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = ['SUPERSPORT  RACE', t.size];
  for (const [vMid, flip] of [
    [0.115, false],
    [1 - 0.115, true],
  ] as [number, boolean][]) {
    for (let k = 0; k < 2; k++) {
      const x = W * (0.25 + k * 0.5);
      g.save();
      g.translate(x, y(vMid));
      if (flip) g.rotate(Math.PI);
      g.font = '800 40px system-ui, sans-serif';
      g.fillText(lines[0], -W * 0.08, 0);
      g.font = '700 26px system-ui, sans-serif';
      g.fillText(lines[1], W * 0.11, 2);
      g.restore();
    }
  }
  if (mode === 'colour') noise(g, 8, 5);
}

/**
 * The normal map of a relief drawn on a canvas (white high): the slopes of the blurred relief, wrapping round
 * the tyre. Tangent space: x round the tyre (u), y across it (v, up the texture).
 */
function normalMap(height: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const gb = ctx()[1];
  gb.filter = 'blur(1.4px)';
  // Blurred with the ends wrapped, so the seam has no edge.
  gb.drawImage(height, -W, 0);
  gb.drawImage(height, 0, 0);
  gb.drawImage(height, W, 0);
  const src = gb.getImageData(0, 0, W, H).data;
  // Fine rubber grain on top, so the flat rubber is not glassy.
  let s = 11;
  const h = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    h[i] = src[i * 4] / 255 + (s / 4294967296 - 0.5) * 0.012;
  }
  const [out, go] = ctx();
  const img = go.createImageData(W, H);
  const d = img.data;
  for (let yy = 0; yy < H; yy++) {
    const up = Math.max(0, yy - 1);
    const dn = Math.min(H - 1, yy + 1);
    for (let x = 0; x < W; x++) {
      const l = (x + W - 1) % W;
      const r = (x + 1) % W;
      // Canvas rows run down while v runs up: the v slope is the row slope reversed.
      const nx = -(h[yy * W + r] - h[yy * W + l]) * 0.5 * strength;
      const ny = (h[dn * W + x] - h[up * W + x]) * 0.5 * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (yy * W + x) * 4;
      d[i] = (nx / len) * 127.5 + 127.5;
      d[i + 1] = (ny / len) * 127.5 + 127.5;
      d[i + 2] = (1 / len) * 127.5 + 127.5;
      d[i + 3] = 255;
    }
  }
  go.putImageData(img, 0, 0);
  return out;
}

interface Maps {
  color: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
}
const cache = new Map<TyreSpec, Maps>();
function maps(t: TyreSpec, treadV: [number, number]): Maps | null {
  if (typeof document === 'undefined') return null;
  let m = cache.get(t);
  if (!m) {
    const tex = (cv: HTMLCanvasElement, colour = false): THREE.Texture => {
      const x = new THREE.CanvasTexture(cv);
      if (colour) x.colorSpace = THREE.SRGBColorSpace;
      x.wrapS = THREE.RepeatWrapping;
      x.anisotropy = 8;
      return x;
    };
    const canvas = (mode: Mode): HTMLCanvasElement => {
      const [cv, g] = ctx();
      draw(g, t, treadV, mode);
      return cv;
    };
    m = { color: tex(canvas('colour'), true), normal: tex(normalMap(canvas('height'), 10)), rough: tex(canvas('rough')) };
    cache.set(t, m);
  }
  return m;
}

/**
 * The tyre's solid ring: the profile lathed round, and the inside (where the tyre sits on the rim) closed
 * from bead to bead, so no view looks into a hollow shell.
 */
function ring(t: TyreSpec, pts: THREE.Vector2[]): THREE.BufferGeometry {
  // A lathe's faces look outwards when its profile runs from −y to +y on the outside (z here, before the
  // turn onto the axle): the profile is laid out the other way, so it is walked backwards. The other order
  // turned the tyre inside out – from outside you looked through the near wall at the inside of the far one.
  const outer = new THREE.LatheGeometry([...pts].reverse(), SEG);
  // The base, from the second bead back to the first, just inside the rim seat, facing the axle.
  const r = t.bead - 3;
  const inner = new THREE.LatheGeometry(
    [new THREE.Vector2(t.bead, t.rimHalf), new THREE.Vector2(r, t.rimHalf), new THREE.Vector2(r, -t.rimHalf), new THREE.Vector2(t.bead, -t.rimHalf)],
    SEG,
  );
  // Plain rubber there: the texture's first row (the bead edge).
  const uv = inner.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0.005);
  return mergeGeometries([outer, inner])!;
}

/** One tyre in the axle frame. */
export function tyre(k: MaterialKit, t: TyreSpec): THREE.Mesh {
  const { pts, treadV } = profile(t);
  // Lathe round y, then y → z (the axle).
  const geo = ring(t, pts).rotateX(Math.PI / 2).scale(S, S, S);
  geo.userData.smooth = true;
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const m = ghost ? null : maps(t, treadV);
  const material =
    ghost ??
    new THREE.MeshPhysicalMaterial({
      name: 'rubber_tyre',
      color: '#ffffff',
      map: m?.color ?? null,
      normalMap: m?.normal ?? null,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: m?.rough ?? null,
      roughness: 1,
      metalness: 0,
      sheen: 0.25,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#3a3c40'),
    });
  if (!m && !ghost) (material as THREE.MeshPhysicalMaterial).color.set('#161617');
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'tyre';
  return mesh;
}

/** Swaps the model's tyre in a wheel part (built by bikePart, centred on its axle) for this one. */
export function fitTyre(wheel: THREE.Object3D, k: MaterialKit, t: TyreSpec): void {
  const old = wheel.children.find((o) => /:rubber_tyre$/.test(o.name));
  if (old) wheel.remove(old);
  wheel.add(tyre(k, t));
}
