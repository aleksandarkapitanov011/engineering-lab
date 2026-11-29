/**
 * Animated 3D figures of the bevel gear pair theory pages: the real model (MechanismScene) turning at the
 * true ratio, plus teaching objects – pitch cones with their common apex, back cones, force arrows, shims.
 */
import * as THREE from 'three';
import type { IllustrationHandle, LText } from '../../core/types';
import { lt } from '../../i18n';
import { solveSpeeds } from '../../core/kinematics';
import { MechanismScene } from '../../three/mechanismScene';
import { figure3d, overlayArrow, type Fig3DContext } from '../../ui/illus3d';
import { svg } from '../../ui/illus';
import { bevelGearPair } from './index';
import { AXIS_Y, B, DELTA1, DELTA2, RE, S1_BRG_B, Z1, Z2 } from './params';

const INK = 'var(--nb-ink)';
const RED = 'var(--nb-red)';
const PENCIL = 'var(--nb-pencil)';
const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const deg = (r: number): string => ((r * 180) / Math.PI).toFixed(1);
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Visual input speed of the figures (min⁻¹): slow enough to follow the teeth. */
const RPM = 14;
const APEX = V(0, AXIS_Y, 0);

/** The model (without `hide` parts), turning with RPM. */
function model(c: Fig3DContext, hide: string[] = [], arrows = false): MechanismScene {
  const s = new MechanismScene(bevelGearPair);
  for (const id of hide) {
    const p = s.parts.get(id);
    if (p) p.wrapper.visible = false;
  }
  s.setArrows(arrows, solveSpeeds(bevelGearPair.kinematics, RPM));
  s.update(0);
  c.scene.add(s.root);
  return s;
}

function turn(s: MechanismScene, dt: number): void {
  s.advance(dt, RPM, 1);
  s.update(dt);
}

/** Camera gently swinging around the vertical axis. */
function swing(c: Fig3DContext, t: number, target: THREE.Vector3, dir: THREE.Vector3, radius: number, amp = 0.22): void {
  const d = dir.clone().applyAxisAngle(V(0, 1, 0), amp * Math.sin(t * 0.35));
  c.view(target, d, radius);
}

const say = (c: Fig3DContext, at: THREE.Vector3 | (() => THREE.Vector3), t: LText, o: Parameters<Fig3DContext['pin']>[2] = {}): SVGTextElement =>
  c.pin(at, lt(t), { color: INK, size: 17, ...o });

/** A translucent cone with its apex at APEX, axis along `axis` (unit), half-angle delta, height h. */
function cone(axis: THREE.Vector3, delta: number, h: number, color: string, opacity = 0.22): THREE.Mesh {
  const g = new THREE.ConeGeometry(h * Math.tan(delta), h, 64, 1, true);
  g.translate(0, -h / 2, 0); // apex at the origin, base towards −y
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6, metalness: 0 }),
  );
  m.quaternion.setFromUnitVectors(V(0, -1, 0), axis);
  m.position.copy(APEX);
  m.renderOrder = 5;
  return m;
}

/** A thin straight line (cylinder) between two points. */
function rod(a: THREE.Vector3, b: THREE.Vector3, color: string, r = 0.35): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  m.renderOrder = 30;
  return m;
}

const AX1 = V(-1, 0, 0);
const AX2 = V(0, 0, 1);
/** Pitch generator in the plane of the axes, from the apex to the heel. */
const GEN = V(-Math.cos(DELTA1), 0, Math.sin(DELTA1));

/** Fig. 1 – the pair inside its translucent pitch cones, which meet at the common apex. */
export function conesFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = model(c, ['base', 'brg1A', 'brg2B']);
    const k = 1.25;
    c.scene.add(cone(AX1, DELTA1, RE * Math.cos(DELTA1) * k, '#3c78c8'), cone(AX2, DELTA2, RE * Math.cos(DELTA2) * k, '#e0782f'));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 16), new THREE.MeshStandardMaterial({ color: '#d23b2c', emissive: '#6b140c', roughness: 0.4 }));
    dot.position.copy(APEX);
    c.scene.add(dot);
    say(c, APEX, L('общ връх', 'common apex'), { color: RED, dx: 14, dy: -10, size: 19, anchor: 'start' });
    say(c, V(-58, AXIS_Y + 26, -6), L(`δ₁ ≈ ${deg(DELTA1)}°`, `δ₁ ≈ ${deg(DELTA1)}°`), { size: 19, color: '#2f63a8' });
    say(c, V(34, AXIS_Y + 34, 26), L(`δ₂ ≈ ${deg(DELTA2)}°`, `δ₂ ≈ ${deg(DELTA2)}°`), { size: 19, color: '#b35a1c' });
    const sigma = svg('text', { x: 300, y: 42, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: RED, class: 'illus3d-label' }, c.overlay);
    sigma.textContent = 'Σ = 90°';
    // From the apex side, where neither shaft is in the way.
    const target = V(-20, AXIS_Y + 4, 16);
    const dir = V(0.85, 0.8, -0.75);
    return (t, dt) => {
      turn(s, dt);
      swing(c, t, target, dir, 74, 0.25);
    };
  });
}

