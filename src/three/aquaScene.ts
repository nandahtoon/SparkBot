import * as THREE from 'three';
import { AQUA_DOCK,AQUA_TARGETS,AQUA_COLUMNS,type AquaState } from '../game/spatialAqua';

export function createAquaScene(robotRoot:THREE.Group){
 const group=new THREE.Group();group.visible=false;
 const form=new THREE.Group();form.visible=false;robotRoot.add(form);
 const resources:{dispose:()=>void}[]=[];
 const track=<T extends {dispose:()=>void}>(v:T)=>{resources.push(v);return v;};
 const mat=(color:number,glow=0)=>track(new THREE.MeshStandardMaterial({color,roughness:.65,emissive:glow,emissiveIntensity:glow?.45:0}));
 const dark=mat(0x153c56),sand=mat(0x759d9a),rock=mat(0x294b67),pink=mat(0xe88aaf),teal=mat(0x35cccd,0x139db0),yellow=mat(0xffdc77,0xb48727),green=mat(0x6effbc,0x18a45e),white=mat(0xd2f5ff);
 const box=(w:number,h:number,d:number)=>track(new THREE.BoxGeometry(w,h,d));
 const cylinder=(a:number,b:number,h:number)=>track(new THREE.CylinderGeometry(a,b,h,12));
 const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{
  const v=new THREE.Mesh(g,m);v.position.set(x,y,z);p.add(v);return v;
 };
 mesh(group,box(62,1,70),sand,0,-.5,-12);
 for(const c of AQUA_COLUMNS)mesh(group,cylinder(c.r*.92,c.r,8),rock,c.x,4,c.z);
 const archGeo=track(new THREE.TorusGeometry(3.4,.65,8,24,Math.PI));
 mesh(group,archGeo,dark,-9,0,-21);mesh(group,archGeo,dark,10,0,-22);
 const leaf=track(new THREE.ConeGeometry(.34,2.3,5));
 for(let i=0;i<24;i++){const x=i%2?-17:17,z=4-Math.floor(i/2)*3.2;mesh(group,leaf,i%3?teal:pink,x,1.15,z);}
 const dock=new THREE.Group();dock.position.set(AQUA_DOCK.x,0,AQUA_DOCK.z);group.add(dock);
 mesh(dock,box(3.5,.16,3),white,0,.08,0);mesh(dock,box(1.3,1.4,.5),dark,0,.8,1.55);
 const ring=track(new THREE.TorusGeometry(1.35,.1,8,24));
 const dockRing=mesh(dock,ring,yellow,0,.25,0);dockRing.rotation.x=-Math.PI/2;
 const gem=track(new THREE.IcosahedronGeometry(.55,0));
 const sites=AQUA_TARGETS.map(t=>{
  const g=new THREE.Group();g.position.set(t.x,t.y,t.z);group.add(g);
  const halo=mesh(g,ring,t.kind==='observe'?teal:yellow,0,.7,0);halo.rotation.x=-Math.PI/2;
  const marker=mesh(g,t.kind==='observe'?cylinder(.55,.55,.75):gem,t.kind==='observe'?teal:pink,0,1.05,0);
  if(t.y>0)mesh(group,cylinder(.045,.045,t.y),white,t.x,t.y/2,t.z);
  return {id:t.id,kind:t.kind,halo,marker};
 });
 // Attached to the existing robot, not a substitute vehicle. Deploy two side fins and twin propulsion pods.
 const finGeo=box(.95,.15,.75),podGeo=cylinder(.19,.24,.75);
 const fins=[-1,1].map(sign=>{
  const hinge=new THREE.Group();hinge.position.set(sign*.55,1.05,.18);form.add(hinge);
  mesh(hinge,finGeo,teal,sign*.42,0,.15);
  const pod=mesh(hinge,podGeo,white,sign*.35,-.12,.52);pod.rotation.x=Math.PI/2;
  return {sign,hinge};
 });
 return {group,form,update(s:AquaState,time:number){
  form.visible=group.visible&&s.active;
  for(const f of fins)f.hinge.rotation.z=f.sign*(.18+Math.sin(time*3)*.08);
  for(const t of sites){const complete=s.recorded.includes(t.id);t.halo.material=complete?green:t.kind==='observe'?teal:yellow;t.marker.visible=!complete||t.kind==='observe';t.marker.rotation.y=time*.7;}
  dockRing.material=s.recorded.length===AQUA_TARGETS.length?green:yellow;
 },hide(){group.visible=false;form.visible=false;},dispose(){form.removeFromParent();group.removeFromParent();for(const r of resources)r.dispose();}};
}
