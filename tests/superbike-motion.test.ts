import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { superbike } from '../src/mechanisms/superbike';
import { pushrodStroke } from '../src/mechanisms/superbike/rearBrake';
import { LEVER_TRAVEL, shiftArmAngle } from '../src/mechanisms/superbike/gearLever';
import { leverAt, DIVE, brakeAt, drumAt, frontTravel, gearAt, shockTravel, steerAngle, wheelTravel } from '../src/mechanisms/superbike/motion';
import { COUNTER_SPIN, DRUM_GEARS, DRUM_STEP, RINGS, SLIDE, gearRate, ringOffset } from '../src/mechanisms/superbike/gearbox';
import { shift } from '../src/mechanisms/superbike/params';
import { SHOCK_STROKE, setShockTravel } from '../src/mechanisms/superbike/shock';

const bump = superbike.motions!.find((m) => m.id === 'bump')!;

describe('superbike: the rear wheel over a bump', () => {
  it('is offered with a bilingual label and caption', () => {
    expect(bump.label.bg).toBeTruthy();
    expect(bump.label.en).toMatch(/^[\x20-\x7e]+$/);
    expect(bump.caption!.en).toMatch(/^[\x20-\x7e]+$/);
  });

  it('starts and ends at rest, and the wheel rises over the hump', () => {
    expect(wheelTravel(0)).toBeCloseTo(0, 6);
    expect(Math.abs(wheelTravel(bump.duration - 0.01))).toBeLessThan(0.5);
    let top = 0;
    for (let t = 0; t < bump.duration; t += 0.01) top = Math.max(top, wheelTravel(t));
    expect(top).toBeGreaterThan(40);
    expect(top).toBeLessThan(60);
  });

  it('runs under the front wheel first, then under the rear one', () => {
    let tf = 0;
    let tr = 0;
    for (let t = 0; t < bump.duration; t += 0.01) {
      if (frontTravel(t) > frontTravel(tf)) tf = t;
      if (wheelTravel(t) > wheelTravel(tr)) tr = t;
    }
    expect(frontTravel(tf)).toBeGreaterThan(40);
    expect(tf).toBeLessThan(tr - 1);
    // From 48 mm on the mudguard cuts into the air duct in the nose (collision audit); a little room is left.
    expect(frontTravel(tf)).toBeLessThanOrEqual(45);
    expect(Math.abs(frontTravel(bump.duration - 0.01))).toBeLessThan(0.5);
    expect(frontTravel(0)).toBeCloseTo(0, 6);
  });

  it('pushes the fork in along its legs: the front wheel rises and comes back at t = 0', () => {
    const rigs = new Map(bump.rigs.map((r) => [r.id, new THREE.Group()]));
    const fork = new THREE.Group();
    const lower = new THREE.Group();
    lower.name = 'fork-lower';
    fork.add(lower);
    let tf = 0;
    for (let t = 0; t < bump.duration; t += 0.01) if (frontTravel(t) > frontTravel(tf)) tf = t;
    bump.pose(tf, (id) => rigs.get(id), (id) => (id === 'fork' ? fork : undefined));
    expect(rigs.get('front')!.position.y).toBeGreaterThan(40 * 0.15 * 0.99);
    expect(rigs.get('front')!.position.x).toBeLessThan(0); // up and back, along the raked legs
    expect(lower.position.y).toBeGreaterThan(40);
    bump.pose(0, (id) => rigs.get(id), (id) => (id === 'fork' ? fork : undefined));
    expect(rigs.get('front')!.position.length()).toBeCloseTo(0, 6);
    expect(lower.position.length()).toBeCloseTo(0, 6);
  });

  it('pushes the shock in less than the wheel moves, within its stroke', () => {
    for (const w of [10, 30, 48]) {
      expect(shockTravel(w)).toBeGreaterThan(w / 2.5);
      expect(shockTravel(w)).toBeLessThan(w / 1.8);
      expect(shockTravel(w)).toBeLessThan(SHOCK_STROKE);
    }
  });

  it('swings the swingarm up about its spindle and puts it back at t = 0', () => {
    const rigs = new Map(bump.rigs.map((r) => [r.id, new THREE.Group()]));
    const shock = new THREE.Group();
    const lower = new THREE.Group();
    lower.name = 'shock-lower';
    shock.add(lower);
    let tr = 0;
    for (let t = 0; t < bump.duration; t += 0.01) if (wheelTravel(t) > wheelTravel(tr)) tr = t;
    bump.pose(tr, (id) => rigs.get(id), (id) => (id === 'shock' ? shock : undefined));
    expect(rigs.get('arm')!.rotation.z).toBeLessThan(-0.05);
    expect(lower.position.y).toBeGreaterThan(10);
    bump.pose(0, (id) => rigs.get(id), (id) => (id === 'shock' ? shock : undefined));
    expect(rigs.get('arm')!.rotation.z).toBeCloseTo(0, 6);
    expect(lower.position.y).toBeCloseTo(0, 6);
    setShockTravel(shock, 0);
  });
});

