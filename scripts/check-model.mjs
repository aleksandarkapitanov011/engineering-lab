/** Check a requested catalogue ID without letting a missing model pass as an empty test selection. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [id, ...extra] = process.argv.slice(2);
if (!id || extra.length) {
  console.error('Usage: npm run model:check -- <catalogue-id>');
  process.exit(1);
}
const cli = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
const result = spawnSync(process.execPath, [cli, 'run', 'tests/quality.test.ts', 'tests/model-contract.test.ts', 'tests/i18n.test.ts'], {
  stdio: 'inherit',
  env: { ...process.env, ENGINEERING_LAB_CHECK_ID: id },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
