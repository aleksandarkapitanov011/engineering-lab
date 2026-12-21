/**
 * Model generator (scripts/create-model.mjs): refuses what it must, and what it writes is a mechanism that
 * passes the data checks and the lesson checks for both templates.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TYPES, boundNames, camel, createModel, planModel } from '../scripts/create-model.mjs';
import { checkMechanism, DRAFT_MARKER } from '../src/core/quality';
import { checkLesson, type LessonDef } from '../src/core/education';
import { createMaterialKit } from '../src/three/materials';
import type { Mechanism } from '../src/core/types';

const root = resolve(__dirname, '..');
const written: string[] = [];

afterAll(() => {
  for (const p of written) rmSync(join(root, p), { recursive: true, force: true });
});

describe('model generator', () => {
  it.each(['class', 'switch', 'enum', 'interface', 'await', 'undefined'])('refuses the reserved word "%s" as an id', (id) => {
    expect(() => planModel({ id }, root)).toThrow(/reserved word/);
  });

  it.each([
    ['theory', 'src/mechanisms/theory/index.ts'], // import { theory } from './theory'
    ['quiz', 'src/mechanisms/quiz/index.ts'],
    ['make-parts', 'src/mechanisms/make-parts/index.ts'],
    ['check-mechanism', 'tests/check-mechanism.test.ts'],
    ['lesson', 'tests/lesson.test.ts'],
    ['expect', 'tests/expect.test.ts'],
    ['register-entry', 'src/mechanisms/index.ts'],
  ])('refuses "%s": its identifier collides with a name bound in %s', (id, file) => {
    expect(() => planModel({ id }, root)).toThrow(new RegExp(`already binds`));
    expect(() => planModel({ id }, root)).toThrow(file);
  });

  it('accepts an id whose identifier is only a prefix of a bound name', () => {
    expect(() => planModel({ id: 'theory-rig' }, root)).not.toThrow();
    expect(() => planModel({ id: 'quizzical-cam' }, root)).not.toThrow();
  });

  it('finds every kind of binding the templates use', () => {
    const names = boundNames(
      "import type { A, B as C } from 'x';\nimport * as NS from 'y';\nimport D from 'z';\n" +
        'export const E = 1;\nfunction f(g: number, h = 2) {}\nconst { i, j: k } = o;\nfor (const l of m) {}\n' +
        'xs.map((n) => n);\nys.map(q => q);',
    );
    for (const n of ['A', 'C', 'NS', 'D', 'E', 'f', 'g', 'h', 'i', 'k', 'l', 'n', 'q']) expect(names, n).toContain(n);
    for (const n of ['B', 'j', 'number']) expect(names, n).not.toContain(n);
  });

  it('plans the files of a new model without writing', () => {
    const plan = planModel({ id: 'demo-press' }, root);
    expect(plan.files.map((f) => f.path)).toEqual([
      'src/mechanisms/demo-press/params.ts',
      'src/mechanisms/demo-press/kinematics.ts',
      'src/mechanisms/demo-press/parts.ts',
      'src/mechanisms/demo-press/assembly.ts',
      'src/mechanisms/demo-press/drawings/index.ts',
      'src/mechanisms/demo-press/theory.ts',
      'src/mechanisms/demo-press/quiz.ts',
      'src/mechanisms/demo-press/lesson.ts',
      'src/mechanisms/demo-press/index.ts',
      'tests/demo-press.test.ts',
      'docs/models/demo-press.md',
    ]);
    expect(existsSync(join(root, 'src/mechanisms/demo-press'))).toBe(false);
    expect(plan.notes.join('\n')).toMatch(/registerEntry\(demoPress\)/);
    expect(camel('planetary-gear-set')).toBe('planetaryGearSet');
  });

  it('refuses a taken id, a bad id, an unknown type or folder', () => {
    expect(() => planModel({ id: 'spur-gear' }, root)).toThrow(/already used/);
    expect(() => planModel({ id: 'Planetary_Gear' }, root)).toThrow(/kebab-case/);
    expect(() => planModel({ id: 'x', type: 'warp-drive' as never }, root)).toThrow(/type must be/);
    expect(() => planModel({ id: 'x', category: 'nope' }, root)).toThrow(/unknown category/);
  });

  it('notes a teaser with the same id instead of refusing it', () => {
    // The catalogue lists only ready models now: a small catalogue with one teaser stands in for it.
    const fixture = mkdtempSync(join(tmpdir(), 'catalogue-'));
    try {
      mkdirSync(join(fixture, 'src/mechanisms'), { recursive: true });
      writeFileSync(
        join(fixture, 'src/mechanisms/index.ts'),
        "registerCategory({ id: 'gears' });\nregisterEntry({\n  kind: 'teaser',\n  id: 'planetary',\n  category: 'gears',\n});\n",
      );
      expect(planModel({ id: 'planetary' }, fixture).notes[0]).toMatch(/teaser "planetary"/);
    } finally {
      rmSync(fixture, { recursive: true, force: true });
    }
  });

  for (const type of TYPES) {
    it(`writes a ${type} model that passes its checks and never overwrites`, async () => {
      const id = `zz-selftest-${type}`;
      written.push(`src/mechanisms/${id}`, `tests/${id}.test.ts`, `docs/models/${id}.md`);
      createModel({ id, type: type as 'gear-pair' | 'single-shaft' }, root);
      expect(() => createModel({ id, type: type as 'gear-pair' }, root)).toThrow();

      const mod = (await import(pathToFileURL(join(root, `src/mechanisms/${id}/index.ts`)).href)) as Record<string, unknown>;
      const { lesson } = (await import(pathToFileURL(join(root, `src/mechanisms/${id}/lesson.ts`)).href)) as { lesson: LessonDef };
      const m = mod[camel(id)] as Mechanism;
      expect(mod.STATUS).toBe('draft');
      const draft = checkMechanism(m, { inlineEnglish: true, allowDraft: true });
      expect(draft.errors).toEqual([]);
      // Registered as it is, it would be refused: the placeholder text is an error then.
      expect(checkMechanism(m).errors.some((e) => e.includes(DRAFT_MARKER))).toBe(true);
      expect(checkLesson(lesson)).toEqual([]);
      for (const p of m.parts) expect(p.build({ materials: createMaterialKit() })).toBeTruthy();
    });
  }
});
