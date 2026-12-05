/**
 * Geometry helpers of the superbike (all in real millimetres; the parts are scaled into the scene):
 * lofted body shells with superelliptic sections, box sections swept along a curve (frame spars, swingarm),
 * tubes (exhaust, subframe), a coil spring, tyre and rim, chain sprockets and a carbon fibre texture.
 */
import * as THREE from 'three';
import { canvasTexture } from '../../three/decals';
import type { MaterialKit } from '../../three/materials';
import { withFinish, type Finish } from '../../three/finish';

export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Grid surface: f(u, v) with u, v in [0, 1]. `closeU` joins the last column to the first. */
export function surface(nu: number, nv: number, f: (u: number, v: number) => THREE.Vector3, closeU = false): THREE.BufferGeometry {
  const cu = closeU ? nu : nu + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i < cu; i++) {
      const p = f(i / nu, j / nv);
      pos.push(p.x, p.y, p.z);
      uv.push(i / nu, j / nv);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * cu + i;
      const b = j * cu + ((i + 1) % cu);
      const c = (j + 1) * cu + i;
      const d = (j + 1) * cu + ((i + 1) % cu);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Signed superellipse power: sign(c)·|c|^(2/n). */
export const se = (c: number, n: number): number => Math.sign(c) * Math.pow(Math.abs(c), 2 / n);

/**
 * One section of a lofted body at station x: centre height yc, half width a, half heights above (bt) and
 * below (bb) the centre, superellipse exponent n (2 = ellipse, larger = boxier). eTop / eBot: heights of the
 * edges of an opening at the top / bottom (the shell stops there).
 */
export interface Sec {
  x: number;
  yc: number;
  a: number;
  bt: number;
  bb: number;
  n: number;
  /** Exponent of the upper half (default n): below 2 the top rises to a ridge along the centre line. */
  nt?: number;
  eTop?: number;
  eBot?: number;
}

type Field = 'yc' | 'a' | 'bt' | 'bb' | 'n' | 'nt' | 'eTop' | 'eBot';

/** Smooth (Hermite, finite-difference slopes) interpolation of the sections at station x. */
export function sectionAt(keys: Sec[], x: number): Required<Sec> {
  const k = keys;
  const xs = k.map((s) => s.x);
  let i = 0;
  while (i < k.length - 2 && x > xs[i + 1]) i++;
  const x0 = xs[i];
  const x1 = xs[i + 1];
  const t = THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1);
  const h = x1 - x0;
  const val = (s: Sec, f: Field): number => (f === 'eTop' ? s.eTop ?? 1e4 : f === 'eBot' ? s.eBot ?? -1e4 : f === 'nt' ? s.nt ?? s.n : s[f]);
  const slope = (j: number, f: Field): number => {
    const a = Math.max(0, j - 1);
    const b = Math.min(k.length - 1, j + 1);
    return (val(k[b], f) - val(k[a], f)) / (xs[b] - xs[a]);
  };
  const out = { x } as Required<Sec>;
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
  const h10 = t ** 3 - 2 * t ** 2 + t;
  const h01 = -2 * t ** 3 + 3 * t ** 2;
  const h11 = t ** 3 - t ** 2;
  for (const f of ['yc', 'a', 'bt', 'bb', 'n', 'nt', 'eTop', 'eBot'] as Field[]) {
    out[f] = h00 * val(k[i], f) + h10 * h * slope(i, f) + h01 * val(k[i + 1], f) + h11 * h * slope(i + 1, f);
  }
  return out;
}

/** Point of a section at angle θ (θ = 0: +z side, π/2: top, π: −z side, 3π/2: bottom). */
export function secPoint(s: Required<Sec>, th: number): THREE.Vector3 {
  const sn = Math.sin(th);
  const n = sn >= 0 ? s.nt : s.n;
  return V(s.x, s.yc + (sn >= 0 ? s.bt : s.bb) * se(sn, n), s.a * se(Math.cos(th), n));
}

/**
 * Angle range of a shell at section s. 'closed': all round. 'over': over the top, open below eBot.
 * 'under': under the bottom, open above eTop. Returns θ(u) for u in [0, 1].
 */
export function shellAngle(s: Required<Sec>, mode: 'closed' | 'over' | 'under'): (u: number) => number {
  if (mode === 'closed') return (u) => -Math.PI / 2 + u * Math.PI * 2;
  if (mode === 'over') {
    const r = THREE.MathUtils.clamp((s.yc - s.eBot) / s.bb, 0, 1);
    const tl = Math.asin(Math.pow(r, s.n / 2));
    return (u) => -tl + u * (Math.PI + 2 * tl);
  }
  const r = THREE.MathUtils.clamp((s.eTop - s.yc) / s.bt, 0, 1);
  const tt = Math.asin(Math.pow(r, s.n / 2));
  return (u) => Math.PI - tt + u * (Math.PI + 2 * tt);
}

