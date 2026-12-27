/** The motions of the fighter jet: they start and end at rest, turn about the hinges the model was cut at, and their rods keep up. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { command, deflections, extended, motions } from '../src/mechanisms/fighter-jet/motion';
import { S } from '../src/mechanisms/fighter-jet/params';
import { HINGES, NOSES, RODS, TRACK, TRAVEL, onHinge, rodPose, roundSlat, turned, type RodId, type Surface } from '../src/mechanisms/fighter-jet/surfaces';

const dist = (a: number[], b: number[]): number => Math.hypot(...a.map((v, i) => v - b[i]));
/** Poses a motion on empty groups; gives where each rig takes a point of the jet (mm). */
function posed(id: string, t: number): (rig: string, p: [number, number, number]) => number[] {
  const rigs = new Map<string, THREE.Object3D>();
  motions.find((m) => m.id === id)!.pose(t, (r) => rigs.get(r) ?? rigs.set(r, new THREE.Group()).get(r), () => undefined);
  return (r, p) => {
    const o = rigs.get(r)!;
    o.updateMatrix();
    return new THREE.Vector3(...p).multiplyScalar(S).applyMatrix4(o.matrix).divideScalar(S).toArray();
  };
}

describe('motions of the fighter jet', () => {
  it('start and end at rest', () => {
    for (const { id, duration, rigs } of motions)
      for (const t of [0, duration]) {
        const where = posed(id, t);
        for (const r of rigs) for (const p of [[8000, 2000, 500], [-3000, 1900, -3700]] as [number, number, number][]) expect(dist(where(r.id, p), p), `${id} ${r.id} at ${t}`).toBeLessThan(0.01);
      }
  });

  it('turn the aileron and the rudder about the lines at which the model was cut', () => {
    const script = readFileSync('scripts/compress-jet.mjs', 'utf8');
    for (const id of ['aileron', 'rudder'] as const) {
      const [, a, b] = script.match(new RegExp(`${id}: \\{ a: (\\[[^\\]]+\\]), b: (\\[[^\\]]+\\])`))!;
      expect([JSON.parse(a), JSON.parse(b)]).toEqual(HINGES[id]);
    }
  });

  it('move the surfaces the way the stick and the pedals ask', () => {
    // Stick to the right: right aileron up, left down; the stabilisers help.
    const roll = deflections({ roll: 1, pitch: 0, yaw: 0 });
    expect([roll.aileronR, roll.aileronL]).toEqual([-TRAVEL.aileron, TRAVEL.aileron]);
    expect(roll.stabR).toBeLessThan(0);
    expect(roll.stabL).toBe(-roll.stabR);
    // Stick back: both trailing edges up. Right pedal: both rudders to the right.
    const up = deflections({ roll: 0, pitch: 1, yaw: 0 });
    expect([up.stabR, up.stabL]).toEqual([-TRAVEL.stab.up, -TRAVEL.stab.up]);
    for (const w of ['R', 'L'] as const) {
      const s = w === 'R' ? 1 : -1;
      expect(turned('stab', w, up.stabR, [-2400, 1880, s * 2000])[1]).toBeGreaterThan(2200);
      expect(turned('rudder', w, TRAVEL.rudder, [-1900, 3000, s * 1730])[2]).toBeGreaterThan(s * 1730 + 150);
      expect(turned('flap', w, TRAVEL.flap, [640, 2020, s * 2300])[1]).toBeLessThan(1760);
      // The slat goes forwards and down.
      const nose = turned('slat', w, -TRAVEL.slat, [4080, 2060, s * 2500]);
      expect(nose[0]).toBeGreaterThan(4110);
      expect(nose[1]).toBeLessThan(2030);
    }
    // One command at a time.
    for (let t = 0; t <= 15; t += 0.25) expect(Object.values(command(t)).filter((v) => v !== 0).length).toBeLessThanOrEqual(1);
    expect(extended(5)).toBe(1);
  });

  it('keep every rod on its eye and inside its cylinder', () => {
    // Front end of each cylinder's bore and its mouth, along x (wiring.ts).
    const bore: Record<RodId, [number, number]> = { flapRod: [1760, 1520], aileronRod: [1300, 1070], stabRod: [-170, -460], rudderRod: [-760, -1040] };
    const most: Record<RodId, number[]> = { flapRod: [0, TRAVEL.flap], aileronRod: [-TRAVEL.aileron, TRAVEL.aileron], rudderRod: [-TRAVEL.rudder, TRAVEL.rudder], stabRod: [-TRAVEL.stab.up, TRAVEL.stab.down] };
    for (const id of Object.keys(RODS) as RodId[])
      for (const w of ['R', 'L'] as const)
        for (const deg of most[id]) {
          const { surface, eye, to } = RODS[id];
          const s = w === 'R' ? 1 : -1;
          const { at, q } = rodPose(id, w, deg);
          expect(dist(at, turned(surface as Surface, w, deg, [eye[0], eye[1], s * eye[2]]))).toBeLessThan(1e-6);
          const end = new THREE.Vector3(to[0] - eye[0], to[1] - eye[1], s * (to[2] - eye[2])).applyQuaternion(q).add(new THREE.Vector3(...at));
          expect(end.x, `${id} ${deg}`).toBeLessThan(bore[id][0] - 5);
          expect(end.x, `${id} ${deg}`).toBeGreaterThan(bore[id][1] + 20);
          expect(Math.hypot(end.y - to[1], end.z - s * to[2]), `${id} ${deg}`).toBeLessThan(4);
        }
  });

  it('keep the round noses under the skin and the tracks of the slats on their pinions', () => {
    // Half the thickness of the skin at the hinge, measured on the model, less the 4 mm by which its edge is thinner.
    for (const [id, at, half] of [['aileron', 3480, 33.7], ['aileron', 4690, 25.7], ['rudder', 2484, 36.7], ['rudder', 3710, 23.6]] as const) expect(NOSES[id].r(at)).toBeLessThan(half - 4);
    // A track stays in the wing when the slat is out.
    expect(TRACK.from + TRAVEL.slat).toBeLessThan(-5);
    // Turning, a point of the track stays on the track's circle.
    const z = 2750;
    const d = new THREE.Vector3(...HINGES.slat[1]).sub(new THREE.Vector3(...HINGES.slat[0])).normalize();
    const away = (p: number[]): number => new THREE.Vector3(...p).sub(new THREE.Vector3(...onHinge('slat', z))).cross(d).length();
    expect(away(turned('slat', 'R', -13, roundSlat('R', z, TRACK.r, -20)))).toBeCloseTo(TRACK.r, 6);
  });
});
