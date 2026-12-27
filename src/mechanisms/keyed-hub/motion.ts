/**
 * The working cycle of the keyed joint, as a motion of the Model tab: the motor starts, the belts pull the
 * overhung pulley down and the shaft bends over the bearing (drawn many times larger), it runs, it stops. A point
 * on the shaft next to the bearing turns through the still bending: red while it is on the stretched upper side,
 * blue on the squeezed lower side – the rotating bending that the fatigue study counts.
 */
import * as THREE from 'three';
import type { LText, MotionDef } from '../../core/types';
import { loadOf } from './forces';
import { D, Z, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stages of one run (s): start, run, stop, rest. */
const T = { start: 2.5, run: 9, stop: 11.5, end: 13 };
/** How much the sag of the pulley is enlarged. */
export const EXAGGERATION = 40;
/** Where the point sits: just outside the pedestal, towards the pulley. */
export const MARK_X = -40;
const MARK = 'work-mark';
const E = 210000;

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Share of the full speed and of the full belt pull at time t. */
export function cycleAt(t: number): { speed: number; load: number } {
  if (t < T.start) return { speed: ease(t / T.start), load: ease(t / T.start) };
  if (t < T.run) return { speed: 1, load: 1 };
  if (t < T.stop) {
    const s = 1 - ease((t - T.run) / (T.stop - T.run));
    return { speed: s, load: s };
  }
  return { speed: 0, load: 0 };
}

export function createMotion(j: KeyJoint): MotionDef {
  const s = loadOf(j, j.cfg.power, 1);
  const zHub = (Z.hub0 + Z.hub1) / 2;
  const a = zHub - Z.bearing;
  const I = (Math.PI * D ** 4) / 64;
  /** Sag of the pulley as a cantilever from the bearing (mm) and the angle the rigid shaft is tilted by to show it. */
  const sag = (s.Fr * a ** 3) / (3 * E * I);
  const tilt = (sag * EXAGGERATION) / a;
  const sigmaMark = (s.Fr * (zHub - MARK_X)) / ((Math.PI * D ** 3) / 32);
  const turnsPerDay = j.cfg.rpm * 60 * 24;
  const colour = new THREE.Color();
  const red = new THREE.Color('#ff5a3c');
  const blue = new THREE.Color('#3c9dff');
  const grey = new THREE.Color('#d8dee4');
  const v = new THREE.Vector3();
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: T.end,
    view: { target: [-28, -4, 0], dir: [0.4, 0.25, 1], radius: 58 },
    rigs: [{ id: 'turning', parts: [], bodies: ['shaft', 'hub'] }],
    rates: (t) => {
      const c = cycleAt(t);
      return { shaft: c.speed, hub: c.speed };
    },
    pose(t, rig, part) {
      const shaft = part('shaft');
      let mark = shaft?.getObjectByName(MARK) as THREE.Mesh | undefined;
      const turning = rig('turning');
      if (t === 0) {
        mark?.removeFromParent();
        mark?.geometry.dispose();
        (mark?.material as THREE.Material | undefined)?.dispose();
        turning?.rotation.set(0, 0, 0);
        turning?.position.set(0, 0, 0);
        return;
      }
      const c = cycleAt(t);
      if (turning) {
        // Tilted about the bearing (a rotation about z through it), the pulley end going down.
        const ang = -tilt * c.load;
        turning.rotation.set(0, 0, ang);
        turning.position.set(Z.bearing * (1 - Math.cos(ang)), -Z.bearing * Math.sin(ang), 0);
      }
      if (shaft && !mark) {
        mark = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 14), new THREE.MeshBasicMaterial({ color: grey }));
        mark.name = MARK;
        shaft.add(mark);
        shaft.updateWorldMatrix(true, false);
        mark.position.copy(shaft.worldToLocal(v.set(MARK_X, D / 2 + 0.6, 0)));
      }
      if (mark && turning?.parent) {
        mark.getWorldPosition(v);
        turning.parent.worldToLocal(v);
        // Upper side stretched (the overhang bends down), lower side squeezed.
        const side = THREE.MathUtils.clamp(v.y / (D / 2), -1, 1) * c.load;
        colour.copy(grey).lerp(side >= 0 ? red : blue, Math.abs(side));
        (mark.material as THREE.MeshBasicMaterial).color.copy(colour);
      }
    },
    captionAt(t) {
      if (t < T.start)
        return L(
          `Пуск: ремъците опъват и дърпат шайбата надолу с Fr = ${nb(s.Fr / 1000, 1)} kN. Валът се огъва над лагера (провисването е ${nb(sag * 1000, 0)} µm, тук ×${EXAGGERATION}).`,
          `Start: the belts tighten and pull the pulley down with Fr = ${(s.Fr / 1000).toFixed(1)} kN. The shaft bends over the bearing (the sag is ${(sag * 1000).toFixed(0)} µm, here ×${EXAGGERATION}).`,
        );
      if (t < T.run)
        return L(
          `Огъването стои, валът се върти през него: точката до лагера е ту опъната (червено), ту натисната (синьо) – ±${nb(sigmaMark, 0)} MPa, ${nb(turnsPerDay / 1e6, 2)} милиона пъти на денонощие.`,
          `The bending stands still, the shaft turns through it: the point next to the bearing is stretched (red), then squeezed (blue) – ±${sigmaMark.toFixed(0)} MPa, ${(turnsPerDay / 1e6).toFixed(2)} million times a day.`,
        );
      if (t < T.stop) return L('Спиране: ремъците се отпускат и валът се изправя.', 'Stopping: the belts slacken and the shaft straightens.');
      return L('В покой валът не носи нищо – умората брои само оборотите под товар.', 'At rest the shaft carries nothing – fatigue counts only the turns under load.');
    },
  };
}
