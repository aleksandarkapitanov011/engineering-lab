/** Figures of the flight pages: the air is calculated round a simple wing section, the jet itself is the model. */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../../core/types';
import { label, svg } from '../../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, PURPLE, RED, T, card, flowDots, fmt, frame, line, pathOf, ramp, smooth, text } from '../../common/notebook3d';
import { LANDING } from '../landing';
import { command, deflections, motions } from '../motion';
import { CL_MAX, MARGIN, SOUND, STALL, SWEEP, V_LIFT_OFF, angleFor, caught, downwash, dragParts, gust, landingRun, lift, machAngle, rad, takeOff, turning, vortexLift, type Taker } from './aero';
import { CG, along, arrow, at, dots, fill, flying, graph, headline, mix, over, put, say, sketch, solid, stroke, swing, windowed, type P } from './kit';
import { V_BEST, level } from '../physics';
import { HINGES } from '../surfaces';

const round = (v: number, step = 10): number => Math.round(v / step) * step;
const LIFT = '#2f7d4f';
const HEAVY = '#8a5a2b';

// ------------------------------------------------------------------------------------- the air round a wing section

/**
 * Lines of the air past a thin section whose nose is raised by `a` degrees (Joukowski's section, no friction, the air
 * leaves the rear edge smoothly), in chords / 4 with the air going towards +x. The points are equally far apart in time,
 * so dots at every n-th point move as the air does. `round` is what is left of the circulation (1 while the flow holds).
 */
const [CX, STEP, STEPS, NOSE] = [-0.07, 0.17, 84, -2.01];
function section(): P[] {
  return Array.from({ length: 41 }, (_, i) => {
    const q = (i / 40) * 2 * Math.PI;
    const [x, y] = [CX + (1 - CX) * Math.cos(q), (1 - CX) * Math.sin(q)];
    const r2 = x * x + y * y;
    return [x + x / r2, y - y / r2] as P;
  });
}
const SECTION = section();
const raised = ([x, y]: P, a: number): P => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
function airLine(y0: number, deg: number, kept = 1): P[] {
  const a = deg * rad;
  const R = 1 - CX;
  const G = 2 * R * Math.sin(a) * kept;
  const speed = (x: number, y: number): P => {
    const [dx, dy] = [x - CX, y];
    const d2 = dx * dx + dy * dy;
    // conj(w): the free stream, the round body in it, and the circulation.
    const [c2, s2] = [(dx * dx - dy * dy) / d2 ** 2, (2 * dx * dy) / d2 ** 2];
    const u = Math.cos(a) - R * R * (Math.cos(a) * c2 + Math.sin(a) * s2) + (G * dy) / d2;
    const v = Math.sin(a) - R * R * (Math.cos(a) * s2 - Math.sin(a) * c2) - (G * dx) / d2;
    const r4 = (x * x + y * y) ** 2;
    const [p, q] = [1 - (x * x - y * y) / r4, (2 * x * y) / r4];
    const k = 1 / Math.max(0.05, p * p + q * q);
    return [u * k, v * k];
  };
  let [x, y] = [-7 * Math.cos(a) - y0 * Math.sin(a), y0 * Math.cos(a) - 7 * Math.sin(a)];
  const out: P[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const r2 = x * x + y * y;
    out.push(raised([x + x / r2, y - y / r2], a));
    const n = 3;
    for (let j = 0; j < n; j++) {
      const [u, v] = speed(x, y);
      const h = Math.min(STEP / n, 0.12 / Math.hypot(u, v));
      const [u2, v2] = speed(x + (u * h) / 2, y + (v * h) / 2);
      x += u2 * h;
      y += v2 * h;
      const d = Math.hypot(x - CX, y);
      if (d < R * 1.004) [x, y] = [CX + ((x - CX) * R * 1.004) / d, (y * R * 1.004) / d];
    }
  }
  return out;
}
/** Draws the section and its air into `g`, the jet's nose to the right; `set(angle, phase, broken)`. */
function air(g: Element, x0: number, y0: number, k: number, rows: number[]): (deg: number, phase: number, broken?: number) => void {
  const on = ([x, y]: P): P => [x0 - k * x, y0 - k * y];
  const lines = rows.map(() => stroke(g, 'M0 0', BLUE, 1, { opacity: 0.45 }));
  const spots = rows.map(() => dots(g, Math.floor(STEPS / 7), BLUE, 1.8));
  const eddies = Array.from({ length: 5 }, () => stroke(g, 'M0 0', RED, 1.4));
  const wing = fill(g, 'M0 0', '#c9cfd8', { stroke: INK, 'stroke-width': 1.6 });
  return (deg, phase, broken = 0) => {
    const a = deg * rad;
    const tip = raised([NOSE, 0], a);
    rows.forEach((r, i) => {
      let pts = airLine(r, deg, 1 - 0.45 * broken);
      if (broken > 0) {
        const mid = pts.find(([x]) => x > -0.6);
        // Above the wing the air no longer follows it: it goes on nearly straight from the nose.
        if (mid && mid[1] > raised([-0.6, 0], a)[1])
          pts = pts.map(([x, y]) => [x, mix(y, Math.max(y, tip[1] + 0.12 + 0.3 * Math.max(0, r) - 0.03 * Math.max(0, x - tip[0])), broken * smooth((x - tip[0]) / 0.8))]);
      }
      const s = pts.map(on);
      lines[i].setAttribute('d', pathOf(s));
      spots[i].forEach((d, j) => put(d, along(s, ((j * 7 + phase * 7) % (spots[i].length * 7)) / STEPS)));
    });
    wing.setAttribute('d', `${pathOf(SECTION.map((p) => on(raised(p, a))))}Z`);
    eddies.forEach((e, i) => {
      const [x, y] = on([tip[0] + 1.1 + i * 0.95, tip[1] - 0.22 - i * 0.16 - (i > 2 ? 0.15 : 0)]);
      const r = 0.2 * k * (0.7 + 0.14 * i);
      const q = phase * 1.3 + i;
      const pts = Array.from({ length: 15 }, (_, j): P => [x + r * (1 - j / 18) * Math.cos(q + j * 0.55), y + r * (1 - j / 18) * Math.sin(q + j * 0.55)]);
      e.setAttribute('d', pathOf(pts));
      e.setAttribute('opacity', (broken * 0.9).toFixed(2));
    });
  };
}

