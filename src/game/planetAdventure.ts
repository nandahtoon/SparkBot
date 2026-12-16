import type { StormState } from './stormGuardian';
import type { CurrentState } from './spatialCurrent';
import type { AquaState } from './spatialAqua';
import type { TideSurveyState } from './spatialTideSurvey';
import type {SupplyState,SupplyAction} from './spatialSupply';
import type { RescuePhase } from './spatialRescue';
import type { ChassisInfo, PartId } from './engine';

export interface PlanetCapabilities {
  hasWheels: boolean;
  hasTreads: boolean;
  hasThrusters: boolean;
  hasBooster: boolean;
  hasLaser: boolean;
  hasMagnet: boolean;
}

export interface PlanetEquipmentMeta {
  part: PartId;
  label: string;
  powerName: string;
  keyHint: string;
}

export const PLANET_EQUIPMENT_META: PlanetEquipmentMeta[] = [
  {
    part: 'treads',
    label: 'Treads',
    powerName: 'Spore Bog Traction',
    keyHint: 'Passive'
  },
  {
    part: 'thrusters',
    label: 'Thrusters',
    powerName: 'High & Double Jump',
    keyHint: 'Space x2'
  },
  {
    part: 'booster',
    label: 'Booster',
    powerName: 'Turbo Rocket Dash',
    keyHint: 'Shift'
  },
  {
    part: 'laser',
    label: 'Laser',
    powerName: 'Crystal Shatter',
    keyHint: 'E / F'
  },
  {
    part: 'magnet',
    label: 'Magnet',
    powerName: 'Core & Bolt Pull',
    keyHint: 'Passive'
  }
];

export function derivePlanetCapabilities(info: ChassisInfo): PlanetCapabilities {
  return {
    hasWheels: info.hasWheels,
    hasTreads: info.hasTreads,
    hasThrusters: info.hasThrusters,
    hasBooster: info.hasBooster,
    hasLaser: info.hasLaserAny,
    hasMagnet: info.hasMagnet
  };
}

export interface PlanetPlateau {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  label: string;
}

export interface PlanetRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Direction along which elevation rises from 0 to height */
  axis: 'z' | 'x';
  /** Coordinate at y = 0 */
  lowCoord: number;
  /** Coordinate at y = height */
  highCoord: number;
  height: number;
}

