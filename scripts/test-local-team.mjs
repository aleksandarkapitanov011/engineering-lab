/** Exercise the handoff against a temporary Git repository without using either subscription. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./local-team.mjs', import.meta.url));

test('isolates work, caps corrections and runs both checks only on approval', {
  skip: process.platform === 'win32' && 'Test doubles use POSIX shell scripts',
}, t => {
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

  function stub(name, script) {
    writeFileSync(join(temp, name), '#!/bin/sh\n[ "$1" = --version ] && exit 0\n' + script, { mode: 0o755 });
  }
  stub('npm', 'echo "$*" >> "$LOG"');
  stub('npx', 'echo "$*" >> "$LOG"');
  stub('codex', `
    [ "$1" = login ] && exit 0
    echo edit >> "$LOG"
    if grep -q 'FIX issue'; then echo fixed; else echo initial; fi > src/core/new.ts
  `);
  stub('claude', `
    if [ "$1" = auth ]; then echo '{"loggedIn":true}'; exit 0; fi
    echo review >> "$LOG"
    if grep -q '+fixed' && [ "$MODE" = accept ]; then echo PASS; else echo 'FIX issue'; fi
  `);
  for (const mode of ['accept', 'reject']) {
    writeFileSync(log, '');
    const result = spawnSync(process.execPath, [runner, '--run', 'one task'], {
      cwd, encoding: 'utf8', env: { ...process.env, MODE: mode, LOG: log,
        PATH: temp + delimiter + process.env.PATH, CLAUDE_BIN: join(temp, 'claude') },
    });
    assert.equal(result.status, mode === 'accept' ? 0 : 1, result.stderr);
    assert.equal(readFileSync(log, 'utf8'), 'ci\nedit\nreview\nedit\nreview\n' +
      (mode === 'accept' ? 'vitest run\nrun build\n' : ''));
    assert.equal(git('branch', '--show-current'), 'main');
    assert.equal(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'), 'local changes');
  }
});
