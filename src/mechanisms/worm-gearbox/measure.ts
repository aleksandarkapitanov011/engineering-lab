/**
 * Measuring exercise of the worm gearbox: the end play of the worm in its two tapered bearings. The fitter takes the
 * fan cowl off, sets a dial indicator (0.01 mm) on a magnetic stand with its plunger on the end of the worm, and
 * pushes the worm hard one way and then the other (a lever at the fan, the wheel turned a little each way to free
 * the teeth): the needle travel is the play. The play is set with the shims under the bearing cap at the fan end –
 * the 30208 – and is checked again after the cap bolts are tightened.
 *
 * The target is a small play, 0.02–0.05 mm (estimated, as the catalogues advise for a pair of tapered bearings
 * that warm in running): none or a preload, and the bearings run hot as their inner rings, warmer than the cups,
 * grow and close the play – with the pairs back to back, the worm growing longer opens it only a little; too much,
 * and the worm knocks at every reversal and the output has a dead travel.
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { HOUSING, R2, WORM_SHAFT } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);

/** The end play aimed at and its limits, mm. */
export const PLAY = { min: 0.02, max: 0.05 };
export const STEP = 0.01;
/** The shims come in 0.05 and 0.1 mm; a peelable shim of 0.05 mm laminations is used for finer steps. */
const SHIM = 0.05;
/** The end of the worm: the face of the bolt that holds the fan, world x. */
export const END_X = WORM_SHAFT[WORM_SHAFT.length - 1][1] + 11;

