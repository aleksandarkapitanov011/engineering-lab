/**
 * Close-up of the bending of the shaft: its elastic line drawn over the model, thousands of times larger, in the
 * plane of the tooth force – straight between the bearings no more, the most under the gear, tilted in the
 * bearings and straight on over the ends. The line stays still while the shaft turns through it: a point on the
 * surface under the gear (the dot) goes from the stretched side to the pressed side and back once per turn – the
 * rotating bending that tires a shaft. The live number is the bending stress in that point.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { pointLoadDeflectionAt } from '../../core/engineering';
import { labelSprite } from '../../three/forceArrows';
import { lt } from '../../i18n';
import { E_STEEL, SLOPE_ADM, SPAN, Z, type ShaftJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { line: '#ff9a3c', axis: '#9aa6b2', support: '#3fb6ff', tension: '#ff4d4d', compression: '#3f8cff' };
/** The largest deflection is drawn this many mm long. */
const DRAWN_MAX = 16;

/** The elastic line of the configured shaft: deflection (mm) along the axis, the scale it is drawn at and its direction. */
export function elasticLine(j: ShaftJoint) {
  const y = (x: number): number => pointLoadDeflectionAt(j.F, j.cfg.a, SPAN, E_STEEL, j.cfg.d, x);
  let max = 0;
  for (let i = 0; i <= 400; i++) max = Math.max(max, Math.abs(y(Z.shaftStart + (i / 400) * (Z.shaftEnd - Z.shaftStart))));
  // A round scale, so that the label reads well: 1000, 2000, 5000, 10 000 …
  const raw = DRAWN_MAX / Math.max(max, 1e-9);
  const p = 10 ** Math.floor(Math.log10(raw));
  const scale = [1, 2, 5, 10].map((k) => k * p).filter((s) => s <= raw).pop() ?? p;
  /** The tooth force on the gear: the mating gear behind the shaft presses it down (Ft) and towards the axis (Fr). */
  const dir = new THREE.Vector3(0, -j.Ft, j.Fr).normalize();
  return { y, max, scale, dir };
}

