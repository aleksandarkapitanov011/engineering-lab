/**
 * Close-up of the two streams: cold air through the compressor (blue, warming to orange) and hot gas through the
 * turbine (red, cooling to purple). The dots run along paths through the real passages; they show the way, not the
 * true speed.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { airPath, bypassPath, gasPath } from './flow';
import { celsius, CWHEEL, GAS, heatingAt, boostAt, INLET, SLOWER, TWHEEL } from './params';
import { tipSpeed } from '../../core/engineering';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
export const COLORS = { cold: '#3f9cff', warm: '#ffb13a', hot: '#ff4a2c', spent: '#c06bff' };

interface Stream { curve: THREE.Curve<THREE.Vector3>; from: THREE.Color; to: THREE.Color; at: number; n: number }
/** Where along each path the colour changes: at the wheel. */
const streams = (gate: boolean): Stream[] => {
  const curve = (p: THREE.Vector3[]): THREE.Curve<THREE.Vector3> => new THREE.CatmullRomCurve3(p, false, 'centripetal');
  const c = (s: string): THREE.Color => new THREE.Color(s);
  const list: Stream[] = [220, 130, 40].map((a) => ({ curve: curve(airPath(a)), from: c(COLORS.cold), to: c(COLORS.warm), at: a === 220 ? 0.28 : a === 130 ? 0.33 : 0.4, n: 34 }));
  list.push(...[90, 0, -90].map((a) => ({ curve: curve(gasPath(a)), from: c(COLORS.hot), to: c(COLORS.spent), at: a === 90 ? 0.55 : a === 0 ? 0.62 : 0.68, n: 34 })));
  if (gate) list.push({ curve: curve(bypassPath()), from: c(COLORS.hot), to: c(COLORS.hot), at: 0.5, n: 18 });
  return list;
};

export function flowOverlay(gate = false): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const list = streams(gate);
  const total = list.reduce((s, q) => s + q.n, 0);
  const geo = new THREE.SphereGeometry(1.7, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.92 });
  const dots = new THREE.InstancedMesh(geo, mat, total);
  dots.frustumCulled = false;
  dots.renderOrder = 30;
  root.add(dots);
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  return {
    object: root,
    update(angle) {
      // (angle: the true shaft's; the picture's is SLOWER times smaller)
      const go = angle / SLOWER / (2 * Math.PI);
      let i = 0;
      for (const s of list)
        for (let k = 0; k < s.n; k++) {
          const u = (((k / s.n + go * 0.11) % 1) + 1) % 1;
          const p = s.curve.getPointAt(u);
          const size = Math.min(1, 12 * u, 12 * (1 - u));
          dots.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p));
          dots.setColorAt(i++, color.copy(s.from).lerp(s.to, Math.min(1, Math.max(0, (u - s.at) / 0.12 + 0.5))));
        }
      dots.instanceMatrix.needsUpdate = true;
      if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
      return { contacts: CWHEEL.main + CWHEEL.split };
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      dots.dispose();
      root.removeFromParent();
    },
  };
}

export const closeUp: CloseUpDef = {
  title: L('Двата потока', 'The two streams'),
  button: L('Потоци', 'Flow'),
  intro: L(
    'Отпред влиза студен въздух, колелото го изхвърля встрани и охлювът го събира. Отзад горещият газ влиза отстрани, минава навътре през турбинното колело и излиза по оста. Двата потока никога не се срещат – свързва ги само валът.',
    'Cold air comes in at the front, the wheel throws it outwards and the scroll collects it. At the back the hot gas comes in from the side, passes inwards through the turbine wheel and leaves along the axis. The two streams never meet – only the shaft joins them.',
  ),
  countLabel: L('Лопатки на компресорното колело', 'Blades of the compressor wheel'),
  camera: { target: [0, -8, -8], dir: [0.85, 0.4, 0.9], radius: 110 },
  focusParts: ['shaft', 'compressorWheel', 'nut'],
  legend: [
    { color: COLORS.cold, label: L('Въздух отвън', 'Air from outside'), dot: true },
    { color: COLORS.warm, label: L('Сгъстен въздух към двигателя', 'Compressed air to the engine'), dot: true },
    { color: COLORS.hot, label: L('Горещ газ от двигателя', 'Hot gas from the engine'), dot: true },
    { color: COLORS.spent, label: L('Газ след турбината', 'Gas behind the turbine'), dot: true },
  ],
  createOverlay: () => flowOverlay(),
  facts(rpm) {
    return [
      { label: L('Обороти на вала', 'Shaft speed'), value: `${nb(rpm)} min⁻¹` },
      { label: L('Ръб на компресорното колело', 'Rim of the compressor wheel'), value: `${nb(tipSpeed(CWHEEL.d2, rpm))} m/s` },
      { label: L('Ръб на турбинното колело', 'Rim of the turbine wheel'), value: `${nb(tipSpeed(TWHEEL.d2, rpm))} m/s` },
      { label: L('Свръхналягане при тези обороти', 'Boost at this speed'), value: `${nb(boostAt(rpm), 2)} bar` },
      { label: L('Въздух след колелото', 'Air behind the wheel'), value: `${nb(celsius(INLET.K + heatingAt(rpm)))} °C` },
      { label: L('Газ пред турбината (прието)', 'Gas before the turbine (assumed)'), value: `${nb(celsius(GAS.K))} °C` },
      { label: L('Картината е забавена още', 'The picture is slowed a further'), value: `× ${SLOWER}` },
    ];
  },
};
