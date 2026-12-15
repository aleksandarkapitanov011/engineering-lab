/** Build, measure and preview a candidate before writing its unregistered source files. */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { build, createServer } from 'vite';
import { camel, planModel } from '../create-model.mjs';
import { CadSetupError, exportCad } from './cad.mjs';
import { capture } from './visual.mjs';

const { positionals, values } = parseArgs({ allowPositionals: true, options: {
  write: { type: 'boolean' }, baseline: { type: 'string' }, 'cad-only': { type: 'boolean' },
} });
const [id, type, a, b] = positionals;
if (!id || !type || positionals.length !== (type === 'gear-pair' ? 4 : 3) || (values.write && values['cad-only'])) {
  throw new Error('Expected <id> gear-pair <teeth1> <teeth2> or <id> single-shaft <diameter> [--write] [--baseline dir]');
}
const spec = type === 'gear-pair' ? { type, driver: Number(a), driven: Number(b) } : { type, diameter: Number(a) };
const plan = planModel({ id, type });
const folder = 'src/mechanisms/' + id;
if (existsSync(folder) || plan.notes.some(n => n.includes('teaser'))) throw new Error('Use an unused model ID');
const name = camel(id);
const source = `/** Teaching rig in mm, +Z shaft axes and Y up. */
import { makeDrive as createTeachingRig } from '../drive-kit';

export const ${name} = createTeachingRig('${id}', ${JSON.stringify(spec)});
`;
if (['createTeachingRig', 'checkDrive', 'it'].includes(name)) throw new Error('Reserved factory identifier');
mkdirSync('coverage/factory', { recursive: true });
const out = mkdtempSync('coverage/factory/' + id + '-');
console.log('Factory output:', out);
const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 5193, hmr: false, open: false },
  plugins: [{ name: 'factory-view', configureServer(vite) {
    vite.middlewares.use('/factory-view.html', (_, res) => {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><link rel="icon" href="data:,">');
    });
  } }] });
try {
  const { design } = await server.ssrLoadModule('/src/mechanisms/drive-kit/design.ts');
  exportCad(design(spec), out);
  if (!values['cad-only']) {
    const { makeDrive } = await server.ssrLoadModule('/src/mechanisms/drive-kit/index.ts');
    const { checkDrive } = await server.ssrLoadModule('/tests/helpers/drive-audit.ts');
    const report = checkDrive(makeDrive(id, spec));
    console.log(report);
    writeFileSync(join(out, 'motion.json'), JSON.stringify(report));
    await server.listen();
    await capture(server.resolvedUrls.local[0], id, spec, out, values.baseline);
  }
} catch (error) {
  if (!(error instanceof CadSetupError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally { await server.close(); }

if (!process.exitCode && !values['cad-only']) {
  // Register only in this isolated build so ordinary catalogue builds stay unchanged.
  const outDir = join(out, 'preview');
  // Vite's earlier development server sets NODE_ENV. Production must include the offline worker.
  process.env.NODE_ENV = 'production';
  await build({ build: { outDir }, plugins: [{ name: 'factory-candidate', enforce: 'pre',
    transform(code, file) {
      if (file.endsWith('/src/mechanisms/index.ts')) {
        return code + "\nimport { makeDrive as buildCandidate } from './drive-kit';\nregisterEntry(buildCandidate('" +
          id + "', " + JSON.stringify(spec) + '));\n';
      }
    },
  }] });
  execFileSync(process.execPath, ['scripts/browser-check.mjs', id], {
    stdio: 'inherit', env: { ...process.env, LAB_PREVIEW_DIR: outDir },
  });
  if (values.write) {
    mkdirSync(folder);
    writeFileSync(join(folder, 'index.ts'), source, { flag: 'wx' });
    writeFileSync('tests/' + id + '.test.ts', `/** Check every fit through the operating cycle. */
import { it } from 'vitest';
import { checkDrive } from './helpers/drive-audit';
import { ${name} } from '../${folder}';

it('checks ${id} motion', () => { checkDrive(${name}); }, 30000);
`, { flag: 'wx' });
    console.log('Unregistered candidate:', folder);
  }
  console.log(values.baseline ? 'Reference comparison passed' : 'No reference supplied. Inspect the new views.', out);
}
