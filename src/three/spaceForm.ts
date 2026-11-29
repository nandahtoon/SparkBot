import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { disposeObject3D } from './disposeUtils';

/** Studio-only exploration suit prototype. No flight, oxygen, or mission capabilities. */
export function createSpaceForm(parent: THREE.Group) {
  const group = new THREE.Group();
  group.name = 'v2-space-form';
  group.visible = false;
  parent.add(group);
  const ivory = new THREE.MeshStandardMaterial({color:0xf4f4ef,roughness:.29,metalness:.15});
  const gold = new THREE.MeshStandardMaterial({color:0xf5b82d,roughness:.32,metalness:.34});
  const dark = new THREE.MeshStandardMaterial({color:0x233249,roughness:.42,metalness:.25});
  const glow = new THREE.MeshStandardMaterial({color:0x67e8f9,emissive:0x0891b2,emissiveIntensity:.75});
  const mesh = (p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number) => {
    const obj = new THREE.Mesh(g,m);obj.position.set(x,y,z);p.add(obj);return obj;
  };
  // Open-front helmet protection leaves the original expressive face and antenna visible.
  const helmet = new THREE.Group();helmet.position.set(0,1.76,.12);group.add(helmet);
  const hoop = new THREE.TorusGeometry(.65,.045,10,36,Math.PI*1.38);
  const rim = mesh(helmet,hoop,ivory,0,.01,.03);rim.rotation.z=Math.PI*.81;
  const trim = mesh(helmet,new THREE.TorusGeometry(.65,.018,8,36,Math.PI*1.38),gold,0,.01,-.018);trim.rotation.z=rim.rotation.z;
  const collar = mesh(group,new THREE.TorusGeometry(.39,.045,10,28),dark,0,1.24,0);collar.rotation.x=Math.PI/2;
  const pack = new THREE.Group();pack.position.set(0,.91,.54);group.add(pack);
  mesh(pack,new RoundedBoxGeometry(.58,.60,.32,4,.075),ivory,0,0,.08);
  mesh(pack,new RoundedBoxGeometry(.32,.33,.045,3,.035),dark,0,.02,.255);
  mesh(pack,new RoundedBoxGeometry(.23,.055,.025,2,.012),glow,0,.10,.284);
  const podGeo=new RoundedBoxGeometry(.22,.40,.26,3,.07);
  const ringGeo=new THREE.TorusGeometry(.09,.016,8,18).rotateX(Math.PI/2);
  const panelGeo=new RoundedBoxGeometry(.34,.055,.38,3,.024);
  const cellGeo=new RoundedBoxGeometry(.12,.012,.14,2,.006);
  const panels=[-1,1].map(side=>{
    mesh(pack,podGeo,gold,side*.31,-.02,.07);
    mesh(pack,ringGeo,glow,side*.31,-.24,.07);
    const hinge=new THREE.Group();hinge.name='v2-space-panel-'+side;
    hinge.position.set(side*.30,.17,.16);pack.add(hinge);
    mesh(hinge,panelGeo,gold,side*.19,0,0);
    for(const x of [.12,.26]) for(const z of [-.085,.085])mesh(hinge,cellGeo,dark,side*x,.034,z);
    return {side,hinge};
  });
  let start:number|null=null;
  function update(active:boolean,time:number) {
    if(!active){hide();return;}
    if(start===null||time<start)start=time;
    const p=THREE.MathUtils.clamp((time-start)/.8,0,1);
    const e=p*p*(3-2*p);
    group.visible=true;
    for(const {side,hinge} of panels)hinge.rotation.z=side*(1.42*(1-e)+.08*e);
  }
  function hide(){group.visible=false;start=null;}
  function dispose(){hide();group.removeFromParent();disposeObject3D(group);}
  return {group,update,hide,dispose};
}
