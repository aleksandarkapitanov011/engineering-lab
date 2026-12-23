/**
 * Animated figures of the superbike notebook, pages 12–17, like the ones before them on the real bike with
 * handwritten labels:
 * - the front caliper seen through, its pads squeezing the disc, with the pressure, the force and the disc's heat;
 * - the front wheel with its tone ring and sensor in an emergency stop on a wet road, with and without the ABS;
 * - the shift drum, the forks and the dog rings going through the gears;
 * - the crank with the piston of cylinder 1, its speed and acceleration over one turn, and the force on it;
 * - the way of the water through the engine and the radiator: town, motorway, a red light and the fans;
 * - a main bearing of the crank (a drawing), the shaft lifted by the oil wedge as it speeds up.
 */
import * as THREE from 'three';
import type { IllustrationHandle, MotionDef } from '../../core/types';
import { fmt } from '../../i18n';
import { animated, arrowDefs, makeRoot, svg } from '../../ui/illus';
import { figure3d, overlayArrow } from '../../ui/illus3d';
import { TONE } from './abs';
import { setPads } from './brakes';
import { DISC_Z } from './glb';
import { CYLS, pinDistance } from './engine';
import { DRUM, GEARS, MAIN, gearRate, setDogRings, setShifter } from './gearbox';
import { drumAt, gearAt, motions } from './motion';
import { CRANK, CS, FW, F_TYRE, I_TOTAL, S } from './params';
import { G, N_RED } from './physics';
import {
  BEARING,
  COOL,
  M_PISTON,
  S_BEST,
  WET,
  afterUpshift,
  brakeChain,
  discHeat,
  eccentricity,
  emergencyStop,
  filmThickness,
  grip,
  piston,
  thermostat,
  warming,
} from './physicsMore';
import { BLUE, INK, ORANGE, P, PENCIL, RED, T, bike, deg, halo, line, pathOf, pin, plotFrame, setLine, smooth, text, turn } from './theoryFigs';
import { BG, panel, partGroup } from './theoryFigs2';

