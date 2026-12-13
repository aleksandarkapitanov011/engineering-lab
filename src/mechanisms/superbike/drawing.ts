/** Drawings of the superbike, in sheet order. */
import type { DrawingDef } from '../../core/types';
import { schemeSheet } from './drawings/scheme';
import { layoutSheet } from './drawings/layout';
import { sprocketSheet } from './drawings/sprocket';

export const drawings: DrawingDef[] = [schemeSheet, layoutSheet, sprocketSheet];
