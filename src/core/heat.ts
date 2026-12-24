/**
 * Heat conduction through a body divided into cells: each stores heat, passes it to its neighbours and takes or gives
 * it at its surface. Steps in time are implicit (stable at any length); the equations are solved by a banded Cholesky
 * factorisation, kept as long as nothing but the heat changes. No DOM, no units of its own – SI is meant.
 */

/** Factorises A in place: symmetric, A[c·(b+1) + k] its entry (c, c−k). */
export function factorBanded(A: Float64Array, n: number, b: number): void {
  const w = b + 1;
  for (let c = 0; c < n; c++)
    for (let k = Math.min(b, c); k >= 0; k--) {
      const d = c - k;
      let s = A[c * w + k];
      for (let q = Math.max(0, c - b, d - b); q < d; q++) s -= A[c * w + c - q] * A[d * w + d - q];
      A[c * w + k] = k ? s / A[d * w] : Math.sqrt(s);
    }
}

/** Solves for x in place with the factors. */
export function solveFactored(A: Float64Array, x: Float64Array, n: number, b: number): void {
  const w = b + 1;
  for (let c = 0; c < n; c++) {
    let s = x[c];
    for (let k = 1; k <= Math.min(b, c); k++) s -= A[c * w + k] * x[c - k];
    x[c] = s / A[c * w];
  }
  for (let c = n - 1; c >= 0; c--) {
    let s = x[c];
    for (let k = 1; k <= Math.min(b, n - 1 - c); k++) s -= A[(c + k) * w + k] * x[c + k];
    x[c] = s / A[c * w];
  }
}

export function solveBanded(A: Float64Array, x: Float64Array, n: number, b: number): void {
  factorBanded(A, n, b);
  solveFactored(A, x, n, b);
}

/** A way for heat between two cells, W/K. */
export type Link = [a: number, b: number, G: number];

export class HeatBody {
  private readonly band: number;
  private readonly A: Float64Array;
  /** What the factors in A were made for. */
  private made: { dt: number; out: Float64Array } | null = null;

  /** `capacity`: heat stored in each cell per kelvin, J/K. Neighbours should have near numbers: the band follows. */
  constructor(
    readonly capacity: Float64Array,
    readonly links: Link[],
  ) {
    this.band = links.reduce((b, [p, q]) => Math.max(b, Math.abs(p - q)), 1);
    this.A = new Float64Array(capacity.length * (this.band + 1));
  }

  /**
   * Moves the temperatures T on by dt seconds (Infinity: to where they settle). Each cell takes `heat` watts, and gives
   * `out` watts for each kelvin it is above `outT`. Returns the heat given up at the surfaces, W.
   */
  step(T: Float64Array, dt: number, heat: Float64Array, out: Float64Array, outT: Float64Array): number {
    const n = T.length;
    const w = this.band + 1;
    const keep = (c: number): number => (dt === Infinity ? 0 : this.capacity[c] / dt);
    const same = this.made && this.made.dt === dt && this.made.out.every((v, c) => v === out[c]);
    if (!same) {
      this.A.fill(0);
      for (let c = 0; c < n; c++) this.A[c * w] = keep(c) + out[c];
      for (const [p, q, G] of this.links) {
        this.A[p * w] += G;
        this.A[q * w] += G;
        this.A[Math.max(p, q) * w + Math.abs(p - q)] -= G;
      }
      factorBanded(this.A, n, this.band);
      this.made = { dt, out: Float64Array.from(out) };
    }
    for (let c = 0; c < n; c++) T[c] = keep(c) * T[c] + heat[c] + out[c] * outT[c];
    solveFactored(this.A, T, n, this.band);
    let gone = 0;
    for (let c = 0; c < n; c++) gone += out[c] * (T[c] - outT[c]);
    return gone;
  }
}
