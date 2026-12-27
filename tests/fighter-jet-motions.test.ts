/** The motions of the fighter jet: they start and end at rest, turn about the hinges the model was cut at, and their rods keep up. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BAY_WALL, DOORS, DOWN, JACK, LOCK, MAIN, NOSE, NOSE_JACK, REST, knee, lever, locked, mainGear, mirrored, noseGear, onLeg } from '../src/mechanisms/fighter-jet/gear';
import { AIR, canopyUp, command, deflections, extended, folding, FOLDING, gearAt, gearTime, inFlight, motions, narrowed } from '../src/mechanisms/fighter-jet/motion';
import { BRAKE, OPEN, PLATES, brakePose, type Plate } from '../src/mechanisms/fighter-jet/brakes';
import { AT, ENERGY, LANDING, NOSE_TOUCH, STRUT, braked, flapped, gap, gasForce, impact, noseLift, pitch, place, rolled, squeeze, stanceAt, steer } from '../src/mechanisms/fighter-jet/landing';
import { DOOR, LOUVRE, LOUVRE_OPEN, doorPose, linkPose, louvrePose, shaftAt } from '../src/mechanisms/fighter-jet/intake';
import { NARROW, NOZZLE, drawn, poseNozzle } from '../src/mechanisms/fighter-jet/nozzles';
import { DRY, REHEAT } from '../src/mechanisms/fighter-jet/cycle';
import { G } from '../src/mechanisms/fighter-jet/physics';
import { R_MAIN, R_NOSE, S } from '../src/mechanisms/fighter-jet/params';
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

const linkPin = knee(0);
/** Where a movement of the gear takes a point. */
const go = (m: THREE.Matrix4, p: readonly number[]): number[] => new THREE.Vector3(...(p as [number, number, number])).applyMatrix4(m).toArray();

describe('the landing gear', () => {
  const up = { ...REST, up: 1, closed: 1 };
  const steps = Array.from({ length: 41 }, (_, i) => folding((i / 40) * FOLDING));

  it('stands still at the start and at the end, and is folded with the doors closed in between', () => {
    for (const t of [0, gearTime]) expect(gearAt(t)).toEqual(REST);
    expect(gearAt(gearTime / 2)).toEqual(up);
    for (const m of [...Object.values(mainGear(REST)), ...Object.values(noseGear(REST))]) for (const p of [[2500, 900, 1400], [6400, 300, -200]]) expect(dist(go(m, p), p)).toBeLessThan(1e-6);
  });

  it('turns the doors about the lines at which the script cuts them', () => {
    const script = readFileSync('scripts/compress-jet.mjs', 'utf8');
    const { frontDoor: f, noseDoor: n } = DOORS;
    expect(script).toContain(`BIG_DOOR = { p: [${f.p.join(', ')}], d: [${f.d.join(', ')}], deg: ${f.close} }`);
    expect(script).toContain(`NOSE_DOOR = { y: ${n.p[1]}, z: ${n.p[2]}, deg: ${n.close} }`);
  });

  it('keeps the rods inside their jacks and the balls on their eyes', () => {
    for (const s of steps) {
      const [main, nose] = [mainGear(s), noseGear(s)];
      for (const [jack, eye, barrel, rod] of [[JACK, go(main.swing, JACK.eye), main.jackBarrel, main.jackRod], [NOSE_JACK, go(nose.noseBarrel, NOSE_JACK.eye), nose.noseJackBarrel, nose.noseJackRod]] as const) {
        const now = dist(eye, [...jack.foot]);
        const drawn = dist([...jack.eye], [...jack.foot]);
        expect(dist(go(barrel, jack.foot), [...jack.foot])).toBeLessThan(1e-6);
        expect(dist(go(rod, jack.eye), eye)).toBeLessThan(1e-6);
        // The rod is as long as it was built: its end stays between the bottom of the barrel and the mouth.
        const inside = now - (drawn - Math.max(60, drawn - jack.barrel + 50));
        expect(inside).toBeGreaterThan(20);
        expect(inside).toBeLessThan(jack.barrel - 40);
      }
    }
  });

  it('folds the wheels into the bays: over the doors, under the roof, behind the wall', () => {
    const wheel = go(mainGear(up).strut, onLeg(402));
    const axis = new THREE.Vector3(0, 0, 1).transformDirection(mainGear(up).strut);
    // The wheel lies nearly flat; its foremost point is behind the front wall.
    expect(Math.abs(axis.y)).toBeGreaterThan(0.95);
    expect(wheel[0] + axis.x * 199 + R_MAIN * Math.sqrt(1 - axis.x ** 2)).toBeLessThan(BAY_WALL.front - 10);
    const nose = go(noseGear(up).noseLever, NOSE.axle);
    expect(nose[1]).toBeCloseTo(NOSE.up, 6);
    expect(nose[1] - R_NOSE).toBeGreaterThan(1800);
    expect(nose[1] + R_NOSE).toBeLessThan(2462);
    expect(nose[0] - R_NOSE).toBeGreaterThan(4531);
  });

  it('puts the rollers into the up-locks along the open side of the fork', () => {
    for (const leg of ['main', 'nose'] as const) {
      const { p, way, axis } = locked(leg);
      const at = (u: number): number[] => go(leg === 'main' ? mainGear({ ...REST, up: u }).swing : noseGear({ ...REST, up: u }).noseBarrel, LOCK[leg].p);
      expect(dist(at(1), p)).toBeLessThan(1e-6);
      // Over the depth of the fork the roller leaves the straight way by less than the play, 2 mm.
      const before = at(leg === 'main' ? 0.988 : 0.99);
      const d = new THREE.Vector3(...p).sub(new THREE.Vector3(...(before as [number, number, number])));
      expect(d.dot(new THREE.Vector3(...way))).toBeGreaterThan(15);
      const side = new THREE.Vector3(...axis).cross(new THREE.Vector3(...way));
      expect(Math.abs(d.dot(side))).toBeLessThan(2);
    }
  });

  it('shortens the main strut on the way and never beyond its room', () => {
    for (const s of steps) {
      const m = mainGear(s);
      const drawn = dist(go(m.strut, onLeg(402)), go(m.swing, onLeg(402)));
      expect(drawn).toBeLessThanOrEqual(MAIN.drawn + 1e-6);
      if (s.up > 0.6) expect(drawn).toBeCloseTo(MAIN.drawn, 6);
      // The torque links hold together: both halves meet at the same pin.
      const pin = (name: 'upperLink' | 'lowerLink'): number[] => go(m[name], linkPin);
      expect(dist(pin('upperLink'), pin('lowerLink'))).toBeLessThan(1e-6);
    }
  });

  it('moves the left side as the mirror image of the right one', () => {
    const m = mainGear(folding(3)).strut;
    const [x, y, z] = go(m, [2969, 402, 1661]);
    expect(dist(go(mirrored(m), [2969, 402, -1661]), [x, y, -z])).toBeLessThan(1e-6);
  });
});

