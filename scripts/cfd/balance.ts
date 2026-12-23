/**
 * The drag of the bike out of the mean flow, by the balance of momentum on a box round it: what the air has lost
 * between the front and the back of the box (and through its sides) is what the bike has taken. It uses the calm air
 * away from the surface, where the grid is fine enough, and not the cells at the wall.
 */
import type { Grid } from './shape';

/** c·A (m²) with the back of the box `back` cells before the end, and the air that got lost in the box (m², should be ~0). */
export function momentum(g: Grid, m: Float32Array, back: number): { cda: number; leak: number } {
  const a = (g.h / 1000) ** 2;
  const at = (i: number, j: number, k: number): number => 4 * (i + g.nx * (j + g.ny * k));
  const [i0, i1, j1, k0, k1] = [6, g.nx - back, g.ny - 6, 5, g.nz - 6];
  let drag = 0;
  let leak = 0;
  const face = (c: number, d: number, out: number): void => {
    leak += out * m[c + d] * a;
    // (u − 1: the air's loss against the free wind, so that a small leak does not count as drag)
    drag -= out * (2 * (m[c] - 1) * m[c + d] + (d === 0 ? m[c + 3] : 0)) * a;
  };
  for (let k = k0; k <= k1; k++)
    for (let j = 1; j <= j1; j++) {
      face(at(i0, j, k), 0, -1);
      face(at(i1, j, k), 0, 1);
    }
  for (let k = k0; k <= k1; k++)
    for (let i = i0; i <= i1; i++) {
      face(at(i, j1, k), 1, 1);
      face(at(i, 1, k), 1, -1);
    }
  for (let j = 1; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      face(at(i, j, k1), 2, 1);
      face(at(i, j, k0), 2, -1);
    }
  return { cda: drag, leak };
}
