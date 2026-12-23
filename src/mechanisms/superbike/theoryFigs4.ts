/**
 * Animated figures of the superbike notebook, pages 18–23:
 * - the bike through one corner, with the circle of grip under the rear tyre and beside it;
 * - the bike leaning into a turn by countersteering, seen from behind;
 * - the intake: air down through the trumpets and butterflies of the airbox, petrol from the injectors;
 * - the exhaust: the pressure wave of a front cylinder down its pipe and back, against the valves' timing;
 * - a ball bearing in the front wheel's hub, the balls coloured by their load;
 * - a tightened and a loose bolt under the same load (a drawing).
 */
import * as THREE from 'three';
import type { IllustrationHandle, MotionDef } from '../../core/types';
import type { MechanismScene } from '../../three/mechanismScene';
import { fmt } from '../../i18n';
import { animated, arrowDefs, makeRoot, svg } from '../../ui/illus';
import { figure3d, overlayArrow, type Fig3DContext } from '../../ui/illus3d';
import { CYLS } from './engine';
import { DISC_Z } from './glb';
import { motions } from './motion';
import { FW, RW, S, STEER_LOCK_DEG } from './params';
import { MU_TYRE, N_RED, TYRE_RT, VALVES, valveLift } from './physics';
import { AIR_SHOT, BALL, BOLT, CAGE, FILL, FUEL_SHOT, P_BEARING, PHI, airFlow, joint, preload, topBall, tunedSpeed, turnIn, waveBack } from './physicsRide';
import { COLLECTOR_ON, FRONT_A } from './silencer';
import { BLUE, INK, ORANGE, P, PENCIL, RED, T, bike, cycleDeg, deg, halo, line, pathOf, pin, setLine, smooth, text, turn } from './theoryFigs';
import { BG, panel } from './theoryFigs2';
import { at, curve, ghost } from './theoryFigs3';
import { BORE_Z, THROTTLES } from './throttle';

/** The bike on a road, in a group that `leanTo` leans over its tyres (rad, positive to the right). */
function onRoad(c: Fig3DContext, s: MechanismScene): { gy: number; leanTo(a: number): void } {
  const lean = new THREE.Group();
  c.scene.add(lean);
  lean.add(s.root);
  s.root.updateMatrixWorld(true);
  const gy = new THREE.Box3().setFromObject(s.parts.get('wheelR')!.wrapper).min.y / S;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 1 }));
  ground.position.y = gy * S - 0.05;
  c.scene.add(ground);
  const yc = (gy + TYRE_RT * 1000) * S;
  return {
    gy,
    leanTo(a) {
      lean.rotation.x = a;
      lean.position.set(0, yc - yc * Math.cos(a), -yc * Math.sin(a));
    },
  };
}

// ------------------------------------------------------------------ Fig. 18 – the circle of grip

/** One corner to the right: time, braking (−) or throttle (+) and cornering, as parts of the grip. */
const LAP: [number, number, number][] = [
  [0, 0.25, 0],
  [1, 0.25, 0],
  [1.5, -0.85, 0],
  [3, -0.85, 0],
  [4.2, -0.62, 0.72],
  [5.2, 0, 0.95],
  [6.4, 0, 0.95],
  [7.6, 0.55, 0.72],
  [8.8, 0.75, 0.1],
  [9.6, 0.25, 0],
];

