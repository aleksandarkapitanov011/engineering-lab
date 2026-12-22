/**
 * Technical drawings of the keyed shaft–hub joint (A3 sheets, generated as SVG): the assembly with section A–A,
 * the shaft with its keyway and the parallel key with the table of key sizes. Every dimension or symbol with a
 * `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { keyNotes, keySvg } from './key';
import { shaftNotes, shaftSvg } from './shaft';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'shaft', title: { bg: 'Вал', en: 'Shaft' }, render: shaftSvg, notes: shaftNotes },
  { id: 'key', title: { bg: 'Шпонка', en: 'Key' }, render: keySvg, notes: keyNotes },
];