/** Two axes of a small diagram on a paper panel. */
function smallPlot(o: SVGSVGElement, x0: number, x1: number, y0: number, h: number): void {
  panel(o, x0 - 12, y0 - h - 28, x1 - x0 + 20, h + 42);
  line(o, x0, y0, x1 + 4, y0, { stroke: INK, 'stroke-width': 1.1 });
  line(o, x0, y0, x0, y0 - h - 4, { stroke: INK, 'stroke-width': 1.1 });
}
export const curve = (o: Element, color: string, width = 2): SVGPathElement => svg('path', { d: '', fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linejoin': 'round' }, o);
/** Makes one mesh see-through (its material may be shared: it gets its own). */
export function ghost(m: THREE.Mesh, opacity: number): void {
  const g = (m.material as THREE.MeshStandardMaterial).clone();
  g.transparent = true;
  g.opacity = opacity;
  g.depthWrite = false;
  m.material = g;
}
export const at = (el: SVGElement, x: number, y: number): void => {
  el.setAttribute('cx', x.toFixed(1));
  el.setAttribute('cy', y.toFixed(1));
};

// ------------------------------------------------------------------ Fig. 12 – the brake's hydraulics

export function hydraulicsFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['wheelF', 'brakeF']);
    const brake = partGroup(s.parts.get('brakeF')!.wrapper).parent!;
    // See-through caliper bodies.
    brake.traverse((o) => {
      if (o.name === 'caliper-body') ghost(o as THREE.Mesh, 0.28);
    });
    // The hot ring: a thin glowing band over the swept part of the left disc, on both faces.
    const glow = new THREE.MeshBasicMaterial({ color: '#ff5a1e', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const sgn of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(120 * S, 164 * S, 72), glow);
      ring.position.copy(P(FW.x, FW.y, sgn * DISC_Z + 2.8));
      const back = ring.clone();
      back.position.copy(P(FW.x, FW.y, sgn * DISC_Z - 2.8));
      c.scene.add(ring, back);
    }
    const a = 155 * deg;
    const cal = P(FW.x + 146 * Math.cos(a), FW.y + 146 * Math.sin(a), -DISC_Z);
    const o = c.overlay;
    const fA = overlayArrow(o, RED, 'hyA');
    const fB = overlayArrow(o, RED, 'hyB');
    pin(c, P(FW.x + 118 * Math.cos(1.2), FW.y + 118 * Math.sin(1.2), -DISC_Z), T('диск', 'disc'), { color: PENCIL, size: 13 });

    // The chain of forces: fingers → pressure → pad → torque.
    panel(o, 6, 6, 330, 50);
    const names = [T('пръсти', 'fingers'), T('налягане', 'pressure'), T('накладка', 'pad'), T('момент', 'torque')];
    const vals = names.map((n, i) => {
      text(o, 46 + 83 * i, 22, n, { size: 10.5, color: PENCIL, weight: 600 });
      if (i) text(o, 4.5 + 83 * i, 43, '→', { size: 14, color: PENCIL });
      return text(o, 46 + 83 * i, 44, '', { size: 14, color: i === 1 ? BLUE : i === 0 ? INK : RED });
    });

    panel(o, 6, 262, 132, 30);
    const heat = text(o, 14, 282, '', { size: 14, anchor: 'start', color: ORANGE });

    const CYCLE = 7;
    let hot = 0;
    const dir = new THREE.Vector3(-0.9, 0.34, -0.62).normalize();
    const HOT = discHeat(200);
    return (t, dt) => {
      const u = t % CYCLE;
      // 1 s rolling, 0.6 s building up, holding to 4.5 s, then the lever is let go.
      const k = u < 1 ? 0 : u < 1.6 ? smooth((u - 1) / 0.6) : u < 4.5 ? 1 : 1 - smooth((u - 4.5) / 0.4);
      const speed = u < 1 ? 1 : u < 4.6 ? 1 - 0.85 * ((u - 1) / 3.6) : 0.15 + 0.85 * smooth((u - 4.6) / 2.4);
      hot += dt * (k * speed * 0.62 - 0.16 * hot * (1 - k) * 2);
      if (u < 1 && t > CYCLE) hot = Math.max(0, hot - dt * 0.5);
      hot = Math.min(1, Math.max(0, hot));
      glow.opacity = 0.75 * hot ** 1.5;
      setPads(brake, Math.min(1, k * 4));
      turn(s, dt, 160 * speed);
      const b = brakeChain(Math.max(k, 0.001));
      vals[0].textContent = `${fmt(Math.round(b.finger / 5) * 5)} N`;
      vals[1].textContent = `${fmt(b.p / 1e5)} bar`;
      vals[2].textContent = `${fmt(b.pad / 1000, 1)} kN`;
      vals[3].textContent = `${fmt(Math.round(b.torque))} N·m`;
      heat.textContent = `${T('диск', 'disc')} ≈ ${fmt(Math.round((25 + HOT * hot) / 10) * 10)} °C`;
      c.view(cal, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.3)), 19);
      // The pads' force: from outside towards the disc on both sides.
      const tip = 22;
      const len = 16 + 34 * k;
      for (const [arrow, sg] of [
        [fA, -1],
        [fB, 1],
      ] as const) {
        if (k < 0.05) {
          arrow([-9, -9], [-9, -9]);
          continue;
        }
        const p1 = cal.clone().add(new THREE.Vector3(0, 0, sg * tip * S));
        arrow(c.project(p1.clone().add(new THREE.Vector3(0, 0, sg * len * S))), c.project(p1));
      }
    };
  });
}



// ------------------------------------------------------------------ Fig. 13 – slip and the ABS

