/**
 * LED headlights in the nose's two "eyes", lit as on a bike that is switched on.
 *
 * Each eye is a slanted slot under a clear cover. Along its upper edge, laid on the chrome lip behind the
 * cover, runs the daytime running light: a light guide that glows white over its whole length. Deeper in,
 * where the model had a round projector, a gloss black bezel closes the eye's middle (so the eye reads as a
 * dark slit) and carries the low beam: a slim slanted LED projector strip in a chrome frame, its light cut
 * off sharp along its top. Lower down, on the slot's back wall, a long LED light bar under the projector (in place of
 * three round modules): a black channel with a lit strip in it under a clear cover. The model's own
 * reflector bowls and the slot's black housing get their finish in glb.ts (PART_LOOKS.nose).
 *
 * Built in mm (bike frame, left eye at −z) and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { canvasTexture } from '../../three/decals';
import { S } from './params';

/**
 * The daytime running light: a light guide laid along the chrome lip under the top of the eye, just in front
 * of it (0.45 mm out along its surface), behind the cover glass. Sampled on the model's lip (left eye, mm):
 * at each station across the eye, three points from the top of the band down.
 */
const DRL_BAND: [number, number, number][][] = [
  [[1440.7, 772.1, -138.2], [1437.3, 770.1, -138.2], [1434, 768.1, -138.2]],
  [[1446.5, 773.5, -135.2], [1443, 771.5, -135.2], [1439.6, 769.5, -135.2]],
  [[1449.7, 773.5, -132.2], [1446.2, 771.5, -132.2], [1442.8, 769.5, -132.2]],
  [[1453.3, 773.6, -129.2], [1449.6, 771.6, -129.2], [1445.7, 769.6, -129.2]],
  [[1455.8, 773.5, -126.2], [1451.9, 771.5, -126.2], [1447.9, 769.5, -126.2]],
  [[1457.6, 773, -123.2], [1453.7, 771, -123.2], [1449.8, 769, -123.2]],
  [[1458.9, 771.8, -120.2], [1455.1, 769.8, -120.2], [1451.2, 767.8, -120.2]],
  [[1460.8, 770.7, -117.2], [1456.4, 768.7, -117.2], [1451.9, 766.7, -117.2]],
  [[1461.4, 769.6, -114.2], [1456.8, 767.6, -114.2], [1452.2, 765.6, -114.2]],
  [[1461.7, 768.2, -111.3], [1457.4, 766.2, -111.3], [1453.2, 764.2, -111.3]],
  [[1464.2, 767, -108.3], [1459.6, 764.9, -108.2], [1454.4, 762.9, -108.2]],
  [[1465.5, 765.5, -105.2], [1460.3, 763.5, -105.2], [1455.1, 761.5, -105.2]],
  [[1466.3, 764.1, -102.2], [1461.8, 762.1, -102.3], [1457, 760.1, -102.3]],
  [[1470.5, 762.8, -99.3], [1465.7, 760.8, -99.3], [1459.8, 758.8, -99.3]],
  [[1474.4, 761.5, -96.3], [1468.6, 759.5, -96.3], [1462.7, 757.5, -96.3]],
  [[1477, 760.1, -93.3], [1471.6, 758.1, -93.3], [1466.3, 756.1, -93.3]],
  [[1481.3, 758.8, -90.3], [1475.9, 756.8, -90.3], [1469.2, 754.7, -90.2]],
  [[1485.6, 757.4, -87.3], [1479.5, 755.4, -87.2], [1471.9, 753.4, -87.2]],
  [[1489, 755.9, -84.2], [1481.4, 753.9, -84.2], [1473.7, 751.9, -84.2]],
  [[1490.7, 754.3, -81.2], [1483, 752.3, -81.2], [1473.8, 750.3, -81.2]],
  [[1492.2, 752.7, -78.2], [1484.6, 750.7, -78.2], [1471.3, 748.7, -78.2]],
];

/**
 * The LED low-beam modules in the dark lower part of each eye (mm): where each stands on the slot's back
 * wall, the wall's normal there, and how far its back stands off that point to clear the wall's bumps. The
 * model's two eyes are not quite mirror images (the right one sits 4.4 mm further in), so each has its own.
 */
type LowBeam = { at: [number, number, number]; n: [number, number, number]; back: number };
const LOW_BEAMS: Record<'left' | 'right', LowBeam[]> = {
  left: [
    { at: [1379.7, 721, -104], n: [0.881, -0.22, -0.418], back: 1.15 },
    { at: [1390.6, 715, -84], n: [0.811, -0.254, -0.527], back: 0.45 },
    { at: [1401.6, 713, -66], n: [0.799, -0.273, -0.537], back: 0.45 },
  ],
  right: [
    { at: [1380.2, 720, 101], n: [0.845, -0.212, 0.491], back: 1.05 },
    { at: [1389.8, 715, 84], n: [0.798, -0.253, 0.547], back: 0.75 },
    { at: [1401.6, 713, 66], n: [0.806, -0.285, 0.519], back: 0.35 },
  ],
};

