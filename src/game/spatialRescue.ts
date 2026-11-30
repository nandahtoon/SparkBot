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

export function getRescueGroundY(_x: number, _z: number): number {
  return 0;
}

export function isPointBlockedInRescue(x: number, z: number, botRadius = 0.52): boolean {
  for (const col of RESCUE_COLLIDERS) {
    if (Math.hypot(x - col.x, z - col.z) < col.radius + botRadius) {
      return true;
    }
  }
  return false;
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
