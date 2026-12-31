/** How a page of the notebook is written: texts in both languages, the decimal comma in Bulgarian, the figure's number added in theory.ts. */
import type { IllustrationHandle, LText, TheoryPage } from '../../../core/types';

export const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
/** Rounded to `step`, with a gap that does not break the line between the thousands of long numbers. */
export const n = (v: number, step = 1): string => String(Math.round(v / step) * step).replace(/(\d{2,})(\d{3})$/, '$1\u00a0$2');

export interface Page {
  id: string;
  title: [string, string];
  /** 3–5 short ones; ==highlight==, __underline__, **bold**, ((circled)). */
  text: [string, string][];
  /** Name of the figure, without its number. */
  caption: [string, string];
  formula: string;
  note?: [string, string];
  sticky?: [string, string];
  warning?: [string, string];
  figure(host: HTMLElement): IllustrationHandle;
}
export const bind = (pages: Page[]): TheoryPage[] =>
  pages.map((p, i) => ({
    id: p.id,
    title: L(...p.title),
    sentences: p.text.map((s) => L(...s)),
    annotations: {
      caption: L(`фиг. ${i + 1} – ${p.caption[0]}`, `fig. ${i + 1} – ${p.caption[1]}`),
      ...(p.note ? { formulaNote: L(...p.note) } : {}),
      ...(p.sticky ? { sticky: L(...p.sticky) } : {}),
      ...(p.warning ? { warning: L(...p.warning) } : {}),
    },
    formula: p.formula,
    illustration: p.figure,
  }));
