/** Hand-drawn sketch of the screw jack for the notebook cover: the body with the nut, the threaded screw, the lever pushed round and the load on the cap. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { D0, LOAD, THREAD } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const cx = 130;
  let g = '';
  // The body: a cone on a foot ring, the nut in its top.
  g += pen.fill(`M70 236 H190 V226 L162 140 H98 L70 226 Z`, 'grey', 0);
  g += ink(`M62 236 H198 V226 H186 L162 140 H98 L74 226 H62 Z`, INK, 2.2, 0);
  g += pen.fill(`M${cx - 20} 140 H${cx + 20} V112 H${cx - 20} Z`, 'orange', 1);
  g += ink(`M${cx - 26} 112 H${cx + 26} V120 H${cx + 20} V140 M${cx - 20} 140 V120 H${cx - 26} Z`, INK, 2, 1);
  // The screw with its thread and the head.
  g += ink(`M${cx - 11} 150 V70 M${cx + 11} 150 V70`, INK, 2, 2);
  let th = '';
  for (let y = 146; y > 74; y -= 8) th += `M${cx - 11} ${y} L${cx + 11} ${y - 4} `;
  g += ink(th, PENCIL, 1.2, 2);
  g += pen.fill(`M${cx - 18} 70 H${cx + 18} V42 H${cx - 18} Z`, 'blue', 3);
  g += ink(`M${cx - 18} 70 H${cx + 18} V42 H${cx - 18} Z M${cx - 22} 42 H${cx + 22} V30 H${cx - 22} Z`, INK, 2.2, 3);
  // The lever through the head, pushed round.
  g += ink(`M${cx - 30} 56 H262 M${cx - 30} 50 H262`, INK, 2, 4);
  g += pen.spin(cx, 53, 120, 22, RED, 5);
  // The load on the cap.
  g += pen.arrow(cx, 4, cx, 26, BLUE, 2.8, 6);
  g += ink(`M${cx} 6 V246`, PENCIL, 1, 6);
  let notes = '';
  notes += text(cx + 8, 16, `F = ${LOAD / 1000} kN`, BLUE, 16, 7, 'start');
  notes += text(290, 24, `F_h = ${fmt(D0.hand, 0)} N`, RED, 14, 7, 'end');
  notes += text(14, 130, `Tr ${THREAD.d}×${THREAD.P}`, INK, 15, 8, 'start');
  notes += text(14, 150, `φ = ${fmt(D0.phi, 2)}°`, INK, 13, 8, 'start');
  notes += text(286, 200, lt(L('самоспира', 'self-locking')), INK, 13, 8, 'end');
  notes += text(286, 220, `η = ${fmt(100 * D0.eff.eta, 0)} %`, INK, 13, 8, 'end');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на винтов крик', 'Sketch of a screw jack')));
}
