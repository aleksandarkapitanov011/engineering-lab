/**
 * The kit of the notebook figures of the machine element models: the model itself (MechanismScene in the light
 * look, the same parts as on the Model tab) in a 3D figure, cut open when the page needs it, painted with a stress
 * field, with 3D force arrows, oil or air shown as moving dots, handwritten labels that follow points of the model
 * and small plots drawn in ink on a card over the picture. Nothing here knows a particular model.
 */
import * as THREE from 'three';
import type { ForceArrow, IllustrationHandle, LText, Mechanism, StressField } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { rainbow, scaleValue } from '../../three/colormap';
import { arrowDefs, label, svg } from '../../ui/illus';
import { figure3d, type Fig3DContext } from '../../ui/illus3d';

export const INK = 'var(--nb-ink)';
export const RED = 'var(--nb-red)';
export const PENCIL = 'var(--nb-pencil)';
export const BLUE = '#3c78c8';
export const ORANGE = '#e0782f';
export const GREEN = '#2f9a58';
export const OIL = '#d9a21b';
export const PURPLE = '#7a4fb5';

/** Bulgarian text uses a decimal comma: numbers written with a point are converted. */
export const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
/** Text in the current language. */
export const T = (bg: string, en: string): string => lt(L(bg, en));
export { fmt };

export const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/** 0 → 1 over [a, b] with an eased start and end. */
export const ramp = (a: number, b: number, x: number): number => smooth((x - a) / (b - a));

type Attrs = Record<string, string | number>;

/** A white halo behind overlay text, so it reads over the 3D picture. */
export function halo<E extends SVGElement>(el: E): E {
  el.setAttribute('paint-order', 'stroke');
  el.setAttribute('stroke', '#fffdf6');
  el.setAttribute('stroke-width', '3.5');
  el.setAttribute('stroke-linejoin', 'round');
  return el;
}

/** Text in ink (system font), with a halo. */
export const text = (p: Element, x: number, y: number, t: string, o: Parameters<typeof label>[4] = {}): SVGTextElement =>
  halo(label(p, x, y, t, { color: INK, size: 13, weight: 700, ...o }));

/** Handwritten text (the notebook's font), with a halo. */
export function hand(p: Element, x: number, y: number, t: string, o: Parameters<typeof label>[4] = {}): SVGTextElement {
  const el = text(p, x, y, t, { size: 15, ...o });
  el.classList.add('illus3d-label');
  return el;
}

