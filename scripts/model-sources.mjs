/**
 * The files a finished model (public/models/*.pack) is made from, and their hash: the part builders with everything
 * they import, the code that prepares the parts, and the original 3D file. The pack carries the hash; a test compares.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';

/** Models that ship finished: id → the module with the parts, the 3D file it loads, and how
 * finely positions are kept (scene units: 0.02 mm on the bike, 0.5 mm on the jet,
 * 0.05 mm on its engine, 0.03 mm in its cockpit; 0.1 mm on the formula car, 0.02 mm in its engine). */
export const PACKS = {
  superbike: { parts: 'src/mechanisms/superbike/parts.ts', files: ['public/models/superbike.glb'], step: 0.003 },
  'fighter-jet': { parts: 'src/mechanisms/fighter-jet/parts.ts', files: ['public/models/fighter-jet.glb'], step: 0.009 },
  'formula-car': { parts: 'src/mechanisms/formula-car/parts.ts', files: ['public/models/formula-car.glb', 'public/models/formula-engine-outside.glb'], step: 0.006 },
  'formula-engine': { parts: 'src/mechanisms/formula-engine/parts.ts', files: ['public/models/formula-engine.glb'], step: 0.002 },
  'jet-cockpit': { parts: 'src/mechanisms/jet-cockpit/parts.ts', files: ['public/models/jet-cockpit.glb'], step: 0.002 },
  'jet-engine': { parts: 'src/mechanisms/jet-engine/parts.ts', files: [], step: 0.003 },
};
const TOOLS = ['src/three/partCopies.ts', 'src/three/partsPack.ts', 'scripts/packWriter.ts'];

/** @param {string[]} roots @returns {string[]} the modules and every local module they use (type imports left out) */
export function modulesOf(roots, base = '.') {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(join(base, file), 'utf8');
    for (const m of code.matchAll(/^(?:import|export)\s(?!type\b)[^;]*?from\s+'(\.[^']+)'/gm)) {
      const at = posix.join(dirname(file).split('\\').join('/'), m[1]);
      const hit = [`${at}.ts`, `${at}/index.ts`, at].find((f) => existsSync(join(base, f)));
      if (hit && hit.endsWith('.ts')) visit(hit);
    }
  };
  roots.forEach(visit);
  return [...seen].sort();
}

/** @param {string} id @returns {string} */
export function sourcesHash(id, base = '.') {
  const { parts, files } = PACKS[id];
  const hash = createHash('sha256');
  for (const f of modulesOf([parts, ...TOOLS], base)) hash.update(f).update(readFileSync(join(base, f), 'utf8').replace(/\r\n/g, '\n'));
  for (const f of files) hash.update(f).update(readFileSync(join(base, f)));
  return hash.digest('hex').slice(0, 16);
}
