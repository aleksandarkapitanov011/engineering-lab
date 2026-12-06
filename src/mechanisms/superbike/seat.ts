/**
 * Rider's seat: the model's seat shape, upholstered. A perforated Alcantara insert down the middle (grip
 * for the rider), smooth leather-look bolsters at the sides, a piped seam round the insert with a double
 * row of stitches, and a faint grain everywhere. Drawn on canvases laid over the seat from above (the
 * seat is a shallow shell, so a top view covers it), as colour, bump and roughness maps.
 */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { bikePart } from './glb';
import { S } from './params';

/** The seat from above (mm, the model's): length along x, width along z. */
const BOX = { x0: 184, x1: 580, z0: -123, z1: 128 };
const W = 1024;
const H = Math.round((W * (BOX.z1 - BOX.z0)) / (BOX.x1 - BOX.x0));
const px = (x: number): number => ((x - BOX.x0) / (BOX.x1 - BOX.x0)) * W;
const pz = (z: number): number => ((z - BOX.z0) / (BOX.z1 - BOX.z0)) * H;
const mm = W / (BOX.x1 - BOX.x0);

/** The insert's outline: wide where the rider sits, narrowing to the tank. */
function insert(g: CanvasRenderingContext2D, grow = 0): void {
  const pts: [number, number][] = [
    [226, -68],
    [380, -78],
    [495, -60],
    [566, -34],
    [566, 34],
    [495, 60],
    [380, 78],
    [226, 68],
  ];
  g.beginPath();
  const p = pts.map(([x, z]) => [px(x), pz(z + Math.sign(z) * grow)] as [number, number]);
  g.moveTo((p[0][0] + p[7][0]) / 2, (p[0][1] + p[7][1]) / 2);
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.closePath();
}

/** Seeded noise so that every build looks the same. */
function noise(g: CanvasRenderingContext2D, amount: number, seed: number): void {
  const img = g.getImageData(0, 0, W, H);
  let s = seed;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const n = ((s / 4294967296) - 0.5) * amount;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function stitches(g: CanvasRenderingContext2D, grow: number, color: string, width: number): void {
  g.save();
  g.setLineDash([3.2 * mm, 2 * mm]);
  g.strokeStyle = color;
  g.lineWidth = width;
  insert(g, grow);
  g.stroke();
  g.restore();
}

function perforations(g: CanvasRenderingContext2D, color: string): void {
  g.save();
  insert(g, -6);
  g.clip();
  g.fillStyle = color;
  const step = 6 * mm;
  for (let row = 0, y = 0; y < H; row++, y += step * 0.866) {
    for (let x = (row % 2) * (step / 2); x < W; x += step) {
      g.beginPath();
      g.arc(x, y, 0.75 * mm, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')!];
}

/** Colour: dark leather, a slightly lighter suede insert, grey stitching. */
function colourMap(): HTMLCanvasElement {
  const [c, g] = canvas();
  g.fillStyle = '#18191c';
  g.fillRect(0, 0, W, H);
  insert(g);
  g.fillStyle = '#26272b';
  g.fill();
  perforations(g, '#0b0b0c');
  // Piping round the insert, and the double row of stitches either side of it.
  g.strokeStyle = '#0e0f11';
  g.lineWidth = 2.6 * mm;
  insert(g);
  g.stroke();
  stitches(g, 4, '#7c828a', 0.9 * mm);
  stitches(g, -4, '#7c828a', 0.9 * mm);
  noise(g, 10, 7);
  return c;
}

/** Bump: the seam sunk in, the stitches and the insert's cushion standing up, the holes down. */
function bumpMap(): HTMLCanvasElement {
  const [c, g] = canvas();
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, W, H);
  insert(g);
  g.fillStyle = '#8c8c8c';
  g.fill();
  perforations(g, '#3c3c3c');
  g.strokeStyle = '#2a2a2a';
  g.lineWidth = 2.2 * mm;
  insert(g);
  g.stroke();
  stitches(g, 4, '#b4b4b4', 0.9 * mm);
  stitches(g, -4, '#b4b4b4', 0.9 * mm);
  noise(g, 26, 11);
  return c;
}

/** Roughness (green): suede dull, leather with a soft sheen. */
function roughnessMap(): HTMLCanvasElement {
  const [c, g] = canvas();
  g.fillStyle = 'rgb(0,150,0)';
  g.fillRect(0, 0, W, H);
  insert(g);
  g.fillStyle = 'rgb(0,236,0)';
  g.fill();
  return c;
}

let maps: { color: THREE.Texture; bump: THREE.Texture; rough: THREE.Texture } | null = null;
function seatMaps(): typeof maps {
  if (typeof document === 'undefined') return null;
  if (!maps) {
    const tex = (cv: HTMLCanvasElement, srgb: boolean): THREE.Texture => {
      const t = new THREE.CanvasTexture(cv);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    maps = { color: tex(colourMap(), true), bump: tex(bumpMap(), false), rough: tex(roughnessMap(), false) };
  }
  return maps;
}

/** UVs from above: u along the seat, v across it. */
function topUv(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.clone();
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) / S - BOX.x0) / (BOX.x1 - BOX.x0);
    uv[i * 2 + 1] = 1 - (pos.getZ(i) / S - BOX.z0) / (BOX.z1 - BOX.z0);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.userData.smooth = true;
  return g;
}

/** The seat part: the model's base and cushion, the cushion upholstered. */
export function seatPart(ctx: PartBuildContext): THREE.Group {
  const g = bikePart('seat', ctx);
  if (ctx.materials.steel() !== ctx.materials.steel()) upholster(g);
  return g;
}

/** Covers the cushion of a seat built from the model (its mesh 'seat:hard_plastic_black'); the base stays plain. */
export function upholster(seat: THREE.Object3D): void {
  const m = seatMaps();
  if (!m) return;
  for (const o of seat.children) {
    const mesh = o as THREE.Mesh;
    if (mesh.name !== 'seat:hard_plastic_black') continue;
    mesh.geometry = topUv(mesh.geometry);
    mesh.material = new THREE.MeshPhysicalMaterial({
      name: 'seat',
      color: '#ffffff',
      map: m.color,
      bumpMap: m.bump,
      bumpScale: 1.2,
      roughness: 1,
      roughnessMap: m.rough,
      metalness: 0,
      sheen: 0.6,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color('#5a5d63'),
    });
  }
}
