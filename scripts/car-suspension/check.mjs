/** Moves the solids of the suspension through its whole travel and steering and reports every pair that overlaps. */
import { CubicBezierCurve3, Vector3 } from 'three';
import { apply, poseAtRise, turn } from '../../src/core/engineering/wishbones.ts';
import { Manifold, bent, cut, turned } from '../formula-engine/kit.mjs';

const X = [1, 0, 0];
/** What moves together (motion.ts), and the parts that belong in each other: a bolt in its hole, a bush on its sleeve. */
const RIG = {
  lower: ['lowerArm', 'lowerBushes', 'lowerBallJoint', 'damperBolt'],
  upper: ['upperArm', 'upperBushes', 'upperBallJoint'],
  knuckle: ['knuckle', 'knucklePins', 'bearing', 'hub', 'disc', 'discScrew', 'caliper', 'pistons', 'pads', 'caliperBolts', 'caliperFittings', 'lines', 'tyre'],
  damperLow: ['damper', 'spring'],
  damperTop: ['damperRod'],
  tie: ['tieRod'],
  rack: ['rackBar'],
  link: ['dropLink'],
  bar: ['antiRollBar'],
};
const JOINED = [
  'lowerArm lowerBushes', 'upperArm upperBushes', 'lowerBushes lowerBolts', 'upperBushes upperBolts', 'subframe lowerBolts', 'tower upperBolts', 'subframe lowerBushes', 'tower upperBushes',
  'lowerArm lowerBallJoint', 'upperArm upperBallJoint', 'knuckle lowerBallJoint', 'knuckle upperBallJoint', 'knuckle knucklePins', 'knucklePins lowerBallJoint', 'knucklePins upperBallJoint',
  'knuckle bearing', 'bearing hub', 'hub disc', 'discScrew disc', 'discScrew hub', 'caliper pistons', 'caliper pads', 'pads pistons', 'caliper caliperBolts', 'caliperBolts knuckle', 'caliper caliperFittings', 'caliper lines', 'knuckle lines',
  'damper damperBolt', 'lowerArm damperBolt', 'damper damperRod', 'damper spring', 'topMount damperRod', 'topMount tower', 'topMount spring', 'knuckle tieRod', 'tieRod rackBar', 'rackBar rack', 'rack bellows', 'bellows tieRod', 'bellows rackBar',
  'rack subframe', 'dropLink lowerArm', 'dropLink antiRollBar', 'barClamp antiRollBar', 'barClamp subframe', 'bodyBolts subframe', 'bodyBolts rail', 'bodyBolts tower', 'tyre hub', 'lines brakeHose', 'lines sensorCable',
];
const NEAR = new Set(JOINED.flatMap((p) => [p, p.split(' ').reverse().join(' ')]));

/** The wheel this suspension is made for: tyre 235/45 R18 on a rim 8 inches wide, ET 45, the spokes left out. */
const tyre = (r) => turned([[214, -152], [226, -152], [231, -146], [280, -164], [r - 25, -160], [r - 6, -140], [r, -110], [r, 20], [r - 6, 50], [r - 25, 70], [280, 74], [231, 56], [226, 62], [214, 62]], [0, 0, 0], X, 72);