export const line = (p: Element, x1: number, y1: number, x2: number, y2: number, a: Attrs = {}): SVGLineElement =>
  svg('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 1.6, 'stroke-linecap': 'round', ...a }, p);

export function setLine(el: SVGLineElement, [x1, y1]: [number, number], [x2, y2]: [number, number]): void {
  el.setAttribute('x1', x1.toFixed(1));
  el.setAttribute('y1', y1.toFixed(1));
  el.setAttribute('x2', x2.toFixed(1));
  el.setAttribute('y2', y2.toFixed(1));
}

export function move(el: SVGElement, x: number, y: number): void {
  el.setAttribute('x', x.toFixed(1));
  el.setAttribute('y', y.toFixed(1));
}

export const pathOf = (pts: [number, number][]): string => `M${pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}`;

// ------------------------------------------------------------------ ink plots on a card

/** A paper card over the 3D picture, for a plot or a table. */
export function card(root: Element, x: number, y: number, w: number, h: number): SVGRectElement {
  return svg('rect', { x, y, width: w, height: h, rx: 5, fill: '#fffdf6', 'fill-opacity': 0.9, stroke: PENCIL, 'stroke-width': 0.8 }, root);
}

export interface Plot {
  x(v: number): number;
  y(v: number): number;
}

let plotIds = 0;
/** Axes with dotted grid lines, ticks and names, in ink. */
export function inkPlot(
  root: SVGSVGElement,
  o: { x0: number; x1: number; y0: number; y1: number; xMin?: number; xMax: number; yMin?: number; yMax: number; xTicks: number[]; yTicks: number[]; xLabel: string; yLabel: string; size?: number; digits?: number },
): Plot {
  const xMin = o.xMin ?? 0;
  const yMin = o.yMin ?? 0;
  const x = (v: number): number => o.x0 + ((o.x1 - o.x0) * (v - xMin)) / (o.xMax - xMin);
  const y = (v: number): number => o.y0 - ((o.y0 - o.y1) * (v - yMin)) / (o.yMax - yMin);
  const id = `nb3-ax${plotIds++}`;
  arrowDefs(root, id, INK);
  const fs = o.size ?? 9.5;
  line(root, o.x0, o.y0, o.x1 + 7, o.y0, { 'marker-end': `url(#ah-${id})`, 'stroke-width': 1.3 });
  line(root, o.x0, o.y0, o.x0, o.y1 - 7, { 'marker-end': `url(#ah-${id})`, 'stroke-width': 1.3 });
  for (const v of o.xTicks) {
    line(root, x(v), o.y0, x(v), o.y1, { stroke: PENCIL, 'stroke-width': 0.5, 'stroke-dasharray': '2 3' });
    label(root, x(v), o.y0 + fs + 2, fmt(v, o.digits ?? 0), { size: fs, weight: 600, color: PENCIL });
  }
  for (const v of o.yTicks) {
    line(root, o.x0, y(v), o.x1, y(v), { stroke: PENCIL, 'stroke-width': 0.5, 'stroke-dasharray': '2 3' });
    label(root, o.x0 - 4, y(v) + 3.5, fmt(v, o.digits ?? 0), { size: fs, weight: 600, color: PENCIL, anchor: 'end' });
  }
  label(root, o.x1 + 6, o.y0 - 5, o.xLabel, { size: fs + 0.5, anchor: 'end', color: INK, weight: 700 });
  label(root, o.x0 + 5, o.y1 - 1, o.yLabel, { size: fs + 0.5, anchor: 'start', color: INK, weight: 700 });
  return { x, y };
}

// ------------------------------------------------------------------ 3D helpers

/** The notebook's CSS colours as hex, for 3D materials (WebGL does not read CSS variables). */
const CSS_HEX: Record<string, string> = { [INK]: '#213b73', [RED]: '#d23b2c', [PENCIL]: '#757d8c' };
export const hex = (c: string): string => CSS_HEX[c] ?? c;

/** A 3D arrow drawn over the model (always visible), sized in model millimetres. */
export class Arrow3D {
  readonly group = new THREE.Group();
  private readonly shaft: THREE.Mesh;
  private readonly cone: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;

  constructor(color: string, private readonly width = 1.6) {
    this.mat = new THREE.MeshBasicMaterial({ color: hex(color), depthTest: false, transparent: true, opacity: 0.95 });
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), this.mat);
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 18), this.mat);
    for (const m of [this.shaft, this.cone]) m.renderOrder = 30;
    this.group.add(this.shaft, this.cone);
  }

  /** From the tail to the head (scene units). A very short arrow is hidden. */
  set(tail: THREE.Vector3, head: THREE.Vector3): void {
    const d = head.clone().sub(tail);
    const len = d.length();
    this.group.visible = len > 0.5;
    if (!this.group.visible) return;
    const w = this.width;
    const hl = Math.min(4.2 * w, len * 0.5);
    this.group.position.copy(tail);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.shaft.scale.set(w * 0.5, len - hl, w * 0.5);
    this.shaft.position.y = (len - hl) / 2;
    this.cone.scale.set(w * 1.5, hl, w * 1.5);
    this.cone.position.y = len - hl / 2;
  }

  /** An arrow of `length` that ends at `head`, pointing along `dir`. */
  pushing(head: THREE.Vector3, dir: THREE.Vector3, length: number): void {
    this.set(head.clone().addScaledVector(dir.clone().normalize(), -length), head);
  }

  opacity(o: number): void {
    this.mat.opacity = 0.95 * o;
    this.group.visible = o > 0.02 && this.group.visible;
  }
}

/**
 * Oil (or air) as dots moving along a path. `update(t, speed, shown)` moves them: speed in path lengths a second.
 */
export function flowDots(
  parent: THREE.Object3D,
  path: THREE.Curve<THREE.Vector3>,
  n: number,
  color: string,
  r = 1.2,
  /** Dots further along the path than this (0…1) are hidden, e.g. past a closed valve. */
  limit: () => number = () => 1,
): (t: number, speed: number, shown: number) => void {
  const mat = new THREE.MeshBasicMaterial({ color: hex(color), transparent: true, depthTest: false });
  const geo = new THREE.SphereGeometry(r, 10, 8);
  const dots = Array.from({ length: n }, () => {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 25;
    parent.add(m);
    return m;
  });
  let phase = 0;
  let last = 0;
  return (t, speed, shown) => {
    phase += (t - last) * speed;
    last = t;
    mat.opacity = Math.min(1, shown) * 0.9;
    dots.forEach((d, i) => {
      const u = (((i / n + phase) % 1) + 1) % 1;
      d.visible = shown > 0.02 && u <= limit();
      path.getPointAt(u, d.position);
    });
  };
}