export function absFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['wheelF', 'brakeF', 'fork']);
    // The sensor sits behind the fork's foot: the fork is only hinted at.
    s.parts.get('fork')!.wrapper.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !o.name.startsWith('abs-sensor')) ghost(m, 0.13);
    });
    const V0 = 100;
    const runs = [emergencyStop(V0, true), emergencyStop(V0, false)];
    const o = c.overlay;
    // Speeds against time.
    const X0 = 34;
    const X1 = 246;
    const Y0 = 284;
    const H = 84;
    smallPlot(o, X0, X1, Y0, H);
    const tMax = Math.max(...runs.map((r) => r.time));
    const px = (time: number): number => X0 + ((X1 - X0) * time) / tMax;
    const py = (v: number): number => Y0 - (H * v * 3.6) / V0;
    text(o, X0 + 2, Y0 - H - 13, T('скорост', 'speed'), { size: 11, anchor: 'start', weight: 600, color: PENCIL });
    text(o, X0 + 62, Y0 - H - 13, T('мотор', 'bike'), { size: 11.5, anchor: 'start', color: INK });
    text(o, X0 + 110, Y0 - H - 13, T('гума', 'tyre'), { size: 11.5, anchor: 'start', color: RED });
    text(o, X1 + 2, Y0 + 12, 't', { size: 11, anchor: 'end' });
    const bikeLine = curve(o, INK, 2.2);
    const tyreLine = curve(o, RED, 1.8);
    // Grip against slip.
    const GX0 = 288;
    const GX1 = 386;
    smallPlot(o, GX0, GX1, Y0, H);
    const gx = (sl: number): number => GX0 + (GX1 - GX0) * sl;
    const gy = (m: number): number => Y0 - (H * m) / 0.7;
    text(o, GX0 + 2, Y0 - H - 13, T('сцепление μ', 'grip μ'), { size: 11, anchor: 'start', weight: 600, color: PENCIL });
    text(o, GX1, Y0 + 12, T('приплъзване', 'slip'), { size: 9.5, anchor: 'end', weight: 600, color: PENCIL });
    const g = curve(o, BLUE, 2);
    g.setAttribute('d', pathOf(Array.from({ length: 101 }, (_, i) => [gx(i / 100), gy(grip(i / 100))] as [number, number])));
    line(o, gx(S_BEST), gy(0), gx(S_BEST), gy(WET.peak), { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    text(o, gx(S_BEST) + 3, Y0 - 5, `${fmt(S_BEST * 100)} %`, { size: 9.5, anchor: 'start', color: PENCIL, weight: 600 });
    const dot = svg('circle', { r: 5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, o);

    panel(o, 6, 6, 220, 42);
    const head = text(o, 12, 24, '', { size: 13.5, anchor: 'start', color: RED });
    const sub = text(o, 12, 41, '', { size: 11.5, anchor: 'start', weight: 600 });
    // Labels clear of the dark fork foot, with leaders to the ring's lower edge and to the sensor behind the axle.
    halo(text(o, 14, 150, T('пръстен с прозорчета', 'ring with windows'), { size: 13.5, anchor: 'start', color: ORANGE }));
    const freq = halo(text(o, 388, 158, '', { size: 13.5, anchor: 'end', color: BLUE }));
    const toRing = line(o, 0, 0, 0, 0, { stroke: ORANGE });
    const toSensor = line(o, 0, 0, 0, 0, { stroke: BLUE });
    const RING = P(FW.x + 63 * Math.cos(-0.9), FW.y + 63 * Math.sin(-0.9), -71);
    const SENSOR = P(FW.x - 66, FW.y + 2, -100);

    const SLOW = 0.55; // slower than life, to see the pulses
    const REST = 1.8;
    const long = runs.map((r) => r.time / SLOW + REST);
    const target = P(FW.x + 6, FW.y - 62, -75);
    const dir = new THREE.Vector3(-0.42, 0.22, -1).normalize();
    return (t, dt) => {
      const u = t % (long[0] + long[1]);
      const i = u < long[0] ? 0 : 1;
      const r = runs[i];
      const now = Math.min(r.time, (i ? u - long[0] : u) * SLOW);
      const n = Math.min(r.v.length - 1, Math.floor(now * 100));
      const done = now >= r.time;
      const v = done ? 0 : r.v[n];
      const w = done ? 0 : r.w[n];
      turn(s, dt, I_TOTAL * 34 * (w / (V0 / 3.6)));
      const upTo = (list: number[]): [number, number][] => {
        const out: [number, number][] = [];
        for (let k = 0; k <= n; k += 2) out.push([px(k / 100), py(list[k])]);
        return out;
      };
      bikeLine.setAttribute('d', pathOf(upTo(r.v)));
      tyreLine.setAttribute('d', pathOf(upTo(r.w)));
      const sl = r.s[n];
      at(dot, gx(sl), gy(grip(sl)));
      head.textContent = i === 0 ? T('с ABS – мокър път', 'with ABS – wet road') : sl > 0.9 ? T('без ABS – колелото блокира!', 'no ABS – the wheel locks!') : T('без ABS – мокър път', 'no ABS – wet road');
      sub.textContent = done
        ? T(`спря след ${fmt(r.distance)} m`, `stopped after ${fmt(r.distance)} m`)
        : `${fmt(v * 3.6)} km/h · ${T('приплъзване', 'slip')} ${fmt(sl * 100)} %`;
      freq.textContent = T(`датчик: ${fmt(Math.round((TONE.front.n * w) / (2 * Math.PI * (F_TYRE / 1000))))} имп./s`, `sensor: ${fmt(Math.round((TONE.front.n * w) / (2 * Math.PI * (F_TYRE / 1000))))} pulses/s`);
      c.view(target, dir, 24);
      setLine(toRing, [118, 139], c.project(RING));
      setLine(toSensor, [330, 146], c.project(SENSOR));
    };
  });
}

// ------------------------------------------------------------------ Fig. 14 – changing gear