export function gripFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c);
    const road = onRoad(c, s);
    // The circle on the road under the rear tyre.
    const R = 340;
    const disc = new THREE.Mesh(new THREE.RingGeometry((R - 9) * S, R * S, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8322b' }));
    disc.position.copy(P(RW.x, road.gy + 1, 0));
    c.scene.add(disc);
    const o = c.overlay;
    const under = overlayArrow(o, RED, 'grU');
    panel(o, 6, 6, 214, 42);
    const head = text(o, 13, 24, '', { size: 14, anchor: 'start', color: RED });
    const sub = text(o, 13, 41, '', { size: 11.5, anchor: 'start', weight: 600 });
    // The circle of grip.
    const C = [302, 214] as const;
    const r = 54;
    panel(o, 234, 134, 160, 160);
    svg('circle', { cx: C[0], cy: C[1], r, fill: RED, 'fill-opacity': 0.07, stroke: RED, 'stroke-width': 2 }, o);
    line(o, C[0] - r - 6, C[1], C[0] + r, C[1], { stroke: PENCIL, 'stroke-width': 0.9 });
    line(o, C[0], C[1] - r - 6, C[0], C[1] + r + 6, { stroke: PENCIL, 'stroke-width': 0.9 });
    text(o, C[0], C[1] - r - 9, T('газ', 'throttle'), { size: 11, color: PENCIL, weight: 600 });
    text(o, C[0], C[1] + r + 16, T('спиране', 'braking'), { size: 11, color: PENCIL, weight: 600 });
    text(o, 392, C[1] + 4, T('завой', 'turn'), { size: 10, color: PENCIL, weight: 600, anchor: 'end' });
    
    const trail = curve(o, BLUE, 2.4);
    arrowDefs(o as SVGSVGElement, 'grA', RED);
    const arrow = line(o, C[0], C[1], C[0], C[1], { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-grA)' });
    const END = LAP[LAP.length - 1][0];
    const lap = (t: number): [number, number] => {
      let i = 0;
      while (i < LAP.length - 2 && t > LAP[i + 1][0]) i++;
      const [t0, x0, y0] = LAP[i];
      const [t1, x1, y1] = LAP[i + 1];
      const k = smooth((t - t0) / (t1 - t0));
      if (!y0 && !y1) return [x0 + (x1 - x0) * k, 0];
      // Round the circle, not straight across it.
      const a0 = Math.atan2(y0, x0);
      const a = a0 + (Math.atan2(y1, x1) - a0) * k;
      const m = Math.hypot(x0, y0) + (Math.hypot(x1, y1) - Math.hypot(x0, y0)) * k;
      return [m * Math.cos(a), m * Math.sin(a)];
    };
    const target = P(690, 330, 60);
    const dir = new THREE.Vector3(-1, 0.52, 0.3).normalize();
    return (t, dt) => {
      const u = t % END;
      const [x, y] = lap(u);
      const tip = (ax: number, ay: number): [number, number] => [C[0] + r * ay, C[1] - r * ax];
      setLine(arrow, [C[0], C[1]], tip(x, y));
      const pts: [number, number][] = [];
      for (let q = 0; q <= u; q += 0.08) pts.push(tip(...lap(q)));
      trail.setAttribute('d', pts.length > 1 ? pathOf(pts) : '');
      const used = Math.hypot(x, y);
      head.textContent = u < 1.2 ? T('права', 'straight') : u < 3.1 ? T('силно спиране', 'hard braking') : u < 5 ? T('пуска спирачката и накланя', 'easing the brake, leaning in') : u < 6.5 ? T('само завива', 'only cornering') : T('изправя и дава газ', 'standing up, opening up');
      sub.textContent = T(`${fmt(Math.abs(x) * MU_TYRE, 1)} g напред/назад · ${fmt(y * MU_TYRE, 1)} g встрани`, `${fmt(Math.abs(x) * MU_TYRE, 1)} g along · ${fmt(y * MU_TYRE, 1)} g sideways`);
      road.leanTo(Math.atan(y * MU_TYRE));
      turn(s, dt, 170 + 60 * (1 - used));
      c.view(target, dir, 158);
      const p0 = P(RW.x, road.gy + 2, 0);
      under(c.project(p0), c.project(P(RW.x + R * x, road.gy + 2, R * y)));
    };
  });
}

// ------------------------------------------------------------------ Fig. 19 – countersteering