describe('touch-down', () => {
  const times = Array.from({ length: 321 }, (_, i) => (i * AT.end) / 320);
  const wheel = (t: number, leg: 'main' | 'nose'): THREE.Vector3 => {
    const m = place(t);
    if (leg === 'main') return new THREE.Vector3(...onLeg(R_MAIN).map((v, i) => v - DOWN[i] * squeeze(t))).applyMatrix4(m);
    return new THREE.Vector3(...NOSE.axle).applyMatrix4(lever(noseLift(m))).applyMatrix4(m);
  };

  it('keeps every wheel on the runway or above it, never in it', () => {
    for (const t of times) {
      expect(wheel(t, 'main').y - R_MAIN, `main at ${t}`).toBeCloseTo(gap(t), 3);
      expect(gap(t)).toBeGreaterThanOrEqual(-1e-6);
      expect(wheel(t, 'nose').y - R_NOSE, `nose at ${t}`).toBeGreaterThan(-0.05);
    }
    // The main wheels first, the nose wheels a good second later; then all three stand on it.
    expect(gap(AT.touch - 0.1)).toBeGreaterThan(1);
    expect(NOSE_TOUCH).toBeGreaterThan(AT.touch + 1);
    for (const t of times.filter((x) => x > NOSE_TOUCH + 0.1)) expect(wheel(t, 'nose').y - R_NOSE, `nose at ${t}`).toBeLessThan(0.05);
    expect(pitch(AT.touch)).toBeGreaterThan(5);
  });

  it('works the strut out from the sink speed: the energy goes into the gas and the oil, and it comes to rest where it stands', () => {
    const mass = (0.9 * LANDING.mass) / 2;
    expect(gasForce(STRUT.out)).toBeCloseTo(mass * G, 3);
    const deepest = Math.max(...impact.map((i) => i.s));
    expect(1000 * (deepest - STRUT.out)).toBeLessThan(MAIN.stroke);
    // Work of the strut up to its deepest place = energy of the sinking mass + what the weight added; the wing still carried some of it.
    let work = 0;
    const n = impact.findIndex((i) => i.s === deepest);
    for (let i = 1; i <= n; i++) work += ((impact[i].force + impact[i - 1].force) / 2) * (impact[i].s - impact[i - 1].s);
    const kinetic = 0.5 * mass * LANDING.sink ** 2;
    expect(work).toBeGreaterThan(0.97 * kinetic);
    expect(work).toBeLessThan(kinetic + mass * G * deepest);
    const last = impact[impact.length - 1];
    expect(last.s).toBeCloseTo(STRUT.out, 2);
    expect(last.force / (mass * G)).toBeCloseTo(1, 1);
    expect(ENERGY).toBeCloseTo(26.6, 1);
  });

  it('keeps the struts and the steering inside their room', () => {
    for (const t of times) {
      const { press, dip } = stanceAt(t);
      expect(press * MAIN.stroke).toBeGreaterThanOrEqual(-1000 * STRUT.out - 1e-6);
      expect(press).toBeLessThan(1);
      expect(dip).toBeLessThan(1);
      expect(Math.abs(steer(t))).toBeLessThanOrEqual(30);
      if (t < NOSE_TOUCH) expect(Math.abs(steer(t))).toBe(0); // it steers only on the ground
    }
    expect(Math.max(...times.map(steer))).toBeGreaterThan(28);
    expect(Math.min(...times.map(steer))).toBeLessThan(-28);
  });

  it('makes no jumps: the jet, the wheels, the flaps and the brakes move smoothly, also round the loop', () => {
    const step = 0.02;
    for (let t = 0; t < AT.end - step; t += step) {
      expect(Math.abs(squeeze(t + step) - squeeze(t)), `strut at ${t}`).toBeLessThan(1000 * LANDING.sink * 0.5 * step * 1.1);
      expect(Math.abs(pitch(t + step) - pitch(t)), `pitch at ${t}`).toBeLessThan(0.15);
      expect(Math.abs(steer(t + step) - steer(t)), `steering at ${t}`).toBeLessThan(2);
      expect(Math.abs(braked(t + step) - braked(t))).toBeLessThan(0.05);
      expect(Math.abs(flapped(t + step) - flapped(t))).toBeLessThan(0.05);
      for (const w of ['main', 'nose'] as const) expect(rolled(w, t + step)).toBeGreaterThanOrEqual(rolled(w, t));
    }
    for (const w of ['main', 'nose'] as const) expect(rolled(w, AT.end) / (2 * Math.PI) % 1).toBeCloseTo(Math.round((rolled(w, AT.end) / (2 * Math.PI)) % 1), 5);
  });

  it('cuts the air brakes where the script does, and keeps their rods in the barrels', () => {
    const script = readFileSync('scripts/compress-jet.mjs', 'utf8');
    const [, ...found] = script.match(/const BRAKE = \{ x0: (\S+), x1: (\S+), z0: (\S+), z1: (\S+), thick: (\S+) \}/)!;
    expect(found.map(Number)).toEqual([BRAKE.x0, BRAKE.x1, BRAKE.z0, BRAKE.z1, BRAKE.thick]);
    for (const id of Object.keys(PLATES) as Plate[])
      for (const w of ['R', 'L'] as const) {
        const { foot, eye, z, way } = PLATES[id];
        const s = w === 'R' ? 1 : -1;
        const at = ([x, y]: readonly number[]): THREE.Vector3 => new THREE.Vector3(x, y, s * z);
        const closed = at(foot).distanceTo(at(eye));
        for (let k = 0; k <= 1; k += 0.1) {
          const p = brakePose(id, w, k);
          const end = at(eye).applyMatrix4(p.plate);
          expect(at(foot).applyMatrix4(p.barrel).distanceTo(at(foot))).toBeLessThan(1e-6);
          expect(at(eye).applyMatrix4(p.rod).distanceTo(end)).toBeLessThan(1e-6);
          // The barrel ends 112 mm from the foot; the rod's inner end starts 34 mm from it when the plate is closed.
          const longer = at(foot).distanceTo(end) - closed;
          expect(longer).toBeGreaterThanOrEqual(-1e-6);
          expect(34 + longer).toBeLessThan(112 - 8);
        }
        // The rear end goes out into the air: up above, down below.
        const rear = new THREE.Vector3(BRAKE.x0, 2000, s * 200);
        expect((rear.clone().applyMatrix4(brakePose(id, w, 1).plate).y - rear.y) * way).toBeGreaterThan(0.6 * (BRAKE.x1 - BRAKE.x0) * Math.sin((OPEN * Math.PI) / 180));
      }
  });
});

