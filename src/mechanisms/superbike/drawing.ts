/** Drawings of the superbike, in sheet order. */
import type { DrawingDef } from '../../core/types';
import { schemeSheet } from './drawings/scheme';
import { generalSheet } from './drawings/general';
import { engineSheet, frontSheet, gearboxSheet, rearSheet } from './drawings/assemblies';

export const drawings: DrawingDef[] = [schemeSheet, generalSheet, engineSheet, gearboxSheet, rearSheet, frontSheet];