export interface PlanetBog {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface PlanetCrystalBarrier {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface PlanetCoreDef {
  id: string;
  name: string;
  x: number;
  z: number;
  hoverOffset: number;
}

export interface PlanetBoltDef {
  id: string;
  x: number;
  z: number;
  hoverOffset: number;
}

export const PLANET_BOUNDS = {
  minX: -19,
  maxX: 19,
  minZ: -34,
  maxZ: 7
} as const;

export const PLANET_SPAWN = {
  x: 0,
  z: 3.5,
  yaw: 0
} as const;

export const PLANET_EXIT_GATE = {
  x: 0,
  z: -30.2,
  radius: 2.35
} as const;

/**
 * Multi-elevation Alien Planet Crater Sector.
 * Every plateau has a smooth walk-up ramp so any mission chassis can finish,
 * while Thrusters allow direct cliff double-jumps and Laser clears crystal shortcuts.
 */
export const PLANET_PLATEAUS: PlanetPlateau[] = [
  {
    id: 'nw_ridge',
    minX: -15.5,
    maxX: -6.5,
    minZ: -17.5,
    maxZ: -8.5,
    height: 1.5,
    label: 'West Crystal Ridge'
  },
  {
    id: 'ne_mesa',
    minX: 6.5,
    maxX: 16,
    minZ: -21.5,
    maxZ: -10.5,
    height: 1.7,
    label: 'Crater Mesa'
  },
  {
    id: 'east_spire',
    minX: 10,
    maxX: 16.5,
    minZ: -4.5,
    maxZ: 2.5,
    height: 1.35,
    label: 'East Oasis Shelf'
  },
  {
    id: 'north_sanctum',
    minX: -7.5,
    maxX: 7.5,
    minZ: -33.2,
    maxZ: -24.2,
    height: 1.4,
    label: 'Sanctum Promontory'
  }
];

export const PLANET_RAMPS: PlanetRamp[] = [
  {
    id: 'nw_ridge_ramp',
    minX: -12.6,
    maxX: -8.8,
    minZ: -8.5,
    maxZ: -3.5,
    axis: 'z',
    lowCoord: -3.5,
    highCoord: -8.5,
    height: 1.5
  },
  {
    id: 'ne_mesa_ramp',
    minX: 2.2,
    maxX: 6.5,
    minZ: -17.5,
    maxZ: -13.2,
    axis: 'x',
    lowCoord: 2.2,
    highCoord: 6.5,
    height: 1.7
  },
  {
    id: 'east_spire_ramp',
    minX: 11.2,
    maxX: 15.2,
    minZ: 2.5,
    maxZ: 6.2,
    axis: 'z',
    lowCoord: 6.2,
    highCoord: 2.5,
    height: 1.35
  },
  {
    id: 'sanctum_ramp',
    minX: -2.4,
    maxX: 2.4,
    minZ: -24.2,
    maxZ: -19.2,
    axis: 'z',
    lowCoord: -19.2,
    highCoord: -24.2,
    height: 1.4
  }
];

export const PLANET_BOGS: PlanetBog[] = [
  { id: 'central_bog', x: 0, z: -11.5, radius: 3.3 },
  { id: 'west_bog', x: -10.5, z: -1.8, radius: 2.7 },
  { id: 'north_bog', x: 4.2, z: -20.8, radius: 2.6 }
];

export const PLANET_CRYSTAL_BARRIERS: PlanetCrystalBarrier[] = [
  { id: 'crystal_west', x: -10.8, y: 1.5, z: -11.2, radius: 1.35 },
  { id: 'crystal_east', x: 10.6, y: 1.7, z: -15.4, radius: 1.35 },
  { id: 'crystal_center', x: 0, y: 0, z: -17.4, radius: 1.45 }
];

export const PLANET_CORES: PlanetCoreDef[] = [
  { id: 'core_plaza', name: 'Basin Core', x: 0, z: -5.8, hoverOffset: 0.9 },
  { id: 'core_west', name: 'Ridge Core', x: -11.2, z: -14.8, hoverOffset: 0.9 },
  { id: 'core_east', name: 'Oasis Core', x: 13.2, z: -1.0, hoverOffset: 0.9 },
  { id: 'core_mesa', name: 'Mesa Core', x: 12.2, z: -18.2, hoverOffset: 0.9 },
  { id: 'core_sanctum', name: 'Sanctum Core', x: -4.6, z: -27.2, hoverOffset: 0.9 }
];

export const PLANET_BOLTS: PlanetBoltDef[] = [
  { id: 'b1', x: -3.8, z: -1.5, hoverOffset: 0.65 },
  { id: 'b2', x: 4.0, z: -2.2, hoverOffset: 0.65 },
  { id: 'b3', x: -10.8, z: -6.2, hoverOffset: 0.7 },
  { id: 'b4', x: -11.5, z: -12.6, hoverOffset: 0.7 },
  { id: 'b5', x: -8.6, z: -15.5, hoverOffset: 0.7 },
  { id: 'b6', x: 13.2, z: 4.2, hoverOffset: 0.7 },
  { id: 'b7', x: 11.4, z: -3.0, hoverOffset: 0.7 },
  { id: 'b8', x: 0.0, z: -11.5, hoverOffset: 0.7 },
  { id: 'b9', x: 4.2, z: -15.4, hoverOffset: 0.7 },
  { id: 'b10', x: 12.2, z: -13.0, hoverOffset: 0.7 },
  { id: 'b11', x: 13.8, z: -19.4, hoverOffset: 0.7 },
  { id: 'b12', x: 0.0, z: -21.8, hoverOffset: 0.7 },
  { id: 'b13', x: 4.8, z: -27.4, hoverOffset: 0.7 },
  { id: 'b14', x: -4.2, z: -30.5, hoverOffset: 0.7 }
];

export interface PlanetFloraDef {
  id: string;
  x: number;
  z: number;
  scale: number;
  radius: number;
}

export interface PlanetPillarCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export const PLANET_FLORA: readonly PlanetFloraDef[] = [
  { id: 'flora_nw_ramp', x: -7.5, z: -4.5, scale: 1.0, radius: 0.44 },
  { id: 'flora_west_cliff', x: -16.2, z: -11.5, scale: 1.2, radius: 0.52 },
  { id: 'flora_mid_west', x: -5.5, z: -18.5, scale: 0.95, radius: 0.42 },
  { id: 'flora_east_basin', x: 6.5, z: -5.5, scale: 1.1, radius: 0.48 },
  { id: 'flora_east_mesa', x: 16.2, z: -13.0, scale: 1.25, radius: 0.54 },
  { id: 'flora_se_ramp', x: 9.0, z: 4.0, scale: 0.9, radius: 0.4 },
  { id: 'flora_sw_basin', x: -8.5, z: 4.2, scale: 1.05, radius: 0.46 },
  { id: 'flora_sanctum_east', x: 6.5, z: -28.0, scale: 1.15, radius: 0.5 },
  { id: 'flora_sanctum_west', x: -6.5, z: -28.5, scale: 1.15, radius: 0.5 }
];

export const PLANET_GATE_PILLARS: readonly PlanetPillarCollider[] = [
  { id: 'gate_pillar_west', x: PLANET_EXIT_GATE.x - 2.18, z: PLANET_EXIT_GATE.z, radius: 0.62 },
  { id: 'gate_pillar_east', x: PLANET_EXIT_GATE.x + 2.18, z: PLANET_EXIT_GATE.z, radius: 0.62 }
];

/**
 * Computes exact ground height at (x, z) across alien crater floor, ramps, and rocky plateaus.
 */
export function getPlanetGroundY(x: number, z: number): number {
  let maxY = 0;

  for (const p of PLANET_PLATEAUS) {
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      if (p.height > maxY) maxY = p.height;
    }
  }

