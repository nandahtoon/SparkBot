export type CurrentPosition={x:number;z:number};
export const CURRENT_HALF_WIDTH=5.5;
export const CURRENT_DOCK={x:0,z:-31.5,label:'Ocean supply station'} as const;
export const CURRENT_GATES=[
 {id:'blue',label:'Blue tide gate',z:-5,period:5,openSeconds:2.4,offset:0},
 {id:'coral',label:'Coral tide gate',z:-15,period:7,openSeconds:2.7,offset:2},
 {id:'deep',label:'Deep tide gate',z:-25,period:9,openSeconds:3.1,offset:4}
] as const;
export type CurrentGateId=typeof CURRENT_GATES[number]['id'];
export type CurrentState={readonly crossed:readonly CurrentGateId[];readonly delivered:boolean};
export const startCurrent=():CurrentState=>({crossed:[],delivered:false});
export const currentComplete=(s:CurrentState)=>s.delivered&&s.crossed.length===CURRENT_GATES.length&&CURRENT_GATES.every((g,i)=>s.crossed[i]===g.id);
export function currentSignal(g:typeof CURRENT_GATES[number],seconds:number){
 const phase=((Math.max(0,seconds)+g.offset)%g.period+g.period)%g.period;
 return {open:phase<g.openSeconds,secondsLeft:phase<g.openSeconds?g.openSeconds-phase:g.period-phase};
}
export function currentMove(s:CurrentState,from:CurrentPosition,to:CurrentPosition,seconds:number):CurrentState|null{
 if(s.delivered||!Number.isFinite(to.x)||!Number.isFinite(to.z)||Math.abs(to.x)>CURRENT_HALF_WIDTH||to.z< -34||to.z>7)return null;
 const next=CURRENT_GATES[s.crossed.length];
 // A crossing is validated at the plane itself, not just at a waypoint. Never skip gates or cross backward.
 const crossed=CURRENT_GATES.filter(g=>from.z>g.z&&to.z<=g.z);
 if(CURRENT_GATES.some(g=>from.z<=g.z&&to.z>g.z))return null;
 if(!crossed.length)return s;
 if(crossed.length!==1||crossed[0]!==next||!currentSignal(next,seconds).open)return null;
 return {...s,crossed:[...s.crossed,next.id]};
}
export function currentGuide(s:CurrentState,p:CurrentPosition,seconds:number){
 const gate=CURRENT_GATES[s.crossed.length];
 const target=gate?{x:0,z:gate.z,label:gate.label}:CURRENT_DOCK;
 const signal=gate?currentSignal(gate,seconds):null;
 return {label:target.label,distance:Math.round(Math.hypot(p.x-target.x,p.z-target.z)),angle:Math.atan2(target.x-p.x,-(target.z-p.z)),open:signal?.open??true,secondsLeft:signal?.secondsLeft??0,ready:!s.delivered&&!gate&&Math.hypot(p.x-CURRENT_DOCK.x,p.z-CURRENT_DOCK.z)<=2};
}
export function deliverCurrent(s:CurrentState,p:CurrentPosition):CurrentState{
 return currentGuide(s,p,0).ready?{...s,delivered:true}:s;
}
export function currentSpeed(z:number,moveZ:number,seconds:number){
 if(z> -1||z< -29)return 1;
 const flow=Math.sin(seconds*0.8+z*.13);
 return 1+Math.max(-1,Math.min(1,moveZ))*flow*.28;
}
