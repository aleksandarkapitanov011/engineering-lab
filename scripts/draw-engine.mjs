/**
 * Cuts the engine's solids by planes for the sheets of its drawings → src/mechanisms/formula-engine/outlines.json: for each
 * section the outlines of every cut piece, mm on the sheet's plane (to the right, up).
 *   node scripts/draw-engine.mjs      (after the dimensions or the pieces have changed)
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { createServer } from 'vite';
import { engine, movedAt } from './check-engine.mjs';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', appType: 'custom' });
const e = await engine((f) => server.ssrLoadModule(f));
await server.close();
const { P } = e;
const OWN = /^(conrod|rodShells|rodBolts|piston|rings|wristPin|clips|valves[IE]|springs[IE]|followers[IE]|plunger[RL]|crankshaft|crankGears|flywheel|camshaft[IE][RL])$/;
const still = Object.keys(e.list).filter((n) => !OWN.test(n)).map((n) => [n, e.make(n)]);
const cylinder = (n) => P.CYLINDERS.find((c) => c.n === n);
const moved = movedAt(e, THREE, 0, [cylinder(1), cylinder(4)]);
const all = [...still, ...moved];

/** Outlines of a cross section, thinned to 0.08 mm; specks are left out. */
const loops = (c) => c.simplify(0.08).toPolygons().map((l) => l.flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])).filter((l) => {
  let a = 0;
  for (let i = 0; i < l.length; i += 2) a += l[i] * l[(i + 3) % l.length] - l[(i + 2) % l.length] * l[i + 1];
  return Math.abs(a) > 5;
});
const put = (to, name, c) => {
  const l = loops(c);
  if (l.length) to[name] = [...(to[name] ?? []), ...l];
};

/** Seen from the front: the right bank stands on the left. The plane steps from one cylinder to the other and to the valves of the left one. */
const front = (s) => s.transform([0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1]);
const { CrossSection } = await import('./formula-engine/kit.mjs');
const FAR = 900;
const k = Math.SQRT1_2;
/** Points of the left bank's frame (d, w) on the sheet. */
const L = (d, w) => [(d + w) * k, (d - w) * k];
const deck = P.DECK;
const above = CrossSection.ofPolygons([[L(deck, -deck), L(deck, FAR), L(FAR, FAR), [0, FAR], [0, 2 * deck * k]]]);
const right = CrossSection.ofPolygons([[[-FAR, -FAR], [0, -FAR], [0, FAR], [-FAR, FAR]]]);
const left = CrossSection.ofPolygons([[[0, -FAR], [FAR, -FAR], [FAR, FAR], [0, FAR]]]).subtract(above);
const planes = [[cylinder(1).x, right], [cylinder(4).x, left], [cylinder(4).x + 16, above]];
const cross = {};
for (const [name, solid] of all) {
  const s = front(solid);
  for (const [x, region] of planes) put(cross, name, s.slice(x).intersect(region));
}
/** What is not cut by convention: the valves of the two cylinders, whole. */
const whole = {};
for (const [name, solid] of moved) if (/^(valves|springs|followers)/.test(name)) put(whole, name, front(solid).project());

/** Along the crankshaft, seen from the right. */
const along = {};
for (const [name, solid] of still) put(along, name, solid.slice(0));

/** Cylinder 1's own parts, stood upright: across the crankshaft, and along it through the bore's middle. */
const upright = (s) => s.rotate([-45, 0, 0]);
const rodAcross = {};
const rodAlong = {};
for (const [name, solid] of moved.filter(([n]) => /^(conrod|rodShells|rodBolts|piston|rings|wristPin|clips) 1$/.test(n))) {
  const s = upright(solid);
  put(rodAcross, name.slice(0, -2), front(s).slice(cylinder(1).x));
  put(rodAlong, name.slice(0, -2), s.translate([-cylinder(1).x, 0, 0]).slice(0));
}
const file = 'src/mechanisms/formula-engine/outlines.json';
const text = JSON.stringify({ cross, whole, along, rodAcross, rodAlong });
writeFileSync(file, `${text}\n`);
console.log(file, Math.round(text.length / 1024), 'KB', Object.entries({ cross, whole, along, rodAcross, rodAlong }).map(([n, o]) => `${n} ${Object.keys(o).length}`).join(', '));
console.log(Object.entries(rodAcross).map(([n, l]) => `${n} ${[0, 1].map((q) => { const v = l.flat().filter((_, i) => i % 2 === q); return `${Math.min(...v)}…${Math.max(...v)}`; }).join(' ')}`).join('\n'));
