/**
 * Motions for the Model tab: the rear wheel riding over a bump. A hump of road runs under the rear tyre; the
 * wheel follows it, so the swingarm (with the wheel, the sprocket, the chain, the caliper and the guards) swings
 * about its spindle and the shock is pushed in through the linkage; past the hump the damper lets the wheel back
 * down with a small, quickly dying rebound. The rest of the bike stays put, as if held level.
 */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { RW, R_ROLL, S } from './params';
import { PIVOT } from './swingarm';
import { linkRatio } from './physics';
import { setShockTravel } from './shock';

const L = (bg: string, en: string) => ({ bg, en });

/** The hump: height and length (mm), and how far it runs under the bike in one go. */
const HUMP = { h: 48, len: 520, width: 380 };
const RUN = 1500;
/** Seconds: the hump crossing, then the wheel settling. */
const CROSS = 3.2;
const DURATION = 5.4;

const ARM_LEN = Math.hypot(RW.x - PIVOT.x, RW.y - PIVOT.y);
const ARM0 = Math.atan2(RW.y - PIVOT.y, RW.x - PIVOT.x);

/** Height of the hump (mm) at distance u from its middle. */
const humpAt = (u: number): number => (Math.abs(u) < HUMP.len / 2 ? (HUMP.h * (1 + Math.cos((2 * Math.PI * u) / HUMP.len))) / 2 : 0);

/** Where the hump's middle is (mm, along x) at time t. */
const humpX = (t: number): number => RW.x + RUN / 2 - (RUN * Math.min(t, CROSS)) / CROSS - (t > CROSS ? 1e5 : 0);

/** Wheel travel (mm) at time t: on the hump, then a damped rebound once it has passed. */
export function wheelTravel(t: number): number {
  const u = RW.x - humpX(t);
  const onHump = humpAt(u);
  // Time since the wheel left the hump (its back edge passed the axle).
  const tLeave = (CROSS * (RUN / 2 + HUMP.len / 2)) / RUN;
  if (t < tLeave) return onHump;
  const s = t - tLeave;
  return -0.16 * HUMP.h * Math.exp(-5 * s) * Math.sin(2 * Math.PI * 2.2 * s);
}

/** Shock travel (mm) for a wheel travel (mm), through the rising-rate linkage. */
export const shockTravel = (w: number): number => w / linkRatio(Math.max(0, w));

function humpMesh(): THREE.Mesh {
  const shape = new THREE.Shape();
  const n = 32;
  shape.moveTo(-HUMP.len / 2, 0);
  for (let i = 0; i <= n; i++) {
    const u = -HUMP.len / 2 + (i / n) * HUMP.len;
    shape.lineTo(u, humpAt(u));
  }
  shape.lineTo(HUMP.len / 2, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: HUMP.width, bevelEnabled: false }).translate(0, 0, -HUMP.width / 2);
  geo.scale(S, S, S);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8d877d', roughness: 0.95, metalness: 0 }));
  m.name = 'road-hump';
  m.receiveShadow = true;
  return m;
}

export const motions: MotionDef[] = [
  {
    id: 'bump',
    label: L('Неравност', 'Bump'),
    caption: L('Колелото минава през неравност: махалото се люлее около оста си, амортисьорът се свива', 'The wheel rides over a bump: the swingarm swings about its spindle and the shock is pushed in'),
    duration: DURATION,
    rigs: [
      { id: 'arm', parts: ['swingarm', 'brakeR', 'sprocketCover', 'chainGuard', 'chainFin'], bodies: ['wheelR'] },
      { id: 'road', parts: [] },
    ],
    pose(t, rig, part) {
      const w = t === 0 ? 0 : wheelTravel(t);
      // Swingarm: about the spindle, so the axle rises by w.
      const arm = rig('arm');
      if (arm) {
        const dy = (RW.y + w - PIVOT.y) / ARM_LEN;
        const ang = Math.atan2(dy, -Math.sqrt(Math.max(0, 1 - dy * dy)));
        const d = ang - ARM0;
        const px = PIVOT.x * S;
        const py = PIVOT.y * S;
        arm.rotation.z = d;
        arm.position.set(px - (px * Math.cos(d) - py * Math.sin(d)), py - (px * Math.sin(d) + py * Math.cos(d)), 0);
      }
      const shock = part('shock');
      if (shock) setShockTravel(shock, shockTravel(w));
      // The hump, under the tyre, running back.
      const road = rig('road');
      if (road) {
        let hump = road.getObjectByName('road-hump');
        if (!hump) {
          road.add((hump = humpMesh()));
          // On the road under the tyre: the lowest point of the wheel, in the mechanism's frame.
          const wheel = part('wheelR');
          const y = wheel && road.parent ? road.parent.worldToLocal(new THREE.Vector3(0, new THREE.Box3().setFromObject(wheel, true).min.y, 0)).y : (RW.y - R_ROLL) * S;
          hump.userData.y = y;
        }
        hump.visible = t > 0 && t < CROSS;
        hump.position.set(humpX(t) * S, hump.userData.y as number, 0);
      }
    },
  },
];