  for (const r of PLANET_RAMPS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const coord = r.axis === 'z' ? z : x;
      const span = r.highCoord - r.lowCoord;
      const t = span !== 0 ? Math.max(0, Math.min(1, (coord - r.lowCoord) / span)) : 0;
      const y = t * r.height;
      if (y > maxY) maxY = y;
    }
  }

  return maxY;
}

export function getPlanetTerrainTilt(
  x: number,
  z: number,
  yaw: number
): { pitch: number; roll: number } {
  const sample = 0.45;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  const hCenter = getPlanetGroundY(x, z);
  const clampCont = (h: number) => (Math.abs(h - hCenter) <= 0.35 ? h : hCenter);
  const hFront = clampCont(getPlanetGroundY(x + fx * sample, z + fz * sample));
  const hBack = clampCont(getPlanetGroundY(x - fx * sample, z - fz * sample));
  const hRight = clampCont(getPlanetGroundY(x + rx * sample, z + rz * sample));
  const hLeft = clampCont(getPlanetGroundY(x - rx * sample, z - rz * sample));

  const diffPitch = hFront - hBack;
  const diffRoll = hRight - hLeft;
  const rawPitch = Math.abs(diffPitch) < 0.65 ? Math.atan2(diffPitch, sample * 2) : 0;
  const rawRoll = Math.abs(diffRoll) < 0.65 && diffRoll !== 0 ? -Math.atan2(diffRoll, sample * 2) : 0;

  return {
    pitch: Math.max(-0.28, Math.min(0.28, rawPitch)) || 0,
    roll: Math.max(-0.24, Math.min(0.24, rawRoll)) || 0
  };
}

export function clampPlanetPosition(x: number, z: number, botRadius = 0): { x: number; z: number } {
  const pad = Math.max(0, botRadius);
  return {
    x: Math.max(PLANET_BOUNDS.minX + pad, Math.min(PLANET_BOUNDS.maxX - pad, x)),
    z: Math.max(PLANET_BOUNDS.minZ + pad, Math.min(PLANET_BOUNDS.maxZ - pad, z))
  };
}

