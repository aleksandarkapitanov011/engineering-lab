/**
 * Animated figures of the superbike notebook, pages 7–11, all on the real bike (MechanismScene in the light look)
 * with handwritten labels and overlays that follow the 3D points, like pages 1–6:
 * - the clutch on the right end of the input shaft, its plate pack parting when the lever is pulled and slipping
 *   when it engages again, the gearbox stopping while the basket keeps turning;
 * - the valve train of the front cylinder with a see-through liner, the charge coloured by the stroke, and the
 *   lift of both valves over 720° from the model's own cams;
 * - the front sprocket and the chain with the polygon of the roller seats drawn on it, the leaving roller marked
 *   and the chain speed pulsing tooth by tooth;
 * - the rear suspension: the bike riding over a hump, the swingarm swinging, the wheel and the body traced
 *   against the road, first with the damper, then with the spring alone;
 * - the whole bike from behind leaning into a turn, weight, centripetal force and the resultant through the
 *   contact patch.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { arcPath, svg } from '../../ui/illus';
import { figure3d, overlayArrow } from '../../ui/illus3d';
import { CHAIN_Z } from './chain';
import { BORE_R, CYLS, pinDistance, valveLift as camLift } from './engine';
import { CLUTCH_PACK, MAIN } from './gearbox';
import { CRANK, CS, FW, I_PRIMARY, I_TOTAL, RW, R_ROLL, S, Z_F } from './params';
import {
  B_CG,
  CLUTCH_F,
  CLUTCH_T,
  F_NAT,
  G,
  H_CG,
  MU_TYRE,
  SAG,
  SUSP,
  TYRE_RT,
  chainSpeed,
  clutchTorque,
  leanBike,
  leanIdeal,
  polygonEffect,
  vCorner,
  wheelRate,
} from './physics';
import { PIVOT } from './swingarm';
import { BLUE, INK, ORANGE, P, PENCIL, RED, STROKES, T, bike, cycleDeg, deg, halo, line, pathOf, pin, setLine, smooth, text, turn } from './theoryFigs';

export const BG = '#fffdf6';

/** A paper panel behind overlay graphics, so they read over the 3D picture. */
export const panel = (o: SVGSVGElement, x: number, y: number, w: number, h: number): SVGRectElement =>
  svg('rect', { x, y, width: w, height: h, rx: 5, fill: BG, opacity: 0.9, stroke: PENCIL, 'stroke-width': 0.6 }, o);

/** Flat ring (mm) between radii r0 and r1, from z0 to z1. */
function ringGeo(r0: number, r1: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  const h = new THREE.Path();
  h.absarc(0, 0, r0, 0, Math.PI * 2, true);
  s.holes.push(h);
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, z0);
}

/** The part's own group (in mm) inside its wrapper. */
export const partGroup = (w: THREE.Object3D): THREE.Object3D => w.children[0].children[0];

// ------------------------------------------------------------------ Fig. 7 – the clutch

