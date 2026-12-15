/** Exercise the handoff against a temporary Git repository without using either subscription. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./local-team.mjs', import.meta.url));

test('isolates work, caps corrections and runs both checks only on approval', t => {
  const temp = mkdtempSync(join(tmpdir(), 'lab team '));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const cwd = join(temp, 'repo');
  const log = join(temp, 'events');
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  mkdirSync(join(cwd, 'src/core'), { recursive: true });
  git('init', '-q', '-b', 'main');
  writeFileSync(join(cwd, 'AGENTS.md'), 'test');
  writeFileSync(join(cwd, 'src/core/kinematics.ts'), 'original');
  git('add', '.');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'Fixture');
  git('remote', 'add', 'origin', cwd);
  writeFileSync(join(cwd, 'AGENTS.md'), 'local changes');

  // Windows uses the same cmd.exe route as npm. The reviewer launches Node directly.
  function stub(name, script) {
    const entry = join(temp, name + '.mjs');
    writeFileSync(entry, `#!/usr/bin/env node
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
if (args[0] === '--version') process.exit(0);
const log = line => appendFileSync(process.env.LOG, line + '\\n');
${script}`, { mode: 0o755 });
    if (process.platform === 'win32') {
      writeFileSync(join(temp, name + '.cmd'), `@"${process.execPath}" "%~dp0${name}.mjs" %*\r\n`);
    } else {
      writeFileSync(join(temp, name), readFileSync(entry), { mode: 0o755 });
    }
  }
  stub('npm', "log(args.join(' '))");
  stub('npx', "log(args.join(' '))");
  stub('codex', `
    if (args[0] === 'login') process.exit(0);
    log('edit');
    writeFileSync('src/core/new.ts', readFileSync(0, 'utf8').includes('FIX issue') ? 'fixed' : 'initial');
  `);
  stub('claude', `
    if (args[0] === 'auth') console.log(JSON.stringify({ loggedIn: true }));
    else {
      log('review');
      const fixed = readFileSync(0, 'utf8').includes('+fixed');
      console.log(fixed && process.env.MODE === 'accept' ? 'PASS' : 'FIX issue');
    }
  `);
  const env = { ...process.env };
  const pathKey = Object.keys(env).find(key => key.toUpperCase() === 'PATH');
  env[pathKey] = temp + delimiter + env[pathKey];
  env.CLAUDE_BIN = join(temp, 'claude.mjs');
  env.BLENDER_BIN = process.execPath;
  mkdirSync(join(cwd, 'node_modules/meshoptimizer'), { recursive: true });
  writeFileSync(join(cwd, 'node_modules/meshoptimizer/index.js'), '');
  const diagnostic = spawnSync(process.execPath, [runner], {
    cwd: join(cwd, 'src/core'), encoding: 'utf8', env,
  });
  assert.equal(diagnostic.status, 0, diagnostic.stderr);
  assert.match(diagnostic.stdout, /meshoptimizer OK/);
  assert.ok(diagnostic.stdout.includes('Blender ' + process.execPath));
  for (const mode of ['accept', 'reject']) {
    writeFileSync(log, '');
    const result = spawnSync(process.execPath, [runner, '--run', 'one task'], {
      cwd, encoding: 'utf8', env: { ...env, MODE: mode, LOG: log },
    });
    assert.equal(result.status, mode === 'accept' ? 0 : 1, result.stderr);
    assert.equal(readFileSync(log, 'utf8'), 'ci\nedit\nreview\nedit\nreview\n' +
      (mode === 'accept' ? 'vitest run\nrun build\n' : ''));
    assert.equal(git('branch', '--show-current'), 'main');
    assert.equal(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'), 'local changes');
  }
});
