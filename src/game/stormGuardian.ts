// Campaign Level 17 environmental guardian. Session-only, no save or reward changes.
export const STORM_STABILIZERS = [
  {x:-4.4,z:-25.6,label:'West stabilizer'},
  {x:4.4,z:-25.6,label:'East stabilizer'},
  {x:0,z:-26.4,label:'Central stabilizer'}
] as const;
export const STORM_HOLD_SECONDS=1.2;
export interface StormState { readonly stage:number; readonly charge:number }
export const startStorm=():StormState=>({stage:0,charge:0});
export const stormComplete=(s:StormState)=>s.stage===STORM_STABILIZERS.length&&s.charge===0;
export function advanceStorm(s:StormState, x:number,y:number,z:number, ground:number, dt:number, allCores:boolean):StormState {
  if(!allCores||stormComplete(s))return s;
  const target=STORM_STABILIZERS[s.stage];
  if(!target)return s;
  const near=[x,y,z,ground,dt].every(Number.isFinite)&&Math.hypot(x-target.x,z-target.z)<=1.05&&Math.abs(y-ground)<=0.2;
  if(!near)return s.charge===0?s:{...s,charge:0};
  const charge=Math.min(STORM_HOLD_SECONDS,s.charge+Math.max(0,Math.min(dt,.1)));
  if(charge>=STORM_HOLD_SECONDS-1e-9)return {stage:s.stage+1,charge:0};
  return {...s,charge};
}
export function stormGuide(s:StormState,x:number,z:number){
  const target=STORM_STABILIZERS[s.stage];
  if(!target)return null;
  return {targetLabel:target.label,distanceMeters:Math.round(Math.hypot(target.x-x,target.z-z)),compassAngleRad:Math.atan2(target.x-x,-(target.z-z)),isGate:false};
}
