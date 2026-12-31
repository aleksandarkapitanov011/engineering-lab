/** The notebook of the fighter jet: flight, engine, systems. Texts, numbers and figures are in notebook/. */
import type { TheoryPage } from '../../core/types';
import { engine } from './notebook/engine';
import { flight } from './notebook/flight';
import { bind } from './notebook/page';

export const theory: TheoryPage[] = bind([...flight, ...engine]);
