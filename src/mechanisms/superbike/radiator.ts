/**
 * The cooling pack in place of the model's two plain blocks: the main radiator, tilted back under the nose, and
 * below it the smaller lower radiator in front of the engine. Each is a core of flat aluminium tubes with fine
 * folded fins between them (a canvas drawing, given relief by a normal map), black header plates top and bottom
 * and polished aluminium side tanks and header plates; in front of each, a stone guard of fine stainless wire
 * mesh in a polished frame, bolted on at its corners. The main one has its filler cap and two blue silicone
 * hoses on the left tank, and behind it the two electric fans in their shrouds; the lower one has its two
 * banjo fittings.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { aluminium, plastic, rubber } from './look';
import { hoseAlong, mergeAll } from './rearBrake';

/** A core's place: the middle of its bottom and top edges (x, y), its thickness and its half width (bottom, top). */
export interface Pack {
  bottom: THREE.Vector2;
  top: THREE.Vector2;
  thick: number;
  half: [number, number];
  tank: number;
}

/**
 * Main radiator: from just above the lower one up under the nose, leaning back as the model's. Its width is
 * the air duct's: the fairing's black inner panels close in to ±118 mm at the bottom and ±112 mm half way up
 * (they used to run through both tanks), the foot stays above the side panels' lower edges, which turn in
 * under it, and the top under the nose's inner panel.
 */
export const MAIN: Pack = { bottom: new THREE.Vector2(1091, 384), top: new THREE.Vector2(1156, 642), thick: 30, half: [89, 94], tank: 17 };
/** Lower radiator, upright in front of the engine, between the duct's walls (±57 mm near its foot, closing in below). */
export const LOWER: Pack = { bottom: new THREE.Vector2(1049, 204), top: new THREE.Vector2(1052, 340), thick: 34, half: [40, 52], tank: 11 };

/** The pack's frame: `up` along it, `fwd` out of its front face, and its height. */
export function frame(p: Pack): { up: THREE.Vector2; fwd: THREE.Vector2; h: number } {
  const d = p.top.clone().sub(p.bottom);
  const h = d.length();
  const up = d.normalize();
  return { up, fwd: new THREE.Vector2(up.y, -up.x), h };
}

/**
 * A slab across the pack: `a0..a1` through its thickness (0 = mid, + forward), `t0..t1` up it (0 bottom, 1 top,
 * may go past), between the z of `zIn(t)` and `zOut(t)`. A box bent onto the pack, UVs in mm / 40 laid flat on
 * each face (so the core drawing keeps its size everywhere).
 */
function slab(p: Pack, a0: number, a1: number, t0: number, t1: number, zIn: (t: number) => number, zOut: (t: number) => number): THREE.BufferGeometry {
  const { up, fwd, h } = frame(p);
  const g = new THREE.BoxGeometry(1, 1, 1);
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) < 0 ? a0 : a1;
    const t = pos.getY(i) < 0 ? t0 : t1;
    const z = pos.getZ(i) < 0 ? zIn(t) : zOut(t);
    const along = t * h;
    const x = p.bottom.x + fwd.x * a + up.x * along;
    const y = p.bottom.y + fwd.y * a + up.y * along;
    pos.setXYZ(i, x, y, z);
    // Flat mapping by the face's direction (the box's own normals, before the bend).
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    if (nx > 0.5) uv.setXY(i, z / 40, along / 40);
    else if (ny > 0.5) uv.setXY(i, z / 40, a / 40);
    else uv.setXY(i, a / 40, along / 40);
  }
  g.computeVertexNormals();
  return g;
}

/** Half width of a pack's core at t (straight sides from bottom to top). */
const halfAt = (p: Pack) => (t: number): number => p.half[0] + (p.half[1] - p.half[0]) * t;

/** A point on the pack: thickness offset a, height t, across z. */
function at(p: Pack, a: number, t: number, z: number): THREE.Vector3 {
  const { up, fwd, h } = frame(p);
  return new THREE.Vector3(p.bottom.x + fwd.x * a + up.x * t * h, p.bottom.y + fwd.y * a + up.y * t * h, z);
}

/** A cylinder of radius r from `from` along `dir` for `len`. */
function rod(r: number, len: number, from: THREE.Vector3, dir: THREE.Vector3, seg = 20): THREE.BufferGeometry {
  const d = dir.clone().normalize();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
  const c = from.clone().addScaledVector(d, len / 2);
  g.translate(c.x, c.y, c.z);
  return g;
}

