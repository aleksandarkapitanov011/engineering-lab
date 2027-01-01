/**
 * Data model for a mechanism module. The app shell only talks to these types,
 * so a new mechanism is a new folder that exports a `Mechanism` object.
 */
import type * as THREE from 'three';
import type { MaterialKit } from '../three/materials';
import type { LessonDef } from './education';

export type Vec3 = [number, number, number];

/** Localised content text. `bg` is required; other languages fall back to `bg`. */
export interface LText {
  bg: string;
  en?: string;
}

export interface PartDimension {
  label: LText;
  value: string;
}

export interface PartMeta {
  name: LText;
  /** Short name for the callout labels on the model (defaults to `name`). */
  label?: LText;
  material: LText;
  func: LText;
  dims: PartDimension[];
}

export interface ExplodeSpec {
  /** Offset when fully exploded (mm). In the body frame, or the spinning frame if `frame === 'spin'`. */
  offset: Vec3;
  /** Lower orders move first when exploding and return last. */
  order: number;
  frame?: 'body' | 'spin';
  /**
   * Sub-assembly move (body frame, at its own order): e.g. everything on a shaft first lifts out of the
   * housing together, then comes apart along the shaft with `offset`.
   */
  group?: { offset: Vec3; order: number };
}

export interface PartBuildContext {
  materials: MaterialKit;
}

export interface PartDef {
  id: string;
  meta: PartMeta;
  /** Builds the part in its own local frame. For body parts, local +Z is the body axis. */
  build(ctx: PartBuildContext): THREE.Object3D;
  /** Kinematic body it rotates with. Undefined = static, placed in world coordinates. */
  body?: string;
  /** Position in the body frame (body parts: keep x = y = 0, i.e. on the axis). */
  position: Vec3;
  /** Named children that spin at another factor of the body speed (e.g. bearing balls, outer ring). */
  spin?: Record<string, number>;
  /** false: the part throws no shadow (parts hidden inside a housing: they would only cost a shadow pass). */
  castShadow?: boolean;
  explode: ExplodeSpec;
  /** Direction the part slides in from during the assembly game (body frame). Defaults to explode.offset. */
  approach?: Vec3;
  /** Pre-installed in the assembly game (e.g. base plate). */
  fixed?: boolean;
  /**
   * Custom motion instead of spinning with the body: called every frame with the body angle (rad) and the
   * part's built object (e.g. chain links running round their sprockets).
   */
  drive?(obj: THREE.Object3D, angle: number): void;
}

/** See Mechanism.closer: the model, the names of the two buttons, and their icons (inline SVG markup). */
export interface CloserDef {
  mechanism: Mechanism;
  label: LText;
  back: LText;
  /** Input speed it opens with (default: as every model, a third of the largest). */
  startRpm?: number;
  icon: string;
  backIcon: string;
}

/** The colours the Model tab offers for the paint of a mechanism, and the materials that take them. */
export interface PaintDef {
  materials: string[];
  /** The first one is the model's own colour. */
  colors: { name: LText; hex: string }[];
}

/**
 * A motion the Model tab can play on the assembled mechanism (e.g. the rear wheel riding over a bump): parts and
 * kinematic bodies are gathered into rigs that pose() moves; it may also move details inside a part.
 */
/** A place of the camera for a motion: what it looks at, from which side, and the size of what to frame (scene units). */
export interface MotionView {
  target: Vec3;
  dir: Vec3;
  radius: number;
}

export interface MotionDef {
  id: string;
  label: LText;
  /** Shown under the model while the motion plays. */
  caption?: LText;
  /** Optional: a caption that changes with time t (e.g. the stage of a working cycle with its numbers); wins over `caption`. */
  captionAt?(t: number): LText;
  /** Optional: where the camera turns when the motion starts (radius: size of what to frame, mm). */
  view?: MotionView;
  /**
   * Optional: where the camera looks at time t. It goes round to each new view (the same object = the same view),
   * until the reader turns the model by hand: then it stays with them until the motion is started again. Wins over `view`.
   */
  viewAt?(t: number): MotionView;
  /** Name of the button's icon (ui/icons.ts); a bump by default. */
  icon?: string;
  /** Groups of parts (and kinematic bodies with all their parts) that move together. */
  rigs: { id: string; parts: string[]; bodies?: string[] }[];
  /** One run, s: it loops while the button is on. */
  duration: number;
  /**
   * The pose at time t (t = 0 is the rest pose): sets each rig's transform (scene units, in the mechanism's
   * frame) and anything inside the parts. `part` gives the object a part's builder made.
   */
  pose(t: number, rig: (id: string) => THREE.Object3D | undefined, part: (id: string) => THREE.Object3D | undefined): void;
  /**
   * Optional: kinematic bodies that turn at another speed at time t, as a multiple of their own (e.g. the
   * output shaft and the wheels in another gear). They go back to 1 when the motion stops.
   */
  rates?(t: number): Record<string, number>;
}