/** The model's projector lens (left): centre, radius, and the front of its rim; the right one is at zRight. */
const PROJECTOR = { x: 1418, y: 747, z: -122.2, zRight: 117.8, r: 17 };
/**
 * The bezel over it: 2 mm in front of the lens's rim (1429 mm) and behind the cover (1442 mm and more there)
 * and the light guide (1434 mm and more); its half length and height, its corners, and its slant (outer end
 * up, as the eye's top edge runs: 17 mm in 60). The LED strip on it: half length and height.
 */
const BEZEL = { x: 1431, half: 24, h: 21, r: 8, slant: Math.atan2(17, 60), strip: { half: 19, h: 3.6 } };

/** A rounded rectangle about (0, 0), w × h, turned by `a` (in the eye's plane: x across = −z, y up). */
function slot(w: number, h: number, r: number, a: number): THREE.Shape {
  const s = new THREE.Shape();
  const pts: THREE.Vector2[] = [];
  const corner = (cx: number, cy: number, a0: number): void => {
    for (let i = 0; i <= 5; i++) {
      const t = a0 + (i / 5) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + r * Math.cos(t), cy + r * Math.sin(t)));
    }
  };
  corner(w / 2 - r, h / 2 - r, 0);
  corner(-w / 2 + r, h / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -h / 2 + r, Math.PI);
  corner(w / 2 - r, -h / 2 + r, 1.5 * Math.PI);
  s.setFromPoints(pts.map((p) => p.rotateAround(new THREE.Vector2(), a)));
  return s;
}

/** A material that glows by itself: it keeps its glow through the scene's fades and highlights. */
function glow(k: MaterialKit, color: string, intensity: number, map: THREE.Texture | null = null): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // the assembly game's ghost kit
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, emissiveMap: map, metalness: 0, roughness: 0.35 });
  m.userData.glow = new THREE.Color(color);
  m.userData.noCap = true;
  return m;
}

/**
 * The soft light round a lamp, as the eye (and a camera) sees it: added on top of what is behind, strongest
 * at the lamp. It works without the studio's bloom (which the lighter quality levels leave out).
 */
function halo(k: MaterialKit, color: string, opacity: number, map: THREE.Texture | null = null): THREE.Material | null {
  const a = k.steel();
  if (a === k.steel()) return null;
  const m = new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  m.userData.noCap = true;
  return m;
}

/** Radial fall-off, `stops` from the middle out: the LED's hot centre, the projector's glow. */
const radial = (stops: [number, string][]): THREE.Texture | null =>
  canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [t, c] of stops) g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

/**
 * The light guide: a bar DRL_DEPTH thick standing on the lip (its back on the band sampled there), seen by
 * its front and its top; or (`glow`) a band over its front, further out, for its glow. Its material is
 * two-sided, so the winding of the mirrored right eye does not matter.
 */
