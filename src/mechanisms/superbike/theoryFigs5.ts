/**
 * Animated figure of the superbike notebook, page 24: the way of the current on the real wiring –
 * out of the generator, through the regulator into the battery; from the fuses to the engine computer; and on to the
 * coils, whose spark plugs flash in the firing order, and to the lamps.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { fmt } from '../../i18n';
import { svg } from '../../ui/illus';
import { figure3d } from '../../ui/illus3d';
import { CYLS } from './engine';
import { BRANCHES, LOOMS, SINGLES } from './harnessRoutes';
import { CRANK, S } from './params';
import { BLUE, INK, ORANGE, P, RED, T, bike, cycleDeg, line, pin, smooth, text, turn } from './theoryFigs';
import { panel } from './theoryFigs2';
import { ghost } from './theoryFigs3';

const v3 = (p: readonly number[]): THREE.Vector3 => P(p[0], p[1], p[2]);
const curveOf = (pts: THREE.Vector3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts, false, 'centripetal');
/** Part of a loom, from share a of its length to share b (backwards when b < a). */
const along = (loom: 'rear' | 'front', a: number, b: number): THREE.Vector3[] => {
  const c = curveOf(LOOMS[loom].map(v3));
  const n = Math.max(2, Math.round(Math.abs(b - a) * 30));
  return Array.from({ length: n + 1 }, (_, i) => c.getPointAt(a + ((b - a) * i) / n));
};

