import * as THREE from 'three';
import { TIDE_DOCK,TIDE_SITES,type TideSurveyState } from '../game/spatialTideSurvey';

export function createTideSurveyScene(){
  const group=new THREE.Group(); group.visible=false;
  const resources: {dispose:()=>void}[]=[];
  const track=<T extends {dispose:()=>void}>(r:T)=>{resources.push(r);return r;};
  const mat=(color:number,emissive=0)=>track(new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:emissive?0.35:0,roughness:0.78}));
  const sand=mat(0xc0b28a),blue=mat(0x167d96),teal=mat(0x36c7bc),coral=mat(0xff907f),purple=mat(0xa78bfa),kelp=mat(0x248b61),white=mat(0xe2f5fa),done=mat(0x45f3a0,0x16a34a),active=mat(0xffd064,0xb45309);
  const mesh=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{
    const v=new THREE.Mesh(g,m);v.position.set(x,y,z);p.add(v);return v;
  };
  mesh(group,track(new THREE.BoxGeometry(64,1,74)),sand,0,-.5,-12);
  const stripe=track(new THREE.CircleGeometry(1,24));
  const patchMat=mat(0x9da783);
  for(const [x,z,r] of [[-13,0,4],[12,-11,5],[-4,-23,4],[5,-13,3],[-15,-29,3]]){
    const p=mesh(group,stripe,patchMat,x,.012,z);p.rotation.x=-Math.PI/2;p.scale.setScalar(r);
  }
  const ringGeo=track(new THREE.TorusGeometry(1.65,.075,8,32));
  const pillar=track(new THREE.CylinderGeometry(.18,.25,.9,8));
  const sampleGeo=track(new THREE.IcosahedronGeometry(.48,0));
  const tube=track(new THREE.CylinderGeometry(.1,.15,1.25,6));
  const rock=track(new THREE.IcosahedronGeometry(1,0));
  const dock=new THREE.Group();dock.position.set(TIDE_DOCK.x,0,TIDE_DOCK.z);group.add(dock);
  mesh(dock,track(new THREE.BoxGeometry(3,.15,2.7)),blue,0,.08,0);
  mesh(dock,track(new THREE.BoxGeometry(1.3,1.4,.6)),white,0,.8,1.35);
  const uplink=mesh(dock,ringGeo,active,0,.23,0);uplink.rotation.x=-Math.PI/2;
  const pads=TIDE_SITES.map((s,i)=>{
    const g=new THREE.Group();g.position.set(s.x,0,s.z);group.add(g);
    const ring=mesh(g,ringGeo,active,0,.06,0);ring.rotation.x=-Math.PI/2;
    mesh(g,pillar,blue,0,.45,0);
    const sample=mesh(g,sampleGeo,[white,coral,kelp,purple,teal][i],0,1.14,0);
    for(let k=0;k<5;k++){
      const angle=k*Math.PI*2/5;const x=Math.cos(angle)*2.6,z=Math.sin(angle)*2.6;
      const stem=mesh(g,tube,i===2?kelp: i===3?purple:coral,x,.65,z);stem.rotation.z=.2*Math.sin(k*2);stem.scale.y=.6+.25*(k%3);
      mesh(g,rock,blue,x,.15,z).scale.set(.35,.23,.45);
    }
    return {id:s.id,ring,sample};
  });
  // Low-poly reef silhouettes are kept outside interaction pads; no hidden physics barriers.
  for(let i=0;i<18;i++){
    const x=i%2===0?-18:18,z=5-Math.floor(i/2)*4.7;
    const v=mesh(group,rock, i%3===0?purple:blue,x,.8,z);v.scale.set(1.3,1.2+(i%4)*.45,1.8);
  }
  return {group,update(state:TideSurveyState,time:number){
    for(const p of pads){const scanned=state.scanned.includes(p.id);p.ring.material=scanned?done:active;p.sample.rotation.y=time*.8;p.sample.position.y=1.14+Math.sin(time*2+p.sample.id)*.1;}
    uplink.material=state.scanned.length===TIDE_SITES.length?done:blue;
  },dispose(){for(const r of resources)r.dispose();}};
}
