import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';
import { companionPresentation, createCompanionDroneRig } from '../src/three/companionDrone';
import { normalizePlayerLoadout } from '../src/game/shopAndQuests';

test('equipped companion has a visible presentation in every existing campaign world', () => {
  const modes = ['TITLE','BUILD_3D','PAINT_BOOTH','CODE_3D','SIMULATING','CIRCUIT_3D','VICTORY','ACTION_RUN_3D','PLANET_ADVENTURE_3D'];
  for (const mode of modes) {
    assert.notEqual(companionPresentation(mode,'scout_pip'),'hidden',mode);
    assert.equal(companionPresentation(mode,null),'hidden',mode);
  }
  assert.equal(companionPresentation('ACTION_RUN_3D','scout_pip'),'runner');
  assert.equal(companionPresentation('PLANET_ADVENTURE_3D','scout_pip'),'adventure');
  assert.equal(companionPresentation('unknown','scout_pip'),'hidden');
});

test('real drone rig follows during fast movement, jump/depth changes and mission resets', () => {
  const drone=createCompanionDroneRig(), bot=new THREE.Vector3();
  try {
    for(const id of ['scout_pip','magneto_bee','turbo_comet','golden_owl'] as const) {
      drone.setDroneStyle(id);
      drone.update(1/60,0,bot,'adventure');
      assert.equal(drone.root.visible,true);
      assert.equal(drone.getDroneStyle(),id);
      for(let i=1;i<=360;i++){
        bot.set(Math.sin(i/35)*4,1.5+Math.sin(i/25)*1.5,-i/60*16);
        drone.update(1/60,i/60,bot,'adventure');
        assert.ok(drone.root.position.toArray().every(Number.isFinite));
        assert.ok(drone.root.position.distanceTo(bot)<4);
      }
      drone.triggerHappySpin();
      drone.triggerCelebrate();
      drone.update(1/60,7,bot,'adventure');
      assert.equal(drone.root.visible,true);
      bot.set(0,0,0);drone.resetFollow();
      drone.update(1/60,10,bot,'workshop');
      assert.ok(drone.root.position.distanceTo(bot)<3);
      drone.update(1/60,11,bot,'hidden');
      assert.equal(drone.root.visible,false);
      bot.set(20,3,-35);
      drone.update(1/60,12,bot,'adventure');
      assert.ok(drone.root.position.distanceTo(bot)<3);
    }
    drone.setDroneStyle(null);
    drone.update(1/60,13,bot,'adventure');
    assert.equal(drone.root.visible,false);
  } finally { drone.dispose(); }
});

test('existing owned and unequipped companion preferences survive normalization',()=>{
  assert.equal(normalizePlayerLoadout({ownedIds:['scout_pip'],equippedDroneId:'scout_pip'}).equippedDroneId,'scout_pip');
  assert.equal(normalizePlayerLoadout({ownedIds:['scout_pip'],equippedDroneId:null}).equippedDroneId,null);
  assert.equal(normalizePlayerLoadout({ownedIds:[],equippedDroneId:'scout_pip'}).equippedDroneId,null);
});

test('actual world controller updates the companion from real robot coordinates and keeps tap callback',()=>{
  const src=fs.readFileSync('src/three/worldScene.ts','utf8');
  assert.match(src,/this\.companionDrone\.update\(dt, this\.totalTime, this\.rig\.root\.position,\s*companionPresentation\(this\.mode, this\.activeLoadout\.equippedDroneId\)\)/);
  assert.match(src,/if \(this\.mode !== mode\) this\.companionDrone\.resetFollow\(\)/);
  assert.match(src,/this\.cb\.onDroneTap\?\.\(\)/);
  assert.doesNotMatch(src,/const showCompanionDrone/);
});

test('adventure follow leash bounds visual drift at uneven runner frame rates',()=>{
 const drone=createCompanionDroneRig(),bot=new THREE.Vector3();
 try{
  drone.setDroneStyle('scout_pip');drone.update(1/60,0,bot,'adventure');
  for(let i=1;i<=80;i++){
    // Large advances below the teleport threshold, with uneven animation dt.
    bot.set(Math.sin(i/3),0.8+Math.sin(i/4)*0.8,-i*2.7);
    drone.update(i%2?0.001:0.05,i/25,bot,'adventure');
    assert.ok(drone.root.position.distanceTo(bot)<3.1,'runner follow leash');
  }
  drone.triggerCelebrate();
  for(let i=1;i<=50;i++){
    bot.z-=2.7;drone.update(0.001,4+i/25,bot,'adventure');
    assert.ok(drone.root.position.distanceTo(bot)<3.8,'celebration follow leash');
  }
 } finally{drone.dispose();}
});

