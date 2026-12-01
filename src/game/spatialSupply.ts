export type Cargo = 'medicine' | 'tools';
export type SupplyState = { cargo: Cargo | null; delivered: readonly Cargo[] };
export type SupplyAction = 'medicine' | 'tools' | 'deliver' | 'unload';

export const SUPPLY_DEPOT = { x: 0, z: 3.5 };
export const SUPPLY_VILLAGES = {
  medicine: { x: -14, z: -5, label: 'West clinic' },
  tools: { x: 8, z: -8, label: 'East workshop' }
} as const;

export const VILLAGE_CROSSROADS = { x: 0, z: -6.2 } as const;

export interface VillageRoadSegment {
  id: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  width: number;
}

export const VILLAGE_ROAD_SEGMENTS: readonly VillageRoadSegment[] = [
  { id: 'main_avenue', fromX: 0, fromZ: 3.5, toX: 0, toZ: -6.2, width: 3.2 },
  { id: 'west_clinic_road', fromX: 0, fromZ: -6.2, toX: -14, toZ: -5.0, width: 2.9 },
  { id: 'east_workshop_road', fromX: 0, fromZ: -6.2, toX: 8, toZ: -8.0, width: 2.9 }
];

export const VILLAGE_BRIDGE = {
  centerX: 3.95,
  centerZ: -7.09,
  halfSpan: 2.35,
  halfWidth: 1.55,
  archHeight: 0.56,
  dirX: 8 / Math.hypot(8, -1.8),
  dirZ: -1.8 / Math.hypot(8, -1.8)
} as const;

// South crossing: a second, gentler route from the depot to the workshop.
// Both crossings share terrain and collision geometry; no equipment or save gate.
export const VILLAGE_GARDEN_BRIDGE = {
  centerX: VILLAGE_BRIDGE.centerX + Math.sin((-1 - VILLAGE_BRIDGE.centerZ) * 0.24) * 1.45,
  centerZ: -1,
  halfSpan: 2.55,
  halfWidth: 1.55,
  archHeight: 0.32,
  dirX: 1,
  dirZ: 0
} as const;

export type VillageBridgeDef = {
  readonly centerX: number; readonly centerZ: number;
  readonly halfSpan: number; readonly halfWidth: number;
  readonly archHeight: number; readonly dirX: number; readonly dirZ: number;
};
export const VILLAGE_BRIDGES: readonly VillageBridgeDef[] = [VILLAGE_BRIDGE, VILLAGE_GARDEN_BRIDGE];
export const VILLAGE_EXPLORATION_ROADS: readonly VillageRoadSegment[] = [
  { id: 'garden_crossing_road', fromX: 0, fromZ: -1, toX: 9, toZ: -1, width: 2.9 },
  { id: 'garden_workshop_road', fromX: 9, fromZ: -1, toX: 8, toZ: -8, width: 2.9 }
];
export function getVillageRoadBridge(id: string): VillageBridgeDef | undefined {
  return id === 'east_workshop_road' ? VILLAGE_BRIDGE : id === 'garden_crossing_road' ? VILLAGE_GARDEN_BRIDGE : undefined;
}

export interface VillageObstacleBox {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
}

/**
 * Physical footprints for the buildings behind each interactive front-porch ring
 * so SparkBot glides around building walls without ever blocking pickup/delivery.
 */
export const VILLAGE_OBSTACLES: readonly VillageObstacleBox[] = [
  { id: 'depot_shed', cx: 0, cz: 5.85, halfW: 2.15, halfD: 0.9 },
  { id: 'west_clinic_building', cx: -14, cz: -7.65, halfW: 2.05, halfD: 1.45 },
  { id: 'east_workshop_building', cx: 8, cz: -10.65, halfW: 2.25, halfD: 1.45 },
  { id: 'crossroads_signpost', cx: 2.35, cz: -4.15, halfW: 0.45, halfD: 0.45 }
];

export const VILLAGE_TREE_LOCATIONS: ReadonlyArray<readonly [number, number, number]> = [
  [-6.2, 2.4, 1.05],
  [6.9, 2.2, 1.02],
  [-7.8, -1.6, 0.95],
  [-17.2, -2.5, 1.15],
  [-17.5, -10.8, 1.2],
  [-10.2, -11.8, 1.05],
  [-3.6, -12.4, 1.18],
  [1.2, -13.6, 1.1],
  [13.4, -4.6, 1.05],
  [13.6, -12.4, 1.22],
  [-13.5, -15.6, 1.15],
  [9.2, -16.2, 1.18]
];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, pz - az);
  const t = clamp01(((px - ax) * abx + (pz - az) * abz) / lenSq);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export function getVillageStreamCenterX(z: number): number {
  return VILLAGE_BRIDGE.centerX + Math.sin((z - VILLAGE_BRIDGE.centerZ) * 0.24) * 1.45;
}