export function shiftFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['mainshaft', 'countershaft', 'shifter']);
    // The model's own gear change, only what these three parts do in it.
    const own = motions.find((m) => m.id === 'shift')!;
    const def: MotionDef = {
      ...own,
      pose(t, _rig, part) {
        const p = t === 0 ? 6 : drumAt(t);
        const cs = part('countershaft');
        if (cs) setDogRings(cs, p);
        const sel = part('shifter');
        if (sel) setShifter(sel, p);
      },
      rates: (t) => ({ cs: t === 0 ? 1 : gearAt(t).rate }),
    };
    s.playMotion(def);
    const o = c.overlay;
    pin(c, P(DRUM.x, DRUM.y - 26, 20), T('барабан', 'drum'), { color: INK, size: 13.5 });
    pin(c, P(690, 372, 84), T('вилки', 'forks'), { color: ORANGE, size: 13.5 });
    pin(c, P(MAIN.x, MAIN.y, 98), T('входящ вал', 'input shaft'), { color: PENCIL, size: 12.5, dx: 26, dy: 26 });
    pin(c, P(CS.x, CS.y, -62), T('изходящ вал', 'output shaft'), { color: PENCIL, size: 12.5, dx: -14, dy: 46 });
    let gear = 6;
    const mark = pin(c, () => P(CS.x, CS.y + 50, GEARS[gear - 1].at), '', { color: RED, size: 14, dx: 28, dy: 12 });
    const markA = overlayArrow(o, RED, 'shA');
    // Gear indicator and the revs after each upshift.
    svg('rect', { x: 8, y: 8, width: 46, height: 54, rx: 6, fill: '#1d2128' }, o);
    const digit = text(o, 31, 52, '', { size: 38, color: '#ffb02e', weight: 800 });
    panel(o, 60, 8, 226, 54);
    const l1 = text(o, 68, 28, '', { size: 13, anchor: 'start', color: RED });
    const l2 = text(o, 68, 48, '', { size: 11.5, anchor: 'start', weight: 600 });
    const target = P(676, 434, 14);
    const dir = new THREE.Vector3(-1, 0.1, -0.5).normalize();
    let tm = 0;
    let last = 6;
    let from = 6;
    return (t, dt) => {
      tm = (tm + dt) % own.duration;
      turn(s, dt, 16);
      const g = tm === 0 ? { gear: '6', gearNo: 6 } : gearAt(tm);
      if (g.gear !== 'N' && +g.gear !== last) {
        from = last;
        last = +g.gear;
      }
      gear = g.gearNo;
      digit.textContent = g.gear;
      const G1 = GEARS[gear - 1];
      const locked = g.gear !== 'N';
      mark.textContent = locked ? `${G1.z1}/${G1.z2}` : '';
      const tip = P(CS.x, CS.y + 35, G1.at);
      if (locked) markA(c.project(tip.clone().add(new THREE.Vector3(0, 13 * S, 0))), c.project(tip));
      else markA([-9, -9], [-9, -9]);
      if (!locked) {
        l1.textContent = T('пръстените са по средата', 'the rings are in the middle');
        l2.textContent = T('нито едно колело не държи вала', 'no gear holds the shaft');
      } else {
        l1.textContent = T(`i = ${G1.z2}/${G1.z1} = ${fmt(G1.z2 / G1.z1, 2)}`, `i = ${G1.z2}/${G1.z1} = ${fmt(G1.z2 / G1.z1, 2)}`);
        const up = last === from + 1;
        const rpm = up ? afterUpshift(N_RED, last - 2) : (N_RED / 2) * (gearRate(from) / gearRate(last));
        l2.textContent = up
          ? T(`${from} → ${last}: ${fmt(N_RED)} → ${fmt(Math.round(rpm / 100) * 100)} min⁻¹`, `${from} → ${last}: ${fmt(N_RED)} → ${fmt(Math.round(rpm / 100) * 100)} rpm`)
          : T(`${from} → ${last}: ${fmt(N_RED / 2)} → ${fmt(Math.round(rpm / 100) * 100)} min⁻¹`, `${from} → ${last}: ${fmt(N_RED / 2)} → ${fmt(Math.round(rpm / 100) * 100)} rpm`);
      }
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.3)), 17);
    };
  });
}

// ------------------------------------------------------------------ Fig. 15 – the forces on a piston

