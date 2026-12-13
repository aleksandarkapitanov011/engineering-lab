/** Check every playable catalogue entry across the four tabs, including newly registered mechanisms. */
import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { catalogue, getMechanism } from '../src/core/registry';
import { validateSteps } from '../src/core/assembly';
import { solveSpeeds } from '../src/core/kinematics';
import { GDT_NOTES } from '../src/ui/gdt';

const requested = process.env.ENGINEERING_LAB_CHECK_ID;
if (requested) {
  it(`registers ${requested} as a playable mechanism`, () => {
    expect(getMechanism(requested), `Missing mechanism or teaser only: ${requested}`).toBeDefined();
  });
}

function uniqueIds(items: { id: string }[]): Set<string> {
  const ids = new Set(items.map((item) => item.id));
  expect(ids.size).toBe(items.length);
  for (const id of ids) expect(id.trim()).not.toBe('');
  return ids;
}

for (const m of catalogue()) {
  if (m.kind !== 'mechanism') continue;
  describe(m.id, () => {
    it('connects the parts and motion rigs to known bodies and produces finite speeds', () => {
      const parts = uniqueIds(m.parts);
      const bodies = uniqueIds(m.kinematics.bodies);
      expect(parts.size).toBeGreaterThan(0);
      expect(bodies.has(m.kinematics.output)).toBe(true);
      for (const part of m.parts) {
        if (part.body) expect(bodies.has(part.body), part.id).toBe(true);
      }
      for (const link of m.kinematics.links) {
        expect(bodies.has(link.from), link.from).toBe(true);
        expect(bodies.has(link.to), link.to).toBe(true);
      }
      for (const motion of m.motions ?? []) {
        uniqueIds(motion.rigs);
        for (const rig of motion.rigs) {
          for (const id of rig.parts) expect(parts.has(id), id).toBe(true);
          for (const id of rig.bodies ?? []) expect(bodies.has(id), id).toBe(true);
        }
      }
      for (const rpm of [0, m.maxInputRpm]) {
        const speeds = solveSpeeds(m.kinematics, rpm);
        for (const id of bodies) expect(Number.isFinite(speeds.get(id)), id).toBe(true);
      }
    });

    it('has a reachable assembly step for each removable part', () => {
      const fixed = m.parts.filter((p) => p.fixed).map((p) => p.id);
      const removable = m.parts.filter((p) => !p.fixed).map((p) => p.id);
      expect(m.assembly.steps.length).toBeGreaterThan(0);
      expect(validateSteps(m.assembly.steps, fixed)).toEqual([]);
      expect(m.assembly.steps.map((s) => s.partId).sort()).toEqual(removable.sort());
    });

    it('renders technical sheets with valid note links and finite dimensions', () => {
      expect(uniqueIds(m.drawings).size).toBeGreaterThan(0);
      for (const sheet of m.drawings) {
        const svg = sheet.render();
        expect(svg, sheet.id).toMatch(/<svg\b/);
        expect(svg, sheet.id).not.toMatch(/\b(?:NaN|Infinity)\b/);
        for (const [, key] of svg.matchAll(/data-note=["']([^"']+)["']/g)) {
          expect(sheet.notes[key] ?? GDT_NOTES[key], `${sheet.id} / ${key}`).toBeDefined();
        }
      }
    });

    it('provides illustrated lessons and answerable questions with explanations', () => {
      expect(uniqueIds(m.theory).size).toBeGreaterThan(0);
      for (const page of m.theory) {
        expect(page.sentences.length, page.id).toBeGreaterThan(0);
        expect(page.illustration).toBeTypeOf('function');
      }
      expect(m.quiz.length).toBeGreaterThan(0);
      for (const q of m.quiz) {
        expect(q.options.length).toBeGreaterThan(1);
        expect(Number.isInteger(q.correct) && !!q.options[q.correct], q.q.bg).toBe(true);
        expect(q.explain.bg.trim()).not.toBe('');
      }
    });
  });
}