export function counterFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c);
    // The model's own steering motion, held at the angle wanted (drawn 12 times larger).
    const own = motions.find((m) => m.id === 'steer')!;
    let steer = 0;
    const def: MotionDef = {
      ...own,
      rigs: own.rigs!.filter((r) => r.id === 'steer'),
      pose(_t, rig, part) {
        // The motion swings as a sine from lock to lock: the time, past its start, at which it stands at this angle.
        own.pose!(own.duration / 2 + (own.duration / (2 * Math.PI)) * Math.asin(steer / STEER_LOCK_DEG), rig, part);
      },
    };
    s.playMotion(def);
    const road = onRoad(c, s);
    const o = c.overlay;
    const push = overlayArrow(o, RED, 'csP');
    const side = overlayArrow(o, BLUE, 'csS');
    const pushT = halo(text(o, 0, 0, T('бута', 'push'), { size: 14, color: RED }));
    const sideT = halo(text(o, 0, 0, T('гумите тръгват наляво', 'the tyres go left'), { size: 13.5, color: BLUE }));
    panel(o, 6, 6, 246, 42);
    const head = text(o, 13, 24, '', { size: 14, anchor: 'start', color: RED });
    const sub = text(o, 13, 41, '', { size: 11.5, anchor: 'start', weight: 600 });
    // Steering and lean against time.
    const V = 100;
    const END = 1.3;
    const X0 = 252;
    const X1 = 386;
    const YS = 196;
    const YL = 282;
    panel(o, X0 - 12, 128, X1 - X0 + 20, 166);
    const px = (q: number): number => X0 + ((X1 - X0) * q) / END;
    const ys = (d: number): number => YS - 36 * d;
    const yl = (l: number): number => YL - 1.4 * l;
    line(o, X0, YS, X1, YS, { stroke: INK, 'stroke-width': 1.1 });
    line(o, X0, YL, X1, YL, { stroke: INK, 'stroke-width': 1.1 });
    text(o, X0 + 2, 144, T('кормило', 'steering'), { size: 11.5, anchor: 'start', color: RED });
    text(o, X0 + 2, 230, T('наклон', 'lean'), { size: 11.5, anchor: 'start', color: BLUE });
    text(o, X0 + 2, YS - 14, T('надясно', 'right'), { size: 9, anchor: 'start', color: PENCIL, weight: 600 });
    text(o, X1, YS + 13, T('наляво', 'left'), { size: 9, anchor: 'end', color: PENCIL, weight: 600 });
    const all = Array.from({ length: 66 }, (_, i) => (i / 65) * END);
    const lines = [
      [RED, (q: number) => ys(turnIn(q, V).steer)],
      [BLUE, (q: number) => yl(turnIn(q, V).lean)],
    ] as const;
    for (const [col, fn] of lines) {
      const g = curve(o, col, 2.2);
      g.setAttribute('d', pathOf(all.map((q) => [px(q), fn(q)] as [number, number])));
    }
    const dS = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.3 }, o);
    const dL = svg('circle', { r: 4.5, fill: BLUE, stroke: '#fff', 'stroke-width': 1.3 }, o);
    const target = P(640, 470, 250);
    const dir = new THREE.Vector3(-1, 0.5, 0.04).normalize();
    const SLOW = 0.12;
    const TURN = END / SLOW;
    return (t, dt) => {
      const u = t % (TURN + 3.4);
      // 1 s upright, the turn-in slowed down, a moment in the corner and back up.
      const q = Math.min(END, Math.max(0, (u - 1) * SLOW));
      const back = 1 - smooth((u - TURN - 2.2) / 1.1);
      const now = turnIn(q, V);
      steer = -now.steer * 12 * back;
      road.leanTo(now.lean * deg * back);
      turn(s, dt, 200);
      c.view(target, dir, 150);
      at(dS, px(q), ys(now.steer));
      at(dL, px(q), yl(now.lean));
      const away = now.steer < -0.02 && back === 1;
      head.textContent = q === 0 ? T('направо', 'straight on') : away ? T('1. бута десния край', '1. pushes the right end') : now.lean < 33 ? T('2. пада надясно', '2. falls to the right') : T('3. колелото сочи в завоя', '3. the wheel points into the turn');
      sub.textContent = T(
        `кормило ${fmt(Math.abs(now.steer), 1)}° ${now.steer < -0.02 ? 'наляво' : now.steer > 0.02 ? 'надясно' : ''} · наклон ${fmt(now.lean)}°`,
        `steering ${fmt(Math.abs(now.steer), 1)}° ${now.steer < -0.02 ? 'left' : now.steer > 0.02 ? 'right' : ''} · lean ${fmt(now.lean)}°`,
      );
      for (const el of [pushT, sideT]) el.setAttribute('opacity', away ? '1' : '0');
      if (!away) {
        push([-9, -9], [-9, -9]);
        side([-9, -9], [-9, -9]);
        return;
      }
      const grip = P(905, 800, 330);
      const a = c.project(grip.clone().add(new THREE.Vector3(-170 * S, 0, 0)));
      const b = c.project(grip.clone().add(new THREE.Vector3(120 * S, 0, 0)));
      push(a, b);
      pushT.setAttribute('x', (a[0] + 24).toFixed(1));
      pushT.setAttribute('y', (a[1] + 6).toFixed(1));
      const w = P(RW.x, road.gy + 30, -110);
      const w1 = P(RW.x, road.gy + 30, -330);
      const p0 = c.project(w);
      const p1 = c.project(w1);
      side(p0, p1);
      sideT.setAttribute('x', Math.max(80, p1[0]).toFixed(1));
      sideT.setAttribute('y', (p1[1] + 24).toFixed(1));
    };
  });
}

// ------------------------------------------------------------------ Fig. 20 – the intake

