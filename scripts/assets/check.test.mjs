/** Keep licensing and texture checks reproducible without network requests or external models. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { credit, inspectGlb } from './models.mjs';

test('rejects mismatched, non-downloadable and non-commercial sources', () => {
  const model = { uid: 'one', user: { displayName: 'Artist' }, isDownloadable: true,
    license: { url: 'http://creativecommons.org/licenses/by/4.0/' } };
  assert.equal(credit(model, 'one', 'scaled').author, 'Artist');
  assert.throws(() => credit(model, 'two', 'scaled'));
  assert.throws(() => credit({ ...model, isDownloadable: false }, 'one', 'scaled'));
  assert.throws(() => credit({ ...model, license: { url: 'https://creativecommons.org/licenses/by-nc/4.0/' } }, 'one', 'scaled'));
});

test('rejects truncated binary glTF', async () => {
  await assert.rejects(inspectGlb(Buffer.from('glTF')));
});

test('encodes a real mip chain and refuses to overwrite a texture', t => {
  const dir = mkdtempSync(join(tmpdir(), 'lab-ktx-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'color.ktx2');
  const encode = () => execFileSync(process.execPath, ['scripts/assets/texture.mjs', 'public/icons/icon-192.png', file, 'color'], { stdio: 'pipe' });
  encode();
  const data = readFileSync(file);
  assert.equal(data.readUInt32LE(20), 192);
  assert.equal(data.readUInt32LE(24), 192);
  assert.equal(data.readUInt32LE(40), 8);
  assert.throws(encode, /EEXIST/);
});
