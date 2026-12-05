/**
 * Main dimensions of the superbike (mm, x forward, y up, z to the right of the rider; the chain is on the
 * left, −z). The model is built in real millimetres and scaled into the scene by S.
 */
const deg = (d: number): number => (d * Math.PI) / 180;

/** Scene scale: the parts are built in mm and shown at this scale (the bike then is as big as the gearboxes). */
export const S = 0.15;

export const PITCH = 15.875; // chain 520 (5/8″)
export const Z_F = 17; // front sprocket
export const Z_R = 45; // rear sprocket
/** Primary drive (crank → clutch) and 6th gear (input → output shaft), teeth. */
export const PRIMARY = { z1: 46, z2: 76 };
export const SIXTH = { z1: 26, z2: 31 };
export const I_PRIMARY = PRIMARY.z2 / PRIMARY.z1;
export const I_SIXTH = SIXTH.z2 / SIXTH.z1;
export const I_FINAL = Z_R / Z_F;
export const I_TOTAL = I_PRIMARY * I_SIXTH * I_FINAL;

export const R_TYRE = 320; // 190/55 ZR17
export const F_TYRE = 300; // 120/70 ZR17
export const RIM_R = 216; // 17″ bead seat
export const RAKE = deg(24);
export const OFFSET = 30; // triple clamp offset
export const TILT = deg(32); // cylinders lean forward

export const FW = { x: 1440, y: F_TYRE };
export const PIVOT = { x: 590, y: 400 };
/** Countershaft (front sprocket). */
export const CS = { x: 660, y: 410 };
export const CRANK = { x: 790, y: 330 };
export const CHAIN_Z = -125;
/** Cylinder centres across the bike (bore 80, spacing 92). */
export const CYL_Z = [-138, -46, 46, 138];
export const BORE = 80;
export const STROKE = 50;
export const ROD = 105;

/** Effective sprocket radii for the chain path (circumference = z·p, so the chain and teeth stay in step). */
export const RF_EFF = (Z_F * PITCH) / (2 * Math.PI);
export const RR_EFF = (Z_R * PITCH) / (2 * Math.PI);

/** Length of the chain path round two circles at distance d. */
function loopLength(d: number): number {
  const b = Math.acos((RR_EFF - RF_EFF) / d);
  return 2 * Math.sqrt(d * d - (RR_EFF - RF_EFF) ** 2) + RF_EFF * 2 * b + RR_EFF * (2 * Math.PI - 2 * b);
}

/** The rear axle is set (chain adjusters) so the chain closes with a whole, even number of links. */
const NOMINAL = { x: 0, y: R_TYRE };
const dNom = Math.hypot(NOMINAL.x - CS.x, NOMINAL.y - CS.y);
export const LINKS = 2 * Math.round(loopLength(dNom) / PITCH / 2);
let dd = dNom;
for (let i = 0; i < 40; i++) {
  const f = loopLength(dd) - LINKS * PITCH;
  dd -= f / 2; // dL/dd ≈ 2
}
const ux = (NOMINAL.x - CS.x) / dNom;
const uy = (NOMINAL.y - CS.y) / dNom;
export const RW = { x: CS.x + ux * dd, y: CS.y + uy * dd };
export const WHEELBASE = FW.x - RW.x;

/** Unit vector up the fork and the one perpendicular to it (forward). */
export const DIR = { x: -Math.sin(RAKE), y: Math.cos(RAKE) };
export const PERP = { x: Math.cos(RAKE), y: Math.sin(RAKE) };
/** Trail: from the tyre contact point back to where the steering axis meets the ground. */
export const TRAIL = (F_TYRE * Math.sin(RAKE) - OFFSET) / Math.cos(RAKE);

/** Rolling speed (km/h) of the rear wheel at n rpm. */
export const kmh = (nWheel: number): number => (Math.abs(nWheel) * 2 * Math.PI * (R_TYRE / 1000) * 60) / 1000;
