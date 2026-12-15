/** Use separate interpreters for CadQuery and FreeCAD to keep their native libraries isolated. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function freecad() {
  if (process.env.FREECAD_BIN) return process.env.FREECAD_BIN;
  const root = process.env.ProgramFiles;
  if (process.platform === 'win32' && root && existsSync(root)) {
    for (const dir of readdirSync(root).filter(d => /^FreeCAD/i.test(d)).sort().reverse()) {
      const file = join(root, dir, 'bin', 'FreeCADCmd.exe');
      if (existsSync(file)) return file;
    }
  }
  return 'freecadcmd';
}

export function exportCad(design, out) {
  mkdirSync(out, { recursive: true });
  const dir = mkdtempSync(resolve(out, 'cad-'));
  const scripts = fileURLToPath(new URL('.', import.meta.url));
  writeFileSync(join(dir, 'design.json'), JSON.stringify(design));
  const python = process.env.CADQUERY_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  console.log('CAD', python, freecad(), dir);
  execFileSync(python, [join(scripts, 'export.py'), dir], { stdio: 'inherit' });
  // Some FreeCAD versions exit successfully after a Python exception. Require a fresh report.
  execFileSync(freecad(), ['-c', "import os,runpy; runpy.run_path(os.environ['LAB_CAD_CHECK'])"], {
    stdio: 'inherit', env: { ...process.env, LAB_CAD_DIR: dir, LAB_CAD_CHECK: join(scripts, 'verify.py') },
  });
  console.log('FreeCAD', JSON.parse(readFileSync(join(dir, 'verified.json'), 'utf8')));
  return dir;
}
