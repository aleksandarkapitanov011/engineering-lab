/**
 * Measuring exercise of the roller chain drive: how far the chain has worn longer. A chain wears in its joints – the
 * pins in the bushes – so every pitch grows a little and the whole chain with it; it does not stretch like a belt.
 * The wear is measured over 8 pitches on the tight side (pulled straight under load): a jaw-type inside micrometer
 * (175…200 mm, 0.01 mm) reaches between the plates and opens from the inner side of the first roller to the inner
 * side of the ninth: 8·p − d₁ = 187.32 mm on a new 16A. Its length over 8 pitches is that plus d₁.
 *
 * The verdict follows the elongation e = ΔL / (8·p): up to 1.5 % the chain runs on, the sag re-set with the rails;
 * from 1.5 to 3 % a new chain is ordered for the next stop; over 3 % (the limit for 38 teeth) the rollers ride up
 * the teeth of the large sprocket and the chain may jump them – it is replaced at once, and the sprockets too if
 * their teeth have worn hooked.
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { CHAIN, CHAIN_Z, LINKS, LOOP, RAIL, Z1, Z2 } from './params';
import { chainWearLimit } from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const n1 = (v: number): string => v.toFixed(1).replace('.', ',');
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const e1 = (v: number): string => v.toFixed(1);
const e2 = (v: number): string => v.toFixed(2);

/** Pitches measured over, and their length on a new chain. */
export const PITCHES = 8;
export const BASE = PITCHES * CHAIN.p;
/** The inside size between the first and the last roller on a new chain, mm. */
export const NOMINAL = Math.round((BASE - CHAIN.d1) * 100) / 100;
/** The elongation at which the chain is replaced (3 % for z₂ = 38), and where a new one is ordered. */
export const LIMIT = chainWearLimit(Z2);
export const ORDER_AT = LIMIT / 2;
/** Resolution of the micrometer, mm. */
export const STEP = 0.01;

/** The elongation of the chain for an inside size s (mm) between the rollers. */
export const elongationOf = (s: number): number => (s + CHAIN.d1 - BASE) / BASE;

/** Where the micrometer sits: the first of the nine rollers near the middle of the tight side, for the driver angle. */
export function rollersAt(angle: number) {
  const shift = (angle * Z1) / (2 * Math.PI);
  const tightFrom = LOOP.lA1 + LOOP.lS + LOOP.lA2;
  const k0 = Math.ceil(tightFrom + LOOP.lU / 2 - PITCHES / 2 - shift);
  const a = LOOP.at(k0 + shift);
  const b = LOOP.at(k0 + PITCHES + shift);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: [number, number] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  // The normal away from the inside of the loop: the tight side is the upper one.
  const n: [number, number] = [-u[1], u[0]];
  return { mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number], u, n, len };
}

