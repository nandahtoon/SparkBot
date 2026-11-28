export type Cargo='medicine'|'tools';
export type SupplyState={cargo:Cargo|null;delivered:readonly Cargo[]};
export type SupplyAction='medicine'|'tools'|'deliver'|'unload';
export const SUPPLY_DEPOT={x:0,z:3.5};
export const SUPPLY_VILLAGES={medicine:{x:-14,z:-5,label:'West clinic'},tools:{x:8,z:-8,label:'East workshop'}} as const;
export type SupplyPosition={x:number;y:number;z:number};
export const startSupply=():SupplyState=>({cargo:null,delivered:[]});
const near=(p:SupplyPosition,t:{x:number;z:number})=>Math.hypot(p.x-t.x,p.z-t.z)<=2&&Math.abs(p.y)<=.8;
export function supplyActions(s:SupplyState,p:SupplyPosition):SupplyAction[]{
 if(s.delivered.length===2)return [];
 if(near(p,SUPPLY_DEPOT))return s.cargo?['unload']:(['medicine','tools'] as const).filter(c=>!s.delivered.includes(c));
 if(s.cargo&&near(p,SUPPLY_VILLAGES[s.cargo]))return ['deliver'];
 return [];
}
export function interactSupply(s:SupplyState,p:SupplyPosition,a:SupplyAction):SupplyState{
 if(!supplyActions(s,p).includes(a))return s;
 if(a==='unload')return {...s,cargo:null};
 if(a==='deliver'&&s.cargo)return {cargo:null,delivered:[...s.delivered,s.cargo]};
 if(a==='medicine'||a==='tools')return {...s,cargo:a};
 return s;
}
export function supplyGuide(s:SupplyState,p:SupplyPosition){
 const t=s.cargo?SUPPLY_VILLAGES[s.cargo]:{...SUPPLY_DEPOT,label:'Supply depot'};
 return {label:t.label,distance:Math.round(Math.hypot(t.x-p.x,t.z-p.z)),angle:Math.atan2(t.x-p.x,-(t.z-p.z)),actions:supplyActions(s,p)};
}
