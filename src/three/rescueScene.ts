import * as THREE from 'three';
import {RESCUE_SITES,type RescuePhase} from '../game/spatialRescue';
export interface RescueScene{group:THREE.Group;update:(phase:RescuePhase,x:number,y:number,z:number,yaw:number)=>void;dispose:()=>void}
export function createRescueScene():RescueScene{
 const group=new THREE.Group();const resources:{dispose:()=>void}[]=[];
 const track=<T extends {dispose:()=>void}>(v:T)=>{resources.push(v);return v};
 const mat=(color:number)=>track(new THREE.MeshStandardMaterial({color,roughness:0.45,metalness:0.2}));
 const yellow=mat(0xfbbf24),blue=mat(0x38bdf8),dark=mat(0x1e293b),white=mat(0xe2e8f0),green=mat(0x34d399),red=mat(0xfb7185);
 const box=(parent:THREE.Group,w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0)=>{
  const mesh=new THREE.Mesh(track(new THREE.BoxGeometry(w,h,d)),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 };
 const station=(site:{x:number;z:number},color:number)=>{
  const g=new THREE.Group();g.position.set(site.x,0,site.z);
  const ring=new THREE.Mesh(track(new THREE.TorusGeometry(1.5,0.08,8,32)),track(new THREE.MeshBasicMaterial({color})));
  ring.rotation.x=-Math.PI/2;ring.position.y=.07;g.add(ring);group.add(g);return {g,ring};
 };
 const tool=station(RESCUE_SITES.tool,0xfbbf24),relay=station(RESCUE_SITES.repair,0xfb7185),robot=station(RESCUE_SITES.rescue,0x38bdf8),home=station(RESCUE_SITES.return,0x34d399);
 box(tool.g,1.2,.65,.8,yellow,0,.42);box(tool.g,.45,.22,.2,dark,0,.85);
 box(relay.g,1,1.45,.75,dark,0,.72);const lamp=box(relay.g,.7,.45,.12,red,0,1.17,.44);
 const bot=new THREE.Group();robot.g.add(bot);
 box(bot,.8,.65,.6,white,0,.45);box(bot,.62,.46,.52,yellow,0,1.0);
 for(const x of [-.19,.19]){box(bot,.14,.16,.08,blue,x,1.03,.30);box(bot,.23,.29,.52,dark,x*2,.18);}
 box(home.g,1.1,.16,1.1,green,0,.09);
 const all=[tool,relay,robot,home];
 return {group,update(phase,x,y,z,yaw){
  tool.g.visible=phase==='tool';lamp.material=phase==='tool'||phase==='repair'?red:green;
  robot.ring.visible=phase==='tool'||phase==='repair'||phase==='rescue';
  if(phase==='return'){
   // The rescued robot is carried on a visible side mount, rather than an independent AI follower.
   bot.position.set(x-RESCUE_SITES.rescue.x+Math.cos(yaw)*1.05,y+.25,z-RESCUE_SITES.rescue.z-Math.sin(yaw)*1.05);bot.rotation.y=yaw;
  }else{bot.position.set(0,0,0);bot.rotation.y=0;}
  if(phase==='complete'){bot.position.set(RESCUE_SITES.return.x-RESCUE_SITES.rescue.x+1,0,RESCUE_SITES.return.z-RESCUE_SITES.rescue.z);}
  const active=phase==='tool'?0:phase==='repair'?1:phase==='rescue'?2:3;
  all.forEach((v,i)=>{v.ring.scale.setScalar(i===active?1.15:0.85);});
 },dispose(){for(const v of resources)v.dispose();}};
}