function overlay(j: ShaftJoint): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const { y, scale, dir } = elasticLine(j);
  const at = (x: number): THREE.Vector3 => new THREE.Vector3(x, 0, 0).addScaledVector(dir, y(x) * scale);
  const mat = (color: string): THREE.MeshBasicMaterial => {
    const m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    disposables.push(m);
    return m;
  };
  const add = (o: THREE.Object3D, order = 40): void => {
    o.renderOrder = order;
    root.add(o);
  };
  // The straight axis of the bearings, dashed.
  const axisGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Z.shaftStart - 6, 0, 0), new THREE.Vector3(Z.shaftEnd + 6, 0, 0)]);
  const axisMat = new THREE.LineDashedMaterial({ color: COLORS.axis, dashSize: 4, gapSize: 3, depthTest: false, transparent: true });
  const axisLine = new THREE.Line(axisGeo, axisMat);
  axisLine.computeLineDistances();
  disposables.push(axisGeo, axisMat);
  add(axisLine, 39);
  // The elastic line, as a tube so that it reads at any zoom.
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 120; i++) pts.push(at(Z.shaftStart + (i / 120) * (Z.shaftEnd - Z.shaftStart)));
  const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 1.2, 8, false);
  disposables.push(tubeGeo);
  add(new THREE.Mesh(tubeGeo, mat(COLORS.line)));
  // The supports (the middles of the bearings) and the tangents there, which the bearings must allow.
  const ballGeo = new THREE.SphereGeometry(2.2, 16, 12);
  disposables.push(ballGeo);
  for (const [x, slope, name] of [
    [0, j.slopes.A, 'θA'],
    [SPAN, j.slopes.B, 'θB'],
  ] as [number, number, string][]) {
    const ball = new THREE.Mesh(ballGeo, mat(COLORS.support));
    ball.position.set(x, 0, 0);
    add(ball, 41);
    // The tangent through the support, towards the gear: the line leaves the bearing at the slope θ.
    const t0 = new THREE.Vector3(x, 0, 0);
    const reach = x === 0 ? 34 : -34;
    const tip = new THREE.Vector3(x + reach, 0, 0).addScaledVector(dir, slope * Math.abs(reach) * scale);
    const tGeo = new THREE.BufferGeometry().setFromPoints([t0.clone().addScaledVector(t0.clone().sub(tip), 0.3), tip]);
    const tMat = new THREE.LineBasicMaterial({ color: COLORS.support, depthTest: false, transparent: true });
    disposables.push(tGeo, tMat);
    add(new THREE.Line(tGeo, tMat), 41);
    const label = labelSprite(`${name} = ${nb(slope * 1000, 3)} mrad`, COLORS.support, 5);
    label.position.copy(tip).add(new THREE.Vector3(0, 11, 0));
    disposables.push(label.material, (label.material as THREE.SpriteMaterial).map!);
    add(label, 42);
  }
  // The sag under the gear, with its size.
  const under = at(j.cfg.a);
  const sagLabel = labelSprite(`y = ${nb(j.y * 1000, 1)} µm`, COLORS.line, 5.5);
  sagLabel.position.copy(under).add(new THREE.Vector3(0, -10, 0));
  const scaleLabel = labelSprite(`× ${scale.toLocaleString('en-US').replace(/,/g, ' ')}`, COLORS.axis, 5);
  scaleLabel.position.set(Z.shaftEnd + 4, 9, 0);
  disposables.push(sagLabel.material, (sagLabel.material as THREE.SpriteMaterial).map!, scaleLabel.material, (scaleLabel.material as THREE.SpriteMaterial).map!);
  add(sagLabel, 42);
  add(scaleLabel, 42);
  // A point on the surface of the seat under the gear, turning with the shaft (on top at angle 0).
  const r = j.cfg.d / 2;
  const dotMat = mat(COLORS.tension);
  const dotGeo = new THREE.SphereGeometry(2.4, 16, 12);
  disposables.push(dotGeo);
  const dot = new THREE.Mesh(dotGeo, dotMat);
  add(dot, 43);
  const tension = new THREE.Color(COLORS.tension);
  const compression = new THREE.Color(COLORS.compression);
  return {
    object: root,
    update(angle) {
      // A turn about +X takes the top (+y) towards +z.
      const p = new THREE.Vector3(0, Math.cos(angle), Math.sin(angle));
      dot.position.set(j.cfg.a, r * p.y, r * p.z);
      // The side the shaft sags to is stretched.
      const c = p.dot(dir);
      dotMat.color.copy(c >= 0 ? tension : compression);
      return { contacts: Math.round(j.sigmaB * c) };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createCloseUp(j: ShaftJoint): CloseUpDef {
  const { scale, max } = elasticLine(j);
  return {
    title: L('Огъването на вала', 'The bending of the shaft'),
    button: L('Огъване', 'Bending'),
    intro: L(
      `Оранжевата линия е оста на вала под силата на зъбите, начертана ${scale.toLocaleString('en-US').replace(/,/g, ' ')} пъти по-голяма. Най-много валът провисва под колелото, а в лагерите се накланя. Линията стои на място, а валът се върти през нея: точката под колелото минава ту по опънатата страна (червено), ту по натиснатата (синьо) – веднъж на оборот. Това знакопроменливо огъване уморява вала.`,
      `The orange line is the axis of the shaft under the tooth force, drawn ${scale.toLocaleString('en-US')} times larger. The shaft sags most under the gear and tilts in the bearings. The line stays where it is and the shaft turns through it: the point under the gear passes now the stretched side (red), now the pressed side (blue) – once per turn. This reversed bending is what tires a shaft.`,
    ),
    countLabel: L('σ в точката, MPa (+ опън, − натиск)', 'σ in the point, MPa (+ tension, − compression)'),
    camera: { target: [SPAN / 2 - 10, -6, 0], dir: [0.08, 0.14, 1], radius: 68 },
    focusParts: ['shaft'],
    legend: [
      { color: COLORS.line, label: L('Огъната ос', 'Bent axis') },
      { color: COLORS.axis, label: L('Права ос на лагерите', 'Straight axis of the bearings') },
      { color: COLORS.support, label: L('Лагери и наклонът в тях', 'Bearings and the slope in them') },
      { color: COLORS.tension, label: L('Опън', 'Tension'), dot: true },
      { color: COLORS.compression, label: L('Натиск', 'Compression'), dot: true },
    ],
    createOverlay: () => overlay(j),
    facts(rpm) {
      const n = Math.abs(rpm);
      return [
        { label: L('Провисване под колелото / допустимо 0,01·m', 'Sag under the gear / allowed 0.01·m'), value: `${nb(j.y * 1000, 1)} / ${nb(j.yAllow * 1000, 0)} µm` },
        { label: L('Най-голямо провисване', 'Largest sag'), value: `${nb(max * 1000, 1)} µm` },
        { label: L('Наклон в лагерите θA / θB', 'Slope in the bearings θA / θB'), value: `${nb(j.slopes.A * 1000, 3)} / ${nb(j.slopes.B * 1000, 3)} mrad` },
        { label: L('Допустим наклон на сачмен лагер', 'Slope a ball bearing allows'), value: `${nb(SLOPE_ADM * 1000, 1)} mrad` },
        { label: L('Огъване под колелото ±σb', 'Bending under the gear ±σb'), value: `±${nb(j.sigmaB, 1)} MPa` },
        { label: L('Цикли на огъване', 'Bending cycles'), value: n > 0 ? lt(L(`${nb(n, 0)} min⁻¹ – ${nb((n * 60 * 8) / 1e6, 2)} млн. за 8 h`, `${n.toFixed(0)} min⁻¹ – ${((n * 60 * 8) / 1e6).toFixed(2)} million in 8 h`)) : '–' },
        { label: L('Критични обороти', 'Critical speed'), value: `${nb(j.nCrit, 0)} min⁻¹` },
      ];
    },
  };
}
