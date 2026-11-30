import * as THREE from 'three';
import {RESCUE_SITES,type RescuePhase} from '../game/spatialRescue';

export interface RescueScene{
  group:THREE.Group;
  update:(phase:RescuePhase,x:number,y:number,z:number,yaw:number,timeSec?:number)=>void;
  dispose:()=>void;
}

export function createRescueScene(isSoftwareGl = false):RescueScene{
 const group=new THREE.Group();
 const resources:{dispose:()=>void}[]=[];
 const track=<T extends {dispose:()=>void}>(v:T)=>{resources.push(v);return v;};
 const mat=(color:number,roughness=0.45,metalness=0.25,extra:Partial<THREE.MeshStandardMaterialParameters>={})=>
  track(new THREE.MeshStandardMaterial({color,roughness,metalness,...extra}));

 const deckSlate=mat(0x1e293b,0.82,0.18);
 const deckPlinth=mat(0x334155,0.68,0.28);
 const deckTrim=mat(0x475569,0.45,0.55);
 const gridLineMat=mat(0x38bdf8,0.35,0.2,{emissive:0x0284c7,emissiveIntensity:0.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const violetGlow=mat(0xa78bfa,0.28,0.2,{emissive:0x7c3aed,emissiveIntensity:0.75});
 const cyanGlow=mat(0x38bdf8,0.25,0.2,{emissive:0x0ea5e9,emissiveIntensity:0.85});
 const amberGlow=mat(0xfbbf24,0.3,0.25,{emissive:0xd97706,emissiveIntensity:0.65});
 const greenGlow=mat(0x34d399,0.25,0.2,{emissive:0x10b981,emissiveIntensity:0.95});
 const redGlow=mat(0xfb7185,0.28,0.2,{emissive:0xe11d48,emissiveIntensity:0.85});
 const yellow=mat(0xfbbf24,0.42,0.22);
 const blue=mat(0x38bdf8,0.38,0.25);
 const dark=mat(0x0f172a,0.5,0.45);
 const white=mat(0xe2e8f0,0.45,0.18);
 const green=mat(0x34d399,0.35,0.2);

 const box=(parent:THREE.Object3D,w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0,shadow=false)=>{
  const mesh=new THREE.Mesh(track(new THREE.BoxGeometry(w,h,d)),m);
  mesh.position.set(x,y,z);
  mesh.castShadow=shadow&&!isSoftwareGl;
  mesh.receiveShadow=!isSoftwareGl;
  parent.add(mesh);
  return mesh;
 };

 // 1. Citadel Relay Outpost Steel Courtyard Deck + Architectural Grid
 const floor=box(group,96,1.2,108,deckSlate,0,-0.6,-14,false);
 floor.castShadow=false;

 // Raised central courtyard pad
 box(group,28,0.06,34,deckPlinth,0,0.03,-10,false);

 // Recessed luminous circuit grid across the courtyard
 for(let gx=-12;gx<=12;gx+=4){
  box(group,0.08,0.02,32,gridLineMat,gx,0.062,-10);
 }
 for(let gz=6;gz>=-26;gz-=4){
  box(group,26,0.02,0.08,gridLineMat,0,0.062,gz);
 }

 // Glowing deck conduit strips linking Home -> Tool -> Relay -> Stranded Bot
 const addConduit=(x1:number,z1:number,x2:number,z2:number,material:THREE.Material)=>{
  const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);
  const cGroup=new THREE.Group();
  cGroup.position.set((x1+x2)*0.5,0.072,(z1+z2)*0.5);
  cGroup.rotation.y=Math.atan2(dx,dz);
  const strip=box(cGroup,0.22,0.025,len,material,0,0,0);
  group.add(cGroup);
  return strip;
 };
 const conduitTool=addConduit(RESCUE_SITES.return.x,RESCUE_SITES.return.z,RESCUE_SITES.tool.x,RESCUE_SITES.tool.z,amberGlow);
 const conduitRelay=addConduit(RESCUE_SITES.tool.x,RESCUE_SITES.tool.z,RESCUE_SITES.repair.x,RESCUE_SITES.repair.z,redGlow);
 const conduitRescue=addConduit(RESCUE_SITES.repair.x,RESCUE_SITES.repair.z,RESCUE_SITES.rescue.x,RESCUE_SITES.rescue.z,cyanGlow);

 // 2. Citadel Gateway Piers flanking Home Base & Security Perimeter Pylons
 for(const gx of [-3.4,3.4]){
  const pier=new THREE.Group();
  pier.position.set(gx,0,5.2);
  box(pier,1.1,0.26,1.1,deckTrim,0,0.13,0,true);
  box(pier,0.68,2.7,0.68,deckPlinth,0,1.6,0,true);
  box(pier,0.78,0.22,0.78,cyanGlow,0,2.85,0);
  group.add(pier);
 }
 // Overhead Citadel arch header connecting the gateway piers cleanly above camera lookline
 box(group,7.8,0.38,0.62,deckTrim,0,3.15,5.2,true);
 box(group,3.2,0.14,0.7,cyanGlow,0,3.15,5.2);

 const pylonCoords:[number,number,number][]=[
  [-11.5,-22,3.4],[11.5,-22,3.4],
  [-12,-10.5,2.9],[12,-11.5,2.9],
  [-10.5,2.2,2.5],[10.5,2.2,2.5]
 ];
 const pylonCaps:THREE.Mesh[]=[];
 for(const [px,pz,h] of pylonCoords){
  const pg=new THREE.Group();
  pg.position.set(px,0,pz);
  box(pg,1.3,0.24,1.3,deckTrim,0,0.12,0,true);
  box(pg,0.85,h,0.85,dark,0,h*0.5+0.2,0,true);
  box(pg,0.94,0.14,0.94,violetGlow,0,h*0.55,0);
  const cap=box(pg,0.58,0.36,0.58,violetGlow,0,h+0.38,0);
  pylonCaps.push(cap);
  group.add(pg);
 }

 // Distant Citadel Fortress Wall silhouette framing the North horizon
 box(group,32,4.2,1.6,dark,0,2.1,-27.5,false);
 box(group,32,0.24,1.72,violetGlow,0,4.25,-27.5,false);

 // 3. Four Rescue Interaction Stations
 const station=(site:{x:number;z:number},color:number)=>{
  const g=new THREE.Group();
  g.position.set(site.x,0,site.z);
  const ring=new THREE.Mesh(track(new THREE.TorusGeometry(1.5,0.08,8,32)),track(new THREE.MeshBasicMaterial({color})));
  ring.rotation.x=-Math.PI/2;
  ring.position.y=0.095;
  g.add(ring);
  group.add(g);
  return {g,ring};
 };
 const tool=station(RESCUE_SITES.tool,0xfbbf24);
 const relay=station(RESCUE_SITES.repair,0xfb7185);
 const robot=station(RESCUE_SITES.rescue,0x38bdf8);
 const home=station(RESCUE_SITES.return,0x34d399);

 // Tool Crate + Citadel Supply Kiosk behind it (collider at -6.9, -2.4)
 box(tool.g,1.2,0.65,0.8,yellow,0,0.42,0,true);
 box(tool.g,0.45,0.22,0.2,dark,0,0.85,0);
 const kiosk=new THREE.Group();
 kiosk.position.set(-6.9,0,-2.4);
 box(kiosk,1.15,0.2,1.15,deckTrim,0,0.1,0,true);
 box(kiosk,0.86,1.65,0.86,deckPlinth,0,1.02,0,true);
 box(kiosk,0.62,0.32,0.1,amberGlow,0,1.45,0.44);
 group.add(kiosk);

 // Broken Relay Console + Tall Relay Tower with Rotating Dish behind it (collider at 5, -8.95)
 box(relay.g,1,1.45,0.75,dark,0,0.72,0,true);
 const lamp=box(relay.g,0.7,0.45,0.12,redGlow,0,1.17,0.44);

 const tower=new THREE.Group();
 tower.position.set(5,0,-8.95);
 box(tower,1.35,0.24,1.35,deckTrim,0,0.12,0,true);
 box(tower,0.9,2.85,0.9,deckPlinth,0,1.65,0,true);
 const dishPivot=new THREE.Group();
 dishPivot.position.set(0,3.25,0);
 box(dishPivot,0.22,0.45,0.22,deckTrim,0,0.2,0);
 box(dishPivot,1.15,0.68,0.12,cyanGlow,0,0.55,0.18);
 tower.add(dishPivot);
 group.add(tower);

 // Lost Robot + Shielded Rescue Pod Bay behind it (collider at -4, -21.15)
 const bot=new THREE.Group();
 robot.g.add(bot);
 box(bot,0.8,0.65,0.6,white,0,0.45,0,true);
 box(bot,0.62,0.46,0.52,yellow,0,1.0,0,true);
 for(const x of [-0.19,0.19]){
  box(bot,0.14,0.16,0.08,blue,x,1.03,0.30);
  box(bot,0.23,0.29,0.52,dark,x*2,0.18,0);
 }
 const rescuePod=new THREE.Group();
 rescuePod.position.set(-4,0,-21.15);
 box(rescuePod,1.45,0.22,1.2,deckTrim,0,0.11,0,true);
 box(rescuePod,1.15,1.95,0.85,dark,0,1.18,0,true);
 box(rescuePod,0.85,0.22,0.12,cyanGlow,0,1.92,0.44);
 group.add(rescuePod);

 // Home Base Pad
 box(home.g,1.5,0.16,1.5,green,0,0.09,0);
 box(home.g,0.9,0.06,0.9,greenGlow,0,0.19,0);

 const all=[tool,relay,robot,home];
 return {
  group,
  update(phase,x,y,z,yaw,timeSec=0){
   tool.g.visible=phase==='tool';
   const relayRepaired=phase!=='tool'&&phase!=='repair';
   lamp.material=relayRepaired?greenGlow:redGlow;
   conduitTool.material=phase==='tool'?amberGlow:greenGlow;
   conduitRelay.material=relayRepaired?greenGlow:redGlow;
   conduitRescue.material=phase==='return'||phase==='complete'?greenGlow:cyanGlow;
   dishPivot.rotation.y=timeSec*(relayRepaired?2.6:0.35);

   for(let i=0;i<pylonCaps.length;i++){
    const pulse=1+Math.sin(timeSec*3.2+i*0.8)*0.12;
    pylonCaps[i].scale.set(pulse,1,pulse);
   }

   robot.ring.visible=phase==='tool'||phase==='repair'||phase==='rescue';
   if(phase==='return'){
    // The rescued robot is carried on a visible side mount, rather than an independent AI follower.
    bot.position.set(x-RESCUE_SITES.rescue.x+Math.cos(yaw)*1.05,y+0.25,z-RESCUE_SITES.rescue.z-Math.sin(yaw)*1.05);
    bot.rotation.y=yaw;
   }else{
    bot.position.set(0,0,0);
    bot.rotation.y=0;
   }
   if(phase==='complete'){
    bot.position.set(RESCUE_SITES.return.x-RESCUE_SITES.rescue.x+1,0,RESCUE_SITES.return.z-RESCUE_SITES.rescue.z);
   }
   const active=phase==='tool'?0:phase==='repair'?1:phase==='rescue'?2:3;
   all.forEach((v,i)=>{
    const pulse=i===active?1.14+Math.sin(timeSec*4.2)*0.05:0.85;
    v.ring.scale.setScalar(pulse);
   });
  },
  dispose(){for(const v of resources)v.dispose();}
 };
}
