/**
 * Close-up of the mesh. The worm and the wheel do not roll on each other as two gears do: at the pitch point the
 * thread moves across the wheel with v₁ (along the worm’s turn, +z) and the wheel tooth with v₂ (along its turn, −x),
 * at right angles, so the flanks slide with v_s = v₁ / cos γ, almost all of the worm’s speed. That sliding makes the
 * losses, the heat and the wear of the bronze – and the oil film that carries the load as soon as it is fast enough.
 *
 * The overlay draws the velocity triangle v₂ + v_s = v₁ at the pitch point and marks the wheel teeth that are in
 * contact right now in the mid-plane: one or two, by the transverse contact ratio of the rack-like axial section.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { wormFriction, wormSlidingSpeed } from '../../core/engineering';
import { A, R1, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const deg = 180 / Math.PI;

export const COLORS = { v1: '#ff5a3c', v2: '#3fb6ff', vs: '#ffb020', contact: '#3ddc84', zone: '#3ddc84' };
/** mm of arrow per m/s. */
const SPEED_SCALE = 22;

/**
 * The stretch of the pitch line (x in the wheel’s mid-plane) where the teeth are in contact, mm, as for a rack
 * driving a gear: the wheel teeth come in from +x (its bottom moves towards −x), so the approach is limited by the
 * wheel’s throat circle and the recess, past the pitch point, by the worm’s tip line.
 */
export function contactZone(d: WormDrive): { x0: number; x1: number; ratio: number } {
  const P = d.pair;
  const r2 = P.d2 / 2;
  const ra2 = P.da2 / 2;
  const rb2 = r2 * Math.cos(P.alphaX);
  const ha1 = (P.da1 - P.d1) / 2;
  const gA = ha1 / Math.sin(P.alphaX);
  const gB = Math.sqrt(ra2 * ra2 - rb2 * rb2) - r2 * Math.sin(P.alphaX);
  return { x0: -gA * Math.cos(P.alphaX), x1: gB * Math.cos(P.alphaX), ratio: (gA + gB) / (P.px * Math.cos(P.alphaX)) };
}

/** Teeth of the wheel whose pitch point lies in the contact zone, at a worm angle (rad). */
export function teethInContact(d: WormDrive, angle: number): number[] {
  const P = d.pair;
  const { x0, x1 } = contactZone(d);
  const r2 = P.d2 / 2;
  // The wheel angle within one tooth pitch: the teeth near the bottom are then k = −3 … 3.
  const tau = (2 * Math.PI) / P.z2;
  const a0 = (-angle * P.z1) / P.z2;
  const a2 = a0 - tau * Math.round(a0 / tau);
  const out: number[] = [];
  for (let k = -3; k <= 3; k++) {
    const x = r2 * Math.sin(a2 + (2 * Math.PI * k) / P.z2);
    if (x >= x0 && x <= x1) out.push(x);
  }
  return out;
}

function arrow(color: string, from: THREE.Vector3, to: THREE.Vector3, disposables: { dispose(): void }[]): THREE.Object3D {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const head = Math.min(11, len * 0.45);
  const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const shaft = new THREE.CylinderGeometry(1.7, 1.7, Math.max(len - head, 0.01), 10).translate(0, (len - head) / 2, 0);
  const cone = new THREE.ConeGeometry(4.6, head, 14).translate(0, len - head / 2, 0);
  disposables.push(mat, shaft, cone);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(shaft, mat), new THREE.Mesh(cone, mat));
  g.position.copy(from);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.children.forEach((c) => (c.renderOrder = 44));
  return g;
}

function overlay(d: WormDrive): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const P = d.pair;
  const v1 = (Math.PI * P.d1 * d.cfg.rpm) / 60000;
  const v2 = (Math.PI * P.d2 * d.n2) / 60000;
  const m = new THREE.Vector3(0, R1, 0);
  // Drawn a little in front of the mid-plane so the triangle is not inside the teeth.
  const o = m.clone().add(new THREE.Vector3(0, 0, 4));
  const tip1 = o.clone().add(new THREE.Vector3(0, 0, v1 * SPEED_SCALE));
  const tip2 = o.clone().add(new THREE.Vector3(-v2 * SPEED_SCALE, 0, 0));
  root.add(arrow(COLORS.v1, o, tip1, disposables), arrow(COLORS.v2, o, tip2, disposables), arrow(COLORS.vs, tip2, tip1, disposables));
  // The contact zone on the pitch line and a marker on every tooth in it.
  const { x0, x1 } = contactZone(d);
  const zoneGeo = new THREE.BoxGeometry(x1 - x0, 2.4, 2.4).translate((x0 + x1) / 2, R1, 0);
  const zoneMat = new THREE.MeshBasicMaterial({ color: COLORS.zone, transparent: true, opacity: 0.35, depthTest: false });
  disposables.push(zoneGeo, zoneMat);
  const zone = new THREE.Mesh(zoneGeo, zoneMat);
  zone.renderOrder = 42;
  root.add(zone);
  const dotGeo = new THREE.SphereGeometry(4.5, 16, 12);
  const dotMat = new THREE.MeshBasicMaterial({ color: COLORS.contact, depthTest: false, transparent: true });
  disposables.push(dotGeo, dotMat);
  const dots = [0, 1, 2].map(() => {
    const s = new THREE.Mesh(dotGeo, dotMat);
    s.renderOrder = 45;
    root.add(s);
    return s;
  });
  const r2 = P.d2 / 2;
  return {
    object: root,
    update(angle) {
      const xs = teethInContact(d, angle);
      dots.forEach((s, i) => {
        s.visible = i < xs.length;
        if (s.visible) s.position.set(xs[i], A - Math.sqrt(r2 * r2 - xs[i] * xs[i]), 0);
      });
      return { contacts: xs.length };
    },
    dispose() {
      disposables.forEach((x) => x.dispose());
      root.removeFromParent();
    },
  };
}