export function clutchFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['crankshaft', 'pistons', 'idler', 'clutch', 'mainshaft', 'countershaft', 'shifter']);
    const g = partGroup(s.parts.get('clutch')!.wrapper);
    const [, , fricM, steelM, hubM, boltM] = g.children as THREE.Mesh[];
    fricM.visible = false;
    steelM.visible = false;
    // The plate pack rebuilt plate by plate, so the plates can part.
    const K = CLUTCH_PACK;
    const plates: { m: THREE.Mesh; k: number }[] = [];
    const glow: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < K.friction; i++) {
      const z = K.back + 5 + i * K.step;
      const fm = (fricM.material as THREE.MeshStandardMaterial).clone();
      glow.push(fm);
      const f = new THREE.Mesh(ringGeo(K.rIn, K.rOut, z, z + 2), fm);
      g.add(f);
      plates.push({ m: f, k: 2 * i });
      if (i < K.friction - 1) {
        const st = new THREE.Mesh(ringGeo(K.steelIn, K.steelOut, z + 2, z + 3.6), steelM.material);
        g.add(st);
        plates.push({ m: st, k: 2 * i + 1 });
      }
    }
    let open = 0;
    const zMid = K.back + 18;
    pin(c, P(MAIN.x, MAIN.y + 52, K.back), `${T('кош', 'basket')} · z 56`, { color: ORANGE, size: 13 });
    pin(c, P(MAIN.x + 10, MAIN.y - 50, zMid), T(`${K.friction} фрикционни диска`, `${K.friction} friction plates`), { color: RED, size: 13 });
    pin(c, () => P(MAIN.x - 34, MAIN.y + 22, K.front + 8 + 14 * open), T('притискателен диск', 'pressure plate'), { color: BLUE, size: 12.5 });
    pin(c, P(CRANK.x, CRANK.y - 40, 90), T('колянов вал', 'crankshaft'), { color: PENCIL, size: 12 });
    pin(c, P(MAIN.x - 20, MAIN.y - 20, -40), T('скоростна кутия', 'gearbox'), { color: PENCIL, size: 12 });

    // Readouts and the two speed dials (basket, hub).
    const o = c.overlay;
    panel(o, 6, 6, 236, 58);
    const state = text(o, 12, 24, '', { size: 13.5, anchor: 'start', color: RED });
    const tq = text(o, 12, 42, '', { size: 12, anchor: 'start' });
    const tq2 = text(o, 12, 57, '', { size: 10.5, anchor: 'start', color: PENCIL, weight: 600 });
    const dial = (cx: number, cy: number, name: string, color: string): { hand: SVGLineElement; val: SVGTextElement; cx: number; cy: number } => {
      panel(o, cx - 32, cy - 24, 64, 70);
      svg('circle', { cx, cy, r: 17, fill: BG, stroke: INK, 'stroke-width': 1.3 }, o);
      const hand = line(o, cx, cy, cx, cy - 15, { stroke: color, 'stroke-width': 3 });
      text(o, cx, cy + 30, name, { size: 10, color: PENCIL, weight: 600 });
      const val = text(o, cx, cy + 42, '', { size: 10, color });
      return { hand, val, cx, cy };
    };
    const dB = dial(288, 32, T('кош', 'basket'), ORANGE);
    const dH = dial(358, 32, T('главина', 'hub'), BLUE);
    const fTxt = halo(text(o, 392, 290, '', { size: 13, anchor: 'end', color: RED }));

    const nB = 4000 / I_PRIMARY;
    let aB = 0;
    let aH = 0;
    let nH = nB;
    let frozen = false;
    const CYCLE = 10;
    const target = P(MAIN.x - 26, MAIN.y + 4, K.back + 6);
    const dir = new THREE.Vector3(0.42, 0.62, 0.66).normalize();
    return (t, dt) => {
      const u = t % CYCLE;
      // 0–2.5 engaged, 2.5–3.3 lever pulled, 3.3–5.5 free, 5.5–8 engaging (slip), 8–10 engaged.
      open = u < 2.5 ? 0 : u < 3.3 ? smooth((u - 2.5) / 0.8) : u < 5.5 ? 1 : u < 8 ? 1 - smooth((u - 5.5) / 2.5) : 0;
      const clamp = Math.max(0, 1 - open * 1.6);
      const gap = 0.9 * open; // drawn far wider than the real ~0.2 mm, to be seen
      for (const p of plates) p.m.position.z = p.k * gap;
      hubM.position.z = boltM.position.z = plates.length * gap;
      const free = open > 0.6;
      const goal = free ? nB * 0.3 : nB;
      const rate = free ? 0.7 : 0.25 + 2.5 * clamp;
      nH += (goal - nH) * Math.min(1, rate * dt);
      if (!free && clamp > 0.95) nH = nB;
      // The gearbox stops turning while the clutch is free; the basket keeps turning with the engine.
      if (free !== frozen) {
        frozen = free;
        s.setFrozen(free ? ['mainshaft', 'countershaft', 'shifter'] : []);
      }
      turn(s, dt, 30);
      aB += ((nB / 60) * 2 * Math.PI * dt) / 60;
      aH += ((nH / 60) * 2 * Math.PI * dt) / 60;
      for (const [d, a, n] of [
        [dB, aB, nB],
        [dH, aH, nH],
      ] as const) {
        setLine(d.hand, [d.cx, d.cy], [d.cx + 15 * Math.sin(a), d.cy - 15 * Math.cos(a)]);
        d.val.textContent = `${fmt(Math.round(n / 10) * 10)} min⁻¹`;
      }
      const slip = !free && nB - nH > 15 ? (nB - nH) / nB : 0;
      for (const m of glow) m.emissive.setRGB(1.4 * slip, 0.35 * slip, 0);
      state.textContent = free
        ? T('изключен – лостът е стиснат', 'disengaged – lever pulled')
        : slip
          ? T('приплъзва – дисковете се загряват', 'slipping – the plates heat up')
          : open > 0.02
            ? T('изключва се…', 'disengaging…')
            : T('включен – дисковете са притиснати', 'engaged – the plates are clamped');
      tq.textContent = `M = μ·F·z·rₘ ≈ ${fmt(Math.round(clutchTorque(CLUTCH_F * clamp)))} N·m`;
      tq2.textContent = T(`нужни ${fmt(Math.round(CLUTCH_T))} N·m (макс. момент × ${fmt(I_PRIMARY, 2)})`, `needed ${fmt(Math.round(CLUTCH_T))} N·m (peak torque × ${fmt(I_PRIMARY, 2)})`);
      fTxt.textContent = T(`сила на пружините F ≈ ${fmt(Math.round((CLUTCH_F * clamp) / 10) * 10)} N`, `spring force F ≈ ${fmt(Math.round((CLUTCH_F * clamp) / 10) * 10)} N`);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.15 * Math.sin(t * 0.25)), 15);
    };
  });
}