const clampRangeVal = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);

/**
 * Returns positive penetration depth if SparkBot overlaps any Crater plateau cliff/cap
 * or tall ramp sidewall (where surface height rises > currentY + 0.45m).
 */
export function getPlanetTerracePenetration(
  x: number,
  z: number,
  currentY: number,
  botRadius = 0.62
): number {
  // Include 0.10m overhang margin so SparkBot chassis/wheels clear plateau caps (+0.07) and trim (+0.09).
  const plateauClearance = botRadius + 0.1;
  const rampClearance = botRadius + 0.04;
  let maxPen = 0;

  for (const p of PLANET_PLATEAUS) {
    if (p.height <= currentY + 0.45) continue;
    const cx = clampRangeVal(x, p.minX, p.maxX);
    const cz = clampRangeVal(z, p.minZ, p.maxZ);
    const dist = Math.hypot(x - cx, z - cz);
    if (dist < plateauClearance) {
      const pen =
        dist === 0
          ? plateauClearance + Math.min(x - p.minX, p.maxX - x, z - p.minZ, p.maxZ - z)
          : plateauClearance - dist;
      if (pen > maxPen) maxPen = pen;
    }
  }

  for (const r of PLANET_RAMPS) {
    const cx = clampRangeVal(x, r.minX, r.maxX);
    const cz = clampRangeVal(z, r.minZ, r.maxZ);
    const dist = Math.hypot(x - cx, z - cz);
    if (dist < rampClearance) {
      const coord = r.axis === 'z' ? cz : cx;
      const span = r.highCoord - r.lowCoord;
      const t = span !== 0 ? clampRangeVal((coord - r.lowCoord) / span, 0, 1) : 0;
      const rampY = t * r.height;
      if (rampY > currentY + 0.45) {
        const pen = dist === 0 ? rampClearance : rampClearance - dist;
        if (pen > maxPen) maxPen = pen;
      }
    }
  }

  return maxPen;
}

export function isPointBlockedInPlanet(
  x: number,
  z: number,
  currentY: number,
  barriers: ReadonlyArray<PlanetCrystalBarrier & { active: boolean }> = PLANET_CRYSTAL_BARRIERS.map((b) => ({
    ...b,
    active: true
  })),
  botRadius = 0.62
): boolean {
  for (const bar of barriers) {
    if (!bar.active) continue;
    if (currentY < bar.y + 1.85 && Math.hypot(x - bar.x, z - bar.z) < bar.radius + botRadius) {
      return true;
    }
  }
  for (const flora of PLANET_FLORA) {
    const fy = getPlanetGroundY(flora.x, flora.z);
    if (currentY < fy + 1.15 * flora.scale && Math.hypot(x - flora.x, z - flora.z) < flora.radius + botRadius * 0.9) {
      return true;
    }
  }
  const gateY = getPlanetGroundY(PLANET_EXIT_GATE.x, PLANET_EXIT_GATE.z);
  for (const pillar of PLANET_GATE_PILLARS) {
    if (currentY < gateY + 3.6 && Math.hypot(x - pillar.x, z - pillar.z) < pillar.radius + botRadius * 0.9) {
      return true;
    }
  }
  return false;
}

