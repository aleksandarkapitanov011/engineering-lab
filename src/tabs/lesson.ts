/**
 * The lesson pages of the Theory tab (docs/education-framework.md): a mechanism's `lesson` seen at the chosen
 * level – its sections, the formulas with their symbols, worked problems and practice problems with an answer
 * field – written on the notebook paper. Generic: it only reads `LessonDef`.
 */
import type { Exercise, LessonDef, Level, Quantity, SectionId, WorkedExample } from '../core/education';
import { isExerciseAnswerRight, LEVELS } from '../core/education';
import { fmt, lt, t, type StringKey } from '../i18n';
import { h } from '../ui/dom';
import { notebookMarkup } from '../ui/notebook';

export const LEVEL_LABEL: Record<Level, StringKey> = {
  beginner: 'levelBeginner',
  intermediate: 'levelIntermediate',
  engineer: 'levelEngineer',
};

const SECTION_LABEL: Partial<Record<SectionId, StringKey>> = {
  what: 'secWhat',
  purpose: 'secPurpose',
  components: 'secComponents',
  principle: 'secPrinciple',
  sequence: 'secSequence',
  applications: 'secApplications',
  advantages: 'secAdvantages',
  disadvantages: 'secDisadvantages',
  failures: 'secFailures',
  diagnostics: 'secDiagnostics',
  maintenance: 'secMaintenance',
};

/** The two lesson pages of paragraphs: what the element is, then how it lives in a machine. */
export const BASICS_SECTIONS: SectionId[] = ['what', 'purpose', 'components', 'principle', 'sequence'];
export const PRACTICE_SECTIONS: SectionId[] = ['applications', 'advantages', 'disadvantages', 'failures', 'diagnostics', 'maintenance'];

/** A number as printed in the lesson: as many decimals as it was written with (at most 4), locale separators. */
export function formatNumber(v: number): string {
  const decimals = Math.min(4, (String(v).split('.')[1] ?? '').length);
  return fmt(v, decimals);
}

const quantity = (q: Quantity): string => `${q.symbol} = ${formatNumber(q.value)}${q.unit && q.unit !== '–' ? ` ${q.unit}` : ''}`;

/** A segmented switch of the three levels; `onPick` gets the new level. */
export function levelSwitch(current: Level, onPick: (l: Level) => void): HTMLElement {
  const buttons = LEVELS.map((l) =>
    h('button', { class: 'nb-level', 'data-level': l, 'aria-pressed': String(l === current), onclick: () => onPick(l) }, t(LEVEL_LABEL[l])),
  );
  return h('div', { class: 'nb-levels nb-snap', role: 'group', 'aria-label': t('nbLevel') }, h('span', { class: 'nb-levels-label' }, `${t('nbLevel')}:`), ...buttons);
}

/** Marks the chosen level on every switch inside `root`. */
export function syncLevelSwitches(root: ParentNode, level: Level): void {
  root.querySelectorAll<HTMLElement>('.nb-level').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
}

const empty = (): HTMLElement => h('p', { class: 'nb-empty nb-snap' }, t('nbFromLevel'));

/** Paragraphs of the given sections, each under its heading. */
export function sectionsBlock(lesson: LessonDef, ids: readonly SectionId[]): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const id of ids) {
    const paras = lesson.sections[id];
    if (!paras?.length) continue;
    out.push(h('h3', { class: 'nb-h3 nb-snap' }, t(SECTION_LABEL[id]!)));
    out.push(h('ul', { class: 'nb-list nb-tight nb-snap' }, ...paras.map((p) => h('li', { html: notebookMarkup(lt(p.text)) }))));
  }
  return out.length ? out : [empty()];
}

