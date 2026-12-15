/**
 * Find Blender and run a Python script in it without a window.
 *
 *   node scripts/blender/blender.mjs --version
 *   node scripts/blender/blender.mjs <script.py> [-- args for the script]
 *
 * Blender is looked up in BLENDER_BIN, then on PATH, then in the standard
 * Windows, macOS and Linux install folders (newest version first).
 * It runs with --background --factory-startup, so the user's add-ons and
 * preferences cannot change the result, and a Python error gives exit 1.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Natural order, so that "Blender 5.10" sorts after "Blender 5.3". */
const byVersionDesc = (a, b) => b.localeCompare(a, undefined, { numeric: true });

function candidates() {
  const list = [];
  if (process.env.BLENDER_BIN) list.push(process.env.BLENDER_BIN);
  const where = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['blender'], { encoding: 'utf8' });
  if (where.status === 0) list.push(...where.stdout.split(/\r?\n/).filter(Boolean));
  if (process.platform === 'win32') {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
      const dir = join(base, 'Blender Foundation');
      if (!existsSync(dir)) continue;
      for (const v of readdirSync(dir).sort(byVersionDesc)) list.push(join(dir, v, 'blender.exe'));
    }
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Blender.app/Contents/MacOS/Blender');
  } else {
    list.push('/usr/bin/blender', '/snap/bin/blender');
  }
  return list;
}

/** Absolute path of the Blender executable, or null when none is installed. */
export function findBlender() {
  return candidates().find((p) => /blender(\.exe)?$/i.test(p) && existsSync(p)) ?? null;
}

/**
 * Run a Python file inside Blender in background mode.
 * Returns { status, stdout, stderr }; status 0 means the script finished without an exception.
 */
export function runBlender(script, args = [], { timeoutMs = 600_000 } = {}) {
  const exe = findBlender();
  if (!exe) throw new Error('Blender not found. Install it or set BLENDER_BIN to blender.exe.');
  const result = spawnSync(exe, [
    '--background', '--factory-startup', '--python-exit-code', '1',
    '--python', resolve(script), '--', ...args,
  ], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: timeoutMs });
  if (result.error) throw result.error;
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** Blender's version line, e.g. "Blender 5.3.1". */
export function blenderVersion() {
  const exe = findBlender();
  if (!exe) return null;
  const r = spawnSync(exe, ['--version'], { encoding: 'utf8' });
  return r.stdout.split(/\r?\n/)[0].trim();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [first, ...rest] = process.argv.slice(2);
  if (!first || first === '--version') {
    const exe = findBlender();
    console.log(exe ? `${blenderVersion()}\n${exe}` : 'Blender not found');
    process.exitCode = exe ? 0 : 1;
  } else {
    const args = rest[0] === '--' ? rest.slice(1) : rest;
    const r = runBlender(first, args);
    process.stdout.write(r.stdout);
    process.stderr.write(r.stderr);
    process.exitCode = r.status ?? 1;
  }
}