export function getVillageBridgeCoords(x: number, z: number, bridge: VillageBridgeDef = VILLAGE_BRIDGE): { u: number; v: number } {
  const dx = x - bridge.centerX;
  const dz = z - bridge.centerZ;
  return {
    u: dx * bridge.dirX + dz * bridge.dirZ,
    v: -dx * bridge.dirZ + dz * bridge.dirX
  };
}

export function getVillageBridgeArchY(u: number, bridge: VillageBridgeDef = VILLAGE_BRIDGE): number {
  const norm = clamp01(Math.abs(u) / bridge.halfSpan);
  if (norm >= 1) return 0;
  return bridge.archHeight * Math.pow(Math.cos(norm * Math.PI * 0.5), 1.35);
}

/**
 * Deterministic continuous heightfield for Level 18 Sunlit Valley Village.
 * Keeps all interactive plazas (Depot, Crossroads, Clinic, Workshop) and approaches
 * smoothly graded at y = 0 while raising the arched stone bridge (+0.56), carving
 * the shallow winding valley stream (-0.58), and sculpting gentle meadow hills.
 */
export function getVillageGroundY(x: number, z: number): number {
  for (const bridge of VILLAGE_BRIDGES) {
    const { u, v } = getVillageBridgeCoords(x, z, bridge);
    if (Math.abs(u) <= bridge.halfSpan && Math.abs(v) <= bridge.halfWidth) {
      return getVillageBridgeArchY(u, bridge);
    }
  }

  let minRoadDist = Math.min(
    Math.hypot(x - SUPPLY_DEPOT.x, z - SUPPLY_DEPOT.z) - 1.5,
    Math.hypot(x - VILLAGE_CROSSROADS.x, z - VILLAGE_CROSSROADS.z) - 1.1,
    Math.hypot(x - SUPPLY_VILLAGES.medicine.x, z - SUPPLY_VILLAGES.medicine.z) - 1.4,
    Math.hypot(x - SUPPLY_VILLAGES.tools.x, z - SUPPLY_VILLAGES.tools.z) - 1.4
  );
  for (const seg of [...VILLAGE_ROAD_SEGMENTS, ...VILLAGE_EXPLORATION_ROADS]) {
    const d = distToSegment(x, z, seg.fromX, seg.fromZ, seg.toX, seg.toZ) - seg.width * 0.45;
    if (d < minRoadDist) minRoadDist = d;
  }
  const roadFade = smoothstep(0.6, 3.4, minRoadDist);

  // Carve winding brook channel outside the bridge span
  const streamX = getVillageStreamCenterX(z);
  const streamDist = Math.abs(x - streamX);
  const bridgeClear = Math.min(...VILLAGE_BRIDGES.map(bridge => {
    const { u, v } = getVillageBridgeCoords(x, z, bridge);
    return smoothstep(bridge.halfSpan - 0.15, bridge.halfSpan + 0.55, Math.hypot(u, Math.max(0, Math.abs(v) - 0.5)));
  }));
  const streamCut = (1 - smoothstep(0.85, 2.35, streamDist)) * bridgeClear * 0.58;

  // Gently sculpt surrounding meadow knolls and valley rim
  const northSlope = smoothstep(-13.5, -26.0, z) * 1.95;
  const westSlope = smoothstep(-15.0, -25.0, x) * 1.45;
  const eastSlope = smoothstep(13.5, 24.5, x) * 1.55;
  const knoll =
    (Math.sin(x * 0.18 + 0.4) * Math.cos(z * 0.17 - 0.3) * 0.5 + 0.5) * 0.55 +
    (Math.sin((x + z) * 0.11) * 0.5 + 0.5) * 0.35;

  const hillLift = (northSlope + westSlope + eastSlope + knoll) * roadFade * (1 - clamp01(streamCut * 2.2));
  return hillLift - streamCut;
}

export function getVillageTerrainTilt(
  x: number,
  z: number,
  yaw: number
): { pitch: number; roll: number } {
  const eps = 0.42;
  const gx = (getVillageGroundY(x + eps, z) - getVillageGroundY(x - eps, z)) / (eps * 2);
  const gz = (getVillageGroundY(x, z + eps) - getVillageGroundY(x, z - eps)) / (eps * 2);

  // Bot forward is (-sin(yaw), -cos(yaw)), right is (cos(yaw), -sin(yaw))
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  const forwardSlope = gx * fx + gz * fz;
  const rightSlope = gx * rx + gz * rz;

  const clampTilt = (val: number) => Math.max(-0.22, Math.min(0.22, val));
  return {
    pitch: clampTilt(Math.atan(forwardSlope) * 0.85),
    roll: clampTilt(-Math.atan(rightSlope) * 0.72)
  };
}

