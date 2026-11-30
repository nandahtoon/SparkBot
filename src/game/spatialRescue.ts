export type RescuePhase='tool'|'repair'|'rescue'|'return'|'complete';
export const RESCUE_SITES={
 tool:{x:-5,z:-2,label:'Tool box',action:'Pick up tool'},
 repair:{x:5,z:-7,label:'Broken relay',action:'Repair relay'},
 rescue:{x:-4,z:-19,label:'Lost robot',action:'Help robot'},
 return:{x:0,z:3.5,label:'Home base',action:'Deliver robot'}
} as const;
export type RescuePosition={x:number;y:number;z:number};

export interface RescueCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface RescuePlatform {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface RescueRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  lowCoord: number;
  highCoord: number;
  height: number;
}

/**
 * Stepped flank command terraces flanking the central Citadel courtyard.
 * Every RESCUE_SITES coordinate stays at groundY === 0 for clean mission compatibility.
 */
export const RESCUE_PLATFORMS: RescuePlatform[] = [
  { id: 'west_overlook', minX: -12.8, maxX: -7.6, minZ: -17.2, maxZ: -10.8, height: 0.72 },
  { id: 'east_overlook', minX: 7.6, maxX: 12.8, minZ: -20.2, maxZ: -13.6, height: 0.72 }
];

export const RESCUE_RAMPS: RescueRamp[] = [
  { id: 'west_ramp', minX: -12.2, maxX: -8.2, minZ: -10.8, maxZ: -7.4, axis: 'z', lowCoord: -7.4, highCoord: -10.8, height: 0.72 },
  { id: 'east_ramp', minX: 8.2, maxX: 12.2, minZ: -13.6, maxZ: -10.2, axis: 'z', lowCoord: -10.2, highCoord: -13.6, height: 0.72 }
];

export const RESCUE_COLLIDERS: RescueCollider[] = [
  { id: 'gate_west', x: -3.4, z: 5.2, radius: 0.72 },
  { id: 'gate_east', x: 3.4, z: 5.2, radius: 0.72 },
  { id: 'tool_kiosk', x: -6.9, z: -2.4, radius: 0.75 },
  { id: 'relay_tower', x: 5, z: -8.95, radius: 0.85 },
  { id: 'rescue_pod', x: -4, z: -21.15, radius: 0.9 },
  { id: 'pylon_nw', x: -11.5, z: -22, radius: 0.85 },
  { id: 'pylon_ne', x: 11.5, z: -22, radius: 0.85 },
  { id: 'pylon_mw', x: -12, z: -10.5, radius: 0.85 },
  { id: 'pylon_me', x: 12, z: -11.5, radius: 0.85 },
  { id: 'pylon_sw', x: -10.5, z: 2.2, radius: 0.85 },
  { id: 'pylon_se', x: 10.5, z: 2.2, radius: 0.85 }
];

export function getRescueGroundY(x: number, z: number): number {
  let maxY = 0;
  for (const p of RESCUE_PLATFORMS) {
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      if (p.height > maxY) maxY = p.height;
    }
  }
  for (const r of RESCUE_RAMPS) {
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

export function getRescueTerrainTilt(
  x: number,
  z: number,
  yaw: number
): { pitch: number; roll: number } {
  const sample = 0.42;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  const hFront = getRescueGroundY(x + fx * sample, z + fz * sample);
  const hBack = getRescueGroundY(x - fx * sample, z - fz * sample);
  const hRight = getRescueGroundY(x + rx * sample, z + rz * sample);
  const hLeft = getRescueGroundY(x - rx * sample, z - rz * sample);

  const rawPitch = Math.atan2(hFront - hBack, sample * 2);
  const rawRoll = -Math.atan2(hRight - hLeft, sample * 2);
  return {
    pitch: Math.max(-0.24, Math.min(0.24, rawPitch)),
    roll: Math.max(-0.22, Math.min(0.22, rawRoll))
  };
}

export function isPointBlockedInRescue(x: number, z: number, botRadius = 0.52): boolean {
  for (const col of RESCUE_COLLIDERS) {
    if (Math.hypot(x - col.x, z - col.z) < col.radius + botRadius) {
      return true;
    }
  }
  return false;
}

export function resolveRescueMove(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  currentY: number,
  botRadius = 0.52
): { x: number; z: number } {
  const canMove = (tx: number, tz: number) =>
    !isPointBlockedInRescue(tx, tz, botRadius) && getRescueGroundY(tx, tz) <= currentY + 0.45;
  if (canMove(toX, toZ)) return { x: toX, z: toZ };
  if (canMove(toX, fromZ)) return { x: toX, z: fromZ };
  if (canMove(fromX, toZ)) return { x: fromX, z: toZ };
  return { x: fromX, z: fromZ };
}

export function rescueTarget(phase:RescuePhase){return RESCUE_SITES[phase==='complete'?'return':phase];}
export function rescueInReach(phase:RescuePhase,p:RescuePosition){
 const target=rescueTarget(phase);
 return phase!=='complete'&&Math.hypot(p.x-target.x,p.z-target.z)<=2&&Math.abs(p.y)<=0.8;
}
export function interactRescue(phase:RescuePhase,p:RescuePosition):RescuePhase{
 if(!rescueInReach(phase,p))return phase;
 switch(phase){case 'tool':return 'repair';case 'repair':return 'rescue';case 'rescue':return 'return';case 'return':return 'complete';default:return phase;}
}
export function rescueGuide(phase:RescuePhase,p:RescuePosition){
 const t=rescueTarget(phase);return {label:t.label,action:t.action,distance:Math.round(Math.hypot(t.x-p.x,t.z-p.z)),angle:Math.atan2(t.x-p.x,-(t.z-p.z)),ready:rescueInReach(phase,p)};
}