describe('superbike: steering', () => {
  const steer = superbike.motions!.find((m) => m.id === 'steer')!;

  it('names the rake and the trail in both languages', () => {
    expect(steer.caption!.bg).toMatch(/24,5°|24\.5°/);
    expect(steer.caption!.en).toMatch(/trail \d+ mm/);
    expect(steer.caption!.en).toMatch(/^[\x20-\x7e°]+$/);
  });

  it('turns the fork about the raked axis, lock to lock within 22°, and back to straight at t = 0', () => {
    const rigs = new Map(steer.rigs.map((r) => [r.id, new THREE.Group()]));
    let most = 0;
    for (let t = 0; t < steer.duration; t += 0.05) most = Math.max(most, Math.abs(steerAngle(t)));
    expect(most).toBeGreaterThan(0.3);
    expect(most).toBeLessThanOrEqual((22 * Math.PI) / 180 + 1e-9);
    steer.pose(steer.duration / 4, (id) => rigs.get(id), () => undefined);
    const q = rigs.get('steer')!.quaternion;
    // The axis leans back: it has an x (backwards) and a y part, nothing across the bike.
    const axis = new THREE.Vector3(q.x, q.y, q.z).normalize();
    expect(axis.x).toBeLessThan(-0.3);
    expect(axis.y).toBeGreaterThan(0.8);
    expect(Math.abs(axis.z)).toBeLessThan(1e-9);
    steer.pose(0, (id) => rigs.get(id), () => undefined);
    expect(rigs.get('steer')!.quaternion.w).toBeCloseTo(1, 9);
  });
});

describe('superbike: changing gear', () => {
  const sh = superbike.motions!.find((m) => m.id === 'shift')!;

  it('goes 6 - 5 - 4 - 3 - 2 - N - 1 and back, starting and ending in 6th', () => {
    expect(drumAt(0)).toBe(6);
    expect(drumAt(sh.duration - 0.01)).toBeCloseTo(6, 2);
    const seen: string[] = [];
    for (let t = 0; t < sh.duration; t += 0.05) {
      const g = gearAt(t).gear;
      if (seen[seen.length - 1] !== g) seen.push(g);
    }
    // Between two gears the dogs are out for a moment (N).
    expect(seen.filter((g) => g !== 'N').join('')).toBe('6543212345' + '6');
  });

  it('slides one dog ring at a time into its gear', () => {
    // 6th at rest: the last ring down onto 6th, the others in the middle.
    expect(ringOffset(2, 6)).toBeCloseTo(-SLIDE, 6);
    expect(ringOffset(0, 6)).toBe(0);
    expect(ringOffset(1, 6)).toBe(0);
    // 1st: the first ring up onto 1st; neutral: all in the middle.
    expect(ringOffset(0, 0)).toBeCloseTo(SLIDE, 6);
    for (let i = 0; i < 3; i++) expect(ringOffset(i, 1)).toBe(0);
    // Every gear (and only one) is locked at its own drum step.
    for (let p = 0; p <= 6; p++) {
      const locked = RINGS.flatMap((r, i) => (ringOffset(i, p) > 0 ? [r.up] : ringOffset(i, p) < 0 ? [r.down] : []));
      expect(locked).toEqual(DRUM_GEARS[p] ? [DRUM_GEARS[p]] : []);
    }
  });

  it('turns the output shaft and the wheels slower in the low gears, at the engine speed', () => {
    expect(COUNTER_SPIN['cs-gear-6']).toBe(1);
    let lowest = 1;
    for (let t = 0; t < sh.duration; t += 0.05) lowest = Math.min(lowest, sh.rates!(t).wheelR);
    expect(lowest).toBeCloseTo(gearRate(1), 3);
    expect(gearRate(1)).toBeLessThan(0.5);
    expect(sh.rates!(0).cs).toBe(1);
  });

  it('moves the rings and the drum, shows the gear on the dash, and puts it all back at t = 0', () => {
    const cs = new THREE.Group();
    const sel = new THREE.Group();
    const ring0 = new THREE.Group();
    ring0.name = 'dog-ring-0';
    cs.add(ring0);
    const drum = new THREE.Group();
    drum.name = 'shift-drum';
    sel.add(drum);
    const parts = (id: string) => (id === 'countershaft' ? cs : id === 'shifter' ? sel : undefined);
    let t1 = 0;
    for (let t = 0; t < sh.duration; t += 0.05) if (drumAt(t) === 0) t1 = t;
    sh.pose(t1, () => undefined, parts);
    expect(shift.gear).toBe('1');
    expect(ring0.position.z).toBeCloseTo(RINGS[0].at + SLIDE, 6);
    expect(drum.rotation.z).toBeCloseTo(0, 6);
    sh.pose(0, () => undefined, parts);
    expect(shift.gear).toBe('6');
    expect(ring0.position.z).toBeCloseTo(RINGS[0].at, 6);
    expect(drum.rotation.z).toBeCloseTo(6 * DRUM_STEP, 6);
  });
});

