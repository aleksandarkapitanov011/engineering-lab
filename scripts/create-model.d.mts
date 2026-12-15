/** Types of scripts/create-model.mjs, for the tests. */
export interface ModelOptions {
  id: string;
  type?: 'gear-pair' | 'single-shaft';
  category?: string;
  titleBg?: string;
  titleEn?: string;
  dryRun?: boolean;
}
export interface PlannedFile {
  path: string;
  content: string;
}
export interface ModelPlan {
  files: PlannedFile[];
  notes: string[];
}
export const TYPES: readonly string[];
export function camel(id: string): string;
export const RESERVED: ReadonlySet<string>;
export function boundNames(source: string): Set<string>;
export function planModel(opts: ModelOptions, root?: string): ModelPlan;
export function createModel(opts: ModelOptions, root?: string): ModelPlan;
