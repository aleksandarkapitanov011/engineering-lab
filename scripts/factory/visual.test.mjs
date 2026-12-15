/** Reject cropped or empty captures and keep the reference intact when a change is detected. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { inspectImage } from './visual.mjs';

test('distinguishes identical, missing, clipped and changed geometry', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'views-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  async function image(name, left) {
    const file = join(dir, name + '.png');
    const view = sharp({ create: { width: 100, height: 100, channels: 4, background: '#112233' } });
    if (left !== undefined) view.composite([{ input: { create: { width: 40, height: 40, channels: 4, background: 'white' } }, left, top: 20 }]);
    await view.png().toFile(file);
    return file;
  }
  const ref = await image('ref', 20);
  await inspectImage(await image('copy', 20), ref);
  await assert.rejects(inspectImage(await image('empty')), /Blank/);
  await assert.rejects(inspectImage(await image('cropped', 0)), /Clipped/);
  const shifted = await image('shift', 25);
  await assert.rejects(inspectImage(shifted, ref), /Visual change/);
  assert.ok(existsSync(shifted + '.diff.png'));
});