/** Fig. 2 – the teeth shrink towards the apex: heel, toe and the face width b along the cone. */
export function teethFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = model(c, ['base', 'brg1A', 'brg1B', 'brg2A', 'brg2B', 'shaft2', 'key2']);
    const heel = APEX.clone().addScaledVector(GEN, RE);
    const toe = APEX.clone().addScaledVector(GEN, RE - B);
    const up = V(0, 1, 0);
    // Pitch generator up to the apex (dashed by short rods) and the face width b along it.
    for (let i = 0; i < 9; i++) c.scene.add(rod(APEX.clone().addScaledVector(GEN, (i * (RE - B)) / 9), APEX.clone().addScaledVector(GEN, ((i + 0.5) * (RE - B)) / 9), '#8a8f96', 0.25));
    const off = up.clone().multiplyScalar(-14);
    c.scene.add(rod(toe.clone().add(off), heel.clone().add(off), '#d23b2c', 0.45));
    say(c, heel.clone().add(V(0, 8, 6)), L('широк край (външен)', 'heel (outer end)'), { color: RED, size: 16, anchor: 'start', dx: 8 });
    say(c, toe.clone().add(V(0, 8, -2)), L('тесен край', 'toe'), { color: PENCIL, size: 16, anchor: 'end', dx: -8 });
    say(c, toe.clone().lerp(heel, 0.5).add(off), L(`b = ${B} mm`, `b = ${B} mm`), { color: RED, size: 17, dy: 18 });
    say(c, APEX, L('към върха', 'to the apex'), { color: PENCIL, size: 15, dx: 10, dy: -8, anchor: 'start' });
    const target = V(-32, AXIS_Y + 2, 14);
    const dir = V(0.55, 0.9, -0.95);
    return (t, dt) => {
      turn(s, dt);
      swing(c, t, target, dir, 50, 0.2);
    };
  });
}

/** Fig. 3 – Tredgold: at the heel each gear works like a spur gear on its back cone (rᵥ = Rₑ·tg δ). */
export function tredgoldFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = model(c, ['base', 'brg1A', 'brg1B', 'brg2A', 'brg2B']);
    const heel = APEX.clone().addScaledVector(GEN, RE);
    const back = V(Math.sin(DELTA1), 0, Math.cos(DELTA1)); // perpendicular to the generator, towards the gear axis
    const c1 = heel.clone().addScaledVector(back, -RE * Math.tan(DELTA1)); // on the pinion axis
    const c2 = heel.clone().addScaledVector(back, RE * Math.tan(DELTA2)); // on the gear axis
    c.scene.add(rod(APEX, heel, '#8a8f96', 0.3));
    c.scene.add(rod(c1, heel, '#3c78c8', 0.45), rod(heel, c2, '#e0782f', 0.45));
    // The back cone of the pinion seen in this plane: from its centre on the axis to the heel.
    say(c, c1, L(`rᵥ₁ = Rₑ·tg δ₁ ≈ ${(RE * Math.tan(DELTA1)).toFixed(1)}`, `rᵥ₁ = Rₑ·tan δ₁ ≈ ${(RE * Math.tan(DELTA1)).toFixed(1)}`), {
      color: '#2f63a8',
      size: 15,
      dy: 18,
      anchor: 'middle',
    });
    say(c, c2.clone().lerp(heel, 0.75), L(`rᵥ₂ ≈ ${(RE * Math.tan(DELTA2)).toFixed(0)}`, `rᵥ₂ ≈ ${(RE * Math.tan(DELTA2)).toFixed(0)}`), {
      color: '#b35a1c',
      size: 15,
      dx: 12,
      anchor: 'start',
    });
    say(c, heel, L('P', 'P'), { color: RED, size: 18, dx: -12, dy: -6 });
    say(c, APEX.clone().lerp(heel, 0.45), L('Rₑ', 'Rₑ'), { color: PENCIL, size: 16, dy: -8 });
    // From above: the plane of the axes holds the pitch generator and the back cones.
    const target = V(-30, AXIS_Y, 36);
    const dir = V(0.15, 1, 0.35);
    return (t, dt) => {
      turn(s, dt);
      swing(c, t, target, dir, 66, 0.12);
    };
  });
}

