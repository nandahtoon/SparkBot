import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';
import {createAquaForm} from '../three/aquaForm';
import {createAquaScene} from '../three/aquaScene';
import {startAqua,interactAqua,AQUA_DOCK} from './spatialAqua';
const TAU=2*Math.PI;
const delta=(a:number,b:number)=>(b-a+TAU)%TAU;
const rotor=(g:THREE.Group)=>g.getObjectByName('aqua-propeller-1')!;
test('late-session deployment advances rotor continuously and deterministically',()=>{
 const a=createAquaForm(new THREE.Group()),b=createAquaForm(new THREE.Group());
 for(let i=0;i<=60;i++){
  const before=rotor(a.group).rotation.z;
  a.update(true,3600+i/60);b.update(true,i/60);
  const angle=rotor(a.group).rotation.z;
  assert.ok(delta(before,angle)<=9/60+1e-8);
  assert.ok(Math.abs(angle-rotor(b.group).rotation.z)<1e-8);
 }
 a.dispose();b.dispose();
});
test('surge accelerates the existing rotor gradually and returns to normal',()=>{
 const f=createAquaForm(new THREE.Group()),p=rotor(f.group);
 for(let i=0;i<=60;i++)f.update(true,i/60);
 let prev=p.rotation.z,max=0;
 for(let i=61;i<=120;i++){
  f.update(true,i/60,true);const step=delta(prev,p.rotation.z);max=Math.max(max,step);
  assert.ok(step<=21/60+1e-8);prev=p.rotation.z;
 }
 assert.ok(max>.3);
 for(let i=121;i<=180;i++)f.update(true,i/60,false);
 prev=p.rotation.z;f.update(true,181/60);
 assert.ok(Math.abs(delta(prev,p.rotation.z)-9/60)<.0001);
 f.dispose();
});
test('hide, restart and clock reset clear deployment and surge phase',()=>{
 const f=createAquaForm(new THREE.Group()),p=rotor(f.group);
 for(let i=0;i<60;i++)f.update(true,100+i/60,true);
 f.hide();assert.equal(f.group.visible,false);
 f.update(true,10000);assert.equal(p.rotation.z,0);assert.equal(f.group.visible,true);
 f.update(true,10001,true);assert.ok(p.rotation.z<=21*.05);
 f.update(true,1);assert.equal(p.rotation.z,0);
 f.dispose();
});
test('real Aqua scene uses surge state without changing mission state',()=>{
 const root=new THREE.Group(),s=createAquaScene(root),a=interactAqua(startAqua(),AQUA_DOCK);
 s.group.visible=true;
 for(let i=0;i<60;i++)s.update(a,i/60,true);
 assert.equal(s.form.visible,true);assert.equal(a.recorded.length,0);assert.equal(a.uploaded,false);
 s.hide();assert.equal(s.form.visible,false);s.dispose();
 const w=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(w,/aquaScene\?\.update\(m.aqua,this.totalTime,m.boostActiveTimer>0\)/);
 assert.match(w,/aquaScene\?\.update\(next,this.totalTime,m.boostActiveTimer>0\)/);
});