export function intakeFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['frame', 'engine']);
    // Of the frame only the airbox, its shell and lid see-through; the engine only hinted at round the throttles.
    const box = s.root.getObjectByName('airbox')!;
    const flaps: THREE.Object3D[] = [];
    const inside = (o: THREE.Object3D, names: string[]): boolean => {
      for (let q: THREE.Object3D | null = o; q; q = q.parent) if (names.includes(q.name)) return true;
      return false;
    };
    s.root.traverse((o) => {
      if (o.name === 'throttle-butterfly') flaps.push(o);
      const m = o as THREE.Mesh;
      if (!m.isMesh || inside(m, ['throttles', 'fuel-injection'])) return;
      if (inside(m, ['airbox'])) {
        if (/shell|lid|frame|screws/.test(m.name)) ghost(m, 0.16);
        else if (/filter$/.test(m.name)) ghost(m, 0.5);
      } else if (inside(m, ['frame'])) m.visible = false;
    });
    s.parts.get('frame')!.wrapper.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !inside(o, ['airbox'])) o.visible = false;
    });
    s.parts.get('engine')!.wrapper.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !inside(o, ['throttles', 'fuel-injection'])) ghost(o as THREE.Mesh, 0.1);
    });
    void box;
    // The four bores with their cylinders: front bank ahead, each bank's two by their side.
    const bores = THROTTLES.flatMap((th, b) => BORE_Z.map((z, i) => ({ x: th.x, y: th.y, lean: th.lean, z, back: b === 0 ? -1 : 1, cyl: CYLS.filter((q) => q.bank === (b === 0 ? 'R' : 'F'))[i] })));
    const dots = (n: number, r: number, color: string): THREE.Mesh[] =>
      Array.from({ length: n }, () => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r * S, 10, 8), new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false }));
        m.renderOrder = 10;
        c.scene.add(m);
        return m;
      });
    const AIR = 22;
    const FUEL = 9;
    const flows = bores.map((b) => ({ b, air: dots(AIR, 4.6, '#2f7fe0'), fuel: dots(FUEL, 3.2, '#e0782f'), q: 0 }));
    const fresh = dots(16, 3.6, '#2f7fe0');
    pin(c, P(925, 838, -54), T('фуния', 'trumpet'), { color: INK, size: 13.5 });
    pin(c, P(778, 768, -54), T('клапа', 'butterfly'), { color: ORANGE, size: 13.5, dx: 8, dy: 34 });
    pin(c, P(735, 778, -54), T('дюза', 'injector'), { color: RED, size: 13.5, dx: 36, dy: 34 });
    pin(c, P(1090, 850, 0), T('въздух', 'air'), { color: BLUE, size: 13.5, dx: -14, dy: 26 });
    const o = c.overlay;
    panel(o, 6, 6, 236, 42);
    const l1 = text(o, 13, 24, '', { size: 14, anchor: 'start', color: RED });
    const l2 = text(o, 13, 41, '', { size: 11.5, anchor: 'start', weight: 600 });
    panel(o, 6, 252, 388, 42);
    const l3 = text(o, 14, 270, '', { size: 12.5, anchor: 'start', color: BLUE });
    const l4 = text(o, 14, 287, '', { size: 12.5, anchor: 'start', color: ORANGE });
    const target = P(865, 772, 0);
    const dir = new THREE.Vector3(-0.35, 0.42, -1).normalize();
    const CYCLE = 12;
    return (t, dt) => {
      // Idle, opening up to the red line, closing again.
      const u = t % CYCLE;
      const k = u < 2 ? 0 : u < 6 ? smooth((u - 2) / 4) : u < 9 ? 1 : 1 - smooth((u - 9) / 2);
      const n = 1200 + (N_RED - 1200) * k;
      const open = (6 + 78 * k) * deg;
      const fill = 0.2 + 0.8 * k; // how full the cylinder gets
      turn(s, dt, 30 + 14 * k);
      for (const fl of flaps) fl.rotation.z = fl.userData.lean + fl.userData.turn * open;
      for (const f of flows) {
        const a = (cycleDeg(s.inputAngle, f.b.cyl.fire) - VALVES.intake.open + 720) % 720;
        const on = a < VALVES.intake.dur;
        const flow = on ? Math.sin((Math.PI * a) / VALVES.intake.dur) : 0;
        f.q = (f.q + dt * (0.1 + 1.1 * flow) * (0.5 + 0.7 * k)) % 1;
        f.air.forEach((m, i) => {
          const q = (f.q + i / AIR) % 1;
          // From above the trumpet, drawn together at its mouth, down past the butterfly.
          const y = 905 - 215 * q;
          const spread = 1 + 1.3 * Math.max(0, 1 - q / 0.32) ** 2;
          const w = i * 2.4;
          const rr = 17 * spread;
          m.position.copy(P(f.b.x + f.b.lean * (y - f.b.y) + rr * Math.cos(w), y, f.b.z + rr * Math.sin(w)));
          (m.material as THREE.MeshBasicMaterial).opacity = (0.2 + 0.8 * flow) * (0.35 + 0.65 * fill) * Math.min(1, 8 * q, 8 * (1 - q));
        });
        f.fuel.forEach((m, i) => {
          const q = (t * 1.6 + i / FUEL) % 1;
          const w = i * 2.4;
          const rr = 13 * q;
          m.position.copy(P(f.b.x + f.b.back * (34 - 34 * q) + rr * Math.cos(w), f.b.y - 4 - 62 * q, f.b.z + rr * Math.sin(w)));
          (m.material as THREE.MeshBasicMaterial).opacity = flow * (0.35 + 0.65 * fill) * (1 - q * 0.5);
        });
      }
      fresh.forEach((m, i) => {
        const q = (t * (0.15 + 0.5 * k) + i / fresh.length) % 1;
        m.position.copy(P(1120 - 200 * q, 846 + 24 * Math.sin(Math.PI * q), 34 * Math.cos(i * 2.4)));
        (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 6 * q, 4 * (1 - q)) * (0.35 + 0.65 * k);
      });
      l1.textContent = `${fmt(Math.round(n / 100) * 100)} ${T('min⁻¹', 'rpm')}`;
      l2.textContent = T(`клапите са отворени ${fmt(open / deg)}°`, `the butterflies stand open ${fmt(open / deg)}°`);
      l3.textContent = T(`една глътка: ${fmt(Math.round((AIR_SHOT * fill) / 10) * 10)} mg въздух + ${fmt(FUEL_SHOT * fill)} mg бензин`, `one gulp: ${fmt(Math.round((AIR_SHOT * fill) / 10) * 10)} mg of air + ${fmt(FUEL_SHOT * fill)} mg of petrol`);
      l4.textContent = T(`за секунда: ${fmt((airFlow(n) / FILL) * fill)} литра въздух`, `each second: ${fmt((airFlow(n) / FILL) * fill)} litres of air`);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.14 * Math.sin(t * 0.25)), 27);
    };
  });
}

