/** Test discovery in temporary Windows-style installation trees without executing the fixtures. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { freecad, exportCad } from './cad.mjs';

function temporary(t) {
  const root = mkdtempSync(join(tmpdir(), 'lab cad '));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  return root;
}

test('selects the newest installed version across user and system folders', t => {
  const root = temporary(t);
  const env = { ProgramFiles: join(root, 'Program Files'), LOCALAPPDATA: join(root, 'Local') };
  function install(base, version) {
    const dir = join(base, 'FreeCAD ' + version, 'bin');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'FreeCADCmd.exe');
    writeFileSync(file, '');
    return file;
  }
  assert.equal(freecad(env, 'win32'), 'freecadcmd');
  install(env.ProgramFiles, '9.0');
  const user = install(join(env.LOCALAPPDATA, 'Programs'), '26.3');
  assert.equal(freecad(env, 'win32'), user);
  const system = install(env.ProgramFiles, '26.10');
  assert.equal(freecad(env, 'win32'), system);
  assert.equal(freecad({ ...env, FREECAD_BIN: user }, 'win32'), user);
});

test('missing interpreter identifies the CadQuery configuration variable', t => {
  const root = temporary(t);
  const original = process.env.CADQUERY_PYTHON;
  t.after(() => {
    if (original === undefined) delete process.env.CADQUERY_PYTHON;
    else process.env.CADQUERY_PYTHON = original;
  });
  process.env.CADQUERY_PYTHON = join(root, 'missing-python');
  assert.throws(() => exportCad({}, root), /CADQUERY_PYTHON/);
});
