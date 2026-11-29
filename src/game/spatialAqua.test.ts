import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { AQUA_DOCK,AQUA_TARGETS,AQUA_HEIGHTS,AQUA_COLUMNS,startAqua,aquaGuide,interactAqua,changeAquaHeight,advanceAquaHeight,aquaBlocked,aquaCurrentMultiplier,aquaComplete } from './spatialAqua';
import { createAquaScene } from '../three/aquaScene';
import { getLevelById } from './levels';
import { createSpatialEntry,spatialStarterChassis,canFinishEnergyExpedition,awardSpatialClear } from './energyExpedition';
import { createInitialPlanetMetrics,derivePlanetCapabilities } from './planetAdventure';
import { computeChassisInfo } from './simulator';
import type {SaveProfile} from './types';

test('transform only at dock, distinct 3D targets and all six actions before upload',()=>{
 const fresh=startAqua();
 assert.equal(interactAqua(fresh,AQUA_TARGETS[0]),fresh);
 assert.equal(changeAquaHeight(fresh,1),fresh);
 let s=interactAqua(fresh,AQUA_DOCK);
 assert.equal(s.active,true);assert.equal(aquaComplete(s),false);
 for(const t of [...AQUA_TARGETS].reverse()){
  assert.equal(interactAqua(s,{...t,y:t.y+2.5}),s);
  assert.equal(aquaGuide(s,t).ready,true);
  s=interactAqua(s,t);assert.ok(s.recorded.includes(t.id));
  assert.equal(interactAqua(s,t),s);
 }
 assert.equal(s.recorded.length,6);assert.equal(aquaComplete(s),false);
 assert.equal(interactAqua(s,{...AQUA_DOCK,y:2.5}),s);
 s=interactAqua(s,AQUA_DOCK);assert.equal(aquaComplete(s),true);
 assert.equal(interactAqua(s,AQUA_DOCK),s);
 assert.equal(aquaComplete({...s,recorded:Array(6).fill('observe-shallow')}),false);
});
test('depth control is bounded and advances smoothly; collision columns avoid all targets',()=>{
 let s=interactAqua(startAqua(),AQUA_DOCK);
 for(let i=0;i<4;i++)s=changeAquaHeight(s,1);
 assert.equal(s.heightIndex,2);
 let y=0;for(let i=0;i<200;i++)y=advanceAquaHeight(s,y,1/60);
 assert.equal(y,AQUA_HEIGHTS[2]);
 for(let i=0;i<4;i++)s=changeAquaHeight(s,-1);
 assert.equal(s.heightIndex,0);
 for(let i=0;i<200;i++)y=advanceAquaHeight(s,y,1/60);
 assert.equal(y,0);
 for(const t of [AQUA_DOCK,...AQUA_TARGETS])assert.equal(aquaBlocked(t.x,t.z),false);
 for(const c of AQUA_COLUMNS)assert.equal(aquaBlocked(c.x,c.z),true);
 assert.ok(aquaCurrentMultiplier(-12,1)>aquaCurrentMultiplier(-12,-1));
 assert.equal(aquaCurrentMultiplier(2,1),1);
});
test('distinct scene attaches visible equipment to real robot and resets/disposes it',()=>{
 const root=new THREE.Group(),scene=createAquaScene(root);
 assert.ok(root.children.includes(scene.form));assert.equal(scene.form.visible,false);
 scene.group.visible=true;scene.update(interactAqua(startAqua(),AQUA_DOCK),1);
 assert.equal(scene.form.visible,true);assert.equal(scene.form.children.length,2);
 scene.hide();assert.equal(scene.form.visible,false);assert.equal(scene.group.visible,false);
 scene.group.visible=true;scene.update(startAqua(),0);assert.equal(scene.form.visible,false);
 scene.dispose();assert.equal(root.children.length,0);
});
test('Level 22 campaign rejects other mission metrics and partial observations; reward once',()=>{
 const l=getLevelById(22)!,entry=createSpatialEntry(l)!;
 const m=createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(spatialStarterChassis(l))));
 let a=interactAqua(startAqua(),AQUA_DOCK);
 for(const t of AQUA_TARGETS)a=interactAqua(a,t);
 const won={...m,status:'won' as const,gateUnlocked:true,coresCollected:5};
 assert.equal(canFinishEnergyExpedition(l,entry,won),false);
 assert.equal(canFinishEnergyExpedition(l,entry,{...won,aqua:a}),false);
 a=interactAqua(a,AQUA_DOCK);
 const complete={...won,aqua:a};
 assert.equal(canFinishEnergyExpedition(l,entry,complete),true);
 assert.equal(canFinishEnergyExpedition(l,entry,{...complete,status:'exited'}),false);
 const save={bonusStars:{},totalBolts:0,passes:0} as unknown as SaveProfile;
 const next=awardSpatialClear(save,l,entry,complete);
 assert.equal(next.totalBolts,50);assert.equal(awardSpatialClear(next,l,entry,complete).totalBolts,50);
});
test('real world and HUD wire depth, collision, interaction and reset',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8'),a=fs.readFileSync('src/App.tsx','utf8'),h=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(w,/createAquaScene\(this\.rig\.visual\)/);
 assert.match(w,/advanceAquaHeight\(m.aqua,this.planetBotY,dt\)/);
 assert.match(w,/interactAqua\(m.aqua,\{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ\}\)/);
 assert.match(w,/!aquaBlocked\(tx,tz\)/);
 assert.match(w,/this.aquaScene\?\.hide\(\)/);
 assert.match(a,/changePlanetAquaHeight\(dir\)/);
 assert.match(h,/aria-label="Dive lower"/);
 assert.match(h,/aria-label="Swim higher"/);
});
