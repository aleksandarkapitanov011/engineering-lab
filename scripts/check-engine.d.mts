/** Types of check-engine.mjs for tests/formula-engine-fit.test.ts. */
type Load = (file: string) => Promise<unknown>;
export interface Engine {
  P: typeof import('../src/mechanisms/formula-engine/params');
  list: Record<string, unknown>;
}
export interface Clash {
  pair: string;
  theta: number;
  v: number;
  at: string;
}
export function engine(load: Load): Promise<Engine>;
export function clashes(e: Engine, three: typeof import('three'), theta: number, cylinders: import('../src/mechanisms/formula-engine/params').Cylinder[], least?: number): Clash[];