export interface ShellOpts {
  mode: 'closed' | 'over' | 'under';
  /** Part of the shell around (0…1 of the angle range). */
  u0?: number;
  u1?: number;
  /** Stations of the ends; may depend on u (slanted panel edges). */
  x0: number | ((u: number) => number);
  x1: number | ((u: number) => number);
  nu?: number;
  nv?: number;
}

/** Lofted shell through the sections `keys` (sorted by x). */
export function shell(keys: Sec[], o: ShellOpts): THREE.BufferGeometry {
  const u0 = o.u0 ?? 0;
  const u1 = o.u1 ?? 1;
  const fx = (f: number | ((u: number) => number), u: number): number => (typeof f === 'number' ? f : f(u));
  return surface(
    o.nu ?? 48,
    o.nv ?? 40,
    (uu, v) => {
      const u = u0 + (u1 - u0) * uu;
      const x = fx(o.x0, u) + (fx(o.x1, u) - fx(o.x0, u)) * v;
      const s = sectionAt(keys, x);
      return secPoint(s, shellAngle(s, o.mode)(u));
    },
    o.mode === 'closed' && u0 === 0 && u1 === 1,
  );
}

/** Point and outward normal of a shell (for placing lights, decals and mirrors on it). */
export function shellFrame(keys: Sec[], mode: ShellOpts['mode'], x: number, u: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const at = (xx: number, uu: number): THREE.Vector3 => {
    const s = sectionAt(keys, xx);
    return secPoint(s, shellAngle(s, mode)(uu));
  };
  const p = at(x, u);
  const du = at(x, u + 0.002).sub(at(x, u - 0.002));
  const dx = at(x + 1, u).sub(at(x - 1, u));
  const n = du.cross(dx).normalize();
  // Outward: away from the section centre.
  const s = sectionAt(keys, x);
  if (n.dot(p.clone().sub(V(x, s.yc, 0))) < 0) n.negate();
  return { p, n };
}

/** A rounded box section swept along a smooth curve through `pts`; w across (≈ z), h in the plane. */
export function sweepBox(pts: THREE.Vector3[], prof: (t: number) => { w: number; h: number }, o: { n?: number; segs?: number; radial?: number } = {}): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const n = o.n ?? 4;
  const radial = o.radial ?? 24;
  const segs = o.segs ?? 48;
  const frames: { p: THREE.Vector3; W: THREE.Vector3; H: THREE.Vector3; w: number; h: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    let W = V(0, 0, 1).addScaledVector(T, -T.z);
    if (W.lengthSq() < 1e-6) W = V(1, 0, 0);
    W.normalize();
    const H = new THREE.Vector3().crossVectors(T, W).normalize();
    frames.push({ p, W, H, ...prof(t) });
  }
  const side = surface(radial, segs, (u, v) => {
    const f = frames[Math.round(v * segs)];
    const ph = u * Math.PI * 2;
    return f.p.clone().addScaledVector(f.W, (f.w / 2) * se(Math.cos(ph), n)).addScaledVector(f.H, (f.h / 2) * se(Math.sin(ph), n));
  }, true);
  const cap = (f: (typeof frames)[number]): THREE.BufferGeometry =>
    surface(radial, 1, (u, v) => {
      const ph = u * Math.PI * 2;
      return f.p.clone().addScaledVector(f.W, (v * f.w) / 2 * se(Math.cos(ph), n)).addScaledVector(f.H, (v * f.h) / 2 * se(Math.sin(ph), n));
    }, true);
  return mergeAll([side, cap(frames[0]), cap(frames[frames.length - 1])]);
}

/** Round tube along a smooth curve through `pts`. */
export function tube(pts: THREE.Vector3[], r: number, segs = 64, radial = 16): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), segs, r, radial, false);
}

/** Cylinder from a to b (radius r, or r → r2). */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, r2 = r, seg = 20): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** Coil spring along +y from y = 0 to `len`: coil radius R, wire radius rw, `turns` turns. */
export function coil(R: number, rw: number, turns: number, len: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new Helix(R, turns, len), Math.round(turns * 28), rw, 10, false);
}

class Helix extends THREE.Curve<THREE.Vector3> {
  constructor(
    private readonly R: number,
    private readonly turns: number,
    private readonly len: number,
  ) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const a = t * this.turns * Math.PI * 2;
    return target.set(this.R * Math.cos(a), t * this.len, this.R * Math.sin(a));
  }
}

