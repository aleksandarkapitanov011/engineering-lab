/** The assembly game of the fighter jet: from the skeleton to the finished aircraft, and back. */
import { describe, expect, it } from 'vitest';
import { AssemblyEngine, type GameMode } from '../src/core/assembly';
import { assembly, gameSpec } from '../src/mechanisms/fighter-jet/assembly';
import { BODIES } from '../src/mechanisms/fighter-jet/engine';
import { S } from '../src/mechanisms/fighter-jet/params';
import { SKIN, makeParts } from '../src/mechanisms/fighter-jet/parts';

const parts = makeParts();
const { steps } = assembly;
const order = steps.map((s) => s.partId);
const game = (mode: GameMode = 'assemble'): AssemblyEngine => new AssemblyEngine(steps, parts.filter((p) => p.fixed).map((p) => p.id), mode);
const mirror = (id: string): string => (order.includes(id.replace(/R$/, 'L')) ? id.replace(/R$/, 'L') : id);

describe('fighter jet: assembly', () => {
  it('goes together in the listed order and comes apart in the reverse one', () => {
    const on = game();
    for (const id of order) expect(on.tryInstall(id).ok, id).toBe(true);
    expect([on.isComplete(), on.mistakes, on.skipped().length]).toEqual([true, 0, 0]);
    const off = game('disassemble');
    for (const id of [...order].reverse()) expect(off.tryRemove(id).ok, id).toBe(true);
    expect([off.isComplete(), off.mistakes]).toEqual([true, 0]);
  });

  it('starts from the skeleton: no skin yet, and all of it comes on or after the fuselage', () => {
    const e = game();
    for (const id of SKIN) expect(e.isInstalled(id), id).toBe(false);
    for (const id of ['frames', 'cockpit', 'engineWiring', 'trunkR', 'bypassR', 'ductL', 'noseBay']) expect(e.isInstalled(id), id).toBe(true);
    for (const id of SKIN.filter((x) => x !== 'fuselage')) expect(e.canInstall(id), id).toBe(false);
    for (const id of ['wingTankR', 'wingTankL', 'spoolL', 'engineL', 'fuselage']) e.tryInstall(id);
    expect(['wingR', 'finR', 'intakeR', 'antennas'].map((id) => e.canInstall(id))).toEqual([true, false, true, true]);
  });

  it('has the same order and the mirrored way in on both sides', () => {
    for (const s of steps.filter((x) => mirror(x.partId) !== x.partId)) {
      const other = steps.find((x) => x.partId === mirror(s.partId))!;
      expect([...other.requires].sort(), s.partId).toEqual(s.requires.map(mirror).sort());
      const [a, b] = [gameSpec(s.partId, 1), gameSpec(other.partId, 1)];
      if (a.fixed || b.fixed) throw new Error(s.partId);
      expect(b.approach.map((v) => v + 0), s.partId).toEqual([a.approach[0], a.approach[1], -a.approach[2] + 0]);
    }
  });

  it('brings every part in from outside; the left rotor from behind, along its own axis', () => {
    for (const p of parts) {
      if (p.fixed) expect(p.approach, p.id).toBeUndefined();
      else expect(Math.hypot(...p.approach!) / S, p.id).toBeGreaterThan(200);
    }
    const spool = parts.find((p) => p.id === 'spoolL')!;
    expect(BODIES.some((b) => b.id === spool.body)).toBe(true);
    const [x, y, z] = spool.approach!; // (z of its frame runs forwards along the axis)
    expect(z).toBeLessThan(0);
    expect(Math.hypot(x, y) / -z).toBeLessThan(0.1);
  });

  it('can be finished without the radar and the parachute, and says what follows', () => {
    const e = game();
    for (const id of order.filter((x) => x !== 'radar' && x !== 'parachute')) expect(e.tryInstall(id).ok, id).toBe(true);
    expect(e.isComplete()).toBe(true);
    expect(e.skipped()).toEqual(['radar', 'parachute']);
    expect(e.checkInstall('radar')).toMatchObject({ ok: false, reason: 'skipped' });
    for (const s of steps.filter((x) => x.optional)) expect(s.optional!.consequence.en!.length).toBeGreaterThan(60);
  });

  it('asks questions with one right answer and a reason for each, on one side only', () => {
    const asked = steps.flatMap((s) => [s.mount, s.dismount].filter((q) => !!q).map((q) => ({ id: s.partId, q })));
    expect(asked.length).toBeGreaterThan(20);
    for (const { id, q } of asked) {
      expect(id, id).not.toMatch(/^(?!engine|spool).*[a-z]L$/);
      expect(q.filter((c) => c.ok).length, id).toBe(1);
      expect(q.length, id).toBeGreaterThan(1);
      for (const c of q) for (const text of [c.label, c.why]) expect([!!text.bg, !!text.en], id).toEqual([true, true]);
    }
  });
});
