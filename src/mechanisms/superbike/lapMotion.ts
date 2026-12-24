/**
 * The bike on its lap: it leans over on the round of its tyres, dives on the brakes, and a stretch of the road runs back
 * under it, bent as the track is there. Both tyres stay on the road at every lean: their height follows from the profile.
 */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { between, placeAt, type Lap } from './lap';
import { BRAKE_RIGS, poseLoad } from './motion';
import { FW, I_SIXTH, RW, S, Z_R, shift } from './params';
import { G, R_DYN, gearRatio } from './physics';
import { FRONT_TYRE, REAR_TYRE, profile, type TyreSpec } from './tyres';

/** The lap shown (lapSection.ts sets it after every calculation). */
let shown: Lap | null = null;
export const showLap = (l: Lap): void => void (shown = l);

/** The road's height in the model (mm): the bottom of the rear tyre. */
const ROAD_Y = RW.y - REAR_TYRE.ro;

const profiles = new Map([REAR_TYRE, FRONT_TYRE].map((t) => [t, profile(t).pts] as const));
/** A wheel leaned by `lean` (rad, + right): its axle's height over the road, and how far its contact is to the right of the axle (mm). */
export function onRoad(tyre: TyreSpec, lean: number): { height: number; side: number } {
  const [c, k] = [Math.cos(lean), Math.sin(lean)];
  let best = { height: 0, side: 0 };
  for (const p of profiles.get(tyre)!) {
    const height = p.x * c + p.y * k;
    if (height > best.height) best = { height, side: p.y * c - p.x * k };
  }
  return best;
}

/** The whole bike leaned over, in the model's frame (scene units): both tyres on the road, the rear one's contact in the middle. */
export function leanMatrix(lean: number): THREE.Matrix4 {
  const [r, f] = [onRoad(REAR_TYRE, lean), onRoad(FRONT_TYRE, lean)];
  const c = Math.cos(lean);
  // Turned about the line of the road under the rear tyre, the axles are at these heights over it; they should be at r, f.
  const [upR, upF] = [r.height - (RW.y - ROAD_Y) * c, f.height - (FW.y - ROAD_Y) * c];
  const side = -((RW.y - ROAD_Y) * Math.sin(lean) + r.side);
  const pitch = Math.atan2(upF - upR, FW.x - RW.x);
  const m = new THREE.Matrix4().makeTranslation(RW.x * S, (ROAD_Y + upR) * S, side * S);
  return m.multiply(new THREE.Matrix4().makeRotationZ(pitch)).multiply(new THREE.Matrix4().makeRotationX(lean)).multiply(new THREE.Matrix4().makeTranslation(-RW.x * S, -ROAD_Y * S, 0));
}

// ------------------------------------------------------------------ the road

/** Metres: shown behind and in front of the rear wheel, width with the kerbs, one piece of the picture. */
const ROAD = { back: 12, front: 46, width: 11.6, tile: 12, pieces: 58, fade: 9 };

/** Asphalt with the dark line of the tyres, white edges and red and white kerbs; it repeats every `tile` metres. */
function roadPicture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, 512];
  const x = c.getContext('2d');
  if (!x) return null;
  const m = c.width / ROAD.width;
  x.fillStyle = '#2b2d30';
  x.fillRect(0, 0, 512, 512);
  let seed = 7;
  const chance = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = chance() < 0.5 ? 'rgba(20,21,23,0.35)' : 'rgba(150,152,156,0.2)';
    x.fillRect(chance() * 512, chance() * 512, 1.6, 2.6);
  }
  // (Old repairs in the asphalt: one sees them go by.)
  x.fillStyle = 'rgba(24,25,28,0.32)';
  x.fillRect(2.6 * m, 60, 1.6 * m, 120);
  x.fillRect(7.4 * m, 300, 1.9 * m, 90);
  const rubber = x.createLinearGradient(4.6 * m, 0, 7 * m, 0);
  rubber.addColorStop(0, 'rgba(12,12,14,0)');
  rubber.addColorStop(0.5, 'rgba(12,12,14,0.5)');
  rubber.addColorStop(1, 'rgba(12,12,14,0)');
  x.fillStyle = rubber;
  x.fillRect(4.6 * m, 0, 2.4 * m, 512);
  x.fillStyle = '#e9e9e6';
  x.fillRect(0.95 * m, 0, 0.12 * m, 512);
  x.fillRect(512 - 1.07 * m, 0, 0.12 * m, 512);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#e4e2dd' : '#b3231f';
    x.fillRect(0, i * 64, 0.9 * m, 64);
    x.fillRect(512 - 0.9 * m, i * 64, 0.9 * m, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function roadMesh(): THREE.Mesh {
  const n = ROAD.pieces + 1;
  const g = new THREE.BufferGeometry();
  const [pos, normal, uv, colour] = [new Float32Array(6 * n), new Float32Array(6 * n), new Float32Array(4 * n), new Float32Array(8 * n)];
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    const d = -ROAD.back + (i / ROAD.pieces) * (ROAD.back + ROAD.front);
    const seen = Math.min(1, (d + ROAD.back) / (ROAD.fade / 2), (ROAD.front - d) / ROAD.fade);
    for (let e = 0; e < 2; e++) {
      normal[6 * i + 3 * e + 1] = 1;
      uv.set([e, d / ROAD.tile], 4 * i + 2 * e);
      colour.set([1, 1, 1, seen], 8 * i + 4 * e);
    }
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(colour, 4));
  g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roadPicture(), roughness: 0.95, metalness: 0, vertexColors: true, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }));
  m.name = 'lap-road';
  m.receiveShadow = true;
  // Before everything else that is see-through: it covers the floor's grid, and is seen through the screen.
  m.renderOrder = -1;
  // (It changes its shape all the time.)
  m.frustumCulled = false;
  return m;
}