/** Merges geometries keeping position, normal and uv (adds a uv where missing). */
export function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.getAttribute('uv')) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.getAttribute('position').count * 2), 2));
    if (!n.getAttribute('normal')) n.computeVertexNormals();
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const g of list) {
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    uv.push(...(g.getAttribute('uv').array as Float32Array));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

/** Tyre: a superelliptic torus round the z axis (its bead sits inside the rim). */
export function tyre(rimR: number, outerR: number, width: number): THREE.BufferGeometry {
  const h = (outerR - rimR + 12) / 2;
  const rc = outerR - h;
  return surface(28, 96, (u, v) => {
    const ps = u * Math.PI * 2;
    const r = rc + h * se(Math.sin(ps), 2.3);
    const z = (width / 2) * se(Math.cos(ps), 2.8);
    const a = v * Math.PI * 2;
    return V(r * Math.cos(a), r * Math.sin(a), z);
  }, true);
}

/** Rim hoop (the well and both flanges) of radius rimR and half width wr, axis z. */
export function rimHoop(rimR: number, wr: number): THREE.BufferGeometry {
  const prof: [number, number][] = [
    [rimR - 16, -wr * 0.55],
    [rimR - 3, -wr],
    [rimR + 9, -wr],
    [rimR + 9, -wr + 4],
    [rimR + 1, -wr + 6],
    [rimR - 7, -wr * 0.3],
    [rimR - 7, wr * 0.3],
    [rimR + 1, wr - 6],
    [rimR + 9, wr - 4],
    [rimR + 9, wr],
    [rimR - 3, wr],
    [rimR - 16, wr * 0.55],
  ];
  const len: number[] = [0];
  for (let i = 1; i <= prof.length; i++) {
    const [a, b] = [prof[i - 1], prof[i % prof.length]];
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = len[len.length - 1];
  return surface(prof.length * 4, 120, (u, v) => {
    const s = u * total;
    let i = 0;
    while (i < prof.length - 1 && len[i + 1] < s) i++;
    const [a, b] = [prof[i], prof[(i + 1) % prof.length]];
    const t = (s - len[i]) / Math.max(1e-6, len[i + 1] - len[i]);
    const r = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    const an = v * Math.PI * 2;
    return V(r * Math.cos(an), r * Math.sin(an), z);
  }, true);
}

/** Pitch radius of a chain sprocket with z teeth. */
export const pitchRadius = (z: number, p: number): number => p / (2 * Math.sin(Math.PI / z));

/** Outline of a chain sprocket: roller seats on the pitch circle (first seat at angle `phase`). */
export function sprocketShape(z: number, p: number, rollerR: number, phase = 0): THREE.Shape {
  const R = pitchRadius(z, p);
  const tip = R + 0.32 * p;
  const s = new THREE.Shape();
  let first = true;
  for (let k = 0; k < z; k++) {
    const a = phase + (k / z) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cx = R * ca;
    const cy = R * sa;
    // Seat: the arc of the roller on the side towards the centre (clockwise round the seat centre).
    for (let j = 0; j <= 6; j++) {
      const ps = a - Math.PI / 2 - 0.2 - (j / 6) * (Math.PI - 0.4);
      const x = cx + rollerR * Math.cos(ps);
      const y = cy + rollerR * Math.sin(ps);
      if (first) {
        s.moveTo(x, y);
        first = false;
      } else s.lineTo(x, y);
    }
    // Tooth tip halfway to the next seat.
    const am = a + Math.PI / z;
    s.lineTo(tip * Math.cos(am - 0.035), tip * Math.sin(am - 0.035));
    s.lineTo(tip * Math.cos(am + 0.035), tip * Math.sin(am + 0.035));
  }
  s.closePath();
  return s;
}

/** Twill carbon fibre (2×2) as a repeating texture. */
export function carbonTexture(repeat: number): THREE.Texture | null {
  const tex = canvasTexture(128, 128, (c, w, h) => {
    const n = 8;
    const cs = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const warp = ((i + j) >> 1) % 2 === 0;
        const g = c.createLinearGradient(i * cs, j * cs, warp ? (i + 1) * cs : i * cs, warp ? j * cs : (j + 1) * cs);
        g.addColorStop(0, '#16181b');
        g.addColorStop(0.5, '#3a3f46');
        g.addColorStop(1, '#16181b');
        c.fillStyle = g;
        c.fillRect(i * cs, j * cs, cs, cs);
      }
    }
    void h;
  });
  if (tex) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  return tex;
}

const PAINT: Finish = { grain: 3, bump: 0.0025, blotch: 80, rough: 0.012, tint: 0.005, peel: 0.008 };
const BRUSHED: Finish = { grain: 0.8, bump: 0.02, blotch: 30, rough: 0.08, tint: 0.04 };
const CAST: Finish = { grain: 1.6, bump: 0.05, blotch: 25, rough: 0.1, tint: 0.05 };

/**
 * Materials of the bike. They follow the kit where it matters (the ghost of the assembly game uses one
 * material for everything), otherwise they are the bike's own: paint, carbon, rubber, anodising …
 */
