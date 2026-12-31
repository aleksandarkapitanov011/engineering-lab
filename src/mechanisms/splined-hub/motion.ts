/**
 * Shifting, as a motion of the Model tab: the joint runs in mesh, the shaft stops, the fork slides the gear 40 mm
 * along the spline to neutral, the shaft runs again while the output shaft stands, stops, and the fork slides the
 * gear back into mesh before the drive starts again.
 *
 * In neutral the sliding gear turns on while its mate stands, so when it comes back its teeth would land on the
 * mate's teeth: like a real gear, whose chamfered teeth butt and turn it a little until they find the gaps, it
 * turns by less than half a pitch on its way in (a turn of the gear inside its body, `rotation.z`). It is put back
 * when the motion stops, when the bodies return to their kinematic angles.
 */
import * as THREE from 'three';
import type { LText, MotionDef } from '../../core/types';
import { GEAR1, GEAR2, TRAVEL, type SplineJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stages of one run (s): in mesh, stopping, out, neutral running, stopping, back in, starting, running. */
export const STAGES = { run: 2.5, stop: 3.3, out: 4.8, spin: 5.4, spun: 7.4, still: 8.1, back: 9.6, start: 10.4, end: 13 };
const S = STAGES;

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const ramp = (t: number, t0: number, t1: number): number => ease((t - t0) / (t1 - t0));

/** The share of the full speed of the input shaft, how far the gear is out (0 in mesh … 1 neutral) and if the output turns. */
export function shiftAt(t: number): { speed: number; out: number; meshed: boolean } {
  let speed: number;
  if (t < S.run) speed = 1;
  else if (t < S.stop) speed = 1 - ramp(t, S.run, S.stop);
  else if (t < S.out) speed = 0;
  else if (t < S.spin) speed = ramp(t, S.out, S.spin);
  else if (t < S.spun) speed = 1;
  else if (t < S.still) speed = 1 - ramp(t, S.spun, S.still);
  else if (t < S.back) speed = 0;
  else if (t < S.start) speed = ramp(t, S.back, S.start);
  else speed = 1;
  const out = t < S.stop ? 0 : t < S.out ? ramp(t, S.stop, S.out) : t < S.still ? 1 : t < S.back ? 1 - ramp(t, S.still, S.back) : 0;
  return { speed, out, meshed: out < 0.5 };
}

const Y = new THREE.Vector3();
const Q = new THREE.Quaternion();
/** The turn of a body about the shaft axis (world x) from the frame its part hangs in. */
function turnOf(o: THREE.Object3D): number {
  o.updateWorldMatrix(true, false);
  Y.set(0, 1, 0).applyQuaternion(o.getWorldQuaternion(Q));
  return Math.atan2(Y.z, Y.y);
}
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export function createMotion(j: SplineJoint): MotionDef {
  /** The turn of the gear inside its body that puts its teeth in the mate's gaps; eased from `from` while it comes in. */
  let delta = 0;
  let from = 0;
  let coming = false;
  return {
    id: 'shift',
    label: L('Превключване', 'Shifting'),
    icon: 'cycle',
    duration: S.end,
    view: { target: [55, 20, -55], dir: [0.55, 0.55, 1], radius: 150 },
    rigs: [],
    rates: (t) => {
      const c = shiftAt(t);
      return { shaft: c.speed, hub: c.speed, out: c.meshed ? c.speed : 0 };
    },
    pose(t, _rig, part) {
      const gear = part('gear');
      const fork = part('fork');
      const mate = part('gear2');
      if (!gear || !fork) return;
      if (t === 0) {
        gear.position.z = 0;
        gear.rotation.z = 0;
        fork.position.x = 0;
        delta = 0;
        coming = false;
        return;
      }
      const c = shiftAt(t);
      gear.position.z = c.out * TRAVEL;
      fork.position.x = c.out * TRAVEL;
      // The turn that lines the teeth up with the mate's gaps now: z1·(θ1 + δ) + z2·θ2 = 0 (mod 2π).
      if (mate?.parent && gear.parent) {
        const r = wrap(GEAR1.z * (turnOf(gear.parent) + delta) + GEAR2.z * turnOf(mate.parent));
        const aligned = delta - r / GEAR1.z;
        const back = t >= S.still && t < S.back;
        if (back && !coming) {
          coming = true;
          from = delta;
        }
        if (!back) coming = false;
        if (back) delta = from + (aligned - from) * ramp(t, S.still, S.still + 0.6 * (S.back - S.still));
        else if (c.meshed) delta = aligned;
      }
      gear.rotation.z = delta;
    },
    captionAt(t) {
      if (t < S.run)
        return L(
          `В зацепване: шлиците предават ${nb(j.T, 0)} N·m на колелото, то върти насрещното – изходящият вал се върти с ${nb(j.n2, 0)} min⁻¹.`,
          `In mesh: the spline passes ${j.T.toFixed(0)} N·m to the gear, it turns its mate – the output shaft turns at ${j.n2.toFixed(0)} min⁻¹.`,
        );
      if (t < S.stop)
        return L(
          `Съединителят на двигателя се изключва и валът спира. Под товар фланговете са притиснати с ${nb(j.Fm / 1000, 1)} kN – вилката би бутала с ${nb(j.shiftForce / 1000, 1)} kN и би ги надрала.`,
          `The motor's clutch is let out and the shaft stops. Under load the flanks are pressed together with ${(j.Fm / 1000).toFixed(1)} kN – the fork would push with ${(j.shiftForce / 1000).toFixed(1)} kN and gall them.`,
        );
      if (t < S.out)
        return L(
          `Вилката плъзга колелото ${TRAVEL} mm по шлиците – на спрял вал стигат няколко нютона. Сачмата на фиксатора изскача от първия жлеб на щангата и пада във втория.`,
          `The fork slides the gear ${TRAVEL} mm along the spline – with the shaft stopped a few newtons do. The detent ball leaves the first notch of the rail and drops into the second.`,
        );
      if (t < S.still)
        return L(
          'Неутрално: валът се върти и колелото с него, но зъбите му са встрани от насрещното – изходящият вал стои. Шлиците не предават нищо.',
          'Neutral: the shaft turns and the gear with it, but its teeth are beside the mate – the output shaft stands. The spline passes nothing.',
        );
      if (t < S.back)
        return L(
          'Валът спира и вилката връща колелото. Зъбите му стъпват върху зъбите на насрещното – фаските им ги завъртат с части от стъпката, докато намерят междините.',
          'The shaft stops and the fork brings the gear back. Its teeth land on the mate’s teeth – their chamfers turn it by a fraction of a pitch until they find the gaps.',
        );
      if (t < S.start) return L('Колелото е в зацепване и фиксаторът го държи. Двигателят тръгва.', 'The gear is in mesh and the detent holds it. The motor starts.');
      return L(
        `Отново в работа: ${nb(j.p, 1)} MPa по фланговете при ${nb(j.pAllow, 0)} MPa допустими за превключване на спряло – ${nb(j.S, 2)} пъти резерв.`,
        `Running again: ${j.p.toFixed(1)} MPa on the flanks against ${j.pAllow.toFixed(0)} MPa allowed for shifting stopped – ${j.S.toFixed(2)} times over.`,
      );
    },
  };
}