export function pistonFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['crankshaft', 'pistons']);
    const cy = CYLS[0];
    s.parts.get('pistons')!.wrapper.traverse((o) => {
      if (/^(piston|rod)[1-3]$/.test(o.name)) o.visible = false;
    });
    const u = new THREE.Vector3(Math.cos(42 * deg), Math.sin(42 * deg), 0);
    const along = (d: number, z = cy.z): THREE.Vector3 => P(CRANK.x + u.x * d, CRANK.y + u.y * d, z);
    const o = c.overlay;
    const X0 = 222;
    const X1 = 386;
    const Y0 = 126;
    const H = 58;
    const n = N_RED;
    const most = piston(0, n).acc;
    const fast = Math.max(...Array.from({ length: 180 }, (_, a) => piston(a, n).v));
    panel(o, X0 - 10, Y0 - H - 8, X1 - X0 + 20, 2 * H + 18);
    const px = (a: number): number => X0 + ((X1 - X0) * a) / 360;
    const ya = (acc: number): number => Y0 - (H * acc) / most;
    const yv = (v: number): number => Y0 - (H * 0.72 * v) / fast;
    line(o, X0, Y0, X1 + 4, Y0, { stroke: INK, 'stroke-width': 1.1 });
    line(o, X0, Y0 - H, X0, Y0 + H * 0.8, { stroke: INK, 'stroke-width': 1.1 });
    const pts = (fn: (a: number) => number): string => pathOf(Array.from({ length: 121 }, (_, i) => [px(i * 3), fn(i * 3)] as [number, number]));
    curve(o, RED, 2.2).setAttribute('d', pts((a) => ya(piston(a, n).acc)));
    curve(o, BLUE, 2).setAttribute('d', pts((a) => yv(piston(a, n).v)));
    text(o, X0 + 4, Y0 + H + 4, T('ускорение', 'acceleration'), { size: 11, anchor: 'start', color: RED });
    text(o, X1 - 6, Y0 + H + 4, T('скорост', 'speed'), { size: 11, anchor: 'end', color: BLUE });
    for (const [a, name] of [
      [0, T('ГМТ', 'TDC')],
      [180, T('ДМТ', 'BDC')],
      [360, T('ГМТ', 'TDC')],
    ] as const)
      text(o, px(a), Y0 + (a === 180 ? -6 : 12), name, { size: 8.5, weight: 600, color: PENCIL, anchor: a === 0 ? 'start' : a === 360 ? 'end' : 'middle' });
    const cursor = line(o, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 1.4 });
    const dA = svg('circle', { r: 4, fill: RED, stroke: '#fff', 'stroke-width': 1.2 }, o);
    const dV = svg('circle', { r: 4, fill: BLUE, stroke: '#fff', 'stroke-width': 1.2 }, o);

    panel(o, 212, 208, 182, 86);
    const l1 = text(o, 220, 228, '', { size: 14, anchor: 'start', color: BLUE });
    const l2 = text(o, 220, 247, '', { size: 14, anchor: 'start', color: RED });
    const l3 = text(o, 220, 266, '', { size: 12.5, anchor: 'start' });
    text(o, 220, 284, T(`при ${fmt(N_RED)} min⁻¹`, `at ${fmt(N_RED)} rpm`), { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });
    const force = overlayArrow(o, RED, 'psF');
    const fT = halo(text(o, 0, 0, 'F', { size: 15, color: RED }));
    const target = P(CRANK.x + 8, CRANK.y + 46, -30);
    const dir = new THREE.Vector3(-0.2, 0.14, -1).normalize();
    return (t, dt) => {
      turn(s, dt, 9);
      // The crank angle of cylinder 1 from its top dead centre.
      const a = (((s.inputAngle - cy.fire) / deg) % 360 + 360) % 360;
      const p = piston(a, n);
      setLine(cursor, [px(a), Y0 - H], [px(a), Y0 + H * 0.75]);
      at(dA, px(a), ya(p.acc));
      at(dV, px(a), yv(p.v));
      l1.textContent = `v = ${fmt(Math.abs(p.v))} m/s`;
      l2.textContent = `a = ${fmt(Math.round(Math.abs(p.acc) / G / 100) * 100)} g`;
      l3.textContent = T(`в мотовилката ${fmt(Math.abs(M_PISTON * p.acc) / 1000, 1)} kN`, `in the con rod ${fmt(Math.abs(M_PISTON * p.acc) / 1000, 1)} kN`);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.1 * Math.sin(t * 0.25)), 21);
      // The inertia pulls the piston away from the crank at the top, presses it to the crank at the bottom.
      const crown = pinDistance(cy, s.inputAngle) + 24;
      const k = p.acc / most;
      const from = along(crown + (k > 0 ? 3 : 48));
      const to = along(crown + (k > 0 ? 3 + 52 * k : 48 + 52 * k + 0.01));
      const a0 = c.project(from);
      const a1 = c.project(to);
      force(a0, a1);
      fT.setAttribute('x', (Math.max(a0[0], a1[0]) + 14).toFixed(1));
      fT.setAttribute('y', ((a0[1] + a1[1]) / 2).toFixed(1));
    };
  });
}

// ------------------------------------------------------------------ Fig. 16 – the way of the water

