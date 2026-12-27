/** The cockpit's 3D file: the same source as the jet's, nearly as fine as the original (scripts/compress-jet.mjs). */
import { source } from '../fighter-jet/glb';
import { ORIGIN, S } from './params';

export const cabin = source('jet-cockpit.glb', S, ORIGIN);
