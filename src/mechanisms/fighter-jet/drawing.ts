/** Drawings of the fighter jet, six sheets. */
import type { DrawingDef } from '../../core/types';
import { engine } from './drawings/engine';
import { general } from './drawings/general';
import { mainLegSheet, noseLegSheet } from './drawings/legs';
import { scheme } from './drawings/scheme';
import { wing } from './drawings/wing';

export const drawings: DrawingDef[] = [scheme, general, engine, mainLegSheet, noseLegSheet, wing];