const TILE = 256; // px for 40 mm

/**
 * The core's face, one 40 mm tile: four flat tubes across (10 mm pitch, 2 mm tall, bright aluminium) and
 * between them the folded fins, thin and close (≈ 1.5 mm), dark with lit crests. 'height' is the relief.
 */
function coreTile(mode: 'colour' | 'height'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d')!;
  const mm = TILE / 40;
  g.fillStyle = mode === 'colour' ? '#24272c' : '#000000';
  g.fillRect(0, 0, TILE, TILE);
  // Fins: a zig-zag of thin sheet between each pair of tubes.
  const finPitch = 1.6 * mm;
  for (let k = 0; k < 4; k++) {
    const y0 = k * 10 * mm + 2 * mm;
    const y1 = (k + 1) * 10 * mm;
    for (let x = 0; x < TILE + finPitch; x += finPitch) {
      const grad = g.createLinearGradient(x, 0, x + finPitch, 0);
      if (mode === 'colour') {
        grad.addColorStop(0, '#5d636b');
        grad.addColorStop(0.45, '#c3c8ce');
        grad.addColorStop(0.55, '#8a9099');
        grad.addColorStop(1, '#3c4148');
      } else {
        grad.addColorStop(0, '#303030');
        grad.addColorStop(0.5, '#9a9a9a');
        grad.addColorStop(1, '#303030');
      }
      g.fillStyle = grad;
      g.fillRect(x, y0, finPitch * 0.62, y1 - y0);
    }
    // The louvres cut in the fins: a darker line halfway.
    g.fillStyle = mode === 'colour' ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.6)';
    g.fillRect(0, (y0 + y1) / 2 - 0.4 * mm, TILE, 0.8 * mm);
  }
  // Tubes on top of the fins.
  for (let k = 0; k < 4; k++) {
    const y = k * 10 * mm;
    const grad = g.createLinearGradient(0, y, 0, y + 2 * mm);
    if (mode === 'colour') {
      grad.addColorStop(0, '#a3a9b0');
      grad.addColorStop(0.4, '#eef1f4');
      grad.addColorStop(1, '#7d848c');
    } else {
      grad.addColorStop(0, '#d0d0d0');
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(1, '#d0d0d0');
    }
    g.fillStyle = grad;
    g.fillRect(0, y, TILE, 2 * mm);
  }
  return c;
}

