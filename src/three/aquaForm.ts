import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { disposeObject3D } from './disposeUtils';

/** A visual-only attachment shared by the live Aqua mission and character review. */
export function createAquaForm(parent: THREE.Group) {
  const group = new THREE.Group();
  group.name = 'v2-aqua-form';
  group.visible = false;
  parent.add(group);
  const ceramic = new THREE.MeshStandardMaterial({color:0xd2f5ff,roughness:.28,metalness:.12});
  const teal = new THREE.MeshStandardMaterial({color:0x35cccd,roughness:.34,metalness:.23});
  const dark = new THREE.MeshStandardMaterial({color:0x153c56,roughness:.46,metalness:.4});
  const glow = new THREE.MeshStandardMaterial({color:0x67e8f9,emissive:0x0891b2,emissiveIntensity:.75});
  const finShape = new THREE.Shape();
  finShape.moveTo(0,-.22);finShape.lineTo(.74,-.13);finShape.lineTo(.86,.14);
  finShape.lineTo(.17,.28);finShape.lineTo(0,.19);finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape,{depth:.055,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2});
  finGeo.rotateX(Math.PI/2);
  const podGeo = new RoundedBoxGeometry(.33,.34,.62,4,.14);
  const cuffGeo = new THREE.CylinderGeometry(.165,.165,.085,20).rotateX(Math.PI/2);
  const ringGeo = new THREE.TorusGeometry(.112,.021,8,20);
  const propGeo = new THREE.BoxGeometry(.19,.045,.025);
  const hingeGeo = new THREE.SphereGeometry(.11,16,12);
  const fins = [-1,1].map(side=>{
    const hinge = new THREE.Group();
    hinge.name = 'v2-aqua-hinge-'+side;
    hinge.position.set(side*.55,1.02,.20);
    group.add(hinge);
    const joint = new THREE.Mesh(hingeGeo,dark);hinge.add(joint);
    const fin = new THREE.Mesh(finGeo,teal);
    fin.scale.x = side;fin.position.x = side*.06;hinge.add(fin);
    const pod = new THREE.Mesh(podGeo,ceramic);
    pod.position.set(side*.32,-.12,.36);hinge.add(pod);
    const cuff = new THREE.Mesh(cuffGeo,dark);cuff.position.set(side*.32,-.12,.65);hinge.add(cuff);
    const ring = new THREE.Mesh(ringGeo,glow);ring.position.set(side*.32,-.12,.71);hinge.add(ring);
    const prop = new THREE.Group();prop.position.copy(ring.position);
    for(let i=0;i<3;i++){const blade=new THREE.Mesh(propGeo,teal);blade.rotation.z=i*Math.PI/3;prop.add(blade);}
    hinge.add(prop);
    return {side,hinge,prop};
  });
  let startedAt: number | null = null;
  function update(active:boolean,time:number) {
    if(!active){hide();return;}
    if(startedAt===null || time<startedAt)startedAt=time;
    const progress=THREE.MathUtils.clamp((time-startedAt)/.65,0,1);
    const eased=progress*progress*(3-2*progress);
    group.visible=true;
    for(const {side,hinge,prop} of fins){
      hinge.rotation.z=side*(1.32*(1-eased)+.16*eased+Math.sin(time*3)*.045*eased);
      hinge.rotation.y=-side*.56*(1-eased);
      prop.rotation.z=time*9*side*eased;
    }
  }
  function hide(){group.visible=false;startedAt=null;}
  function dispose(){hide();group.removeFromParent();disposeObject3D(group);}
  return {group,update,hide,dispose};
}
