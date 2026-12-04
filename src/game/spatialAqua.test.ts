import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { AQUA_DOCK,AQUA_TARGETS,AQUA_HEIGHTS,AQUA_COLUMNS,startAqua,aquaGuide,interactAqua,changeAquaHeight,advanceAquaHeight,aquaBlocked,aquaCurrentMultiplier,aquaComplete,canAquaSurge,aquaPropulsionSpeed,AQUA_SURGE_SECONDS,AQUA_SURGE_COOLDOWN } from './spatialAqua';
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

test('fin surge is an unlocked Aqua-form ability only while active and ready',()=>{
 const fresh=startAqua(),a=interactAqua(fresh,AQUA_DOCK);
 assert.equal(canAquaSurge(fresh,0,0),false);
 assert.equal(canAquaSurge(a,0,0),true);
 for(const [cooldown,active] of [[5,1.5],[1,0],[0,1],[NaN,0]])assert.equal(canAquaSurge(a,cooldown,active),false);
 assert.equal(canAquaSurge({...a,uploaded:true},0,0),false);
 assert.equal(AQUA_SURGE_SECONDS,1.5);assert.equal(AQUA_SURGE_COOLDOWN,5);
});
test('fin surge improves propulsion and reduces current variation without changing normal speed',()=>{
 for(const gentle of [true,false])for(const z of [-12,2])for(const moveX of [-1,0,1]){
  const base=gentle?4.8:6.2;
  assert.equal(aquaPropulsionSpeed(z,moveX,gentle,0),base*aquaCurrentMultiplier(z,moveX));
  assert.ok(aquaPropulsionSpeed(z,moveX,gentle,1)>aquaPropulsionSpeed(z,moveX,gentle,0));
  assert.ok(aquaPropulsionSpeed(z,moveX,gentle,1)<base*1.5);
 }
 const spread=(active:number)=>aquaPropulsionSpeed(-12,1,false,active)-aquaPropulsionSpeed(-12,-1,false,active);
 assert.ok(spread(1)<spread(0));
});
test('controller wires Aqua surge with cooldown, collision unchanged, and clears at victory',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8'),h=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(w,/canAquaSurge\(m.aqua,m.boostCooldown,m.boostActiveTimer\)/);
 assert.match(w,/m.boostActiveTimer=AQUA_SURGE_SECONDS/);
 assert.match(w,/m.boostCooldown=AQUA_SURGE_COOLDOWN/);
 assert.match(w,/aquaPropulsionSpeed\(this.planetBotZ,moveX,this.gentleSpeed,m.boostActiveTimer\)/);
 assert.match(w,/if \(isAqua\) return !aquaBlocked\(tx,tz\)/);
 assert.match(w,/if\(aquaComplete\(next\)\)\{m.status='won';m.boostActiveTimer=0;m.boostCooldown=0/);
 assert.match(h,/data-testid="aqua-surge-btn" onClick=\{onBoost\}/);
 assert.match(h,/disabled=\{!canAquaSurge/);
});


test('Aqua scene encodes all three depth tiers without changing scan cues or collision footprint',()=>{
 const root=new THREE.Group(),scene=createAquaScene(root);
 try {
  scene.group.updateMatrixWorld(true);
  const outlineGeometries=new Map<number,THREE.BufferGeometry>();
  const fresh=interactAqua(startAqua(),AQUA_DOCK);
  scene.group.visible=true;scene.update(fresh,0);
  for(const t of AQUA_TARGETS){
   const tier=AQUA_HEIGHTS.findIndex(h=>h===t.y);
   const station=scene.group.getObjectByName('aqua-station-'+t.id)!;
   const outline=scene.group.getObjectByName('aqua-depth-outline-'+t.id) as THREE.Mesh<THREE.TorusGeometry>;
   const halo=scene.group.getObjectByName('aqua-status-'+t.id) as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
   const marker=scene.group.getObjectByName('aqua-marker-'+t.id)!;
   assert.ok(station&&outline&&halo&&marker);
   assert.deepEqual(station.position.toArray(),[t.x,t.y,t.z]);
   assert.equal(outline.geometry.parameters.tubularSegments,[32,6,4][tier]);
   if(outlineGeometries.has(tier))assert.equal(outline.geometry,outlineGeometries.get(tier));
   else outlineGeometries.set(tier,outline.geometry);
   assert.equal(scene.group.children.filter(x=>x.name.startsWith('aqua-depth-band-'+t.id+'-')).length,tier);
   const originalMaterial=halo.material,outlineMaterial=outline.material;
   const recorded=interactAqua(fresh,t);scene.update(recorded,1);
   assert.notEqual(halo.material,originalMaterial);assert.equal(outline.material,outlineMaterial);
   assert.equal(marker.visible,t.kind==='observe');
   scene.update(fresh,2);assert.equal(halo.material,originalMaterial);assert.equal(marker.visible,true);
  }
  assert.equal(new Set(outlineGeometries.values()).size,3);
  for(const [i,c] of AQUA_COLUMNS.entries()){
   const column=scene.group.getObjectByName('aqua-reef-column-'+i)!;
   assert.equal(column.children.length,3);
   const bounds=new THREE.Box3().setFromObject(column,true);
   const epsilon=1e-5;
   assert.ok(bounds.min.x>=c.x-c.r-epsilon&&bounds.max.x<=c.x+c.r+epsilon);
   assert.ok(bounds.min.z>=c.z-c.r-epsilon&&bounds.max.z<=c.z+c.r+epsilon);
   assert.ok(Math.abs(bounds.min.y)<epsilon&&Math.abs(bounds.max.y-8)<epsilon);
   assert.equal(aquaBlocked(c.x,c.z),true);
  }
  scene.hide();assert.equal(scene.group.visible,false);assert.equal(scene.form.visible,false);
 }finally{scene.dispose();}
 assert.equal(root.children.length,0);
});
