/** Hand-drawn sketch of the supercharger for the notebook cover: the two lobed rotors in their casing, the air coming in from above, going round the outside and leaving below. */
import type { LText } from '../../core/types';
import { lobeProfile } from '../../core/engineering';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { B0, CASE, DISPLACEMENT, ROTOR, X_DRIVE } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const k = 0.92;
  const cx = 150;
  const cy = 130;
  const p = (x: number, y: number): string => `${(cx + x * k).toFixed(1)} ${(cy - y * k).toFixed(1)}`;
  let g = '';
  const arc = (s: number, r: number, from: number, to: number): string =>
    Array.from({ length: 25 }, (_, i) => {
      const a = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
      return `${i ? 'L' : 'M'}${p(s * (X_DRIVE + r * Math.cos(a)), r * Math.sin(a))}`;
    }).join(' ');
  for (const s of [1, -1]) {
    // The wall with the edges of the two windows
    g += ink(`${arc(s, CASE.bore + 2, 92, -92)} L${p(s * 42, -78)}`, INK, 2.4, 0) + ink(`M${p(s * 42, 62)} L${p(s * 42, 80)}`, INK, 2.4, 0) + ink(arc(s, CASE.bore + 11, 80, -80), INK, 1.6, 0);
    const t = s > 0 ? 0.35 : -0.35;
    const outline = lobeProfile(ROTOR, 7).map(([x, y], i) => `${i ? 'L' : 'M'}${p(s * X_DRIVE + x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t))}`).join(' ');
    g += pen.fill(`${outline} Z`, s > 0 ? 'blue' : 'orange', 2) + ink(`${outline} Z`, INK, 2.2, 1);
    g += ink(`M${p(s * X_DRIVE + 9, 0)} a${9 * k} ${9 * k} 0 1 1 -0.1 -0.5`, INK, 1.8, 2);
    g += ink(arc(s, 72, 40, -30), PENCIL, 1.4, 5);
    // The air: in, round, out
    g += pen.arrow(cx + s * 22, 18, cx + s * 30, 58, BLUE, 2.8, 4) + pen.arrow(cx + s * 30, 196, cx + s * 22, 236, RED, 2.8, 6);
  }
  let notes = '';
  notes += text(cx - 38, 34, lt(L('въздух', 'air')), BLUE, 16, 7, 'end');
  notes += text(cx + 38, 232, `+${fmt(B0.boostBar, 2)} bar`, RED, 16, 7, 'start');
  notes += text(292, 24, `${fmt(DISPLACEMENT, 2)} l / ${lt(L('об.', 'turn'))}`, INK, 14, 8, 'end');
  notes += text(8, 238, `${fmt(B0.i, 2)} ×`, INK, 15, 8, 'start');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на компресор с два ротора', 'Sketch of a twin-rotor supercharger')));
}
