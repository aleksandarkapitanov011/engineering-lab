/**
 * Technical drawings of the bearing arrangement (A3 sheets, generated as SVG): the assembly in a lengthwise
 * section, the housing with its bores and their tolerances, and the design sheet with the bearing checks. Every
 * dimension or symbol with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { housingNotes, housingSvg } from './housing';
import { loadsNotes, loadsSvg } from './loads';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'housing', title: { bg: 'Корпус', en: 'Housing' }, render: housingSvg, notes: housingNotes },
  { id: 'loads', title: { bg: 'Лагери', en: 'Bearings' }, render: loadsSvg, notes: loadsNotes },
];