// ------------------------------------------------------------------ Fig. 21 – the wave in the exhaust

export function exhaustFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['exhaust', 'cylinders', 'crankshaft', 'pistons']);
    s.parts.get('exhaust')!.wrapper.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) ghost(o as THREE.Mesh, 0.55);
    });
    const path = new THREE.CatmullRomCurve3([...FRONT_A, ...COLLECTOR_ON.slice(1)].map((p) => P(p.x, p.y, p.z)), false, 'centripetal');
    const N = 11;
    const beads = Array.from({ length: N }, (_, i) => {
      const w = Math.exp(-(((i - (N - 1) / 2) / 2.6) ** 2));
      const m = new THREE.Mesh(new THREE.SphereGeometry((8 + 15 * w) * S, 16, 12), new THREE.MeshBasicMaterial({ color: '#e8431f', transparent: true, opacity: 0.25 + 0.6 * w, depthTest: false }));
      m.renderOrder = 10;
      c.scene.add(m);
      return m;
    });
    const hot = new THREE.Color('#e8431f');
    const cold = new THREE.Color('#2f7fe0');
    const o = c.overlay;
    pin(c, P(393, 598, 36), T('тук се разширява', 'it widens here'), { color: BLUE, size: 12.5, dx: 62, dy: -6 });
    // Valve lifts against the crank angle, and when the wave is back.
    const X0 = 206;
    const X1 = 386;
    const H = 44;
    panel(o, 6, 204, 182, 90);
    const l1 = text(o, 14, 228, '', { size: 15, anchor: 'start', color: RED });
    const l2 = text(o, 14, 252, '', { size: 11.5, anchor: 'start', weight: 600 });
    const l3 = text(o, 14, 274, '', { size: 12, anchor: 'start', color: BLUE });
    const A0 = 100;
    const A1 = 620;
    const base = 286;
    panel(o, X0 - 12, base - H - 38, X1 - X0 + 20, H + 48);
    const px = (a: number): number => X0 + ((X1 - X0) * (a - A0)) / (A1 - A0);
    line(o, X0, base, X1, base, { stroke: INK, 'stroke-width': 1.1 });
    svg('rect', { x: px(VALVES.intake.open), y: base - H - 2, width: px(VALVES.exhaust.open + VALVES.exhaust.dur) - px(VALVES.intake.open), height: H + 2, fill: ORANGE, opacity: 0.35 }, o);
    for (const [v, col] of [
      [VALVES.exhaust, RED],
      [VALVES.intake, BLUE],
    ] as const) {
      const pts: [number, number][] = [];
      for (let a = 0; a <= v.dur; a += 5) pts.push([px(v.open + a), base - (H * valveLift(v, v.open + a)) / v.lift]);
      curve(o, col, 2.2).setAttribute('d', pathOf(pts));
    }
    text(o, X0 + 2, base - H - 24, T('изпускателен', 'exhaust valve'), { size: 10, anchor: 'start', color: RED });
    text(o, X1, base - H - 24, T('всмукателен', 'intake valve'), { size: 10, anchor: 'end', color: BLUE });
    text(o, px(360), base - H - 9, T('двата отворени', 'both open'), { size: 9.5, color: ORANGE });
    const mark = line(o, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 1.6, 'stroke-dasharray': '4 3' });
    const dot = svg('circle', { r: 5, fill: RED, stroke: '#fff', 'stroke-width': 1.4 }, o);
    const best = tunedSpeed();
    const speeds = [best, 6000, N_RED];
    const target = P(742, 292, 0);
    const dir = new THREE.Vector3(0.2, 0.16, 1).normalize();
    const ONE = 5;
    return (t, dt) => {
      const n = speeds[Math.floor(t / ONE) % speeds.length];
      const u = (t % ONE) / ONE;
      const back = waveBack(n);
      // The wave is out for the same time of the figure at every speed; the crank turns further when faster.
      const q = Math.min(1, u / 0.78);
      const x = q < 0.5 ? 2 * q : 2 - 2 * q;
      const returning = q >= 0.5;
      beads.forEach((m, i) => {
        const e = Math.min(1, Math.max(0, x + ((i - (N - 1) / 2) * 0.011)));
        m.position.copy(path.getPointAt(e));
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.copy(returning ? cold : hot);
        m.visible = u < 0.8;
      });
      const a = VALVES.exhaust.open + (back - VALVES.exhaust.open) * q;
      at(dot, px(Math.min(a, A1)), base);
      dot.setAttribute('fill', returning ? BLUE : RED);
      setLine(mark, [px(back), base], [px(back), base - H - 4]);
      const good = back > VALVES.intake.open && back < VALVES.exhaust.open + VALVES.exhaust.dur;
      l1.textContent = `${fmt(Math.round(n / 100) * 100)} ${T('min⁻¹', 'rpm')}`;
      l2.textContent = returning ? T('вълната се връща и засмуква', 'the wave returns and sucks') : T('вълната бяга по тръбата', 'the wave runs down the pipe');
      l3.textContent = good ? T('връща се точно навреме', 'back just in time') : back <= VALVES.intake.open ? T('връща се твърде рано', 'back too early') : T('връща се твърде късно', 'back too late');
      turn(s, dt, 10);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.25)), 57);
    };
  });
}

