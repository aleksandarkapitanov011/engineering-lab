/** Check self-contained GLBs before staging an authorised Sketchfab download outside the app. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import validator from 'gltf-validator';

async function validate(bytes) {
  const { issues } = await validator.validateBytes(new Uint8Array(bytes), {
    format: 'glb', maxIssues: 0,
    externalResourceFunction: async () => { throw new Error('External resources are not allowed'); },
  });
  const errors = issues.messages.filter(m => m.severity === 0);
  if (issues.numErrors) throw new Error(JSON.stringify(errors.slice(0, 5)));
  return { warnings: issues.numWarnings, unsupported: issues.messages.filter(m => m.code === 'UNSUPPORTED_EXTENSION').map(m => m.message) };
}

// Khronos skips compressed buffer views. Validate the decoded geometry as well.
export async function inspectGlb(bytes) {
  const report = await validate(bytes);
  if (!report.unsupported.some(message => message.includes('EXT_meshopt_compression'))) return report;
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(bytes));
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();
  }
  return { ...report, decoded: await validate(await io.writeBinary(doc)) };
}

export function credit(model, id, changes) {
  const url = model.license?.url?.replace(/^http:/, 'https:');
  const license = new Map([
    ['https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'],
    ['https://creativecommons.org/publicdomain/zero/1.0/', 'CC0'],
  ]).get(url);
  if (!license || !model.isDownloadable || model.uid !== id || !model.user?.displayName || !changes?.trim()) {
    throw new Error('Require a downloadable CC0 or CC BY 4.0 model, matching ID, author and change notes.');
  }
  return { author: model.user.displayName, profile: model.user.profileUrl, source: model.viewerUrl,
    title: model.name, license, url, changes };
}

async function main([command, id, file, changes]) {
  if (command === 'check') {
    const files = id ? [id] : readdirSync('public/models').filter(f => f.endsWith('.glb')).map(f => join('public/models', f));
    for (const path of files) console.log(path, await inspectGlb(readFileSync(path)));
    return;
  }
  if (command !== 'import' || !/^[a-f0-9]{32}$/.test(id) || !file || !changes) {
    throw new Error('Usage: import <Sketchfab UID> <download.glb> "changes" or check [model.glb]');
  }
  const response = await fetch('https://api.sketchfab.com/v3/models/' + id, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error('Sketchfab metadata unavailable: ' + response.status);
  const info = credit(await response.json(), id, changes);
  const bytes = readFileSync(file);
  const report = await inspectGlb(bytes);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const folder = join('assets-src', 'sketchfab', id);
  mkdirSync('assets-src/sketchfab', { recursive: true });
  mkdirSync(folder);
  writeFileSync(join(folder, 'source.glb'), bytes, { flag: 'wx' });
  writeFileSync(join(folder, 'credit.json'), JSON.stringify({ ...info, sha256, report }, null, 2), { flag: 'wx' });
  console.log('Staged for manual source and rights review:', folder, report);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
