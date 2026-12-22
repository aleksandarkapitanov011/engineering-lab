/**
 * Elastic constants and densities of structural metals, each with the standard it comes from. Only values
 * published in a standard are listed; grade strengths (Rm, Re) are not here yet: they depend on the grade, the
 * product form and the thickness, and are added per grade with their source when a model needs them.
 * Units: MPa, kg/m³.
 */
import { assertNonNegative } from './units';

export interface ElasticMaterial {
  id: string;
  /** Young's modulus E, MPa. */
  E: number;
  /** Shear modulus G, MPa. */
  G: number;
  /** Poisson's ratio ν. */
  nu: number;
  /** Density, kg/m³. */
  density: number;
  /** Where the numbers come from. */
  source: string;
}

/** Structural steel. */
export const STEEL: ElasticMaterial = {
  id: 'steel',
  E: 210000,
  G: 81000,
  nu: 0.3,
  density: 7850,
  source: 'EN 1993-1-1:2005, 3.2.6 (E, G, ν); EN 1991-1-1:2002, Table A.4 (density)',
};

/** Aluminium alloys. */
export const ALUMINIUM: ElasticMaterial = {
  id: 'aluminium',
  E: 70000,
  G: 27000,
  nu: 0.3,
  density: 2700,
  source: 'EN 1999-1-1:2007, 3.2.5 (E, G, ν, density)',
};

export const MATERIALS: readonly ElasticMaterial[] = [STEEL, ALUMINIUM];

/** Mass of a volume in mm³ of a material: m = ρ·V, kg. */
export function massOf(volumeMm3: number, material: ElasticMaterial): number {
  assertNonNegative('volumeMm3', volumeMm3);
  return material.density * volumeMm3 * 1e-9;
}