// ------------------------------------------------------------------ Fig. 8 – the valve train

export function valveFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['crankshaft', 'pistons', 'valvetrain']);
    const cy = CYLS[0];
    const b = 42 * deg;
    const u = new THREE.Vector3(Math.cos(b), Math.sin(b), 0);
    const w = new THREE.Vector3(Math.cos(b + Math.PI / 2), Math.sin(b + Math.PI / 2), 0);
    const at = (along: number, across = 0, z = cy.z): THREE.Vector3 => P(CRANK.x + u.x * along + w.x * across, CRANK.y + u.y * along + w.y * across, z);
    // See-through liner and the charge of cylinder 1, as on page 2.
    const DECK = 148;
    const COMP = 24;
    const glass = new THREE.MeshStandardMaterial({ color: '#a9c2dc', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2, metalness: 0 });
    const liner = new THREE.Mesh(new THREE.CylinderGeometry((BORE_R + 2) * S, (BORE_R + 2) * S, (DECK - 56) * S, 40, 1, true), glass);
    liner.position.copy(at((DECK + 56) / 2));
    liner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), u);
    liner.renderOrder = 4;
    const mat = new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0, depthWrite: false });
    const charge = new THREE.Mesh(new THREE.CylinderGeometry(BORE_R * S * 0.97, BORE_R * S * 0.97, 1, 32), mat);
    charge.quaternion.copy(liner.quaternion);
    charge.renderOrder = 5;
    c.scene.add(liner, charge);
    // Valve axes tilted 12° to the bore; cams 86 mm out along them (engine.ts). Intake towards the V.
    const tilt = 12 * deg;
    const cam = (k: 1 | -1): THREE.Vector3 => {
      const ax = u.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(w, k * Math.sin(tilt));
      const face = u.clone().multiplyScalar(150).addScaledVector(w, k * 18).addScaledVector(ax, 86);
      return P(CRANK.x + face.x, CRANK.y + face.y, cy.z - 30);
    };
    pin(c, cam(1), T('всмукване', 'intake'), { color: BLUE, size: 13.5, dy: -22 });
    pin(c, cam(-1), T('изпускане', 'exhaust'), { color: RED, size: 13.5, dy: -22 });
    pin(c, at(60, 0, cy.z - 50), T('бутало', 'piston'), { color: PENCIL, size: 12 });

    // Lift diagram of cylinder 1 over 720°, from the model's own cams.
    const o = c.overlay;
    const X0 = 232;
    const X1 = 390;
    const Y0 = 284;
    const H = 66;
    panel(o, X0 - 12, Y0 - H - 28, X1 - X0 + 20, H + 44);
    const xa = (a: number): number => X0 + ((X1 - X0) * a) / 720;
    const ya = (l: number): number => Y0 - (H * l) / 11;
    line(o, X0, Y0, X1 + 4, Y0, { stroke: INK, 'stroke-width': 1.1 });
    line(o, X0, Y0, X0, Y0 - H - 6, { stroke: INK, 'stroke-width': 1.1 });
    for (const [k, col] of [
      ['I', BLUE],
      ['E', RED],
    ] as const) {
      const pts: [number, number][] = [];
      for (let a = 0; a <= 720; a += 4) pts.push([xa(a), ya(camLift(cy, k, a * deg))]);
      svg('path', { d: pathOf(pts), fill: 'none', stroke: col, 'stroke-width': 2 }, o);
    }
    svg('rect', { x: xa(340), y: Y0 - H, width: xa(380) - xa(340), height: H, fill: ORANGE, opacity: 0.18 }, o);
    text(o, X0 + 2, Y0 - H - 12, T('ход на клапаните, mm', 'valve lift, mm'), { size: 10, anchor: 'start', weight: 600, color: PENCIL });
    for (const a of [0, 180, 360, 540, 720]) text(o, xa(a), Y0 + 11, a % 360 ? T('ДМТ', 'BDC') : T('ГМТ', 'TDC'), { size: 8, weight: 600, color: PENCIL });
    const cursor = line(o, X0, Y0, X0, Y0 - H, { stroke: INK, 'stroke-width': 1.6 });
    panel(o, 6, 6, 220, 40);
    const head = text(o, 12, 24, '', { size: 13.5, anchor: 'start', color: RED });
    const sub = text(o, 12, 40, '', { size: 11, anchor: 'start', color: PENCIL, weight: 600 });

    // The head sits up and left in the figure, clear of the lift diagram (screen right is −x from this side).
    const target = at(165, 0, cy.z).add(P(-70, -45, 0));
    const dir = new THREE.Vector3(-0.1, 0.12, -1).normalize();
    return (t, dt) => {
      turn(s, dt, 10);
      const theta = s.inputAngle;
      const crown = pinDistance(cy, theta) + COMP;
      const h = Math.max(0.5, DECK - crown);
      charge.position.copy(at(crown + h / 2));
      charge.scale.set(1, h * S, 1);
      const a = cycleDeg(theta, cy.fire);
      const st = Math.floor(a / 180);
      mat.color.set(STROKES[st].color);
      mat.opacity = st === 0 ? 0.25 + 0.6 * (1 - a / 180) ** 1.5 : 0.32;
      setLine(cursor, [xa(a), Y0], [xa(a), Y0 - H]);
      head.textContent = `${fmt(Math.round(a))}° · ${lt(STROKES[st].name)}`;
      sub.textContent = `${T('всм.', 'in')} ${fmt(camLift(cy, 'I', theta), 1)} mm · ${T('изп.', 'ex')} ${fmt(camLift(cy, 'E', theta), 1)} mm`;
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.18 * Math.sin(t * 0.3)), 21);
    };
  });
}