export function isPointBlockedInVillage(x: number, z: number, botRadius = 0.52): boolean {
  for (const box of VILLAGE_OBSTACLES) {
    if (
      Math.abs(x - box.cx) < box.halfW + botRadius &&
      Math.abs(z - box.cz) < box.halfD + botRadius
    ) {
      return true;
    }
  }

  for (const [tx, tz, sc] of VILLAGE_TREE_LOCATIONS) {
    const trunkR = 0.28 * sc;
    if (Math.hypot(x - tx, z - tz) < trunkR + botRadius) {
      return true;
    }
  }

  // Stone bridge side parapets keep SparkBot safely on the bridge roadway
  for (const bridge of VILLAGE_BRIDGES) {
    const { u, v } = getVillageBridgeCoords(x, z, bridge);
    const inBridgeCorridor =
      Math.abs(u) < bridge.halfSpan - 0.15 &&
      Math.abs(v) < bridge.halfWidth + 0.75 + botRadius;
    if (inBridgeCorridor) return Math.abs(v) > bridge.halfWidth - 0.12;
  }
  // Stream remains blocked except at the two traversable bridge corridors.
  const streamX = getVillageStreamCenterX(z);
  if (Math.abs(x - streamX) < 1.0 + botRadius * 0.65) return true;

  return false;
}

export function resolveVillageMove(
  prevX: number,
  prevZ: number,
  candX: number,
  candZ: number,
  botRadius = 0.52
): { x: number; z: number } {
  if (!isPointBlockedInVillage(candX, candZ, botRadius)) {
    return { x: candX, z: candZ };
  }
  if (!isPointBlockedInVillage(candX, prevZ, botRadius)) {
    return { x: candX, z: prevZ };
  }
  if (!isPointBlockedInVillage(prevX, candZ, botRadius)) {
    return { x: prevX, z: candZ };
  }
  // Gentle diagonal deflection so angled bridge parapets and curved banks slide smoothly
  const dx = candX - prevX;
  const dz = candZ - prevZ;
  const stepLen = Math.hypot(dx, dz);
  if (stepLen > 1e-4) {
    const baseAngle = Math.atan2(dz, dx);
    for (const offset of [0.45, -0.45, 0.85, -0.85]) {
      const tx = prevX + Math.cos(baseAngle + offset) * stepLen * 0.75;
      const tz = prevZ + Math.sin(baseAngle + offset) * stepLen * 0.75;
      if (!isPointBlockedInVillage(tx, tz, botRadius)) {
        return { x: tx, z: tz };
      }
    }
  }
  return { x: prevX, z: prevZ };
}

export type SupplyPosition = { x: number; y: number; z: number };
export const startSupply = (): SupplyState => ({ cargo: null, delivered: [] });

const near = (p: SupplyPosition, t: { x: number; z: number }) =>
  Math.hypot(p.x - t.x, p.z - t.z) <= 2 && Math.abs(p.y) <= 0.8;

export function supplyActions(s: SupplyState, p: SupplyPosition): SupplyAction[] {
  if (s.delivered.length === 2) return [];
  if (near(p, SUPPLY_DEPOT)) {
    return s.cargo
      ? ['unload']
      : (['medicine', 'tools'] as const).filter((c) => !s.delivered.includes(c));
  }
  if (s.cargo && near(p, SUPPLY_VILLAGES[s.cargo])) return ['deliver'];
  return [];
}

export function interactSupply(s: SupplyState, p: SupplyPosition, a: SupplyAction): SupplyState {
  if (!supplyActions(s, p).includes(a)) return s;
  if (a === 'unload') return { ...s, cargo: null };
  if (a === 'deliver' && s.cargo) return { cargo: null, delivered: [...s.delivered, s.cargo] };
  if (a === 'medicine' || a === 'tools') return { ...s, cargo: a };
  return s;
}

export function supplyGuide(s: SupplyState, p: SupplyPosition) {
  const t = s.cargo ? SUPPLY_VILLAGES[s.cargo] : { ...SUPPLY_DEPOT, label: 'Supply depot' };
  return {
    label: t.label,
    distance: Math.round(Math.hypot(t.x - p.x, t.z - p.z)),
    angle: Math.atan2(t.x - p.x, -(t.z - p.z)),
    actions: supplyActions(s, p)
  };
}
