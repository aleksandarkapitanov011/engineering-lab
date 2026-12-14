/**
 * Educational content of a mechanism at three levels (beginner, intermediate, engineer): the sections of a
 * lesson, formulas with their symbols and units, worked examples and exercises whose numbers are recomputed by
 * code, and leveled quiz questions. Pure data and checks: the UI that shows it is a separate step
 * (docs/education-framework.md).
 */
import type { LText, QuizQuestion } from '../types';
import { checkQuiz } from '../quality';

export const LEVELS = ['beginner', 'intermediate', 'engineer'] as const;
export type Level = (typeof LEVELS)[number];

/** The sections of a lesson, in reading order. */
export const LESSON_SECTIONS = [
  'what',
  'purpose',
  'components',
  'principle',
  'sequence',
  'formulas',
  'examples',
  'applications',
  'advantages',
  'disadvantages',
  'failures',
  'diagnostics',
  'maintenance',
  'exercises',
] as const;
export type SectionId = (typeof LESSON_SECTIONS)[number];

/** Sections every lesson must have text in (the others may follow later). */
export const REQUIRED_SECTIONS: readonly SectionId[] = ['what', 'purpose', 'components', 'principle'];

/** Sections whose content is structured data, not paragraphs. */
const DATA_SECTIONS: readonly SectionId[] = ['formulas', 'examples', 'exercises'];

/** A paragraph shown from `level` upwards (beginner by default). */
export interface Paragraph {
  text: LText;
  level?: Level;
}

/** A symbol of a formula: its meaning and unit (the unit as printed, e.g. 'N·m', 'rpm', '–'). */
export interface SymbolDef {
  symbol: string;
  meaning: LText;
  unit: string;
}

export interface FormulaEntry {
  id: string;
  name: LText;
  /** The formula as printed, e.g. 'T = 9549 · P / n'. */
  expression: string;
  symbols: SymbolDef[];
  level: Level;
  /** Where it comes from: a standard or a textbook, when it is not elementary. */
  source?: string;
}

/** A value with its unit, as printed. */
export interface Quantity {
  symbol: string;
  value: number;
  unit: string;
}

/**
 * A worked example: the given values, the steps in words and the answer. `compute` recomputes the answer
 * from `given` with the engineering library, so a typo in the text cannot survive the tests.
 */
export interface WorkedExample {
  id: string;
  title: LText;
  level: Level;
  given: Quantity[];
  steps: LText[];
  answer: Quantity;
  /** Relative tolerance between the printed answer and the computed one (default 0.5 %). */
  tolerance?: number;
  compute(given: Record<string, number>): number;
}

/** A practical exercise: the user enters a number; `solve` gives the expected one. */
export interface Exercise {
  id: string;
  level: Level;
  prompt: LText;
  given: Quantity[];
  /** Symbol and unit of the expected answer. */
  answer: { symbol: string; unit: string };
  /** Relative tolerance accepted from the user (default 2 %). */
  tolerance?: number;
  hint?: LText;
  explain: LText;
  solve(given: Record<string, number>): number;
}

export interface LeveledQuestion extends QuizQuestion {
  level: Level;
}

export interface LessonDef {
  sections: Partial<Record<SectionId, Paragraph[]>>;
  formulas: FormulaEntry[];
  examples: WorkedExample[];
  exercises: Exercise[];
  quiz: LeveledQuestion[];
}

const rank = (l: Level | undefined): number => LEVELS.indexOf(l ?? 'beginner');

/** The lesson as seen at one level: everything up to and including that level. */
export function lessonAt(lesson: LessonDef, level: Level): LessonDef {
  const keep = <T extends { level?: Level }>(xs: readonly T[]): T[] => xs.filter((x) => rank(x.level) <= rank(level));
  const sections: LessonDef['sections'] = {};
  for (const [id, paras] of Object.entries(lesson.sections) as [SectionId, Paragraph[]][]) {
    const kept = keep(paras);
    if (kept.length) sections[id] = kept;
  }
  return {
    sections,
    formulas: keep(lesson.formulas),
    examples: keep(lesson.examples),
    exercises: keep(lesson.exercises),
    quiz: keep(lesson.quiz),
  };
}

const asRecord = (qs: readonly Quantity[]): Record<string, number> => Object.fromEntries(qs.map((q) => [q.symbol, q.value]));

/**
 * Checks a lesson: required sections, unique ids, symbols with units, every worked example and exercise
 * recomputed, and a valid quiz with questions at every level.
 */
export function checkLesson(lesson: LessonDef): string[] {
  const out: string[] = [];
  for (const id of REQUIRED_SECTIONS) if (!lesson.sections[id]?.length) out.push(`lesson: section "${id}" is empty`);
  for (const id of DATA_SECTIONS) if (lesson.sections[id]) out.push(`lesson: "${id}" is data, not paragraphs`);
  const unique = (kind: string, ids: string[]): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) out.push(`lesson: duplicate ${kind} id ${id}`);
      seen.add(id);
    }
  };
  unique('formula', lesson.formulas.map((f) => f.id));
  unique('example', lesson.examples.map((e) => e.id));
  unique('exercise', lesson.exercises.map((e) => e.id));
  for (const f of lesson.formulas) {
    if (!f.expression.trim()) out.push(`lesson.formulas.${f.id}: no expression`);
    if (f.symbols.length === 0) out.push(`lesson.formulas.${f.id}: no symbols explained`);
    for (const s of f.symbols) if (!s.unit.trim()) out.push(`lesson.formulas.${f.id}: symbol ${s.symbol} has no unit (use '–' for none)`);
  }
  for (const e of lesson.examples) {
    if (e.steps.length === 0) out.push(`lesson.examples.${e.id}: no steps`);
    const got = e.compute(asRecord(e.given));
    const tol = e.tolerance ?? 0.005;
    if (!Number.isFinite(got)) out.push(`lesson.examples.${e.id}: compute() gives ${got}`);
    else if (Math.abs(got - e.answer.value) > tol * Math.max(Math.abs(got), 1e-12))
      out.push(`lesson.examples.${e.id}: printed answer ${e.answer.value} ${e.answer.unit}, computed ${got}`);
  }
  for (const x of lesson.exercises) {
    const got = x.solve(asRecord(x.given));
    if (!Number.isFinite(got)) out.push(`lesson.exercises.${x.id}: solve() gives ${got}`);
    if (!x.answer.unit.trim()) out.push(`lesson.exercises.${x.id}: the answer has no unit (use '–' for none)`);
  }
  out.push(...checkQuiz(lesson.quiz).map((s) => `lesson.${s}`));
  for (const level of LEVELS) if (!lesson.quiz.some((q) => q.level === level)) out.push(`lesson.quiz: no question at level ${level}`);
  return out;
}

/** Whether a user's answer to an exercise is right, within its tolerance. */
export function isExerciseAnswerRight(x: Exercise, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  const want = x.solve(asRecord(x.given));
  return Math.abs(value - want) <= (x.tolerance ?? 0.02) * Math.max(Math.abs(want), 1e-12);
}