export function getPlanetPropPenetration(
  x: number,
  z: number,
  currentY: number,
  barriers: ReadonlyArray<PlanetCrystalBarrier & { active: boolean }>,
  botRadius = 0.62
): { maxPen: number; pushX: number; pushZ: number } {
  let maxPen = 0;
  let pushX = 0;
  let pushZ = 0;

  const checkCircle = (cx: number, cz: number, minDist: number) => {
    const dx = x - cx;
    const dz = z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist < minDist) {
      const pen = minDist - dist;
      if (pen > maxPen) {
        maxPen = pen;
        const nx = dist > 1e-5 ? dx / dist : 0;
        const nz = dist > 1e-5 ? dz / dist : 1;
        pushX = nx * (pen + 0.01);
        pushZ = nz * (pen + 0.01);
      }
    }
  };

  for (const bar of barriers) {
    if (!bar.active || currentY >= bar.y + 1.85) continue;
    checkCircle(bar.x, bar.z, bar.radius + botRadius);
  }
  for (const flora of PLANET_FLORA) {
    const fy = getPlanetGroundY(flora.x, flora.z);
    if (currentY >= fy + 1.15 * flora.scale) continue;
    checkCircle(flora.x, flora.z, flora.radius + botRadius * 0.9);
  }
  const gateY = getPlanetGroundY(PLANET_EXIT_GATE.x, PLANET_EXIT_GATE.z);
  for (const pillar of PLANET_GATE_PILLARS) {
    if (currentY >= gateY + 3.6) continue;
    checkCircle(pillar.x, pillar.z, pillar.radius + botRadius * 0.9);
  }

  return { maxPen, pushX, pushZ };
}

/**
 * Nudges SparkBot cleanly outside any plateau/ramp sidewall or solid prop if landing from a jump
 * leaves it slightly overlapping an obstacle margin.
 */
export function depenetratePlanetPosition(
  x: number,
  z: number,
  currentY: number,
  barriers: ReadonlyArray<PlanetCrystalBarrier & { active: boolean }> = [],
  botRadius = 0.62
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const plateauClearance = botRadius + 0.1;
  const rampClearance = botRadius + 0.04;

  for (let pass = 0; pass < 2; pass++) {
    const prop = getPlanetPropPenetration(rx, rz, currentY, barriers, botRadius);
    if (prop.maxPen > 0) {
      rx += prop.pushX;
      rz += prop.pushZ;
    }

    for (const p of PLANET_PLATEAUS) {
      if (p.height <= currentY + 0.45) continue;
      const cx = clampRangeVal(rx, p.minX, p.maxX);
      const cz = clampRangeVal(rz, p.minZ, p.maxZ);
      const dx = rx - cx;
      const dz = rz - cz;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-5 && dist < plateauClearance) {
        const push = plateauClearance - dist + 0.008;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      }
    }

    for (const r of PLANET_RAMPS) {
      const cx = clampRangeVal(rx, r.minX, r.maxX);
      const cz = clampRangeVal(rz, r.minZ, r.maxZ);
      const dx = rx - cx;
      const dz = rz - cz;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-5 && dist < rampClearance) {
        const coord = r.axis === 'z' ? cz : cx;
        const span = r.highCoord - r.lowCoord;
        const t = span !== 0 ? clampRangeVal((coord - r.lowCoord) / span, 0, 1) : 0;
        if (t * r.height > currentY + 0.45) {
          const push = rampClearance - dist + 0.008;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        }
      }
    }
  }

  return clampPlanetPosition(rx, rz, botRadius);
}

