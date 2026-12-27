/**
 * Turns a Mechanism data module into a live Three.js scene graph:
 * kinematic bodies (rotation), exploded view, highlighting, section caps, ghosts and install animations.
 * Nothing in here is specific to a particular mechanism.
 */
import { liten } from './lite';
import * as THREE from 'three';
import type { BodyPose, Mechanism, MotionDef, PartDef, Vec3 } from '../core/types';
import { speedFactors } from '../core/kinematics';
import { createGhostKit, createMaterialKit, type MaterialKit } from './materials';
import { merge } from './geom';
import { PartBatch } from './batch';
import { copyPart, lightPart, type Look } from './partCopies';
import { meshesOf, prepare } from './prepare';
import { srgbToLinear } from './colormap';
import { inSlices } from './slices';
import { StressLook } from './stressLook';

interface MatState {
  mat: THREE.MeshStandardMaterial;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
}

interface PartInstance {
  def: PartDef;
  wrapper: THREE.Group;
  content: THREE.Group;
  meshes: THREE.Mesh[];
  /** Cut faces, made when the section is first switched on. */
  caps: THREE.Mesh[] | null;
  mats: MatState[];
  base: THREE.Vector3;
  offset: THREE.Vector3;
  explodeP: number;
  /** Progress of the sub-assembly move (explode.group). */
  groupP: number;
  /** 1 = fully away (not yet installed), animates to 0 on install. */
  away: number;
  awayTarget: number;
  /** Lowest point when assembled (root frame), and how far the explode move currently takes it up/down. */
  minY0: number;
  dropY: number;
}

interface BodyInstance {
  id: string;
  pivot: THREE.Group;
  factor: number;
  /** Extra rotation from a pose override (mounting error), rad. */
  phase: number;
  /**
   * Speed of the body as a multiple of its kinematic speed (a motion can change it, e.g. another gear), and
   * the turn that keeps the angle running on smoothly when it changes.
   */
  rate: number;
  ratePhase: number;
  arrow?: THREE.Mesh;
}

const ACCENT = new THREE.Color('#ff7a1a');
/** How much darker than its part a cut face is drawn: the cut shows the part's own material, not a colour of its own. */
const CAP_SHADE = 0.72;
/** The cut-face colour of a material: its own colour, a shade darker (a neutral grey when it has none). */
function capColorOf(mat: THREE.Material): THREE.Color {
  const c = (mat as THREE.MeshStandardMaterial).color;
  return c ? c.clone().multiplyScalar(CAP_SHADE) : new THREE.Color(0.55, 0.57, 0.6);
}
/** No glow. Parts that glow by themselves (lights, screens) keep `material.userData.glow` through fades and highlights. */
const BLACK = new THREE.Color(0, 0, 0);
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How solid the places without a temperature are drawn (the grain of stressLook.ts). */
const SEE_THROUGH = 0.16;

/** The colour (sRGB) of a part at a point of its body, and how solid it is there (1 if left out). */
export type StressColour = (p: [number, number, number]) => [number, number, number, number?];

export class MechanismScene {
  /** Join a part's small still pieces of one look (bundle.ts). Off only to inspect the pieces one by one. */
  static bundling = true;
  readonly root = new THREE.Group();
  readonly parts = new Map<string, PartInstance>();
  private readonly bodies = new Map<string, BodyInstance>();
  private readonly plane: THREE.Plane;
  private readonly maxOrder: number;
  private explode = 0;
  private explodeTarget = 0;
  /** The floor: the assembled mechanism's lowest point. Exploded parts never go under it (see applyPose). */
  private floorY = 0;
  private sectionOn = false;
  private highlighted: string | null = null;
  private ghost: { id: string; obj: THREE.Group; mat: THREE.MeshBasicMaterial; t: number } | null = null;
  inputAngle = 0;
  /** Parts that stand still although their body turns (e.g. a gear slipping on a shaft without its key). */
  private readonly frozen = new Map<string, number>();