describe('intakes, nozzles and canopy', () => {
  it('start and end where the jet stands on the ground', () => {
    for (const t of [0, AIR.intake]) expect(inFlight(t)).toBe(0);
    for (const t of [0, AIR.nozzle]) expect(narrowed(t)).toBe(0);
    for (const t of [0, AIR.canopy]) expect(canopyUp(t)).toBe(0);
    expect([inFlight(5), narrowed(4), canopyUp(4.5)]).toEqual([1, 1, 1]);
  });

  it('cuts the louvres where the script does and turns them about their front edges', () => {
    const script = readFileSync('scripts/compress-jet.mjs', 'utf8');
    const [, x, z0, z1, thick] = script.match(/const LOUVRE = \{ x: (\[[^\]]+\]), z0: (\S+), z1: (\S+), thick: (\S+) \}/)!;
    expect([JSON.parse(x), +z0, +z1, +thick]).toEqual([LOUVRE.x, LOUVRE.z0, LOUVRE.z1, LOUVRE.thick]);
    for (const w of ['R', 'L'] as const) {
      const s = w === 'R' ? 1 : -1;
      for (let i = 0; i < 5; i++) {
        const [fx, fy, fz] = shaftAt(i, 780);
        const m = louvrePose(i, w, 1);
        const front = new THREE.Vector3(fx, fy, s * fz);
        expect(front.clone().applyMatrix4(m).distanceTo(front)).toBeLessThan(1e-6);
        // The rear edge goes down, and stays above the floor of the box.
        const rear = new THREE.Vector3(LOUVRE.x[i], fy + 7, s * 780);
        const down = rear.y - rear.clone().applyMatrix4(m).y;
        expect(down).toBeGreaterThan(40);
        expect(down).toBeLessThan(75);
      }
      // All levers go the same way, so the links between them neither stretch nor bend.
      const move = new THREE.Vector3().applyMatrix4(linkPose(w, 1));
      for (let i = 0; i < 5; i++) {
        const [px, py, pz] = shaftAt(i, LOUVRE.z1 + 16);
        const eye = new THREE.Vector3(px, py - 34, s * pz);
        expect(eye.clone().applyMatrix4(louvrePose(i, w, 1)).sub(eye).distanceTo(move)).toBeLessThan(1.5);
      }
    }
    expect(LOUVRE_OPEN).toBeLessThan(20);
  });

  it('swings the door of the intake up under the roof of the duct', () => {
    for (const w of ['R', 'L'] as const) {
      const s = w === 'R' ? 1 : -1;
      const m = doorPose(w, 1);
      for (const [x, y, z] of DOOR.hinge) expect(new THREE.Vector3(x, y, s * z).applyMatrix4(m).distanceTo(new THREE.Vector3(x, y, s * z))).toBeLessThan(1e-6);
      const low = new THREE.Vector3(5665, 1110, s * 700).applyMatrix4(m);
      expect(low.y).toBeGreaterThan(1500);
      expect(low.y).toBeLessThan(1700); // the roof of the duct there
      expect(low.x).toBeLessThan(5560);
    }
  });

  it('narrows the nozzle as much as the gas cycle asks, evenly and without moving its front end', () => {
    expect(NARROW ** 2).toBeCloseTo(DRY.throat / REHEAT.throat, 6);
    expect(drawn(NOZZLE.front, 1)).toBe(1);
    expect(drawn(NOZZLE.rear, 1)).toBeCloseTo(NARROW, 9);
    const at = (x: number, r: number, a: number): number[] => [x * S, (NOZZLE.y + r * Math.sin(a)) * S, (-NOZZLE.z + r * Math.cos(a)) * S];
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...at(-385, 420, 1), ...at(-1140, 440, 2), ...at(-1900, 440, 3)], 3));
    const before = Array.from(geometry.attributes.position.array);
    const mesh = new THREE.Mesh(geometry);
    const petals = new THREE.Group().add(mesh);
    const radii = (): number[] => [0, 1, 2].map((i) => Math.hypot(mesh.geometry.attributes.position.getY(i) / S - NOZZLE.y, mesh.geometry.attributes.position.getZ(i) / S + NOZZLE.z));
    poseNozzle(petals, -1, 1);
    const r = radii();
    [420, 440 * drawn(-1140, 1), 440 * NARROW].forEach((v, i) => expect(r[i]).toBeCloseTo(v, 1));
    // The shared shape stays as it was, and the moved one comes back exactly.
    expect(Array.from(geometry.attributes.position.array)).toEqual(before);
    poseNozzle(petals, -1, 0.4);
    poseNozzle(petals, -1, 0);
    Array.from(mesh.geometry.attributes.position.array).forEach((v, i) => expect(v).toBeCloseTo(before[i], 5));
  });
});
