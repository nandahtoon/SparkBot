import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {advanceLocomotionPhase,locomotionSwing} from './locomotionAnimation';
const TAU=Math.PI*2;
const advance=(p:number,v:number,dt:number,n:number)=>{for(let i=0;i<n;i++)p=advanceLocomotionPhase(p,v,dt,true);return p;};
test('gait phase is continuous across speed changes and long session time',()=>{
 let p=advance(0,6,1/60,3600);
 const q=advanceLocomotionPhase(p,15,1/60,true);
 assert.ok(Math.abs(((q-p+TAU)%TAU)-15*1.05/60)<1e-10);
 assert.ok(Math.abs(locomotionSwing(q,0)-locomotionSwing(p,0))<=15*1.05/60+1e-10);
 assert.ok(p>=0&&p<TAU&&q>=0&&q<TAU);
});
test('shared stride has frame-rate parity and opposite limb cadence',()=>{
 for(const speed of [3,8,15]){
  const a=advance(.2,speed,1/30,120),b=advance(.2,speed,1/60,240);
  assert.ok(Math.abs(Math.sin(a)-Math.sin(b))<1e-9);
  assert.ok(Math.abs(locomotionSwing(a,0)+locomotionSwing(a,1))<1e-9);
 }
});
test('pause holds phase; resume and large or invalid deltas are bounded',()=>{
 const p=.75;assert.ok(Math.abs(advanceLocomotionPhase(p,10,1,false)-p)<1e-12);
 assert.ok(Math.abs(advanceLocomotionPhase(p,10,NaN,true)-p)<1e-12);
 assert.ok(Math.abs(advanceLocomotionPhase(p,10,-1,true)-p)<1e-12);
 const q=advanceLocomotionPhase(p,100000,100,true);
 assert.ok(Math.abs(q-p-22*.05)<1e-10);
 assert.ok(Number.isFinite(advanceLocomotionPhase(NaN,NaN,1,true)));
});
test('real rig shares phase between existing walking arms and boots',()=>{
 const rig=fs.readFileSync('src/three/robotRig.ts','utf8');
 assert.match(rig,/locomotionPhase = advanceLocomotionPhase\(locomotionPhase,p.speed,dt,p.isMoving\)/);
 assert.match(rig,/legPitch = locomotionSwing\(locomotionPhase,idx\) \* 0.52/);
 assert.match(rig,/const swing = locomotionSwing\(locomotionPhase,idx\)/);
 assert.doesNotMatch(rig,/p.time \* Math.max\(8, p.speed/);
});
