import * as THREE from 'three';
import { createAquaForm } from './aquaForm';
import { AQUA_DOCK,AQUA_TARGETS,AQUA_COLUMNS,AQUA_HEIGHTS,type AquaState } from '../game/spatialAqua';

export function createAquaScene(robotRoot:THREE.Group){
 const group=new THREE.Group();group.visible=false;
 const aquaForm=createAquaForm(robotRoot);
 const form=aquaForm.group;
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
 // Sculpt three continuous rock strata inside the original column footprint.
 // These remain the same blocked columns, not extra navigation obstacles.
 const reefStone=mat(0x406878),reefCap=mat(0x557f86);
 for(const [i,c] of AQUA_COLUMNS.entries()){
  const column=new THREE.Group();column.name='aqua-reef-column-'+i;column.position.set(c.x,0,c.z);group.add(column);
  const radii=[c.r,c.r*.96,c.r*.98,c.r*.92];
  const levels=[0,...AQUA_HEIGHTS.slice(1),8];
  for(let j=0;j<3;j++){
   const h=levels[j+1]-levels[j];
   mesh(column,cylinder(radii[j+1],radii[j],h),[rock,reefStone,reefCap][j],0,levels[j]+h/2,0);
  }
 }
 const archGeo=track(new THREE.TorusGeometry(3.4,.65,8,24,Math.PI));
 mesh(group,archGeo,dark,-9,0,-21);mesh(group,archGeo,dark,10,0,-22);
 const leaf=track(new THREE.ConeGeometry(.34,2.3,5));
 for(let i=0;i<24;i++){const x=i%2?-17:17,z=4-Math.floor(i/2)*3.2;mesh(group,leaf,i%3?teal:pink,x,1.15,z);}
 const dock=new THREE.Group();dock.position.set(AQUA_DOCK.x,0,AQUA_DOCK.z);group.add(dock);
 mesh(dock,box(3.5,.16,3),white,0,.08,0);mesh(dock,box(1.3,1.4,.5),dark,0,.8,1.55);
 const ring=track(new THREE.TorusGeometry(1.35,.1,8,24));
 const dockRing=mesh(dock,ring,yellow,0,.25,0);dockRing.rotation.x=-Math.PI/2;
 const gem=track(new THREE.IcosahedronGeometry(.55,0));
 // Geometry encodes elevation independently of color: circle / hexagon / square.
 // White outlines are static wayfinding; the original teal/amber/green halo
 // remains the only completion signal. Share geometries across all six sites.
 const depthOutlines=[32,6,4].map(segments=>track(new THREE.TorusGeometry(1.05,.065,6,segments)));
 const mastBand=track(new THREE.TorusGeometry(.19,.045,6,12));
 const mastGeo=cylinder(.045,.045,1);
 const sites=AQUA_TARGETS.map(t=>{
  const g=new THREE.Group();g.name='aqua-station-'+t.id;g.position.set(t.x,t.y,t.z);group.add(g);
  const tier=AQUA_HEIGHTS.findIndex(h=>h===t.y);
  const outline=mesh(g,depthOutlines[tier],white,0,.12,0);
  outline.name='aqua-depth-outline-'+t.id;outline.rotation.x=-Math.PI/2;
  const halo=mesh(g,ring,t.kind==='observe'?teal:yellow,0,.7,0);halo.rotation.x=-Math.PI/2;halo.name='aqua-status-'+t.id;
  const marker=mesh(g,t.kind==='observe'?cylinder(.55,.55,.75):gem,t.kind==='observe'?teal:pink,0,1.05,0);
  marker.name='aqua-marker-'+t.id;
  if(t.y>0){
   const mast=mesh(group,mastGeo,white,t.x,t.y/2,t.z);mast.scale.y=t.y;
   mast.name='aqua-depth-mast-'+t.id;
   // Bands are below the target plane; they never look like scannable halos.
   for(let i=0;i<tier;i++){
    const band=mesh(group,mastBand,white,t.x,AQUA_HEIGHTS[i]+.35,t.z);
    band.name='aqua-depth-band-'+t.id+'-'+i;band.rotation.x=-Math.PI/2;
   }
  }
  return {id:t.id,kind:t.kind,halo,marker};
 });
 return {group,form,update(s:AquaState,time:number,surging=false){
  aquaForm.update(group.visible&&s.active,time,surging&&!s.uploaded);
  for(const t of sites){const complete=s.recorded.includes(t.id);t.halo.material=complete?green:t.kind==='observe'?teal:yellow;t.marker.visible=!complete||t.kind==='observe';t.marker.rotation.y=time*.7;}
  dockRing.material=s.recorded.length===AQUA_TARGETS.length?green:yellow;
 },hide(){group.visible=false;aquaForm.hide();},dispose(){aquaForm.dispose();group.removeFromParent();for(const r of resources)r.dispose();}};
}
