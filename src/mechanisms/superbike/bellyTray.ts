/**
 * The belly pan's tail: the model's pan stopped under the front of the engine in two thin points, with the
 * bottom cut open for the collector pipe, and the pipe ran on back bare under the engine. A moulded tray in the
 * pan's own black paint now closes its bottom and carries it on back under the crankcase to behind the engine,
 * a shallow U whose floor rises and whose sides draw in towards its open tail, where the pipe comes out.
 *
 * Built in mm in the bike's frame and shown at the scale S, as part of the belly pan. Measured on the model:
 * the pan's bottom edge at 160 mm round x 750, its sides 63…84 mm out between 220 and 250 up as they end
 * (x 700…730); the sump's underside down to 145 mm from x 778 forwards (so the tray starts behind it), 201 at
 * x 770, 245 at 740, 287 at 680…700 in the middle and higher at the sides; nothing under 330 mm behind it; the pipe
 * under the engine (silencer.ts, COLLECTOR_ON) 21 mm in radius at 197 mm up at x 700, 205 at 640, 214 at 590,
 * 37…40 mm left of the middle.
 */
import * as THREE from 'three';
import { S } from './params';

/** Stations along the tray, front to back: x, the floor's top, the half width inside, the sides' top. */
const STATIONS: [number, number, number, number][] = [
  [768, 158, 70, 258],
  [745, 158, 70, 262],
  [700, 163, 68, 275],
  [640, 170, 63, 282],
  [600, 176, 58, 286],
  [572, 181, 54, 288],
];
/** The wall's thickness, the radius of the floor's corners inside. */
const WALL = 3;
const CORNER = 22;

/** The U's section (z, y) at a station: its outer path up the left side, round the floor and up the right. */
function uPath(floor: number, half: number, top: number, out: number): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const h = half + out;
  const f = floor - out;
  const r = CORNER + out;
  pts.push(new THREE.Vector2(-h, top));
  const K = 8;
  for (let i = 0; i <= K; i++) {
    const a = Math.PI + (i / K) * (Math.PI / 2);
    pts.push(new THREE.Vector2(-h + r + r * Math.cos(a), f + r + r * Math.sin(a)));
  }
  for (let i = 0; i <= K; i++) {
    const a = 1.5 * Math.PI + (i / K) * (Math.PI / 2);
    pts.push(new THREE.Vector2(h - r + r * Math.cos(a), f + r + r * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(h, top));
  return pts;
}

/** The ring round the wall's section at a station: the outside of the U, then its inside back. */
function ring([x, floor, half, top]: [number, number, number, number]): THREE.Vector3[] {
  const outer = uPath(floor, half, top, WALL);
  const inner = uPath(floor, half, top, 0).reverse();
  return [...outer, ...inner].map((p) => new THREE.Vector3(x, p.y, p.x));
}

export function bellyTray(paint: THREE.Material): THREE.Mesh {
  const rings = STATIONS.map(ring);
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  // Between stations: the outer faces point out of the U, the inner ones into it (the ring's order does that).
  for (let s = 0; s + 1 < rings.length; s++) {
    const A = rings[s];
    const B = rings[s + 1];
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      tri(A[i], A[j], B[j]);
      tri(A[i], B[j], B[i]);
    }
  }
  // The ends: the U's thin section, faced forwards at the front and back at the tail.
  for (const [r, dir] of [
    [rings[0], 1],
    [rings[rings.length - 1], -1],
  ] as const) {
    const flat = r.map((p) => new THREE.Vector2(p.z, p.y));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const n = new THREE.Vector3().crossVectors(r[b].clone().sub(r[a]), r[c].clone().sub(r[a]));
      if (n.x * dir >= 0) tri(r[a], r[b], r[c]);
      else tri(r[a], r[c], r[b]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint);
  m.name = 'belly:tray';
  m.scale.setScalar(S);
  return m;
}
