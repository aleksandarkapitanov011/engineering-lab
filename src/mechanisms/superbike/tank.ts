/**
 * The fuel tank's filler: an aero-style racing cap in place of the model's cap (glb.ts leaves that out, with
 * its emblem). A turned aluminium flange is screwed down round the tank's opening with eight socket screws;
 * in it a black anodised lid swings up on a hinge at its front and is held shut by a key lock at its back.
 * Built in mm in the bike's frame and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { aluminium, anodised } from './look';
import { S } from './params';
import { yLathe } from './clipOn';
import { place, socketCap } from './fasteners';
import { mergeAll } from './rearBrake';

/**
 * The filler's axis (upright) and the heights of its flange. The tank's opening is about 52 mm in radius
 * round CAP; the top of the tank round it lies 996.5–1003 mm high out to 62 mm (measured). The flange covers
 * it to R_OUT, its foot sunk under the paint all round and its top just above the highest of it.
 */
const CAP = { x: 866, z: 0 };
const R_OUT = 60;
const FOOT = 990;
const TOP = 1004.5;
const R_LID = 40;

export function fuelCap(k: MaterialKit): THREE.Group {
  const at = (r: number, a: number, y: number): THREE.Vector3 => new THREE.Vector3(CAP.x + r * Math.cos(a), y, CAP.z + r * Math.sin(a));
  // The flange: a ring with a chamfered top edge, its bore stepped for the lid's seal.
  const flange = yLathe(
    [
      [R_LID + 1, FOOT],
      [R_OUT, FOOT],
      [R_OUT, TOP - 2],
      [R_OUT - 1.5, TOP - 0.4],
      [R_OUT - 3, TOP],
      [R_LID + 4, TOP],
      [R_LID + 2.5, TOP - 1],
      [R_LID + 1, TOP - 1],
      [R_LID + 1, FOOT],
    ],
    64,
  ).translate(CAP.x, 0, CAP.z);
  // Eight screws on the flange's middle, the first two either side of the hinge.
  const screws = Array.from({ length: 8 }, (_, i) => place(socketCap(5), at(50.5, ((i + 0.5) * Math.PI) / 4, TOP), new THREE.Vector3(0, 1, 0)));
  // The lid: a shallow dome, flush with the flange round its edge.
  const lid = yLathe(
    [
      [0, TOP - 7],
      [R_LID, TOP - 7],
      [R_LID, TOP - 0.2],
      [R_LID - 2, TOP + 0.8],
      [R_LID - 10, TOP + 1.6],
      [0, TOP + 2],
    ],
    64,
  ).translate(CAP.x, 0, CAP.z);
  // The hinge at the lid's front: a knuckle on the flange each side and the lid's own between them, on a pin.
  const knuckle = (z0: number, z1: number, r: number): THREE.BufferGeometry =>
    new THREE.CylinderGeometry(r, r, z1 - z0, 20).rotateX(Math.PI / 2).translate(CAP.x + R_LID + 0.5, TOP + 0.6, CAP.z + (z0 + z1) / 2);
  const hinge = [knuckle(-14, -6.5, 3.2), knuckle(6.5, 14, 3.2)];
  const lidKnuckle = [knuckle(-6, 6, 3.2), new THREE.BoxGeometry(8, 2.4, 12).translate(CAP.x + R_LID - 3, TOP + 0.6, CAP.z)];
  const pin = knuckle(-15, 15, 1.4);
  // The lock at the back: a barrel in the lid with a key slot, and the tab that lifts the lid beside it.
  const lockAt = at(R_LID - 18, Math.PI, 0);
  const lock = yLathe([[0, TOP], [6.5, TOP], [6.5, TOP + 1.6], [6, TOP + 2.4], [0, TOP + 2.4]], 32).translate(lockAt.x, 0, lockAt.z);
  const slot = new THREE.BoxGeometry(1.6, 0.8, 7).translate(lockAt.x, TOP + 2.4, lockAt.z);
  const tab = new THREE.BoxGeometry(9, 2, 16).translate(CAP.x - R_LID + 2.5, TOP + 1.2, CAP.z);
  const mesh = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list).scale(S, S, S), mat);
    m.name = name;
    return m;
  };
  const g = new THREE.Group();
  g.name = 'fuel-cap';
  g.add(
    mesh('fuel-cap:flange', [flange, ...hinge], aluminium(k)),
    mesh('fuel-cap:lid', [lid, ...lidKnuckle, tab], anodised(k, '#17181b')),
    mesh('fuel-cap:steel', [...screws, pin, slot], k.darkSteel()),
    mesh('fuel-cap:lock', [lock], k.chrome()),
  );
  return g;
}