/** An extra button in the Model tab that takes a group of parts away: see-through first, then off. */
export interface PartToggle {
  id: string;
  label: LText;
  parts: string[];
}

export interface KinematicBody {
  id: string;
  label: LText;
  /** Origin of the rotation axis in world coordinates (mm). */
  origin: Vec3;
  /** Unit vector of the rotation axis in world coordinates. */
  axis: Vec3;
  /** Where to draw the rotation direction arrow, in the body frame. */
  arrow?: { z: number; radius: number };
}

export type KinematicLink =
  | { kind: 'external-gear'; from: string; to: string; zFrom: number; zTo: number }
  | { kind: 'internal-gear'; from: string; to: string; zFrom: number; zTo: number }
  | { kind: 'coupling'; from: string; to: string };

export interface Kinematics {
  input: string;
  output: string;
  bodies: KinematicBody[];
  links: KinematicLink[];
}

/** One way of mounting / removing a part, offered in the assembly game. */
export interface ToolChoice {
  label: LText;
  ok: boolean;
  /** Why it is right or wrong (shown after the choice). */
  why: LText;
}

export interface AssemblyStep {
  partId: string;
  /** Part ids that must already be installed. */
  requires: string[];
  /** Explains WHY the order matters; shown when the user tries too early. */
  hint: LText;
  /** Explains why the part cannot come off yet (disassembly). Defaults to a generic text. */
  removeHint?: LText;
  /** Ways to mount the part; the player picks one. At least one has ok = true. */
  mount?: ToolChoice[];
  /** Ways to remove the part in the disassembly game. */
  dismount?: ToolChoice[];
  /**
   * A part that nothing physically forces into place (e.g. a key): once `lockedBy` is installed
   * without it, it can no longer go in and the machine is finished without it. The consequence is
   * shown when the finished mechanism runs: the parts in `stops` stand still.
   */
  optional?: { lockedBy: string; consequence: LText; stops: string[] };
}

export interface AssemblyDef {
  steps: AssemblyStep[];
  /** Target time in seconds for three stars (with zero mistakes). */
  parTimeSec: number;
}

export interface DrawingNote {
  title: LText;
  body: LText;
}

export interface DrawingDef {
  id: string;
  title: LText;
  /** Returns SVG markup. Elements with `data-note="key"` are tappable and explained by `notes[key]`. */
  render(): string;
  notes: Record<string, DrawingNote>;
}

export interface IllustrationHandle {
  start(): void;
  stop(): void;
  dispose(): void;
}

/** Handwritten extras rendered around a theory page in the notebook. */
export interface TheoryAnnotations {
  /** Caption under the taped-in figure, e.g. "фиг. 3 – ...". */
  caption?: LText;
  /** Short remark next to the formula with an arrow pointing at it. */
  formulaNote?: LText;
  /** Yellow sticky note with a tip. */
  sticky?: LText;
  /** Red-pen warning. */
  warning?: LText;
}

export interface TheoryPage {
  id: string;
  title: LText;
  /**
   * 3–5 short sentences. Light notebook markup is supported:
   * ==highlighter==, __red underline__, **ink bold**, ((circled)).
   */
  sentences: LText[];
  annotations?: TheoryAnnotations;
  /** Plain text / light HTML for one key formula. */
  formula: string;
  illustration(host: HTMLElement): IllustrationHandle;
}

export interface QuizQuestion {
  q: LText;
  options: LText[];
  correct: number;
  explain: LText;
}