test('all companion styles stay inside runner tunnel on wall lanes, spin and celebration',()=>{
  const drone=createCompanionDroneRig(),bot=new THREE.Vector3();
  try {
    for(const id of ['scout_pip','magneto_bee','turbo_comet','golden_owl'] as const){
      drone.setDroneStyle(id);
      let t=0;
      for(const [x,y] of [[0,0],[-2.2,0],[-3.33,1.5],[-3.33,3.2],[-3.33,1.5],[-2.2,0],[0,0],[2.2,0],[3.33,1.5],[3.33,3.2],[3.33,1.5],[2.2,0],[0,0]]){
        for(let i=0;i<35;i++){
          const dt=i%2?0.016:0.033;t+=dt;
          bot.set(x,y,-t*16);
          if(i===8)drone.triggerHappySpin();
          if(i===16)drone.triggerCelebrate();
          drone.update(dt,t,bot,'runner');
          assert.equal(drone.root.visible,true);
          assert.ok(Math.abs(drone.root.position.x)<=3.05);
          assert.ok(drone.root.position.y>=0.7 && drone.root.position.y<=3);
          assert.ok(drone.root.position.distanceTo(bot)<4);
          drone.root.updateMatrixWorld(true);
          const bounds=new THREE.Box3().setFromObject(drone.root,true);
          assert.ok(bounds.min.x>-3.85 && bounds.max.x<3.85,'drone geometry inside wall faces');
          assert.ok(bounds.min.y>0 && bounds.max.y<4.35,'drone geometry inside floor/arch clearance');
        }
      }
      drone.resetFollow();bot.set(-3.33,1.5,0);
      drone.update(3,0,bot,'runner');
      assert.ok(drone.root.position.x>bot.x,'left wall shoulder faces inward');
      drone.resetFollow();bot.set(3.33,1.5,0);
      drone.update(3,0,bot,'runner');
      assert.ok(drone.root.position.x<bot.x,'right wall shoulder faces inward');
    }
  } finally {drone.dispose();}
});


test('companion tap spin starts at its actual heading, coalesces taps and completes one turn',()=>{
 const drone=createCompanionDroneRig(),bot=new THREE.Vector3();
 try{
  drone.setDroneStyle('scout_pip');const visual=drone.root.children[0];
  const dt=1/60;for(let i=0;i<120;i++)drone.update(dt,i*dt,bot,'adventure');
  const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  let prev=visual.rotation.y,sum=0;
  drone.triggerHappySpin();
  for(let i=1;i<=51;i++){
   if(i===12||i===29)drone.triggerHappySpin();
   drone.update(dt,2+i*dt,bot,'adventure');
   const d=angleDelta(prev,visual.rotation.y);
   assert.ok(d>=-1e-8&&d<=.13,'bounded forward spin');sum+=d;prev=visual.rotation.y;
  }
  assert.ok(Math.abs(sum-2*Math.PI)<1e-8,'exact single revolution despite repeat taps');
  assert.ok(Math.abs(visual.position.y)<1e-8);assert.ok(Math.abs(visual.scale.x-1)<1e-8);
  drone.update(dt,3,bot,'adventure');
  assert.ok(Math.abs(angleDelta(prev,visual.rotation.y))<.03,'no reverse turn on completion');
 }finally{drone.dispose();}
});

test('companion facing uses shortest arc across the wrap seam and hidden emotes reset',()=>{
 const drone=createCompanionDroneRig(),bot=new THREE.Vector3();
 try{
  drone.setDroneStyle('golden_owl');drone.update(1/60,0,bot,'adventure');
  const visual=drone.root.children[0];visual.rotation.y=-Math.PI+.05;
  const prev=visual.rotation.y;drone.update(1/60,1,bot,'adventure');
  const d=Math.atan2(Math.sin(visual.rotation.y-prev),Math.cos(visual.rotation.y-prev));
  assert.ok(d>0&&d<.03,'short arc, not a full revolution');
  drone.triggerHappySpin();drone.triggerCelebrate();drone.update(.05,2,bot,'adventure');
  assert.ok(visual.position.y>0);
  drone.update(.05,3,bot,'hidden');assert.equal(drone.root.visible,false);
  assert.equal(visual.position.y,0);assert.equal(visual.scale.x,1);
  drone.update(1/60,4,bot,'adventure');assert.equal(drone.root.visible,true);assert.equal(visual.position.y,0);
  assert.ok(drone.root.position.distanceTo(bot)<3);
 }finally{drone.dispose();}
});
