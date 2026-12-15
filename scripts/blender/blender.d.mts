export function findBlender(): string | null;
export function blenderVersion(): string | null;
export function runBlender(script: string, args?: string[], options?: { timeoutMs?: number }): {
  status: number | null;
  stdout: string;
  stderr: string;
};
