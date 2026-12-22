/** Check a 24/18/60 training set in the carrier frame through a full repeating tooth pitch. */
import { expect, it } from 'vitest';
import { MeshBasicMaterial } from 'three';
import { buildCarrier, buildGear, buildPin, buildRingGear, carrierCentres, ringProfilePoints } from '../src/components3d';
import { centreDistance, planetaryProblems, planetarySpeeds } from '../src/core/engineering';
import { matingPhase } from '../src/core/involute';
import { createGhostKit, createMaterialKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const kit = createMaterialKit();
const ring = { m: 2, z: 60, internal: true, outerD: 138, b: 14 } as const;
const plate = { D: 110, boreD: 22, b: 5, count: 3, pitchD: 84, pinD: 10.1, reliefD: 14 };
const backlash = 0.08;

it('keeps tips and roots on the correct side of the internal pitch circle', () => {
  const radii = ringProfilePoints(ring).map(([x,y]) => Math.hypot(x,y));
  expect(Math.min(...radii)).toBeCloseTo(58);
  expect(Math.max(...radii)).toBeCloseTo(62.5);
  const ghost = new MeshBasicMaterial(), k = createGhostKit(ghost);
  for (const mesh of [buildCarrier(plate, k), buildRingGear(ring, k)]) {
    expect(mesh.material).toBe(ghost);
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(8000);
  }
});

it('keeps the orbiting planet clear of both gears at every sampled angle', () => {
  expect(planetaryProblems(24,18,60,3)).toEqual([]);
  const gear = { m: 2, b: 12, boreD: 14 };
  const sun = buildGear({ ...gear, z: 24 }, kit, 0, backlash);
  const planet = buildGear({ ...gear, z: 18 }, kit, matingPhase(18), backlash);
  const annulus = buildRingGear(ring, kit, 0, backlash);
  const { carrier } = planetarySpeeds(24, 60, { sun: 700, ring: 0 });
  expect(carrier).toBe(200);
  // All three locations are equivalent because 24, 18 and 60 are divisible by three.
  const orbit = centreDistance(2, 24, 18);
  for (let i = 0; i <= 12; i++) {
    const theta = i * 2 * Math.PI / (12 * ring.z);
    sun.rotation.z = theta * 700 / carrier;
    planet.position.set(orbit * Math.cos(theta), orbit * Math.sin(theta), 0);
    planet.rotation.z = theta * (1 - 60 / 18);
    expect(surfaceGap(planet, annulus), 'ring sample ' + i).toBeGreaterThan(0.01);
    expect(surfaceGap(planet, sun), 'sun sample ' + i).toBeGreaterThan(0.01);
  }
  annulus.rotation.z = Math.PI / ring.z;
  expect(surfaceGap(planet, annulus)).toBe(0);
}, 30000);

it('aligns the carrier holes to the orbit and leaves radial clearance for the pins', () => {
  const carrier = buildCarrier(plate, kit);
  const pin = buildPin({ d: 10, length: 20 }, kit);
  for (const [x,y] of carrierCentres(plate)) {
    expect(Math.hypot(x,y)).toBeCloseTo(42);
    pin.position.set(x,y,0);
    expect(surfaceGap(pin, carrier)).toBeCloseTo(0.05, 3);
  }
});

it('rejects holes breaking into each other and unsupported internal profiles', () => {
  expect(() => buildCarrier({ ...plate, pitchD: 35, reliefD: 25 }, kit)).toThrow();
  expect(() => buildCarrier({ ...plate, D: 95 }, kit)).toThrow();
  expect(() => buildRingGear({ ...ring, outerD: 125 }, kit)).toThrow();
  expect(() => buildRingGear({ ...ring, z: 24 }, kit)).toThrow();
  expect(() => buildRingGear({ ...ring, x: 0.1 }, kit)).toThrow();
  expect(() => buildRingGear(ring, kit, 0, 4)).toThrow();
});