/** Normal map of a tile's relief (white high), wrapping both ways. */
function normals(height: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const n = TILE;
  const src = height.getContext('2d')!.getImageData(0, 0, n, n).data;
  const h = (x: number, y: number): number => src[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = -(h(x + 1, y) - h(x - 1, y)) * 0.5 * strength;
      const ny = (h(x, y + 1) - h(x, y - 1)) * 0.5 * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * n + x) * 4;
      img.data[i] = (nx / len) * 127.5 + 127.5;
      img.data[i + 1] = (ny / len) * 127.5 + 127.5;
      img.data[i + 2] = (1 / len) * 127.5 + 127.5;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * The stone guard's woven wire, one 40 mm tile: 1 mm wires at a 4 mm pitch both ways, over and under each
 * other; 'alpha' is the wire (white) against the holes (black).
 */
function meshTile(mode: 'colour' | 'alpha'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d')!;
  const mm = TILE / 40;
  g.fillStyle = '#000000';
  g.fillRect(0, 0, TILE, TILE);
  const pitch = 4 * mm;
  const w = 1.05 * mm;
  for (let dir = 0; dir < 2; dir++) {
    for (let i = 0; i < 10; i++) {
      const p0 = i * pitch + pitch / 2 - w / 2;
      for (let j = 0; j < 10; j++) {
        // Over, then under: the wire is lit where it crosses on top.
        const over = (i + j + dir) % 2 === 0;
        const q0 = j * pitch;
        if (mode === 'alpha') g.fillStyle = '#ffffff';
        else {
          const gr = dir ? g.createLinearGradient(p0, 0, p0 + w, 0) : g.createLinearGradient(0, p0, 0, p0 + w);
          gr.addColorStop(0, over ? '#8d949c' : '#5f656d');
          gr.addColorStop(0.5, over ? '#f4f6f8' : '#a9afb6');
          gr.addColorStop(1, over ? '#7a8189' : '#4d535a');
          g.fillStyle = gr;
        }
        if (dir) g.fillRect(p0, q0, w, pitch);
        else g.fillRect(q0, p0, pitch, w);
      }
    }
  }
  return c;
}

let guardMaps: { color: THREE.Texture; alpha: THREE.Texture } | null = null;
function meshMaps(): { color: THREE.Texture; alpha: THREE.Texture } | null {
  if (typeof document === 'undefined') return null;
  if (!guardMaps) {
    const tex = (c: HTMLCanvasElement, colour: boolean): THREE.Texture => {
      const t = new THREE.CanvasTexture(c);
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
    guardMaps = { color: tex(meshTile('colour'), true), alpha: tex(meshTile('alpha'), false) };
  }
  return guardMaps;
}

let maps: { color: THREE.Texture; normal: THREE.Texture } | null = null;
function coreMaps(): { color: THREE.Texture; normal: THREE.Texture } | null {
  if (typeof document === 'undefined') return null;
  if (!maps) {
    const tex = (c: HTMLCanvasElement, colour: boolean): THREE.Texture => {
      const t = new THREE.CanvasTexture(c);
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
    maps = { color: tex(coreTile('colour'), true), normal: tex(normals(coreTile('height'), 4), false) };
  }
  return maps;
}

/** A fan in its shroud behind the main radiator: centre `c`, facing along `axis`. */
function fan(c: THREE.Vector3, axis: THREE.Vector3, r: number): THREE.BufferGeometry[] {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
  const place = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.applyQuaternion(q).translate(c.x, c.y, c.z);
  const out: THREE.BufferGeometry[] = [];
  // Shroud: a short ring with a lip, and the three-arm motor mount.
  out.push(
    place(
      new THREE.LatheGeometry(
        [
          [r + 6, -2],
          [r + 6, 18],
          [r + 2, 20],
          [r + 2, 0],
          [r + 6, -2],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        40,
      ),
    ),
  );
  // Motor and hub.
  out.push(place(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 22, 24).translate(0, 9, 0)));
  // Blades: seven, swept and pitched.
  for (let i = 0; i < 7; i++) {
    const b = new THREE.BoxGeometry(r * 0.66, 1.6, r * 0.34);
    b.translate(r * 0.3 + r * 0.33, 0, 0);
    b.rotateX(0.45);
    b.rotateY((i / 7) * Math.PI * 2);
    b.translate(0, 6, 0);
    out.push(place(b));
  }
  // Mount arms across the shroud.
  for (let i = 0; i < 3; i++) {
    const a = new THREE.BoxGeometry(r + 4, 3, 5).translate((r + 4) / 2, 18, 0).rotateY((i / 3) * Math.PI * 2 + 0.3);
    out.push(place(a));
  }
  return out;
}

export function radiatorPack(k: MaterialKit): THREE.Group {
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const m = ghost ? null : coreMaps();
  const core =
    ghost ??
    new THREE.MeshStandardMaterial({
      name: 'radiator_core',
      color: '#ffffff',
      map: m?.color ?? null,
      normalMap: m?.normal ?? null,
      metalness: 0.8,
      roughness: 0.34,
    });
  if (!m && !ghost) (core as THREE.MeshStandardMaterial).color.set('#2a2d31');
  const tank = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_tank', color: '#c9ced4', metalness: 1, roughness: 0.22 });
  const black = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_black', color: '#111214', metalness: 0.3, roughness: 0.55 });
  const header = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_header', color: '#b7bdc4', metalness: 1, roughness: 0.3 });
  const polished = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_guard_frame', color: '#e2e6ea', metalness: 1, roughness: 0.14 });
  const gm = ghost ? null : meshMaps();
  const wire =
    ghost ??
    new THREE.MeshStandardMaterial({
      name: 'radiator_guard_mesh',
      color: gm ? '#ffffff' : '#9aa1a8',
      map: gm?.color ?? null,
      alphaMap: gm?.alpha ?? null,
      transparent: true,
      opacity: gm ? 1 : 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
      metalness: 0.9,
      roughness: 0.3,
    });
  const silicone = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_hose', color: '#1f4fd0', metalness: 0, roughness: 0.55 });
  const plastic = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_fan', color: '#16171a', metalness: 0, roughness: 0.7 });
  const brass = ghost ?? new THREE.MeshStandardMaterial({ name: 'radiator_fitting', color: '#c9cdd2', metalness: 1, roughness: 0.25 });

  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  for (const p of [MAIN, LOWER]) {
    const hw = halfAt(p);
    const a = p.thick / 2;
    // Core.
    parts.push([slab(p, -a, a, 0, 1, (t) => -hw(t), hw), core]);
    // Header plates top and bottom (a little proud of the core), across the full width with the tanks.
    const pl = 5 / frame(p).h;
    parts.push([slab(p, -a - 1, a + 1, -pl, 0, (t) => -hw(t) - p.tank, (t) => hw(t) + p.tank), header]);
    parts.push([slab(p, -a - 1, a + 1, 1, 1 + pl, (t) => -hw(t) - p.tank, (t) => hw(t) + p.tank), header]);
    // Side tanks: a little thicker than the core, slightly tapered at the ends.
    for (const s of [-1, 1]) {
      const zIn = (t: number): number => s * hw(t);
      const zOut = (t: number): number => s * (hw(t) + p.tank);
      parts.push([slab(p, -a - 3, a + 3, 0, 1, s < 0 ? zOut : zIn, s < 0 ? zIn : zOut), tank]);
    }
    // Stone guard: wire mesh just in front of the core and the tanks, in a polished frame bolted at the corners.
    const edge = 12;
    const fr = edge / frame(p).h;
    const outer = (t: number): number => hw(t) + p.tank + 2;
    parts.push([slab(p, a + 6, a + 6.6, 0, 1, (t) => -outer(t), outer), wire]);
    parts.push([slab(p, a + 5, a + 9, -pl, fr, (t) => -outer(t), outer), polished]);
    parts.push([slab(p, a + 5, a + 9, 1 - fr, 1 + pl, (t) => -outer(t), outer), polished]);
    for (const s of [-1, 1]) {
      const zIn = (t: number): number => s * (outer(t) - edge);
      const zOut = (t: number): number => s * outer(t);
      parts.push([slab(p, a + 5, a + 9, fr, 1 - fr, s < 0 ? zOut : zIn, s < 0 ? zIn : zOut), polished]);
    }
    const { fwd } = frame(p);
    const out = new THREE.Vector3(fwd.x, fwd.y, 0);
    for (const t of [fr / 2, 1 - fr / 2])
      for (const s of [-1, 1]) parts.push([rod(4, 3, at(p, a + 9, t, s * (outer(t) - edge / 2)), out, 6), black]);
  }
  // Main radiator: filler neck and cap on the right tank's top, hose stubs out of the back of the left tank.
  {
    const p = MAIN;
    const { up, fwd } = frame(p);
    const back = new THREE.Vector3(-fwd.x, -fwd.y, 0);
    const upV = new THREE.Vector3(up.x, up.y, 0);
    const right = p.half[1] + p.tank / 2;
    parts.push([rod(7, 10, at(p, 0, 1, right), upV), tank]);
    parts.push([rod(13, 6, at(p, 0, 1, right).addScaledVector(upV, 10), upV, 28), black]);
    for (const t of [0.12, 0.9]) {
      const z = -(halfAt(p)(t) + p.tank / 2);
      // Aluminium stub, then the blue silicone hose over it with its clip.
      parts.push([rod(10, 14, at(p, -p.thick / 2 - 3, t, z), back), tank]);
      parts.push([rod(12.5, 26, at(p, -p.thick / 2 - 3, t, z).addScaledVector(back, 10), back), silicone]);
      parts.push([rod(13.6, 5, at(p, -p.thick / 2 - 3, t, z).addScaledVector(back, 14), back), brass]); // hose clip
    }
    // The two fans behind the core.
    for (const z of [-50, 50]) {
      const c = at(p, -p.thick / 2 - 22, 0.3, z); // low down: the front cylinder heads sit behind the upper half
      for (const g of fan(c, new THREE.Vector3(fwd.x, fwd.y, 0), 42)) parts.push([g, plastic]);
    }
  }
  // Lower radiator: banjo fittings on the back of each tank.
  {
    const p = LOWER;
    const { fwd } = frame(p);
    const back = new THREE.Vector3(-fwd.x, -fwd.y, 0);
    for (const [s, t] of [
      [-1, 0.8],
      [1, 0.2],
    ]) {
      const z = s * (halfAt(p)(t) + p.tank / 2);
      const base = at(p, -p.thick / 2 - 3, t, z);
      parts.push([rod(9, 12, base, back, 6), brass]);
      parts.push([rod(6, 22, base.clone().addScaledVector(back, 12), back), brass]);
    }
  }

  const g = new THREE.Group();
  g.name = 'radiator-pack';
  for (const [geo, mat] of parts) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `radiator-pack:${mat.name}`;
    g.add(mesh);
  }
  g.scale.setScalar(S);
  return g;
}

/**
 * The water outlet in the vee of the engine (the thermostat housing), where the model's two hoses from the
 * radiator end side by side, facing the middle of the bike: an aluminium block whose foot follows the floor of
 * the vee (the model's crankcase there, measured: it dips to 588.8 mm at x 823.5, steeply up to the rear bank and gently to the front one),
 * its face 0.5 mm off the hoses' ends. The upper hose goes on a spigot under a clamp; the thermostat's cover
 * on top with two screws, the temperature sender in the far face with its plug.
 */
const VEE_FLOOR: [number, number][] = [
  [804, 609.3],
  [812, 599.5],
  [823.5, 588.8],
  [838, 593.5],
  [854, 598.9],
];
const OUTLET = { x: [808, 850], top: 640, z: [-59.5, -36], hose: new THREE.Vector3(836, 626, 0), hoseR: 11 };

function veeFloor(x: number): number {
  for (let i = 1; i < VEE_FLOOR.length; i++) {
    const [x0, y0] = VEE_FLOOR[i - 1];
    const [x1, y1] = VEE_FLOOR[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return VEE_FLOOR[VEE_FLOOR.length - 1][1];
}

export function waterOutlet(k: MaterialKit): THREE.Group {
  const [x0, x1] = OUTLET.x;
  const [z0, z1] = OUTLET.z;
  const top = OUTLET.top;
  const s = new THREE.Shape();
  s.moveTo(x0, veeFloor(x0) + 0.6);
  for (let x = x0 + 2; x < x1; x += 2) s.lineTo(x, veeFloor(x) + 0.6);
  s.lineTo(x1, veeFloor(x1) + 0.6);
  s.lineTo(x1, top - 4);
  s.quadraticCurveTo(x1, top, x1 - 4, top);
  s.lineTo(x0 + 4, top);
  s.quadraticCurveTo(x0, top, x0, top - 4);
  s.closePath();
  const body: THREE.BufferGeometry[] = [new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, z0)];
  const zMid = (z0 + z1) / 2;
  const cover = new THREE.Vector3(828, top, zMid);
  const up = new THREE.Vector3(0, 1, 0);
  body.push(rod(12, 7, cover.clone().setY(top - 1), up, 28));
  const back = new THREE.Vector3(0, 0, -1);
  const h = OUTLET.hose.clone().setZ(z0);
  const spigot = [rod(8, 12.5, h.clone().setZ(z0 + 0.5), back, 24)];
  const clamp = [rod(OUTLET.hoseR + 1.4, 4, h.clone().setZ(z0 - 4.5), back, 32)];
  const screws = [-1, 1].map((e) => rod(2.6, 3, cover.clone().add(new THREE.Vector3(e * 12.5, 0, 0)).setY(top - 0.5), up, 6));
  // Temperature sender: hex and body out of the far face, its plug on the end.
  const out = new THREE.Vector3(0, 0, 1);
  const sender = new THREE.Vector3(822, 622, z1);
  const metal = [rod(6.5, 4, sender.clone().setZ(z1 - 0.5), out, 6), rod(4.5, 6, sender.clone().setZ(z1 + 3.5), out, 16)];
  const plug = [rod(6, 9, sender.clone().setZ(z1 + 9.5), out, 18)];

  const alu = aluminium(k);
  const steel = k.darkSteel();
  const black = plastic(k);
  const g = new THREE.Group();
  g.name = 'water-outlet';
  g.scale.setScalar(S);
  const add = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `water-outlet:${name}`;
    g.add(m);
  };
  add('body', [...body, ...spigot], alu);
  add('steel', [...clamp, ...screws, ...metal], steel);
  add('plug', plug, black);
  return g;
}


/**
 * The coolant overflow bottle: as the coolant warms and swells, the radiator cap lets the surplus out through
 * a thin hose from a nipple on its filler neck into this bottle, and draws it back as it cools. A translucent
 * bottle with MIN and MAX marks on its outer face, so the level can be read through the fairing's opening,
 * hung on a bracket from the side of the main radiator's right tank, in the pocket behind it under the fairing
 * (measured clear: the frame from x 1108, the fairing from z 168, the radiator's tank at z 108).
 */
const BOTTLE = { x: [1056, 1100], y: [488, 546], z: [124, 166], level: 0.62 };

function milky(k: MaterialKit): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // tests: one material for all
  return new THREE.MeshPhysicalMaterial({ name: 'overflow_bottle', color: '#ece9df', metalness: 0, roughness: 0.38, transparent: true, opacity: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 });
}

function coolant(k: MaterialKit): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a;
  return new THREE.MeshStandardMaterial({ name: 'coolant', color: '#e0457b', metalness: 0, roughness: 0.2, transparent: true, opacity: 0.85 });
}

