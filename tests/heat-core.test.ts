/** The heat conduction solver (src/core/heat.ts) against exact solutions. */
import { describe, expect, it } from 'vitest';
import { HeatBody, type Link } from '../src/core/heat';

const rod = (n: number, G: number): Link[] => Array.from({ length: n - 1 }, (_, i) => [i, i + 1, G]);

describe('heat conduction', () => {
  it('a wall between hot and cold: the temperatures settle on a straight line, the heat in is the heat out', () => {
    const [n, G] = [20, 5];
    const b = new HeatBody(new Float64Array(n).fill(10), rod(n, G));
    const T = new Float64Array(n);
    const [heat, out, outT] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
    [out[0], outT[0], out[n - 1], outT[n - 1]] = [10, 100, 10, 0];
    const gone = b.step(T, Infinity, heat, out, outT);
    // Resistances in a row: 1/10 + 19/5 + 1/10 K/W between 100 and 0 degrees.
    const q = 100 / 4;
    T.forEach((v, i) => expect(v).toBeCloseTo(100 - q * (0.1 + i / G), 9));
    expect(gone).toBeCloseTo(0, 9);
  });

  it('a lump cools as e^(−t/τ), and its energy adds up at every step', () => {
    const b = new HeatBody(Float64Array.from([50, 50]), [[0, 1, 1e6]]);
    const T = Float64Array.from([80, 80]);
    const [heat, out, outT] = [new Float64Array(2), Float64Array.from([2, 0]), Float64Array.from([20, 20])];
    for (let k = 0; k < 1000; k++) {
      const before = 50 * (T[0] + T[1]);
      const gone = b.step(T, 0.05, heat, out, outT);
      expect(50 * (T[0] + T[1]) - before + gone * 0.05).toBeCloseTo(0, 6);
    }
    expect(T[0]).toBeCloseTo(20 + 60 * Math.exp(-1), 1);
  });

  it('a long rod heated at one end follows 2q√(t / πkρc)', () => {
    // k = 50 W/(m·K), ρc = 4e6 J/(m³·K), 0.5 mm cells of 1 m² section, 1 MW for 1 s.
    const [n, dx, k, rc] = [200, 5e-4, 50, 4e6];
    const b = new HeatBody(new Float64Array(n).fill(rc * dx), rod(n, k / dx));
    const T = new Float64Array(n);
    const heat = new Float64Array(n);
    heat[0] = 1e6;
    const none = new Float64Array(n);
    for (let i = 0; i < 400; i++) b.step(T, 1 / 400, heat, none, none);
    const face = T[0] + (1e6 * dx) / 2 / k;
    expect(face / (2e6 * Math.sqrt(1 / (Math.PI * k * rc)))).toBeCloseTo(1, 2);
  });

  it('a change of the cooling is taken into account (the factors are made anew)', () => {
    const b = new HeatBody(new Float64Array(3).fill(1), rod(3, 1));
    const [T, heat, out, outT] = [new Float64Array(3), new Float64Array(3), new Float64Array(3), new Float64Array(3)];
    heat[2] = 10;
    out[0] = 1;
    b.step(T, Infinity, heat, out, outT);
    expect(T[0]).toBeCloseTo(10, 9);
    out[0] = 2;
    b.step(T, Infinity, heat, out, outT);
    expect(T[0]).toBeCloseTo(5, 9);
  });
});