const DRL_DEPTH = 2.6;
function drlBar(side: number, glow = false): THREE.BufferGeometry {
  const rows = DRL_BAND[0].length;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  // A sheet through the band's rows `rowList`, each moved forward by its `outs`, with v across it as given.
  const sheet = (outs: number[], rowList: number[], vs: number[]): void => {
    const start = pos.length / 3;
    DRL_BAND.forEach((station, i) =>
      rowList.forEach((j, k) => {
        const [x, y, z] = station[j];
        pos.push(x + outs[k], y, side * -z);
        uv.push(i / (DRL_BAND.length - 1), vs[k]);
      }),
    );
    const n = rowList.length;
    for (let i = 0; i + 1 < DRL_BAND.length; i++)
      for (let j = 0; j + 1 < n; j++) {
        const a = start + i * n + j;
        const b = a + n;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
  };
  const all = Array.from({ length: rows }, (_, j) => j);
  const across = all.map((j) => j / (rows - 1));
  if (glow) sheet(all.map(() => DRL_DEPTH + 1), all, across);
  else {
    sheet(all.map(() => DRL_DEPTH), all, across); // its front
    sheet([0, DRL_DEPTH], [0, 0], [0.5, 0.5]); // its top
    sheet([0, DRL_DEPTH], [rows - 1, rows - 1], [0.5, 0.5]); // its underside
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Across the light guide: brightest along its middle, dimmer at its edges. */
const acrossGuide = (): THREE.Texture | null =>
  canvasTexture(4, 64, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5d6670');
    g.addColorStop(0.3, '#ffffff');
    g.addColorStop(0.7, '#ffffff');
    g.addColorStop(1, '#5d6670');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

/**
 * The projector's emitter as seen through its lens: white-hot, with the sharp horizontal cut-off of the
 * low beam's shield a little above the middle (dimmer below it), and a cold blue rim.
 */
const emitterMap = (): THREE.Texture | null =>
  canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#f1f6ff');
    g.addColorStop(0.84, '#a9c8ff');
    g.addColorStop(1, '#2f4670');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(40, 52, 76, 0.42)';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.fillStyle = 'rgba(190, 215, 255, 0.9)';
    ctx.fillRect(0, h * 0.555, w, h * 0.012);
  });

/** Facing forward (+x): a shape drawn in its xy plane, turned so its normal points along +x. */
const forward = (g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry => g.rotateY(Math.PI / 2).translate(x, y, z);

export function headlights(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'headlights';
  g.scale.setScalar(S);
  const ghost = k.steel() === k.steel();
  const guide = glow(k, '#f3f8ff', 12, acrossGuide());
  if (!ghost) guide.side = THREE.DoubleSide;
  const emitter = glow(k, '#ffffff', 3.6, emitterMap());
  const fringe = glow(k, '#6ea6ff', 3.2);
  const chip = glow(k, '#ffffff', 9);
  const glass = ghost
    ? k.steel()
    : new THREE.MeshPhysicalMaterial({ name: 'lens', color: '#f4f8ff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0 });
  if (!ghost) glass.userData.noCap = true;
  const housing = k.paint('#111216', 0.6, 0.32);
  const drlGlow = halo(k, '#dfeaff', 0.3);
  if (drlGlow) drlGlow.side = THREE.DoubleSide; // the right eye's bands are mirrored
  const soft = radial([[0, '#ffffff'], [0.25, '#c9dcff'], [0.6, '#3a4a66'], [1, '#000000']]);
  const spot = halo(k, '#e6efff', 0.5, soft);
  const small = halo(k, '#eef4ff', 0.45, soft);
  for (const side of [-1, 1]) {
    // The daytime running light along the lip.
    const strip = new THREE.Mesh(drlBar(side), guide);
    strip.name = 'drl';
    // The bezel over the model's round projector, and the slim low-beam strip on it. Drawn facing +x with
    // its x across the eye towards −z on the left (so the slant is mirrored on the right).
    const { y } = PROJECTOR;
    const z = side < 0 ? PROJECTOR.z : PROJECTOR.zRight;
    const a = side < 0 ? BEZEL.slant : -BEZEL.slant;
    const on = (geo: THREE.BufferGeometry, dx: number): THREE.BufferGeometry => forward(geo, BEZEL.x + dx, y, z);
    const plate = new THREE.Mesh(on(new THREE.ExtrudeGeometry(slot(2 * BEZEL.half, BEZEL.h * 2, BEZEL.r, a), { depth: 1.2, bevelEnabled: false, curveSegments: 4 }), -1.2), housing);
    plate.name = 'projector-bezel';
    const { half, h } = BEZEL.strip;
    const frame = new THREE.Mesh(on(new THREE.ExtrudeGeometry(slot(2 * half + 3, 2 * h + 3, h + 1.4, a), { depth: 0.6, bevelEnabled: false }), 0.05), k.chrome());
    frame.name = 'projector-frame';
    const led = new THREE.Mesh(on(new THREE.ShapeGeometry(slot(2 * half, 2 * h, h - 0.2, a), 4), 0.75), emitter);
    led.name = 'projector-led';
    // The low beam's cut-off: a fine cold line along the strip's top.
    const d = h * 0.62;
    const cut = new THREE.Mesh(on(new THREE.ShapeGeometry(slot(2 * half - 3, 0.7, 0.3, a), 2).translate(-Math.sin(a) * d, Math.cos(a) * d, 0), 0.8), fringe);
    cut.name = 'projector-cutoff';
    g.add(strip, plate, frame, led, cut);
    // The lower LED bar: through where the three low-beam modules stood, on past them both ways.
    const bar = lowBar(LOW_BEAMS[side < 0 ? 'left' : 'right']);
    const lows = [
      new THREE.Mesh(bar.channel, housing),
      new THREE.Mesh(bar.lip, k.chrome()),
      new THREE.Mesh(bar.led, chip),
      new THREE.Mesh(bar.cover, glass),
    ];
    ['low-beam', 'low-beam-reflector', 'low-beam-led', 'low-beam-lens'].forEach((name, i) => (lows[i].name = name));
    lows[3].renderOrder = 4;
    g.add(...lows);
    if (drlGlow && spot && small) {
      const haze = new THREE.Mesh(drlBar(side, true), drlGlow);
      const shine = new THREE.Mesh(on(new THREE.ShapeGeometry(slot(2 * half + 14, 2 * h + 12, h + 6, a), 4), 0.68), spot); // on the frame, round the strip
      const beams = new THREE.Mesh(bar.glow, small);
      haze.name = shine.name = beams.name = 'headlight-glow';
      haze.renderOrder = shine.renderOrder = beams.renderOrder = 5;
      g.add(haze, shine, beams);
    }
  }
  return g;
}

/** The lower LED bar's length past the outer modules, its channel's half width and depth, and the strip's. */
const BAR = { past: 15, half: 5.2, deep: 6.2, led: 3.3 };

/**
 * The lower LED bar along the slot's back wall: the curve through the modules' places (each stood off the wall
 * as far as it needed), carried on `BAR.past` mm beyond the end ones; a black channel with rounded corners,
 * a chrome lip round its mouth, the lit strip at its bottom, a clear cover over it, and its glow.
 */
function lowBar(mods: LowBeam[]): Record<'channel' | 'lip' | 'led' | 'cover' | 'glow', THREE.BufferGeometry> {
  const pts = mods.map((m) => new THREE.Vector3(...m.at).addScaledVector(new THREE.Vector3(...m.n).normalize(), m.back));
  const n = mods.reduce((s, m) => s.add(new THREE.Vector3(...m.n).normalize()), new THREE.Vector3()).normalize();
  const first = pts[0].clone().add(pts[0].clone().sub(pts[1]).normalize().multiplyScalar(BAR.past));
  const last = pts[2].clone().add(pts[2].clone().sub(pts[1]).normalize().multiplyScalar(BAR.past));
  const curve = new THREE.CatmullRomCurve3([first, ...pts, last], false, 'centripetal');
  const STEPS = 48;
  // A closed loop (w across, h out from the wall) swept along the bar, its ends closed.
  const sweep = (loop: [number, number][], closeEnds: boolean): THREE.BufferGeometry => {
    const pos: number[] = [];
    const idx: number[] = [];
    const m = loop.length;
    for (let i = 0; i <= STEPS; i++) {
      const u = i / STEPS;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const out = n.clone().addScaledVector(t, -n.dot(t)).normalize();
      const w = new THREE.Vector3().crossVectors(t, out);
      for (const [a, h] of loop) pos.push(...p.clone().addScaledVector(w, a).addScaledVector(out, h).toArray());
    }
    for (let i = 0; i < STEPS; i++)
      for (let j = 0; j < m; j++) {
        const a = i * m + j;
        const b = i * m + ((j + 1) % m);
        idx.push(a, b, a + m, b, b + m, a + m);
      }
    if (closeEnds)
      for (const [row, flip] of [[0, true], [STEPS, false]] as const) {
        const c = pos.length / 3;
        const mid = curve.getPointAt(row / STEPS).addScaledVector(n, loop.reduce((s, l) => s + l[1], 0) / m);
        pos.push(mid.x, mid.y, mid.z);
        for (let j = 0; j < m; j++) {
          const a = row * m + j;
          const b = row * m + ((j + 1) % m);
          if (flip) idx.push(c, b, a);
          else idx.push(c, a, b);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const rounded = (half: number, h0: number, h1: number, r: number): [number, number][] => {
    const loop: [number, number][] = [];
    const corner = (cw: number, ch: number, a0: number) => {
      for (let k = 0; k <= 4; k++) {
        const a = a0 + (k / 4) * (Math.PI / 2);
        loop.push([cw + r * Math.cos(a), ch + r * Math.sin(a)]);
      }
    };
    corner(half - r, h1 - r, 0);
    corner(-half + r, h1 - r, Math.PI / 2);
    corner(-half + r, h0 + r, Math.PI);
    corner(half - r, h0 + r, (3 * Math.PI) / 2);
    return loop;
  };
  const flat = (half: number, h: number): THREE.BufferGeometry => sweep([[half, h], [-half, h], [-half, h - 0.2], [half, h - 0.2]], false);
  return {
    channel: sweep(rounded(BAR.half, 0, BAR.deep, 1.6), true),
    lip: sweep(rounded(BAR.half + 0.6, BAR.deep - 0.6, BAR.deep + 0.4, 0.5), true),
    led: flat(BAR.led, BAR.deep + 0.05),
    cover: flat(BAR.half - 0.2, BAR.deep + 0.9),
    glow: flat(BAR.half + 2.5, BAR.deep + 1), // on the cover (additive: it lights what is under it)
  };
}