export function coolingFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['radiator', 'cylinders', 'crankshaft', 'pistons']);
    // Round the loop: out of the radiator's foot, the pump, up past the two banks, the thermostat, the top of the
    // radiator and down through its core; the short way back to the pump while the thermostat is closed.
    const V = (x: number, y: number, z: number): THREE.Vector3 => P(x, y, z);
    const Z = -40;
    const pump = V(815, 412, Z);
    const stat = V(832, 640, Z);
    const loop = new THREE.CatmullRomCurve3([V(1098, 425, Z), V(1052, 445, Z), V(985, 470, Z), V(925, 520, Z), V(880, 470, Z), pump, V(768, 480, Z), V(748, 560, Z), V(782, 622, Z), stat, V(930, 636, Z), V(1050, 634, Z), V(1140, 628, Z), V(1126, 530, Z)], true, 'centripetal');
    const short = new THREE.CatmullRomCurve3([pump, V(768, 480, Z), V(748, 560, Z), V(782, 622, Z), stat, V(872, 570, Z), V(880, 480, Z)], true, 'centripetal');
    const cold = new THREE.Color('#2f7fe0');
    const hot = new THREE.Color('#e8431f');
    const drops = (path: THREE.Curve<THREE.Vector3>, n: number): { m: THREE.Mesh; q: number }[] =>
      Array.from({ length: n }, (_, i) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(7.5 * S, 12, 10), new THREE.MeshBasicMaterial({ color: cold, transparent: true, depthTest: false }));
        m.renderOrder = 10;
        c.scene.add(m);
        void path;
        return { m, q: i / n };
      });
    const big = drops(loop, 34);
    const small = drops(short, 22);
    pin(c, V(1150, 372, 60), T('радиатор', 'radiator'), { color: BLUE, size: 13.5, dx: 26 });
    pin(c, pump, T('помпа', 'pump'), { color: PENCIL, size: 13, dy: 24 });
    pin(c, stat, T('термостат', 'thermostat'), { color: ORANGE, size: 13, dy: -12, dx: 34 });
    const o = c.overlay;
    const wind = [0, 1, 2].map((i) => overlayArrow(o, BLUE, `clw${i}`));

    // Thermometer.
    panel(o, 6, 6, 60, 200);
    const ty = (T0: number): number => 178 - ((T0 - 40) / 90) * 156;
    svg('rect', { x: 24, y: 16, width: 12, height: 166, rx: 6, fill: BG, stroke: INK, 'stroke-width': 1.4 }, o);
    svg('circle', { cx: 30, cy: 188, r: 11, fill: RED, stroke: INK, 'stroke-width': 1.4 }, o);
    const mercury = svg('rect', { x: 27, y: 100, width: 6, height: 80, fill: RED }, o);
    for (const [T0, col] of [
      [COOL.open, ORANGE],
      [COOL.fanOn, BLUE],
      [COOL.boil, RED],
    ] as const) {
      line(o, 36, ty(T0), 42, ty(T0), { stroke: col, 'stroke-width': 2 });
      text(o, 44, ty(T0) + 4, `${T0}`, { size: 10.5, anchor: 'start', color: col });
    }
    panel(o, 74, 6, 236, 44);
    const l1 = text(o, 82, 24, '', { size: 13.5, anchor: 'start', color: RED });
    const l2 = text(o, 82, 42, '', { size: 11.5, anchor: 'start', weight: 600 });

    let temp = 62;
    let fan = false;
    let clock = 0;
    const TOWN = 6;
    const ROAD = 7;
    const RED_LIGHT = 14;
    const X = 45; // times faster than life
    const target = V(975, 508, 60);
    const dir = new THREE.Vector3(0.16, 0.14, 1).normalize();
    const col = new THREE.Color();
    return (t, dt) => {
      clock += dt;
      if (clock > TOWN + ROAD + RED_LIGHT) {
        clock = 0;
        temp = 62;
        fan = false;
      }
      const v = clock < TOWN ? 50 : clock < TOWN + ROAD ? 130 : 0;
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        temp += (warming(temp, v, fan) * dt * X) / steps;
        if (v > 0 || temp < COOL.fanOff) fan = false;
        else if (temp > COOL.fanOn) fan = true;
      }
      turn(s, dt, v ? 40 : 14);
      const open = thermostat(temp);
      const flow = 0.05 + 0.07 * (v / 130);
      // Hot after the engine, cooled on the way down through the core (the last sixth and the first of the loop).
      const place = (list: typeof big, path: THREE.Curve<THREE.Vector3>, speed: number, share: number, core: boolean): void => {
        for (const d of list) {
          d.q = (d.q + dt * speed) % 1;
          path.getPointAt(d.q, d.m.position);
          const m = d.m.material as THREE.MeshBasicMaterial;
          m.opacity = 0.95 * Math.sqrt(share);
          d.m.visible = share > 0.03;
          const warm = core ? (d.q < 0.33 ? 0 : d.q < 0.58 ? (d.q - 0.33) / 0.25 : d.q < 0.85 ? 1 : 1 - (d.q - 0.85) / 0.15) : 0.7;
          const base = Math.min(1, Math.max(0, (temp - 45) / 40));
          m.color.copy(col.copy(cold).lerp(hot, base * warm));
        }
      };
      place(big, loop, flow, open, true);
      place(small, short, flow * 1.3, 1 - open, false);
      const h = 180 - ty(temp);
      mercury.setAttribute('y', ty(temp).toFixed(1));
      mercury.setAttribute('height', Math.max(0, h).toFixed(1));
      l1.textContent = `${fmt(temp)} °C · ${v === 0 ? T('на светофара', 'at a red light') : v === 50 ? T('в града, 50 km/h', 'in town, 50 km/h') : T('на пътя, 130 km/h', 'on the road, 130 km/h')}`;
      l2.textContent = fan
        ? T('вентилаторите теглят въздух през ребрата', 'the fans pull air through the fins')
        : open < 0.03
          ? T('термостатът е затворен – двигателят загрява', 'the thermostat is closed – warming up')
          : v === 0
            ? T('няма вятър – водата се качва', 'no wind – the water heats up')
            : T(`термостатът е отворен ${fmt(open * 100)} %`, `the thermostat is ${fmt(open * 100)} % open`);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.1 * Math.sin(t * 0.25)), 36);
      const air = v ? v / 130 : fan ? 0.55 : 0;
      wind.forEach((w, i) => {
        if (!air) return w([-9, -9], [-9, -9]);
        const y = 440 + 75 * i;
        const x = 1200 + 14 * i + 10 * Math.sin(t * 6 + i);
        w(c.project(V(x + 30 + 70 * air, y, 60)), c.project(V(x, y, 60)));
      });
    };
  });
}