/** Fig. 4 – the forces at the mean point: the gears push each other apart along their axes. */
export function forcesFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = model(c, ['base'], true);
    const a1 = overlayArrow(c.overlay, '#3c78c8', 'fa1');
    const a2 = overlayArrow(c.overlay, '#e0782f', 'fa2');
    const p1a = V(-40, AXIS_Y + 28, 0);
    const p1b = V(-92, AXIS_Y + 28, 0);
    const p2a = V(0, AXIS_Y + 56, 30);
    const p2b = V(0, AXIS_Y + 56, 82);
    say(c, p1b, L('Fₐ₁', 'Fₐ₁'), { color: '#2f63a8', size: 19, dx: -12, dy: -6, anchor: 'end' });
    say(c, p2b, L('Fₐ₂', 'Fₐ₂'), { color: '#b35a1c', size: 19, dx: 12, dy: 6, anchor: 'start' });
    say(c, V(-150, AXIS_Y + 16, 0), L('n₁', 'n₁'), { color: RED, size: 19, dx: -10, anchor: 'end' });
    say(c, V(0, AXIS_Y + 16, 150), L('n₂ – под 90°', 'n₂ – at 90°'), { color: RED, size: 17, dx: 14, anchor: 'start' });
    const note = svg('text', { x: 356, y: 30, 'text-anchor': 'end', 'font-size': 17, fill: PENCIL, class: 'illus3d-label' }, c.overlay);
    note.textContent = lt(L('конусите се отблъскват', 'the cones push apart'));
    const target = V(-40, AXIS_Y - 4, 40);
    const dir = V(0.85, 1.05, 0.7);
    return (t, dt) => {
      turn(s, dt);
      swing(c, t, target, dir, 110, 0.16);
      a1(c.project(p1a), c.project(p1b));
      a2(c.project(p2a), c.project(p2b));
    };
  });
}

/** Fig. 5 – mounting: the pinion slides along its axis with the shims, the cone apexes must meet. */
export function mountingFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = model(c, ['base']);
    const dot1 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshStandardMaterial({ color: '#3c78c8', emissive: '#10305a' }));
    const dot2 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshStandardMaterial({ color: '#e0782f', emissive: '#5a2a08' }));
    dot2.position.copy(APEX);
    c.scene.add(dot1, dot2);
    // Shim pack behind bearing B (a thin ring that grows and shrinks with the error).
    const shim = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 1, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#c9963f', metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }));
    shim.rotation.z = Math.PI / 2;
    c.scene.add(shim);
    const label = say(c, () => dot1.position, L('', ''), { color: RED, size: 16, dx: -12, dy: -12, anchor: 'end' });
    say(c, V(-S1_BRG_B - 4, AXIS_Y + 32, 0), L('подложки', 'shims'), { color: '#9a6d10', size: 16, dy: -6 });
    const target = V(-34, AXIS_Y + 2, 16);
    const dir = V(0.7, 0.95, -0.85);
    return (t, dt) => {
      // ±1.5 mm (exaggerated) along the pinion axis, pausing at the correct position.
      const e = 1.5 * Math.sin(t * 0.8) ** 3;
      s.setBodyPose('s1', { origin: [-e, AXIS_Y, 0], axis: [-1, 0, 0], phase: 0 });
      turn(s, dt);
      dot1.position.copy(APEX).add(V(-e, 0, 0));
      shim.position.set(-S1_BRG_B + 9, AXIS_Y, 0);
      shim.scale.set(1, Math.max(0.3, 2.4 + e), 1);
      label.textContent = Math.abs(e) < 0.15 ? lt(L('върховете съвпадат ✓', 'apexes meet ✓')) : e > 0 ? lt(L('твърде навън → към широкия край', 'too far out → contact at the heel')) : lt(L('твърде навътре → към тесния край', 'too deep → contact at the toe'));
      swing(c, t, target, dir, 62, 0.15);
    };
  });
}

export const FIG_NUMBERS = { Z1, Z2 };
