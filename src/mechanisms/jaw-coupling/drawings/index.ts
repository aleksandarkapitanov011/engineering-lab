/**
 * Technical drawings of the jaw coupling (A3 sheets, generated as SVG): the assembly in a lengthwise section, hub A
 * with its keyed bore and jaws, and the selection sheet with the torque, spider and key checks. Every dimension or
 * symbol with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { hubNotes, hubSvg } from './hub';
import { selectionNotes, selectionSvg } from './selection';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'hub', title: { bg: 'Главина', en: 'Hub' }, render: hubSvg, notes: hubNotes },
  { id: 'selection', title: { bg: 'Избор', en: 'Selection' }, render: selectionSvg, notes: selectionNotes },
];
