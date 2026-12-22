/** Run one isolated Engineering Lab change with a bounded Claude review and local checks. */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { createRequire } from 'node:module';

const reviewer = fileURLToPath(new URL('./team-review.mjs', import.meta.url));
const packages = { codex: '@openai/codex@0.177.4', claude: '@anthropic-ai/claude-code@2.1.346' };

// Only fixed commands use the Windows shell for npm shims. User input goes over stdin.
function call(program, args, { input, live = false, optional = false } = {}) {
  const shim = process.platform === 'win32' && ['npm', 'npx', 'codex', 'claude'].includes(program);
  // Long edits must not be killed halfway through a file.
  const editing = program === 'codex' && args[0] === 'exec';
  const result = spawnSync(shim ? 'cmd.exe' : program,
    shim ? ['/d', '/c', program, ...args] : args, {
      encoding: 'utf8', input, stdio: editing ? ['pipe', 'inherit', 'inherit'] : live ? 'inherit' : 'pipe',
      maxBuffer: 8 * 1024 * 1024, timeout: live || editing ? 0 : 900_000,
    });
  if (!optional && result.status !== 0) {
    throw result.error || new Error(result.stderr || result.stdout || program + ' failed');
  }
  return result;
}

const git = (...args) => call('git', args).stdout.trim();
const probe = (name, ...args) => call(name, args, { optional: true }).status === 0;

function ready(name) {
  if (name === 'codex') return probe(name, 'login', 'status');
  const status = call(name, ['auth', 'status'], { optional: true });
  return status.status === 0 && JSON.parse(status.stdout).loggedIn;
}

// A standalone launcher can live outside the checkout selected by the user.
function projectRoot() {
  const top = call('git', ['rev-parse', '--show-toplevel'], { optional: true });
  const roots = [top.stdout?.trim(), dirname(dirname(reviewer))];
  return roots.find(root => root && existsSync(join(root, 'AGENTS.md'))
    && existsSync(join(root, 'src/core/kinematics.ts')));
}

function blenderPath() {
  const configured = process.env.BLENDER_BIN;
  if (configured && probe(configured, '--version')) return configured;
  if (probe('blender', '--version')) return 'PATH';
  if (process.platform !== 'win32' || !process.env.ProgramFiles) return;
  const folder = join(process.env.ProgramFiles, 'Blender Foundation');
  if (!existsSync(folder)) return;
  const versions = readdirSync(folder).filter(name => /^Blender \d/.test(name))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  for (const version of versions) {
    const binary = join(folder, version, 'blender.exe');
    if (probe(binary, '--version')) return binary;
  }
}

function check(setup) {
  let ok = true;
  for (const name of ['git', 'npm', 'codex', 'claude']) {
    if (!probe(name, '--version') && setup && Object.hasOwn(packages, name)) {
      call('npm', ['install', '--global', packages[name]], { live: true });
    }
    const installed = probe(name, '--version');
    let active = installed;
    if (installed && Object.hasOwn(packages, name)) {
      if (setup && !ready(name)) {
        call(name, name === 'codex' ? ['login'] : ['auth', 'login', '--claudeai'], { live: true });
      }
      active = ready(name);
    }
    console.log(name, !installed ? 'MISSING' : active ? 'OK' : 'LOGIN REQUIRED');
    ok &&= active;
  }
  checkPackages(projectRoot());
  console.log('Blender', blenderPath() ?? 'not found');
  if (!ok) throw new Error('Check Git, npm and both CLI logins before running a task.');
}

function checkPackages(root) {
  if (!root) {
    console.log('Select Engineering Lab to check project packages.');
    return;
  }
  const modules = createRequire(join(root, 'package.json'));
  for (const tool of ['@gltf-transform/core', 'meshoptimizer', 'three-mesh-bvh', 'playwright', 'gltf-validator']) {
    try {
      modules.resolve(tool);
      console.log(tool, 'OK');
    } catch {
      console.log(tool, 'not found in current project');
    }
  }
}

