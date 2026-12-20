/**
 * The airbox, under the front of the tank, on the frame: it sits on the four throttle bodies' tops and closes
 * them in (the model left their bores open to the sky). Inside, a polished velocity stack (bell mouth) stands
 * on each bore, and under the lid a pleated cotton filter across the whole box; the air comes in from the
 * front through a short snorkel that reaches forwards under the steering head, where the ram-air duct from
 * the nose ends. The box's walls taper in as they rise, as a moulding does; the lid is screwed down round its
 * edge.
 *
 * Built in a frame on the throttle bodies' tops (u forwards along them, sloping down 4.1° as they do, v square
 * to them, w across), in mm, and shown in the bike's frame at the scale S. Measured on the model: the bodies'
 * tops lie on y = 806.5 − 0.0722 (x − 778.3), the rear pair at x 730–830 and the front pair at x 880–980,
 * their bores at z −54.35 and 47.05; the rear corners keep clear of the rear heads' cam covers (x 700–750,
 * |z| 80–100, up to 810), the front wall of the front heads (from x 990). The bodies' tops stand up to 1.2 mm
 * over that plane; the floor sits just over them.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { carbon, fabric, plastic, aluminium } from './look';
import { buttonScrew, place } from './fasteners';
import { mergeAll } from './rearBrake';
import { S } from './params';

const SLOPE = 0.0722;
const U = new THREE.Vector3(1, -SLOPE, 0).normalize();
const V = new THREE.Vector3(SLOPE, 1, 0).normalize();
const W = new THREE.Vector3(0, 0, 1);
const ORIGIN = new THREE.Vector3(851.7, 801.2, -3.65);
/** Box frame → bike frame (mm). */
const BOX = new THREE.Matrix4().makeBasis(U, V, W).setPosition(ORIGIN);

/** The floor's outline: back, front, half width, the corners' radii (back, front); the walls' height and draft. */
const BODY = { back: -124, front: 132, half: 100, rBack: 45, rFront: 26, floor: 1.3, h: 85, draft: 8, t: 3 };
/** The bores (u, w) and their radius. */
const BORES: [number, number][] = [
  [-73.6, -50.7],
  [-73.6, 50.7],
  [73.6, -50.7],
  [73.6, 50.7],
];
const R_BORE = 31.6;

/** The outline inset by d, as points (u, w), the same count for every d (so outlines can be lofted). */
function outline(d: number): THREE.Vector2[] {
  const { back, front, half, rBack, rFront } = BODY;
  const rb = Math.max(1, rBack - d);
  const rf = Math.max(1, rFront - d);
  const u0 = back + d;
  const u1 = front - d;
  const w = half - d;
  const K = 14;
  const pts: THREE.Vector2[] = [];
  const arc = (cu: number, cw: number, r: number, a0: number): void => {
    for (let i = 0; i <= K; i++) {
      const a = a0 + (i / K) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cu + r * Math.cos(a), cw + r * Math.sin(a)));
    }
  };
  // Anticlockwise in (u, w): front right, front left... starting at the front right corner.
  arc(u1 - rf, w - rf, rf, 0);
  arc(u0 + rb, w - rb, rb, Math.PI / 2);
  arc(u0 + rb, -w + rb, rb, Math.PI);
  arc(u1 - rf, -w + rf, rf, (3 * Math.PI) / 2);
  return pts;
}

/** A point of the box frame in the bike's frame. */
const P = (u: number, v: number, w: number): THREE.Vector3 => new THREE.Vector3(u, v, w).applyMatrix4(BOX);

/** A surface lofted between two outlines at heights va and vb (its faces outwards, or inwards if `inward`). */
function loft(a: THREE.Vector2[], va: number, b: THREE.Vector2[], vb: number, inward = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const q = [P(a[i].x, va, a[i].y), P(a[j].x, va, a[j].y), P(b[j].x, vb, b[j].y), P(b[i].x, vb, b[i].y)];
    const tri = inward ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]];
    for (const p of tri) pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A flat plate on an outline (with holes), from v0 to v1 in the box frame. */
