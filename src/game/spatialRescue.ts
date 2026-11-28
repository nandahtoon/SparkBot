export type RescuePhase='tool'|'repair'|'rescue'|'return'|'complete';
export const RESCUE_SITES={
 tool:{x:-5,z:-2,label:'Tool box',action:'Pick up tool'},
 repair:{x:5,z:-7,label:'Broken relay',action:'Repair relay'},
 rescue:{x:-4,z:-19,label:'Lost robot',action:'Help robot'},
 return:{x:0,z:3.5,label:'Home base',action:'Deliver robot'}
} as const;
export type RescuePosition={x:number;y:number;z:number};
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
