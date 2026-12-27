/**
 * Technical drawings of the bolted joint (A3 sheets, generated as SVG): the assembly in section, the bolt and the
 * metric thread profile. Every dimension or symbol with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { boltNotes, boltSvg } from './bolt';
import { threadNotes, threadSvg } from './thread';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'bolt', title: { bg: 'Болт M10', en: 'Bolt M10' }, render: boltSvg, notes: boltNotes },
  { id: 'thread', title: { bg: 'Резба', en: 'Thread' }, render: threadSvg, notes: threadNotes },
];
