/**
 * Technical drawings of the plain bearing (A3 sheets, generated as SVG): the assembly in two sections – along the
 * shaft and across it through the oil ring – the upper shell with its window, and the calculation sheet. Every
 * dimension or symbol with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { shellNotes, shellSvg } from './shell';
import { calculationNotes, calculationSvg } from './calculation';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'shell', title: { bg: 'Вложка', en: 'Shell' }, render: shellSvg, notes: shellNotes },
  { id: 'calculation', title: { bg: 'Изчисление', en: 'Calculation' }, render: calculationSvg, notes: calculationNotes },
];