export interface CameraSpec {
  target: Vec3;
  /** Directions (not positions) from the target; distance is fitted to the model. */
  views: { iso: Vec3; front: Vec3; top: Vec3; side: Vec3 };
}

/** Live readout shown in the Model tab. */
export interface Readout {
  label: LText;
  value(speeds: Map<string, number>): string;
  /** Optional rotation sense to show as an icon: 1 = counter-clockwise, -1 = clockwise (seen from the front). */
  sign?(speeds: Map<string, number>): number;
}

/** A tunable design parameter in the parameter lab. */
export interface LabParam {
  id: string;
  label: LText;
  /** 'choice' picks from `options` (e.g. a standard series), 'range' is a slider. */
  kind: 'range' | 'choice';
  min?: number;
  max?: number;
  step?: number;
  options?: number[];
  default: number;
  format?(v: number): string;
  hint?: LText;
}

export interface LabPreset {
  label: LText;
  values: Record<string, number>;
}

export interface LabValue {
  label: LText;
  value: string;
}

export interface LabWarning {
  level: 'ok' | 'info' | 'warn' | 'error';
  text: LText;
}

export interface LabResult {
  values: LabValue[];
  warnings: LabWarning[];
  /** The mechanism regenerated for these parameters (shown in the Model tab). */
  mechanism: Mechanism;
}

/** Optional "what if" lab: change design parameters and see the regenerated model and checks. */
export interface LabDef {
  title: LText;
  intro: LText;
  params: LabParam[];
  presets: LabPreset[];
  evaluate(values: Record<string, number>): LabResult;
}

/** A force arrow drawn in the 3D view (world coordinates, mm and N). */
export interface ForceArrow {
  /** Application point. */
  at: Vec3;
  /** Direction of the force (need not be normalised). */
  dir: Vec3;
  magnitude: number;
  label: string;
  color: string;
  /** 'from': the arrow starts at `at`. 'to': the arrow head stops `gap` mm before `at` (pushing on it). */
  mode?: 'from' | 'to';
  gap?: number;
  /** Where the label sits along the arrow, 0 = tail, 1 = beyond the tip (default). */
  labelAt?: number;
  /** Group id (see ForcesDef.groups): only the arrows of the chosen group are drawn. */
  group?: string;
}

/** One line of a strength check: stress vs. limit and the resulting safety factor. */
export interface StrengthCheck {
  label: LText;
  /** Short formula shown under the label. */
  formula: string;
  stress: number;
  limit: number;
  unit: string;
  safety: number;
  required: number;
  note?: LText;
}

export interface ForcesResult {
  values: LabValue[];
  checks: StrengthCheck[];
  arrows: ForceArrow[];
  warnings: LabWarning[];
}

export interface ForceGroup {
  id: string;
  label: LText;
  focus?: string[];
  view?: { target: Vec3; dir: Vec3; radius: number };
}

/** Optional forces & strength panel for the Model tab. `inputRpm` comes from the speed slider. */
export interface ForcesDef {
  title: LText;
  intro: LText;
  params: LabParam[];
  /** Colour legend of the arrows; the default shows Ft, Fr and the reactions. */
  legend?: { color: string; label: LText }[];
  /**
   * Groups the arrows can be shown in (one at a time, so they do not crowd each other). Each group may keep
   * some parts in focus (the rest fades) and turn the camera to it. A group without arrows of its own
   * (e.g. id 'all') shows every arrow.
   */
  groups?: ForceGroup[];
  evaluate(values: Record<string, number>, inputRpm: number): ForcesResult;
  /** Size of the arrows and their labels (1 by default; more for a big model such as a whole bike). */
  arrowScale?: number;
  /**
   * The arrows are drawn on the model at rest (every body at angle 0), e.g. on a key that turns with its shaft:
   * the model stops there while the panel is open.
   */
  still?: boolean;
}

/** Overlay drawn on top of the model in the close-up view, synced with the rotation. */
export interface CloseUpOverlay {
  object: THREE.Object3D;
  /** Called every frame with the current input-shaft angle (rad). Returns the live count (see CloseUpDef.countLabel). */
  update(inputAngle: number): { contacts: number };
  dispose(): void;
}

