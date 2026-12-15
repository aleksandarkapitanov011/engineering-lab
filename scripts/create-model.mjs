#!/usr/bin/env node
/**
 * Model generator: writes the skeleton of a new mechanism that compiles, passes its own tests and is NOT
 * registered in the catalogue. The engineering content (geometry, kinematics, theory) is then written by an
 * agent or a person; every placeholder text carries the [draft] marker, which the quality tests refuse in a
 * registered mechanism.
 *
 *   node scripts/create-model.mjs <id> [--type gear-pair|single-shaft] [--category <folder>]
 *                                      [--title-bg "…"] [--title-en "…"] [--dry-run]
 *
 * It never overwrites: it stops if the folder, the test or the note already exists, or if the id is taken.
 * No dependencies beyond Node.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TYPES = ['gear-pair', 'single-shaft'];
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const D = '[draft]';

/** 'planetary-gear' → 'planetaryGear'. */
export const camel = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

/**
 * Words that cannot name a binding in a TypeScript module (ECMAScript reserved words, strict-mode
 * reserved words, TypeScript's own declaration keywords) and globals a model must not shadow.
 */
export const RESERVED = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else',
  'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof',
  'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void',
  'while', 'with', 'implements', 'interface', 'let', 'package', 'private', 'protected', 'public',
  'static', 'yield', 'await', 'arguments', 'eval', 'any', 'boolean', 'declare', 'never', 'number',
  'object', 'string', 'symbol', 'type', 'undefined', 'unknown', 'namespace', 'module', 'NaN', 'Infinity',
]);

/**
 * Every name a source file binds: imports (local names), declarations, destructured names, and
 * function and arrow parameters. Deliberately generous: a false hit only asks for another id.
 */
export function boundNames(source) {
  const names = new Set();
  // In a destructuring pattern "key: local" binds local; in a parameter list "name: Type" binds name.
  const add = (list, destructuring = false) => {
    for (let part of list.split(',')) {
      part = part.replace(/^\s*type\s+/, '').replace(/=.*$/s, '');
      part = (destructuring ? part.split(':').pop() : part.split(':')[0]).trim();
      const local = part.split(/\s+as\s+/).pop().trim().replace(/^\.\.\./, '');
      if (/^[A-Za-z_$][\w$]*$/.test(local)) names.add(local);
    }
  };
  for (const m of source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from/g)) add(m[1]);
  for (const m of source.matchAll(/import\s+\*\s+as\s+([\w$]+)/g)) names.add(m[1]);
  for (const m of source.matchAll(/import\s+([\w$]+)\s*(?:,|from)/g)) names.add(m[1]);
  for (const m of source.matchAll(/\b(?:const|let|var|function|class)\s+([\w$]+)/g)) names.add(m[1]);
  for (const m of source.matchAll(/\b(?:const|let|var)\s*\{([^}]*)\}/g)) add(m[1], true);
  for (const m of source.matchAll(/\(([^()]*)\)\s*(?::[^=]*)?=>/g)) add(m[1]);
  for (const m of source.matchAll(/\bfunction\s*[\w$]*\s*\(([^()]*)\)/g)) add(m[1]);
  for (const m of source.matchAll(/\b([\w$]+)\s*=>/g)) names.add(m[1]);
  return names;
}

/** A TS string literal in single quotes. */
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
/** An inline LText literal. */
const lt = (bg, en) => `{ bg: ${q(bg)}, en: ${q(en)} }`;

