/**
 * A jam, as a motion of the Model tab: the joint runs, the driven machine suddenly stops, the torque climbs past what
 * the loosest pair holds and the gear stands still while the shaft turns on inside it, until the overload trip
 * stops the motor. A line is drawn across the end of the shaft and the face of the hub: running they turn as one,
 * slipping they part – and the edge of the bore glows with the heat of the rubbing seat.
 */
import * as THREE from 'three';
import type { LText, MotionDef } from '../../core/types';
import { D, HUB_L, Z, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stages of one run (s): running, the gear stopping, slipping, the motor running down, at rest. */
const T = { run: 2.5, jam: 2.9, slip: 5.2, stop: 6.6, end: 9 };
/** Friction while sliding, as a share of the friction at rest (estimated). */
export const KINETIC = 0.8;
const SHAFT_MARK = 'jam-shaft-mark';
const GEAR_MARK = 'jam-gear-mark';
const GLOW = 'jam-glow';
/** Inner end of the line on the shaft: clear of the plug. */
const OIL_R = 6.5;

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Share of the full speed of the shaft and how far the gear has stopped (0 turning with it, 1 standing) at t. */
export function jamAt(t: number): { speed: number; stall: number } {
  if (t < T.run) return { speed: 1, stall: 0 };
  if (t < T.jam) return { speed: 1, stall: ease((t - T.run) / (T.jam - T.run)) };
  if (t < T.slip) return { speed: 1, stall: 1 };
  if (t < T.stop) return { speed: 1 - ease((t - T.slip) / (T.stop - T.slip)), stall: 1 };
  return { speed: 0, stall: 1 };
}

/** A thin radial bar along local +y from r0 to r1, lying in the plane z. */
function bar(r0: number, r1: number, z: number, color: string): THREE.Mesh {
  const g = new THREE.BoxGeometry(2.4, r1 - r0, 0.6).translate(0, (r0 + r1) / 2, z);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color }));
}

function drop(o: THREE.Object3D | undefined): void {
  if (!o) return;
  o.removeFromParent();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose();
  });
}

export function createMotion(j: FitJoint): MotionDef {
  const omega = (j.cfg.rpm * 2 * Math.PI) / 60;
  /** Heat made in the seat while it slips at full speed, kW. */
  const heat = (KINETIC * j.Tslip * omega) / 1000;
  const v = new THREE.Vector3();
  let last = -1;
  return {
    id: 'jam',
    label: L('Заклинване', 'A jam'),
    icon: 'cycle',
    duration: T.end,
    view: { target: [20, 0, 0], dir: [1, 0.3, 0.35], radius: 75 },
    rigs: [],
    rates: (t) => {
      const c = jamAt(t);
      return { shaft: c.speed, hub: c.speed * (1 - c.stall) };
    },
    pose(t, _rig, part) {
      const shaft = part('shaft');
      const gear = part('gear');
      if (t === 0) {
        drop(shaft?.getObjectByName(SHAFT_MARK));
        drop(gear?.getObjectByName(GEAR_MARK));
        drop(gear?.getObjectByName(GLOW));
        last = -1;
        return;
      }
      if (!shaft || !gear) return;
      let sm = shaft.getObjectByName(SHAFT_MARK);
      if (!sm) {
        sm = bar(OIL_R, D / 2 - 1.5, Z.shaftEnd + 0.35, '#ffd23f');
        sm.name = SHAFT_MARK;
        shaft.add(sm);
      }
      let holder = gear.getObjectByName(GEAR_MARK);
      if (!holder) {
        holder = new THREE.Group();
        holder.name = GEAR_MARK;
        holder.add(bar(D / 2 + 1, j.cfg.hubD / 2 - 2, HUB_L / 2 + 0.35, '#ffd23f'));
        gear.add(holder);
      }
      let glow = gear.getObjectByName(GLOW) as THREE.Mesh | undefined;
      if (!glow) {
        glow = new THREE.Mesh(
          new THREE.TorusGeometry(D / 2 + 0.4, 1.1, 10, 96).translate(0, 0, HUB_L / 2 + 0.2),
          new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0, depthWrite: false }),
        );
        glow.name = GLOW;
        gear.add(glow);
      }
      // A new run: draw the line on the hub where the shaft's line is now, so they start as one.
      if (t < last || last < 0) {
        shaft.updateWorldMatrix(true, true);
        gear.updateWorldMatrix(true, false);
        sm.localToWorld(v.set(0, 10, Z.shaftEnd));
        gear.worldToLocal(v);
        holder.rotation.z = Math.atan2(-v.x, v.y);
      }
      last = t;
      const c = jamAt(t);
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.9 * c.stall * c.speed;
    },
    captionAt(t) {
      if (t < T.run)
        return L(
          `В работа: валът и колелото се въртят като едно – жълтата черта минава през тях без прекъсване. Сглобката предава ${nb(j.T, 0)} N·m само с триене.`,
          `Running: the shaft and the gear turn as one – the yellow line runs across both unbroken. The joint passes ${j.T.toFixed(0)} N·m by friction alone.`,
        );
      if (t < T.jam)
        return L(
          `Работната машина се заклинва и спира колелото. Моментът расте за части от секундата и минава ${nb(j.Tslip, 0)} N·m – колкото държи най-хлабавата двойка.`,
          `The driven machine jams and stops the gear. The torque climbs in a fraction of a second past ${j.Tslip.toFixed(0)} N·m – what the loosest pair holds.`,
        );
      if (t < T.slip)
        return L(
          `Седлото се превърта: колелото стои, валът се върти в него и чертата се разкъсва. Триенето при плъзгане (~${nb(KINETIC * j.Tslip, 0)} N·m) прави ${nb(heat, 1)} kW топлина в тънкия слой на седлото – повече от мощността на задвижването.`,
          `The seat slips: the gear stands, the shaft turns inside it and the line is torn apart. The sliding friction (~${(KINETIC * j.Tslip).toFixed(0)} N·m) makes ${heat.toFixed(1)} kW of heat in the thin layer of the seat – more than the power of the drive.`,
        );
      if (t < T.stop) return L('Защитата от претоварване изключва двигателя и валът спира.', 'The overload trip switches the motor off and the shaft stops.');
      return L(
        'Чертата остава разкъсана: колелото е завъртяно на вала. Седлото е надрано – колелото се сваля с масло, валът се шлифова, а причината за заклинването се търси преди пускане.',
        'The line stays torn: the gear has turned on the shaft. The seat is scored – the gear comes off with oil, the shaft is ground, and the cause of the jam is found before starting again.',
      );
    },
  };
}