export function currentFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['wiring', 'crankshaft', 'pistons', 'frame', 'wheelF', 'wheelR', 'fork', 'swingarm', 'nose', 'tail']);
    for (const id of ['frame', 'wheelF', 'wheelR', 'fork', 'swingarm', 'nose', 'tail'])
      s.parts.get(id)!.wrapper.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) ghost(o as THREE.Mesh, 0.07);
      });

    // The generator on the left end of the crank: magnets turning round twelve still coils.
    const gen = new THREE.Group();
    gen.position.copy(P(CRANK.x, CRANK.y, -118));
    gen.scale.setScalar(S);
    const copper = new THREE.MeshStandardMaterial({ color: '#c8702c', metalness: 0.6, roughness: 0.35 });
    const iron = new THREE.MeshStandardMaterial({ color: '#7d848d', metalness: 0.7, roughness: 0.4 });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const coil = new THREE.Mesh(new THREE.CapsuleGeometry(6.4, 13, 4, 12), copper);
      coil.position.set(32 * Math.cos(a), 32 * Math.sin(a), 0);
      coil.rotation.z = a - Math.PI / 2;
      gen.add(coil);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 18, 32).rotateX(Math.PI / 2), iron);
    const rotor = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(53, 4.5, 8, 8, Math.PI / 6 - 0.06), new THREE.MeshStandardMaterial({ color: i % 2 ? '#3c78c8' : '#c43a2c', metalness: 0.3, roughness: 0.5 }));
      m.scale.z = 2;
      m.rotation.z = (i * Math.PI) / 6;
      rotor.add(m);
    }
    gen.add(hub, rotor);
    c.scene.add(gen);

    // The current: bright beads along the cables.
    const beads = (path: THREE.CatmullRomCurve3, color: string, gap = 34): ((t: number, on: number, back?: boolean) => void) => {
      const n = Math.max(2, Math.round(path.getLength() / S / gap));
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false });
      const list = Array.from({ length: n }, () => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(6.2 * S, 12, 10), mat);
        m.renderOrder = 10;
        c.scene.add(m);
        return m;
      });
      return (t, on, swing) => {
        mat.opacity = on;
        list.forEach((m, i) => {
          m.visible = on > 0.03;
          // Alternating current only swings to and fro; direct current runs on.
          const q = swing ? (i + 0.5) / n + (0.32 / n) * Math.sin(t * 9) : ((i + t * 1.7) % n) / n;
          path.getPointAt(Math.min(1, Math.max(0, q)), m.position);
        });
      };
    };
    const phases = ([[808, 540, 574], [818, 526, 558], [830, 512, 542]] as const).map(([x, y, y1]) =>
      beads(curveOf([P(x - 12, 505, -122), P(x, y, -126), P(x, y + 13, -140), P(x + 5, y1 - 4, -151), P(851, y1, -152)]), '#ff9a2e', 18),
    );
    const charge = beads(curveOf(SINGLES.charge.map(v3)), '#ff7a1a');
    const feed = beads(curveOf([P(341, 812, 18), P(329, 836, 15), ...along('rear', 0, 1)]), '#ff7a1a');
    const coils = [['coilF1', 'front'], ['coilR1', 'rear'], ['coilF2', 'front'], ['coilR2', 'rear']].map(([id, loom]) => {
      const b = BRANCHES[id];
      const pts = [...b.points].reverse().map(v3);
      return { run: beads(curveOf([...along(loom as 'front', loom === 'front' ? 0 : 1, b.at), ...pts.slice(1)]), '#ff7a1a', 40), end: v3(b.points[0]) };
    });
    const lamps = (['lampL', 'lampR'] as const).map((id) => beads(curveOf([...along('front', 0, 1), ...[...SINGLES[id]].reverse().map(v3)]), '#ffb52e', 44));

    // Spark plugs: a flash at the end of each coil, in the firing order.
    const o = c.overlay;
    const star = coils.map(() => svg('path', { d: 'M0-13L3-4L12-5L5 1L9 10L0 5L-9 10L-5 1L-12-5L-3-4Z', fill: '#ffe14d', stroke: RED, 'stroke-width': 1.4 }, o));
    const glow = (['lampL', 'lampR'] as const).map((id) => {
      const el = svg('circle', { r: 12, fill: '#ffe98a', opacity: 0 }, o);
      return { el, at: v3(SINGLES[id][0]) };
    });

    const say = (at: THREE.Vector3, bg: string, en: string, stage: number[], p: Parameters<typeof pin>[3] = {}): { el: SVGTextElement; stage: number[] } => ({ el: pin(c, at, T(bg, en), { size: 16, ...p }), stage });
    const names = [
      say(P(830, 405, -120), 'генератор', 'generator', [0], { color: RED }),
      say(P(905, 600, -152), 'регулатор', 'regulator', [0], { color: BLUE, dx: -30, dy: -8 }),
      say(P(392, 835, 0), 'акумулатор', 'battery', [0, 1], { color: ORANGE, dy: -12 }),
      say(P(270, 850, 0), 'предпазители', 'fuses', [1], { color: RED, dx: 8, dy: 34 }),
      say(P(888, 500, 150), 'компютър', 'computer', [1, 2], { color: BLUE, dy: 18 }),
      say(P(700, 700, 60), 'искри', 'sparks', [2], { color: RED, dy: -30 }),
      say(P(1388, 718, 60), 'фарове', 'lamps', [2], { color: ORANGE, dy: -26, dx: 4 }),
    ];

    // Voltmeter and what the stage shows.
    panel(o, 6, 6, 226, 40);
    const l1 = text(o, 14, 23, '', { size: 14, anchor: 'start', color: RED });
    const l2 = text(o, 14, 39, '', { size: 11.5, anchor: 'start', weight: 600 });
    const dial = svg('g', { transform: 'translate(-312 226)' }, o) as unknown as SVGSVGElement;
    panel(dial, 318, 6, 76, 62);
    svg('path', { d: 'M328 52A28 28 0 0 1 384 52', fill: 'none', stroke: INK, 'stroke-width': 1.6 }, dial);
    svg('path', { d: 'M365.6 25.8A28 28 0 0 1 379.2 36.7', fill: 'none', stroke: '#4c9a4a', 'stroke-width': 5 }, dial);
    const needle = line(dial, 356, 52, 356, 28, { stroke: RED, 'stroke-width': 2.2, 'stroke-linecap': 'round' });
    const volts = text(dial, 356, 65, '', { size: 11.5 });
    svg('circle', { cx: 356, cy: 52, r: 2.6, fill: INK }, dial);

    const views = [
      { target: P(640, 690, -40), dir: new THREE.Vector3(0.1, 0.34, -1).normalize(), r: 58 },
      { target: P(610, 680, 40), dir: new THREE.Vector3(-0.12, 0.42, 1).normalize(), r: 66 },
      { target: P(1010, 640, 30), dir: new THREE.Vector3(0.42, 0.36, 1).normalize(), r: 76 },
    ];
    const STAGE = 6;
    return (t, dt) => {
      turn(s, dt, 26);
      rotor.rotation.z = s.inputAngle;
      const u = (t % (3 * STAGE)) / STAGE;
      const i = Math.floor(u);
      const k = smooth((u - i - 0.82) / 0.18);
      const j = (i + 1) % 3;
      const on = (q: number): number => (q === i ? 1 - k : q === j ? k : 0);
      const dir = views[i].dir.clone().lerp(views[j].dir, k);
      if (dir.length() < 0.8) dir.x -= 1 - dir.length(); // round behind the bike, not through it
      c.view(views[i].target.clone().lerp(views[j].target, k), dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.08 * Math.sin(t * 0.5)), views[i].r + (views[j].r - views[i].r) * k);
      phases.forEach((b, n) => b(t + n * 0.23, on(0), true));
      charge(t, on(0));
      feed(t, on(1));
      coils.forEach((q, n) => {
        q.run(t, on(2));
        const a = cycleDeg(s.inputAngle, CYLS[n].fire);
        const [x, y] = c.project(q.end);
        const flash = a < 70 ? on(2) * (1 - a / 90) : 0;
        star[n].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.7 + 0.8 * flash).toFixed(2)})`);
        star[n].setAttribute('opacity', flash.toFixed(2));
      });
      lamps.forEach((b) => b(t, on(2)));
      glow.forEach((g) => {
        const [x, y] = c.project(g.at);
        g.el.setAttribute('cx', x.toFixed(1));
        g.el.setAttribute('cy', y.toFixed(1));
        g.el.setAttribute('opacity', (0.75 * on(2)).toFixed(2));
      });
      for (const n of names) n.el.setAttribute('opacity', Math.max(...n.stage.map(on)).toFixed(2));
      const U = 14.2 + 0.12 * Math.sin(t * 2.3);
      const a = Math.PI * (1 - (U - 10) / 6);
      needle.setAttribute('x2', (356 + 24 * Math.cos(a)).toFixed(1));
      needle.setAttribute('y2', (52 - 24 * Math.sin(a)).toFixed(1));
      volts.textContent = `${fmt(U, 1)} V`;
      const now = k > 0.5 ? j : i;
      l1.textContent = [T('1 · зареждане', '1 · charging'), T('2 · към компютъра', '2 · to the computer'), T('3 · искра и светлина', '3 · spark and light')][now];
      l2.textContent = [T('регулаторът прави прав ток', 'the regulator makes direct current'), T('през предпазителите', 'through the fuses'), T('бобините пращат по 30 000 V', 'the coils send 30 000 V each')][now];
    };
  });
}