// ------------------------------------------------------------------ Fig. 17 – the oil film

export function oilFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  arrowDefs(root, 'oilw', INK);
  arrowDefs(root, 'oilr', BLUE);
  const C = [122, 158];
  const R = 88;
  const GAP = 20; // the clearance, drawn about 200 times too large
  const r = R - GAP;
  // Bearing shell with hatching, the oil, the pressure under the shaft, the shaft.
  const defs = svg('defs', {}, root);
  const pat = svg('pattern', { id: 'oilhatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  line(pat, 0, 0, 0, 7, { stroke: PENCIL, 'stroke-width': 1.3, opacity: 0.8 });
  svg('path', { d: `M${C[0] - R - 20} ${C[1]}a${R + 20} ${R + 20} 0 1 0 ${2 * (R + 20)} 0a${R + 20} ${R + 20} 0 1 0 ${-2 * (R + 20)} 0ZM${C[0] - R} ${C[1]}a${R} ${R} 0 1 1 ${2 * R} 0a${R} ${R} 0 1 1 ${-2 * R} 0Z`, fill: 'url(#oilhatch)', 'fill-rule': 'evenodd', stroke: INK, 'stroke-width': 1.4 }, root);
  svg('circle', { cx: C[0], cy: C[1], r: R, fill: '#f2b63c', opacity: 0.55, stroke: INK, 'stroke-width': 1.8 }, root);
  const pressure = svg('path', { d: '', fill: RED, opacity: 0.38, stroke: RED, 'stroke-width': 1.6 }, root);
  const drops = Array.from({ length: 26 }, (_, i) => ({ el: svg('circle', { r: 2, fill: '#a86a10' }, root), a: (i / 26) * 2 * Math.PI, k: 0.2 + 0.6 * ((i * 7) % 10) / 10 }));
  const shaft = svg('g', {}, root);
  svg('circle', { r, fill: '#cfd6de', stroke: INK, 'stroke-width': 1.8 }, shaft);
  const spin = svg('g', {}, shaft);
  line(spin, -10, 0, 10, 0, { 'stroke-width': 1.2 });
  line(spin, 0, -10, 0, 10, { 'stroke-width': 1.2 });
  svg('circle', { cx: 0, cy: -r + 13, r: 5, fill: BG, stroke: INK, 'stroke-width': 1.3 }, spin);
  svg('path', { d: `M${-r * 0.62} ${-r * 0.36}A${r * 0.72} ${r * 0.72} 0 0 1 ${r * 0.62} ${-r * 0.36}`, fill: 'none', stroke: BLUE, 'stroke-width': 2, 'marker-end': 'url(#ah-oilr)' }, shaft);
  line(shaft, 0, 8, 0, 44, { 'stroke-width': 2.4, 'marker-end': 'url(#ah-oilw)' });
  text(shaft, 12, 34, 'F', { size: 15, anchor: 'start' });
  text(root, C[0], 24, T('лагер', 'bearing'), { size: 12.5, color: PENCIL });
  text(root, 20, 42, T('масло', 'oil'), { size: 12.5, color: '#a86a10', anchor: 'start' });
  line(root, 42, 48, 62, 94, { stroke: '#a86a10', 'stroke-width': 1.1 });
  const pT = halo(text(root, C[0], 290, T('налягане в клина', 'pressure in the wedge'), { size: 12.5, color: RED }));

  // Film thickness against the engine speed.
  const p = plotFrame(root, { x0: 268, x1: 382, y0: 262, y1: 104, xMax: 14, yMax: 10, xTicks: [5, 10], yTicks: [2, 4, 6, 8], xLabel: '', yLabel: 'h, µm' });
  text(root, 388, 288, 'n, min⁻¹ ×1000', { size: 10.5, anchor: 'end', weight: 600, color: PENCIL });
  svg('rect', { x: p.x(0), y: p.y(1), width: p.x(14) - p.x(0), height: p.y(0) - p.y(1), fill: RED, opacity: 0.16 }, root);
  text(root, p.x(14), p.y(1) + 11, T('грапавини', 'roughness'), { size: 10, anchor: 'end', color: RED, weight: 600 });
  const film: [number, number][] = [];
  for (let n = 50; n <= N_RED; n += 150) film.push([p.x(n / 1000), p.y(filmThickness(n))]);
  curve(root, BLUE, 2.4).setAttribute('d', pathOf(film));
  const dot = svg('circle', { r: 5.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, root);
  const l1 = text(root, 244, 26, '', { size: 14, anchor: 'start' });
  const l2 = text(root, 244, 46, '', { size: 13, anchor: 'start', color: BLUE });
  const l3 = text(root, 244, 66, '', { size: 11.5, anchor: 'start', color: RED, weight: 600 });

  let turned = 0;
  const CYCLE = 14;
  return animated(root, (t, dt) => {
    const u = t % CYCLE;
    // Standing, starting to idle, up to the red line, back down and off.
    const n = u < 1.5 ? 0 : u < 3 ? 1200 * smooth((u - 1.5) / 1.5) : u < 4.5 ? 1200 : u < 9 ? 1200 + (N_RED - 1200) * smooth((u - 4.5) / 4.5) : u < 10.5 ? N_RED : N_RED * (1 - smooth((u - 10.5) / 3));
    const e = n < 20 ? 1 : eccentricity(n);
    // The shaft moves off the load's line, on in the direction of the turning (clockwise here).
    const phi = n < 20 ? 0 : Math.atan2(Math.PI * Math.sqrt(1 - e * e), 4 * e);
    const near = Math.PI / 2 + phi;
    const sx = C[0] + GAP * e * Math.cos(near);
    const sy = C[1] + GAP * e * Math.sin(near);
    turned += dt * (n / N_RED) ** 0.6 * 7;
    shaft.setAttribute('transform', `translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
    spin.setAttribute('transform', `rotate(${((turned / deg) % 360).toFixed(1)})`);
    // The wedge: pressure from the widest gap to the narrowest, along the turning.
    const raw = (q: number): number => (e * Math.sin(q)) / (1 + e * Math.cos(q)) ** 3;
    let peak = 1e-9;
    for (let i = 1; i < 60; i++) peak = Math.max(peak, raw((Math.PI * i) / 60));
    const outer: string[] = [];
    const inner: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const q = (Math.PI * i) / 60;
      const a = near - Math.PI + q;
      const h = R + (n < 20 ? 0 : 34 * (raw(q) / peak));
      outer.push(`${(C[0] + h * Math.cos(a)).toFixed(1)} ${(C[1] + h * Math.sin(a)).toFixed(1)}`);
      inner.unshift(`${(C[0] + R * Math.cos(a)).toFixed(1)} ${(C[1] + R * Math.sin(a)).toFixed(1)}`);
    }
    pressure.setAttribute('d', `M${outer.join('L')}L${inner.join('L')}Z`);
    pressure.setAttribute('opacity', n < 20 ? '0' : '0.4');
    pT.setAttribute('opacity', n < 20 ? '0' : '1');
    // Oil in the gap at half the shaft's speed.
    for (const d of drops) {
      d.a += dt * (n / N_RED) ** 0.6 * 3.5;
      const cs = Math.cos(d.a);
      const sn = Math.sin(d.a);
      // From the shaft's surface to the shell along this direction from the bearing's centre.
      const dx = sx - C[0];
      const dy = sy - C[1];
      const b = dx * cs + dy * sn;
      const rs = b + Math.sqrt(Math.max(0, b * b - (dx * dx + dy * dy) + r * r));
      const rad = rs + (R - rs) * d.k;
      at(d.el, C[0] + rad * cs, C[1] + rad * sn);
      d.el.setAttribute('opacity', R - rs < 3 ? '0' : '1');
    }
    const h = n < 20 ? 0 : filmThickness(n);
    at(dot, p.x(n / 1000), p.y(h));
    l1.textContent = `n = ${fmt(Math.round(n / 100) * 100)} min⁻¹`;
    l2.textContent = T(`филм h = ${fmt(h, 1)} µm`, `film h = ${fmt(h, 1)} µm`);
    l3.textContent = n < 20 ? T('валът лежи върху лагера', 'the shaft rests on the bearing') : h < 1.2 ? T('още се търка!', 'still rubbing!') : T(`от хлабина ${fmt(BEARING.c * 1000)} µm`, `of a ${fmt(BEARING.c * 1000)} µm gap`);
  });
}