/** The wing bends the air down; the faster the jet, the less each kilogram of it has to be pushed. */
export const liftFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const set = air(windowed(root, 0, 34, 400, 200), 215, 140, 36, [-2.6, -1.9, -1.25, -0.65, -0.1, 0.4, 0.9, 1.5, 2.2]);
    const up = arrow(root, LIFT, 3);
    const down = arrow(root, BLUE, 3);
    const top = headline(root);
    text(root, 262, 62, T('подемна сила', 'lift'), { color: LIFT, anchor: 'start' });
    const low = text(root, 10, 250, '', { anchor: 'start' });
    const wash = text(root, 10, 270, '', { anchor: 'start', color: BLUE });
    text(root, 10, 290, T('Произведението е винаги една и съща сила: тежестта.', 'The product is always the same force: the weight.'), { anchor: 'start', size: 12, color: PENCIL });
    let phase = 0;
    return (t, dt) => {
      const v = mix(700, 300, swing(t, 14));
      const deg = angleFor(level(v).cl);
      phase += dt * 5 * (v / 500);
      set(deg, phase);
      up([251, 128], [251, 52]);
      const w = downwash(v);
      down([50, 160], [50, 160 + 4.2 * w]);
      say(top, `v = ${fmt(round(v))} km/h · α ≈ ${fmt(deg)}°`);
      say(low, `${T('за секунда крилото хваща', 'in a second the wing takes hold of')} ${fmt(caught(v) / 1000, 1)} t ${T('въздух', 'of air')}`);
      say(wash, `${T('и го изпраща надолу с', 'and sends it down at')} ${fmt(w, 1)} m/s`);
    };
  });