  constructor(
    private readonly mech: Mechanism,
    kit: MaterialKit = createMaterialKit(),
    smooth = true,
    /** Light look: plain standard materials instead of the studio's physical ones (see lite.ts). */
    lite = false,
    /** Copies of the parts built once (see `light`), and which of them: all when not given. */
    private readonly shared: { only?: string[]; look?: Look } | null = null,
  ) {
    const liteCache = new Map<THREE.Material, THREE.Material>();
    const copies = new Map<THREE.Material, THREE.Material>();
    const factors = speedFactors(mech.kinematics);
    this.plane = new THREE.Plane(new THREE.Vector3(...mech.section.normal), mech.section.constant);

    for (const b of mech.kinematics.bodies) {
      const pivot = new THREE.Group();
      pivot.name = `body:${b.id}`;
      pivot.position.set(...b.origin);
      pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...b.axis).normalize());
      this.root.add(pivot);
      const inst: BodyInstance = { id: b.id, pivot, factor: factors.get(b.id) ?? 0, phase: 0, rate: 1, ratePhase: 0 };
      if (b.arrow) {
        inst.arrow = makeArrow(b.arrow.radius);
        inst.arrow.position.z = b.arrow.z;
        inst.arrow.visible = false;
        pivot.add(inst.arrow);
      }
      this.bodies.set(b.id, inst);
    }

    this.maxOrder = Math.max(0, ...mech.parts.map((p) => Math.max(p.explode.order, p.explode.group?.order ?? 0)));

    for (const def of mech.parts) {
      if (shared?.only && !shared.only.includes(def.id)) continue;
      let content: THREE.Group;
      if (shared) content = copyPart(lightPart(mech, def) as THREE.Group, copies, shared.look);
      else {
        content = new THREE.Group().add(def.build({ materials: kit }));
        if (lite) liten(content, liteCache);
        prepare(content, smooth, MechanismScene.bundling);
      }
      const wrapper = new THREE.Group();
      wrapper.name = `part:${def.id}`;
      wrapper.userData.partId = def.id;
      wrapper.position.set(...def.position);
      wrapper.add(content);
      const parent = def.body ? this.bodies.get(def.body)?.pivot : this.root;
      if (!parent) throw new Error(`Part ${def.id} references unknown body ${def.body}`);
      parent.add(wrapper);

      const meshes = meshesOf(content);
      const mats: MatState[] = [];
      for (const m of meshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        mats.push({ mat, opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite });
        m.castShadow = def.castShadow !== false && !mat.transparent;
        m.receiveShadow = true;
      }
      this.parts.set(def.id, {
        def,
        wrapper,
        content,
        meshes,
        caps: null,
        mats,
        base: wrapper.position.clone(),
        offset: new THREE.Vector3(...def.explode.offset),
        explodeP: 0,
        groupP: 0,
        away: 0,
        awayTarget: 0,
        minY0: 0,
        dropY: 0,
      });
    }
    this.applyPose();
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    this.floorY = Infinity;
    for (const p of this.parts.values()) {
      box.makeEmpty();
      for (const m of p.meshes) box.expandByObject(m);
      p.minY0 = box.isEmpty() ? Infinity : box.min.y;
      this.floorY = Math.min(this.floorY, p.minY0);
    }
    if (!Number.isFinite(this.floorY)) this.floorY = 0;
  }

  /**
   * The mechanism in the light look, from parts that are built once and then only copied (partCopies.ts): the
   * way to show a big model on another page without building it again. `only`: just these parts.
   */
  static light(mech: Mechanism, only?: string[]): MechanismScene {
    return new MechanismScene(mech, createMaterialKit(), true, true, { only });
  }

  /** The same parts in the studio look (the Cinematic mode). */
  static studio(mech: Mechanism): MechanismScene {
    return new MechanismScene(mech, createMaterialKit(), true, false, { look: 'studio' });
  }

  private batch: PartBatch | null = null;

  /** Puts the mechanism in a scene that is drawn over and over: one of many pieces is drawn in batches (batch.ts). */
  addTo(scene: THREE.Scene): void {
    scene.add(this.root);
    const meshes = [...this.parts.values()].flatMap((p) => p.meshes);
    this.batch?.dispose();
    this.batch = this.shared && meshes.length >= 150 ? new PartBatch(scene, meshes) : null;
  }

  /** Bounding sphere of the assembled mechanism, or of some of its parts where they stand (for camera fitting). */
  boundingSphere(only?: string[]): THREE.Sphere {
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const p of this.parts.values()) if (!only || only.includes(p.def.id)) for (const m of p.meshes) box.expandByObject(m);
    return box.getBoundingSphere(new THREE.Sphere());
  }

  /** The sphere round the places where a part's field has a value (above 0), from a part of its points; null: nowhere. */
  fieldSphere(fields: Map<string, (p: [number, number, number]) => number>): THREE.Sphere | null {
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const toFrame = new THREE.Matrix4();
    for (const [id, field] of fields) {
      const p = this.parts.get(id);
      if (!p) continue;
      const inv = p.def.body ? this.bodies.get(p.def.body)!.pivot.matrixWorld.clone().invert() : new THREE.Matrix4();
      const total = p.meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0);
      const step = Math.max(1, Math.floor(total / 6000));
      for (const mesh of p.meshes) {
        const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
        toFrame.multiplyMatrices(inv, mesh.matrixWorld);
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toFrame);
          if (field([v.x, v.y, v.z]) > 0) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
        }
      }
    }
    return box.isEmpty() ? null : box.getBoundingSphere(new THREE.Sphere());
  }

  minY(): number {
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const p of this.parts.values()) for (const m of p.meshes) box.expandByObject(m);
    return box.min.y;
  }

  /** Advances the input shaft by its speed (rpm) scaled for display. */
  advance(dt: number, inputRpm: number, visualScale: number): void {
    this.inputAngle += ((inputRpm * 2 * Math.PI) / 60) * visualScale * dt;
    if (this.inputAngle > 1e6 || this.inputAngle < -1e6) this.inputAngle = 0;
  }

  setExploded(on: boolean): void {
    this.explodeTarget = on ? this.maxOrder + 1 : 0;
  }

  isExploded(): boolean {
    return this.explodeTarget > 0;
  }

  private motion: { def: MotionDef; t: number; rigs: Map<string, THREE.Group>; moved: [THREE.Object3D, THREE.Object3D][] } | null = null;

  /** Plays a motion (looping) on the assembled mechanism; null stops it and puts everything back. */
  playMotion(def: MotionDef | null): void {
    const m = this.motion;
    if (m && m.def === def) {
      m.t = 0; // the same one again: from its start
      return;
    }
    if (m) {
      m.def.pose(0, (id) => m.rigs.get(id), (id) => this.parts.get(id)?.content.children[0]);
      for (const [obj, parent] of m.moved) parent.add(obj);
      for (const r of m.rigs.values()) r.removeFromParent();
      for (const b of this.bodies.values()) {
        b.rate = 1;
        b.ratePhase = 0;
      }
      this.motion = null;
    }
    if (!def) {
      this.applyPose();
      return;
    }
    const rigs = new Map<string, THREE.Group>();
    const moved: [THREE.Object3D, THREE.Object3D][] = [];
    for (const r of def.rigs) {
      const g = new THREE.Group();
      g.name = `rig:${r.id}`;
      this.root.add(g);
      rigs.set(r.id, g);
      const objs = [...r.parts.map((id) => this.parts.get(id)?.wrapper), ...(r.bodies ?? []).map((id) => this.bodies.get(id)?.pivot)];
      for (const o of objs) {
        if (!o?.parent) continue;
        moved.push([o, o.parent]);
        g.add(o);
      }
    }
    this.motion = { def, t: 0, rigs, moved };
  }

  motionPlaying(): string | null {
    return this.motion?.def.id ?? null;
  }

  /** Where the motion that plays now is (s), or null. */
  motionTime(): number | null {
    return this.motion?.t ?? null;
  }

  private posedAt = NaN;
  private stillFor = 0;

  /** Per-frame update. Returns true while something is still animating. */
  update(dt: number): boolean {
    let animating = false;
    if (this.explode !== this.explodeTarget) {
      const speed = 2.2; // stages per second
      const dir = Math.sign(this.explodeTarget - this.explode);
      this.explode += dir * speed * dt;
      if ((dir > 0 && this.explode >= this.explodeTarget) || (dir < 0 && this.explode <= this.explodeTarget)) {
        this.explode = this.explodeTarget;
      }
      animating = true;
    }
    for (const p of this.parts.values()) {
      p.explodeP = smooth(THREE.MathUtils.clamp(this.explode - p.def.explode.order, 0, 1));
      const g = p.def.explode.group;
      p.groupP = g ? smooth(THREE.MathUtils.clamp(this.explode - g.order, 0, 1)) : 0;
      if (p.away !== p.awayTarget) {
        const dir = Math.sign(p.awayTarget - p.away);
        p.away = THREE.MathUtils.clamp(p.away + dir * dt * 2.4, 0, 1);
        if ((dir > 0 && p.away >= p.awayTarget) || (dir < 0 && p.away <= p.awayTarget)) p.away = p.awayTarget;
        animating = true;
      }
    }
    if (this.motion) {
      const m = this.motion;
      m.t = (m.t + dt) % m.def.duration;
      m.def.pose(m.t, (id) => m.rigs.get(id), (id) => this.parts.get(id)?.content.children[0]);
      const rates = m.def.rates?.(m.t);
      if (rates) for (const [id, r] of Object.entries(rates)) this.setRate(id, r);
      animating = true;
    }
    if (this.ghost) {
      this.ghost.t += dt;
      this.ghost.mat.opacity = 0.28 + 0.18 * Math.sin(this.ghost.t * 5);
      animating = true;
    }
    // Standing still (a paused model): nothing to place, once the parts that follow with a delay have settled.
    const same = !animating && this.inputAngle === this.posedAt && this.explode === 0;
    this.stillFor = same ? this.stillFor + dt : 0;
    this.posedAt = this.inputAngle;
    if (this.stillFor < 2) this.applyPose();
    return animating;
  }

  /** Current rotation angle of every kinematic body (rad). */
  bodyAngles(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const id of this.bodies.keys()) out[id] = this.bodyAngle(id);
    return out;
  }

  private bodyAngle(bodyId?: string): number {
    if (!bodyId) return 0;
    const b = this.bodies.get(bodyId);
    return b ? this.inputAngle * b.factor * b.rate + b.phase + b.ratePhase : 0;
  }

  /** Changes how fast a body turns (× its kinematic speed) without a jump in its angle. */
  private setRate(bodyId: string, rate: number): void {
    const b = this.bodies.get(bodyId);
    if (!b || rate === b.rate) return;
    b.ratePhase += this.inputAngle * b.factor * (b.rate - rate);
    b.rate = rate;
  }

  /** Moves / tilts a kinematic body (e.g. to show a mounting error). `null` restores the nominal pose. */
  setBodyPose(bodyId: string, pose: BodyPose | null): void {
    const b = this.bodies.get(bodyId);
    const def = this.mech.kinematics.bodies.find((k) => k.id === bodyId);
    if (!b || !def) return;
    b.pivot.position.set(...(pose?.origin ?? def.origin));
    b.pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...(pose?.axis ?? def.axis)).normalize());
    b.phase = pose?.phase ?? 0;
    this.applyPose();
  }

  /** Stops the given parts at their current angle while the rest keeps turning; [] releases them. */
  setFrozen(ids: string[]): void {
    this.frozen.clear();
    for (const id of ids) {
      const p = this.parts.get(id);
      if (p) this.frozen.set(id, this.bodyAngle(p.def.body));
    }
    this.applyPose();
  }

  private placeWrapper(def: PartDef, wrapper: THREE.Object3D, content: THREE.Object3D, k: number, away = 0, kg = 0): void {
    const angle = this.frozen.get(def.id) ?? this.bodyAngle(def.body);
    const off = new THREE.Vector3(...def.explode.offset).multiplyScalar(k);
    if (def.explode.frame === 'spin') off.applyAxisAngle(new THREE.Vector3(0, 0, 1), angle);
    if (def.explode.group && kg > 0) off.add(new THREE.Vector3(...def.explode.group.offset).multiplyScalar(kg));
    if (away > 0) {
      const ap = new THREE.Vector3(...(def.approach ?? def.explode.offset)).multiplyScalar(away);
      if (!def.approach && def.explode.frame === 'spin') ap.applyAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      off.add(ap);
    }
    wrapper.position.set(...def.position).add(off);
    // How far the explode move (not the install move) takes the part down, in the root frame.
    const inst = this.parts.get(def.id);
    if (inst) {
      const ex = new THREE.Vector3(...def.explode.offset).multiplyScalar(k);
      if (def.explode.frame === 'spin') ex.applyAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      if (def.explode.group && kg > 0) ex.add(new THREE.Vector3(...def.explode.group.offset).multiplyScalar(kg));
      if (wrapper.parent && wrapper.parent !== this.root) ex.applyQuaternion(wrapper.parent.quaternion);
      inst.dropY = ex.y;
    }
    if (def.drive) {
      const inner = content.children[0];
      if (inner) def.drive(inner, angle);
      return;
    }
    content.rotation.z = angle;
    if (def.spin) {
      // The spinning children turn at their own multiple of the body's kinematic speed, also while a motion
      // makes the body itself turn at another rate (they mesh with gears that keep the kinematic speed).
      const b = def.body ? this.bodies.get(def.body) : undefined;
      const nominal = b && b.rate !== 1 ? (angle - b.ratePhase) / b.rate : angle;
      const inner = content.children[0];
      for (const [name, f] of Object.entries(def.spin)) {
        const child = inner?.getObjectByName(name);
        if (child) child.rotation.z = nominal * f - angle;
      }
    }
  }

  private applyPose(): void {
    let lowest = Infinity;
    for (const p of this.parts.values()) {
      this.placeWrapper(p.def, p.wrapper, p.content, p.explodeP, smooth(p.away), p.groupP);
      if (p.wrapper.visible) lowest = Math.min(lowest, p.minY0 + p.dropY);
    }
    // Exploded parts that move down would sink through the floor: lift the whole mechanism instead, so the
    // lowest of them stays on it. Assembled (and in the assembly game) nothing moves down, so no lift.
    this.root.position.y = Number.isFinite(lowest) ? Math.max(0, this.floorY - lowest) : 0;
    if (this.ghost) {
      const p = this.parts.get(this.ghost.id)!;
      const g = this.ghost.obj;
      this.placeWrapper(p.def, g, g.children[0], 0);
    }
  }

  setSection(on: boolean): void {
    const stressed = this.stressed?.ids ?? null;
    this.dressStress(null);
    this.sectionOn = on;
    const planes = on ? [this.plane] : null;
    for (const p of this.parts.values()) {
      for (const s of p.mats) {
        s.mat.clippingPlanes = planes;
        s.mat.clipShadows = true;
        s.mat.needsUpdate = true;
      }
      if (on) p.caps ??= this.cutFaces(p);
      for (const c of p.caps ?? []) c.visible = on;
    }
    this.dressStress(stressed); // (cut like the rest)
  }

  /** Back faces rendered flat: under a clipping plane they read as a solid cut surface. */
  private cutFaces(p: PartInstance): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    p.meshes.forEach((m, i) => {
      const { mat, transparent } = p.mats[i];
      // See-through parts, and thin-shell models (no inside to show), get no cut face.
      const own = mat.userData.own as { transparent: boolean } | undefined;
      if ((own?.transparent ?? transparent) || mat.userData.noCap) return;
      const capColor = capColorOf(mat);
      const cap = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: capColor, side: THREE.BackSide, clippingPlanes: [this.plane] }));
      cap.raycast = () => undefined;
      cap.userData.isCap = true;
      cap.userData.capColor = capColor;
      m.add(cap);
      out.push(cap);
    });
    return out;
  }

  /** Moves the cutting plane (scene units): it keeps the side where normal·p + constant ≥ 0. */
  setSectionPlane(normal: THREE.Vector3, constant: number): void {
    this.plane.normal.copy(normal).normalize();
    this.plane.constant = constant;
  }

  isSection(): boolean {
    return this.sectionOn;
  }

  /** Rotation direction arrows. */
  setArrows(visible: boolean, speeds?: Map<string, number>): void {
    for (const b of this.bodies.values()) {
      if (!b.arrow) continue;
      const n = speeds?.get(b.id) ?? b.factor;
      b.arrow.visible = visible && n !== 0;
      b.arrow.scale.y = n < 0 ? -1 : 1;
    }
  }

  private stressLook: StressLook | null = null;
  /** The painted pieces: the built shape (shared by every scene of the model) with colours of its own. */
  private readonly painted = new Map<THREE.Mesh, THREE.BufferGeometry>();
  /** The parts painted now, with their built shapes. */
  private stressed: { look: 'stress' | 'heat'; ids: Set<string>; built: Map<THREE.Mesh, THREE.BufferGeometry> } | null = null;
  /** Counts the paintings: a newer one stops the one under way. */
  private paintings = 0;

  /**
   * Colours parts by a field (sRGB 0…1 at a point of the part's body frame) and fades the rest; null: the normal look.
   * The look changes at once; the colours are worked out piece by piece, without holding up the page, and appear
   * together when the promise is kept (false: a newer call has taken over). Until then the parts are plain grey, or
   * keep the colours they had.
   */
  paintStress(fields: Map<string, StressColour> | null): Promise<boolean> {
    // Fields return sRGB; WebGL vertex colours are linear.
    return this.paint('stress', fields, (c, out, at) => {
      out[at] = srgbToLinear(c[0]);
      out[at + 1] = srgbToLinear(c[1]);
      out[at + 2] = srgbToLinear(c[2]);
      out[at + 3] = c[3] ?? 1;
    });
  }

  /**
   * The same for temperatures: every point keeps its place on a small map (0…1, 0…1; null: see-through), and the map
   * alone is exchanged as the parts warm up (`setHeatMap`) – that is quick enough for every frame.
   */
  paintHeat(places: Map<string, (p: [number, number, number]) => [number, number] | null> | null): Promise<boolean> {
    return this.paint('heat', places, (c, out, at) => {
      if (c) out.set([c[0], c[1], 1, 1], at);
      else out.set([0, 0, 0, SEE_THROUGH], at);
    });
  }

  /** The map's colours: w × h pixels, sRGB with alpha, 0…255. */
  setHeatMap(w: number, h: number, colours: Uint8Array): void {
    (this.stressLook ??= new StressLook()).setHeatMap(w, h, colours);
  }

  private async paint<T>(look: 'stress' | 'heat', fields: Map<string, (p: [number, number, number]) => T> | null, write: (value: T, out: Float32Array, at: number) => void): Promise<boolean> {
    const run = ++this.paintings;
    if (!fields) {
      this.dressStress(null);
      return true;
    }
    const pieces: { mesh: THREE.Mesh; colors: Float32Array }[] = [];
    const jobs: { field: (p: [number, number, number]) => T; toFrame: THREE.Matrix4; pos: THREE.BufferAttribute; colors: Float32Array; from: number }[] = [];
    this.root.updateMatrixWorld(true);
    for (const [id, field] of fields) {
      const p = this.parts.get(id);
      if (!p) continue;
      const frameInv = p.def.body ? this.bodies.get(p.def.body)!.pivot.matrixWorld.clone().invert() : new THREE.Matrix4();
      for (const mesh of p.meshes) {
        const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
        const colors = new Float32Array(pos.count * 4);
        const toFrame = frameInv.clone().multiply(mesh.matrixWorld);
        for (let from = 0; from < pos.count; from += 2000) jobs.push({ field, toFrame, pos, colors, from });
        pieces.push({ mesh, colors });
      }
    }
    if (this.stressed?.look !== look || [...fields.keys()].some((id) => !this.stressed!.ids.has(id))) this.dressStress(new Set(fields.keys()), look);
    const v = new THREE.Vector3();
    await inSlices(
      jobs,
      ({ field, toFrame, pos, colors, from }) => {
        for (let i = from; i < Math.min(pos.count, from + 2000); i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toFrame);
          write(field([v.x, v.y, v.z]), colors, 4 * i);
        }
      },
      () => run === this.paintings,
      8,
    );
    if (run !== this.paintings) return false;
    for (const { mesh, colors } of pieces) {
      const own = this.painted.get(mesh)!.getAttribute('color') as THREE.BufferAttribute;
      own.copyArray(colors).needsUpdate = true;
    }
    return true;
  }

  /** The look of the stress view: these parts ready for their colours, the others faded; null: as before. */
  private dressStress(ids: Set<string> | null, kind: 'stress' | 'heat' = 'stress'): void {
    if (this.stressed) {
      this.wear(null);
      for (const [m, built] of this.stressed.built) m.geometry = built;
      this.stressed = null;
      this.dressCaps(null, false);
    }
    if (!ids) return;
    const look = (this.stressLook ??= new StressLook());
    const fieldOf = new Set([...ids].flatMap((id) => this.parts.get(id)?.meshes ?? []));
    this.wear((own, mesh) => (mesh && fieldOf.has(mesh) ? (kind === 'heat' ? look.heat(own) : look.paint(own)) : look.fade(own, !mesh)), [], fieldOf);
    const built = new Map<THREE.Mesh, THREE.BufferGeometry>();
    for (const mesh of fieldOf) {
      let painted = this.painted.get(mesh);
      if (!painted) {
        painted = new THREE.BufferGeometry().setIndex(mesh.geometry.index);
        for (const [name, a] of Object.entries(mesh.geometry.attributes)) painted.setAttribute(name, a);
        painted.setAttribute('color', new THREE.BufferAttribute(new Float32Array(mesh.geometry.getAttribute('position').count * 4).fill(0.4), 4));
        painted.userData = { ...mesh.geometry.userData };
        this.painted.set(mesh, painted);
      }
      if ((painted.userData.look ?? 'stress') !== kind) {
        // (What the other look wrote there means nothing in this one: plain until the new values come.)
        const own = painted.getAttribute('color') as THREE.BufferAttribute;
        for (let i = 0; i < own.count; i++) kind === 'heat' ? own.setXYZW(i, 0, 0, 0, SEE_THROUGH) : own.setXYZW(i, 0.4, 0.4, 0.4, 1);
        own.needsUpdate = true;
        painted.userData.look = kind;
      }
      built.set(mesh, mesh.geometry);
      mesh.geometry = painted;
    }
    this.stressed = { look: kind, ids, built };
    this.dressCaps(ids, kind === 'stress');
  }

  /**
   * The cut faces of the stress view: a painted part shows the same colours on its cut, a shade darker (`painted`),
   * and a faded part shows no cut face; null: every cut in its part's own colour again.
   */
  private dressCaps(ids: Set<string> | null, painted: boolean): void {
    for (const [id, p] of this.parts) {
      for (const c of p.caps ?? []) {
        const on = !!ids?.has(id);
        const mat = c.material as THREE.MeshBasicMaterial;
        c.visible = this.sectionOn && (!ids || on);
        c.geometry = (c.parent as THREE.Mesh).geometry;
        mat.vertexColors = on && painted;
        if (mat.vertexColors) mat.color.setScalar(CAP_SHADE);
        else mat.color.copy(c.userData.capColor as THREE.Color);
        mat.needsUpdate = true;
      }
    }
  }

  /** What each mesh and part looked like before `wear`. */
  private undressed: { mats: Map<THREE.Mesh, THREE.Material>; hidden: THREE.Object3D[] } | null = null;

  /**
   * Draws every part with one material (e.g. coloured by the pressure of the air on it), without the parts in `hidden`.
   * Null: the parts' own materials again. Set the normal look first (no highlight, no stress field).
   * Or a material for each: by the own one of the piece, or of a whole batch (then without a mesh). The pieces in
   * `alone` stay out of the batches.
   */
  wear(material: THREE.Material | ((own: THREE.MeshStandardMaterial, mesh?: THREE.Mesh) => THREE.Material) | null, hidden: string[] = [], alone?: Set<THREE.Mesh>): void {
    const was = this.undressed;
    if (was) {
      for (const [m, mat] of was.mats) m.material = mat;
      for (const o of was.hidden) o.visible = true;
      this.batch?.wear(null);
      this.undressed = null;
    }
    if (!material) return;
    const drawn = this.batch?.wear(material);
    const now: NonNullable<MechanismScene['undressed']> = { mats: new Map(), hidden: [] };
    for (const [id, p] of this.parts) {
      if (hidden.includes(id) && p.wrapper.visible) {
        p.wrapper.visible = false;
        now.hidden.push(p.wrapper);
      }
      for (const m of p.meshes) {
        if (drawn?.has(m) && !alone?.has(m)) continue;
        now.mats.set(m, m.material as THREE.Material);
        m.material = typeof material === 'function' ? material(m.material as THREE.MeshStandardMaterial, m) : material;
      }
    }
    this.undressed = now;
  }

  /** The solid pieces of a part cast shadows, as built (its glass and decals never do). */
  private castShadows(p: PartInstance, on: boolean): void {
    p.meshes.forEach((m, i) => (m.castShadow = on && p.def.castShadow !== false && !p.mats[i].transparent));
  }

  /**
   * Toggle of a group of parts: 'shown', 'ghost' (see-through, taps go through it) or 'hidden'.
   * Changes the parts' own look, so highlight / focus fade from it and come back to it.
   */
  setPartsState(ids: string[], state: 'shown' | 'ghost' | 'hidden'): void {
    for (const id of ids) {
      const p = this.parts.get(id);
      if (!p) continue;
      p.wrapper.visible = state !== 'hidden';
      for (const s of p.mats) {
        const own = (s.mat.userData.own ??= { opacity: s.opacity, transparent: s.transparent, depthWrite: s.depthWrite }) as { opacity: number; transparent: boolean; depthWrite: boolean };
        const ghost = state === 'ghost';
        s.opacity = ghost ? Math.min(own.opacity, 0.16) : own.opacity;
        s.transparent = ghost || own.transparent;
        s.depthWrite = ghost ? false : own.depthWrite;
      }
      this.castShadows(p, state === 'shown');
    }
    if (this.highlighted) this.highlight(this.highlighted);
    else this.focus(this.focusIds);
  }

  /** Keeps the given parts as they are and fades everything else (no emissive glow). */
  focus(ids: string[] | null): void {
    this.highlighted = null;
    this.focusIds = ids ? [...ids] : null;
    for (const [pid, p] of this.parts) {
      const keep = ids === null || ids.includes(pid);
      for (const s of p.mats) {
        s.mat.opacity = keep ? s.opacity : Math.min(s.opacity, 0.1);
        s.mat.transparent = keep ? s.transparent : true;
        s.mat.depthWrite = keep ? s.depthWrite : false;
        (s.mat.emissive as THREE.Color | undefined)?.copy((s.mat.userData.glow as THREE.Color | undefined) ?? BLACK);
        s.mat.needsUpdate = true;
      }
      this.castShadows(p, keep);
    }
  }

  highlight(id: string | null): void {
    this.highlighted = id;
    this.focusIds = null;
    for (const [pid, p] of this.parts) {
      for (const s of p.mats) {
        if (id === null) {
          s.mat.opacity = s.opacity;
          s.mat.transparent = s.transparent;
          s.mat.depthWrite = s.depthWrite;
          (s.mat.emissive as THREE.Color | undefined)?.copy((s.mat.userData.glow as THREE.Color | undefined) ?? BLACK);
        } else if (pid === id) {
          s.mat.opacity = Math.max(s.opacity, s.transparent ? 0.55 : 1);
          s.mat.transparent = s.transparent;
          s.mat.depthWrite = s.depthWrite;
          (s.mat.emissive as THREE.Color | undefined)?.copy(ACCENT).multiplyScalar(0.45);
        } else {
          s.mat.transparent = true;
          s.mat.opacity = Math.min(s.opacity, 0.14);
          s.mat.depthWrite = false;
          (s.mat.emissive as THREE.Color | undefined)?.copy((s.mat.userData.glow as THREE.Color | undefined) ?? BLACK);
        }
        s.mat.needsUpdate = true;
      }
      this.castShadows(p, id === null || pid === id);
    }
  }

  highlightedId(): string | null {
    return this.highlighted;
  }

  /** Bounding sphere with everything fully exploded (camera fitting for the exploded view). */
  explodedSphere(): THREE.Sphere {
    const saved = [...this.parts.values()].map((p) => [p.explodeP, p.groupP]);
    for (const p of this.parts.values()) {
      p.explodeP = 1;
      p.groupP = p.def.explode.group ? 1 : 0;
    }
    this.applyPose();
    const s = this.boundingSphere();
    [...this.parts.values()].forEach((p, i) => ([p.explodeP, p.groupP] = saved[i]));
    this.applyPose();
    return s;
  }

  /**
   * The part a tap is meant for. See-through surfaces (the clear cover, parts faded around a selection, the
   * faded housing) let the tap through to the part behind them; only if nothing else is there do they count.
   */
  pickPart(hits: THREE.Intersection[]): string | null {
    let fallback: string | null = null;
    for (const hit of hits) {
      if (hit.object.userData.isCap) continue;
      const id = this.partIdOf(hit.object);
      if (!id) continue;
      fallback ??= id;
      const p = this.parts.get(id)!;
      const st = p.mats.find((s) => s.mat === (hit.object as THREE.Mesh).material);
      const seeThrough = !!st && st.transparent && st.opacity < 0.6;
      const faded = this.highlighted !== null && this.highlighted !== id && !!p.def.fixed;
      if (!seeThrough && !faded) return id;
    }
    return fallback;
  }

  private focusIds: string[] | null = null;

  /** The parts kept by the last focus() (null: none, or a highlight replaced it). */
  focused(): string[] | null {
    return this.focusIds;
  }

  private idTarget: THREE.WebGLRenderTarget | null = null;
  private idMats: THREE.MeshBasicMaterial[] = [];

  /**
   * Parts that can really be seen from the camera, each with a point on its visible surface (in the part's
   * own, non-spinning frame) to point a label at. Found with a small off-screen render in which every part
   * has its own flat colour; see-through surfaces (the clear cover) are left out of it, so what is behind
   * them counts as visible. Parts hidden inside the housing get no label.
   */
  visibleAnchors(renderer: THREE.WebGLRenderer, camera: THREE.Camera, only: string[] | null = null, minPixels = 4): { id: string; local: THREE.Vector3 }[] {
    const W = 200;
    const canvas = renderer.domElement;
    const H = Math.max(8, Math.round((W * canvas.height) / Math.max(1, canvas.width)));
    if (!this.idTarget) this.idTarget = new THREE.WebGLRenderTarget(W, H);
    else if (this.idTarget.height !== H) this.idTarget.setSize(W, H);
    const parts = [...this.parts.entries()];
    // Flat-colour materials: red channel = index + 1.
    while (this.idMats.length < parts.length) {
      const i = this.idMats.length;
      this.idMats.push(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((i + 1) / 255, 0, 0, THREE.LinearSRGBColorSpace), toneMapped: false }));
    }
    const solid = (p: PartInstance, m: THREE.Mesh): boolean => {
      const st = p.mats.find((s) => s.mat === m.material);
      return !(st && st.transparent && st.opacity < 0.6);
    };
    const owner = new Map<THREE.Object3D, number>();
    // Parts outside `only` are left out (faded on screen), so they hide nothing.
    parts.forEach(([id, p], i) => {
      if (p.wrapper.visible && (!only || only.includes(id))) for (const m of p.meshes) if (solid(p, m)) owner.set(m, i);
    });
    const saved: [THREE.Object3D, boolean, THREE.Material | THREE.Material[] | undefined][] = [];
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!(m.isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite)) return;
      const i = owner.get(o);
      saved.push([o, o.visible, m.material]);
      if (i === undefined) o.visible = false;
      else m.material = this.idMats[i];
    });
    const prevTarget = renderer.getRenderTarget();
    const prevColor = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.idTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(this.root, camera);
    const px = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(this.idTarget, 0, 0, W, H, px);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevColor, prevAlpha);
    renderer.shadowMap.autoUpdate = prevShadow;
    for (const [o, vis, mat] of saved) {
      o.visible = vis;
      if (mat) (o as THREE.Mesh).material = mat;
    }

    // Pixels of each part: count and centroid, then the part's own pixel nearest to the centroid.
    const n = parts.length;
    const cnt = new Float64Array(n + 1);
    const sx = new Float64Array(n + 1);
    const sy = new Float64Array(n + 1);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = px[(y * W + x) * 4];
        if (k > 0 && k <= n) {
          cnt[k]++;
          sx[k] += x;
          sy[k] += y;
        }
      }
    }
    const best = new Float64Array(n + 1).fill(Infinity);
    const bx = new Int32Array(n + 1);
    const by = new Int32Array(n + 1);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = px[(y * W + x) * 4];
        if (!(k > 0 && k <= n) || cnt[k] < minPixels) continue;
        const d = (x - sx[k] / cnt[k]) ** 2 + (y - sy[k] / cnt[k]) ** 2;
        if (d < best[k]) {
          best[k] = d;
          bx[k] = x;
          by[k] = y;
        }
      }
    }
    // The world point under that pixel, kept in the part's frame so the label follows the part.
    const out: { id: string; local: THREE.Vector3 }[] = [];
    const rc = new THREE.Raycaster();
    for (let k = 1; k <= n; k++) {
      if (cnt[k] < minPixels) continue;
      const [id, p] = parts[k - 1];
      rc.setFromCamera(new THREE.Vector2(((bx[k] + 0.5) / W) * 2 - 1, ((by[k] + 0.5) / H) * 2 - 1), camera);
      const hit = rc.intersectObjects(p.meshes.filter((m) => solid(p, m)), false)[0];
      const world = hit ? hit.point : new THREE.Box3().setFromObject(p.content).getCenter(new THREE.Vector3());
      out.push({ id, local: p.wrapper.worldToLocal(world.clone()) });
    }
    return out;
  }

  /** A point kept by visibleAnchors, back in world coordinates (where the part is now). */
  anchorWorld(id: string, local: THREE.Vector3): THREE.Vector3 | null {
    const p = this.parts.get(id);
    if (!p || !p.wrapper.visible) return null;
    p.wrapper.updateMatrixWorld();
    return p.wrapper.localToWorld(local.clone());
  }

  /** Objects to raycast for picking (visible parts only). */
  pickables(): THREE.Object3D[] {
    return [...this.parts.values()].filter((p) => p.wrapper.visible).map((p) => p.wrapper);
  }

  partIdOf(obj: THREE.Object3D | null): string | null {
    let o: THREE.Object3D | null = obj;
    while (o) {
      if (typeof o.userData.partId === 'string') return o.userData.partId;
      o = o.parent;
    }
    return null;
  }

  /** Assembly game: shows or hides a part. `animate` slides it in from its explode offset. */
  setInstalled(id: string, installed: boolean, animate = false): void {
    const p = this.parts.get(id);
    if (!p) return;
    p.wrapper.visible = installed;
    if (installed && animate) {
      p.away = 1;
      p.awayTarget = 0;
    } else {
      p.away = 0;
      p.awayTarget = 0;
    }
    this.applyPose();
  }

  /** The same for many parts at once, without the move. */
  setInstalledAll(ids: string[], installed: (id: string) => boolean): void {
    for (const id of ids) {
      const p = this.parts.get(id);
      if (!p) continue;
      p.wrapper.visible = installed(id);
      p.away = p.awayTarget = 0;
    }
    this.applyPose();
  }

  /** Assembly game: translucent pulsing preview of where a part goes. */
  showGhost(id: string | null): THREE.Object3D | null {
    if (this.ghost) {
      this.ghost.obj.removeFromParent();
      this.ghost.obj.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      this.ghost.mat.dispose();
      this.ghost = null;
    }
    if (!id) return null;
    const p = this.parts.get(id);
    if (!p) return null;
    const mat = new THREE.MeshBasicMaterial({
      color: ACCENT,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    let content: THREE.Object3D;
    if (this.shared) {
      // The built part again, all in the ghost's material.
      content = copyPart(lightPart(this.mech, p.def));
      for (const m of meshesOf(content)) m.material = mat;
    } else content = new THREE.Group().add(p.def.build({ materials: createGhostKit(mat) }));
    const obj = new THREE.Group();
    obj.add(content);
    obj.userData.ghostFor = id;
    obj.renderOrder = 10;
    p.wrapper.parent!.add(obj);
    this.ghost = { id, obj, mat, t: 0 };
    this.applyPose();
    return obj;
  }

  ghostObject(): THREE.Object3D | null {
    return this.ghost?.obj ?? null;
  }

  /** World-space centre of a part in its installed position. */
  partCenter(id: string): THREE.Vector3 {
    const p = this.parts.get(id);
    const v = new THREE.Vector3();
    if (!p) return v;
    const obj = this.ghost?.id === id ? this.ghost.obj : p.wrapper;
    this.root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(obj).getCenter(v);
  }

  dispose(): void {
    void this.paintStress(null);
    this.stressLook?.dispose();
    this.wear(null);
    this.batch?.dispose();
    this.batch = null;
    this.showGhost(null);
    this.idTarget?.dispose();
    this.idMats.forEach((m) => m.dispose());
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // Caps share their part's geometry; a loaded model's geometry is shared by every scene that shows it.
      if (!m.userData.isCap && !m.geometry.userData.keep) m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.root.removeFromParent();
  }

  get mechanism(): Mechanism {
    return this.mech;
  }
}

/** Curved arrow around the Z axis (counter-clockwise), radius r. */
function makeArrow(r: number): THREE.Mesh {
  const arc = 1.45 * Math.PI;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (arc * i) / 40;
    pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0));
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 1.3, 8, false);
  const cone = new THREE.ConeGeometry(3.4, 9, 14);
  // Cone points along +Y by default; tangent at the arc end is (-sin a, cos a).
  cone.rotateZ(arc);
  cone.translate(r * Math.cos(arc), r * Math.sin(arc), 0);
  const g = merge([tube, cone]);
  const mat = new THREE.MeshStandardMaterial({
    color: ACCENT,
    emissive: ACCENT,
    emissiveIntensity: 0.5,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.raycast = () => undefined;
  return mesh;
}

export type { Vec3 };
