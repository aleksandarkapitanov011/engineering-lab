/**
 * Close-up of the air pockets: the space between two lobes and the bore, coloured by where it stands – open to the
 * inlet, shut off from both sides, open to the outlet. The pockets turn with the rotors round the outside; between the
 * rotors the lobes of the other one fill them. World frame as in params.ts.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { lobeProfile } from '../../core/engineering';
import type { Pt } from '../../core/involute';
import { helicalGear } from '../helical-bevel/geometry';
import { CASE, CLOSED_HALF, POCKET_L, pocketPhase, pocketState, ROTOR, X_DRIVE, type Blower, type PocketState } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = (rad: number): number => (rad * 180) / Math.PI;

export const COLORS: Record<PocketState, string> = { inlet: '#3f9cff', closed: '#ffc53a', outlet: '#ff5a3c' };

/** Section of the pocket after the lobe on +x: the rotor's own flanks, closed by the bore. */
export function pocketOutline(perArch = 16): Pt[] {
  const p = lobeProfile({ ...ROTOR, relief: -0.3 }, perArch).slice(perArch / 2, perArch / 2 + 2 * perArch + 1);
  const span = (2 * Math.PI) / ROTOR.lobes;
  const n = 24;
  const arc = Array.from({ length: n + 1 }, (_, i): Pt => [(CASE.bore + 0.25) * Math.cos(span * (1 - i / n)), (CASE.bore + 0.25) * Math.sin(span * (1 - i / n))]);
  return [...p, ...arc];
}

function overlay(): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const pockets = [true, false].flatMap((drive) => {
    const s = drive ? 1 : -1;
    const geo = helicalGear(pocketOutline(), ROTOR.L, (s * ROTOR.twist) / ROTOR.L, [], 20);
    disposables.push(geo);
    return Array.from({ length: ROTOR.lobes }, (_, k) => {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
      disposables.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.x = s * X_DRIVE;
      mesh.renderOrder = 30;
      root.add(mesh);
      return { drive, k, s, mat, mesh };
    });
  });
  return {
    object: root,
    update(angle) {
      let closed = 0;
      for (const { drive, k, s, mat, mesh } of pockets) {
        mesh.rotation.z = -s * angle + (2 * Math.PI * k) / ROTOR.lobes;
        const phase = pocketPhase(drive, k, angle);
        const state = pocketState(phase);
        if (state === 'closed') closed++;
        mat.color.set(COLORS[state]);
        // Between the rotors the pocket is filled by a lobe of the other one: it fades away there.
        mat.opacity = 0.62 * Math.min(1, Math.max(0, (2.5 - Math.abs(phase)) / 0.7));
        mesh.visible = mat.opacity > 0.01;
      }
      return { contacts: closed };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createCloseUp(b: Blower): CloseUpDef {
  return {
    title: L('Въздушните джобове', 'The air pockets'),
    button: L('Въздух', 'Air'),
    intro: L(
      'Въздухът не минава между роторите. Всеки джоб между две гърбици се пълни отгоре, минава по външната стена и се изпразва отдолу. По пътя обемът му не се променя: компресорът само мести въздух, а налягането се вдига чак в колектора.',
      'The air does not pass between the rotors. Each pocket between two lobes fills at the top, goes round along the outer wall and empties below. Its volume does not change on the way: the supercharger only moves air, and the pressure rises in the manifold.',
    ),
    countLabel: L('Затворени от двете страни джобове', 'Pockets shut on both sides'),
    camera: { target: [0, -5, 0], dir: [0.35, 0.3, 1], radius: 135 },
    focusParts: ['rotorDrive', 'rotorDriven'],
    legend: [
      { color: COLORS.inlet, label: L('Пълни се от входа', 'Filling from the inlet') },
      { color: COLORS.closed, label: L('Затворен между гърбиците и стената', 'Shut between the lobes and the wall') },
      { color: COLORS.outlet, label: L('Отворен към колектора', 'Open to the manifold') },
    ],
    createOverlay: overlay,
    facts(rpm) {
      const hz = (2 * ROTOR.lobes * rpm) / 60;
      return [
        { label: L('Джобове за един оборот', 'Pockets in one turn'), value: `2 × ${ROTOR.lobes} = ${2 * ROTOR.lobes}` },
        { label: L('Въздух в един джоб', 'Air in one pocket'), value: `${nb(POCKET_L, 2)} l` },
        { label: L('За един оборот на роторите', 'In one turn of the rotors'), value: `${nb(6 * POCKET_L, 2)} l` },
        { label: L('Затворен ъгъл на джоб', 'Angle a pocket stays shut'), value: `${nb(deg(2 * CLOSED_HALF), 0)}°` },
        { label: L('Хлабина между роторите', 'Gap between the rotors'), value: `${nb(b.cfg.gap, 2)} mm` },
        { label: L(`Изпразвания при ${nb(rpm)} min⁻¹`, `Pockets emptied at ${nb(rpm)} min⁻¹`), value: `${nb(hz)} /s` },
      ];
    },
  };
}