/** Optional close-up of the working zone (e.g. the gear mesh) with a live overlay. */
export interface CloseUpDef {
  title: LText;
  /** Name of the tool button (“Mesh” by default, for the gear drives); e.g. “Thread”. */
  button?: LText;
  intro: LText;
  /** What the live count of the overlay means (“tooth pairs in contact right now” by default). */
  countLabel?: LText;
  camera: { target: Vec3; dir: Vec3; radius: number };
  /** Parts kept fully visible in the close-up; the rest is faded so it does not hide the zone. */
  focusParts?: string[];
  /** Legend of the overlay colours; the default names the spur-gear items (active path, contact, base and pitch circles). */
  legend?: { color: string; label: LText; dot?: boolean }[];
  createOverlay(): CloseUpOverlay;
  facts(inputRpm: number): LabValue[];
}

/** Stress field of one part. `stress(p)` gets a point in the part's frame (body frame for rotating parts). */
export interface StressField {
  partId: string;
  /** Allowable stress used for the utilisation colour scale, MPa. */
  allowable: number;
  stress(p: Vec3): number;
}

/** A 2D plot drawn in the panel (e.g. the finite element mesh of a tooth). */
export interface StressPlot {
  label: LText;
  /** `colour(t)` maps a normalised value 0…1 (the plot chooses its own scale) to a CSS colour. */
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, colour: (t: number) => string): void;
}

export interface StressResult {
  fields: StressField[];
  checks: StrengthCheck[];
  plots: StressPlot[];
  values: LabValue[];
  warnings: LabWarning[];
}

/** Optional stress analysis (FEM / analytical) that colours the 3D parts. */
export interface StressDef {
  title: LText;
  intro: LText;
  params: LabParam[];
  /** What the plots show (under them); none: the default note on the tooth models of the gear drives. */
  note?: LText;
  /** Heading over the plots (“Finite element mesh” by default, for the tooth models). */
  plotsTitle?: LText;
  /** `bodyAngles`: current rotation of each kinematic body (rad), to find e.g. the loaded tooth. */
  evaluate(values: Record<string, number>, inputRpm: number, bodyAngles: Record<string, number>): StressResult;
}

/** What the flow section shows now. */
export interface FlowState {
  /** km/h. */
  speed: number;
  /** Id of a FlowView. */
  view: string;
  /** One colour scale for every speed (the colours grow with it), or a scale that follows the speed. */
  fixed: boolean;
  /** Streamlines shown. */
  lines: boolean;
}

/** One picture of the flow (e.g. the pressure on the surface, a slice of the speed). */
export interface FlowView {
  id: string;
  label: LText;
  hint?: LText;
  camera: { dir: Vec3; target: Vec3; radius: number };
}

/** A colour scale: labels spread evenly from the first colour to the last. */
export interface FlowLegend {
  title: LText;
  labels: string[];
}

export interface FlowResult {
  legends: FlowLegend[];
  /** The two main ones first: they stand right under the speed. */
  values: LabValue[];
  warnings: LabWarning[];
  plots: StressPlot[];
}

/** The flow in 3D. `skin` is worn by every part of the model; the parts in `hidden` are not drawn meanwhile. */
export interface FlowOverlay3D {
  object: THREE.Object3D;
  skin: THREE.Material;
  hidden: string[];
  set(state: FlowState): void;
  /** Where the model stands (it may be lifted onto its floor). */
  place(origin: THREE.Vector3): void;
  /** Returns true while something moves. */
  update(dt: number): boolean;
  dispose(): void;
}

/** Optional flow analysis (CFD) of the air round the mechanism, at the speed the user picks. */
export interface FlowDef {
  title: LText;
  intro: LText;
  /** How it was calculated and what is simplified (after `load`). */
  note(): LText;
  speed: LabParam;
  views: FlowView[];
  /** Whether a view starts with streamlines. */
  lines(view: string): boolean;
  /** How many times slower than real the marks on the streamlines move. */
  slowed: number;
  /** The file with the calculated flow (kept with the model by its Download button). */
  file: string;
  /** Fetches it, when the section is first opened. */
  load(): Promise<void>;
  /** After `load`. */
  evaluate(state: FlowState): FlowResult;
  createOverlay(): FlowOverlay3D;
}

