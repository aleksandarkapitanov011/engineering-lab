/** Drawings of the bevel gear pair, in sheet order. */
import type { DrawingDef } from '../../../core/types';
import { assemblySheet } from './assembly';
import { pinionSheet } from './pinion';
import { gearSheet } from './gear';
import { shaft2Sheet } from './shaft2';
import { fitsSheet } from './fits';

export const drawings: DrawingDef[] = [assemblySheet, pinionSheet, gearSheet, shaft2Sheet, fitsSheet];