// ------------------------------------------------------------------ Fig. 22 – the wheel bearing

export function bearingFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['wheelF']);
    s.parts.get('wheelF')!.wrapper.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) ghost(o as THREE.Mesh, 0.07);
    });
    const g = new THREE.Group();
    g.position.copy(P(FW.x, FW.y, -DISC_Z + 14));
    g.scale.setScalar(S);
    c.scene.add(g);
    const steel = c.kit.steel();
    const rp = BALL.pitch / 2;
    const rb = BALL.d / 2;
    const w = BALL.width / 2;
    // The rings as turned profiles with the balls' groove, about z.
    const ring = (r0: number, r1: number, grooveIn: boolean): THREE.Mesh => {
      const pts: THREE.Vector2[] = [];
      const face = grooveIn ? r0 : r1;
      const other = grooveIn ? r1 : r0;
      const n = 14;
      // Only the far half of the ring, cut through the balls' middle, so that they are seen.
      const half = Math.sqrt(Math.max(0, (rb * 1.04) ** 2 - (rp - face) ** 2));
      for (let i = 0; i <= n; i++) {
        const y = (half * i) / n;
        const dr = Math.sqrt(Math.max(0, (rb * 1.04) ** 2 - y * y));
        pts.push(new THREE.Vector2(grooveIn ? rp + dr : rp - dr, y));
      }
      pts.push(new THREE.Vector2(face, w), new THREE.Vector2(other, w), new THREE.Vector2(other, 0), pts[0].clone());
      const geo = new THREE.LatheGeometry(pts, 72).rotateX(Math.PI / 2);
      const mat = (steel as THREE.MeshStandardMaterial).clone();
      mat.side = THREE.DoubleSide;
      return new THREE.Mesh(geo, mat);
    };
    const outer = ring(rp + 2.1, BALL.outer / 2, true);
    const inner = ring(BALL.bore / 2, rp - 2.1, false);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(BALL.bore / 2 - 0.1, BALL.bore / 2 - 0.1, 60, 48).rotateX(Math.PI / 2), c.kit.darkSteel());
    axle.position.z = 28;
    // A mark on the turning ring.
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.6, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8322b' }));
    spot.position.set(BALL.outer / 2 - 1.6, 0, -0.2);
    const turning = new THREE.Group();
    turning.add(outer, spot);
    const grey = new THREE.Color('#c9d2dc');
    const hot = new THREE.Color('#e02a1a');
    const balls = Array.from({ length: BALL.balls }, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(rb, 24, 18), new THREE.MeshStandardMaterial({ color: grey, metalness: 0.35, roughness: 0.25 }));
      return m;
    });
    const cage = new THREE.Mesh(new THREE.TorusGeometry(rp, 0.6, 8, 72), new THREE.MeshStandardMaterial({ color: '#c79a4b', metalness: 0.7, roughness: 0.4 }));
    g.add(turning, inner, axle, cage, ...balls);
    const o = c.overlay;
    const down = overlayArrow(o, INK, 'brD');
    const up = overlayArrow(o, RED, 'brU');
    const F = g.position;
    pin(c, F.clone().add(new THREE.Vector3(0, -2 * S, -2 * S)), T('ос – стои', 'axle – still'), { color: INK, size: 13, dy: 22 });
    pin(c, F.clone().add(new THREE.Vector3(-16 * S, 16 * S, -w * S)), T('пръстенът се върти', 'the ring turns'), { color: PENCIL, size: 13, dx: 0, dy: -26 });
    panel(o, 6, 6, 236, 42);
    text(o, 13, 24, T(`товар на лагера ${fmt(Math.round(P_BEARING / 10) * 10)} N`, `load of the bearing ${fmt(Math.round(P_BEARING / 10) * 10)} N`), { size: 13.5, anchor: 'start', color: RED });
    const sub = text(o, 13, 41, '', { size: 11.5, anchor: 'start', weight: 600 });
    panel(o, 6, 252, 150, 42);
    const l1 = text(o, 14, 270, '', { size: 12, anchor: 'start', weight: 600 });
    const l2 = text(o, 14, 287, '', { size: 12, anchor: 'start', weight: 600, color: BLUE });
    const target = F.clone().add(new THREE.Vector3(0, 0, 0));
    const dir = new THREE.Vector3(-0.36, 0.2, -1).normalize();
    let ang = 0;
    return (t, dt) => {
      turn(s, dt, 14);
      ang += dt * 0.9;
      turning.rotation.z = -ang;
      let most = 0;
      balls.forEach((m, i) => {
        const a = -ang * CAGE + (i / BALL.balls) * 2 * Math.PI;
        m.position.set(rp * Math.cos(a), rp * Math.sin(a), 0);
        // Stribeck: the axle presses on the balls below it.
        const cs = Math.max(0, -Math.sin(a));
        const load = cs ** 1.5;
        most = Math.max(most, load);
        (m.material as THREE.MeshStandardMaterial).color.copy(grey).lerp(hot, load);
      });
      cage.rotation.z = -ang * CAGE;
      sub.textContent = T(`най-натоварената сачма: ${fmt(Math.round((topBall() * most) / 10) * 10)} N`, `the most loaded ball: ${fmt(Math.round((topBall() * most) / 10) * 10)} N`);
      l1.textContent = T(`колелото: ${fmt(ang / (2 * Math.PI), 1)} оборота`, `the wheel: ${fmt(ang / (2 * Math.PI), 1)} turns`);
      l2.textContent = T(`сачмите: ${fmt((ang * CAGE) / (2 * Math.PI), 1)} оборота`, `the balls: ${fmt((ang * CAGE) / (2 * Math.PI), 1)} turns`);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.16 * Math.sin(t * 0.3)), 6.2);
      const z = -0.6 * S;
      down(c.project(F.clone().add(new THREE.Vector3(0, 10 * S, z))), c.project(F.clone().add(new THREE.Vector3(0, -3 * S, z))));
      up(c.project(F.clone().add(new THREE.Vector3(0, -44 * S, z))), c.project(F.clone().add(new THREE.Vector3(0, -26 * S, z))));
    };
  });
}