/** The nose goes up until the air lets go of the wing; the curve of the lift beside it. */
export const stallFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const set = air(windowed(root, 0, 30, 400, 125), 205, 98, 27, [-2.2, -1.5, -0.9, -0.35, 0.1, 0.5, 0.95, 1.5, 2.1]);
    const top = headline(root);
    const p = graph(root, { x0: 40, x1: 385, y0: 282, y1: 178, xMax: 34, yMax: 1.6, xTicks: [0, 10, 20, 30], yTicks: [0.5, 1, 1.5], xLabel: '', yLabel: 'c_L', yDigits: 1 });
    label(root, 382, 297, 'α, °', { size: 11, anchor: 'end', color: INK, weight: 700 });
    const curve = (whirls: boolean): string => pathOf(Array.from({ length: 69 }, (_, i): P => [p.x(i / 2), p.y(lift(i / 2, whirls))]));
    stroke(root, curve(false), PENCIL, 1.8, { 'stroke-dasharray': '5 4' });
    stroke(root, curve(true), LIFT, 2.6);
    text(root, p.x(STALL.plain) + 6, p.y(0.62), T('без вихрите', 'without the vortices'), { size: 11.5, color: PENCIL, anchor: 'start' });
    text(root, p.x(STALL.vortices) - 6, p.y(CL_MAX) - 5, T('с вихрите от корените', 'with the vortices of the roots'), { size: 11.5, color: LIFT, anchor: 'end' });
    const [spot] = dots(root, 1, RED, 5);
    let phase = 0;
    return (t, dt) => {
      const u = t % 14;
      const deg = 3 + 29 * (ramp(0.5, 8, u) - ramp(11, 14, u));
      const broken = smooth((deg - STALL.vortices) / 3);
      phase += dt * 4.4;
      set(deg, phase, broken);
      put(spot, [p.x(deg), p.y(lift(deg))]);
      say(top, `α = ${fmt(deg)}° · ${broken > 0.5 ? T('срив: струите се откъсват, подемната сила пада', 'stall: the air breaks away, the lift falls') : T('въздухът следва крилото', 'the air follows the wing')}`);
    };
  });

/** The two parts of the drag against the speed. */
export const dragFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const p = graph(root, { x0: 40, x1: 385, y0: 262, y1: 52, xMin: 200, xMax: 900, yMax: 36, xTicks: [300, 500, 700, 900], yTicks: [10, 20, 30], xLabel: '', yLabel: T('съпротивление, kN', 'drag, kN') });
    label(root, 385, 290, 'v, km/h', { size: 11, anchor: 'end', color: INK, weight: 700 });
    const curve = (part: 'shape' | 'vortices' | 'sum', color: string, w: number): void => {
      const pts = Array.from({ length: 66 }, (_, i): P => [225 + i * (675 / 65), 0]).map(([v]): P => [v, dragParts(v)[part] / 1000]);
      stroke(root, pathOf(pts.filter(([, y]) => y <= 36).map(([v, y]): P => [p.x(v), p.y(y)])), color, w);
    };
    curve('vortices', PURPLE, 2);
    curve('shape', BLUE, 2);
    curve('sum', RED, 3);
    line(root, p.x(V_BEST), p.y(0), p.x(V_BEST), p.y(26), { stroke: LIFT, 'stroke-dasharray': '4 4' });
    text(root, p.x(V_BEST), p.y(27), T('най-малко', 'least'), { size: 12, color: LIFT });
    text(root, p.x(560), p.y(1.4), T('от вихрите', 'of the vortices'), { size: 12, color: PURPLE, anchor: 'start' });
    text(root, p.x(705), p.y(14.2), T('от формата', 'of the shape'), { size: 12, color: BLUE, anchor: 'start' });
    const [a, b, c] = [dots(root, 1, PURPLE, 4)[0], dots(root, 1, BLUE, 4)[0], dots(root, 1, RED, 5)[0]];
    const top = headline(root);
    return (t) => {
      const v = mix(260, 860, swing(t, 14));
      const d = dragParts(v);
      put(a, [p.x(v), p.y(d.vortices / 1000)]);
      put(b, [p.x(v), p.y(d.shape / 1000)]);
      put(c, [p.x(v), p.y(d.sum / 1000)]);
      say(top, `${fmt(round(v))} km/h:  ${fmt(d.shape / 1000)} + ${fmt(d.vortices / 1000)} = ${fmt(d.sum / 1000)} kN`);
    };
  });

// ------------------------------------------------------------------------------------------------- the jet in the air

