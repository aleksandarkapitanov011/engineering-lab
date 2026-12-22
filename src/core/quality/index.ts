/**
 * Data-level quality checks of a Mechanism: what can be checked without a renderer (no geometry, no WebGL).
 * Geometry checks (collisions, floating parts, clearances) belong to the 3D side and are not repeated here.
 *
 * Every check returns a list of problems as plain English sentences that name the item; an empty list means
 * the check passed. `checkMechanism` runs them all.
 */
import { validateSteps } from '../assembly';
import { solveSpeeds } from '../kinematics';
import type {
  AssemblyDef,
  DrawingDef,
  Kinematics,
  LText,
  Mechanism,
  PartDef,
  QuizQuestion,
  TheoryPage,
} from '../types';

/** Marker the model generator puts in every placeholder text; a registered mechanism must not contain it. */
export const DRAFT_MARKER = '[draft]';

const CYRILLIC = /[Ѐ-ӿ]/;

export interface QualityReport {
  /** Must be fixed before the mechanism is registered. */
  errors: string[];
  /** Worth a look; does not block. */
  warnings: string[];
}

const isLText = (v: unknown): v is LText =>
  !!v && typeof v === 'object' && typeof (v as LText).bg === 'string' && Object.keys(v as object).every((k) => k === 'bg' || k === 'en');

/** Calls `visit` on every LText reachable from `root` (plain data only: functions are not called). */
export function eachLText(root: unknown, visit: (t: LText, path: string) => void): void {
  const seen = new WeakSet<object>();
  const walk = (v: unknown, path: string): void => {
    if (!v || typeof v !== 'object') return;
    if (seen.has(v as object)) return;
    seen.add(v as object);
    if (isLText(v)) {
      visit(v, path);
      return;
    }
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else for (const [k, x] of Object.entries(v as object)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(root, '');
}

/**
 * Inline translations: every LText has a non-empty `bg` and an `en` without Cyrillic letters.
 * Mechanisms that translate through a dictionary (registerDictionary) are covered by tests/i18n.test.ts instead.
 */
export function checkInlineTranslations(root: unknown): string[] {
  const out: string[] = [];
  eachLText(root, (t, path) => {
    if (!t.bg.trim()) out.push(`${path}: empty Bulgarian text`);
    if (t.en === undefined || !t.en.trim()) out.push(`${path}: no English text for "${t.bg.slice(0, 40)}"`);
    else if (CYRILLIC.test(t.en)) out.push(`${path}: Cyrillic letters in the English text "${t.en.slice(0, 40)}"`);
  });
  return out;
}

/** No placeholder text of the generator left. */
export function checkDraftMarkers(root: unknown): string[] {
  const out: string[] = [];
  eachLText(root, (t, path) => {
    if (t.bg.includes(DRAFT_MARKER) || t.en?.includes(DRAFT_MARKER)) out.push(`${path}: placeholder text "${t.bg.slice(0, 40)}"`);
  });
  return out;
}

/** Every number in plain data is finite (no NaN or Infinity from a bad formula). */
export function checkNumbers(root: unknown, label = ''): string[] {
  const out: string[] = [];
  const seen = new WeakSet<object>();
  const walk = (v: unknown, path: string): void => {
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) out.push(`${path}: ${v}`);
      return;
    }
    if (!v || typeof v !== 'object' || seen.has(v as object)) return;
    seen.add(v as object);
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else for (const [k, x] of Object.entries(v as object)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(root, label);
  return out;
}

/** Quiz: at least two options, a valid and unique answer, no repeated options or questions, an explanation. */
export function checkQuiz(quiz: readonly QuizQuestion[]): string[] {
  const out: string[] = [];
  const questions = new Set<string>();
  quiz.forEach((q, i) => {
    const at = `quiz[${i}]`;
    if (!q.q.bg.trim()) out.push(`${at}: empty question`);
    if (questions.has(q.q.bg)) out.push(`${at}: repeats an earlier question`);
    questions.add(q.q.bg);
    if (q.options.length < 2) out.push(`${at}: fewer than two options`);
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length)
      out.push(`${at}: correct = ${q.correct} is not an option index`);
    const opts = q.options.map((o) => o.bg.trim());
    if (new Set(opts).size !== opts.length) out.push(`${at}: two options are the same`);
    if (opts.some((o) => !o)) out.push(`${at}: an empty option`);
    if (!q.explain.bg.trim()) out.push(`${at}: no explanation`);
  });
  return out;
}

/** Kinematics: bodies exist and are unique, axes are unit vectors, gear teeth are positive, the
 * speeds solve without a contradiction and the output is driven. */
export function checkKinematics(kin: Kinematics): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  for (const b of kin.bodies) {
    if (ids.has(b.id)) errors.push(`kinematics: duplicate body ${b.id}`);
    ids.add(b.id);
    const len = Math.hypot(...b.axis);
    if (!(Math.abs(len - 1) < 1e-6)) errors.push(`kinematics: axis of ${b.id} is not a unit vector (|a| = ${len})`);
  }
  if (!ids.has(kin.input)) errors.push(`kinematics: input body ${kin.input} does not exist`);
  if (!ids.has(kin.output)) errors.push(`kinematics: output body ${kin.output} does not exist`);
  for (const [i, l] of kin.links.entries()) {
    for (const id of [l.from, l.to]) if (!ids.has(id)) errors.push(`kinematics.links[${i}]: unknown body ${id}`);
    if (l.from === l.to) errors.push(`kinematics.links[${i}]: links ${l.from} to itself`);
    // Usually tooth counts; a rolling contact (e.g. two wheels on the road) uses its radii, so only > 0 is required.
    if (l.kind !== 'coupling')
      for (const [k, z] of [['zFrom', l.zFrom], ['zTo', l.zTo]] as const)
        if (!(Number.isFinite(z) && z > 0)) errors.push(`kinematics.links[${i}]: ${k} = ${z} must be > 0`);
  }
  if (errors.length) return { errors, warnings };
  let speeds: Map<string, number>;
  try {
    speeds = solveSpeeds(kin, 1);
  } catch (e) {
    errors.push(`kinematics: ${(e as Error).message}`);
    return { errors, warnings };
  }
  const out = speeds.get(kin.output);
  if (out === undefined || out === 0) errors.push(`kinematics: output ${kin.output} is not driven by ${kin.input}`);
  for (const id of ids) if (!speeds.has(id)) warnings.push(`kinematics: body ${id} is not connected to the input`);
  return { errors, warnings };
}

