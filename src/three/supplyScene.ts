import * as THREE from 'three';
import {SUPPLY_DEPOT,SUPPLY_VILLAGES,type SupplyState} from '../game/spatialSupply';
export function createSupplyScene(){
 const group=new THREE.Group(),resources:{dispose:()=>void}[]=[];
 const track=<T extends {dispose:()=>void}>(v:T)=>{resources.push(v);return v};
 const mat=(color:number)=>track(new THREE.MeshStandardMaterial({color,roughness:.65}));
 const blue=mat(0x38bdf8),orange=mat(0xfbbf24),white=mat(0xe2e8f0),dark=mat(0x334155),green=mat(0x34d399);
 const box=(p:THREE.Group,w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number)=>{
  const mesh=new THREE.Mesh(track(new THREE.BoxGeometry(w,h,d)),m);mesh.position.set(x,y,z);p.add(mesh);return mesh;
 };
 const station=(site:{x:number;z:number},color:number)=>{
  const g=new THREE.Group();g.position.set(site.x,0,site.z);group.add(g);
  const ring=new THREE.Mesh(track(new THREE.TorusGeometry(1.6,.08,8,32)),track(new THREE.MeshBasicMaterial({color})));ring.rotation.x=-Math.PI/2;ring.position.y=.08;g.add(ring);return g;
 };
 const depot=station(SUPPLY_DEPOT,0x94a3b8),clinic=station(SUPPLY_VILLAGES.medicine,0x38bdf8),shop=station(SUPPLY_VILLAGES.tools,0xfbbf24);
 const med=box(depot,.65,.6,.65,blue,-1,.35,0),tools=box(depot,.65,.6,.65,orange,1,.35,0);
 for(const [g,m] of [[clinic,blue],[shop,orange]] as const){
  box(g,1.8,1.7,1.4,white,0,.85,-1.9);box(g,2.1,.25,1.7,m,0,1.83,-1.9);box(g,.65,.9,.1,dark,0,.55,-1.15);
 }
 box(clinic,.6,.16,.12,blue,0,1.34,-1.13);box(clinic,.16,.6,.12,blue,0,1.34,-1.13);
 box(shop,.65,.25,.12,orange,0,1.35,-1.13);
 const clinicLamp=box(clinic,.32,.32,.32,blue,0,2.15,-1.9),shopLamp=box(shop,.32,.32,.32,orange,0,2.15,-1.9);
 const carried=box(group,.7,.55,.7,blue,0,0,0);
 return {group,update(s:SupplyState,x:number,y:number,z:number,yaw:number){
  med.visible=s.cargo!=='medicine'&&!s.delivered.includes('medicine');tools.visible=s.cargo!=='tools'&&!s.delivered.includes('tools');
  clinicLamp.material=s.delivered.includes('medicine')?green:blue;shopLamp.material=s.delivered.includes('tools')?green:orange;
  carried.visible=!!s.cargo;carried.material=s.cargo==='medicine'?blue:orange;carried.position.set(x+Math.cos(yaw)*1.0,y+.65,z-Math.sin(yaw)*1.0);carried.rotation.y=yaw;
 },dispose(){resources.forEach(v=>v.dispose());}};
}