/** A box with rounded edges (radius b) over x0..x1, y0..y1, z0..z1. */
function roundedBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, b: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const [a0, a1, c0, c1] = [x0 + b, x1 - b, y0 + b, y1 - b];
  const r = Math.min(4, (a1 - a0) / 2, (c1 - c0) / 2);
  s.moveTo(a0 + r, c0);
  s.lineTo(a1 - r, c0);
  s.quadraticCurveTo(a1, c0, a1, c0 + r);
  s.lineTo(a1, c1 - r);
  s.quadraticCurveTo(a1, c1, a1 - r, c1);
  s.lineTo(a0 + r, c1);
  s.quadraticCurveTo(a0, c1, a0, c1 - r);
  s.lineTo(a0, c0 + r);
  s.quadraticCurveTo(a0, c0, a0 + r, c0);
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, z0 + b);
}

export function overflowBottle(k: MaterialKit): THREE.Group {
  const [x0, x1] = BOTTLE.x;
  const [y0, y1] = BOTTLE.y;
  const [z0, z1] = BOTTLE.z;
  const up = new THREE.Vector3(0, 1, 0);
  const out = new THREE.Vector3(0, 0, 1);
  const body = roundedBox(x0, x1, y0, y1, z0, z1, 3);
  const level = y0 + (y1 - y0) * BOTTLE.level;
  const fluid = roundedBox(x0 + 1.5, x1 - 1.5, y0 + 1.5, level, z0 + 1.5, z1 - 1.5, 2);
  // MIN and MAX: two raised lines on the outer face, near its front edge.
  const marks = [y0 + 12, y0 + (y1 - y0) * 0.78].map((y) => new THREE.BoxGeometry(14, 1.2, 1).translate(x1 - 16, y, z1 + 0.3));
  // The screw cap on top, the hose's nipple out of it.
  const cap = new THREE.Vector3(x0 + 15, y1 - 1, (z0 + z1) / 2);
  const capG = [rod(8, 8, cap, up, 24)];
  // (each nipple has a collar at its root that the hose's end is pushed onto)
  const nipple = [rod(2.6, 9, cap.clone().setY(y1 + 6.5), up, 12), rod(4.2, 2.5, cap.clone().setY(y1 + 6.5), up, 16)];
  // The neck's nipple: out of the side of the radiator's filler neck, half way up it.
  const { up: u2 } = frame(MAIN);
  const neckUp = new THREE.Vector3(u2.x, u2.y, 0);
  const neck = at(MAIN, 0, 1, MAIN.half[1] + MAIN.tank / 2).addScaledVector(neckUp, 5);
  nipple.push(rod(2.6, 12, neck.clone().setZ(neck.z + 5), out, 12), rod(4.2, 3, neck.clone().setZ(neck.z + 5), out, 16));
  const hose = hoseAlong(
    [
      neck.clone().setZ(neck.z + 7.6),
      neck.clone().setZ(neck.z + 21),
      new THREE.Vector3(neck.x - 9, neck.y - 10, neck.z + 27),
      new THREE.Vector3(1124, 604, 136),
      new THREE.Vector3(1100, 575, 142),
      cap.clone().setY(y1 + 24),
      cap.clone().setY(y1 + 8.6),
    ],
    3.6,
    [false, false],
  );
  // The bracket: a strip from the bottle's inner face to the radiator tank's side.
  const bracket = [new THREE.BoxGeometry(14, 12, 18.5).translate(x1 + 1, y0 + 6, 108 + 9.25 - 0.5)];
  const g = new THREE.Group();
  g.name = 'overflow-bottle';
  g.scale.setScalar(S);
  const add = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `overflow-bottle:${name}`;
    g.add(m);
  };
  add('body', [body, ...marks], milky(k));
  add('coolant', [fluid], coolant(k));
  add('cap', [...capG, ...bracket], plastic(k));
  add('nipples', nipple, aluminium(k));
  add('hose', [hose.tube], rubber(k));
  return g;
}