/** A screw line round a straight core that gets wider with the way. */
class Whirl extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly a: THREE.Vector3, private readonly b: THREE.Vector3, private readonly wide: number, private readonly turns: number, private readonly way: 1 | -1) {
    super();
  }
  override getPoint(u: number, out = new THREE.Vector3()): THREE.Vector3 {
    const r = this.wide * u ** 0.8;
    const q = this.way * 2 * Math.PI * this.turns * u;
    return out.lerpVectors(this.a, this.b, u).add(new THREE.Vector3(0, r * Math.cos(q), r * Math.sin(q)));
  }
}
/** The two vortices that roll up over the wing roots when the nose is high. */
export const vortexFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const { jet } = flying(c);
    frame(c, at(4300, 2300), { x: 0.55, y: 1.05, z: 1 }, 140);
    const move = ([1, -1] as const).map((s) => flowDots(jet, new Whirl(at(8250, 2150, s * 560).sub(CG), at(500, 2820, s * 2750).sub(CG), 11, 5, s), 40, '#1f4f96', 1.2));
    const lines = ([1, -1] as const).map((s) => {
      const way = new Whirl(at(8250, 2150, s * 560).sub(CG), at(500, 2820, s * 2750).sub(CG), 11, 5, s);
      const m = new THREE.Mesh(new THREE.TubeGeometry(way, 220, 0.8, 6), new THREE.MeshBasicMaterial({ color: '#5b93da', transparent: true, depthTest: false }));
      jet.add(m);
      return m;
    });
    const top = headline(c.overlay);
    const low = text(c.overlay, 10, 288, '', { anchor: 'start', size: 12.5 });
    return (t) => {
      const deg = 5 + 19 * (ramp(1, 5, t % 13) - ramp(9.5, 12.5, t % 13));
      const k = smooth((deg - 5) / 9);
      jet.rotation.z = deg * rad;
      move.forEach((f) => f(t, 0.16, k));
      lines.forEach((l) => (l.material.opacity = 0.6 * k));
      say(top, `α = ${fmt(deg)}° · c_L = ${fmt(lift(deg), 2)}`);
      say(low, `${T('от вихрите идва', 'the vortices give')} ${fmt((100 * vortexLift(deg)) / lift(deg))} % ${T('от подемната сила', 'of the lift')}`);
    };
  });

/** A gust lifts the nose: with the centre of gravity ahead the jet comes back by itself, with it behind it does not. */
export const stabilityFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const { jet } = flying(c);
    frame(c, at(5150, 1900), { x: 0.05, y: 0.1, z: 1 }, 200, 0, 0.36);
    const push = arrow(c.overlay, LIFT, 3);
    const [heavy] = dots(c.overlay, 1, HEAVY, 5);
    const [centre] = dots(c.overlay, 1, LIFT, 4);
    const names = [text(c.overlay, 0, 0, T('тежест', 'weight'), { size: 12, color: HEAVY }), text(c.overlay, 0, 0, T('добавена подемна сила', 'added lift'), { size: 12, color: LIFT })];
    const top = headline(c.overlay);
    card(c.overlay, 6, 172, 388, 124);
    const p = graph(c.overlay, { x0: 34, x1: 380, y0: 278, y1: 196, xMax: 6, yMin: -2, yMax: 10, xTicks: [0, 2, 4], yTicks: [0, 5, 10], xLabel: '', yLabel: T('отклонение на носа, °', 'nose off its course, °') });
    label(c.overlay, 380, 291, T('t, s', 't, s'), { size: 11, anchor: 'end', color: INK, weight: 700 });
    const curve = (m: number, end: number): P[] => Array.from({ length: 61 }, (_, i): P => [(i / 60) * end, gust((i / 60) * end, m)]).filter(([, y]) => y <= 10.2);
    stroke(c.overlay, pathOf(curve(MARGIN, 6).map(([x, y]): P => [p.x(x), p.y(y)])), LIFT, 2.4);
    stroke(c.overlay, pathOf(curve(-MARGIN, 6).map(([x, y]): P => [p.x(x), p.y(y)])), RED, 2.4);
    text(c.overlay, p.x(3.1), p.y(1.6), T('тежестта е отпред: връща се', 'weight ahead: it comes back'), { size: 11.5, color: LIFT, anchor: 'start' });
    text(c.overlay, p.x(1.75), p.y(8.2), T('тежестта е отзад: обръща се', 'weight behind: it turns over'), { size: 11.5, color: RED, anchor: 'start' });
    const [spot] = dots(c.overlay, 1, INK, 4.5);
    return (t) => {
      const u = t % 14;
      const calm = u < 8.5;
      const s = calm ? Math.max(0, u - 1) : Math.max(0, u - 9.5);
      const m = calm ? MARGIN : -MARGIN;
      const still = calm ? u < 1 : u < 9.5;
      const deg = still ? 0 : Math.min(10, gust(Math.min(6, s), m));
      // Shown larger than it is: the swings are only a few degrees.
      jet.rotation.z = 2.2 * deg * rad * (1 - ramp(13, 14, u));
      jet.updateMatrixWorld(true);
      const [x, y] = c.project(CG);
      const far = calm ? -26 : 26;
      put(heavy, [x, y]);
      put(centre, [x + far, y]);
      push([x + far, y - 3], [x + far, y - 3 - 9 * deg]);
      say(names[0], names[0].textContent!, x, y + 20);
      say(names[1], names[1].textContent!, x + far, y - 12 - 9 * Math.max(0, deg));
      names[1].setAttribute('opacity', Math.abs(deg) > 1 ? '1' : '0');
      put(spot, [p.x(Math.min(6, s)), p.y(deg)], still ? 0 : 1);
      say(top, still ? T('Полет направо. Идва порив…', 'Straight flight. A gust is coming…') : calm ? T('Силата е зад тежестта и сваля носа обратно', 'The force lies behind the weight and brings the nose back') : T('Силата е пред тежестта и вдига носа още', 'The force lies ahead of the weight and lifts the nose more'));
    };
  });