/** A part shown by its temperature: where on the temperature map (0…1, 0…1) a point of its body frame falls; null: not worked out. */
export interface HeatField {
  partId: string;
  place(p: Vec3): [number, number] | null;
}

/** A plot of the heat section. `moving`: it changes with the time (s) shown, so it is drawn again and again while that runs. */
export interface HeatPlot {
  label: LText;
  moving: boolean;
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, colour: (t: number) => string, time: number): void;
}

/** One calculated case: temperatures over time. */
export interface HeatRun {
  /** Length, and the moment shown first, s. */
  duration: number;
  start: number;
  /** Temperatures (°C) at the two ends of the colour scale. */
  range: [number, number];
  /** The same array as long as the parts stay the same: only the map is exchanged then. */
  fields: HeatField[];
  map: { w: number; h: number };
  /** Fills the map (row by row, °C) for a moment. */
  temperatures(time: number, out: Float32Array): void;
  /** Numbers at a moment, and of the whole case. */
  now(time: number): LabValue[];
  values: LabValue[];
  warnings: LabWarning[];
  plots: HeatPlot[];
  /** Takes a little longer: asked for after the rest is shown and `prepare` is done. */
  checks(): StrengthCheck[];
}

/** Optional heat analysis: how parts warm up and cool down. */
export interface HeatDef {
  title: LText;
  /** One at a time is chosen in the panel; the first is shown at once. */
  cases: HeatCase[];
}

export interface HeatCase {
  id: string;
  label: LText;
  intro: LText;
  /** How it was calculated and what is simplified. */
  note: LText;
  params: LabParam[];
  /** The camera looks at the warm parts from here. */
  dir: Vec3;
  /** What the checks and the still plots need once, whatever the parameters: worked out step by step, so the page goes on. */
  prepare?(): Iterable<void>;
  /** `bodyAngles`: as the kinematic bodies stand now (rad) – the parts are coloured where they are. */
  run(values: Record<string, number>, bodyAngles: Record<string, number>): HeatRun;
}

/** What a setting does, worked out for the chosen group of a SetupDef. */
export interface SetupRun {
  values: LabValue[];
  /** The verdict in plain words. */
  warnings: LabWarning[];
  /** `time` of a moving plot is the time of the motion (s, 0 … its duration). */
  plots: HeatPlot[];
}

/**
 * Optional setup tool: things its user sets on the finished machine (springs, screws, a load) and a motion that shows
 * what they do. Unlike the parameter lab the machine itself stays the same.
 */
export interface SetupDef {
  title: LText;
  intro: LText;
  /** How it was calculated and what is simplified. */
  note: LText;
  /** Settings of one group (e.g. the front, the rear) are shown at a time, then those they share. Ids are unique over all of them. */
  groups: { id: string; label: LText; params: LabParam[] }[];
  params: LabParam[];
  presets: LabPreset[];
  /** Plays while the section is open: it shows the values of the last `run`. */
  motion: MotionDef;
  /** The camera looks at `target` from here; `zoom` > 1 brings it nearer than the whole-model views. */
  view: { dir: Vec3; target: Vec3; zoom: number };
  run(values: Record<string, number>, group: string): SetupRun;
}

/** Pose override of a kinematic body (e.g. a mounting error): where its axis is and an extra rotation. */
export interface BodyPose {
  /** A point on the axis (world, mm). */
  origin: Vec3;
  axis: Vec3;
  /** Extra rotation about the axis added to the kinematic angle (rad). */
  phase: number;
}

/** 3D overlay of the mounting-error view, synced with the rotation. */
export interface MountingOverlay {
  object: THREE.Object3D;
  update(inputAngle: number): void;
  dispose(): void;
}

export interface MountingResult {
  values: LabValue[];
  warnings: LabWarning[];
  /** Body poses that show the error in 3D (bodies not listed stay nominal). */
  poses: Record<string, BodyPose>;
  /** 2D drawing in the panel (e.g. the contact pattern on the flanks). */
  plot: StressPlot;
  createOverlay(): MountingOverlay;
}

