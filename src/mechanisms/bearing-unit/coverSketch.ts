/** Hand-drawn sketch of the bearing arrangement for the notebook cover: the shaft on two bearings, the overhung pinion, its force, the reactions and the axial force into the locating bearing. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { J0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, GREEN, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  let g = '';
  // Shaft, the two bearings as circles of balls and rollers, the overhung pinion.
  g += pen.fill('M24 112 H262 V128 H24 Z', 'blue', 0) + ink('M24 112 H262 V128 H24 Z', INK, 2.2, 0);
  g += pen.fill('M222 76 H252 V164 H222 Z', 'orange2', 1) + ink('M222 76 H252 V164 H222 Z', INK, 2.2, 1);
  for (const x of [60, 170]) {
    g += ink(`M${x - 12} 92 H${x + 12} V148 H${x - 12} Z`, INK, 2, 2);
    g += x === 60 ? ink(`M${x} 98 V106 M${x - 4} 102 H${x + 4} M${x} 134 V142 M${x - 4} 138 H${x + 4}`, INK, 1.6, 2) : ink(`M${x - 6} 102 H${x + 6} M${x - 6} 138 H${x + 6}`, INK, 2.4, 2);
    g += ink(`M${x - 10} 156 L${x} 148 L${x + 10} 156 Z`, PENCIL, 1.4, 3);
  }
  // Forces: the tooth force down on the pinion, R_B up, R_A down, F_a along the axis into A.
  g += pen.arrow(237, 22, 237, 70, RED, 2.8, 4);
  g += pen.arrow(170, 214, 170, 162, BLUE, 2.8, 5);
  g += pen.arrow(60, 40, 60, 86, BLUE, 2.4, 5);
  g += pen.arrow(140, 104, 80, 104, GREEN, 2.6, 6);
  let notes = '';
  notes += text(226, 36, `F = ${fmt(J0.F / 1000, 1)} kN`, RED, 17, 7, 'end');
  notes += text(180, 210, `RB = ${fmt(J0.RB / 1000, 1)} kN`, BLUE, 16, 7, 'start');
  notes += text(70, 44, 'RA', BLUE, 16, 7, 'start');
  notes += text(112, 96, `Fa = ${fmt(J0.Fa, 0)} N`, GREEN, 15, 8, 'middle');
  notes += text(60, 184, lt(L('неподвижен', 'locating')), INK, 14, 9, 'middle');
  notes += text(162, 184, lt(L('плаващ', 'floating')), INK, 14, 9, 'end');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на лагерен възел', 'Sketch of a bearing arrangement')));
}