/** The middle of the road `d` metres on from the place `s` (m), seen from the bike: forwards, to the right, and its direction (rad, + right). */
export function roadAhead(l: Lap, s: number, d: number): [number, number, number] {
  const { n, ds, x, y, heading } = l.track;
  const at = (q: number): [number, number, number] => {
    const u = ((q / ds) % n + n) % n;
    const i = Math.min(n - 1, Math.floor(u));
    const j = (i + 1) % n;
    const f = u - i;
    const turn = Math.atan2(Math.sin(heading[j] - heading[i]), Math.cos(heading[j] - heading[i]));
    return [x[i] + f * (x[j] - x[i]), y[i] + f * (y[j] - y[i]), heading[i] + f * turn];
  };
  const [x0, y0, h0] = at(s);
  const [x1, y1, h1] = at(s + d);
  const [c, k] = [Math.cos(h0), Math.sin(h0)];
  const [dx, dy] = [x1 - x0, y1 - y0];
  return [dx * c + dy * k, dx * k - dy * c, -Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))];
}

function bendRoad(m: THREE.Mesh, l: Lap, s: number): void {
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  // (A little over the floor's grid.)
  const y = (ROAD_Y + 1) * S;
  for (let i = 0; i <= ROAD.pieces; i++) {
    const [f, r, turn] = roadAhead(l, s, -ROAD.back + (i / ROAD.pieces) * (ROAD.back + ROAD.front));
    for (const e of [0, 1]) {
      const w = (e - 0.5) * ROAD.width;
      pos.setXYZ(2 * i + e, (RW.x + 1000 * (f - w * Math.sin(turn))) * S, y, 1000 * (r + w * Math.cos(turn)) * S);
    }
  }
  pos.needsUpdate = true;
}

// ------------------------------------------------------------------ the motion

/** Seconds: the dive follows the brakes and the throttle that much softened. */
const SOFT = 0.16;
/** The front may come up this much of a full dive while the bike speeds up (as after the brakes are let go). */
const RISE = -0.2;
const share = (l: Lap, time: number): number => {
  const p = placeAt(l, time);
  return -l.force[p.i] / (l.setup.mass * G);
};
/** The dive (1: as at 1 g on the brakes) and how hard the pads are pressed, at a moment. */
export function loadAt(l: Lap, time: number): { load: number; pads: number } {
  let sum = 0;
  for (let k = -3; k <= 3; k++) sum += share(l, ((time + (k * SOFT) / 3) % l.time + l.time) % l.time) / 7;
  // (In steps of a hundredth: what follows the dive is moved only when it changes.)
  return { load: Math.round(100 * Math.min(1, Math.max(RISE, sum))) / 100, pads: Math.min(1, Math.max(0, 3 * sum)) };
}

const _rest = new THREE.Matrix4();

export const lapMotion: MotionDef = {
  id: 'lap',
  label: { bg: 'Обиколка', en: 'Lap' },
  rigs: [...BRAKE_RIGS, { id: 'road', parts: [] }],
  duration: 1,
  pose(t, rig, part) {
    const l = shown;
    const road = rig('road');
    if (t === 0 || !l) {
      poseLoad(rig, part, 0, 0, _rest);
      Object.assign(shift, { gear: '6', ratio: I_SIXTH, auto: true, cut: false });
      if (road) road.visible = false;
      return;
    }
    const p = placeAt(l, t);
    const n = l.track.n;
    const { load, pads } = loadAt(l, t);
    // (The parts that are held still learn where they belong while nothing has moved yet.)
    const bars = part('bars');
    if (bars && !bars.userData.restInRoot) poseLoad(rig, part, 0, 0, _rest);
    poseLoad(rig, part, load, pads, leanMatrix(between(l.lean, n, p.i, p.f)));
    // The dash shows the gear of the lap; for a moment after a gear change the quickshifter cuts the engine.
    const gear = l.gear[p.i];
    const before = l.gear[placeAt(l, Math.max(0, t - 0.08)).i];
    Object.assign(shift, { gear: String(gear), ratio: gearRatio(gear - 1) * (l.setup.teeth / Z_R), auto: false, cut: gear > before });
    if (!road) return;
    road.visible = true;
    let m = road.getObjectByName('lap-road') as THREE.Mesh | undefined;
    if (!m) road.add((m = roadMesh()));
    bendRoad(m, l, p.s);
    // The road goes by as fast as the rear wheel turns (both are shown slower than they are).
    const wheel = part('wheelR')?.parent;
    const map = (m.material as THREE.MeshStandardMaterial).map;
    if (wheel && map) map.offset.y = ((-wheel.rotation.z * R_DYN) / ROAD.tile) % 1;
  },
  rates(t) {
    if (t === 0 || !shown) return { cs: 1, wheelR: 1, wheelF: 1 };
    const k = shown.gear[placeAt(shown, t).i];
    const cs = I_SIXTH / gearRatio(k - 1);
    const wheel = cs * (Z_R / shown.setup.teeth);
    return { cs, wheelR: wheel, wheelF: wheel };
  },
};
