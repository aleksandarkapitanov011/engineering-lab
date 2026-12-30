/** Hand-drawn sketch of the splined joint for the notebook cover: half a section through the shaft and the sliding gear with the fork in its groove, the travel, and the end view of the eight splines. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { J0, SPLINE, TRAVEL } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

/** The outline of the spline in the end view round (cx, cy), radii in sketch units. */
function splinePath(cx: number, cy: number, a: number, b: number): string {
  const step = (2 * Math.PI) / SPLINE.N;
  const h = 4.6;
  const pt = (r: number, t: number): string => `${(cx + r * Math.cos(t)).toFixed(1)} ${(cy - r * Math.sin(t)).toFixed(1)}`;
  let d = '';
  for (let i = 0; i < SPLINE.N; i++) {
    const c = Math.PI / 2 + i * step;
    const tb = Math.asin(h / b);
    const ta = Math.asin(h / a);
    d += `${i ? 'L' : 'M'}${pt(a, c - ta)}L${pt(b, c - tb)}L${pt(b, c + tb)}L${pt(a, c + ta)}`;
  }
  return `${d}Z`;
}

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  let g = '';
  // The shaft on its axis at y = 150: the journal, the shoulder and the splined part (tips and roots).
  const shaft = 'M14 134 H52 V128 H62 V126 H196 V174 H62 V172 H52 V166 H14 Z';
  g += pen.fill(shaft, 'grey', 0);
  g += ink(shaft, INK, 2.2, 0);
  g += ink('M62 130 H196 M62 170 H196', PENCIL, 1, 0);
  g += ink('M6 150 H206', PENCIL, 1, 0);
  // The gear cut through: the toothed rim and the collar with the groove for the fork, above and below.
  const top = 'M70 126 V82 H98 V108 H108 V114 H120 V108 H128 V126 Z';
  const bottom = 'M70 174 V218 H98 V192 H108 V186 H120 V192 H128 V174 Z';
  g += pen.fill(top, 'orange', 1) + pen.fill(bottom, 'orange2', 1);
  g += ink(top, INK, 2.2, 1) + ink(bottom, INK, 2.2, 1);
  // The fork in the groove and the push that shifts the gear along the splines.
  g += ink('M110 114 V64 H118 V114', RED, 1.8, 2);
  g += pen.arrow(122, 58, 168, 58, RED, 1.8, 3);
  g += ink('M128 82 V74 M168 82 V74', PENCIL, 1, 3);
  // The end view: the hub ring round the eight splines.
  g += ink('M262 104 m-38 0 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0', INK, 1.8, 4);
  g += pen.fill(splinePath(262, 104, 20, 26), 'blue', 4);
  g += ink(splinePath(262, 104, 20, 26), BLUE, 1.8, 4);
  for (const t of [0.35, 1.13, 1.92, 2.71]) g += pen.arrow(262 + 34 * Math.cos(t), 104 - 34 * Math.sin(t), 262 + 27 * Math.cos(t + 0.18), 104 - 27 * Math.sin(t + 0.18), RED, 1.4, 5);
  let notes = '';
  notes += text(14, 244, `${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`, INK, 14, 6, 'start');
  notes += text(148, 50, `${TRAVEL} mm`, RED, 13, 6, 'middle');
  notes += text(262, 160, `p = ${fmt(J0.p, 1)} MPa`, RED, 13, 7, 'middle');
  notes += text(262, 178, lt(L('центриране по d', 'centred on d')), BLUE, 12, 7, 'middle');
  notes += text(210, 214, `T = ${fmt(J0.T, 0)} N·m`, INK, 13, 8, 'start');
  notes += text(210, 232, lt(L('само на спрял вал', 'shift when stopped')), RED, 12, 8, 'start');
  return pen.svg('0 0 310 250', g, notes, lt(L('Скица на шлицово съединение', 'Sketch of a splined joint')));
}