/** The dial indicator on its stand: the plunger on the end face of the worm, the dial facing the viewer. */
function indicator(): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  const chrome = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.9, roughness: 0.22 });
  const black = new THREE.MeshStandardMaterial({ color: '#202428', metalness: 0.3, roughness: 0.6 });
  const face = new THREE.MeshStandardMaterial({ color: '#f2f2ee', metalness: 0, roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: '#e03a2f', metalness: 0.2, roughness: 0.4 });
  const green = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [chrome, black, face, red, green];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  // The plunger along −x onto the end face, the stem and the dial body beyond it.
  const plunger = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.6, 1.6, 22, 16).rotateZ(Math.PI / 2)), chrome);
  const tip = new THREE.Mesh(geo(new THREE.SphereGeometry(2.4, 16, 12)), chrome);
  const stem = new THREE.Mesh(geo(new THREE.CylinderGeometry(3.2, 3.2, 14, 20).rotateZ(Math.PI / 2)), chrome);
  const bezel = new THREE.Mesh(geo(new THREE.CylinderGeometry(22, 22, 9, 48).rotateX(Math.PI / 2)), chrome);
  const dial = new THREE.Mesh(geo(new THREE.CylinderGeometry(19.5, 19.5, 0.6, 48).rotateX(Math.PI / 2)), face);
  const needle = new THREE.Mesh(geo(new THREE.BoxGeometry(1, 17, 0.6).translate(0, 7.5, 0)), red);
  const hub = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.8, 1.8, 1.4, 16).rotateX(Math.PI / 2)), black);
  const ticks = new THREE.Group();
  for (let i = 0; i < 50; i++) {
    const t = new THREE.Mesh(geo(new THREE.BoxGeometry(0.5, i % 5 ? 2.2 : 4, 0.3)), black);
    const a = (i / 50) * Math.PI * 2;
    t.position.set(16.5 * Math.sin(a), 16.5 * Math.cos(a), 0);
    t.rotation.z = -a;
    ticks.add(t);
  }
  // The stand: an arm down to the magnetic base on the housing foot.
  const arm = new THREE.Mesh(geo(new THREE.CylinderGeometry(3, 3, 140, 16)), chrome);
  const crossArm = new THREE.Mesh(geo(new THREE.CylinderGeometry(2.5, 2.5, 40, 16).rotateZ(Math.PI / 2)), chrome);
  const base = new THREE.Mesh(geo(new THREE.BoxGeometry(40, 30, 50)), black);
  const head = new THREE.Group();
  const cx = END_X + 11 + 7 + 22; // the dial centre: plunger, stem, then the bezel
  stem.position.set(END_X + 11 + 7, 0, 0);
  bezel.position.set(cx, 0, 0);
  dial.position.set(cx, 0, 4.8);
  ticks.position.set(cx, 0, 5.2);
  needle.position.set(cx, 0, 5.6);
  hub.position.set(cx, 0, 6);
  head.add(stem, bezel, dial, ticks, needle, hub);
  arm.position.set(cx + 34, -70, -14);
  crossArm.position.set(cx + 14, 0, -14);
  base.position.set(cx + 34, HOUSING.footY + 15, -14);
  root.add(plunger, tip, head, arm, crossArm, base);
  root.traverse((o) => ((o as THREE.Mesh).raycast = () => undefined));
  return {
    object: root,
    update(_angles, reading, actual) {
      // The worm is pushed towards +x by the reading: the plunger goes in by as much (shown ×100), the needle turns
      // one revolution per mm.
      const shownTravel = Math.min(reading, actual) * 100;
      tip.position.set(END_X + shownTravel, 0, 0);
      plunger.position.set(END_X + shownTravel + 11, 0, 0);
      needle.rotation.z = -reading * Math.PI * 2;
      const touching = reading >= actual - 1e-6;
      tip.material = touching ? green : chrome;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createMeasure(): MeasureDef {
  const steps = (v: number): number => Math.round(v / STEP);
  const lo = steps(PLAY.min);
  const hi = steps(PLAY.max);
  const verdictOf = (s: number): string => (s < lo ? 'tight' : s > hi ? 'loose' : 'ok');
  const explainOf = (s: number): LText => {
    const play = s * STEP;
    const v = verdictOf(s);
    const shims = Math.max(1, Math.round(Math.abs(0.03 - play) / SHIM));
    const dead = ((play / R2) * 180) / Math.PI;
    if (v === 'ok')
      return L(
        `${n2(play)} mm: в границите ${n2(PLAY.min)}–${n2(PLAY.max)} mm. Лагерите имат място да се разширят, когато вътрешните им пръстени се затоплят, а изходящият вал има само ${n2(dead)}° мъртъв ход от хлабината. Капакът остава така.`,
        `${e2(play)} mm: within ${e2(PLAY.min)}–${e2(PLAY.max)} mm. The bearings have room to grow when their inner rings warm, and the output shaft has only ${e2(dead)}° of dead travel from the play. The cap stays as it is.`,
      );
    if (v === 'tight')
      return L(
        `${n2(play)} mm: ${play === 0 ? 'няма хлабина – лагерите може и да са натегнати' : 'твърде малко'}. При работа вътрешните пръстени се затоплят повече от външните и растат, натягът расте и лагерите прегряват. Под капака при вентилатора се добавя ${shims === 1 ? 'една подложка' : `${shims} подложки`} от ${n2(SHIM)} mm и се мери отново.`,
        `${e2(play)} mm: ${play === 0 ? 'no play – the bearings may even be preloaded' : 'too little'}. Running, the inner rings get warmer than the cups and grow, the preload rises and the bearings overheat. ${shims === 1 ? 'One shim' : `${shims} shims`} of ${e2(SHIM)} mm go under the cap at the fan end, and it is measured again.`,
      );
    return L(
      `${n2(play)} mm: твърде много. При всяка смяна на посоката червякът се премества с хлабината и удря лагера, а изходът се завърта на ${n2(dead)}° без да е задвижен. Изваждат се ${shims === 1 ? 'една подложка' : `${shims} подложки`} от ${n2(SHIM)} mm под капака при вентилатора.`,
      `${e2(play)} mm: too much. At every reversal the worm moves through the play and knocks the bearing, and the output turns by ${e2(dead)}° without being driven. ${shims === 1 ? 'One shim' : `${shims} shims`} of ${e2(SHIM)} mm come out from under the cap at the fan end.`,
    );
  };
  return {
    title: L('Измерване на осовата хлабина на червяка', 'Measuring the end play of the worm'),
    intro: L(
      `Капакът на вентилатора се сваля, на корпуса се слага индикаторен часовник (0,01 mm) на магнитна стойка, с опипвача на края на червяка. Червякът се натиска силно навън и навътре (колелото се завърта леко насам-натам, за да се освободят зъбите) – ходът на стрелката е хлабината. Целта е малка хлабина, ${n2(PLAY.min)}–${n2(PLAY.max)} mm: лагерите трябва да имат място, когато вътрешните им пръстени се затоплят, но червякът не бива да тропа при смяна на посоката. Хлабината се настройва с подложките под капака на лагера 30208 при вентилатора. Ходът на опипвача е показан 100 пъти по-голям.`,
      `The fan cowl comes off and a dial indicator (0.01 mm) goes on the housing on a magnetic stand, its plunger on the end of the worm. The worm is pushed hard outwards and inwards (the wheel turned slightly each way to free the teeth) – the travel of the needle is the play. The target is a small play, ${e2(PLAY.min)}–${e2(PLAY.max)} mm: the bearings need room when their inner rings warm, but the worm must not knock at a reversal. The play is set with the shims under the cap of the 30208 at the fan end. The plunger travel is shown 100 times larger.`,
    ),
    quantity: L('Осова хлабина на червяка', 'End play of the worm'),
    piece: L('Монтаж', 'Assembly'),
    spec: { nominal: 0.03, es: 0.02, ei: -0.01 },
    resolution: STEP,
    range: [0, 1],
    inside: true,
    verdicts: [
      { id: 'tight', label: L('Добави подложка', 'Add a shim') },
      { id: 'ok', label: L('Годно', 'Good') },
      { id: 'loose', label: L('Извади подложка', 'Take a shim out') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['tight', 'ok', 'loose'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const values = kinds.slice(0, count - 1).map((kind) => (kind === 'tight' ? pick(0, lo - 1) : kind === 'ok' ? pick(lo, hi) : pick(hi + 1, 25)));
      // The first one is the gearbox of the 3D model: set right.
      return [3, ...values].map((s): MeasureSample => ({ actual: Math.round(s * STEP * 100) / 100, verdict: verdictOf(s), explain: explainOf(s) }));
    },
    camera: { target: [END_X + 20, -10, 0], dir: [0.35, 0.3, 1], radius: 110 },
    focusParts: ['worm', 'fan', 'wormBrgOut', 'capOut'],
    createOverlay: () => indicator(),
  };
}
