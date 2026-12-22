/**
 * Data-level quality checks on every registered mechanism (src/core/quality), and on deliberately broken data
 * to prove each check catches what it is meant to.
 */
import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { catalogue } from '../src/core/registry';
import type { Kinematics, Mechanism, QuizQuestion } from '../src/core/types';
import * as Q from '../src/core/quality';
import { GDT_NOTES } from '../src/ui/gdt';

const mechanisms = catalogue().filter((e): e is Mechanism => e.kind === 'mechanism');

describe('every registered mechanism', () => {
  for (const m of mechanisms) {
    it(`${m.id} passes the data checks`, () => {
      expect(Q.checkMechanism(m, { sharedNotes: Object.keys(GDT_NOTES) }).errors).toEqual([]);
    });
  }
});

const bg = (s: string) => ({ bg: s, en: s });

describe('the checks catch broken data', () => {
  it('quiz', () => {
    const bad: QuizQuestion[] = [
      { q: bg('A?'), options: [bg('x'), bg('x')], correct: 2, explain: bg('') },
      { q: bg('A?'), options: [bg('y')], correct: 0, explain: bg('ok') },
    ];
    const p = Q.checkQuiz(bad).join('\n');
    expect(p).toMatch(/not an option index/);
    expect(p).toMatch(/two options are the same/);
    expect(p).toMatch(/no explanation/);
    expect(p).toMatch(/repeats an earlier question/);
    expect(p).toMatch(/fewer than two options/);
  });
  it('kinematics', () => {
    const body = (id: string, axis: [number, number, number] = [0, 0, 1]) => ({ id, label: bg(id), origin: [0, 0, 0] as [number, number, number], axis });
    const loop: Kinematics = {
      input: 'a',
      output: 'c',
      bodies: [body('a'), body('b'), body('c')],
      links: [
        { kind: 'external-gear', from: 'a', to: 'b', zFrom: 20, zTo: 40 },
        { kind: 'external-gear', from: 'b', to: 'c', zFrom: 20, zTo: 20 },
        { kind: 'external-gear', from: 'a', to: 'c', zFrom: 20, zTo: 30 },
      ],
    };
    expect(Q.checkKinematics(loop).errors.join()).toMatch(/inconsistent/);
    const wrong: Kinematics = { input: 'a', output: 'x', bodies: [body('a', [0, 0, 2])], links: [{ kind: 'internal-gear', from: 'a', to: 'a', zFrom: 0, zTo: 12.5 }] };
    const e = Q.checkKinematics(wrong).errors.join('\n');
    expect(e).toMatch(/output body x does not exist/);
    expect(e).toMatch(/not a unit vector/);
    expect(e).toMatch(/links a to itself/);
    expect(e).toMatch(/zFrom = 0 must be > 0/);
    const loose: Kinematics = { input: 'a', output: 'b', bodies: [body('a'), body('b')], links: [] };
    expect(Q.checkKinematics(loose).errors.join()).toMatch(/not driven/);
  });
  it('translations, drafts and numbers', () => {
    const data = { a: { bg: 'Вал', en: 'Вал' }, b: { bg: 'Ос' }, c: { bg: `${Q.DRAFT_MARKER} Име`, en: 'Name' }, n: [1, NaN, Infinity] };
    expect(Q.checkInlineTranslations(data)).toHaveLength(2);
    expect(Q.checkDraftMarkers(data)).toEqual(['c: placeholder text "[draft] Име"']);
    expect(Q.checkNumbers(data)).toEqual(['n[1]: NaN', 'n[2]: Infinity']);
  });
  it('drawings', () => {
    const r = Q.checkDrawings([
      { id: 'd', title: bg('d'), render: () => '<svg><g data-note="a"/></svg>', notes: { b: { title: bg('b'), body: bg('b') } } },
      { id: 'd', title: bg('d'), render: () => 'nothing', notes: {} },
    ]);
    expect(r.errors.join('\n')).toMatch(/data-note "a" has no note/);
    expect(r.errors.join('\n')).toMatch(/duplicate id d/);
    expect(r.errors.join('\n')).toMatch(/no <svg>/);
    expect(r.warnings).toEqual(['drawings.d: note "b" is never shown']);
    expect(Q.checkDrawings([]).errors).toEqual(['drawings: none']);
  });
});
