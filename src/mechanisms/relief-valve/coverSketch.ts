/** Hand-drawn sketch of the relief valve for the notebook cover: the seat and the cone, the spring above it, the oil pressure pushing up and the spring force pushing down. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { SPRING, V0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const cx = 128;
  const ys = 186;
  let g = '';
  // The block round the seat and the inlet below it.
  g += pen.fill(`M40 ${ys} H${cx - 14} V236 H40 Z M${cx + 14} ${ys} H216 V236 H${cx + 14} Z`, 'grey', 0);
  g += ink(`M40 ${ys} H${cx - 14} V236 M${cx + 14} 236 V${ys} H216`, INK, 2, 0);
  g += ink(`M40 ${ys} V96 H70 M216 ${ys} V160 M216 128 V96 H186`, INK, 2, 0);
  // The cone on the seat and its collar.
  g += pen.fill(`M${cx - 6} ${ys + 10} L${cx + 6} ${ys + 10} L${cx + 26} ${ys - 10} L${cx - 26} ${ys - 10} Z`, 'blue', 1);
  g += ink(`M${cx - 6} ${ys + 10} L${cx + 6} ${ys + 10} L${cx + 26} ${ys - 10} L${cx - 26} ${ys - 10} Z M${cx - 46} ${ys - 10} H${cx + 46} V${ys - 20} H${cx - 46} Z`, INK, 2.2, 1);
  // The spring: seven coils as a zigzag up to the plate under the screw.
  const top = 76;
  const n = 2 * (SPRING.nActive + 2);
  let d = `M${cx} ${ys - 20}`;
  for (let i = 1; i <= n; i++) {
    const y = ys - 20 - ((ys - 20 - top) * i) / n;
    const x = i === n ? cx : cx + (i % 2 ? -38 : 38);
    d += ` L${x} ${y.toFixed(1)}`;
  }
  g += ink(d, BLUE, 2.6, 2);
  g += ink(`M${cx - 46} ${top} H${cx + 46} V${top - 10} H${cx - 46} Z M${cx - 8} ${top - 10} V30 H${cx + 8} V${top - 10}`, INK, 2.2, 3);
  // The two forces.
  g += pen.arrow(cx, 244, cx, ys + 16, BLUE, 2.8, 4);
  g += pen.arrow(cx + 62, top + 6, cx + 62, top + 48, RED, 2.8, 5);
  g += ink(`M${cx} 26 V246`, PENCIL, 1, 6);
  let notes = '';
  notes += text(cx - 10, 246, `p·A`, BLUE, 16, 7, 'end');
  notes += text(cx + 70, top + 34, `F₁ = ${fmt(V0.F1, 0)} N`, RED, 15, 7, 'start');
  notes += text(226, 150, 'T', INK, 15, 8, 'start');
  notes += text(14, 30, `p = ${V0.cfg.setBar} bar`, INK, 16, 8, 'start');
  notes += text(286, 24, `R = ${fmt(V0.R, 1)} N/mm`, INK, 13, 8, 'end');
  notes += text(286, 230, lt(L('седло', 'seat')), INK, 13, 8, 'end');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на предпазен клапан', 'Sketch of a relief valve')));
}
