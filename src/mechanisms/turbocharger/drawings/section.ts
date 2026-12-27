/**
 * The turbocharger cut by the plane through its shaft, as shapes for a sheet: the housings' outlines come from the
 * script that cuts them (outlines.json: z and y in mm), the turned parts from their profiles. The shaft with its
 * turbine wheel, the nut and the blades are not cut – by convention.
 */
import { line, path, polyline } from '../../../ui/svgdraw';
import { pd } from '../../common/drafting';
import outlines from '../outlines.json';
import { bladeEdge, BUSH, CORE, CWHEEL, hubLine, PLATE, SHAFT, SHIELD, THRUST, TWHEEL } from '../params';

export type P2 = [number, number];
type Wheel = Parameters<typeof bladeEdge>[0] & Parameters<typeof hubLine>[0];
const loops = outlines as Record<string, number[][]>;
const pairs = (flat: number[]): P2[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
const curve = (f: (t: number) => P2, n = 20): P2[] => Array.from({ length: n + 1 }, (_, i) => f(i / n)).map(([r, z]) => [z, r]);

/** `X` and `Y` turn z and the height into sheet millimetres. */
export function sectionPen(X: (z: number) => number, Y: (y: number) => number) {
  const on = (list: P2[]): P2[] => list.map(([z, y]) => [X(z), Y(y)]);
  const cut = (list: P2[], h: string): string => path(pd(on(list)), h) + polyline(on(list), 'thick', true);
  const both = (prof: P2[], h: string): string => [1, -1].map((d) => cut(prof.map(([z, r]) => [z, d * r]), h)).join('');
  const outline = (list: P2[]): string => `<path class="thick" style="fill:#fcfbf7" d="${pd(on(list))}"/>`;
  const black = (list: P2[]): string => [1, -1].map((d) => `<path style="fill:#1d232b" d="${pd(on(list.map(([z, r]) => [z, d * r])))}"/>`).join('');
  /** A turned body that is not cut: its outline from the radii along z. */
  const solid = (half: P2[]): string => outline([...half, ...half.map(([z, r]): P2 => [z, -r]).reverse()]);
  /** A cast part cut by the plane, moved along the shaft by `dz`; holes stay empty. */
  const cast = (id: string, h: string, dz = 0): string => {
    const d = loops[id].map((l) => pd(on(pairs(l).map(([z, y]) => [z + dz, y])))).join('');
    return `<path class="${h}" fill-rule="evenodd" d="${d}"/><path class="thick" style="fill:none" d="${d}"/>`;
  };
  /** The blades of a wheel turned into the plane: only their outline. */
  const blades = (w: Wheel): string => [1, -1].map((d) => outline([...curve((t) => bladeEdge(w, t)), ...curve((t) => hubLine(w, t)).reverse()].map(([z, r]) => [z, d * r]))).join('');

  /** The shaft with the turbine wheel; `thread`: its length shown with thin lines. */
  const shaft = (): string => {
    const r = SHAFT.sealD / 2;
    const [d, n] = [SHAFT.d / 2, SHAFT.neck / 2];
    const w = TWHEEL;
    let s = blades(w);
    s += solid([[w.nose, 0], [w.nose, w.hub], ...curve((t) => hubLine(w, t)).reverse(), [-36.6, w.r2], [-36.6, 13], [-34.6, 11], [SHAFT.seal0, r], [-28, r], [-28, 5.5], [-26.4, 5.5], [-26.4, r], [SHAFT.seal1, r], [SHAFT.seal1, d], [SHAFT.step, d], [SHAFT.step, n], [SHAFT.end - 0.6, n], [SHAFT.end, n - 0.6]]);
    for (const [z, h] of [[w.z1, w.hub], [-36.6, w.r2], [SHAFT.seal0, r], [-28, 5.5], [-26.4, 5.5], [SHAFT.seal1, r], [SHAFT.step, d]]) s += line(X(z), Y(-h), X(z), Y(h), 'thick');
    for (const e of [1, -1]) s += line(X(SHAFT.thread), Y(e * (n - 0.45)), X(SHAFT.end), Y(e * (n - 0.45)), 'thin');
    return s + line(X(SHAFT.thread), Y(-n), X(SHAFT.thread), Y(n), 'thin');
  };
  const compressorWheel = (h: string): string => {
    const w = CWHEEL;
    return blades(w) + both([[THRUST.front, w.bore], [THRUST.front, 7.4], [14.7, 7.4], [15.1, 9], [15.1, w.r2], ...curve((t) => hubLine(w, t)), [w.nose, w.hub], [w.nose, w.bore]], h);
  };
  const inside = (): string => {
    const { z0, z1, back, front, collar: R, bore, ro } = THRUST;
    const n = SHAFT.neck / 2;
    let s = '';
    for (const z of [BUSH.front, BUSH.rear]) s += cast('bush', 'hatch2', z);
    for (const z of [BUSH.front - BUSH.ring, BUSH.front + BUSH.B, BUSH.rear - BUSH.ring, BUSH.rear + BUSH.B]) s += black([[z, 5.3], [z + BUSH.ring, 5.3], [z + BUSH.ring, BUSH.ringR], [z, BUSH.ringR]]);
    s += cast('thrustBearing', 'hatch2') + both([[z1, 11.4], [PLATE.z0, 11.4], [PLATE.z0, ro], [z1, ro]], 'hatch3');
    s += both([[back, n], [back, R], [z0, R], [z0, n]], 'hatch3');
    s += both([[z0, n], [z0, bore - 0.2], [z1, bore - 0.2], [z1, R], [z1 + 1.5, R], [z1 + 1.5, PLATE.bore], [11.4, PLATE.bore], [11.4, 6.4], [12.9, 6.4], [12.9, PLATE.bore], [front, PLATE.bore], [front, n]], 'hatch3');
    s += black([[11.5, 6.6], [12.8, 6.6], [12.8, PLATE.bore], [11.5, PLATE.bore]]) + black([[-27.9, 5.7], [-26.5, 5.7], [-26.5, CORE.sealR], [-27.9, CORE.sealR]]);
    return s;
  };
  const shield = (): string => {
    const { z0, z1, r, bore, t } = SHIELD;
    return both([[z1, bore], [z1, r], [z0, r], [z0, r - t], [z1 + t, r - t], [z1 + t, bore]], 'hatch3');
  };
  const clamp = (): string => {
    const c = -20;
    const R = CORE.lipR;
    return both([[c - 5.3, 33], [c - 3.8, R + 0.25], [c + 3.8, R + 0.25], [c + 5.3, 33], [c + 6.2, 34], [c + 4.4, R + 1.45], [c - 4.4, R + 1.45], [c - 6.2, 34]], 'hatch3');
  };
  const nut = (): string => {
    const z = CWHEEL.nose;
    return solid([[z, 5.4], [z + 0.8, 5.4], [z + 0.8, 4.6], [z + 4.8, 4.6]]) + line(X(z + 0.8), Y(-4.6), X(z + 0.8), Y(4.6), 'thick') + solid([[z + 4.8, SHAFT.neck / 2], [SHAFT.end, SHAFT.neck / 2]]);
  };
  return { on, cut, both, cast, solid, shaft, compressorWheel, inside, shield, clamp, nut };
}