export function resolvePlanetMove(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  currentY: number,
  barriers: ReadonlyArray<PlanetCrystalBarrier & { active: boolean }> = [],
  botRadius = 0.62
): { x: number; z: number } {
  const clampedTo = clampPlanetPosition(toX, toZ, botRadius);
  const startTerracePen = getPlanetTerracePenetration(fromX, fromZ, currentY, botRadius);
  const startPropPen = getPlanetPropPenetration(fromX, fromZ, currentY, barriers, botRadius).maxPen;

  const canMove = (tx: number, tz: number) => {
    const groundAtTarget = getPlanetGroundY(tx, tz);
    if (groundAtTarget > currentY + 0.48) return false;

    const propPen = getPlanetPropPenetration(tx, tz, currentY, barriers, botRadius).maxPen;
    if (propPen > 0 && !(startPropPen > 0 && propPen < startPropPen - 1e-4)) {
      return false;
    }

    const terracePen = getPlanetTerracePenetration(tx, tz, currentY, botRadius);
    return terracePen === 0 || (startTerracePen > 0 && terracePen < startTerracePen - 1e-4);
  };

  if (canMove(clampedTo.x, clampedTo.z)) return clampedTo;
  const candX = clampPlanetPosition(clampedTo.x, fromZ, botRadius);
  if (canMove(candX.x, candX.z)) return candX;
  const candZ = clampPlanetPosition(fromX, clampedTo.z, botRadius);
  if (canMove(candZ.x, candZ.z)) return candZ;

  const dx = clampedTo.x - fromX;
  const dz = clampedTo.z - fromZ;
  const stepLen = Math.hypot(dx, dz);
  if (stepLen > 1e-4) {
    const baseAngle = Math.atan2(dz, dx);
    for (const offset of [0.38, -0.38, 0.72, -0.72, 1.08, -1.08]) {
      const tx = fromX + Math.cos(baseAngle + offset) * stepLen * 0.78;
      const tz = fromZ + Math.sin(baseAngle + offset) * stepLen * 0.78;
      const c = clampPlanetPosition(tx, tz, botRadius);
      if (canMove(c.x, c.z)) return c;
    }
  }

  // If standing slightly overlapped after a landing, apply gentle depenetration so SparkBot never sticks
  if (startTerracePen > 0 || startPropPen > 0) {
    return depenetratePlanetPosition(fromX, fromZ, currentY, barriers, botRadius);
  }
  return { x: fromX, z: fromZ };
}

export function isPointInPlanetBog(x: number, z: number): { inBog: boolean; bogId: string | null } {
  for (const bog of PLANET_BOGS) {
    const dx = x - bog.x;
    const dz = z - bog.z;
    if (dx * dx + dz * dz <= bog.radius * bog.radius) {
      return { inBog: true, bogId: bog.id };
    }
  }
  return { inBog: false, bogId: null };
}

export function getPlanetBogSpeedMultiplier(
  capabilities: PlanetCapabilities,
  inBog: boolean,
  isAirborne: boolean
): number {
  if (!inBog || isAirborne || capabilities.hasTreads) return 1;
  return 0.48;
}

export function getPlanetPullRadius(capabilities: PlanetCapabilities): number {
  return capabilities.hasMagnet ? 5.2 : 1.55;
}

/**
 * Forward vector in XZ plane for Three.js `rotation.y = yaw` (robot front faces -Z at yaw = 0).
 */
export function getBotForwardXZ(yaw: number): { fx: number; fz: number } {
  return {
    fx: -Math.sin(yaw),
    fz: -Math.cos(yaw)
  };
}

/**
 * Checks which intact crystal barrier falls inside the robot's forward laser beam cone.
 */
export function findLaserTargetBarrier(
  botX: number,
  botZ: number,
  botYaw: number,
  barriers: ReadonlyArray<PlanetCrystalBarrier & { active: boolean }>,
  maxRange = 9.5
): PlanetCrystalBarrier | null {
  const { fx, fz } = getBotForwardXZ(botYaw);
  let best: PlanetCrystalBarrier | null = null;
  let bestDist = maxRange + 1;

  for (const b of barriers) {
    if (!b.active) continue;
    const dx = b.x - botX;
    const dz = b.z - botZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2 || dist > maxRange + b.radius) continue;
    const dot = (dx / dist) * fx + (dz / dist) * fz;
    // Allow generous ~32 deg half-angle cone so kids hit crystals reliably
    if (dot >= 0.84 && dist < bestDist) {
      bestDist = dist;
      best = b;
    }
  }
  return best;
}

export interface PlanetObjectiveGuide {
  targetLabel: string;
  isGate: boolean;
  distanceMeters: number;
  /** World angle in radians relative to North (-Z), clockwise positive for HUD arrow rotation */
  compassAngleRad: number;
}

