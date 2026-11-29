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

export function getVillageGroundY(_x: number, _z: number): number {
  return 0;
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
  return false;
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