// ------------------------------------------------------------------ Fig. 9 – chain and the polygon effect

export function chainFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['engine', 'sprocketF', 'chain', 'sprocketR', 'wheelR', 'swingarm', 'brakeR']);
    const sg = partGroup(s.parts.get('sprocketF')!.wrapper);
    const rp = (Z_F * 15.875) / (2 * Math.PI);
    // Roller seats of the model's sprocket, found from its tooth outline: the seat bottom is where the
    // outline comes closest to the centre.
    const pos = ((sg.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry).attributes.position;
    let best = Infinity;
    let phase = 0;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      if (r < best && r > rp * 0.6) {
        best = r;
        phase = Math.atan2(pos.getY(i), pos.getX(i));
      }
    }
    const alpha = (2 * Math.PI) / Z_F;
    const seat = (k: number): THREE.Vector3 => sg.localToWorld(new THREE.Vector3(rp * Math.cos(phase + k * alpha), rp * Math.sin(phase + k * alpha), CHAIN_Z - 6));
    const o = c.overlay;
    const poly = svg('path', { d: '', fill: 'none', stroke: RED, 'stroke-width': 1.8, 'stroke-dasharray': '5 3', opacity: 0.9 }, o);
    const dot = svg('circle', { r: 6, fill: RED, stroke: '#fff', 'stroke-width': 1.6 }, o);
    pin(c, P(CS.x + 10, CS.y - 70, CHAIN_Z), `z ${Z_F}`, { color: ORANGE, size: 14 });
    pin(c, P(CS.x - 170, CS.y + 20, CHAIN_Z), T('горен клон', 'top run'), { color: PENCIL, size: 12.5 });
    // Speed trace.
    const GX0 = 226;
    const GX1 = 390;
    const GY = 284;
    const GH = 54;
    panel(o, GX0 - 12, GY - GH - 30, GX1 - GX0 + 20, GH + 44);
    line(o, GX0, GY, GX1 + 4, GY, { stroke: INK, 'stroke-width': 1.1 });
    line(o, GX0, GY, GX0, GY - GH - 4, { stroke: INK, 'stroke-width': 1.1 });
    text(o, GX0 + 2, GY - GH - 12, T('скорост на веригата', 'chain speed'), { size: 10.5, anchor: 'start', weight: 600, color: PENCIL });
    text(o, GX1, GY - GH - 12, `Δv = ${fmt(polygonEffect(Z_F) * 100, 1)} %`, { size: 11.5, anchor: 'end', color: RED });
    text(o, GX1, GY + 12, 't', { size: 11, anchor: 'end' });
    const trace = svg('path', { d: '', fill: 'none', stroke: BLUE, 'stroke-width': 2 }, o);
    panel(o, 6, 6, 262, 40);
    text(o, 12, 24, T('многоъгълник на ролките', 'polygon of the rollers'), { size: 13.5, anchor: 'start', color: RED });
    text(o, 12, 40, T(`v = z·p·n/60 · 6-та, 14000 min⁻¹: ${fmt(chainSpeed(14000, 5), 1)} m/s`, `v = z·p·n/60 · 6th, 14000 rpm: ${fmt(chainSpeed(14000, 5), 1)} m/s`), { size: 10.5, anchor: 'start', color: PENCIL, weight: 600 });
    const hist: number[] = [];
    const target = P(CS.x - 70, CS.y + 6, CHAIN_Z);
    const dir = new THREE.Vector3(0.06, 0.2, -1).normalize();
    const lo = Math.cos(Math.PI / Z_F);
    return (_t, dt) => {
      turn(s, dt, 24);
      c.view(target, dir, 17);
      const pts = Array.from({ length: Z_F }, (_, k) => seat(k));
      const sc = pts.map((p) => c.project(p));
      poly.setAttribute('d', `${pathOf(sc)}Z`);
      // The roller where the top run leaves: the highest seat.
      let kTop = 0;
      for (let k = 1; k < Z_F; k++) if (pts[k].y > pts[kTop].y) kTop = k;
      dot.setAttribute('cx', sc[kTop][0].toFixed(1));
      dot.setAttribute('cy', sc[kTop][1].toFixed(1));
      // The chain moves at the horizontal speed of that roller: ω·r times the height of the seat over the centre.
      const centre = sg.localToWorld(new THREE.Vector3(0, 0, CHAIN_Z - 6));
      const v = (pts[kTop].y - centre.y) / (rp * S);
      hist.push(v);
      if (hist.length > 200) hist.shift();
      trace.setAttribute('d', pathOf(hist.map((h, i) => [GX0 + (i * (GX1 - GX0)) / 200, GY - 6 - ((h - lo) / (1 - lo)) * (GH - 10)] as [number, number])));
    };
  });
}

