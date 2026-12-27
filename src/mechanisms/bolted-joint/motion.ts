/**
 * The working cycle of the bolted joint, as a motion of the Model tab: the nut is tightened (it turns only a few
 * degrees more after it touches, and that stretches the bolt), the working load FA comes and goes – past 28 kN the
 * plates part – the nut is loosened, run off and run on again. The stretch and the gap are drawn ×100.
 */
import type { LText, MotionDef } from '../../core/types';
import type { Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (v: number): string => nb(v / 1000, 1);
const kNe = (v: number): string => (v / 1000).toFixed(1);

/** How much the stretch of the bolt and the gap between the plates are enlarged. */
export const EXAGGERATION = 100;
/** Stages of one run (s): tighten, hold, FA on and off, hold, loosen, run off, run on. */
const T = { tight: 1.5, hold: 2.5, load: 8.5, hold2: 9.5, loose: 10.5, off: 13, on: 16 };
/** How far the nut runs off (mm). */
const RUN = 9;

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The state of the joint at time t of the cycle: nut angle (rad) and lift (mm), FA (N), stretch and gap (mm, true size). */
export function cycleAt(j: Joint, t: number) {
  const P = j.g.bolt.pitch;
  const dB = j.preload / j.cBolt;
  /** The nut turns this much after it touches: the stretch of the bolt and the squeeze of the plates, one pitch a turn. */
  const theta = (2 * Math.PI * (j.preload / j.cBolt + j.preload / j.cPlates)) / P;
  /** Well past the parting of the plates, still below the yield of the bolt. */
  const FApeak = Math.min(0.95 * j.strength.Re * j.As, 1.23 * (j.preload / (1 - j.phi)));
  let tight = 0;
  let lift = 0;
  let FA = 0;
  if (t < T.tight) tight = ease(t / T.tight);
  else if (t < T.hold2) {
    tight = 1;
    if (t >= T.hold && t < T.load) FA = FApeak * Math.sin((Math.PI * (t - T.hold)) / (T.load - T.hold)) ** 2;
  } else if (t < T.loose) tight = 1 - ease((t - T.hold2) / (T.loose - T.hold2));
  else if (t < T.off) lift = -RUN * ease((t - T.loose) / (T.off - T.loose));
  else lift = -RUN * (1 - ease((t - T.off) / (T.on - T.off)));
  const Fv = j.preload * tight;
  const FS = Math.max(Fv + j.phi * FA, FA);
  const stretch = FS / j.cBolt;
  const gap = Math.max(0, (FS - j.preload) / j.cBolt - j.preload / j.cPlates);
  return { angle: theta * tight + (2 * Math.PI * lift) / P, lift, FA, Fv, FS, FK: Math.max(0, Fv - (1 - j.phi) * FA), stretch, gap, theta, dB, FApeak };
}

export function createMotion(j: Joint): MotionDef {
  const { y } = j.g;
  const anchor = y.headUnder;
  const length = anchor - y.tip;
  const c0 = cycleAt(j, 0);
  const deg = (c0.theta * 180) / Math.PI;
  const open = j.preload / (1 - j.phi);
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: T.on,
    rigs: [
      { id: 'nut', parts: [], bodies: ['nut'] },
      { id: 'bolt', parts: ['bolt'] },
      { id: 'lower', parts: ['plateBottom', 'washerBottom'] },
    ],
    rates: () => ({ nut: 0 }),
    pose(t, rig) {
      const c = cycleAt(j, t);
      const gap = c.gap * EXAGGERATION;
      const nut = rig('nut');
      if (nut) {
        nut.rotation.set(0, c.angle, 0);
        nut.position.set(0, c.lift - gap, 0);
      }
      const bolt = rig('bolt');
      if (bolt) {
        // The bolt stretches below its head: scaled along its axis about the underside of the head.
        const k = 1 + (c.stretch * EXAGGERATION) / length;
        bolt.scale.set(1, k, 1);
        bolt.position.set(0, anchor * (1 - k), 0);
      }
      rig('lower')?.position.set(0, -gap, 0);
    },
    captionAt(t) {
      const c = cycleAt(j, t);
      if (t < T.tight)
        return L(
          `Затягане с ${nb(j.cfg.torque, 1)} N·m: след допира гайката се завърта още само ${nb(deg, 1)}°, а болтът се удължава с ${nb(c0.dB * 1000, 0)} µm (тук ×${EXAGGERATION}).`,
          `Tightening at ${j.cfg.torque.toFixed(1)} N·m: after it touches, the nut turns only ${deg.toFixed(1)}° more, and the bolt stretches by ${(c0.dB * 1000).toFixed(0)} µm (here ×${EXAGGERATION}).`,
        );
      if (t < T.hold)
        return L(
          `Болтът е опънат като пружина с FV = ${kN(j.preload)} kN – със същата сила той притиска плочите.`,
          `The bolt is stretched like a spring with FV = ${kNe(j.preload)} kN – with the same force it presses the plates together.`,
        );
      if (t < T.load)
        return c.FK > 0
          ? L(
              `Работна сила FA = ${kN(c.FA)} kN: болтът поема само ${kN(c.FS - j.preload)} kN от нея, плочите още се притискат с ${kN(c.FK)} kN.`,
              `Working load FA = ${kNe(c.FA)} kN: the bolt takes only ${kNe(c.FS - j.preload)} kN of it, the plates still press with ${kNe(c.FK)} kN.`,
            )
          : L(
              `FA = ${kN(c.FA)} kN – над ${kN(open)} kN плочите се разделят и болтът носи цялата сила.`,
              `FA = ${kNe(c.FA)} kN – past ${kNe(open)} kN the plates part and the bolt carries the whole load.`,
            );
      if (t < T.hold2) return L('Товарът падна: болтът и плочите се връщат точно там, където бяха.', 'The load is off: the bolt and the plates go back exactly where they were.');
      if (t < T.off) return L('Разхлабване: болтът се свива обратно, гайката се развива – връзката е разглобяема.', 'Loosening: the bolt springs back, the nut runs off – the joint comes apart.');
      return L(
        `Гайката се навива отново: една обиколка я придвижва с една стъпка P = ${nb(j.g.bolt.pitch, 2)} mm.`,
        `The nut runs on again: one turn moves it by one pitch P = ${j.g.bolt.pitch.toFixed(2)} mm.`,
      );
    },
  };
}