function plate(o: THREE.Vector2[], holes: THREE.Path[], v0: number, v1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(o);
  s.holes.push(...holes);
  // The shape is drawn in (u, w); turned a quarter about u, its y goes to w and its depth down along v.
  return new THREE.ExtrudeGeometry(s, { depth: v1 - v0, bevelEnabled: false, curveSegments: 24 })
    .rotateX(Math.PI / 2)
    .translate(0, v1, 0)
    .applyMatrix4(BOX);
}

/** A velocity stack on a bore: a straight throat flaring into a bell mouth with a rolled lip (box frame). */
function stack(u: number, w: number): THREE.BufferGeometry {
  const v0 = BODY.floor;
  const pts: [number, number][] = [
    [R_BORE, v0],
    [R_BORE + 0.4, v0 + 22],
    [R_BORE + 2.5, v0 + 34],
    [R_BORE + 7, v0 + 43],
    [R_BORE + 12, v0 + 48],
    [R_BORE + 14.5, v0 + 50.5],
    [R_BORE + 15.2, v0 + 49],
    [R_BORE + 13.6, v0 + 46.6],
    [R_BORE + 9, v0 + 42],
    [R_BORE + 4, v0 + 33],
    [R_BORE + 2, v0 + 22],
    [R_BORE + 1.6, v0],
  ];
  return new THREE.LatheGeometry(pts.map(([r, v]) => new THREE.Vector2(r, v)), 48).translate(u, 0, w).applyMatrix4(BOX);
}

/** The filter: a pleated panel under the lid in a rubber frame (box frame, u0–u1 × ±half, from v0 up `h`). */
function filter(): { pleats: THREE.BufferGeometry; frame: THREE.BufferGeometry[] } {
  const u0 = -92;
  const u1 = 104;
  const half = 76;
  const v0 = BODY.h - 16;
  const h = 11;
  const pitch = 5;
  const pos: number[] = [];
  const n = Math.round((u1 - u0) / pitch);
  for (let i = 0; i < n; i++) {
    const a = u0 + i * pitch;
    const b = a + pitch / 2;
    const c = a + pitch;
    // Two faces of each pleat, from one side of the panel to the other.
    for (const [p, q, vp, vq] of [
      [a, b, v0, v0 + h],
      [b, c, v0 + h, v0],
    ] as const) {
      const quad = [P(p, vp, -half), P(q, vq, -half), P(q, vq, half), P(p, vp, half)];
      // Faced up (towards the lid), whichever way the face slopes.
      const n = new THREE.Vector3().crossVectors(quad[1].clone().sub(quad[0]), quad[2].clone().sub(quad[0]));
      const order = n.dot(V) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) pos.push(quad[k].x, quad[k].y, quad[k].z);
    }
  }
  const pleats = new THREE.BufferGeometry();
  pleats.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pleats.computeVertexNormals();
  const bar = (a: number, b: number, c: number, d: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(b - a, h + 2, d - c).translate((a + b) / 2, v0 + h / 2, (c + d) / 2).applyMatrix4(BOX);
  const frame = [bar(u0 - 4, u1 + 4, -half - 4, -half), bar(u0 - 4, u1 + 4, half, half + 4), bar(u0 - 4, u0, -half, half), bar(u1, u1 + 4, -half, half)];
  return { pleats, frame };
}

