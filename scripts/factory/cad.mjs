/** Use separate interpreters for CadQuery and FreeCAD to keep their native libraries isolated. */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export class CadSetupError extends Error {}

export function freecad(env = process.env, platform = process.platform) {
  if (env.FREECAD_BIN) return env.FREECAD_BIN;
  if (platform !== 'win32') return 'freecadcmd';
  const roots = [env.ProgramFiles, env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs')];
  const installs = [];
  for (const root of roots) {
    if (!root || !existsSync(root)) continue;
    for (const name of readdirSync(root)) {
      if (!/^FreeCAD/i.test(name)) continue;
      const file = join(root, name, 'bin', 'FreeCADCmd.exe');
      if (existsSync(file)) installs.push({ version: name.replace(/^FreeCAD\s*/i, ''), file });
    }
  }
  installs.sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true }));
  return installs[0]?.file ?? 'freecadcmd';
}

export function exportCad(design, out) {
  mkdirSync(out, { recursive: true });
  const dir = mkdtempSync(resolve(out, 'cad-'));
  const scripts = fileURLToPath(new URL('.', import.meta.url));
  writeFileSync(join(dir, 'design.json'), JSON.stringify(design));
  const python = process.env.CADQUERY_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const command = freecad();
  console.log('CAD', python, command, dir);
  console.log('Teaching geometry only, unsuitable for manufacture.');
  const result = spawnSync(python, [join(scripts, 'export.py'), dir], {
    stdio: ['ignore', 'inherit', 'pipe'], encoding: 'utf8',
  });
  if (result.error || result.status === 9009 ||
      /No module named ['"]cadquery['"]|Python was not found/.test(result.stderr)) {
    throw new CadSetupError('Cannot start CadQuery with ' + python +
      '. Set CADQUERY_PYTHON to the full path of the Python executable in the environment with CadQuery.');
  }
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error('CAD export failed: ' + (result.signal ?? result.status));
  // Some FreeCAD versions exit successfully after a Python exception. Require a fresh report.
  execFileSync(command, ['-c', "import os,runpy; runpy.run_path(os.environ['LAB_CAD_CHECK'])"], {
    stdio: 'inherit', env: { ...process.env, LAB_CAD_DIR: dir, LAB_CAD_CHECK: join(scripts, 'verify.py') },
  });
  console.log('FreeCAD', JSON.parse(readFileSync(join(dir, 'verified.json'), 'utf8')));
  return dir;
}
