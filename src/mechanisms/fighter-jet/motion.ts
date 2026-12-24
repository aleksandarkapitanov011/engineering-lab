/** The jet's motions. So far: taxiing, with the wheels rolling. */
import type { MotionDef } from '../../core/types';
import { R_MAIN, R_NOSE } from './params';

const L = (bg: string, en: string) => ({ bg, en });

/** Speed on the way to the runway, km/h. */
export const TAXI = 20;
/** Whole turns of both kinds of wheels in one run (22 × 402 mm ≈ 29 × 305 mm), so that the loop does not jump. */
export const TURNS = { main: 22, nose: 29 };
const DURATION = (TURNS.main * 2 * Math.PI * R_MAIN) / 1000 / (TAXI / 3.6);

/** Angle of a wheel (rad) at time t. */
export const wheelTurn = (kind: keyof typeof TURNS, t: number): number => (t / DURATION) * TURNS[kind] * 2 * Math.PI;

export const motions: MotionDef[] = [
  {
    id: 'taxi',
    label: L('Рулиране', 'Taxiing'),
    caption: L(
      `Самолетът отива към пистата с около ${TAXI} km/h. Колелата не са задвижвани: бута го тягата на двигателите. Предните колела са по-малки (${R_NOSE} mm радиус срещу ${R_MAIN} mm) и се въртят по-бързо`,
      `The jet goes to the runway at about ${TAXI} km/h. Nothing drives the wheels: the thrust of the engines pushes it. The nose wheels are smaller (radius ${R_NOSE} mm against ${R_MAIN} mm) and turn faster`,
    ),
    duration: DURATION,
    rigs: [],
    pose(t, _rig, part) {
      for (const [id, kind] of [['wheelR', 'main'], ['wheelL', 'main'], ['noseWheels', 'nose']] as const) {
        const axle = part(id)?.getObjectByName('axle');
        if (axle) axle.rotation.z = -wheelTurn(kind, t);
      }
    },
  },
];
