export interface ExpectedNode {
  name: string;
  parent: string | null;
  mesh: boolean;
  material?: string;
  partId?: string | null;
  triangles?: number;
}
export interface ExpectedScene {
  nodes: ExpectedNode[];
  materials: Record<string, { color: [number, number, number]; metallic: number; roughness: number }>;
}
export interface GlbStats {
  nodes: number;
  meshes: number;
  triangles: number;
  materials: number;
  sizeM: [number, number, number];
}
export function validateGlb(glbPath: string, expected?: ExpectedScene): Promise<{ problems: string[]; stats: GlbStats | null }>;
