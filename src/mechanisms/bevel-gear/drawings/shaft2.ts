/** Part drawing of shaft 2 (output shaft carrying the bevel gear z₂), scale 2:1. */
import type { DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { part3d, sheetEnd, sheetStart, titleBlock, line, leader } from '../../../ui/svgdraw';
import { centreHole, datum, detailMark, fcf, FH, undercutDetail } from '../../../ui/gdt';
import {
  COMMON_NOTES,
  L,
  N,
  cutMarks,
  drawProfile,
  frame,
  generalRoughness,
  hd,
  keySection,
  keywayView,
  lengthChain,
  nb,
  requirements,
  stepDiameters,
  stepProfile,
  type ShaftStep,
} from '../../helical-bevel/drawings/kit';
import { MOUNT_A2, SHAFT2_KEYWAY, SHAFT2_OUT_KEYWAY } from '../params';
import { steelMass } from './derived';

const S = 2;
const K6: [string, string] = ['+0,015', '+0,002']; // ø18…30
const H9_22: [string, string] = ['0', '−0,052'];
const N9_6: [string, string] = ['0', '−0,030'];
const N9_8: [string, string] = ['0', '−0,036'];

export const SH2: ShaftStep[] = [
  { s0: 12, s1: 44, d: 28, label: 'ø28k6', tol: K6, key: 'seat', ra: '0,8', at: 30 },
  { s0: 44, s1: 49, d: 35, label: 'ø35', key: 'shoulder' },
  { s0: 49, s1: 62, d: 30, label: 'ø30k6', tol: K6, key: 'k6', ra: '0,8' },
  { s0: 62, s1: 104, d: 28, label: 'ø28', key: 'free' },
  { s0: 104, s1: 116, d: 25, label: 'ø25k6', tol: K6, key: 'k6', ra: '0,8' },
  { s0: 116, s1: 168, d: 22, label: 'ø22h9', tol: H9_22, key: 'end', ra: '1,6', at: 120 },
];

export const shaft2Notes: Record<string, DrawingNote> = {
  ...COMMON_NOTES,
  locate: N(
    L(`Опорно рамо – ${MOUNT_A2} mm от върха`, `Locating shoulder – ${MOUNT_A2} mm from the apex`),
    L(
      `В рамото ø35 опира главината на коничното колело. Разстоянието от него до върха на конусите е монтажното разстояние ${MOUNT_A2} mm, затова челото е с осово биене 0,015 спрямо A–B.`,
      `The hub of the bevel gear rests against the ø35 shoulder. Its distance from the cone apex is the mounting distance ${MOUNT_A2} mm, so the face has an axial runout of 0.015 relative to A–B.`,
    ),
  ),
};

function shaft2Svg(): string {
  const F = frame(40, 12, 104, S);
  const { prof, edges } = stepProfile(SH2, 1);
  let s = sheetStart();
  s += drawProfile(F, prof, edges);
  s += keywayView(F, SHAFT2_KEYWAY.z0, SHAFT2_KEYWAY.z1, SHAFT2_KEYWAY.b) + keywayView(F, SHAFT2_OUT_KEYWAY.z0, SHAFT2_OUT_KEYWAY.z1, SHAFT2_OUT_KEYWAY.b);
  s += line(F.X(12) - 6, F.Yc, F.X(168) + 6, F.Yc, 'center');

  s += lengthChain(F, SH2, 3, F.Yc - 64, F.Yc - 74, 'total', SH2.map(() => 'len'));
  s += stepDiameters(F, SH2);
  // Keyways: position and length (above the shaft, clear of the cutting planes).
  const yk = F.Yc - 50;
  s += hd(F.X(12), F.Y(14), F.X(SHAFT2_KEYWAY.z0), F.Yc - 8, yk, '4', { note: 'keypos', outside: true });
  s += hd(F.X(SHAFT2_KEYWAY.z0), F.Yc - 8, F.X(SHAFT2_KEYWAY.z1), F.Yc - 8, yk, '24', { note: 'keypos' });
  s += hd(F.X(116), F.Y(11), F.X(SHAFT2_OUT_KEYWAY.z0), F.Yc - 6, yk, '8', { note: 'keypos' });
  s += hd(F.X(SHAFT2_OUT_KEYWAY.z0), F.Yc - 6, F.X(SHAFT2_OUT_KEYWAY.z1), F.Yc - 6, yk, '30', { note: 'keypos' });
  s += cutMarks(F.X(28), F.Yc, 14 * S, 'A') + cutMarks(F.X(139), F.Yc, 11 * S, 'B');
  s += keySection(222, 206, S, 'A', { d: 28, b: 8, t1: 4, bTol: N9_8 }, { section: 'section', width: 'keyway', depth: 'depth' });
  s += keySection(300, 206, S, 'B', { d: 22, b: 6, t1: 3.5, bTol: N9_6 }, { section: 'section', width: 'keyway', depth: 'depth' });
  s += leader(F.X(168) - 0.6, F.Y(11, -1) - 0.6, F.X(168) - 10, F.Y(11, -1) + 16, '1×45°', 'chamfer', false);

  // Tolerancing: A on the ø30 seat (bearing A), B on the ø25 seat (bearing B).
  s += datum(F.X(53), F.Y(15, -1), 'A', 'down', 5, 'datum') + datum(F.X(112), F.Y(12.5, -1), 'B', 'down', 5, 'datum');
  const yf = F.Yc + 50;
  s += fcf(F.X(28) - FH / 2, yf, 'runout', '0,02', ['A-B'], { from: 'top', to: [F.X(28), F.Y(14, -1) + 0.6], note: 'runout' });
  s += fcf(F.X(56) + 10, yf, 'runout', '0,015', ['A-B'], { from: 'top', knee: [F.X(46), F.Y(17.5, -1) + 8], to: [F.X(44) + 0.6, F.Y(17.5, -1) - 3], arrowAngle: Math.PI, note: 'locate' });
  s += fcf(F.X(140) - FH / 2, yf, 'runout', '0,03', ['A-B'], { from: 'top', to: [F.X(140), F.Y(11, -1) + 0.6], note: 'runout' });
  s += centreHole(F.X(12), F.Yc, S, -1, null, 'centre') + centreHole(F.X(168), F.Yc, S, 1, null, 'centre');
  s += detailMark(F.X(104), F.Y(12.5), 6, 'X', 'detail') + undercutDetail(104, 192, 8, 2, 'X', true);
  s += part3d(340, 150, 66, 36, 'shaft2', lt(L('изглед за справка', 'reference view')));

  s += generalRoughness(372, 246);
  s += requirements(26, 226, [
    { t: L('Подобряване 28…32 HRC.', 'Quenched and tempered 28…32 HRC.'), key: 'case' },
    { t: L('Неуказани фаски 0,5×45°, радиуси R0,5.', 'Chamfers not shown 0.5×45°, radii R0.5.'), key: 'chamfer' },
    { t: L('Общи допуски ISO 2768-mK.', 'General tolerances ISO 2768-mK.'), key: 'iso2768' },
    { t: L('Центрови отвори ISO 6411-A2/4,25.', 'Centre holes ISO 6411-A2/4.25.'), key: 'centre' },
  ], 168);
  s += titleBlock(410, 287, {
    name: lt(L('Вал 2 (изходящ)', 'Shaft 2 (output)')),
    material: '42CrMo4 (EN 10083-3)',
    scale: '2:1',
    number: 'EL-BG-004',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '4/5',
    mass: `${nb(steelMass(SH2), 2)} kg`,
  });
  return s + sheetEnd();
}

export const shaft2Sheet = { id: 'shaft2', title: L('Вал 2', 'Shaft 2'), render: shaft2Svg, notes: shaft2Notes };
