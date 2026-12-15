/** Sample the crank and cam through full revolutions using the actual mesh surfaces. */
import { expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial } from 'three';
import * as p from '../src/components3d';
import { createGhostKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const ghost = new MeshBasicMaterial(), kit = createGhostKit(ghost);
const crankSpec = { throwR: 18, pinD: 12, journalD: 14, journalLength: 10, webWidth: 6, rodGap: 8.6 };
const pistonSpec = { D: 40, rodGap: 9, pinBore: 8.3 };
const rodSpec = { length: 60, bigBore: 12.3, smallBore: 8.3, width: 8 };
const camSpec = { length: 34, width: 10, lobeD: 20, journalD: 10, lift: 6 };
const valveSpec = { headD: 20, stemD: 5, length: 45, tappetD: 14 };

it('clears both pins, the webs and the piston at 30 degree intervals', () => {
  const crank = p.buildCrankshaft(crankSpec, kit), piston = p.buildPiston(pistonSpec, kit);
  const pin = p.buildPin({ d: 8, length: 33 }, kit), rod = p.buildConnectingRod(rodSpec, kit);
  for (let i = 0; i <= 12; i++) {
    const angle = crank.rotation.z = Math.PI * i / 6;
    const x = -18 * Math.sin(angle), y = 18 * Math.cos(angle);
    rod.position.set(x,y,0);
    rod.rotation.z = Math.asin(x / 60);
    pin.position.y = piston.position.y = y + Math.sqrt(60 ** 2 - x ** 2);
    for (const other of [crank, piston, pin]) {
      expect(surfaceGap(rod, other), `rod clearance at step ${i}`).toBeGreaterThan(0.12);
    }
    expect(surfaceGap(pin, piston)).toBeGreaterThan(0.12);
    expect(surfaceGap(crank, piston)).toBeGreaterThan(0.5);
  }
  rod.position.z = 0.6;
  expect(surfaceGap(rod, crank)).toBe(0);
}, 20000);

it('maintains the flat follower gap throughout eccentric lift', () => {
  const cam = p.buildCamshaft(camSpec, kit), valve = p.buildValve(valveSpec, kit);
  for (let i = 0; i <= 24; i++) {
    cam.rotation.z = i * Math.PI / 12;
    valve.position.y = -45 - 10 - 3 * Math.cos(cam.rotation.z) - 0.05;
    const gap = surfaceGap(cam, valve);
    expect(gap).toBeGreaterThan(0.049);
    expect(gap).toBeLessThan(0.063);
  }
  valve.position.y += 0.1;
  expect(surfaceGap(cam, valve)).toBe(0);
});

it('uses the assembly material and rejects impossible bores and shoulders', () => {
  for (const part of [p.buildPiston(pistonSpec, kit), p.buildConnectingRod(rodSpec, kit),
    p.buildCrankshaft(crankSpec, kit), p.buildCamshaft(camSpec, kit), p.buildValve(valveSpec, kit)]) {
    part.traverse(m => { if (m instanceof Mesh) expect(m.material).toBe(ghost); });
  }
  expect(() => p.buildPiston({ ...pistonSpec, pinBore: 19 }, kit)).toThrow();
  expect(() => p.buildConnectingRod({ ...rodSpec, length: 10 }, kit)).toThrow();
  expect(() => p.buildCrankshaft({ ...crankSpec, rodGap: 0 }, kit)).toThrow();
  expect(() => p.buildCamshaft({ ...camSpec, lift: 12 }, kit)).toThrow();
  expect(() => p.buildValve({ ...valveSpec, stemD: 15 }, kit)).toThrow();
});
