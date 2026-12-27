/** Check every playable catalogue entry across the four tabs, including newly registered mechanisms. */
import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { catalogue, getMechanism } from '../src/core/registry';
import { solveSpeeds } from '../src/core/kinematics';
import { GDT_NOTES } from '../src/ui/gdt';

const requested = process.env.ENGINEERING_LAB_CHECK_ID;
if (requested) {
  it(`registers ${requested} as a playable mechanism`, () => {
    expect(getMechanism(requested), `Missing mechanism or teaser only: ${requested}`).toBeDefined();
  });
}

// quality.test.ts checks uniqueness for catalogue data. Motion rigs are local to each motion.
function nonBlankIds(items: { id: string }[]): Set<string> {
  const ids = new Set(items.map((item) => item.id));
  for (const id of ids) expect(id.trim()).not.toBe('');
  return ids;
}

for (const m of catalogue()) {
  if (m.kind !== 'mechanism') continue;
  describe(m.id, () => {
    it('connects the parts and motion rigs to known bodies and produces finite speeds', () => {
      const parts = nonBlankIds(m.parts);
      const bodies = nonBlankIds(m.kinematics.bodies);
      expect(parts.size).toBeGreaterThan(0);
      for (const motion of [...(m.motions ?? []), ...(m.setup ? [m.setup.motion] : [])]) {
        expect(nonBlankIds(motion.rigs).size).toBe(motion.rigs.length);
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

    if (m.setup) {
      it('offers settings with ids of their own, defaults inside the limits, and presets that name them', () => {
        const s = m.setup!;
        const all = [...s.groups.flatMap((g) => g.params), ...s.params];
        expect(nonBlankIds(all).size).toBe(all.length);
        expect(nonBlankIds(s.groups).size).toBe(s.groups.length);
        const allowed = (id: string, v: number): boolean => {
          const p = all.find((q) => q.id === id);
          return !!p && (p.kind === 'choice' ? p.options!.includes(v) : v >= p.min! && v <= p.max!);
        };
        for (const p of all) expect(allowed(p.id, p.default), p.id).toBe(true);
        for (const pr of s.presets) for (const [id, v] of Object.entries(pr.values)) expect(allowed(id, v), id).toBe(true);
      });
    }

    it('assembles each removable part exactly once', () => {
      const removable = m.parts.filter((p) => !p.fixed).map((p) => p.id);
      expect(m.assembly.steps.length).toBeGreaterThan(0);
      expect(m.assembly.steps.map((s) => s.partId).sort()).toEqual(removable.sort());
    });

    it('renders technical sheets with valid note links and finite dimensions', () => {
      nonBlankIds(m.drawings);
      for (const sheet of m.drawings) {
        const svg = sheet.render();
        expect(svg, sheet.id).toMatch(/<svg\b/);
        expect(svg, sheet.id).not.toMatch(/\b(?:NaN|Infinity)\b/);
        // The shared data validator already checks double-quoted note links.
        for (const [, key] of svg.matchAll(/data-note='([^']+)'/g)) {
          expect(sheet.notes[key] ?? GDT_NOTES[key], `${sheet.id} / ${key}`).toBeDefined();
        }
      }
    });

    it('provides illustrations and a playable quiz', () => {
      nonBlankIds(m.theory);
      for (const page of m.theory) {
        expect(page.illustration).toBeTypeOf('function');
      }
      expect(m.quiz.length).toBeGreaterThan(0);
      // An in-range index can still point at a hole in a sparse array.
      for (const q of m.quiz) expect(q.options[q.correct], q.q.bg).toBeTruthy();
    });
  });
}
