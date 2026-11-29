/**
 * Hand-drawn sketch of the bevel gear pair for the notebook cover (same pen as the other sketches): the
 * pair seen in the plane of the axes – the pinion cone lying, the gear cone standing – their pitch cones
 * meeting in the common apex, the 90° between the shafts and the directions of rotation.
 */
import type { LText } from '../../core/types';
import { lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { DELTA1, I, Z1, Z2 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, ORANGE, GREEN, PENCIL } = SK;
const P = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  // Apex, cone distance and face width on the sketch (screen units, y down = towards the gear).
  const ax = 196;
  const ay = 66;
  const Re = 120;
  const t = 0.7; // toe / heel
  const c = Math.cos(DELTA1);
  const s = Math.sin(DELTA1);
  const ha = 6;
  // Pinion: axis to the left; pitch radius at the heel Re·sin δ₁, at the distance Re·cos δ₁ from the apex.
  const hx = ax - Re * c;
  const tx = ax - Re * c * t;
  const rh = Re * s + ha;
  const rt = (Re * s + ha) * t;
  const pinion = `M${P(tx, ay - rt)} L${P(hx, ay - rh)} L${P(hx - 6, ay - rh + 4)} L${P(hx - 6, ay + rh - 4)} L${P(hx, ay + rh)} L${P(tx, ay + rt)} Z`;
  // Gear: axis downwards; pitch radius at the heel Re·cos δ₁, the heel at Re·sin δ₁ below the apex.
  const gy = ay + Re * s;
  const gty = ay + Re * s * t;
  const R2 = Re * c + ha * 0.4;
  const gear = `M${P(ax - R2 * t, gty)} L${P(ax + R2 * t, gty)} L${P(ax + R2, gy)} L${P(ax + R2 - 4, gy + 7)} L${P(ax - R2 + 4, gy + 7)} L${P(ax - R2, gy)} Z`;
  const hub = `M${P(ax - 20, gy + 7)} L${P(ax + 20, gy + 7)} L${P(ax + 20, gy + 40)} L${P(ax - 20, gy + 40)} Z`;

  let g = '';
  g += pen.fill(gear, 'orange2', 1) + ink(gear, INK, 2.2, 1);
  g += pen.fill(hub, 'orange', 2) + ink(hub, INK, 2, 2);
  g += pen.fill(pinion, 'blue', 2) + ink(pinion, INK, 2.2, 2);
  // Tooth lines towards the apex.
  for (const k of [-0.6, -0.2, 0.2, 0.6]) {
    g += ink(`M${P(hx + 2, ay + k * (rh - 6))} L${P(tx - 2, ay + k * (rt - 4))}`, BLUE, 1.3, 3);
    g += ink(`M${P(ax + k * (R2 - 8), gy - 2)} L${P(ax + k * (R2 - 8) * t, gty + 2)}`, ORANGE, 1.3, 3);
  }
  // Shafts.
  g += ink(`M${P(hx - 6, ay - 9)} L6 ${(ay - 9).toFixed(1)} M${P(hx - 6, ay + 9)} L6 ${(ay + 9).toFixed(1)}`, INK, 2.2, 3);
  g += ink(`M${P(ax - 10, gy + 40)} L${P(ax - 10, 232)} M${P(ax + 10, gy + 40)} L${P(ax + 10, 232)}`, INK, 2.2, 4);
  // Axes (pencil, dash-dot) and the pitch cones up to the common apex.
  g += ink(`M4 ${ay} L${ax + 30} ${ay} M${ax} ${ay - 30} L${ax} 234`, PENCIL, 1.2, 5);
  g += ink(`M${P(ax, ay)} L${P(hx, ay + Re * s)} M${P(ax, ay)} L${P(hx, ay - Re * s)} M${P(ax, ay)} L${P(ax + Re * c, gy)}`, PENCIL, 1.2, 5);
  g += ink(`M${P(ax - 3, ay)} a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0`, RED, 3, 6);
  // 90° between the axes.
  g += ink(`M${P(ax - 22, ay)} A22 22 0 0 0 ${P(ax, ay + 22)}`, RED, 1.8, 7);
  // Directions of rotation.
  g += ink(`M${P(30, ay - 26)} C 18 ${ay - 10} 18 ${ay + 10} ${P(30, ay + 26)}`, RED, 2.6, 8) + pen.arrow(26, ay + 18, 31, ay + 27, RED, 2.6, 8);
  g += ink(`M${P(ax - 26, 214)} C ${ax - 12} 226 ${ax + 12} 226 ${P(ax + 26, 214)}`, GREEN, 2.6, 9) + pen.arrow(ax + 18, 221, ax + 27, 213, GREEN, 2.6, 9);
  // "i = 2,5" circled in the corner.
  g += ink('M256 22 C252 2 324 0 326 20 C328 42 260 46 254 26', RED, 2.2, 10);

  let notes = '';
  notes += text(ax + 6, ay - 12, lt(L('общ връх', 'common apex')), RED, 16, 7, 'start');
  notes += text(ax - 34, ay + 36, '90°', RED, 17, 8);
  notes += text(hx - 10, ay - rh + 8, `z₁ = ${Z1}`, BLUE, 19, 9, 'end');
  notes += text(ax + R2 - 6, gy + 28, `z₂ = ${Z2}`, ORANGE, 19, 9);
  notes += text(14, ay - 34, 'n₁', RED, 20, 10, 'start');
  notes += text(ax + 30, 230, lt(L('n₂ – под 90°', 'n₂ – at 90°')), GREEN, 16, 10, 'start');
  notes += text(ax - 70, ay - 6, `δ₁`, PENCIL, 16, 10);
  notes += text(290, 28, `i = ${String(I).replace('.', lt(L(',', '.')))}`, RED, 24, 11);
  notes += text(288, 62, lt(L('конусите се', 'the cones')), PENCIL, 15, 12);
  notes += text(288, 79, lt(L('търкалят', 'roll on')), PENCIL, 15, 12);
  notes += text(288, 96, lt(L('един по друг', 'each other')), PENCIL, 15, 12);
  return pen.svg('-4 0 336 240', g, notes, lt(L('Скица на коничната предавка', 'Sketch of the bevel gear pair')));
}
