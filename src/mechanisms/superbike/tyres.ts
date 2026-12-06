/**
 * Tyres: sport radials in place of the model's coarse ones. A lathe of a real profile (round crown, sidewalls
 * bulging over the rim, the bead on the rim flange) with enough segments for a smooth silhouette, and on it,
 * drawn on canvases, the tread grooves, a scrubbed band where the tyre runs, the sidewall lettering and the
 * moulding rings: colour, bump and roughness. Built in the axle frame (z across), in mm, shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';

export interface TyreSpec {
  /** Outer radius, section width, the radius and half-width where the bead sits on the rim. */
  ro: number;
  width: number;
  bead: number;
  rimHalf: number;
  /** Size on the sidewall, e.g. "200/60 ZR17", and how many tread blocks round the tyre. */
  size: string;
  pitches: number;
}

export const REAR_TYRE: TyreSpec = { ro: 322, width: 200, bead: 205, rimHalf: 50, size: '200/60 ZR17 M/C 79W', pitches: 9 };
export const FRONT_TYRE: TyreSpec = { ro: 280, width: 114, bead: 192, rimHalf: 36, size: '120/70 ZR17 M/C 58W', pitches: 8 };

const SEG = 160;

/** The profile from one bead over the crown to the other: [radius, z], and where the tread starts/ends (v). */
function profile(t: TyreSpec): { pts: THREE.Vector2[]; treadV: [number, number] } {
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
  return [c, c.getContext('2d')!];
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

/**
 * Canvas rows: v = 0 at one bead, 0.5 on the crown, 1 at the other (row y = (1 − v)·H, the canvas is flipped
 * onto the texture). Columns: round the tyre.
 */
function draw(g: CanvasRenderingContext2D, t: TyreSpec, treadV: [number, number], mode: 'colour' | 'bump' | 'rough'): void {
  const y = (v: number): number => (1 - v) * H;
  const c = {
    colour: { base: '#151517', scrub: '#1d1d20', groove: '#060607', text: '#3a3b3f', ring: '#0f0f11' },
    bump: { base: '#808080', scrub: '#808080', groove: '#1e1e1e', text: '#c8c8c8', ring: '#5a5a5a' },
    rough: { base: 'rgb(0,190,0)', scrub: 'rgb(0,240,0)', groove: 'rgb(0,250,0)', text: 'rgb(0,150,0)', ring: 'rgb(0,170,0)' },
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
  // Tread: sweeping grooves from the shoulders towards the crown, alternating sides (a sport tyre has few).
  g.strokeStyle = c.groove;
  g.lineCap = 'round';
  const pitch = W / t.pitches;
  for (let i = 0; i < t.pitches * 2; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const x0 = (i * pitch) / 2;
    const vEdge = side > 0 ? t1 - 0.03 : t0 + 0.03;
    const vIn = 0.5 + side * 0.06;
    for (const [dx, lw, len] of [
      [0, 9, 1],
      [pitch * 0.16, 6, 0.7],
    ] as [number, number, number][]) {
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x0 + dx, y(vEdge));
      const vEnd = vEdge + (vIn - vEdge) * len;
      g.bezierCurveTo(x0 + dx + pitch * 0.12, y(vEdge + (vEnd - vEdge) * 0.4), x0 + dx + pitch * 0.32, y(vEnd + (vEdge - vEnd) * 0.1), x0 + dx + pitch * 0.42, y(vEnd));
      g.stroke();
    }
  }
  // Moulding rings near the rims, and the rim protector line.
  g.fillStyle = c.ring;
  for (const v of [0.035, 0.07, 1 - 0.035, 1 - 0.07]) g.fillRect(0, y(v) - 2, W, 4);
  // Sidewall lettering, twice round on each side, in the middle of the sidewall.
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
  if (mode !== 'rough') noise(g, mode === 'bump' ? 22 : 8, 5);
}

const cache = new Map<TyreSpec, { color: THREE.Texture; bump: THREE.Texture; rough: THREE.Texture }>();
function maps(t: TyreSpec, treadV: [number, number]): { color: THREE.Texture; bump: THREE.Texture; rough: THREE.Texture } | null {
  if (typeof document === 'undefined') return null;
  let m = cache.get(t);
  if (!m) {
    const make = (mode: 'colour' | 'bump' | 'rough'): THREE.Texture => {
      const [cv, g] = ctx();
      draw(g, t, treadV, mode);
      const tex = new THREE.CanvasTexture(cv);
      if (mode === 'colour') tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    };
    m = { color: make('colour'), bump: make('bump'), rough: make('rough') };
    cache.set(t, m);
  }
  return m;
}

/** One tyre in the axle frame. */
export function tyre(k: MaterialKit, t: TyreSpec): THREE.Mesh {
  const { pts, treadV } = profile(t);
  // Lathe round y, then y → z (the axle).
  const geo = new THREE.LatheGeometry(pts, SEG).rotateX(Math.PI / 2).scale(S, S, S);
  geo.userData.smooth = true;
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const m = ghost ? null : maps(t, treadV);
  const material =
    ghost ??
    new THREE.MeshPhysicalMaterial({
      name: 'rubber_tyre',
      color: '#ffffff',
      map: m?.color ?? null,
      bumpMap: m?.bump ?? null,
      bumpScale: 1.6,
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
