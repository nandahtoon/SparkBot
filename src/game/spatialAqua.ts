export type AquaPosition = {x:number;y:number;z:number};
export const AQUA_DOCK = {x:0,y:0,z:3.5,label:'Research dock'} as const;
export const AQUA_HEIGHTS = [0,2.5,5] as const;
export const AQUA_TARGETS = [
 {id:'observe-shallow',kind:'observe',x:-9,y:0,z:-4,label:'Shell observatory'},
 {id:'sample-shallow',kind:'sample',x:8,y:0,z:-6,label:'Shell sample'},
 {id:'observe-mid',kind:'observe',x:10,y:2.5,z:-14,label:'Coral observatory'},
 {id:'sample-mid',kind:'sample',x:-10,y:2.5,z:-17,label:'Coral sample'},
 {id:'observe-high',kind:'observe',x:-8,y:5,z:-26,label:'Upper reef observatory'},
 {id:'sample-high',kind:'sample',x:9,y:5,z:-27,label:'Upper reef sample'}
] as const;
export const AQUA_COLUMNS = [{x:0,z:-10,r:2.6},{x:1,z:-22,r:2.9}] as const;
export type AquaTargetId = typeof AQUA_TARGETS[number]['id'];
export type AquaState = {readonly active:boolean;readonly heightIndex:number;readonly recorded:readonly AquaTargetId[];readonly uploaded:boolean};
export const startAqua = ():AquaState=>({active:false,heightIndex:0,recorded:[],uploaded:false});
export const aquaComplete = (s:AquaState)=>s.active&&s.uploaded&&s.recorded.length===AQUA_TARGETS.length&&AQUA_TARGETS.every(t=>s.recorded.includes(t.id));
const distance=(p:AquaPosition,t:AquaPosition)=>Math.hypot(p.x-t.x,p.y-t.y,p.z-t.z);
export function aquaGuide(s:AquaState,p:AquaPosition){
 const remaining=AQUA_TARGETS.filter(t=>!s.recorded.includes(t.id));
 const target=!s.active||remaining.length===0?AQUA_DOCK:remaining.reduce((a,b)=>distance(p,a)<=distance(p,b)?a:b);
 return {label:target.label,distance:Math.round(distance(p,target)),angle:Math.atan2(target.x-p.x,-(target.z-p.z)),height:target.y,ready:!s.uploaded&&distance(p,target)<=1.7,action:!s.active?'Deploy Aqua Form':remaining.length===0?'Upload research':'kind' in target&&target.kind==='observe'?'Observe':'Collect sample'};
}
export function interactAqua(s:AquaState,p:AquaPosition):AquaState{
 if(s.uploaded||!aquaGuide(s,p).ready)return s;
 if(!s.active)return {...s,active:true};
 const target=AQUA_TARGETS.find(t=>!s.recorded.includes(t.id)&&distance(p,t)<=1.7);
 if(target)return {...s,recorded:[...s.recorded,target.id]};
 if(AQUA_TARGETS.every(t=>s.recorded.includes(t.id))&&distance(p,AQUA_DOCK)<=1.7)return {...s,uploaded:true};
 return s;
}
export function changeAquaHeight(s:AquaState,dir:-1|1):AquaState{
 if(!s.active||s.uploaded)return s;
 const heightIndex=Math.max(0,Math.min(AQUA_HEIGHTS.length-1,s.heightIndex+dir));
 return heightIndex===s.heightIndex?s:{...s,heightIndex};
}
export function advanceAquaHeight(s:AquaState,y:number,dt:number):number{
 const target=AQUA_HEIGHTS[s.heightIndex]??0;
 const step=2.5*Math.max(0,Math.min(dt,.1));
 return y+Math.sign(target-y)*Math.min(Math.abs(target-y),step);
}
export const aquaBlocked=(x:number,z:number)=>Math.abs(x)>15.6||z<-33.2||z>6.4||AQUA_COLUMNS.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+.62);
export function resolveAquaMove(fromX:number,fromZ:number,toX:number,toZ:number):{x:number;z:number}{
 if(!aquaBlocked(toX,toZ))return {x:toX,z:toZ};
 if(!aquaBlocked(toX,fromZ))return {x:toX,z:fromZ};
 if(!aquaBlocked(fromX,toZ))return {x:fromX,z:toZ};
 const dx=toX-fromX,dz=toZ-fromZ,stepLen=Math.hypot(dx,dz);
 if(stepLen>1e-4){
  const baseAngle=Math.atan2(dz,dx);
  for(const offset of [0.42,-0.42,0.82,-0.82]){
   const tx=fromX+Math.cos(baseAngle+offset)*stepLen*0.78;
   const tz=fromZ+Math.sin(baseAngle+offset)*stepLen*0.78;
   if(!aquaBlocked(tx,tz))return {x:tx,z:tz};
  }
 }
 return {x:fromX,z:fromZ};
}
export function aquaCurrentMultiplier(z:number,moveX:number){
 return z<-8&&z>-19?1+Math.max(-1,Math.min(1,moveX))*.22:1;
}

// Integrated Aqua fins provide a short optional thrust burst, independent of
// the ground chassis booster. Existing mission interaction radius is unchanged.
export const AQUA_SURGE_SECONDS=1.5;
export const AQUA_SURGE_COOLDOWN=5;
export function canAquaSurge(s:AquaState,cooldown:number,activeTimer:number):boolean {
 return s.active&&!s.uploaded&&Number.isFinite(cooldown)&&Number.isFinite(activeTimer)&&cooldown<=0&&activeTimer<=0;
}
export function aquaPropulsionSpeed(z:number,moveX:number,gentle:boolean,surgeSeconds:number):number {
 const base=gentle?4.8:6.2;
 const current=aquaCurrentMultiplier(z,moveX);
 // Stabilized fins reduce current drift during thrust. Normal movement is unchanged.
 return surgeSeconds>0?base*1.35*(1+(current-1)*.35):base*current;
}
