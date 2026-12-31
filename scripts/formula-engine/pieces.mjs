/** Every piece of the engine: its name in the file, how to make it, and how closely the light mesh follows it (mm). */
import air from './air.mjs';
import bottom from './bottom.mjs';
import { cut, disc, layer, profile } from './kit.mjs';
import outside from './outside.mjs';
import top from './top.mjs';
import wiring from './wiring.mjs';

export function pieces(P) {
  const b = bottom(P);
  const t = top(P, b);
  const a = air(P, b, t);
  const o = outside(P, b, t, a);
  const w = wiring(P, b, t, a, o);
  const sides = (name, make, ...how) => Object.fromEntries(['R', 'L'].map((s) => [name + s, [() => make(s), ...how]]));
  let gap;
  /** How far the crown stays under the chamber's roof so that the ratio comes out right. */
  const crownGap = () => (gap ??= fitCrown(P, b));
  const list = {
    block: [b.block, 0.12, 0.05],
    sump: [b.sump, 0.08],
    ...sides('liners', b.liners),
    mainShells: [b.shells],
    crankshaft: [b.crankshaft, 0.06],
    heavyPlugs: [b.plugs],
    flywheel: [b.flywheel],
    flywheelBolts: [b.flywheelBolts],
    conrod: [b.conrod, 0.04],
    rodShells: [b.rodShells, 0.03],
    rodBolts: [b.rodBolts, 0.04],
    piston: [() => b.piston(crownGap()), 0.04],
    rings: [b.rings, 0.03],
    wristPin: [b.wristPin, 0.03],
    clips: [b.clips, 0.03],
    oilJets: [b.jets, 0.04],
    mainBolts: [b.mainBolts],
    sumpBolts: [b.sumpBolts],
    ...sides('headStuds', b.headStuds),
    ...sides('gasket', b.gasket),
    ...sides('head', t.head, 0.12, 0.04),
    ...sides('seats', t.seats, 0.04),
    ...sides('guides', t.guides),
    valvesI: [() => t.valves('I'), 0.03],
    valvesE: [() => t.valves('E'), 0.03],
    springsI: [() => t.springPistons('I'), 0.03],
    springsE: [() => t.springPistons('E'), 0.03],
    followersI: [() => t.followers('I'), 0.03],
    followersE: [() => t.followers('E'), 0.03],
    ...sides('followerShafts', t.followerShafts),
    ...sides('camshaftI', (s) => t.camshaft(s, 'I'), 0.03),
    ...sides('camshaftE', (s) => t.camshaft(s, 'E'), 0.03),
    ...sides('camCaps', t.camCaps),
    ...sides('capBolts', t.capBolts),
    ...sides('camCover', t.camCover, 0.07),
    ...sides('coverBolts', t.coverBolts),
    crankGears: [t.crankGears, 0.03],
    crankNut: [t.nut],
    centreGear: [t.centreGear, 0.03],
    ...sides('idler', t.idler, 0.03),
    ...sides('camGearI', (s) => t.camGear(s, 'I'), 0.03),
    ...sides('camGearE', (s) => t.camGear(s, 'E'), 0.03),
    ...sides('camGearBolts', t.camGearBolts),
    machineIdler: [t.machineIdler, 0.03],
    pinion: [t.pinion, 0.03],
    pumpIdler: [t.pumpIdler, 0.03],
    pumpGear: [t.pumpGear, 0.03],
    rearAxles: [t.rearAxles],
    rearNeedles: [t.rearNeedles],
    frontAxles: [t.frontAxles],
    frontNeedles: [t.frontNeedles],
    rearPlate: [t.rearPlate, 0.08],
    rearCase: [t.rearCase, 0.08],
    rearCaseBolts: [t.rearCaseBolts],
    frontPlate: [t.frontPlate, 0.08],
    frontCase: [() => t.frontCase([1, -1].map(o.frontLug)), 0.08],
    frontCaseBolts: [t.frontCaseBolts],
    ...sides('plugMetal', t.plugMetal),
    ...sides('plugCeramic', t.plugCeramic),
    ...sides('coils', t.coils),
    ...sides('coilBolts', t.coilBolts),
    ...sides('injectors', t.injectors),
    ...sides('rail', t.rail),
    ...sides('fuelPump', t.fuelPump),
    ...sides('plunger', t.plunger),
    ...sides('fuelPipe', t.fuelPipe),
    ...sides('throttles', a.throttles),
    ...sides('butterflies', a.butterflies),
    ...sides('throttleMotor', a.throttleMotor),
    ...sides('intakeBolts', a.intakeBolts),
    trumpets: [a.trumpets],
    plenum: [a.plenum],
    lid: [a.lid],
    lidBolts: [a.lidBolts],
    cooler: [a.cooler],
    coolerFins: [a.coolerFins],
    popOff: [a.popOff],
    compressorHousing: [a.compressorHousing, 0.08],
    backPlate: [a.backPlate],
    bearingHousing: [a.bearingHousing],
    turboShaft: [a.turboShaft],
    shaftNut: [a.shaftNut],
    turboBearings: [a.turboBearings],
    turbineHousing: [a.turbineHousing, 0.12, 0.06, a.paintHot],
    turboBolts: [a.turboBolts],
    speedSensor: [a.speedSensor],
    turboWater: [a.turboWater, 0.08],
    turboWaterEnds: [a.turboWaterEnds],
    heatShield: [a.heatShield],
    clamps: [a.clamps, 0.12, 0.05],
    clampBolts: [a.clampBolts],
    intakeDuct: [a.intakeDuct],
    chargePipe: [a.chargePipe],
    hoses: [a.hoses],
    hoseClips: [a.hoseClips],
    ...Object.fromEntries(['R', 'L'].flatMap((s) => [[`exhaust${s}`, [() => a.primaries(s), 0.12, 0.06, a.paintPrimaries(s)]], [`gatePipe${s}`, [() => a.gatePipe(s), 0.06, 0.1, a.paintGate(s)]]])),
    ...sides('wastegate', a.wastegate),
    ...sides('gateBolts', a.gateBolts),
    gateLines: [a.gateLines],
    gateEnds: [a.gateEnds],
    ...sides('gateValve', a.gateValve),
    tailPipe: [a.tailPipe, 0.06, 0.1, a.paintTail],
    tailProbe: [a.tailProbe],
    ...sides('exhaustNuts', a.exhaustNuts),
    machineHousing: [o.machineHousing, 0.08],
    machinePlate: [o.machinePlate],
    machineBolts: [o.machineBolts],
    stator: [o.stator],
    windings: [o.windings],
    machineShaft: [o.machineShaft],
    magnets: [o.magnets],
    sleeve: [o.sleeve],
    machineBearings: [o.machineBearings],
    pumpInners: [o.inners, 0.04],
    pumpOuters: [o.outers, 0.04],
    pumpShaft: [o.pumpShaft],
    pumpHousing: [o.pumpHousing, 0.08],
    waterHousing: [o.waterHousing, 0.08],
    impeller: [o.impeller],
    pumpBolts: [o.pumpBolts],
    filterCan: [o.filterCan],
    filterStar: [o.filterStar],
    oilTank: [o.oilTank, 0.08],
    tankCap: [o.tankCap],
    tankStraps: [o.tankStraps],
    levelGlass: [o.levelGlass],
    oilPipes: [o.oil, 0.15, 0.05],
    unions: [o.unions, 0.15, 0.05],
    breathers: [o.breathers, 0.08],
    waterPipes: [o.water, 0.08],
    waterClips: [o.waterClips],
    fuelFeed: [o.fuelFeed, 0.08],
    fuelEnds: [o.fuelEnds],
    sensors: [o.sensors],
    blanks: [o.blanks],
    corePlugs: [b.corePlugs],
    ...sides('harness', w.sleeves, 0.12, 0.04),
    ...sides('loomBoots', w.boots, 0.12, 0.04),
    ...sides('loomPlugs', w.plugs, 0.12, 0.05),
    ...sides('loomLabels', w.labels),
    ...sides('loomClips', w.clips),
    ...Object.fromEntries(['R', 'L'].map((s) => [`wires${s}`, [() => w.wires(s), 0.08, 0.03, w.paint(s)]])),
    drivers: [w.drivers],
    driverFeet: [w.driverFeet],
    driverBolts: [w.driverBolts],
    combs: [w.combs],
    highVoltage: [o.highVoltage],
    glands: [o.glands],
    mounts: [o.mounts],
    rearPosts: [o.rearPosts],
    mountStuds: [o.studs],
    turboStruts: [o.turboStruts],
  };
  /** What is let into, screwed into or milled round something else: each piece loses the room of the ones named. */
  const both = (names) => names.flatMap((n) => (n.endsWith('*') ? ['R', 'L'].map((s) => n.slice(0, -1) + s) : [n]));
  const LET_IN = {
    ...Object.fromEntries(['R', 'L'].flatMap((s) => [[`wastegate${s}`, [`exhaust${s}`, `gatePipe${s}`]], [`gatePipe${s}`, ['tailPipe']]])),
    clampBolts: ['clamps'], hoseClips: ['hoses', 'intakeDuct', 'chargePipe'], turboWaterEnds: ['turboWater', 'turboBolts', 'bearingHousing', 'block'], turboWater: ['block'], turboBolts: ['bearingHousing', 'turbineHousing', 'backPlate', 'shaftNut', 'turboShaft'], speedSensor: ['bearingHousing'], gateEnds: ['gateLines', 'compressorHousing', 'wastegate*'],
    coolerFins: ['cooler'], compressorHousing: ['backPlate'], camCapsR: ['capBoltsR'], camCapsL: ['capBoltsL'], camCoverR: ['coverBoltsR'], camCoverL: ['coverBoltsL'],
    unions: ['oilPipes', 'sump', 'block', 'pumpHousing', 'oilTank', 'bearingHousing'], oilPipes: ['sump', 'block', 'pumpHousing', 'oilTank', 'bearingHousing', 'filterCan'],
    throttlesR: ['intakeBoltsR'], throttlesL: ['intakeBoltsL'], trumpets: ['throttles*'], throttleMotorR: ['butterfliesR'], throttleMotorL: ['butterfliesL'], fuelFeed: ['fuelPump*'], fuelEnds: ['fuelPump*', 'fuelFeed'], waterClips: ['waterPipes'], tankStraps: ['oilTank', 'levelGlass'], coilBoltsR: ['coilsR'], coilBoltsL: ['coilsL'], coilsR: ['camCoverR'], coilsL: ['camCoverL'], fuelPipeR: ['fuelPumpR', 'railR'], fuelPipeL: ['fuelPumpL', 'railL'],
    waterPipes: ['waterHousing', 'machineHousing', 'head*'], hoses: ['chargePipe', 'lid', 'intakeDuct', 'compressorHousing'], chargePipe: ['compressorHousing', 'lid', 'backPlate'], gateBoltsR: ['wastegateR'], gateBoltsL: ['wastegateL'], sensors: ['exhaust*', 'compressorHousing', 'block', 'lid', 'plenum', 'rail*', 'rearCase', 'rearCaseBolts'],
    exhaustR: ['turbineHousing', 'headR'], exhaustL: ['turbineHousing', 'headL'], clamps: ['exhaust*', 'turbineHousing', 'tailPipe', 'bearingHousing', 'backPlate', 'compressorHousing', 'chargePipe', 'wastegate*', 'gatePipe*'], rearPosts: ['rearCase', 'rearCaseBolts'], turboStruts: ['bearingHousing', 'rearPosts'], crankNut: ['crankshaft'], crankGears: ['crankshaft'], plugMetalR: ['plugCeramicR'], plugMetalL: ['plugCeramicL'],
    headR: ['headStudsR'], headL: ['headStudsL'], pumpHousing: ['pumpBolts'], breathers: ['oilTank', 'coverBolts*'], oilJets: ['block'], sump: ['sumpBolts'], machinePlate: ['machineBolts'], waterHousing: ['block'],
    rearCase: ['rearAxles'], rearPlate: ['rearAxles'], frontCase: ['frontAxles'], frontPlate: ['frontAxles'], ...Object.fromEntries(['R', 'L'].flatMap((s) => [
      [`harness${s}`, [`loomPlugs${s}`, `loomBoots${s}`, `loomLabels${s}`, `wires${s}`]],
      [`wires${s}`, [`loomBoots${s}`, `loomPlugs${s}`, 'sensors', `injectors${s}`, `coils${s}`]],
      [`loomBoots${s}`, [`loomPlugs${s}`, 'sensors', `injectors${s}`, `coils${s}`, 'tailProbe', 'speedSensor', `throttleMotor${s}`, `loomLabels${s}`]],
      [`loomPlugs${s}`, ['drivers', 'machineHousing']],
      [`loomClips${s}`, [`loomPlugs${s}`, 'mounts', `camCover${s}`, `harness${s}`]],
      [`loomLabels${s}`, [`loomPlugs${s}`]],
    ])), combs: ['plenum'], drivers: ['driverBolts'], driverFeet: ['lid'], mounts: ['camCover*'], highVoltage: ['machineHousing', 'glands'], glands: ['machineHousing'],
  };
  const made = new Map();
  /** The solid as first shaped, then with the others let in. */
  const raw = (name) => made.get(name) ?? made.set(name, list[name][0]()).get(name);
  const fitted = Object.fromEntries(Object.entries(list).map(([name, [, ...how]]) => [name, [() => (LET_IN[name] ? cut(raw(name), both(LET_IN[name]).map(raw)) : raw(name)), ...how]]));
  return { list: fitted, lines: w.lines, facts: () => ({ crownGap: Math.round(crownGap() * 1000) / 1000 }) };
}

/** Volume of the chamber (cm³) over the deck, then the height of the crown that leaves CHAMBER at top dead centre. */
function fitCrown(P, b) {
  const roof = chamberVolume(P);
  const disc = (Math.PI * (P.BORE / 2) ** 2 * P.SQUISH) / 1000;
  let [lo, hi] = [0, 8];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (roof + disc - b.over(mid) > P.CHAMBER) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
/** The chamber's roof: two flats that meet over the middle, within the bore. */
export const chamber = (P, grow = 0) => {
  const e = P.BORE / 2 + grow;
  const at = (k, w) => P.DECK + P.roof(k, w) + grow;
  return profile([[P.DECK - 1, -e - 1], [P.DECK - 1, e + 1], [at('E', P.BORE / 2 - 0.01), e + 1], [P.DECK + P.RIDGE.h + grow, P.RIDGE.w], [at('I', -P.BORE / 2 + 0.01), -e - 1]], -e, e).intersect(layer(disc(e, 0, 0, 72), P.DECK - 1, P.DECK + 30));
};
export const chamberVolume = (P) => (chamber(P).volume() - Math.PI * (P.BORE / 2) ** 2) / 1000;