/** Optional "mounting errors" view: wrong centre distance, inclined or skewed shafts. */
export interface MountingDef {
  title: LText;
  /** Name of the tool button (“Mounting” by default). */
  button?: LText;
  intro: LText;
  params: LabParam[];
  presets: LabPreset[];
  camera: { target: Vec3; dir: Vec3; radius: number };
  focusParts?: string[];
  /** Heading and explanation of the pattern plot; the defaults describe the spur-gear plot. */
  patternTitle?: LText;
  patternNote?: LText;
  /** Colour key under the plot; by default the contact-pattern scale and colours of the gear drives. */
  patternLegend?: { color: string; label: LText }[];
  evaluate(values: Record<string, number>, inputRpm: number): MountingResult;
}

/** One workpiece to inspect in the measuring exercise. */
export interface MeasureSample {
  /** True value of the measured size (mm, a multiple of the instrument resolution). */
  actual: number;
  /** Id of the correct verdict. */
  verdict: string;
  /** Explanation shown after the decision. */
  explain: LText;
}

/** 3D instrument placed on the part, synced with the reading. */
export interface MeasureOverlay {
  object: THREE.Object3D;
  /** `reading`: current opening of the instrument (mm); `actual`: true size of the workpiece. */
  update(bodyAngles: Record<string, number>, reading: number, actual: number): void;
  dispose(): void;
}

/** Optional measuring exercise: close the instrument on the part, read the scale, accept or reject. */
export interface MeasureDef {
  title: LText;
  intro: LText;
  /** What is measured, e.g. "W₃ – размер през 3 зъба". */
  quantity: LText;
  /** What one workpiece of the batch is called (“Gear” by default). */
  piece?: LText;
  /** Drawing specification: nominal size with upper / lower deviation (mm). */
  spec: { nominal: number; es: number; ei: number };
  /** Instrument resolution and measuring range (mm). */
  resolution: number;
  range: [number, number];
  /** An inside micrometer in a bore: it opens onto the part, so it touches when the reading reaches the size from below. */
  inside?: boolean;
  verdicts: { id: string; label: LText }[];
  samples(count: number, rng: () => number): MeasureSample[];
  camera: { target: Vec3; dir: Vec3; radius: number };
  focusParts?: string[];
  createOverlay(): MeasureOverlay;
}

/** A part coloured in a study view; the parts not named fade. */
export interface StudyMark {
  partId: string;
  /** CSS hex colour, e.g. '#ff5a3c'. */
  color: string;
}

export interface StudyResult {
  values: LabValue[];
  warnings: LabWarning[];
  checks: StrengthCheck[];
  plots: StressPlot[];
  /** Parts coloured in 3D (e.g. the one that has broken); none: the model keeps its look. */
  marks?: StudyMark[];
}

/**
 * An extra study of the model in the Model tab – the overload (what gives way first as the load grows) and the
 * fatigue (the Wöhler curve and the life): parameters, plots, checks and coloured parts.
 */
export interface StudyDef {
  title: LText;
  intro: LText;
  params: LabParam[];
  presets?: LabPreset[];
  /** Heading over the plots and the note under them. */
  plotsTitle?: LText;
  note?: LText;
  /** The study opens with the model cut open (e.g. a bolt inside its plates). */
  section?: boolean;
  /** Where the camera looks while the study is open; none: the whole model. */
  view?: { target: Vec3; dir: Vec3; radius: number };
  evaluate(values: Record<string, number>, inputRpm: number): StudyResult;
}