export function clearances(parts, D) {
  const P = D.points;
  const solids = { tyre: tyre(P.tyreR) };
  for (const [id, list] of Object.entries(parts)) {
    if (id === 'bellows') continue; // (rubber: it folds)
    solids[id] = list.solid ?? Manifold.union(Object.entries(list).filter(([k]) => k !== 'bracket').map(([, s]) => s.solid));
  }
  const rest = poseAtRise(P, 0);
  let worst = 0;
  for (const [rise, rack] of [[0, 0], [80, 0], [-80, 0], [40, 0], [-40, 0], [0, D.rack], [0, -D.rack], [0, D.rack / 2], [0, -D.rack / 2], [60, D.rack], [60, -D.rack], [-60, D.rack], [-60, -D.rack]]) {
    const p = poseAtRise(P, rise, rack);
    const now = {};
    for (const [id, s] of Object.entries(solids)) {
      const rig = Object.keys(RIG).find((k) => RIG[k].includes(id));
      if (rig === 'rack') now[id] = s.translate([rack, 0, 0]);
      else if (rig) {
        const { r, t } = p[rig];
        now[id] = s.transform([r[0][0], r[1][0], r[2][0], 0, r[0][1], r[1][1], r[2][1], 0, r[0][2], r[1][2], r[2][2], 0, ...t, 1]);
      } else now[id] = s;
    }
    // the spring at its true length: a tube of its outside and inside (its ends sit on the seats)
    const e = turn(p.damperLow, [0, 1, 2].map((i) => (P.damperTop[i] - P.damperLow[i]) / rest.damper));
    const [s0, s1] = [D.spring.s0 + 1, D.spring.s1 + p.damper - rest.damper - 1];
    const [ro, ri] = [(D.spring.D + D.spring.d) / 2, (D.spring.D - D.spring.d) / 2];
    now.spring = turned([[ri, s0], [ro, s0], [ro, s1], [ri, s1]], apply(p.lower, P.damperLow), e, 48);
    // the two lines that bend (hoses.ts)
    for (const [id, line] of Object.entries(D.lines)) {
      const a = new Vector3(...apply(p.knuckle, line.from));
      const b = new Vector3(...line.to);
      const curve = new CubicBezierCurve3(a, a.clone().add(new Vector3(...turn(p.knuckle, line.out))), b.clone().add(new Vector3(...line.into)), b);
      now[id] = bent(Array.from({ length: 29 }, (_, i) => curve.getPoint(0.03 + (0.94 * i) / 28).toArray()), line.r, 10);
    }
    const ids = Object.keys(now);
    const box = Object.fromEntries(ids.map((id) => [id, now[id].boundingBox()]));
    const found = [];
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
      if (NEAR.has(`${a} ${b}`)) return;
      if ([0, 1, 2].some((k) => box[a].min[k] > box[b].max[k] || box[b].min[k] > box[a].max[k])) return;
      const v = now[a].intersect(now[b]);
      if (v.volume() > 1) {
        const q = v.boundingBox();
        found.push(`${a}–${b} ${v.volume().toFixed(0)} mm³ at ${[0, 1, 2].map((k) => ((q.min[k] + q.max[k]) / 2).toFixed(0)).join(',')}`);
        worst = Math.max(worst, v.volume());
      }
    }));
    const gap = (a, b) => now[a].minGap(now[b], 30).toFixed(1);
    const gaps = `spring–upper arm ${gap('spring', 'upperArm')}, spring–tyre ${gap('spring', 'tyre')}, neck–spring ${gap('knuckle', 'spring')}, neck–tyre ${gap('knuckle', 'tyre')}, arm–tyre ${gap('lowerArm', 'tyre')}, bar–tyre ${gap('antiRollBar', 'tyre')}, hose–spring ${Math.min(...Object.keys(D.lines).map((id) => now[id].minGap(now.spring, 30))).toFixed(1)}, arm–disc ${gap('lowerArm', 'disc')}`;
    console.log(`wheel ${rise}, rack ${rack}: ${found.length ? found.join('; ') : 'clear'}\n   gaps, mm: ${gaps}`);
  }
  // the parts that belong together, at rest: how much metal they share
  const shared = JOINED.map((p) => p.split(' ')).filter(([a, b]) => solids[a] && solids[b] && b !== 'spring').map(([a, b]) => [a, b, solids[a].intersect(solids[b]).volume()]).filter(([, , v]) => v > 20);
  console.log(`joined parts that share more than 20 mm³: ${shared.map(([a, b, v]) => `${a}–${b} ${v.toFixed(0)}`).join(', ') || 'none'}`);
  console.log(`rubber of the hose and the cable inside the knuckle: ${parts.lines.rubber.solid.intersect(solids.knuckle).volume().toFixed(0)} mm³`);
  if (worst > 1) process.exitCode = 1;
}