/** A jaw-type inside micrometer over the tight side: its two jaws reach down between the plates onto two rollers. */
function micrometer(): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  const steel = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.9, roughness: 0.25 });
  const satin = new THREE.MeshStandardMaterial({ color: '#aeb8c3', metalness: 0.8, roughness: 0.4 });
  const enamel = new THREE.MeshStandardMaterial({ color: '#3b5f86', metalness: 0.35, roughness: 0.45 });
  const contactMat = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [steel, satin, enamel, contactMat];
  const box = (x: number, y: number, z: number, mat: THREE.Material): THREE.Mesh => {
    const g = new THREE.BoxGeometry(x, y, z);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  // Built with the chain line as x and “out of the loop” as y; the holder is moved and turned onto the tight side.
  const yBeam = CHAIN.h3 / 2 + 14;
  const jawLow = -CHAIN.d1 / 4;
  const jawDepth = yBeam - jawLow;
  const holder = new THREE.Group();
  const beam = box(NOMINAL + 60, 10, 6, enamel);
  const fixedJaw = box(1.2, jawDepth, 5, steel);
  const movingJaw = box(1.2, jawDepth, 5, steel);
  const thimbleGeo = new THREE.CylinderGeometry(7, 7, 30, 32).rotateZ(Math.PI / 2);
  disposables.push(thimbleGeo);
  const thimble = new THREE.Mesh(thimbleGeo, satin);
  holder.add(beam, fixedJaw, movingJaw, thimble);
  root.add(holder);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  return {
    object: root,
    update(angles, reading, actual) {
      // The micrometer sits on the rollers, so it moves with the chain.
      const at = rollersAt(angles.driver ?? 0);
      holder.position.set(at.mid[0], at.mid[1], CHAIN_Z);
      holder.rotation.set(0, 0, Math.atan2(at.u[1], at.u[0]));
      const left = -actual / 2;
      fixedJaw.position.set(left - 0.6, yBeam - jawDepth / 2, 0);
      movingJaw.position.set(left + reading + 0.6, yBeam - jawDepth / 2, 0);
      beam.position.set(0, yBeam + 5, 0);
      thimble.position.set(left + reading + 22, yBeam + 5, 9);
      thimble.rotation.x = (reading / 0.5) * Math.PI * 2;
      const touching = reading >= actual - 1e-6;
      fixedJaw.material = touching ? contactMat : steel;
      movingJaw.material = touching ? contactMat : steel;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createMeasure(): MeasureDef {
  const steps = (v: number): number => Math.round(v / STEP);
  const nominal = steps(NOMINAL);
  const order = steps(NOMINAL + ORDER_AT * BASE);
  const limit = steps(NOMINAL + LIMIT * BASE);
  const verdictOf = (s: number): string => (s > limit ? 'replace' : s > order ? 'order' : 'ok');
  const explainOf = (s: number): LText => {
    const size = s * STEP;
    const e = elongationOf(size);
    const whole = e * LINKS * CHAIN.p;
    // The gear unit moves back on its rails by about half of what the chain has grown.
    const travel = whole / 2;
    const v = verdictOf(s);
    if (v === 'ok')
      return L(
        `${n2(size)} mm: над 8 стъпки веригата е ${n2(size + CHAIN.d1)} mm, удължена с ${n2(100 * e)} %. Работи нататък. Цялата верига е по-дълга с ${n1(whole)} mm – провисването се донастройва с винтовете на шините (${n1(travel)} от ${RAIL.travel} mm ход).`,
        `${e2(size)} mm: over 8 pitches the chain is ${e2(size + CHAIN.d1)} mm, longer by ${e2(100 * e)} %. It runs on. The whole chain is ${e1(whole)} mm longer – the sag is re-set with the screws of the rails (${e1(travel)} of the ${RAIL.travel} mm of travel).`,
      );
    if (v === 'order')
      return L(
        `${n2(size)} mm: удължение ${n2(100 * e)} % – между ${n1(100 * ORDER_AT)} и ${n1(100 * LIMIT)} %. Веригата още може да работи, но се поръчва нова за следващия планов престой. Шините вече са изместени с около ${n1(travel)} mm. Огледай зъбите на колелата: ако са станали на кукички, се сменят заедно с веригата.`,
        `${e2(size)} mm: an elongation of ${e2(100 * e)} % – between ${e1(100 * ORDER_AT)} and ${e1(100 * LIMIT)} %. The chain may still run, but a new one is ordered for the next planned stop. The rails have moved by about ${e1(travel)} mm already. Look at the teeth of the sprockets: if they have worn hooked, they are replaced with the chain.`,
      );
    return L(
      `${n2(size)} mm: удължение ${n2(100 * e)} % – над ${n1(100 * LIMIT)} % за колело с ${Z2} зъба. Ролките се качват високо по зъбите на голямото колело и при пускане веригата може да прескочи. Сменя се веднага – нова верига на износени колела се износва за седмици, затова се сменят и колелата.`,
      `${e2(size)} mm: an elongation of ${e2(100 * e)} % – above ${e1(100 * LIMIT)} % for a sprocket of ${Z2} teeth. The rollers ride high up the teeth of the large sprocket and the chain may jump them at a start. It is replaced at once – a new chain on worn sprockets wears out within weeks, so the sprockets are replaced too.`,
    );
  };
  return {
    title: L('Измерване на удължението на веригата', 'Measuring how far the chain has worn longer'),
    intro: L(
      `Веригата не се разтяга като ремък – износват се шарнирите ѝ, всяка стъпка става малко по-дълга, а с тях и цялата верига. Удължението се мери над ${PITCHES} стъпки на опънатия клон: вътрешен микрометър с челюсти (175…200 mm, 0,01 mm) влиза между пластините и се разтваря от вътрешната страна на първата до вътрешната страна на деветата ролка. На нова верига 16A това е 8·p − d₁ = ${n2(NOMINAL)} mm. До ${n1(100 * ORDER_AT)} % веригата работи, до ${n1(100 * LIMIT)} % се поръчва нова, над ${n1(100 * LIMIT)} % се сменя веднага. Отвори микрометъра, отчети скалата и реши.`,
      `A chain does not stretch like a belt – its joints wear, every pitch grows a little and the whole chain with them. The elongation is measured over ${PITCHES} pitches on the tight side: a jaw-type inside micrometer (175…200 mm, 0.01 mm) reaches between the plates and opens from the inner side of the first roller to the inner side of the ninth. On a new 16A chain that is 8·p − d₁ = ${e2(NOMINAL)} mm. Up to ${e1(100 * ORDER_AT)} % the chain runs on, up to ${e1(100 * LIMIT)} % a new one is ordered, above ${e1(100 * LIMIT)} % it is replaced at once. Open the micrometer, read the scale and decide.`,
    ),
    quantity: L(`8·p − d₁ = ${n2(NOMINAL)} – между 1-ва и 9-та ролка`, `8·p − d₁ = ${e2(NOMINAL)} – between the 1st and the 9th roller`),
    piece: L('Верига', 'Chain'),
    spec: { nominal: NOMINAL, es: Math.round(LIMIT * BASE * 100) / 100, ei: 0 },
    resolution: STEP,
    range: [175, 200],
    inside: true,
    verdicts: [
      { id: 'ok', label: L('Годна – работи', 'Good – runs on') },
      { id: 'order', label: L('Поръчай нова', 'Order a new one') },
      { id: 'replace', label: L('Смени веднага', 'Replace at once') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['ok', 'order', 'replace'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const values = kinds.slice(0, count - 1).map((kind) => {
        if (kind === 'ok') return pick(nominal + 20, order - 10);
        if (kind === 'order') return pick(order + 10, limit - 10);
        return pick(limit + 10, limit + 300);
      });
      // The first one is the chain of the 3D model itself: new, a hair over its nominal length.
      return [nominal + 3, ...values].map((s): MeasureSample => ({ actual: Math.round(s * STEP * 100) / 100, verdict: verdictOf(s), explain: explainOf(s) }));
    },
    camera: (() => {
      const at = rollersAt(0);
      return { target: [at.mid[0], at.mid[1] + 20, CHAIN_Z] as [number, number, number], dir: [at.n[0] * 0.5, at.n[1] * 0.5 + 0.3, 1] as [number, number, number], radius: 330 };
    })(),
    focusParts: ['chain', 'sprocket1', 'sprocket2'],
    createOverlay: () => micrometer(),
  };
}