/** Category ids registered in src/mechanisms/index.ts. */
function categoryIds(root) {
  const src = readFileSync(join(root, 'src/mechanisms/index.ts'), 'utf8');
  return [...src.matchAll(/registerCategory\(\{\s*id:\s*'([^']+)'/g)].map((m) => m[1]);
}

/** Where an id is already used: a mechanism folder that declares it, or a teaser of the catalogue. */
function idUsage(root, id) {
  const dir = join(root, 'src/mechanisms');
  const mechanisms = [];
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    if (!name.isDirectory()) continue;
    const index = join(dir, name.name, 'index.ts');
    if (existsSync(index) && new RegExp(`\\bid:\\s*'${id}'`).test(readFileSync(index, 'utf8'))) mechanisms.push(name.name);
  }
  const catalogue = readFileSync(join(dir, 'index.ts'), 'utf8');
  const teaser = new RegExp(`kind:\\s*'teaser',\\s*id:\\s*'${id}'`).test(catalogue);
  return { mechanisms, teaser };
}

/**
 * Plans the files of a new model without writing anything.
 * @returns { files: {path, content}[], notes: string[] } – paths relative to the repository root.
 * @throws Error with a readable message when the id, type or category is not acceptable.
 */
export function planModel(opts, root = process.cwd()) {
  const id = opts.id;
  const type = opts.type ?? 'gear-pair';
  const category = opts.category ?? 'mechanisms';
  if (!id || !ID.test(id)) throw new Error(`id must be kebab-case (e.g. planetary-gear), got "${id ?? ''}"`);
  if (!TYPES.includes(type)) throw new Error(`type must be one of ${TYPES.join(', ')}, got "${type}"`);
  const cats = categoryIds(root);
  if (!cats.includes(category)) throw new Error(`unknown category "${category}"; registered: ${cats.join(', ')}`);
  const usage = idUsage(root, id);
  if (usage.mechanisms.length) throw new Error(`id "${id}" is already used by src/mechanisms/${usage.mechanisms.join(', ')}`);

  const titleBg = opts.titleBg ?? `${D} ${id}`;
  const titleEn = opts.titleEn ?? `${D} ${id}`;
  const name = camel(id);
  if (RESERVED.has(name)) throw new Error(`id "${id}" gives the identifier "${name}", a reserved word in TypeScript; choose another id`);
  const dir = `src/mechanisms/${id}`;
  const render = (name) => [
    { path: `${dir}/params.ts`, content: params(type) },
    { path: `${dir}/kinematics.ts`, content: kinematics(type) },
    { path: `${dir}/parts.ts`, content: parts(type) },
    { path: `${dir}/assembly.ts`, content: assembly(type) },
    { path: `${dir}/drawings/index.ts`, content: drawings(id) },
    { path: `${dir}/theory.ts`, content: theory() },
    { path: `${dir}/quiz.ts`, content: quiz() },
    { path: `${dir}/lesson.ts`, content: lesson(type) },
    { path: `${dir}/index.ts`, content: index({ id, name, category, titleBg, titleEn, type }) },
    { path: `tests/${id}.test.ts`, content: test({ id, name }) },
    { path: `docs/models/${id}.md`, content: note({ id, name, type, category }) },
  ];
  // The export ${name} shares a scope with the imports and locals of the generated index.ts and test,
  // and later with src/mechanisms/index.ts where it is registered. Render once with a placeholder name
  // to see what those files bind, so the check follows the templates when they change.
  const PLACEHOLDER = '__model__';
  const scopes = render(PLACEHOLDER).filter((f) => /\/index\.ts$|\.test\.ts$/.test(f.path) && !f.path.includes('/drawings/'));
  scopes.push({ path: 'src/mechanisms/index.ts', content: readFileSync(join(root, 'src/mechanisms/index.ts'), 'utf8') });
  for (const f of scopes) {
    if (boundNames(f.content).has(name)) {
      throw new Error(`id "${id}" gives the identifier "${name}", which ${f.path} already binds; choose another id`);
    }
  }
  const files = render(name);
  for (const f of files) if (existsSync(join(root, f.path))) throw new Error(`${f.path} already exists – nothing was written`);

  const notes = [];
  if (usage.teaser) notes.push(`The catalogue has a teaser "${id}": when the model is ready, replace it with registerEntry(${name}).`);
  notes.push(
    `Not registered. When ${id} is finished (no ${D} text left, tests green), add to src/mechanisms/index.ts:`,
    `  import { ${name} } from './${id}';`,
    `  registerEntry(${name});`,
  );
  return { files, notes };
}

/** Writes the planned files (unless dryRun) and returns the plan. */
export function createModel(opts, root = process.cwd()) {
  const plan = planModel(opts, root);
  if (!opts.dryRun)
    for (const f of plan.files) {
      const target = join(root, f.path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, f.content, { encoding: 'utf8', flag: 'wx' });
    }
  return plan;
}

// ---------------------------------------------------------------- templates

const header = (what) => `/**\n * ${what}\n * Generated by scripts/create-model.mjs: replace every ${D} text and placeholder before registering.\n */\n`;

function params(type) {
  if (type === 'single-shaft')
    return `${header('Single source of truth for the dimensions (mm). Frame: y up, the shaft along z, the base plate top at y = 0.')}import type { ShaftSpec } from '../../core/engineering';

export const AXIS_Y = 60;

/** Stepped shaft from the left end (z = 0). */
export const SHAFT: ShaftSpec = {
  segments: [
    { length: 40, d: 20, role: 'input' },
    { length: 60, d: 25, role: 'seat' },
    { length: 40, d: 20, role: 'end' },
  ],
};

/** Disc on the seat: outside diameter and width, mm. */
export const DISC = { D: 120, b: 30 };
`;
  return `${header('Single source of truth for the dimensions (mm). Frame: y up, shafts along z, gear 1 at x = 0, gear 2 at x = A.')}import { centreDistance, pitchDiameter, type GearSpec } from '../../core/engineering';

export const G1: GearSpec = { m: 2, z: 20, b: 20, alphaDeg: 20 };
export const G2: GearSpec = { m: 2, z: 40, b: 18, alphaDeg: 20 };

/** Centre distance, mm. */
export const A = centreDistance(G1.m, G1.z, G2.z);
export const D1 = pitchDiameter(G1.m, G1.z);
export const D2 = pitchDiameter(G2.m, G2.z);
export const AXIS_Y = 50;
export const SHAFT_D = 20;
export const SHAFT_L = 120;
`;
}

function kinematics(type) {
  if (type === 'single-shaft')
    return `${header('Kinematic bodies and links.')}import type { Kinematics } from '../../core/types';
import { AXIS_Y } from './params';

export const kinematics: Kinematics = {
  input: 's1',
  output: 's1',
  bodies: [{ id: 's1', label: ${lt(`${D} Вал`, `${D} Shaft`)}, origin: [0, AXIS_Y, 0], axis: [0, 0, 1], arrow: { z: -10, radius: 18 } }],
  links: [],
};
`;
  return `${header('Kinematic bodies and links.')}import type { Kinematics } from '../../core/types';
import { A, AXIS_Y, G1, G2 } from './params';

export const kinematics: Kinematics = {
  input: 's1',
  output: 's2',
  bodies: [
    { id: 's1', label: ${lt(`${D} Вал 1`, `${D} Shaft 1`)}, origin: [0, AXIS_Y, 0], axis: [0, 0, 1], arrow: { z: -70, radius: 17 } },
    { id: 's2', label: ${lt(`${D} Вал 2`, `${D} Shaft 2`)}, origin: [A, AXIS_Y, 0], axis: [0, 0, 1], arrow: { z: 70, radius: 19 } },
  ],
  links: [{ kind: 'external-gear', from: 's1', to: 's2', zFrom: G1.z, zTo: G2.z }],
};
`;
}

function parts(type) {
  const common = `${header('Parts: placeholder geometry built from params.ts. Replace with the real builders (src/components3d).')}import * as THREE from 'three';
import type { PartDef } from '../../core/types';
`;
  const meta = (bg, en, matBg, matEn) =>
    `{ name: ${lt(`${D} ${bg}`, `${D} ${en}`)}, material: ${lt(`${D} ${matBg}`, `${D} ${matEn}`)}, func: ${lt(`${D} Предназначение`, `${D} Function`)}, dims: [] }`;
  if (type === 'single-shaft')
    return `${common}import { DISC, SHAFT } from './params';

/** A cylinder along local +z (the body axis), centred on z0 … z0 + length. */
function rod(d: number, length: number, z0: number, material: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(d / 2, d / 2, length, 48);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, z0 + length / 2);
  return new THREE.Mesh(g, material);
}

const shaftLength = SHAFT.segments.reduce((s, x) => s + x.length, 0);

export function makeParts(): PartDef[] {
  return [
    {
      id: 'base',
      meta: ${meta('Основа', 'Base', 'Стомана', 'Steel')},
      build: ({ materials }) => new THREE.Mesh(new THREE.BoxGeometry(200, 10, shaftLength + 20).translate(0, -5, 0), materials.paint('#5a6470')),
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, -40, 0], order: 0 },
    },
    {
      id: 'shaft',
      meta: ${meta('Вал', 'Shaft', 'Стомана', 'Steel')},
      body: 's1',
      build: ({ materials }) => {
        const g = new THREE.Group();
        let z = -shaftLength / 2;
        for (const s of SHAFT.segments) {
          g.add(rod(s.d, s.length, z, materials.steel()));
          z += s.length;
        }
        return g;
      },
      position: [0, 0, 0],
      explode: { offset: [0, 60, 0], order: 1 },
    },
    {
      id: 'disc',
      meta: ${meta('Диск', 'Disc', 'Чугун', 'Cast iron')},
      body: 's1',
      build: ({ materials }) => rod(DISC.D, DISC.b, -DISC.b / 2, materials.paint('#8a8f96', 0.6, 0.5)),
      position: [0, 0, 0],
      explode: { offset: [0, 0, 120], order: 2 },
    },
  ];
}
`;
  return `${common}import { A, D1, D2, G1, G2, SHAFT_D, SHAFT_L } from './params';

/** A cylinder along local +z (the body axis), centred on z = 0. */
function rod(d: number, length: number, material: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(d / 2, d / 2, length, 48);
  g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, material);
}

export function makeParts(): PartDef[] {
  return [
    {
      id: 'base',
      meta: ${meta('Основа', 'Base', 'Стомана', 'Steel')},
      build: ({ materials }) => new THREE.Mesh(new THREE.BoxGeometry(A + 140, 10, SHAFT_L).translate(A / 2, -5, 0), materials.paint('#5a6470')),
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, -40, 0], order: 0 },
    },
    {
      id: 'shaft1',
      meta: ${meta('Вал 1', 'Shaft 1', 'Стомана', 'Steel')},
      body: 's1',
      build: ({ materials }) => rod(SHAFT_D, SHAFT_L, materials.steel()),
      position: [0, 0, 0],
      explode: { offset: [0, 0, -140], order: 1 },
    },
    {
      id: 'gear1',
      meta: ${meta('Зъбно колело 1', 'Gear 1', 'Стомана', 'Steel')},
      body: 's1',
      build: ({ materials }) => rod(D1, G1.b, materials.paint('#4d82b3', 0.6, 0.4)),
      position: [0, 0, 0],
      explode: { offset: [0, 0, 80], order: 2 },
    },
    {
      id: 'shaft2',
      meta: ${meta('Вал 2', 'Shaft 2', 'Стомана', 'Steel')},
      body: 's2',
      build: ({ materials }) => rod(SHAFT_D, SHAFT_L, materials.steel()),
      position: [0, 0, 0],
      explode: { offset: [0, 0, 140], order: 1 },
    },
    {
      id: 'gear2',
      meta: ${meta('Зъбно колело 2', 'Gear 2', 'Стомана', 'Steel')},
      body: 's2',
      build: ({ materials }) => rod(D2, G2.b, materials.paint('#c4913f', 0.6, 0.4)),
      position: [0, 0, 0],
      explode: { offset: [0, 0, -80], order: 2 },
    },
  ];
}
`;
}

function assembly(type) {
  const step = (part, requires) =>
    `    { partId: '${part}', requires: [${requires.map((r) => `'${r}'`).join(', ')}], hint: ${lt(`${D} Защо този ред`, `${D} Why this order`)} },`;
  const steps =
    type === 'single-shaft'
      ? [step('shaft', []), step('disc', ['shaft'])]
      : [step('shaft1', []), step('gear1', ['shaft1']), step('shaft2', []), step('gear2', ['shaft2'])];
  return `${header('Assembly order: what must be in place before each part.')}import type { AssemblyDef } from '../../core/types';

export const assembly: AssemblyDef = {
  parTimeSec: 60,
  steps: [
${steps.join('\n')}
  ],
};
`;
}

function drawings(id) {
  return `${header('Drawings: SVG sheets with tappable notes (see src/ui/svgdraw.ts for the drawing kit).')}import type { DrawingDef } from '../../../core/types';

export const drawings: DrawingDef[] = [
  {
    id: '${id}-assembly',
    title: ${lt(`${D} Сборен чертеж`, `${D} Assembly drawing`)},
    render: () =>
      '<svg viewBox="0 0 297 210" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="5" y="5" width="287" height="200" fill="none" stroke="currentColor"/>' +
      '<g data-note="todo"><rect class="hit" x="100" y="80" width="97" height="50"/></g>' +
      '</svg>',
    notes: { todo: { title: ${lt(`${D} Бележка`, `${D} Note`)}, body: ${lt(`${D} Обяснение`, `${D} Explanation`)} } },
  },
];
`;
}

function theory() {
  return `${header('Theory booklet pages (notebook markup: ==highlight==, __underline__, **bold**, ((circle))).')}import type { TheoryPage } from '../../core/types';

export const theory: TheoryPage[] = [
  {
    id: 'principle',
    title: ${lt(`${D} Принцип на действие`, `${D} How it works`)},
    sentences: [${lt(`${D} Първо изречение.`, `${D} First sentence.`)}],
    formula: 'i = z₂ / z₁',
    illustration: () => ({ start() {}, stop() {}, dispose() {} }),
  },
];
`;
}

function quiz() {
  const item = (n) => `  {
    q: ${lt(`${D} Въпрос ${n}?`, `${D} Question ${n}?`)},
    options: [${lt(`${D} верен`, `${D} right`)}, ${lt(`${D} грешен 1`, `${D} wrong 1`)}, ${lt(`${D} грешен 2`, `${D} wrong 2`)}],
    correct: 0,
    explain: ${lt(`${D} Обяснение`, `${D} Explanation`)},
  },`;
  return `${header('Quiz questions (the first option need not be the right one: \`correct\` is its index).')}import type { QuizQuestion } from '../../core/types';

export const quiz: QuizQuestion[] = [
${[1, 2, 3].map(item).join('\n')}
];
`;
}

function lesson(type) {
  const para = (bg, en) => `[{ text: ${lt(`${D} ${bg}`, `${D} ${en}`)} }]`;
  const question = (level, n) => `    {
      level: '${level}',
      q: ${lt(`${D} Въпрос (${level})?`, `${D} Question (${level})?`)},
      options: [${lt(`${D} верен ${n}`, `${D} right ${n}`)}, ${lt(`${D} грешен ${n}`, `${D} wrong ${n}`)}],
      correct: 0,
      explain: ${lt(`${D} Обяснение`, `${D} Explanation`)},
    },`;
  const example =
    type === 'single-shaft'
      ? `    {
      id: 'torque',
      title: ${lt(`${D} Въртящ момент от мощност`, `${D} Torque from power`)},
      level: 'intermediate',
      given: [
        { symbol: 'P', value: 1.5, unit: 'kW' },
        { symbol: 'n', value: 1450, unit: 'rpm' },
      ],
      steps: [${lt('T = 9549 · P / n = 9549 · 1,5 / 1450', 'T = 9549 · P / n = 9549 · 1.5 / 1450')}],
      answer: { symbol: 'T', value: 9.88, unit: 'N·m' },
      compute: (g) => torqueFromPower(g.P, g.n),
    },`
      : `    {
      id: 'output-speed',
      title: ${lt(`${D} Обороти на изхода`, `${D} Output speed`)},
      level: 'intermediate',
      given: [
        { symbol: 'n1', value: 1500, unit: 'rpm' },
        { symbol: 'z1', value: G1.z, unit: '–' },
        { symbol: 'z2', value: G2.z, unit: '–' },
      ],
      steps: [${lt('n₂ = n₁ · z₁ / z₂', 'n₂ = n₁ · z₁ / z₂')}],
      answer: { symbol: 'n₂', value: 750, unit: 'rpm' },
      compute: (g) => outputSpeed(g.n1, gearRatio(g.z1, g.z2)),
    },`;
  const imports =
    type === 'single-shaft'
      ? `import { torqueFromPower } from '../../core/engineering';`
      : `import { gearRatio, outputSpeed } from '../../core/engineering';\nimport { G1, G2 } from './params';`;
  return `${header('Lesson at three levels (see docs/education-framework.md); checked by checkLesson().')}import type { LessonDef } from '../../core/education';
${imports}

export const lesson: LessonDef = {
  sections: {
    what: ${para('Какво представлява.', 'What it is.')},
    purpose: ${para('За какво служи.', 'What it is for.')},
    components: ${para('Основни компоненти.', 'Main components.')},
    principle: ${para('Принцип на действие.', 'How it works.')},
  },
  formulas: [
    {
      id: 'ratio',
      name: ${lt(`${D} Предавателно отношение`, `${D} Transmission ratio`)},
      expression: 'i = n₁ / n₂',
      symbols: [{ symbol: 'n', meaning: ${lt('обороти', 'speed')}, unit: 'rpm' }],
      level: 'beginner',
    },
  ],
  examples: [
${example}
  ],
  exercises: [],
  quiz: [
${['beginner', 'intermediate', 'engineer'].map(question).join('\n')}
  ],
};
`;
}

function index({ id, name, category, titleBg, titleEn, type }) {
  const gear = type === 'gear-pair';
  return `${header('The mechanism object. NOT registered: see docs/models/' + id + '.md for what is left.')}import type { Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { makeParts } from './parts';
import { kinematics } from './kinematics';
import { assembly } from './assembly';
import { drawings } from './drawings';
import { theory } from './theory';
import { quiz } from './quiz';
${gear ? `import { A, AXIS_Y, G1, G2 } from './params';` : `import { AXIS_Y } from './params';`}

/** 'draft' while placeholder text is left; the generated test checks the model is registered only when 'ready'. */
export const STATUS: 'draft' | 'ready' = 'draft';

export const ${name}: Mechanism = {
  kind: 'mechanism',
  id: '${id}',
  category: '${category}',
  title: ${lt(titleBg, titleEn)},
  subtitle: ${lt(`${D} Кратко описание`, `${D} Short description`)},
  thumbnail: '<svg viewBox="0 0 120 80" aria-hidden="true"><circle cx="60" cy="40" r="24" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  parts: makeParts(),
  kinematics,
  readouts: [
    { label: { bg: 'n₁', en: 'n1' }, value: (s) => fmt(Math.abs(s.get('s1') ?? 0)), sign: (s) => Math.sign(s.get('s1') ?? 0) },${
      gear
        ? `
    { label: { bg: 'n₂', en: 'n2' }, value: (s) => fmt(Math.abs(s.get('s2') ?? 0)), sign: (s) => Math.sign(s.get('s2') ?? 0) },
    { label: { bg: 'i = z₂/z₁', en: 'i = z₂/z₁' }, value: () => fmt(G2.z / G1.z, 2) },`
        : ''
    }
  ],
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [${gear ? 'A / 2' : '0'}, AXIS_Y * 0.7, 0],
    views: { iso: [1, 0.85, 1.25], front: [0, 0.02, 1], top: [0, 1, 0.001], side: [1, 0.02, 0] },
  },
  section: { normal: [0, -1, 0], constant: AXIS_Y },
  maxInputRpm: 3000,
};
`;
}

function test({ id, name }) {
  return `/** ${id}: generated checks of the data, the lesson and the registration state (scripts/create-model.mjs). */
import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { catalogue } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson } from '../src/core/education';
import { createMaterialKit } from '../src/three/materials';
import { GDT_NOTES } from '../src/ui/gdt';
import { ${name}, STATUS } from '../src/mechanisms/${id}';
import { lesson } from '../src/mechanisms/${id}/lesson';

describe('${id}', () => {
  it('passes the data checks (placeholder text allowed while a draft)', () => {
    const r = checkMechanism(${name}, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES), allowDraft: STATUS === 'draft' });
    expect(r.errors).toEqual([]);
  });

  it('has a lesson whose examples recompute', () => {
    expect(checkLesson(lesson)).toEqual([]);
  });

  it('builds every part', () => {
    const materials = createMaterialKit();
    for (const p of ${name}.parts) expect(p.build({ materials }), p.id).toBeTruthy();
  });

  it('is in the catalogue only when ready', () => {
    const registered = catalogue().some((e) => e.kind === 'mechanism' && e.id === '${id}');
    expect(registered && STATUS !== 'ready').toBe(false);
  });
});
`;
}

function note({ id, name, type, category }) {
  return `# ${id}

Generated by \`scripts/create-model.mjs\` (type \`${type}\`, folder \`${category}\`). Status: **draft**, not registered.

## To do before registering

- [ ] \`params.ts\`: the real dimensions, with the source of every standard value.
- [ ] \`parts.ts\`: real geometry (src/components3d builders), bilingual names, materials, functions and dimensions.
- [ ] \`kinematics.ts\`: every moving body and link; readouts in \`index.ts\`.
- [ ] \`assembly.ts\`: the real order with hints, tool choices (\`mount\` / \`dismount\`).
- [ ] \`drawings/\`: assembly and part drawings with tappable notes.
- [ ] \`theory.ts\`, \`quiz.ts\`, \`lesson.ts\`: the content at three levels; worked examples recomputed by code.
- [ ] Thumbnail, camera, section plane, \`maxInputRpm\`.
- [ ] No \`[draft]\` text left; \`STATUS = 'ready'\` in \`index.ts\`.
- [ ] Geometry checks (collisions, floating parts) on the 3D side; a look in the browser.
- [ ] Register: \`import { ${name} } from './${id}'\` and \`registerEntry(${name})\` in \`src/mechanisms/index.ts\`.
- [ ] \`npx vitest run\` and \`npm run build\` pass.
`;
}

// ---------------------------------------------------------------- CLI

function parseArgs(argv) {
  const opts = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--type') opts.type = value();
    else if (a === '--category') opts.category = value();
    else if (a === '--title-bg') opts.titleBg = value();
    else if (a === '--title-en') opts.titleEn = value();
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('-')) throw new Error(`unknown option ${a}`);
    else if (!opts.id) opts.id = a;
    else throw new Error(`unexpected argument ${a}`);
  }
  return opts;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help || !opts.id) {
      console.log('Usage: node scripts/create-model.mjs <id> [--type gear-pair|single-shaft] [--category <folder>] [--title-bg "…"] [--title-en "…"] [--dry-run]');
      process.exit(opts.help ? 0 : 1);
    }
    const plan = createModel(opts, root);
    console.log(opts.dryRun ? 'Dry run – would write:' : 'Wrote:');
    for (const f of plan.files) console.log(`  ${f.path}`);
    for (const n of plan.notes) console.log(n);
  } catch (e) {
    console.error(`create-model: ${e.message}`);
    process.exit(1);
  }
}