/** A path through the given points (scene units). */
export const polyPath = (pts: THREE.Vector3[]): THREE.Curve<THREE.Vector3> => {
  const p = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < pts.length; i++) p.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  return p;
};

export interface ModelFig {
  c: Fig3DContext;
  s: MechanismScene;
  /** The object a part's builder made (move or scale it after `turn`, it is not reset for parts without a drive). */
  part(id: string): THREE.Object3D;
  /** Shows only these parts (all when null); `ghost` ones stay see-through. */
  keep(ids: string[] | null, ghost?: string[]): void;
  /** Cuts the model open along its own section plane (or another one). */
  section(on: boolean, plane?: { normal: THREE.Vector3; constant: number }): void;
  /** Paints parts by a stress function of a point in the part's frame (MPa) against `allowable`; null restores. */
  stress(fields: Map<string, (p: [number, number, number]) => number> | null, allowable?: number): void;
  /** Paints the fields of the model's own stress tool, every stress scaled by `k` (e.g. a load that ramps up). */
  fields(list: StressField[] | null, k?: number): void;
  /** A 3D arrow in the scene. */
  arrow(color: string, width?: number): Arrow3D;
  /** A handwritten label that follows a 3D point. */
  pin(at: THREE.Vector3 | (() => THREE.Vector3), t: string, o?: Parameters<Fig3DContext['pin']>[2]): SVGTextElement;
  /** The stage title (top left, red). */
  stage: SVGTextElement;
  /** A label at (dx, dy) figure units from a 3D point, with a thin line to it. */
  leader(at: THREE.Vector3 | (() => THREE.Vector3), t: string, dx: number, dy: number, o?: Parameters<Fig3DContext['pin']>[2]): SVGTextElement;
  /** Turns the model's bodies (min⁻¹ of the input) and updates the scene. */
  turn(dt: number, rpm?: number): void;
}

/**
 * A notebook figure with the model in it. `mech` is read when the figure is first drawn (so a theory module can
 * name its own mechanism). `build` sets the scene up once and returns the per-frame update.
 */
export function modelFigure(host: HTMLElement, mech: () => Mechanism, build: (f: ModelFig) => (t: number, dt: number) => void): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = new MechanismScene(mech(), c.kit, true, true);
    s.update(0);
    c.scene.add(s.root);
    const all = [...s.parts.keys()];
    const leaders: { at: THREE.Vector3 | (() => THREE.Vector3); ln: SVGLineElement; dx: number; dy: number }[] = [];
    const f: ModelFig = {
      c,
      s,
      part(id) {
        const p = s.parts.get(id);
        if (!p) throw new Error(`No part ${id}`);
        return p.content.children[0];
      },
      keep(ids, ghost = []) {
        s.setPartsState(all, ids ? 'hidden' : 'shown');
        if (ids) s.setPartsState(ids, 'shown');
        if (ghost.length) s.setPartsState(ghost, 'ghost');
      },
      section(on, plane) {
        if (plane) s.setSectionPlane(plane.normal, plane.constant);
        s.setSection(on);
      },
      fields(list, k = 1) {
        if (!list) {
          s.paintStress(null);
          return;
        }
        const m = new Map<string, (p: [number, number, number]) => [number, number, number]>();
        for (const q of list) m.set(q.partId, (p) => rainbow(scaleValue('utilisation', k * q.stress(p), q.allowable, q.allowable)));
        s.paintStress(m);
      },
      stress(fields, allowable = 1) {
        if (!fields) {
          s.paintStress(null);
          return;
        }
        const m = new Map<string, (p: [number, number, number]) => [number, number, number]>();
        for (const [id, fn] of fields) m.set(id, (p) => rainbow(scaleValue('utilisation', fn(p), allowable, allowable)));
        s.paintStress(m);
      },
      arrow(color, width) {
        const a = new Arrow3D(color, width);
        c.scene.add(a.group);
        return a;
      },
      pin(at, t, o = {}) {
        return halo(c.pin(at, t, { color: INK, size: 15, ...o }));
      },
      stage: hand(c.overlay, 10, 22, '', { size: 15, anchor: 'start', color: RED }),
      leader(at, t, dx, dy, o = {}) {
        const ln = line(c.overlay, 0, 0, 0, 0, { stroke: o.color ?? INK, 'stroke-width': 1 });
        const el = halo(c.pin(at, t, { color: INK, size: 13, anchor: dx < 0 ? 'end' : 'start', ...o, dx: dx + (dx < 0 ? -3 : 3), dy: dy + 4 }));
        leaders.push({ at, ln, dx, dy });
        return el;
      },
      turn(dt, rpm = 0) {
        if (rpm) s.advance(dt, rpm, 1);
        s.update(dt);
      },
    };
    const update = build(f);
    return (t, dt) => {
      update(t, dt);
      c.camera.updateMatrixWorld();
      for (const l of leaders) {
        const [x, y] = c.project(typeof l.at === 'function' ? l.at() : l.at);
        setLine(l.ln, [x, y], [x + l.dx, y + l.dy]);
      }
    };
  });
}

