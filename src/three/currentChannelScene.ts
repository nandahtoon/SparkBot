import * as THREE from 'three';
import {CURRENT_GATES,CURRENT_DOCK,CURRENT_HALF_WIDTH,currentSignal,type CurrentState} from '../game/spatialCurrent';
export function createCurrentChannelScene(){
 const group=new THREE.Group();group.visible=false;
 const resources:{dispose:()=>void}[]=[];
 const track=<T extends {dispose:()=>void}>(v:T)=>{resources.push(v);return v;};
 const mat=(color:number,emissive=0)=>track(new THREE.MeshStandardMaterial({color,roughness:.7,emissive,emissiveIntensity:emissive?.55:0}));
 const floor=mat(0x285c75),wall=mat(0x16334b),deck=mat(0x79b2ba),green=mat(0x49ffad,0x0ca36b),red=mat(0xff896b,0xe34228),blue=mat(0x38bdf8,0x1374a1),gold=mat(0xffd976);
 const box=(w:number,h:number,d:number)=>track(new THREE.BoxGeometry(w,h,d));
 const mesh=(parent:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{const v=new THREE.Mesh(g,m);v.position.set(x,y,z);parent.add(v);return v;};
 mesh(group,box(13,1,44),floor,0,-.5,-13);
 for(const sign of [-1,1])mesh(group,box(1.5,3.5,44),wall,sign*(CURRENT_HALF_WIDTH+1.1),1.6,-13);
 const gateGeo=box(11.4,.22,.35),postGeo=box(.5,4,.5),signalGeo=track(new THREE.SphereGeometry(.28,12,8));
 // Shared geometry for color-independent signal symbols. Signals are above
 // the collision bars, in front of the gate, with no new gameplay obstacles.
 const signBack=box(1.5,1.12,.12),stroke=box(1,.13,.14),identityPip=box(.24,.20,.12);
 const gates=CURRENT_GATES.map((g,index)=>{
  const safe=mesh(group,box(10.9,.08,3.6),deck,0,.04,g.z+2.25);
  const gate=new THREE.Group();gate.name='current-gate-'+g.id;gate.position.z=g.z;group.add(gate);
  for(const x of [-5.6,5.6])mesh(gate,postGeo,wall,x,2,0);
  mesh(gate,box(11.7,.4,.6),wall,0,4.05,0);
  const bars=[.6,1.4,2.2].map(y=>mesh(gate,gateGeo,red,0,y,0));
  const signals=[-3.8,3.8].map(x=>mesh(gate,signalGeo,red,x,3.4,.2));
  const sign=new THREE.Group();sign.name='current-signal-'+g.id;sign.position.set(0,3.12,.42);gate.add(sign);
  mesh(sign,signBack,wall,0,0,0);
  const symbol=(name:string,material:THREE.Material,segments:readonly (readonly [number,number,number,number])[])=>{
   const symbolGroup=new THREE.Group();symbolGroup.name='current-'+name+'-'+g.id;sign.add(symbolGroup);
   for(const [x,y,angle,length] of segments){
    const segment=mesh(symbolGroup,stroke,material,x,y,.12);
    segment.scale.x=length;segment.rotation.z=angle;
   }
   return symbolGroup;
  };
  const wait=symbol('wait',red,[[0,0,Math.PI/4,.86],[0,0,-Math.PI/4,.86]]);
  const go=symbol('go',green,[[-.2,.12,Math.PI/4,.58],[.2,.12,-Math.PI/4,.58],[0,-.13,Math.PI/2,.55]]);
  const done=symbol('done',green,[[-.18,-.12,-Math.PI/4,.37],[.10,.02,Math.PI/4,.70]]);
  wait.visible=true;go.visible=false;done.visible=false;
  // One, two or three fixed pips identify the gate independently of status.
  const identity=new THREE.Group();identity.name='current-identity-'+g.id;gate.add(identity);
  for(let i=0;i<=index;i++)mesh(identity,identityPip,[blue,gold,deck][index],(i-index/2)*.36,4.05,.37);
  return {g,bars,signals,safe,wait,go,done};
 });
 const arrows:THREE.Mesh[]=[];const arrowGeo=track(new THREE.ConeGeometry(.34,.9,3));
 for(let z=-2;z>-30;z-=2.5)for(const x of [-3.7,3.7]){const v=mesh(group,arrowGeo,blue,x,.16,z);v.rotation.x=-Math.PI/2;arrows.push(v);}
 const dock=new THREE.Group();dock.position.set(CURRENT_DOCK.x,0,CURRENT_DOCK.z);group.add(dock);
 mesh(dock,box(5,.15,3.4),deck,0,.08,0);mesh(dock,box(1.8,1.3,1.1),gold,0,.72,-1.1);
 const ring=mesh(dock,track(new THREE.TorusGeometry(1.8,.09,8,32)),blue,0,.24,0);ring.rotation.x=-Math.PI/2;
 return {group,update(s:CurrentState,seconds:number){
  for(const v of gates){const passed=s.crossed.includes(v.g.id),open=passed||currentSignal(v.g,seconds).open;for(const bar of v.bars){bar.visible=!open;}for(const light of v.signals)light.material=open?green:red;v.safe.material=passed?green:deck;v.wait.visible=!open;v.go.visible=open&&!passed;v.done.visible=passed;}
  for(const arrow of arrows)arrow.rotation.x=Math.sin(seconds*.8+arrow.position.z*.13)>0?Math.PI/2:-Math.PI/2;
  ring.material=s.crossed.length===CURRENT_GATES.length?green:blue;
 },dispose(){group.removeFromParent();for(const r of resources)r.dispose();}};
}