export interface Mechanism {
  kind: 'mechanism';
  /** Catalogue folder (CategoryDef id). */
  category: string;
  /** Optional measuring exercise. */
  measure?: MeasureDef;
  /** Optional mounting-error view. */
  mounting?: MountingDef;
  /** Optional overload study: the load grows until something gives way. */
  overload?: StudyDef;
  /** Optional fatigue study: the Wöhler curve of the critical spot and the life. */
  fatigue?: StudyDef;
  /** Optional stress analysis that colours the parts. */
  stress?: StressDef;
  /** Optional flow analysis (CFD) of the air round it. */
  flow?: FlowDef;
  /** Optional heat analysis: parts that warm up and cool down. */
  heat?: HeatDef;
  /** Optional close-up of the working zone with a live overlay. */
  closeUp?: CloseUpDef;
  /** Optional parameter lab for the Model tab. */
  lab?: LabDef;
  /** Optional setup tool: settings, a verdict and a motion that shows what they do. */
  setup?: SetupDef;
  /** Motions the Model tab can play (e.g. the suspension over a bump). */
  motions?: MotionDef[];
  /** Buttons that make groups of parts see-through or take them off (e.g. the fairings of a motorcycle). */
  toggles?: PartToggle[];
  /** Optional colour panel in the Model tab: repaints every material named here (e.g. the bodywork). */
  paint?: PaintDef;
  /**
   * Loads what the part builders need (e.g. a GLB model) before any scene of this mechanism is built.
   * Resolves at once when it is already loaded.
   */
  preload?(onProgress?: (loaded: number, total: number) => void): Promise<void>;
  /** Short facts about the mechanism, shown while its model loads. */
  loadingTips?: LText[];
  /** Author of a model taken from elsewhere (e.g. a CC BY licence): shown with a link under “Licences” on the home screen. */
  credit?: { text: LText; href: string };
  /**
   * Detailed models of assemblies of this machine (e.g. the engine of an aircraft): for each the Model tab shows a
   * button that opens it alone, in the same tab and with the same tools, and one that leads back. It is a mechanism of
   * its own, outside the catalogue; what it preloads is loaded only when it is opened.
   */
  closer?: CloserDef[];
  /** Optional forces & strength check for the Model tab. */
  forces?: ForcesDef;
  id: string;
  title: LText;
  subtitle: LText;
  /** Inline SVG markup used on the catalogue card. */
  thumbnail: string;
  pro?: boolean;
  /** Shown as the big card at the top of the home screen (the last featured one wins). */
  featured?: boolean;
  parts: PartDef[];
  kinematics: Kinematics;
  readouts: Readout[];
  assembly: AssemblyDef;
  drawings: DrawingDef[];
  theory: TheoryPage[];
  quiz: QuizQuestion[];
  /**
   * Optional lesson at three levels (docs/education-framework.md): the Theory tab adds its sections, formulas,
   * worked examples and exercises after the notebook pages, and its quiz replaces `quiz` at the chosen level.
   */
  lesson?: LessonDef;
  camera: CameraSpec;
  /** Section plane: keeps points where normal·p + constant >= 0. */
  section: { normal: Vec3; constant: number };
  /** Max input speed for the slider, rpm; 0: nothing turns, and the Model tab shows no speed. */
  maxInputRpm: number;
  /**
   * The slider's value shown in a quantity of the machine's own instead of the input's rpm (a vehicle's road
   * speed): its name, unit and value at an input speed of `rpm`. The slider still sets the input in rpm.
   */
  inputDisplay?: { label: LText; unit: LText; value(rpm: number): number };
  /** Picture for the catalogue card; by default the whole model from the iso view. */
  preview?: Preview3D;
  /** Photo for the notebook cover; by default the moving parts without the housing. */
  cover?: Preview3D;
  /** Hand-drawn sketch for the notebook cover (SVG markup, in the current language); default: a 3D photo. */
  coverSketch?: () => string;
}

/** A 3D picture for a catalogue card: built once, rendered to an image and cached. */
export interface Preview3D {
  build(kit: MaterialKit): THREE.Object3D;
  /** Loads the assets `build` needs first (the picture waits for it). */
  load?(): Promise<void>;
  /** Viewing direction (from the model towards the camera). */
  dir: Vec3;
}

/** A folder of the catalogue (e.g. gear drives, complete mechanisms). */
/**
 * The two parts of the home screen: the complex models (whole machines and vehicles) and the basics (a library
 * of machine elements, gear drives and simple mechanisms to learn from).
 */
export type CatalogSection = 'complex' | 'basics';

export interface CategoryDef {
  id: string;
  title: LText;
  subtitle: LText;
  /** Which part of the home screen lists the folder (default: the basics). */
  section?: CatalogSection;
  /** Inline SVG markup for the folder tile (shown until the 3D picture is ready). */
  thumbnail: string;
  preview?: Preview3D;
}

/** A locked placeholder in the catalogue. */
export interface TeaserEntry {
  kind: 'teaser';
  id: string;
  /** Catalogue folder (CategoryDef id). */
  category: string;
  title: LText;
  subtitle: LText;
  thumbnail: string;
  preview?: Preview3D;
  pro: boolean;
}

export type CatalogEntry = Mechanism | TeaserEntry;