/** The motion "controls", with the angles of the surfaces. */
export const controlsFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const { jet, scene } = flying(c);
    const def = motions.find((m) => m.id === 'controls')!;
    scene.playMotion(def);
    frame(c, at(3300, 2000), { x: -1, y: 0.75, z: 0.8 }, 150, 0, 0);
    const top = headline(c.overlay);
    const low = text(c.overlay, 10, 288, '', { anchor: 'start', size: 12.5 });
    const names: [string, string][] = [['Наклон', 'Roll'], ['Нос нагоре и надолу', 'Nose up and down'], ['Посока', 'Heading']];
    // How far the jet has turned after the surfaces: their angle added up over the time.
    let turned = [0, 0, 0];
    let last = 0;
    return (_t, dt) => {
      scene.update(dt);
      const now = scene.motionTime() ?? 0;
      if (now < last) turned = [0, 0, 0];
      last = now;
      const k = command(now);
      turned = turned.map((q, i) => q + [k.roll, k.pitch, k.yaw][i] * dt);
      jet.rotation.set(0.32 * turned[0], -0.1 * turned[2], 0.12 * turned[1], 'YZX');
      const d = deflections(k);
      const step = Math.min(2, Math.floor((3 * now) / def.duration!));
      say(top, T(...names[step]));
      say(
        low,
        [
          `${T('елерони', 'ailerons')} ${fmt(Math.abs(d.aileronR))}°, ${T('стабилизатори', 'stabilisers')} ±${fmt(Math.abs(d.stabR))}°`,
          `${T('стабилизатори', 'stabilisers')} ${fmt(Math.abs(d.stabR))}° ${d.stabR < 0 ? T('нагоре', 'up') : T('надолу', 'down')}`,
          `${T('кормила на киловете', 'rudders')} ${fmt(Math.abs(d.rudderR))}°`,
        ][step],
      );
    };
  });

/** A level turn seen from behind: the harder it is, the more the lift must be. */
export const turnFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const { jet } = flying(c);
    frame(c, at(3000, 1900), { x: -1, y: 0.12, z: 0.0001 }, 175, 0.36, 0.1);
    const [pull, weight, side, up] = [over(c, LIFT), over(c, HEAVY), over(c, RED), over(c, PENCIL)];
    const names = [text(c.overlay, 0, 0, '', { size: 12.5, color: LIFT, anchor: 'start' }), text(c.overlay, 0, 0, T('тежест', 'weight'), { size: 12.5, color: HEAVY }), text(c.overlay, 0, 0, T('завива', 'turns it'), { size: 12.5, color: RED })];
    const top = headline(c.overlay);
    const rows = [0, 1, 2].map((i) => text(c.overlay, 10, 250 + 19 * i, '', { anchor: 'start', size: 12.5 }));
    const V = 700;
    return (t) => {
      const u = t % 15;
      const n = 1.0001 + ramp(0.5, 3, u) + 3 * ramp(4.5, 7, u) + 4 * ramp(8.5, 11, u) - 8 * ramp(13, 15, u);
      const q = turning(V, n);
      jet.rotation.x = q.bank * rad;
      jet.updateMatrixWorld(true);
      const [x, y] = c.project(CG);
      const len = 27;
      const [dx, dy] = [Math.sin(q.bank * rad) * n * len, Math.cos(q.bank * rad) * n * len];
      pull([x, y], [x + dx, y - dy]);
      up([x, y], [x, y - len]);
      weight([x, y], [x, y + len]);
      side([x, y], [x + Math.max(0.1, dx), y]);
      say(names[0], `${T('подемна сила', 'lift')} ${fmt(n, 1)}·G`, Math.min(262, x + dx * 0.75 - 6), y - dy - 22);
      say(names[1], names[1].textContent!, x, y + len + 16);
      say(names[2], names[2].textContent!, x + dx - 10, y + 18);
      names[2].setAttribute('opacity', dx > 45 ? '1' : '0');
      say(top, `${fmt(V)} km/h · n = ${fmt(n, 1)} · ${T('наклон', 'bank')} ${fmt(q.bank)}°`);
      say(rows[0], `${T('радиус', 'radius')} ${n < 1.2 ? '–' : `${fmt(round(q.radius))} m`}`);
      say(rows[1], `${T('цял кръг за', 'a full circle in')} ${n < 1.2 ? '–' : `${fmt(360 / q.rate)} s`}`);
      say(rows[2], `${T('пилот от 80 kg тежи колкото', 'a pilot of 80 kg weighs as much as')} ${fmt(80 * n)} kg`);
    };
  });