describe('superbike: braking', () => {
  const br = superbike.motions!.find((m) => m.id === 'brake')!;

  it('names the load on each wheel in both languages', () => {
    expect(br.caption!.en).toMatch(/^[\x20-\x7e]+$/);
    expect(br.caption!.bg).toMatch(/1 g/);
    const [f = 0, r = 0] = (br.caption!.en ?? "").match(/(\d+) % of the weight on the front, (\d+) %/)!.slice(1).map(Number);
    expect(f + r).toBe(100);
    expect(f).toBeGreaterThan(85);
  });

  it('grips, slows the drive down to about a sixth and lets it go again, back at rest at the end', () => {
    expect(brakeAt(0.3)).toEqual({ pads: 0, load: 0, pace: 1 });
    const mid = brakeAt(3);
    expect(mid.pads).toBe(1);
    expect(mid.load).toBeCloseTo(1, 3);
    expect(mid.pace).toBeLessThan(0.4);
    const end = brakeAt(br.duration - 0.01);
    expect(end.pads).toBe(0);
    expect(Math.abs(end.load)).toBeLessThan(0.01);
    expect(end.pace).toBeCloseTo(1, 2);
    // Every body of the drive slows down together (the gears stay in mesh).
    const r = br.rates!(3);
    expect(new Set(Object.values(r)).size).toBe(1);
    expect(Object.keys(r).sort()).toEqual(['crank', 'cs', 'idler', 'main', 'wheelF', 'wheelR']);
  });

  it('dives: the chassis pitches nose down, the fork goes in, the pads close; all back at t = 0', () => {
    const rigs = new Map(br.rigs.map((r) => [r.id, new THREE.Group()]));
    const fork = new THREE.Group();
    const lower = new THREE.Group();
    lower.name = 'fork-lower';
    fork.add(lower);
    const brake = new THREE.Group();
    const pad = new THREE.Group();
    pad.name = 'brake-pad';
    pad.userData.toward = -1;
    brake.add(pad);
    const parts = (id: string) => (id === 'fork' ? fork : id === 'brakeF' ? brake : undefined);
    br.pose(3, (id) => rigs.get(id), parts);
    expect(rigs.get('chassis')!.rotation.z).toBeLessThan(-0.02);
    expect(lower.position.y).toBeGreaterThan(DIVE * 0.9);
    expect(pad.position.z).toBeLessThan(-2);
    br.pose(0, (id) => rigs.get(id), parts);
    expect(rigs.get('chassis')!.rotation.z).toBeCloseTo(0, 6);
    expect(rigs.get('chassis')!.position.length()).toBeCloseTo(0, 6);
    expect(lower.position.length()).toBeCloseTo(0, 6);
    expect(pad.position.z).toBeCloseTo(0, 6);
    expect(shift.pace).toBe(1);
  });
});

describe('superbike: rear brake pedal and pushrod', () => {
  const br = superbike.motions!.find((m) => m.id === 'brake')!;

  it('pressing the pedal pushes the rod into the cylinder, a few mm', () => {
    expect(pushrodStroke(0)).toBeCloseTo(0, 9);
    const full = pushrodStroke(1);
    expect(full).toBeGreaterThan(3);
    expect(full).toBeLessThan(12);
  });

  it('braking presses the pedal and moves the rod; t = 0 puts both back', () => {
    const rigs = new Map(br.rigs.map((r) => [r.id, new THREE.Group()]));
    const rearsets = new THREE.Group();
    const pedal = new THREE.Group();
    pedal.name = 'brake-pedal';
    rearsets.add(pedal);
    const exhaust = new THREE.Group();
    const rod = new THREE.Group();
    rod.name = 'rear-master-rod';
    exhaust.add(rod);
    const parts = (id: string) => (id === 'rearsets' ? rearsets : id === 'exhaust' ? exhaust : undefined);
    br.pose(3, (id) => rigs.get(id), parts);
    expect(pedal.rotation.z).toBeLessThan(-0.2);
    expect(rod.position.x).toBeGreaterThan(3);
    br.pose(0, (id) => rigs.get(id), parts);
    expect(pedal.rotation.z).toBeCloseTo(0, 9);
    expect(rod.position.length()).toBeCloseTo(0, 9);
  });
});

describe('superbike: gear lever', () => {
  it('rests between gear changes and moves only while the drum turns', () => {
    expect(leverAt(0.5)).toBe(0);
    expect(Math.abs(leverAt(1.35))).toBeCloseTo(LEVER_TRAVEL, 2);
  });

  it('toe down for a lower gear (6th to 5th), toe up for a higher one (1st to N)', () => {
    expect(leverAt(1.35)).toBeLessThan(0);
    expect(leverAt(6 * 1.6 + 1.35)).toBeGreaterThan(0);
  });

  it('the rod turns the shift arm with the lever, and both sit upright at rest', () => {
    expect(shiftArmAngle(0)).toBeCloseTo(0, 6);
    expect(shiftArmAngle(-LEVER_TRAVEL)).toBeLessThan(-0.1);
    expect(shiftArmAngle(LEVER_TRAVEL)).toBeGreaterThan(0.1);
  });
});