/**
 * Looks at `centre` from `dir` with a sphere of `radius` in the figure, the picture moved by (sx, sy) radii
 * (sx > 0 puts the model to the left, sy > 0 higher up), to make room for a card.
 */
export function frame(f: ModelFig | Fig3DContext, centre: THREE.Vector3Like, dir: THREE.Vector3Like, radius: number, sx = 0, sy = 0): void {
  const c = 'c' in f ? f.c : f;
  const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
  const right = new THREE.Vector3().crossVectors(d.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, d.clone().negate()).normalize();
  const t = new THREE.Vector3(centre.x, centre.y, centre.z).addScaledVector(right, sx * radius).addScaledVector(up, -sy * radius);
  c.view(t, d, radius);
  // A close view down a long part (a shaft seen end on) must still reach its far end.
  c.camera.far = Math.max(c.camera.far, c.camera.near + 900);
  c.camera.updateProjectionMatrix();
}

/**
 * The arrows of a model's Forces tool, drawn in the figure: `keep` picks the arrows, each is as long as its share of
 * `ref` (the largest of the first list when not given) and carries the tool's own label at its tail.
 */
export function toolArrows(f: ModelFig, keep: (a: ForceArrow) => boolean, o: { maxLen?: number; width?: number; ref?: number; labels?: boolean } = {}): (list: ForceArrow[]) => void {
  const pool: { arrow: Arrow3D; at: THREE.Vector3; pin: SVGTextElement | null }[] = [];
  let ref = o.ref ?? 0;
  const maxLen = o.maxLen ?? 40;
  return (list) => {
    const shown = list.filter((a) => a.magnitude > 0 && keep(a));
    if (!ref) ref = Math.max(1e-9, ...shown.map((a) => a.magnitude));
    shown.forEach((a, i) => {
      if (!pool[i]) {
        const at = new THREE.Vector3();
        pool[i] = { arrow: f.arrow(a.color, o.width ?? 1.3), at, pin: o.labels === false ? null : f.pin(() => at, '', { size: 12, color: a.color }) };
      }
      const p = pool[i];
      const dir = new THREE.Vector3(...a.dir).normalize();
      const len = 3 + (maxLen * a.magnitude) / ref;
      const point = new THREE.Vector3(...a.at);
      let tail: THREE.Vector3;
      let head: THREE.Vector3;
      if (a.mode === 'to') {
        head = point.clone().addScaledVector(dir, -(a.gap ?? 0));
        tail = head.clone().addScaledVector(dir, -len);
      } else {
        tail = point;
        head = point.clone().addScaledVector(dir, len);
      }
      p.arrow.set(tail, head);
      p.at.copy(a.mode === 'to' ? tail.clone().addScaledVector(dir, -3) : head.clone().addScaledVector(dir, 4));
      if (p.pin) {
        p.pin.textContent = a.label;
        p.pin.style.display = a.label ? '' : 'none';
      }
    });
    for (let i = shown.length; i < pool.length; i++) {
      pool[i].arrow.group.visible = false;
      if (pool[i].pin) pool[i].pin!.style.display = 'none';
    }
  };
}

/** The camera of a model's Model tab (its iso view and whole size), for figures of the whole model. */
export function modelView(m: Mechanism, s: MechanismScene): { target: THREE.Vector3; dir: THREE.Vector3; radius: number } {
  const sphere = s.boundingSphere();
  return { target: new THREE.Vector3(...m.camera.target), dir: new THREE.Vector3(...m.camera.views.iso).normalize(), radius: sphere.radius };
}

/** Model millimetres → a scene point (the machine element models are drawn in millimetres). */
export const V = (x: number, y: number, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