// ------------------------------------------------------------------ Fig. 23 – the bolt as a spring

export function boltFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host, 400, 300);
  arrowDefs(root, 'btL', RED);
  arrowDefs(root, 'btC', BLUE);
  const defs = svg('defs', {}, root);
  const pat = svg('pattern', { id: 'bolthatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  line(pat, 0, 0, 0, 7, { stroke: PENCIL, 'stroke-width': 1.2, opacity: 0.7 });
  const F0 = preload(BOLT.M);
  const LOAD = 20000;
  const FULL = F0 + PHI * LOAD;

  /** One joint round x = cx: two clamped plates and the bolt through them. */
  const side = (cx: number, title: string, f0: number) => {
    text(root, cx, 22, title, { size: 14, color: f0 ? INK : RED });
    const mid = 118;
    const plates = [-1, 1].map((e) => {
      const g = svg('g', {}, root);
      const y = e < 0 ? mid - 36 : mid;
      for (const x of [cx - 62, cx + 11]) svg('rect', { x, y, width: 51, height: 36, fill: 'url(#bolthatch)', stroke: INK, 'stroke-width': 1.4 }, g);
      return { g, e };
    });
    const squeeze = [-1, 1].flatMap((sx) => [-1, 1].map((e) => ({ el: line(root, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 2.4, 'marker-end': 'url(#ah-btC)' }), sx, e })));
    const pull = [-1, 1].map((e) => ({ el: line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-btL)' }), e }));
    const shank = svg('rect', { x: cx - 8, width: 16, fill: '#cfd6de', stroke: INK, 'stroke-width': 1.4 }, root);
    const coil = curve(root, RED, 2);
    const head = svg('rect', { x: cx - 18, width: 36, height: 15, rx: 2, fill: '#aeb8c4', stroke: INK, 'stroke-width': 1.5 }, root);
    const nut = svg('rect', { x: cx - 18, width: 36, height: 15, rx: 2, fill: '#aeb8c4', stroke: INK, 'stroke-width': 1.5 }, root);
    // Bars: what the bolt carries and what presses the plates together.
    const bars = [
      { name: T('болт', 'bolt'), col: RED, y: 216 },
      { name: T('притискане', 'squeeze'), col: BLUE, y: 246 },
    ].map((b) => {
      text(root, cx - 86, b.y - 3, b.name, { size: 11, anchor: 'start', color: b.col });
      svg('rect', { x: cx - 86, y: b.y + 1, width: 172, height: 9, fill: BG, stroke: PENCIL, 'stroke-width': 0.9 }, root);
      return { bar: svg('rect', { x: cx - 86, y: b.y + 1, width: 0, height: 9, fill: b.col, opacity: 0.8 }, root), val: text(root, cx + 86, b.y - 3, '', { size: 11.5, anchor: 'end', color: b.col }) };
    });
    const note = text(root, cx, 276, '', { size: 12, weight: 600 });
    return (load: number, tight: number): void => {
      const j = joint(f0 * tight, load);
      // Drawn stretch: 14 px for the full force.
      const st = (14 * j.bolt) / FULL;
      const gap = j.clamp > 0 ? 0 : (14 * j.bolt) / FULL;
      for (const p of plates) p.g.setAttribute('transform', `translate(0 ${((p.e * gap) / 2).toFixed(2)})`);
      const top = mid - 36 - (gap ? gap / 2 : 0);
      const bot = mid + 36 + (gap ? gap / 2 : 0);
      head.setAttribute('y', (top - 15).toFixed(1));
      nut.setAttribute('y', bot.toFixed(1));
      shank.setAttribute('y', top.toFixed(1));
      shank.setAttribute('height', (bot - top).toFixed(1));
      // The spring inside: its windings open up with the force.
      const pts: [number, number][] = [];
      const len = 40 + st * 1.8;
      for (let i = 0; i <= 60; i++) pts.push([cx + 5 * Math.sin((i / 60) * 2 * Math.PI * 6), mid - len / 2 + (len * i) / 60]);
      coil.setAttribute('d', pathOf(pts));
      const c0 = (22 * j.clamp) / F0;
      for (const q of squeeze) {
        q.el.setAttribute('opacity', c0 > 3 ? '1' : '0');
        const x = cx + q.sx * 37;
        setLine(q.el, [x, mid + q.e * 30], [x, mid + q.e * (30 - Math.max(6, c0))]);
      }
      const l0 = (30 * load) / LOAD;
      for (const q of pull) {
        q.el.setAttribute('opacity', load > 1200 ? '1' : '0');
        const x = cx + 78;
        setLine(q.el, [x, mid + q.e * 12], [x, mid + q.e * (14 + l0)]);
      }
      [j.bolt, j.clamp].forEach((v, i) => {
        bars[i].bar.setAttribute('width', ((172 * v) / (FULL * 1.05)).toFixed(1));
        bars[i].val.textContent = `${fmt(v / 1000, 1)} kN`;
      });
      note.textContent = f0
        ? tight < 1
          ? T('ключът го разтяга…', 'the wrench stretches it…')
          : T(`товарът добавя само ${fmt((j.bolt - F0) / 1000, 1)} kN`, `the load adds only ${fmt((j.bolt - F0) / 1000, 1)} kN`)
        : load > 1200
          ? T('поема целия товар', 'takes the whole load')
          : T('нищо не го държи', 'nothing holds it');
    };
  };
  const a = side(104, T('затегнат', 'tight'), F0);
  const b = side(296, T('хлабав', 'loose'), 0);
  for (const [y0, y1] of [
    [14, 168],
    [194, 284],
  ])
    line(root, 200, y0, 200, y1, { stroke: PENCIL, 'stroke-width': 0.9, 'stroke-dasharray': '4 4' });
  const loadT = halo(text(root, 200, 184, '', { size: 13, color: RED }));
  const CYCLE = 12;
  return animated(root, (t) => {
    const u = t % CYCLE;
    const tight = smooth(u / 2);
    const load = u < 2.6 ? 0 : (LOAD * (1 - Math.cos((2 * Math.PI * (u - 2.6)) / 3.1))) / 2;
    const l = u > CYCLE - 0.1 ? 0 : load;
    a(l, Math.max(0.02, tight));
    b(l, 1);
    loadT.textContent = `${T('товар', 'load')} ${fmt(l / 1000)} kN`;
  });
}
