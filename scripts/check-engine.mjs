/**
 * Exact overlaps (mm³) in the engine: every pair of still pieces as they stand with the crankshaft at 0, then the
 * moving ones through a whole cycle – two turns of the crankshaft – against each other and what is round them.
 *   node scripts/check-engine.mjs [still | cycle] [step in degrees, 20] [names…]
 * tests/formula-engine-fit.test.ts runs a shorter version of the cycle.
 */
import { createServer } from 'vite';
import { pieces } from './formula-engine/pieces.mjs';

const OWN = /^(conrod|rodShells|rodBolts|piston|rings|wristPin|clips|valves[IE]|springs[IE]|followers[IE]|plunger[RL])$/;
const deg = Math.PI / 180;

/** The pieces and the places of the moving ones. `ssr` loads a TypeScript module. */
export async function engine(ssr) {
  const P = await ssr('/src/mechanisms/formula-engine/params.ts');
  const M = await ssr('/src/mechanisms/formula-engine/build.ts');
  const { list } = pieces({ ...P, involute: await ssr('/src/core/involute.ts'), turbo: await ssr('/src/mechanisms/turbocharger/params.ts') });
  const made = new Map();
  const make = (n) => made.get(n) ?? made.set(n, list[n][0]()).get(n);
  /** Moves a piece by the matrix three.js gives (scene units → mm in its translation). */
  const by = (solid, m) => {
    const e = m.elements;
    return solid.transform([e[0], e[1], e[2], 0, e[4], e[5], e[6], 0, e[8], e[9], e[10], 0, e[12] / P.S, e[13] / P.S, e[14] / P.S, 1]);
  };
  return { P, M, list, make, by };
}
/** Volume shared by two solids and where, or null. */
export function shared(a, b, least = 1) {
  const [p, q] = [a.boundingBox(), b.boundingBox()];
  if ([0, 1, 2].some((k) => p.min[k] > q.max[k] || q.min[k] > p.max[k])) return null;
  const x = a.intersect(b);
  const v = x.volume();
  if (v <= least) return null;
  const box = x.decompose().sort((s, t) => t.volume() - s.volume())[0].boundingBox();
  return { v, at: [0, 1, 2].map((k) => `${box.min[k].toFixed(1)}…${box.max[k].toFixed(1)}`).join(' ') };
}

/** Everything that moves for the crank angle `theta` as [name, solid]; `cylinders`: which ones. */
export function movedAt({ P, M, make, by }, THREE, theta, cylinders) {
  const out = [];
  const spin = (name, body) => {
    const b = M.BODIES.find((x) => x.id === body);
    const a = theta * M.TURNS.get(body);
    const o = new THREE.Vector3(...b.origin);
    const m = new THREE.Matrix4().makeTranslation(o).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...b.axis), a)).multiply(new THREE.Matrix4().makeTranslation(o.clone().negate()));
    out.push([name, by(make(name), m)]);
  };
  for (const n of ['crankshaft', 'crankGears', 'flywheel']) spin(n, 'crank');
  for (const s of ['R', 'L']) for (const k of ['I', 'E']) spin(`camshaft${k}${s}`, `cam${k}${s}`);
  for (const [n, pose] of [[['conrod', 'rodShells', 'rodBolts'], M.poseRods], [['piston', 'rings', 'wristPin', 'clips'], M.posePistons]])
    for (const c of cylinders) {
      const m = place(THREE, pose(c.side), P, c, theta);
      for (const name of n) out.push([`${name} ${c.n}`, by(make(name), m)]);
    }
  for (const [n, pose] of [[['valves', 'springs'], M.poseValves], [['followers'], M.poseFollowers]])
    for (const c of cylinders)
      ['I', 'E'].forEach((k, j) => {
        const m = place(THREE, pose(c.side), P, c, theta, j);
        for (const name of n) out.push([`${name}${k} ${c.n}`, by(make(name + k), m)]);
      });
  for (const s of ['R', 'L']) {
    const root = stand(THREE, 1);
    M.posePlunger(s)(root, theta);
    out.push([`plunger${s}`, by(make(`plunger${s}`), root.children[0].children[0].matrix.compose(root.children[0].children[0].position, root.children[0].children[0].quaternion, new THREE.Vector3(1, 1, 1)))]);
  }
  return out;
}
/** Empty groups as the parts of the model have them, for the poses to move. */
function stand(THREE, n) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) g.add(new THREE.Group().add(new THREE.Group(), new THREE.Group()));
  return new THREE.Group().add(g);
}
function place(THREE, pose, P, c, theta, inner) {
  const root = stand(THREE, 3);
  pose(root, theta);
  root.updateMatrixWorld(true);
  const o = root.children[0].children[P.CYLINDERS.filter((x) => x.side === c.side).indexOf(c)];
  return (inner === undefined ? o : o.children[inner]).matrixWorld;
}
/** Still pieces near the moving ones. */
export const ROUND = ['block', 'sump', 'mainShells', 'oilJets', 'mainBolts', ...['R', 'L'].flatMap((s) => ['liners', 'gasket', 'head', 'seats', 'guides', 'plugMetal', 'injectors', 'headStuds', 'followerShafts', 'camCaps', 'camCover', 'fuelPump', 'capBolts', 'coils'].map((n) => n + s)), 'rearPlate', 'frontPlate'];

/** Overlaps at a crank angle, among moving pieces and with the still ones. */
export function clashes(e, THREE, theta, cylinders, least = 1) {
  const moved = movedAt(e, THREE, theta, cylinders);
  const round = ROUND.map((n) => [n, e.make(n)]);
  const out = [];
  moved.forEach(([n, a], i) => {
    for (const [m, b] of [...moved.slice(i + 1), ...round]) {
      const x = shared(a, b, least);
      if (x) out.push({ pair: `${n} × ${m}`, theta: Math.round(theta / deg), ...x });
    }
  });
  return out;
}

if (process.argv[1]?.endsWith('check-engine.mjs')) {
  const [what = 'still', step = '20', ...only] = process.argv.slice(2);
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', appType: 'custom' });
  const e = await engine((f) => server.ssrLoadModule(f));
  const THREE = await import('three');
  await server.close();
  if (what === 'still') {
    const S = Object.keys(e.list).filter((n) => !OWN.test(n)).map((n) => [n, e.make(n)]);
    let n = 0;
    S.forEach(([a, x], i) => S.slice(i + 1).forEach(([b, y]) => {
      if (only.length && !only.some((o) => a.startsWith(o) || b.startsWith(o))) return;
      const hit = shared(x, y);
      if (hit) console.log(`${a} × ${b}: ${hit.v.toFixed(0)} mm³ at ${hit.at}`, ++n && '');
    }));
    console.log(n, 'pairs');
  } else {
    const worst = new Map();
    for (let a = 0; a < 720; a += +step) for (const h of clashes(e, THREE, a * deg, e.P.CYLINDERS.filter((c) => !only.length || only.includes(String(c.n))))) if (h.v > (worst.get(h.pair)?.v ?? 0)) worst.set(h.pair, { ...h, times: (worst.get(h.pair)?.times ?? 0) + 1 });
    for (const h of [...worst.values()].sort((x, y) => y.v - x.v)) console.log(`${h.pair}: ${h.v.toFixed(0)} mm³ at ${h.theta}° in ${h.at} (${h.times} worse)`);
    console.log(worst.size, 'pairs');
  }
}