export function formulasBlock(lesson: LessonDef): HTMLElement[] {
  if (!lesson.formulas.length) return [empty()];
  return lesson.formulas.map((f) =>
    h(
      'div',
      { class: 'nb-fentry nb-snap' },
      h('h3', { class: 'nb-h3' }, lt(f.name)),
      h('div', { class: 'nb-formula nb-formula-small' }, f.expression),
      h(
        'dl',
        { class: 'nb-symbols' },
        ...f.symbols.flatMap((s) => [
          h('dt', null, s.symbol),
          h('dd', null, `${lt(s.meaning)}${s.unit && s.unit !== '–' ? `, ${s.unit}` : ''}`),
        ]),
      ),
      f.source ? h('div', { class: 'nb-source' }, `${t('nbSource')}: ${f.source}`) : null,
    ),
  );
}

function exampleCard(e: WorkedExample): HTMLElement {
  return h(
    'div',
    { class: 'nb-task nb-snap' },
    h('h3', { class: 'nb-h3' }, lt(e.title)),
    h('div', { class: 'nb-given' }, h('b', null, `${t('nbGiven')}: `), e.given.map(quantity).join('; ')),
    h('div', { class: 'nb-sub' }, `${t('nbSolution')}:`),
    h('ol', { class: 'nb-steps' }, ...e.steps.map((s) => h('li', { html: notebookMarkup(lt(s)) }))),
    h('div', { class: 'nb-answer' }, `${t('nbAnswer')}: ${quantity(e.answer)}`),
  );
}

export function examplesBlock(lesson: LessonDef): HTMLElement[] {
  return lesson.examples.length ? lesson.examples.map(exampleCard) : [empty()];
}

/** Reads a number typed with a decimal comma or point (and spaces as thousands separators). */
export function parseNumber(s: string): number {
  const clean = s.trim().replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  return clean ? Number(clean) : NaN;
}

function exerciseCard(x: Exercise, onLayout: () => void): HTMLElement {
  const input = h('input', { class: 'nb-input', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': t('nbYourAnswer') }) as HTMLInputElement;
  const feedback = h('div', { class: 'nb-explain', hidden: true });
  const hint = x.hint ? h('div', { class: 'nb-hint', hidden: true }, `${t('nbHint')}: ${lt(x.hint)}`) : null;
  const check = (): void => {
    const v = parseNumber(input.value);
    if (!Number.isFinite(v)) return;
    const ok = isExerciseAnswerRight(x, v);
    const want = x.solve(Object.fromEntries(x.given.map((q) => [q.symbol, q.value])));
    feedback.hidden = false;
    feedback.replaceChildren(
      h('strong', null, ok ? t('exRight') : t('exWrong')),
      ' ',
      ok ? '' : `${t('exExpected')}: ${x.answer.symbol} ≈ ${fmt(want, Math.abs(want) >= 100 ? 0 : Math.abs(want) >= 10 ? 1 : 2)} ${x.answer.unit}. `,
      lt(x.explain),
    );
    input.classList.toggle('right', ok);
    input.classList.toggle('wrong', !ok);
    onLayout();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') check();
  });
  const unit = x.answer.unit && x.answer.unit !== '–' ? x.answer.unit : '';
  return h(
    'div',
    { class: 'nb-task nb-snap' },
    h('div', { class: 'nb-q', html: notebookMarkup(lt(x.prompt)) }),
    h('div', { class: 'nb-given' }, h('b', null, `${t('nbGiven')}: `), x.given.map(quantity).join('; ')),
    h('div', { class: 'nb-answer-row' }, h('span', null, `${x.answer.symbol} =`), input, unit ? h('span', null, unit) : null),
    h(
      'div',
      { class: 'nb-quiz-actions' },
      hint
        ? h(
            'button',
            {
              class: 'nb-btn ghost',
              onclick: () => {
                hint.hidden = false;
                onLayout();
              },
            },
            t('nbHint'),
          )
        : null,
      h('button', { class: 'nb-btn', onclick: check }, t('quizCheck')),
    ),
    hint,
    feedback,
  );
}

export function exercisesBlock(lesson: LessonDef, onLayout: () => void): HTMLElement[] {
  return lesson.exercises.length ? lesson.exercises.map((x) => exerciseCard(x, onLayout)) : [empty()];
}
