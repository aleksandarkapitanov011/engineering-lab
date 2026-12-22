/**
 * Technical drawings of the shaft on two bearings (A3 sheets, generated as SVG): the assembly with section A–A,
 * the shaft with its keyway sections, and the design sheet with the load diagrams. Every dimension or symbol with
 * a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { loadsNotes, loadsSvg } from './loads';
import { shaftNotes, shaftSvg } from './shaft';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'shaft', title: { bg: 'Вал', en: 'Shaft' }, render: shaftSvg, notes: shaftNotes },
  { id: 'loads', title: { bg: 'Натоварване', en: 'Loads' }, render: loadsSvg, notes: loadsNotes },
];
