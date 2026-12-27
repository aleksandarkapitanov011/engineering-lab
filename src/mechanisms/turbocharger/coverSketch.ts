/** Hand-drawn sketch of the turbocharger for the notebook cover: the two scrolls cut open with the two wheels on one shaft, cold air in on the right, hot gas on the left. */
import type { LText } from '../../core/types';
import type { Pt } from '../../core/involute';
import { lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { B0, bladeEdge, CWHEEL, hubLine, SHAFT, TWHEEL } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const k = 1.42;
  const [cx, cy] = [160, 126];
  const p = ([r, z]: Pt, up = 1): string => `${(cx + z * k).toFixed(1)} ${(cy - up * r * k).toFixed(1)}`;
  const run = (pts: Pt[], up = 1): string => pts.map((q, i) => `${i ? 'L' : 'M'}${p(q, up)}`).join(' ');
  const curve = (f: (t: number) => Pt): Pt[] => Array.from({ length: 13 }, (_, i) => f(i / 12));
  let g = '';
  for (const [w, fill] of [[CWHEEL, 'blue'], [TWHEEL, 'orange']] as const) {
    for (const up of [1, -1]) {
      const edge = curve((t) => bladeEdge(w, t));
      const hub = curve((t) => hubLine(w, t));
      g += pen.fill(`${run([...edge, ...[...hub].reverse()], up)} Z`, fill, 3) + ink(run([...edge, [w.hub, w.z1]], up), INK, 2.2, 2) + ink(run([[w.r2, w.z2], [w.r2, w.back], ...hub, [w.hub, w.nose], [0, w.nose]], up), INK, 1.8, 2);
      // Two more blades, seen at an angle
      for (const f of [0.35, 0.7]) g += ink(run(curve((t) => { const [a, b] = [bladeEdge(w, t), hubLine(w, t)]; return [b[0] + (a[0] - b[0]) * f, b[1] + (a[1] - b[1]) * f]; }).slice(2), up), PENCIL, 1.1, 4);
    }
  }
  // The shaft and its two bushes
  for (const up of [1, -1]) {
    g += ink(run([[TWHEEL.r2, TWHEEL.back], [TWHEEL.r2, -36], [12, -35], [7, -31], [7, SHAFT.seal1], [SHAFT.d / 2, SHAFT.seal1], [SHAFT.d / 2, 9], [9, 10], [9, 15], [CWHEEL.r2, 15], [CWHEEL.r2, CWHEEL.back]], up), INK, 2, 1);
    for (const z of [-22, -6]) g += pen.fill(`${run([[4.6, z], [8.5, z], [8.5, z + 8], [4.6, z + 8]], up)} Z`, 'grey', 5) + ink(`${run([[4.6, z], [8.5, z], [8.5, z + 8], [4.6, z + 8]], up)} Z`, INK, 1.4, 5);
    // The walls: along the blades and out to the inlet and the outlet
    g += ink(run([[33, 20], [27, 24], [25, 32], [25.5, 44], [32, 60], [32, 76]], up), INK, 2.4, 0);
    g += ink(run([[30, -44], [26, -48], [25, -58], [27, -72], [28, -90]], up), INK, 2.4, 0);
  }
  // The scrolls: wide and narrow
  const round = (r: number, z: number, s: number): string => {
    const [x, y] = p([Math.abs(r), z], Math.sign(r)).split(' ').map(Number);
    return `M${x - s} ${y} a${s} ${s} 0 1 1 ${2 * s} 0 a${s} ${s} 0 1 1 ${-2 * s} 0`;
  };
  g += ink(round(42, 26, 14), INK, 2.4, 1) + ink(round(-47, 30, 21), INK, 2.4, 1) + ink(round(43, -50, 18), INK, 2.4, 1) + ink(round(-37, -45, 9), INK, 2.4, 1);
  // The streams
  g += pen.arrow(292, cy + 12, 238, cy + 12, BLUE, 3, 6) + pen.arrow(292, cy - 12, 238, cy - 12, BLUE, 3, 6) + pen.arrow(62, cy, 14, cy, RED, 3, 8);
  g += pen.arrow(26, 34, 66, 56, RED, 3, 7) + pen.spin(cx + 1, cy, 6, 22, INK, 7);
  let notes = '';
  notes += text(292, cy - 22, lt(L('въздух', 'air')), BLUE, 15, 8, 'end');
  notes += text(10, 26, `900 °C`, RED, 15, 8, 'start');
  notes += text(292, 24, `+${Math.round(B0.boostBar * 10) / 10} bar`, INK, 16, 9, 'end');
  notes += text(150, 244, `${Math.round(B0.rpm / 1000)} 000 min⁻¹`, INK, 16, 9);
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на турбокомпресор в разрез', 'Sketch of a turbocharger cut open')));
}
