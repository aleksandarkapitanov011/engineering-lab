/** Educational framework: level filtering and the lesson checks, on a small lesson about a gear pair. */
import { describe, expect, it } from 'vitest';
import { checkLesson, isExerciseAnswerRight, lessonAt, type LessonDef } from '../src/core/education';
import { gearRatio, outputSpeed, torqueFromPower } from '../src/core/engineering';

const t = (bg: string, en: string) => ({ bg, en });

const lesson: LessonDef = {
  sections: {
    what: [{ text: t('Две зъбни колела.', 'Two gears.') }],
    purpose: [{ text: t('Променя оборотите.', 'Changes the speed.') }],
    components: [{ text: t('Колела и валове.', 'Gears and shafts.') }],
    principle: [
      { text: t('Зъбите се търкалят.', 'The teeth roll.') },
      { text: t('Еволвентата пази отношението.', 'The involute keeps the ratio.'), level: 'engineer' },
    ],
  },
  formulas: [
    {
      id: 'ratio',
      name: t('Предавателно отношение', 'Ratio'),
      expression: 'i = z₂ / z₁',
      symbols: [{ symbol: 'z', meaning: t('брой зъби', 'number of teeth'), unit: '–' }],
      level: 'beginner',
    },
  ],
  examples: [
    {
      id: 'torque',
      title: t('Момент', 'Torque'),
      level: 'intermediate',
      given: [{ symbol: 'P', value: 1, unit: 'kW' }, { symbol: 'n', value: 1000, unit: 'rpm' }],
      steps: [t('T = 9549·P/n', 'T = 9549·P/n')],
      answer: { symbol: 'T', value: 9.55, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },
  ],
  exercises: [
    {
      id: 'n2',
      level: 'beginner',
      prompt: t('Колко са n₂?', 'What is n₂?'),
      given: [{ symbol: 'n1', value: 1200, unit: 'rpm' }, { symbol: 'z1', value: 18, unit: '–' }, { symbol: 'z2', value: 54, unit: '–' }],
      answer: { symbol: 'n₂', unit: 'rpm' },
      explain: t('n₂ = n₁·z₁/z₂', 'n₂ = n₁·z₁/z₂'),
      solve: (g) => outputSpeed(g.n1, gearRatio(g.z1, g.z2)),
    },
  ],
  quiz: (['beginner', 'intermediate', 'engineer'] as const).map((level, i) => ({
    level,
    q: t(`Въпрос ${i}?`, `Question ${i}?`),
    options: [t('да', 'yes'), t('не', 'no')],
    correct: 0,
    explain: t('Защото.', 'Because.'),
  })),
};

describe('education', () => {
  it('a complete lesson passes', () => {
    expect(checkLesson(lesson)).toEqual([]);
  });
  it('filters by level', () => {
    const b = lessonAt(lesson, 'beginner');
    expect(b.sections.principle).toHaveLength(1);
    expect(b.examples).toHaveLength(0);
    expect(b.quiz).toHaveLength(1);
    expect(lessonAt(lesson, 'engineer').sections.principle).toHaveLength(2);
  });
  it('checks the answers of exercises', () => {
    const x = lesson.exercises[0];
    expect(isExerciseAnswerRight(x, 400)).toBe(true);
    expect(isExerciseAnswerRight(x, 405)).toBe(true); // within 2 %
    expect(isExerciseAnswerRight(x, 420)).toBe(false);
    expect(isExerciseAnswerRight(x, NaN)).toBe(false);
  });
  it('catches a wrong printed answer, a missing section and a missing level', () => {
    const bad: LessonDef = {
      ...lesson,
      sections: { ...lesson.sections, purpose: [] },
      examples: [{ ...lesson.examples[0], answer: { symbol: 'T', value: 95.5, unit: 'N·m' } }],
      quiz: lesson.quiz.slice(0, 2),
    };
    const p = checkLesson(bad).join('\n');
    expect(p).toMatch(/section "purpose" is empty/);
    expect(p).toMatch(/printed answer 95.5 N·m, computed 9.549/);
    expect(p).toMatch(/no question at level engineer/);
  });
});
