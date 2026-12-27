/** The cockpit that the fighter jet's Model tab opens alone (Mechanism.closer), and the cover behind the seat. */
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { solveSpeeds } from '../src/core/kinematics';
import { getMechanism } from '../src/core/registry';
import { fighterJet } from '../src/mechanisms/fighter-jet';
import { HOLE, HOLES, onDeck, rearDeck } from '../src/mechanisms/fighter-jet/deck';
import { OPEN, SWING, motions, opened, stick } from '../src/mechanisms/jet-cockpit/motion';
import { PEDALS } from '../src/mechanisms/fighter-jet/parts';
import { SECTION } from '../src/mechanisms/jet-cockpit/section';
import { readHeader, unzip } from '../src/three/partsPack';

const way = fighterJet.closer!.find((c) => c.mechanism.id === 'jet-cockpit')!;
const cockpit = way.mechanism;

describe('the cockpit on its own', () => {
  it('is reached from the jet only, with a pack of its own', () => {
    expect(getMechanism(cockpit.id)).toBeUndefined();
    expect(cockpit.preload).toBeDefined();
    expect(way.label).toEqual({ bg: 'Кабина', en: 'Cockpit' });
    // Nothing turns, so the Model tab shows no speed.
    expect(cockpit.maxInputRpm).toBe(0);
    expect([...solveSpeeds(cockpit.kinematics, 0).values()]).toEqual([0]);
  });

  it('has parts with their own names, texts and figures', () => {
    for (const key of ['id', 'bg', 'en'] as const) {
      const all = cockpit.parts.map((p) => (key === 'id' ? p.id : p.meta.name[key]));
      expect(new Set(all).size, key).toBe(all.length);
    }
    for (const p of cockpit.parts) {
      expect(p.meta.func.bg.length, p.id).toBeGreaterThan(15);
      expect(p.meta.func.en!.length, p.id).toBeGreaterThan(15);
      expect(p.meta.dims.length, p.id).toBeGreaterThan(0);
      for (const d of p.meta.dims) expect(d.value, `${p.id}: ${d.label.en}`).not.toMatch(/NaN|undefined|Infinity/);
      expect(Math.hypot(...p.explode.offset), p.id).toBeGreaterThan(0);
    }
    const ids = new Set(cockpit.parts.map((p) => p.id));
    for (const t of cockpit.toggles!) for (const id of t.parts) expect(ids, t.id).toContain(id);
    for (const m of cockpit.motions!) for (const r of m.rigs) for (const id of r.parts) expect(ids, m.id).toContain(id);
  });

  it('names no maker and no type', () => {
    const texts = JSON.stringify([cockpit.title, cockpit.subtitle, cockpit.loadingTips, cockpit.parts.map((p) => p.meta), motions.map((m) => [m.label, m.caption])]);
    expect(texts).not.toMatch(/mig|миг-|klimov|sukhoi|ASP-|zvezda|mikoyan/i);
  });

  it('is light enough for a phone', async () => {
    const file = readFileSync('public/models/jet-cockpit.pack');
    expect(file.length).toBeLessThan(1.5e6);
    expect(statSync('public/models/fighter-jet.pack').size).toBeLessThan(4e6);
    const { header } = readHeader(await unzip(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer));
    expect(Object.keys(header.parts)).toHaveLength(cockpit.parts.length);
  });

  it('is closed where the script cuts it out of the jet', () => {
    const script = readFileSync('scripts/compress-jet.mjs', 'utf8');
    expect(script).toContain(`const SECTION = [${SECTION.join(', ')}]`);
  });
});

describe('motions of the cockpit', () => {
  const rig = new THREE.Group();
  const [R, L] = [new THREE.Group(), new THREE.Group()];
  R.name = PEDALS.R;
  L.name = PEDALS.L;
  const pedals = new THREE.Group().add(R, L);
  const angle = (): number => THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(rig.quaternion.w))));
  const pose = (id: string, t: number): void => motions.find((m) => m.id === id)!.pose(t, () => rig, () => pedals);

  it.each(motions.map((m) => [m.id, m.duration]))('%s begins and ends at rest', (id, duration) => {
    for (const t of [0, duration as number]) {
      pose(id as string, t);
      expect(angle()).toBeLessThan(1e-3);
      expect(rig.position.length()).toBeLessThan(1e-6);
      expect(Math.abs(R.rotation.z) + Math.abs(L.rotation.z)).toBeLessThan(1e-6);
    }
  });

  it('opens the canopy to its full angle', () => {
    expect(opened(4.4)).toBe(1);
    pose('canopy', 4.4);
    expect(angle()).toBeCloseTo(OPEN, 3);
  });

  it('moves the pedals against each other and keeps the stick within its travel', () => {
    for (let t = 0; t <= 8; t += 0.1) {
      pose('controls', t);
      expect(R.rotation.z + L.rotation.z).toBeCloseTo(0, 9);
      expect(Math.abs(THREE.MathUtils.radToDeg(R.rotation.z))).toBeLessThanOrEqual(SWING.pedal + 1e-6);
      expect(Math.max(Math.abs(stick(t).back), Math.abs(stick(t).side))).toBeLessThanOrEqual(1);
    }
  });
});

describe('the cover behind the seat', () => {
  it('has real holes: a ray through the middle of one meets only the tray below', () => {
    expect(HOLES).toBeGreaterThan(150);
    const sheet = rearDeck(true).cabin![0];
    const mesh = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const hits = (x: number, v: number): number => {
      const [from, to] = [onDeck(x, v, 30), onDeck(x, v, -4)].map((p) => new THREE.Vector3(...p));
      const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to));
      return ray.intersectObject(mesh).length;
    };
    expect(hits(7312 + 13, 0)).toBe(0);
    expect(hits(7312 + 13 + HOLE + 4, 3)).toBeGreaterThan(0);
  });

  it('is the same on both sides', () => {
    for (const x of [7100, 7300, 7600]) {
      const [a, b] = [onDeck(x, 250), onDeck(x, -250)];
      expect(a[1]).toBeCloseTo(b[1], 6);
      expect(a[2]).toBeCloseTo(-b[2], 6);
    }
  });
});
