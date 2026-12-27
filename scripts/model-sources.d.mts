export const PACKS: Record<string, { parts: string; files: string[]; step: number }>;
export function modulesOf(roots: string[], base?: string): string[];
export function sourcesHash(id: string, base?: string): string;
