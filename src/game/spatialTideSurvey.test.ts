import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { TIDE_DOCK,TIDE_SITES,startTideSurvey,interactTide,tideGuide,allTideSamples } from './spatialTideSurvey';
import { getLevelById } from './levels';
import { createSpatialEntry,canFinishEnergyExpedition,spatialStarterChassis,beginEnergyExpedition } from './energyExpedition';
import { computeChassisInfo,simulateProgram } from './simulator';
import { createInitialPlanetMetrics,derivePlanetCapabilities,PLANET_BOUNDS } from './planetAdventure';
import { createTideSurveyScene } from '../three/tideSurveyScene';
const at=(p:{x:number;z:number})=>({...p,y:0});
test('scan requires proximity and five different samples; upload requires returning to dock',()=>{
 const fresh=startTideSurvey();
 assert.equal(interactTide(fresh,at(TIDE_DOCK)),fresh);
 assert.equal(interactTide(fresh,{...TIDE_SITES[0],y:3}),fresh);
 let s=fresh;
 for(const t of [...TIDE_SITES].reverse()){
  assert.ok(t.x>=PLANET_BOUNDS.minX&&t.x<=PLANET_BOUNDS.maxX&&t.z>=PLANET_BOUNDS.minZ&&t.z<=PLANET_BOUNDS.maxZ);
  assert.equal(tideGuide(s,at(t)).ready,true);
  s=interactTide(s,at(t));
  assert.ok(s.scanned.includes(t.id));
  assert.equal(interactTide(s,at(t)),s);
 }
 assert.ok(allTideSamples(s));assert.equal(s.uploaded,false);
 assert.equal(tideGuide(s,at(TIDE_DOCK)).action,'Upload research');
 assert.equal(tideGuide(s,at(TIDE_DOCK)).ready,true);
 s=interactTide(s,at(TIDE_DOCK));assert.equal(s.uploaded,true);
 assert.equal(interactTide(s,at(TIDE_DOCK)),s);
 assert.equal(allTideSamples({...s,scanned:Array(5).fill('shell')}),false);
 assert.deepEqual(fresh,startTideSurvey());
});
test('campaign gate rejects old energy rewards, partial data and exited sessions',()=>{
 const l=getLevelById(21)!,entry=createSpatialEntry(l)!;
 const m=createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(spatialStarterChassis(l))));
 const won={...m,status:'won' as const,gateUnlocked:true,coresCollected:5};
 assert.equal(canFinishEnergyExpedition(l,entry,won),false);
 assert.equal(canFinishEnergyExpedition(l,entry,{...won,tide:{scanned:TIDE_SITES.map(t=>t.id),uploaded:false}}),false);
 const complete={...won,tide:{scanned:TIDE_SITES.map(t=>t.id),uploaded:true}};
 assert.equal(canFinishEnergyExpedition(l,entry,complete),true);
 assert.equal(canFinishEnergyExpedition(l,entry,{...complete,status:'exited'}),false);
 assert.equal(canFinishEnergyExpedition(getLevelById(17)!,{...entry,levelId:17},complete),false);
 assert.equal(beginEnergyExpedition(l,simulateProgram(l,spatialStarterChassis(l),[])),null);
});
test('reef scene has independent dock, five sample sites and a resettable visual state',()=>{
 const scene=createTideSurveyScene();assert.equal(scene.group.visible,false);
 assert.ok(scene.group.children.length>10);
 for(const site of TIDE_SITES)assert.ok(scene.group.children.some(c=>c.position.x===site.x&&c.position.z===site.z));
 scene.update(startTideSurvey(),0);
 scene.update({scanned:TIDE_SITES.map(t=>t.id),uploaded:true},1);
 scene.update(startTideSurvey(),0);
 scene.dispose();
});
test('actual campaign renderer enters reef, updates real player coordinates and hides it on exit',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8'),a=fs.readFileSync('src/App.tsx','utf8'),h=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(w,/const tide = mission === 'tide'/);
 assert.match(w,/this.tideScene=createTideSurveyScene\(\)/);
 assert.match(w,/interactTide\(m.tide,\{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ\}\)/);
 assert.match(w,/if\(next.uploaded\)\{m.status='won'/);
 assert.match(w,/if\(this.tideScene\)this.tideScene.group.visible=false/);
 assert.match(a,/interactPlanetTide\(\)/);
 assert.match(h,/disabled=\{!metrics.tideReady\}/);
});


test('five reef landmarks have distinct geometry inside original station footprint and reset status',()=>{
 const scene=createTideSurveyScene();
 try {
  scene.group.updateMatrixWorld(true);
  const signatures=new Set<string>();
  const start=startTideSurvey();scene.update(start,0);
  for(const sample of TIDE_SITES){
   const landmark=scene.group.getObjectByName('reef-landmark-'+sample.id)!;
   const status=scene.group.getObjectByName('reef-status-'+sample.id)!;
   assert.ok(landmark&&status);
   const geometry=landmark.children.map(c=>(c as THREE.Mesh).geometry.type).join(',');
   signatures.add(geometry);
   const bounds=new THREE.Box3().setFromObject(landmark,true);
   assert.ok(bounds.min.x>=sample.x-.82&&bounds.max.x<=sample.x+.82);
   assert.ok(bounds.min.z>=sample.z-.82&&bounds.max.z<=sample.z+.82);
   assert.ok(bounds.min.y>=0&&bounds.max.y<=1);
   const scanned=interactTide(start,at(sample));scene.update(scanned,1);
   assert.equal(status.scale.x,.58);scene.update(start,0);assert.equal(status.scale.x,1);
   assert.equal(landmark.visible,true);
  }
  assert.equal(signatures.size,5);
 }finally{scene.dispose();}
});
