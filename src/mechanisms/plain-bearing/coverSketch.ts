/** Hand-drawn sketch of the plain bearing for the notebook cover: the housing cut across with the shaft off-centre in its clearance (drawn large), the pressure of the oil wedge under it, the oil ring dipping into the sump, and the numbers of the model. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { D, J0, OIL } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, ORANGE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const cx = 120;
  const cy = 104;
  let g = '';
  // The housing: the foot, the body round the bore and the sump below it.
  const body = 'M30 228 H210 V214 H190 V150 A70 70 0 0 0 50 150 V214 H30 Z';
  g += pen.fill(body, 'grey', 0) + ink(body, INK, 2.2, 0);
  g += ink(`M${cx - 52} ${cy} A52 52 0 1 0 ${cx + 52} ${cy} A52 52 0 1 0 ${cx - 52} ${cy}`, INK, 2, 0);
  g += ink('M62 196 H178', BLUE, 1.6, 1);
  // The shaft: off-centre to the lower right (ε and the attitude angle), turning anticlockwise.
  const a = -Math.PI / 2 + (J0.point.film.beta * Math.PI) / 180;
  const e = 9 * J0.point.film.eps;
  const jx = cx + e * Math.cos(a);
  const jy = cy - e * Math.sin(a);
  const sh = `M${(jx - 41).toFixed(1)} ${jy.toFixed(1)} A41 41 0 1 0 ${(jx + 41).toFixed(1)} ${jy.toFixed(1)} A41 41 0 1 0 ${(jx - 41).toFixed(1)} ${jy.toFixed(1)}`;
  g += pen.fill(sh, 'blue', 1) + ink(sh, BLUE, 2.2, 1);
  g += pen.spin(jx, jy, 22, 22, BLUE, 2, true);
  // The oil ring hanging on the shaft into the sump.
  g += ink(`M${cx - 62} ${cy + 24} A62 62 0 1 0 ${cx + 62} ${cy + 24} A62 62 0 1 0 ${cx - 62} ${cy + 24}`, ORANGE, 1.8, 3);
  // The pressure of the wedge round the lower right of the journal.
  let pr = '';
  for (let i = 0; i <= 24; i++) {
    const t = (Math.PI * i) / 24;
    const ang = Math.PI / 2 + (J0.point.film.beta * Math.PI) / 180 + Math.PI * 0.55 + t * 0.85;
    const r = 52 + 22 * Math.sin(t) ** 2;
    pr += `${i ? 'L' : 'M'}${(cx + r * Math.cos(ang)).toFixed(1)} ${(cy - r * Math.sin(ang)).toFixed(1)}`;
  }
  g += ink(pr, RED, 2, 4);
  g += pen.arrow(cx, 6, cx, 40, RED, 2.6, 5);
  let notes = '';
  notes += text(cx + 6, 20, `F = ${fmt(J0.cfg.load / 1000, 0)} kN`, RED, 15, 6, 'start');
  notes += text(214, 70, `ø${D} × ${J0.cfg.width}`, INK, 14, 6, 'start');
  notes += text(214, 92, `h₀ = ${fmt(J0.point.h0, 1)} µm`, BLUE, 14, 7, 'start');
  notes += text(214, 114, `So = ${fmt(J0.point.So, 2)}`, INK, 13, 7, 'start');
  notes += text(214, 136, `T = ${fmt(J0.point.T, 0)} °C`, RED, 13, 8, 'start');
  notes += text(214, 158, `ISO VG ${OIL.vg}`, PENCIL, 12, 8, 'start');
  notes += text(214, 200, lt(L('маслен пръстен', 'oil ring')), ORANGE, 12, 9, 'start');
  notes += text(214, 236, lt(L('хлабината – преувеличена', 'the clearance – exaggerated')), PENCIL, 11, 9, 'start');
  return pen.svg('0 0 310 250', g, notes, lt(L('Скица на плъзгащ лагер', 'Sketch of a plain bearing')));
}