/** The snorkel: a stadium-section duct from inside the front wall forwards to its mouth under the steering head. */
function snorkel(): { duct: THREE.BufferGeometry; lip: THREE.BufferGeometry } {
  // Its axis runs level forwards (bike frame) from the front wall's middle height.
  const start = P(BODY.front - 6, 50, 0);
  const x1 = 1032;
  const halfW = 42;
  const halfH = 20;
  const stadium = (hw: number, hh: number): THREE.Vector2[] => {
    const pts: THREE.Vector2[] = [];
    const K = 12;
    const r = hh;
    const cx = hw - r;
    for (let i = 0; i <= K; i++) {
      const a = -Math.PI / 2 + (i / K) * Math.PI;
      pts.push(new THREE.Vector2(cx + r * Math.cos(a), r * Math.sin(a)));
    }
    for (let i = 0; i <= K; i++) {
      const a = Math.PI / 2 + (i / K) * Math.PI;
      pts.push(new THREE.Vector2(-cx + r * Math.cos(a), r * Math.sin(a)));
    }
    return pts; // (z, y) about the axis
  };
  const ring = (x: number, sec: THREE.Vector2[]): THREE.Vector3[] => sec.map((p) => new THREE.Vector3(x, start.y + p.y, start.z + p.x));
  const steps = [0, 0.5, 0.8, 1];
  const flare = (t: number): number => 1 + 0.12 * Math.max(0, (t - 0.6) / 0.4) ** 2;
  const outer = steps.map((t) => ring(start.x + (x1 - start.x) * t, stadium(halfW * flare(t), halfH * flare(t))));
  const inner = steps.map((t) => ring(start.x + (x1 - start.x) * t, stadium(halfW * flare(t) - 2.5, halfH * flare(t) - 2.5)));
  const pos: number[] = [];
  const band = (a: THREE.Vector3[], b: THREE.Vector3[], flip: boolean): void => {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const q = [a[i], a[j], b[j], b[i]];
      const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const k of order) pos.push(q[k].x, q[k].y, q[k].z);
    }
  };
  for (let s = 0; s + 1 < steps.length; s++) {
    band(outer[s], outer[s + 1], true);
    band(inner[s], inner[s + 1], false);
  }
  const duct = new THREE.BufferGeometry();
  duct.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  duct.computeVertexNormals();
  // A rolled lip round the mouth, joining the two walls.
  const lp: number[] = [];
  const last = steps.length - 1;
  const o = outer[last];
  const i2 = inner[last];
  for (let i = 0; i < o.length; i++) {
    const j = (i + 1) % o.length;
    const q = [o[i], o[j], i2[j], i2[i]].map((p) => p.clone().setX(p.x + 0.01));
    for (const k of [0, 2, 1, 0, 3, 2]) lp.push(q[k].x, q[k].y, q[k].z);
  }
  const lip = new THREE.BufferGeometry();
  lip.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lip.computeVertexNormals();
  return { duct, lip };
}

export function airbox(k: MaterialKit): THREE.Group {
  const { floor, h, draft, t } = BODY;
  const holes = BORES.map(([u, w]) => {
    const p = new THREE.Path();
    p.absarc(u, w, R_BORE + 0.2, 0, Math.PI * 2, true);
    return p;
  });
  // The shell: floor, the walls (outside and inside faces and the rim between them), lofted with a draft.
  const shell = [
    plate(outline(0), holes, floor, floor + t),
    loft(outline(0), floor, outline(draft), h),
    loft(outline(t), floor + t, outline(draft + t), h, true),
    loft(outline(draft + t), h, outline(draft), h),
  ];
  const lid = [plate(outline(draft - 1.5), [], h, h + 3)];
  // The lid's screws round its edge, square to it.
  const up = V.clone();
  const ring = outline(draft + 5);
  const screws: THREE.BufferGeometry[] = [];
  // Evenly round the edge, by length along it.
  const len = ring.map((p, i) => p.distanceTo(ring[(i + 1) % ring.length]));
  const total = len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 12; i++) {
    let d = ((i + 0.5) / 12) * total;
    let j = 0;
    while (d > len[j]) d -= len[j++];
    const p = ring[j].clone().lerp(ring[(j + 1) % ring.length], d / len[j]);
    for (const g of buttonScrew(5, true)) screws.push(place(g, P(p.x, h + 3, p.y), up));
  }
  const f = filter();
  const s = snorkel();
  const g = new THREE.Group();
  g.name = 'airbox';
  const mesh = (name: string, list: THREE.BufferGeometry[], m: THREE.Material): void => {
    const o = new THREE.Mesh(mergeAll(list), m);
    o.name = `airbox:${name}`;
    g.add(o);
  };
  mesh('shell', [...shell, s.duct, s.lip], plastic(k));
  mesh('lid', lid, carbon(k));
  mesh('stacks', BORES.map(([u, w]) => stack(u, w)), aluminium(k));
  mesh('filter', [f.pleats], fabric(k, '#b8321f'));
  mesh('filter-frame', f.frame, plastic(k));
  mesh('screws', screws, k.darkSteel());
  g.scale.setScalar(S);
  return g;
}
