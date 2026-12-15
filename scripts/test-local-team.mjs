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
    console.log('editing live');
    writeFileSync('src/core/cad.py', '# CAD');
    writeFileSync('src/core/types.d.mts', 'export {};');
    writeFileSync('src/core/new.ts', readFileSync(0, 'utf8').includes('FIX issue') ? 'fixed' : 'initial');
  `);
  stub('claude', `
    if (args[0] === 'auth') console.log(JSON.stringify({ loggedIn: true }));
    else {
      log('review');
      const patch = readFileSync(0, 'utf8');
      if (!patch.includes('cad.py') || !patch.includes('types.d.mts')) process.exit(1);
      const fixed = patch.includes('+fixed');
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
    assert.match(result.stdout, /editing live/);
    assert.equal(result.status, mode === 'accept' ? 0 : 1, result.stderr);
    assert.equal(readFileSync(log, 'utf8'), 'ci\nedit\nreview\nedit\nreview\n' +
      (mode === 'accept' ? 'vitest run\nrun build\n' : ''));
    assert.equal(git('branch', '--show-current'), 'main');
    assert.equal(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'), 'local changes');
  }
});

test('sync fast-forwards only the dedicated clean checkout', t => {
  const temp = mkdtempSync(join(tmpdir(), 'lab sync '));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const remote = join(temp, 'origin'), cwd = join(temp, 'client');
  const git = (folder, ...args) => execFileSync('git', args, { cwd: folder, encoding: 'utf8' }).trim();
  const sync = () => spawnSync(process.execPath, [runner, '--sync'], { cwd, encoding: 'utf8' });
  mkdirSync(remote);
  git(remote, 'init', '-q', '-b', 'astra/model-factory');
  function commit(folder, name) {
    git(folder, '-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '--allow-empty', '-qm', name);
  }
  commit(remote, 'base');
  git(temp, 'clone', '-q', remote, cwd);
  commit(remote, 'cloud');
  git(cwd, 'switch', '-qc', 'main');
  assert.equal(sync().status, 1);
  git(cwd, 'switch', '-q', 'astra/model-factory');
  assert.equal(sync().status, 0);
  assert.equal(git(cwd, 'rev-parse', 'HEAD'), git(remote, 'rev-parse', 'HEAD'));
  commit(remote, 'cloud change');
  writeFileSync(join(cwd, 'notes'), 'local');
  assert.equal(sync().status, 1);
  assert.equal(readFileSync(join(cwd, 'notes'), 'utf8'), 'local');
  git(cwd, 'add', 'notes');
  commit(cwd, 'local change');
  const before = git(cwd, 'rev-parse', 'HEAD');
  assert.equal(sync().status, 1);
  assert.equal(git(cwd, 'rev-parse', 'HEAD'), before);
});