export function computePlanetObjectiveGuide(
  botX: number,
  botZ: number,
  remainingCores: ReadonlyArray<{ x: number; z: number; name: string }>,
  gateUnlocked: boolean
): PlanetObjectiveGuide {
  if (gateUnlocked || remainingCores.length === 0) {
    const dx = PLANET_EXIT_GATE.x - botX;
    const dz = PLANET_EXIT_GATE.z - botZ;
    return {
      targetLabel: 'Exit Gate',
      isGate: true,
      distanceMeters: Math.round(Math.hypot(dx, dz)),
      compassAngleRad: Math.atan2(dx, -dz)
    };
  }

  let nearest = remainingCores[0];
  let bestDist = Math.hypot(nearest.x - botX, nearest.z - botZ);
  for (let i = 1; i < remainingCores.length; i++) {
    const c = remainingCores[i];
    const d = Math.hypot(c.x - botX, c.z - botZ);
    if (d < bestDist) {
      bestDist = d;
      nearest = c;
    }
  }

  return {
    targetLabel: nearest.name,
    isGate: false,
    distanceMeters: Math.round(bestDist),
    compassAngleRad: Math.atan2(nearest.x - botX, -(nearest.z - botZ))
  };
}

export interface PlanetAdventureMetrics {
  storm?: StormState;
  current?: CurrentState;
  currentOpen?: boolean;
  currentSeconds?: number;
  currentReady?: boolean;
  aqua?: AquaState;
  aquaReady?: boolean;
  aquaAction?: string;
  aquaHeight?: number;
  aquaTargetHeight?: number;
  tide?: TideSurveyState;
  tideReady?: boolean;
  tideAction?: string;
  supply?: SupplyState;
  supplyActions?: SupplyAction[];
  rescuePhase?: RescuePhase;
  rescueReady?: boolean;
  coresCollected: number;
  totalCores: number;
  boltsCollected: number;
  totalBolts: number;
  crystalsShattered: number;
  elapsedSeconds: number;
  gateUnlocked: boolean;
  inBog: boolean;
  boostCooldown: number;
  boostActiveTimer: number;
  laserCooldown: number;
  doubleJumpReady: boolean;
  capabilities: PlanetCapabilities;
  objectiveLabel: string;
  objectiveDistance: number;
  objectiveAngleRad: number;
  status: 'playing' | 'won' | 'exited';
}

export function createInitialPlanetMetrics(capabilities: PlanetCapabilities): PlanetAdventureMetrics {
  const guide = computePlanetObjectiveGuide(
    PLANET_SPAWN.x,
    PLANET_SPAWN.z,
    PLANET_CORES,
    false
  );
  return {
    coresCollected: 0,
    totalCores: PLANET_CORES.length,
    boltsCollected: 0,
    totalBolts: PLANET_BOLTS.length,
    crystalsShattered: 0,
    elapsedSeconds: 0,
    gateUnlocked: false,
    inBog: false,
    boostCooldown: 0,
    boostActiveTimer: 0,
    laserCooldown: 0,
    doubleJumpReady: capabilities.hasThrusters,
    capabilities: { ...capabilities },
    objectiveLabel: guide.targetLabel,
    objectiveDistance: guide.distanceMeters,
    objectiveAngleRad: guide.compassAngleRad,
    status: 'playing'
  };
}

export function computePlanetAdventureReward(metrics: Pick<
  PlanetAdventureMetrics,
  'coresCollected' | 'boltsCollected' | 'crystalsShattered' | 'elapsedSeconds' | 'status'
>): { score: number; boltsEarned: number } {
  const won = metrics.status === 'won';
  const speedBonus = won ? Math.max(0, Math.round((90 - Math.min(90, metrics.elapsedSeconds)) * 0.4)) : 0;
  const score =
    metrics.coresCollected * 120 +
    metrics.boltsCollected * 25 +
    metrics.crystalsShattered * 60 +
    (won ? 250 + speedBonus * 5 : 0);
  const rawBolts =
    metrics.coresCollected * 10 +
    metrics.boltsCollected * 2 +
    metrics.crystalsShattered * 4 +
    (won ? 35 + Math.round(speedBonus * 0.35) : 0);

  return {
    score,
    boltsEarned: Math.max(metrics.coresCollected > 0 || metrics.boltsCollected > 0 ? 8 : 0, Math.min(180, rawBolts))
  };
}