export function bikeMaterials(kit: MaterialKit) {
  const ghost = kit.steel() === kit.steel();
  const std = (p: THREE.MeshStandardMaterialParameters, f?: Finish): THREE.Material => {
    if (ghost) return kit.steel();
    const m = new THREE.MeshStandardMaterial(p);
    return f ? withFinish(m, f) : m;
  };
  const phys = (p: THREE.MeshPhysicalMaterialParameters, f?: Finish): THREE.Material => {
    if (ghost) return kit.steel();
    const m = new THREE.MeshPhysicalMaterial(p);
    return f ? withFinish(m, f) : m;
  };
  const glow = (color: string, k: number): THREE.Material => {
    if (ghost) return kit.steel();
    const glowColor = new THREE.Color(color).multiplyScalar(k);
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0, emissive: glowColor });
    m.userData.glow = glowColor;
    return m;
  };
  return {
    ghost,
    kit,
    /** Racing red: metallic base under a deep clear coat. */
    red: () => phys({ color: '#c0121c', metalness: 0.12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.035, side: THREE.DoubleSide }, PAINT),
    white: () => phys({ color: '#eceef0', metalness: 0.05, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }, PAINT),
    gloss: () => phys({ color: '#111214', metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }, PAINT),
    carbon: () => {
      if (ghost) return kit.steel();
      const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: carbonTexture(26), metalness: 0.25, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
      return m;
    },
    /** Graphite paint of the frame. */
    framePaint: () => phys({ color: '#26282c', metalness: 0.55, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2 }, CAST),
    satinBlack: () => std({ color: '#1b1c1f', metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide }, CAST),
    /** Brushed aluminium of the frame and swingarm. */
    alu: () => std({ color: '#c3c7cc', metalness: 1, roughness: 0.34, side: THREE.DoubleSide }, BRUSHED),
    polishedAlu: () => std({ color: '#d9dce0', metalness: 1, roughness: 0.18 }, BRUSHED),
    blackAnod: () => std({ color: '#1d1f23', metalness: 0.85, roughness: 0.38 }, BRUSHED),
    goldAnod: () => std({ color: '#c9a043', metalness: 1, roughness: 0.27 }, BRUSHED),
    dlc: () => std({ color: '#3a3833', metalness: 1, roughness: 0.12 }),
    engine: () => std({ color: '#43474e', metalness: 0.75, roughness: 0.42 }, CAST),
    magnesium: () => std({ color: '#7a7466', metalness: 0.7, roughness: 0.45 }, CAST),
    rubber: () => std({ color: '#141516', metalness: 0, roughness: 0.88, side: THREE.DoubleSide }),
    tread: () => std({ color: '#1a1b1d', metalness: 0, roughness: 0.75, side: THREE.DoubleSide }),
    disc: () => std({ color: '#a7abb0', metalness: 1, roughness: 0.42 }, BRUSHED),
    caliper: () => phys({ color: '#c0141c', metalness: 0.2, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 }, CAST),
    spring: () => phys({ color: '#e8bf12', metalness: 0.1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
    seat: () => std({ color: '#1a1a1c', metalness: 0, roughness: 0.82, side: THREE.DoubleSide }, { grain: 1.2, bump: 0.06, blotch: 20, rough: 0.05, tint: 0.04 }),
    screen: () => (ghost ? kit.steel() : new THREE.MeshPhysicalMaterial({ color: '#56606b', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.3, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide })),
    radiator: () => std({ color: '#222529', metalness: 0.6, roughness: 0.6 }),
    /** Titanium with heat colours: vertex colours (gold and blue near the ports). */
    titanium: () => std({ color: '#ffffff', vertexColors: true, metalness: 1, roughness: 0.3 }, BRUSHED),
    led: () => glow('#f2f6ff', 2.2),
    amberLed: () => glow('#ff6a00', 1),
    /** Headlight reflector: bright, sharp chrome. */
    lampChrome: () => {
      const m = std({ color: '#e4e9ef', metalness: 0.85, roughness: 0.22 });
      if (!ghost) {
        m.userData.glow = new THREE.Color('#1c2026');
        (m as THREE.MeshStandardMaterial).emissive.copy(m.userData.glow as THREE.Color);
      }
      return m;
    },
    /** Clear glass of the headlights. */
    lampGlass: () => (ghost ? kit.steel() : new THREE.MeshPhysicalMaterial({ color: '#e8eef5', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide })),
    /** Projector lens: dark blue-tinted glass. */
    projLens: () => phys({ color: '#0d1626', metalness: 0.3, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
    tailLed: () => glow('#ff1f1f', 1.8),
    zinc: () => kit.darkSteel(),
    steel: () => kit.steel(),
    chrome: () => kit.chrome(),
  };
}

export type BikeMaterials = ReturnType<typeof bikeMaterials>;