// ------------------------------------------------------------------------------------------------------- the runway

/** A small jet seen from the side, its wheels at (0, 0), the nose to the right. */
function mark(parent: Element, color: string): (x: number, y: number, deg?: number) => void {
  const g = svg('g', {}, parent);
  fill(g, 'M-17 -5L-14 -12L-9 -12L-6 -7L6 -8L11 -10L15 -7L25 -4L15 -3L-14 -3Z', color);
  svg('circle', { cx: 0, cy: -1, r: 1.7, fill: color }, g);
  svg('circle', { cx: 11, cy: -1, r: 1.4, fill: color }, g);
  return (x, y, deg = 0) => g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-deg).toFixed(1)})`);
}
const timed = <R extends { t: number }>(run: R[], t: number): R => run[Math.min(run.length - 1, run.findIndex((r) => r.t >= t) < 0 ? run.length - 1 : run.findIndex((r) => r.t >= t))];

/** The run before lift-off, with the afterburners and without them, in true time. */
export const takeOffFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const runs = [
      { run: takeOff(true), color: ORANGE, y: 262, name: T('с форсаж', 'afterburners on') },
      { run: takeOff(false), color: BLUE, y: 290, name: T('без форсаж', 'without them') },
    ];
    const p = graph(root, { x0: 40, x1: 372, y0: 200, y1: 50, xMax: 420, yMax: 280, xTicks: [100, 200, 300, 400], yTicks: [100, 200], xLabel: '', yLabel: 'v, km/h' });
    label(root, 385, 228, T('път, m', 'way, m'), { size: 11, anchor: 'end', color: INK, weight: 700 });
    line(root, p.x(0), p.y(V_LIFT_OFF), p.x(420), p.y(V_LIFT_OFF), { stroke: LIFT, 'stroke-dasharray': '5 4' });
    text(root, p.x(0) + 60, p.y(V_LIFT_OFF) - 5, `${T('отлепване при', 'lift-off at')} ${fmt(round(V_LIFT_OFF))} km/h`, { size: 12, color: LIFT, anchor: 'start' });
    const moving = runs.map(({ run, color, y, name }, i) => {
      stroke(root, pathOf(run.filter((_, k) => k % 4 === 0 || k === run.length - 1).map((r): P => [p.x(r.x), p.y(r.v * 3.6)])), color, 2.6);
      line(root, 40, y, 385, y, { stroke: PENCIL, 'stroke-width': 1.2 });
      const end = text(root, 385, y - 6, '', { size: 11.5, color, anchor: 'end' });
      text(root, p.x(i ? 285 : 12), p.y(i ? 150 : 222), name, { size: 12, color, anchor: 'start' });
      return { run, y, end, jet: mark(root, color), spot: dots(root, 1, color, 5)[0], last: run[run.length - 1] };
    });
    const top = headline(root);
    return (t) => {
      const now = Math.max(0, (t % 14) - 0.6);
      for (const m of moving) {
        const r = timed(m.run, now);
        const gone = Math.max(0, now - m.last.t);
        put(m.spot, [p.x(r.x), p.y(r.v * 3.6)]);
        m.jet(p.x(r.x) + Math.min(60, 26 * gone), m.y - Math.min(16, 9 * gone * gone), Math.min(12, 20 * gone));
        say(m.end, gone > 0 && gone < 3.4 ? `${fmt(m.last.x)} m, ${fmt(m.last.t, 1)} s` : gone ? `${fmt(m.last.x)} m, ${fmt(m.last.t, 1)} s` : '');
      }
      say(top, `t = ${fmt(Math.min(now, moving[1].last.t), 1)} s`);
    };
  });

/** The run after touch-down: speed against the way, and who takes the energy. */
export const landingFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const run = landingRun(true);
    const bare = landingRun(false);
    const p = graph(root, { x0: 40, x1: 372, y0: 168, y1: 46, xMax: 900, yMax: 250, xTicks: [200, 400, 600, 800], yTicks: [100, 200], xLabel: '', yLabel: 'v, km/h' });
    label(root, 385, 196, T('път, m', 'way, m'), { size: 11, anchor: 'end', color: INK, weight: 700 });
    const curve = (r: typeof run): string => pathOf(r.map((q): P => [p.x(q.x), p.y(q.v * 3.6)]));
    stroke(root, curve(bare), PENCIL, 1.8, { 'stroke-dasharray': '5 4' });
    stroke(root, curve(run), RED, 2.6);
    text(root, p.x(470), p.y(196), T('без парашут', 'without the parachute'), { size: 11.5, color: PENCIL, anchor: 'start' });
    text(root, p.x(300), p.y(60), T('с парашут', 'with it'), { size: 11.5, color: RED, anchor: 'end' });
    const [spot] = dots(root, 1, RED, 5);
    const all = 0.5 * LANDING.mass * (LANDING.speed / 3.6) ** 2 * 1e-6;
    const parts: { id: Taker; name: string; color: string }[] = [
      { id: 'air', name: T('въздух', 'air'), color: BLUE },
      { id: 'chute', name: T('парашут', 'parachute'), color: ORANGE },
      { id: 'brakes', name: T('спирачки', 'brakes'), color: RED },
    ];
    const wide = 380 / all;
    const bars = parts.map(({ color }) => svg('rect', { x: 10, y: 226, height: 26, width: 0, fill: color, opacity: 0.75 }, root));
    svg('rect', { x: 10, y: 226, height: 26, width: 380, fill: 'none', stroke: INK, 'stroke-width': 1.5 }, root);
    const names = parts.map(({ color }, i) => text(root, [10, 125, 265][i], 272, '', { size: 12, color, anchor: 'start' }));
    text(root, 10, 218, `${T('енергията при допиране', 'the energy at touch-down')}: ${fmt(all)} MJ`, { size: 12.5, anchor: 'start' });
    const chute = text(root, 10, 291, '', { size: 12, anchor: 'start', color: PENCIL });
    const top = headline(root);
    return (t) => {
      const now = Math.max(0, (t % 13) - 0.6) * 2;
      const r = timed(run, now);
      put(spot, [p.x(r.x), p.y(r.v * 3.6)]);
      let x = 10;
      parts.forEach(({ id, name }, i) => {
        bars[i].setAttribute('x', x.toFixed(1));
        bars[i].setAttribute('width', (r[id] * wide).toFixed(1));
        x += r[id] * wide;
        say(names[i], `${name} ${fmt(r[id], 1)} MJ`);
      });
      say(top, `${fmt(r.v * 3.6)} km/h · ${fmt(r.x)} m   (${T('два пъти по-бързо', 'twice as fast')})`);
      say(chute, now > 1.5 ? T('парашутът е отворен', 'the parachute is open') : '');
    };
  });

// --------------------------------------------------------------------------------------------------- near the sound

/** The air that meets a swept wing, taken apart: across the front edge and along it. */
export const sweepFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    flying(c);
    frame(c, at(4700, 2000, 1500), { x: 0, y: 1, z: 0.001 }, 142);
    const [air3, across, slip] = [over(c, BLUE), over(c, RED), over(c, PENCIL)];
    const [a, b] = HINGES.slat.map((q) => at(...q));
    const mid = a.clone().lerp(b, 0.45);
    const edge = [at(...HINGES.slat[0]).lerp(at(...HINGES.slat[1]), -0.35), at(...HINGES.slat[0]).lerp(at(...HINGES.slat[1]), 1.35)];
    // The front edge of both wings; the angle is written at the left one, where there is room.
    const edges = [1, -1].map((side) => ({ side, el: line(c.overlay, 0, 0, 0, 0, { stroke: GREEN, 'stroke-width': 2, 'stroke-dasharray': '6 4' }) }));
    const names = [text(c.overlay, 0, 0, '', { color: BLUE, anchor: 'start' }), text(c.overlay, 0, 0, '', { color: RED, anchor: 'start' }), text(c.overlay, 0, 0, `${T('стреловидност', 'sweep')} ${fmt(SWEEP)}°`, { color: GREEN, anchor: 'start', size: 12.5 })];
    const top = headline(c.overlay);
    const low = text(c.overlay, 10, 290, '', { anchor: 'start', size: 12.5 });
    return (t) => {
      const m = mix(0.6, 1.3, swing(t, 12));
      const [x, y] = c.project(mid);
      const ends = edges.map(({ side, el }) => {
        const [e1, e2] = edge.map((q) => c.project(q.clone().setZ(side * q.z)));
        for (const [k, v] of Object.entries({ x1: e1[0], y1: e1[1], x2: e2[0], y2: e2[1] })) el.setAttribute(k, v.toFixed(1));
        return [e1, e2];
      });
      const len = 95 * m;
      const s = SWEEP * rad;
      const start: P = [x + len, y];
      // Along the edge first, then square to it: together they are the whole wind.
      const turn: P = [x + len * Math.cos(s) ** 2, y + len * Math.cos(s) * Math.sin(s)];
      air3(start, [x + 3, y]);
      slip(start, turn);
      across(turn, [x + 2, y + 2]);
      say(names[0], `M ${fmt(m, 2)}`, x + len + 6, y + 5);
      say(names[1], `${T('напречно', 'across')} M ${fmt(m * Math.cos(s), 2)}`, turn[0] + 8, turn[1] + 12);
      say(names[2], names[2].textContent!, ends[1][1][0] + 46, ends[1][1][1] + 24);
      say(top, `M ${fmt(m, 2)} · cos ${fmt(SWEEP)}° = ${fmt(m * Math.cos(s), 2)}`);
      say(low, m * Math.cos(s) < 0.75 ? T('профилът още не „усеща“ скоростта на звука', 'the section does not “feel” the speed of sound yet') : m * Math.cos(s) < 1 ? T('скоро и напречно на ръба ще е бързо', 'soon it will be fast across the edge, too') : T('вече е свръхзвуково', 'it is supersonic now'));
    };
  });

/** Sound sent out all the way, from below the speed of sound to twice as fast. */
export const wavesFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const g = windowed(root, 0, 32, 400, 226);
    const rings = Array.from({ length: 9 }, () => svg('circle', { fill: 'none', stroke: BLUE, 'stroke-width': 1.5 }, g));
    const cone = [0, 1].map(() => line(g, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 3 }));
    fill(g, 'M330 145L312 141L296 139L282 126L276 126L281 139L268 141L262 135L258 135L261 145L258 155L262 155L268 149L281 151L276 164L282 164L296 151L312 149Z', INK);
    const top = headline(root);
    const low = text(root, 10, 276, '', { anchor: 'start', size: 12.5 });
    const more = text(root, 10, 293, '', { anchor: 'start', size: 12, color: PENCIL });
    const c = 26;
    return (t) => {
      const u = t % 18;
      const m = 0.5 + 0.5 * ramp(1, 4, u) + 0.5 * ramp(6, 9, u) + 0.5 * ramp(11, 13, u) - 1.5 * ramp(16, 18, u);
      rings.forEach((r, i) => {
        const age = ((i + (t * 0.8) % 1) * 1.05) || 0.01;
        r.setAttribute('cx', (330 - m * c * age).toFixed(1));
        r.setAttribute('cy', '145');
        r.setAttribute('r', (c * age).toFixed(1));
        r.setAttribute('opacity', (0.95 - age / 12).toFixed(2));
      });
      const fast = m > 1.02;
      const mu = fast ? machAngle(m) : 90;
      cone.forEach((l, i) => {
        l.setAttribute('visibility', fast ? 'inherit' : 'hidden');
        for (const [k, v] of Object.entries({ x1: 330, y1: 145, x2: 330 - 420 * Math.cos(mu * rad), y2: 145 + (i ? 1 : -1) * 420 * Math.sin(mu * rad) })) l.setAttribute(k, v.toFixed(1));
      });
      say(top, `M ${fmt(m, 2)} = ${fmt(round(m * SOUND.high * 3.6))} km/h ${T('на 11 km височина', 'at 11 km')}`);
      say(low, m < 0.97 ? T('Звукът изпреварва самолета и го „обявява“.', 'The sound runs ahead of the jet and “announces” it.') : m < 1.06 ? T('Вълните се трупат пред носа: звукова бариера.', 'The waves pile up at the nose: the sound barrier.') : `${T('Вълните се сливат в конус с ъгъл', 'The waves join in a cone with an angle of')} ${fmt(mu)}°.`);
      say(more, fast ? T('Който е извън конуса, още не чува нищо.', 'Whoever is outside the cone hears nothing yet.') : '');
    };
  });