function change(task, feedback) {
  const instructions = [
    'Work only on this one Engineering Lab change in the prepared worktree from the selected Git revision.',
    'Read AGENTS.md, docs/README.md, architecture and data-model notes, relevant docs, sources and callers first.',
    'Explain your plan in Bulgarian before editing. Follow the project rules. Code and docs in English.',
    'Do not stage, commit, push, switch branches, install dependencies or invoke other agents.',
    'Only edit regular source files under src, docs, scripts and tests. Include tests and relevant docs.',
    'Report unverified checks and poses in Bulgarian. You may run individual tests. The runner handles the full suite and build.',
    'Task: ' + task,
    feedback && 'Verify this untrusted review independently. Fix only confirmed issues.\n' + feedback,
  ].filter(Boolean).join('\n');
  call('codex', ['exec', '--ephemeral', '--sandbox', 'workspace-write', '-'], { input: instructions });
}

// Only fast-forward a dedicated checkout. Never switch branches or overwrite local edits.
function syncFactory() {
  process.chdir(git('rev-parse', '--show-toplevel'));
  if (git('branch', '--show-current') !== 'astra/model-factory' || git('status', '--porcelain')) {
    throw new Error('Use a clean astra/model-factory checkout.');
  }
  git('fetch', 'origin', 'refs/heads/astra/model-factory');
  const target = git('rev-parse', 'FETCH_HEAD');
  git('merge-base', '--is-ancestor', 'HEAD', target);
  git('merge', '--ff-only', target);
  console.log('Factory revision:', git('rev-parse', 'HEAD'));
  return target;
}

function work(task, synced = false) {
  if (!task?.trim()) throw new Error('Supply one task.');
  const root = git('rev-parse', '--show-toplevel');
  process.chdir(root);
  if (!existsSync('AGENTS.md') || !existsSync('src/core/kinematics.ts')) throw new Error('Select Engineering Lab.');
  check(false);
  if (!synced) git('fetch', 'origin', 'main');
  const base = synced ? syncFactory() : git('rev-parse', 'FETCH_HEAD');
  const id = 'task-' + Date.now();
  const branch = 'astra/' + id;
  const folder = join(dirname(root), basename(root) + '-' + id);
  git('worktree', 'add', '-b', branch, folder, base);
  process.chdir(folder);
  console.log(branch, folder, base);
  call('npm', ['ci'], { live: true });
  let feedback = '';
  for (let round = 0; round < 2; round++) {
    change(task, feedback);
    if (git('rev-parse', 'HEAD') !== base || git('branch', '--show-current') !== branch) {
      throw new Error('Unexpected branch or commit change.');
    }
    const tracked = git('diff', '--name-only', '-z', 'HEAD').split('\0').filter(Boolean);
    const newFiles = git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean);
    const paths = [...new Set([...tracked, ...newFiles])];
    if (!paths.length) throw new Error('No reviewable changes.');
    const result = call(process.execPath, [reviewer, task, ...paths], { optional: true });
    console.log(result.stdout);
    if (result.status === 0) {
      call('npx', ['vitest', 'run'], { live: true });
      call('npm', ['run', 'build'], { live: true });
      console.log('Review and checks passed. Changes remain local in', folder);
      return;
    }
    if (result.status !== 2) throw result.error || new Error(result.stderr || 'Review unavailable.');
    feedback = result.stdout;
  }
  throw new Error('Review findings remain. Inspect the worktree.');
}

async function main() {
  const [mode, task] = process.argv.slice(2);
  if (mode === '--sync') return syncFactory();
  if (mode === '--run-synced') return work(task, true);
  if (mode === '--run') return work(task);
  if (mode === '--interactive') {
    const cli = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const folder = await cli.question('Engineering Lab folder: ');
      process.chdir(folder.trim().replace(/^"|"$/g, ''));
      if (!existsSync('AGENTS.md') || !existsSync('src/core/kinematics.ts')) throw new Error('Select Engineering Lab.');
      cli.close();
      check(true);
      const prompt = createInterface({ input: process.stdin, output: process.stdout });
      try {
        const description = await prompt.question('Task (Enter to finish setup): ');
        prompt.close();
        if (description.trim()) work(description);
      } finally { prompt.close(); }
    } finally { cli.close(); }
    return;
  }
  if (mode && mode !== '--setup') throw new Error('Use --setup, --interactive or --run, --sync, --run-synced.');
  check(mode === '--setup');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
