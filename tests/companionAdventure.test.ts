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
  assert.equal(companionPresentation('ACTION_RUN_3D','scout_pip'),'adventure');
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