export function createCloseUp(d: WormDrive): CloseUpDef {
  const P = d.pair;
  const zone = contactZone(d);
  return {
    title: L('Зацепването: плъзгане, не търкаляне', 'The mesh: sliding, not rolling'),
    intro: L(
      `Червякът и колелото не се търкалят едно по друго като две зъбни колела. В полюса нарезката минава напряко с v₁ (по въртенето на червяка), а зъбът на колелото – с v₂ (по въртенето на колелото), под прав ъгъл. Затова фланците се плъзгат с v_s = v₁ / cos γ – почти цялата скорост на червяка. Това плъзгане прави загубите, топлината и износването на бронза, но и масления клин, който носи товара. Стрелките са триъгълникът на скоростите, зелените точки – зъбите на колелото, които в момента са в контакт в средната равнина (ε = ${nb(zone.ratio, 2)}).`,
      `The worm and the wheel do not roll on each other as two gears do. At the pitch point the thread moves across with v₁ (with the turn of the worm) and the wheel tooth with v₂ (with the turn of the wheel), at right angles. So the flanks slide with v_s = v₁ / cos γ – almost all of the worm’s speed. That sliding makes the losses, the heat and the wear of the bronze, but also the oil wedge that carries the load. The arrows are the velocity triangle, the green dots the wheel teeth in contact right now in the mid-plane (ε = ${ne(zone.ratio, 2)}).`,
    ),
    countLabel: L('Зъби на колелото в контакт (средна равнина)', 'Wheel teeth in contact (mid-plane)'),
    camera: { target: [-10, R1, 30], dir: [0.55, 0.8, 0.75], radius: 140 },
    focusParts: ['worm', 'rim'],
    legend: [
      { color: COLORS.v1, label: L('v₁ – нарезката на червяка', 'v₁ – the thread of the worm') },
      { color: COLORS.v2, label: L('v₂ – зъбът на колелото', 'v₂ – the tooth of the wheel') },
      { color: COLORS.vs, label: L('v_s – скорост на плъзгане', 'v_s – sliding speed') },
      { color: COLORS.contact, label: L('Зъб в контакт', 'Tooth in contact'), dot: true },
    ],
    createOverlay: () => overlay(d),
    facts(inputRpm) {
      const n = Math.max(inputRpm, 1e-6);
      const v1 = (Math.PI * P.d1 * n) / 60000;
      const v2 = v1 * Math.tan(P.gamma);
      const vs = wormSlidingSpeed(P.d1, n, P.gamma);
      const mu = wormFriction(vs);
      return [
        { label: L(`v₁ = π·d₁·n₁ при ${nb(n, 0)} min⁻¹`, `v₁ = π·d₁·n₁ at ${ne(n, 0)} min⁻¹`), value: `${nb(v1, 2)} m/s` },
        { label: L('v₂ = v₁·tg γ', 'v₂ = v₁·tan γ'), value: `${nb(v2, 2)} m/s` },
        { label: L('v_s = v₁ / cos γ', 'v_s = v₁ / cos γ'), value: `${nb(vs, 2)} m/s` },
        { label: L('Триене μ(v_s), ъгъл ρ′', 'Friction μ(v_s), angle ρ′'), value: `${nb(mu, 3)}, ${nb(Math.atan(mu / Math.cos(P.alphaN)) * deg, 2)}°` },
        { label: L('Ъгъл на подема γ', 'Lead angle γ'), value: `${nb(P.gamma * deg, 2)}°` },
        { label: L('Коефициент на застъпване ε', 'Contact ratio ε'), value: nb(zone.ratio, 2) },
        { label: L('Дължина на контакта по делителната права', 'Contact length on the pitch line'), value: `${nb(zone.x1 - zone.x0, 1)} mm` },
        { label: L('Мощност, изгубена в плъзгането', 'Power lost in the sliding'), value: `${nb(d.cfg.power * 1000 * (1 - d.mesh.eta), 0)} W` },
      ];
    },
  };
}