// ------------------------------------------------------------------ Fig. 10 – rear suspension over a bump

export function suspensionFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c);
    s.parts.get('chain')!.wrapper.visible = false;
    // Regroup: the swingarm with its caliper and guard swings about its spindle; the rest of the bike (sprung)
    // pitches about the front axle; the rear wheel goes where the swingarm puts it.
    const ARM = ['swingarm', 'brakeR', 'chainGuard'];
    const arm = new THREE.Group();
    const body = new THREE.Group();
    for (const ch of [...s.root.children]) {
      if (ch.name === 'body:wheelR' || ch.name === 'body:wheelF') continue;
      if (ARM.includes(ch.userData.partId as string)) arm.add(ch);
      else body.add(ch);
    }
    s.root.add(arm, body);
    // Road with a hump, moving under the bike, at the bottom of the model's tyre.
    s.root.updateMatrixWorld(true);
    const gy = new THREE.Box3().setFromObject(s.parts.get('wheelR')!.wrapper).min.y / S;
    const BUMP = { len: 1600, h: 55 };
    const shape = new THREE.Shape();
    shape.moveTo(0, gy - 40);
    shape.lineTo(0, gy);
    for (let i = 1; i <= 40; i++) {
      const x = (i / 40) * BUMP.len;
      shape.lineTo(x, gy + (BUMP.h * (1 - Math.cos((2 * Math.PI * x) / BUMP.len))) / 2);
    }
    shape.lineTo(BUMP.len, gy - 40);
    shape.closePath();
    const road = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 700, bevelEnabled: false }).translate(0, 0, -350).scale(S, S, S),
      new THREE.MeshStandardMaterial({ color: '#5f5c57', roughness: 0.95 }),
    );
    // A flat road that stays put; the hump alone moves past.
    const flat = new THREE.Mesh(new THREE.BoxGeometry(30000 * S, 40 * S, 700 * S), road.material);
    flat.position.set(0, (gy - 20.5) * S, 0);
    c.scene.add(road, flat);
    const bumpAt = (x: number): number => (x > 0 && x < BUMP.len ? (BUMP.h * (1 - Math.cos((2 * Math.PI * x) / BUMP.len))) / 2 : 0);

    const o = c.overlay;
    pin(c, P(260, 830, 0), `m = ${SUSP.ms} kg`, { color: INK, size: 13.5 });
    pin(c, P(PIVOT.x - 40, PIVOT.y + 150, 60), T('амортисьор и лост', 'shock and linkage'), { color: RED, size: 12.5 });
    pin(c, P(300, 400, 120), T('махало', 'swingarm'), { color: BLUE, size: 12.5 });
    // Strip chart.
    const CX0 = 236;
    const CX1 = 390;
    const CY0 = 112;
    panel(o, CX0 - 12, 6, CX1 - CX0 + 20, 146);
    line(o, CX0, CY0, CX1 + 4, CY0, { stroke: INK, 'stroke-width': 1.1 });
    line(o, CX0, CY0 + 30, CX0, 30, { stroke: INK, 'stroke-width': 1.1 });
    text(o, CX1, CY0 + 14, 't', { size: 11, anchor: 'end' });
    const trRoad = svg('path', { d: '', fill: 'none', stroke: PENCIL, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, o);
    const trWheel = svg('path', { d: '', fill: 'none', stroke: BLUE, 'stroke-width': 1.8 }, o);
    const trBody = svg('path', { d: '', fill: 'none', stroke: RED, 'stroke-width': 2.4 }, o);
    text(o, CX0 + 4, 22, T('път', 'road'), { size: 10.5, anchor: 'start', color: PENCIL, weight: 600 });
    text(o, CX0 + 38, 22, T('колело', 'wheel'), { size: 10.5, anchor: 'start', color: BLUE, weight: 600 });
    text(o, CX0 + 88, 22, T('мотор', 'bike'), { size: 10.5, anchor: 'start', color: RED, weight: 600 });
    panel(o, 6, 6, 206, 40);
    const title = text(o, 12, 24, '', { size: 13.5, anchor: 'start', color: RED });
    text(o, 12, 40, `k = ${fmt(Math.round(wheelRate(SAG) / 1000))} N/mm · f = ${fmt(F_NAT, 1)} Hz`, { size: 11, anchor: 'start', color: PENCIL, weight: 600 });

    const k = wheelRate(SAG);
    const cCrit = 2 * Math.sqrt(k * SUSP.ms);
    const V = 30 / 3.6;
    const SLOW = 0.4;
    const RUN = 3.4;
    const START = 1100; // mm ahead of the rear axle
    const WB = FW.x - RW.x;
    const armLen = Math.hypot(RW.x - PIVOT.x, RW.y - PIVOT.y);
    const arm0 = Math.atan2(RW.y - PIVOT.y, RW.x - PIVOT.x);
    const pv = new THREE.Vector3();
    let mode = -1;
    let tSim = 0;
    let zs = 0;
    let vs = 0;
    let zu = 0;
    let vu = 0;
    const hist: [number, number, number][] = [];
    const target = P(380, 330, 0);
    const dir = new THREE.Vector3(0.05, 0.12, 1).normalize();
    return (t, dt) => {
      const m = Math.floor(t / (RUN / SLOW)) % 2;
      if (m !== mode) {
        mode = m;
        tSim = 0;
        zs = zu = vs = vu = 0;
        hist.length = 0;
        title.textContent = m === 0 ? T('с демпфер (ζ ≈ 0,35)', 'with the damper (ζ ≈ 0.35)') : T('без демпфер – само пружина', 'no damper – the spring alone');
      }
      const cd = m === 0 ? 0.35 * cCrit : 0.03 * cCrit;
      const steps = 30;
      const h = (dt * SLOW) / steps;
      for (let i = 0; i < steps && tSim < RUN; i++) {
        const zr = bumpAt(V * tSim * 1000 - START) / 1000;
        const fs = k * (zu - zs) + cd * (vu - vs);
        const ft = Math.max(-SUSP.mu * G * 50, SUSP.kt * (zr - zu));
        vs += (fs / SUSP.ms) * h;
        vu += ((ft - fs) / SUSP.mu) * h;
        zs += vs * h;
        zu += vu * h;
        tSim += h;
      }
      const travel = V * tSim * 1000;
      road.position.x = (RW.x + START - travel) * S;
      // Sprung part: pitched about the front axle so that the rear rises by zs.
      const th = -Math.asin(Math.max(-0.2, Math.min(0.2, (zs * 1000) / WB)));
      const fx = FW.x * S;
      const fy = FW.y * S;
      body.rotation.z = th;
      body.position.set(fx - (fx * Math.cos(th) - fy * Math.sin(th)), fy - (fx * Math.sin(th) + fy * Math.cos(th)), 0);
      // Spindle where the body has put it; the swingarm swings so the axle is at the wheel's height.
      pv.set(PIVOT.x * S, PIVOT.y * S, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), th).add(body.position);
      const axY = (RW.y + zu * 1000) * S;
      const dy = (axY - pv.y) / (armLen * S);
      const ang = Math.atan2(dy, -Math.sqrt(Math.max(0, 1 - dy * dy)));
      const d = ang - arm0;
      const px = PIVOT.x * S;
      const py = PIVOT.y * S;
      arm.rotation.z = d;
      arm.position.set(pv.x - (px * Math.cos(d) - py * Math.sin(d)), pv.y - (px * Math.sin(d) + py * Math.cos(d)), 0);
      s.setBodyPose('wheelR', { origin: [pv.x + armLen * S * Math.cos(ang), axY, 0], axis: [0, 0, 1], phase: 0 });
      turn(s, dt, (V * SLOW * 60 * I_TOTAL) / (2 * Math.PI * (R_ROLL / 1000)));
      hist.push([bumpAt(travel - START), zu * 1000, zs * 1000]);
      const span = Math.max(hist.length, 150);
      const xs = (i: number): number => CX0 + ((CX1 - CX0) * i) / span;
      const yv = (mm: number): number => CY0 - mm * 1.2;
      trRoad.setAttribute('d', pathOf(hist.map((q, i) => [xs(i), yv(q[0])] as [number, number])));
      trWheel.setAttribute('d', pathOf(hist.map((q, i) => [xs(i), yv(q[1])] as [number, number])));
      trBody.setAttribute('d', pathOf(hist.map((q, i) => [xs(i), yv(q[2])] as [number, number])));
      c.view(target, dir, 104);
    };
  });
}