/** Parts: unique ids, known bodies, a name, and finite placement numbers. */
export function checkParts(parts: readonly PartDef[], kin: Kinematics): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  const bodies = new Set(kin.bodies.map((b) => b.id));
  for (const p of parts) {
    if (ids.has(p.id)) out.push(`parts: duplicate id ${p.id}`);
    ids.add(p.id);
    if (p.body !== undefined && !bodies.has(p.body)) out.push(`parts.${p.id}: unknown body ${p.body}`);
    if (!p.meta.name.bg.trim()) out.push(`parts.${p.id}: no name`);
    out.push(...checkNumbers({ position: p.position, explode: p.explode, approach: p.approach }, `parts.${p.id}`));
    if (p.spin) for (const [k, v] of Object.entries(p.spin)) if (!Number.isFinite(v)) out.push(`parts.${p.id}.spin.${k}: ${v}`);
  }
  return out;
}

/** Assembly: the order is possible (validateSteps) and every step names a real part. */
export function checkAssembly(assembly: AssemblyDef, parts: readonly PartDef[]): string[] {
  const ids = new Set(parts.map((p) => p.id));
  const fixed = parts.filter((p) => p.fixed).map((p) => p.id);
  const out = validateSteps(assembly.steps, fixed).map((s) => `assembly: ${s}`);
  for (const s of assembly.steps) if (!ids.has(s.partId)) out.push(`assembly: step for unknown part ${s.partId}`);
  if (!(assembly.parTimeSec > 0)) out.push(`assembly: parTimeSec must be > 0`);
  return out;
}

/**
 * Drawings: at least one, unique ids, SVG markup, and every tappable note explained (and the other way round).
 * `sharedNotes`: keys the Drawing tab explains for every drawing (the GD&T symbols of src/ui/gdt.ts).
 */
export function checkDrawings(drawings: readonly DrawingDef[], sharedNotes: Iterable<string> = []): { errors: string[]; warnings: string[] } {
  const shared = new Set(sharedNotes);
  const errors: string[] = [];
  const warnings: string[] = [];
  if (drawings.length === 0) errors.push('drawings: none');
  const ids = new Set<string>();
  for (const d of drawings) {
    if (ids.has(d.id)) errors.push(`drawings: duplicate id ${d.id}`);
    ids.add(d.id);
    let svg = '';
    try {
      svg = d.render();
    } catch (e) {
      errors.push(`drawings.${d.id}: render() throws ${(e as Error).message}`);
      continue;
    }
    if (!svg.includes('<svg')) errors.push(`drawings.${d.id}: render() returns no <svg>`);
    const used = new Set([...svg.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]));
    for (const k of used) if (!d.notes[k] && !shared.has(k)) errors.push(`drawings.${d.id}: data-note "${k}" has no note`);
    for (const k of Object.keys(d.notes)) if (!used.has(k)) warnings.push(`drawings.${d.id}: note "${k}" is never shown`);
  }
  return { errors, warnings };
}

/** Theory: at least one page, unique ids, some text and a formula. */
export function checkTheory(theory: readonly TheoryPage[]): string[] {
  const out: string[] = [];
  if (theory.length === 0) out.push('theory: no pages');
  const ids = new Set<string>();
  for (const p of theory) {
    if (ids.has(p.id)) out.push(`theory: duplicate id ${p.id}`);
    ids.add(p.id);
    if (p.sentences.length === 0) out.push(`theory.${p.id}: no sentences`);
    if (!p.formula.trim()) out.push(`theory.${p.id}: no formula`);
  }
  return out;
}

/**
 * Runs every data-level check on a mechanism. `inlineEnglish`: also require `en` on every LText.
 * `sharedNotes`: see checkDrawings. `allowDraft`: placeholder text of the generator is a warning, not an error
 * (for a model still being written; a registered one never passes it).
 */
export function checkMechanism(
  m: Mechanism,
  opts: { inlineEnglish?: boolean; sharedNotes?: Iterable<string>; allowDraft?: boolean } = {},
): QualityReport {
  const drafts = checkDraftMarkers(m);
  const kin = checkKinematics(m.kinematics);
  const drw = checkDrawings(m.drawings, opts.sharedNotes);
  const errors = [
    ...kin.errors,
    ...checkParts(m.parts, m.kinematics),
    ...checkAssembly(m.assembly, m.parts),
    ...drw.errors,
    ...checkTheory(m.theory),
    ...checkQuiz(m.quiz),
    ...(opts.allowDraft ? [] : drafts),
    ...checkNumbers({ camera: m.camera, section: m.section, maxInputRpm: m.maxInputRpm }),
    ...(opts.inlineEnglish ? checkInlineTranslations(m) : []),
  ];
  if (!(m.maxInputRpm > 0)) errors.push('maxInputRpm must be > 0');
  const warnings = [...kin.warnings, ...drw.warnings, ...(opts.allowDraft ? drafts : [])];
  if (m.quiz.length < 3) warnings.push(`quiz: only ${m.quiz.length} questions`);
  return { errors, warnings };
}
