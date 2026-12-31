/** What the notebook's figures share: words, dots and arrows of the drawn ones, the jet in flight of the 3D ones. */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../../core/types';
import { MechanismScene } from '../../../three/mechanismScene';
import { animated, arrowDefs, label, makeRoot, svg } from '../../../ui/illus';
import { figure3d, overlayArrow, type Fig3DContext } from '../../../ui/illus3d';
import { INK, PENCIL, fmt, inkPlot, line, text, type Plot } from '../../common/notebook3d';
import { FOLDING, folding, poseGear } from '../motion';
import { fighterJet } from '../index';
import { S } from '../params';
import { CANOPY, SKIN } from '../parts';

export type P = [number, number];
export type Tick = (t: number, dt: number) => void;

/** 0 → 1 → 0 in `period` seconds. */
export const swing = (t: number, period: number): number => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / period);
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

// --------------------------------------------------------------------------------------------------- drawn figures

export function sketch(host: HTMLElement, build: (root: SVGSVGElement) => Tick): IllustrationHandle {
  const root = makeRoot(host);
  return animated(root, build(root));
}
/** The red line of numbers at the top. */
export const headline = (root: Element, y = 20): SVGTextElement => text(root, 10, y, '', { size: 13, anchor: 'start', color: 'var(--nb-red)' });
export const say = (el: SVGTextElement, s: string, x?: number, y?: number): void => {
  if (el.textContent !== s) el.textContent = s;
  if (x !== undefined) el.setAttribute('x', x.toFixed(1));
  if (y !== undefined) el.setAttribute('y', y.toFixed(1));
};
export const fill = (parent: Element, d: string, color: string, a: Record<string, string | number> = {}): SVGPathElement => svg('path', { d, fill: color, ...a }, parent);
export const stroke = (parent: Element, d: string, color = INK, width = 1.8, a: Record<string, string | number> = {}): SVGPathElement =>
  svg('path', { d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...a }, parent);
/** Dots to be placed every frame. */
export const dots = (parent: Element, n: number, color: string, r = 2.2): SVGCircleElement[] => Array.from({ length: n }, () => svg('circle', { r, fill: color }, parent));
export function put(c: SVGCircleElement, [x, y]: P, opacity = 1): void {
  c.setAttribute('cx', x.toFixed(1));
  c.setAttribute('cy', y.toFixed(1));
  c.setAttribute('opacity', opacity.toFixed(2));
}
let ids = 0;
/** An arrow to be placed every frame. */
export function arrow(root: SVGSVGElement, color: string, width = 2.4): (a: P, b: P) => void {
  const id = `jet-ar${ids++}`;
  arrowDefs(root, id, color);
  const el = line(root, 0, 0, 0, 0, { stroke: color, 'stroke-width': width, 'marker-end': `url(#ah-${id})` });
  return ([x1, y1], [x2, y2]) => {
    for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) el.setAttribute(k, v.toFixed(1));
    el.setAttribute('visibility', Math.hypot(x2 - x1, y2 - y1) < 4 ? 'hidden' : 'inherit');
  };
}
/** A place on a polyline, u = 0…1 of its points. */
export function along(pts: P[], u: number): P {
  const f = Math.min(1, Math.max(0, u)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  return [mix(pts[i][0], pts[i + 1][0], f - i), mix(pts[i][1], pts[i + 1][1], f - i)];
}
/** A box that hides what is drawn outside it. */
export function windowed(root: SVGSVGElement, x: number, y: number, w: number, h: number): SVGGElement {
  const id = `jet-clip${ids++}`;
  svg('rect', { x, y, width: w, height: h }, svg('clipPath', { id }, svg('defs', {}, root)));
  return svg('g', { 'clip-path': `url(#${id})` }, root);
}

/** Axes like inkPlot's, with a number of decimals for each axis. */
export function graph(root: SVGSVGElement, o: Parameters<typeof inkPlot>[1] & { yDigits?: number }): Plot {
  const p = inkPlot(root, { ...o, yTicks: [] });
  for (const v of o.yTicks) {
    line(root, o.x0, p.y(v), o.x1, p.y(v), { stroke: PENCIL, 'stroke-width': 0.5, 'stroke-dasharray': '2 3' });
    label(root, o.x0 - 4, p.y(v) + 3.5, fmt(v, o.yDigits ?? 0), { size: 9.5, weight: 600, color: PENCIL, anchor: 'end' });
  }
  return p;
}

// ------------------------------------------------------------------------------------------------------ 3D figures

export const at = (x: number, y: number, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z).multiplyScalar(S);
export const CG = at(3400, 1900);
/** The skin with the wheels put away. */
const OUTSIDE = [...new Set([...SKIN, ...CANOPY, 'nozzleR', 'nozzleL', 'ductR', 'ductL', 'cockpit', 'seat', 'rearDeck', 'noseDoors', 'mainDoorR', 'mainDoorL'])];

export interface Flying {
  /** Turns about the centre of gravity. */
  jet: THREE.Group;
  scene: MechanismScene;
}
export function flying(c: Fig3DContext, parts = OUTSIDE): Flying {
  const scene = MechanismScene.light(fighterJet, parts);
  scene.update(0);
  poseGear((id) => scene.parts.get(id)?.content.children[0], folding(FOLDING));
  const jet = new THREE.Group();
  const inner = new THREE.Group();
  scene.addTo(c.scene);
  jet.position.copy(CG);
  inner.position.copy(CG).negate();
  inner.add(scene.root);
  jet.add(inner);
  c.scene.add(jet);
  return { jet, scene };
}
export const solid = (host: HTMLElement, build: (c: Fig3DContext) => Tick): IllustrationHandle => figure3d(host, build);
export const over = (c: Fig3DContext, color: string): ((a: P, b: P) => void) => overlayArrow(c.overlay, color, `jet${ids++}`);