// ------------------------------------------------------------------ Fig. 11 – leaning into a turn

export function leanFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c);
    const lean = new THREE.Group();
    c.scene.add(lean);
    lean.add(s.root);
    s.root.updateMatrixWorld(true);
    const gy = new THREE.Box3().setFromObject(s.parts.get('wheelR')!.wrapper).min.y / S;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 1 }));
    ground.position.y = gy * S - 0.05;
    c.scene.add(ground);
    // Lane line curving to the left (the turn centre is on −z, R = 60 m).
    const R = 60;
    const lane: THREE.Vector3[] = [];
    for (let i = -40; i <= 40; i++) {
      const a = i / 400;
      lane.push(new THREE.Vector3(R * Math.sin(a) * 1000 * S, gy * S, (-R * 1000 + R * 1000 * Math.cos(a) + 600) * S));
    }
    c.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lane), new THREE.LineBasicMaterial({ color: '#ffffff' })));
    const yc = (gy + TYRE_RT * 1000) * S;
    const cgL = P(RW.x + B_CG, gy + H_CG, 0);
    const o = c.overlay;
    const mgA = overlayArrow(o, INK, 'lnmg');
    const fcA = overlayArrow(o, RED, 'lnfc');
    const rsA = overlayArrow(o, BLUE, 'lnrs');
    const cgDot = svg('circle', { r: 6, fill: BG, stroke: INK, 'stroke-width': 1.8 }, o);
    const mgT = halo(text(o, 0, 0, 'm·g', { size: 13, anchor: 'end' }));
    const fcT = halo(text(o, 0, 0, 'm·v²/R', { size: 13, color: RED, anchor: 'start' }));
    const vert = line(o, 0, 0, 0, 0, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '4 3' });
    const bl = line(o, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 1, 'stroke-dasharray': '7 3 2 3' });
    const arc = svg('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 1.4 }, o);
    const arcT = halo(text(o, 0, 0, '', { size: 14 }));
    panel(o, 6, 6, 270, 58);
    const title = text(o, 12, 24, '', { size: 13.5, anchor: 'start', color: RED });
    const sub = text(o, 12, 41, '', { size: 11, anchor: 'start', color: PENCIL, weight: 600 });
    const sub2 = text(o, 12, 57, '', { size: 11, anchor: 'start', color: BLUE, weight: 600 });
    const vMax = vCorner(R);
    const target = P(620, 520, 0);
    const dir = new THREE.Vector3(-1, 0.26, 0.12).normalize();
    return (t, dt) => {
      const u = (Math.sin(t * 0.4 - Math.PI / 2) + 1) / 2;
      const v = 30 / 3.6 + (vMax * 0.99 - 30 / 3.6) * u;
      const phi = leanBike(v, R);
      const phi0 = leanIdeal(v, R);
      // Lean to the left (−z) about the line through the tyre crown centres.
      const a = -phi;
      lean.rotation.x = a;
      lean.position.set(0, yc - yc * Math.cos(a), -yc * Math.sin(a));
      turn(s, dt, 220);
      c.view(target, dir, 150);
      lean.updateMatrixWorld(true);
      const cg = cgL.clone().applyMatrix4(lean.matrixWorld);
      const contact = new THREE.Vector3(cg.x, gy * S, 0);
      const Wl = 380 * S;
      const acc = (v * v) / R;
      const pc = c.project(cg);
      const fEnd = cg.clone().add(new THREE.Vector3(0, 0, (Wl * acc) / G));
      mgA(pc, c.project(cg.clone().add(new THREE.Vector3(0, -Wl, 0))));
      fcA(pc, c.project(fEnd));
      rsA(pc, c.project(cg.clone().lerp(contact, 0.9)));
      cgDot.setAttribute('cx', pc[0].toFixed(1));
      cgDot.setAttribute('cy', pc[1].toFixed(1));
      const pm = c.project(cg.clone().add(new THREE.Vector3(0, -Wl * 0.6, 0)));
      mgT.setAttribute('x', (pm[0] - 10).toFixed(1));
      mgT.setAttribute('y', pm[1].toFixed(1));
      const pf = c.project(fEnd);
      fcT.setAttribute('x', (pf[0] + 6).toFixed(1));
      fcT.setAttribute('y', (pf[1] - 8).toFixed(1));
      // Lean angle at the contact: the vertical and the bike's centre line.
      const p0 = c.project(contact);
      const up = c.project(contact.clone().add(new THREE.Vector3(0, 900 * S, 0)));
      const crown = new THREE.Vector3(cg.x, yc, 0);
      const along = c.project(crown.clone().add(new THREE.Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(900 * S)));
      setLine(vert, p0, up);
      setLine(bl, c.project(crown), along);
      const a0 = Math.atan2(up[1] - p0[1], up[0] - p0[0]) / deg;
      const a1 = Math.atan2(along[1] - p0[1], along[0] - p0[0]) / deg;
      const rr = Math.min(120, Math.hypot(up[0] - p0[0], up[1] - p0[1]) * 0.75);
      arc.setAttribute('d', arcPath(p0[0], p0[1], rr, Math.min(a0, a1), Math.max(a0, a1)));
      const am = ((a0 + a1) / 2) * deg;
      arcT.setAttribute('x', (p0[0] + (rr + 16) * Math.cos(am)).toFixed(1));
      arcT.setAttribute('y', (p0[1] + (rr + 16) * Math.sin(am)).toFixed(1));
      arcT.textContent = `φ = ${fmt(phi / deg, 0)}°`;
      title.textContent = T(`завой R = ${R} m · v = ${fmt(v * 3.6, 0)} km/h`, `turn R = ${R} m · v = ${fmt(v * 3.6, 0)} km/h`);
      sub.textContent = T(`tan φ₀ = v²/(g·R) → φ₀ = ${fmt(phi0 / deg, 0)}°, мотора: ${fmt(phi / deg, 0)}°`, `tan φ₀ = v²/(g·R) → φ₀ = ${fmt(phi0 / deg, 0)}°, the bike: ${fmt(phi / deg, 0)}°`);
      sub2.textContent = T(`граница при μ = ${fmt(MU_TYRE, 1)}: ${fmt(vMax * 3.6, 0)} km/h`, `limit with μ = ${fmt(MU_TYRE, 1)}: ${fmt(vMax * 3.6, 0)} km/h`);
    };
  });
}
