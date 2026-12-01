import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  getVillageGroundY,
  getVillageStreamCenterX,
  getVillageTerrainTilt,
  interactSupply,
  isPointBlockedInVillage,
  resolveVillageMove,
  startSupply,
  supplyActions,
  supplyGuide,
  SUPPLY_DEPOT,
  SUPPLY_VILLAGES,
  VILLAGE_BRIDGE,
  VILLAGE_GARDEN_BRIDGE,
  VILLAGE_BRIDGES,
  VILLAGE_EXPLORATION_ROADS,
  getVillageRoadBridge,
  VILLAGE_CROSSROADS,
  VILLAGE_ROAD_SEGMENTS,
  VILLAGE_TREE_LOCATIONS,
  type Cargo
} from './spatialSupply';
import {getLevelById} from './levels';
import {createEmptyChassis,simulateProgram,findShortestTrackPlan,computeChassisInfo} from './simulator';
import type {CodeBlock} from './types';
import {createInitialPlanetMetrics,derivePlanetCapabilities} from './planetAdventure';
import {requiresSupplyExpedition,beginEnergyExpedition,canFinishEnergyExpedition} from './energyExpedition';
const depot={...SUPPLY_DEPOT,y:0};
const village=(c:Cargo)=>({...SUPPLY_VILLAGES[c],y:0});
test('cargo must be loaded at depot, only one at a time, correct destination required',()=>{
 const fresh=startSupply();
 assert.deepEqual(supplyActions(fresh,depot),['medicine','tools']);
 assert.equal(interactSupply(fresh,village('medicine'),'medicine'),fresh);
 const loaded=interactSupply(fresh,depot,'medicine');
 assert.equal(loaded.cargo,'medicine');
 assert.equal(interactSupply(loaded,depot,'tools'),loaded);
 assert.equal(interactSupply(loaded,village('tools'),'deliver'),loaded);
 assert.equal(interactSupply(loaded,{...village('medicine'),y:3},'deliver'),loaded);
 assert.deepEqual(interactSupply(loaded,depot,'unload'),fresh);
});
test('both delivery orders valid; no duplicate rewards, compass points at matching village',()=>{
 for(const order of [['medicine','tools'],['tools','medicine']] as const){
  let s=startSupply();
  for(const c of order){
   s=interactSupply(s,depot,c);
   assert.equal(supplyGuide(s,depot).label,SUPPLY_VILLAGES[c].label);
   s=interactSupply(s,village(c),'deliver');
   assert.equal(s.cargo,null);assert.ok(s.delivered.includes(c));
   assert.equal(interactSupply(s,village(c),'deliver'),s);
  }
  assert.equal(s.delivered.length,2);assert.deepEqual(supplyActions(s,depot),[]);
 }
 for(const p of [depot,village('medicine'),village('tools')])assert.equal(getVillageGroundY(p.x,p.z),0);
});
test('Level 18 requires verified route and both different deliveries, not rescue or energy completion',()=>{
 const l=getLevelById(18)!;
 assert.deepEqual(Array.from({length:24},(_,i)=>i+1).filter(i=>requiresSupplyExpedition(getLevelById(i)!)),[18]);
 const plan=findShortestTrackPlan(l)!;assert.ok(plan);
 const c=createEmptyChassis();c[2][1]=plan.profile.treads?'treads':'wheels';c[1][2]='laser';
 if(plan.profile.thrusters)c[1][0]='thrusters';if(plan.profile.booster)c[0][1]='booster';
 const route=simulateProgram(l,c,plan.sequence.map((type,i)=>({id:'s'+i,type:type as CodeBlock['type']})));
 assert.equal(route.status,'win');assert.equal(beginEnergyExpedition(l,simulateProgram(l,c,[])),null);
 const session=beginEnergyExpedition(l,route)!;
 const m={...createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(c))),status:'won' as const,gateUnlocked:true,coresCollected:5};
 assert.equal(canFinishEnergyExpedition(l,session,m),false);
 assert.equal(canFinishEnergyExpedition(l,session,{...m,supply:{cargo:null,delivered:['medicine','medicine']}}),false);
 assert.equal(canFinishEnergyExpedition(l,session,{...m,supply:{cargo:null,delivered:['medicine']}}),false);
 assert.equal(canFinishEnergyExpedition(l,session,{...m,supply:{cargo:null,delivered:['medicine','tools']}}),true);
 assert.equal(canFinishEnergyExpedition(l,session,{...m,status:'exited',supply:{cargo:null,delivered:['medicine','tools']}}),false);
});
test('world uses real player position and completion requires both deliveries',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8'),a=fs.readFileSync('src/App.tsx','utf8'),h=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(w,/interactSupply\(m\.supply,\{x:this\.planetBotX,y:this\.planetBotY,z:this\.planetBotZ\},action\)/);
 assert.match(w,/if\(next\.delivered\.length===2\)\{m\.status='won'/);
 assert.match(a,/getSpatialMissionKind\(cur\.currentLevel\)/);
 assert.match(h,/onSupplyInteract\?\.\(action\)/);
});
test('Level 18 uses distinct sunlit valley village terrain, roads, landmarks, and isolates alien crater world',()=>{
 assert.equal(VILLAGE_ROAD_SEGMENTS.length,3);
 for(const pt of [SUPPLY_DEPOT,SUPPLY_VILLAGES.medicine,SUPPLY_VILLAGES.tools,VILLAGE_CROSSROADS]){
  assert.equal(getVillageGroundY(pt.x,pt.z),0);
  assert.equal(isPointBlockedInVillage(pt.x,pt.z),false);
 }
 assert.equal(isPointBlockedInVillage(SUPPLY_DEPOT.x,5.85),true);
 assert.equal(isPointBlockedInVillage(SUPPLY_VILLAGES.medicine.x,-7.65),true);
 assert.equal(isPointBlockedInVillage(SUPPLY_VILLAGES.tools.x,-10.65),true);

 const supplySrc=fs.readFileSync('src/three/supplyScene.ts','utf8');
 assert.match(supplySrc,/valleyFloor/);
 assert.match(supplySrc,/VILLAGE_ROAD_SEGMENTS/);
 assert.match(supplySrc,/lampLocations/);
 assert.match(supplySrc,/treeLocations/);
 assert.match(supplySrc,/clinicBeacon/);
 assert.match(supplySrc,/workshopBeacon/);

 const worldSrc=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(worldSrc,/setVillageLighting\(true\)/);
 assert.match(worldSrc,/0x87ceeb/);
 assert.match(worldSrc,/isPointBlockedInVillage/);
 assert.match(worldSrc,/getVillageGroundY/);
});

test('Studio village renderer retains typed dispatch for rescue, energy, supply and arcade',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8');
 const start=w.slice(w.indexOf('public startPlanetAdventure('),w.indexOf('private updateSupplyGuide()'));
 assert.match(start,/startPlanetAdventure\(gentle: boolean, mission\?: SpatialMissionKind\)/);
 assert.match(start,/const rescue = mission === 'rescue'/);
 assert.match(start,/const supply = mission === 'supply'/);
 assert.match(start,/if\(supply\)\{[\s\S]*?this.planetWorld.planetGroup.visible = false[\s\S]*?createSupplyScene\(this.isSoftwareGl\)/);
 assert.match(start,/else if\(rescue\)\{[\s\S]*?this.planetWorld.planetGroup.visible=false[\s\S]*?createRescueScene\(this.isSoftwareGl\)/);
 assert.match(start,/this.scene.add\(this.rescueScene.group\)/);
 assert.match(start,/this.supplyScene.group.visible=false/);
 assert.match(start,/this.planetWorld.resetCollectibles\(\)/);
 const app=fs.readFileSync('src/App.tsx','utf8');
 assert.match(app,/startPlanetAdventure\(save.gentleSpeed,getSpatialMissionKind\(lvl\)\)/);
 assert.match(app,/startPlanetAdventure\(cur.save.gentleSpeed,getSpatialMissionKind\(cur.currentLevel\)\)/);
 assert.match(app,/startPlanetAdventure\(save.gentleSpeed\);/);
});

test('Level 18 sculpted terrain, arched stone bridge, slope tilt, collision sliding, and sky isolation',()=>{
 const bridgeMidY=getVillageGroundY(VILLAGE_BRIDGE.centerX,VILLAGE_BRIDGE.centerZ);
 assert.ok(bridgeMidY>0.5&&bridgeMidY<=VILLAGE_BRIDGE.archHeight+0.01);
 assert.equal(isPointBlockedInVillage(VILLAGE_BRIDGE.centerX,VILLAGE_BRIDGE.centerZ),false);

 // Bridge side parapets & deep stream outside bridge block traversal while tree trunks block cleanly
 assert.equal(isPointBlockedInVillage(VILLAGE_BRIDGE.centerX,VILLAGE_BRIDGE.centerZ+2.0),true);
 assert.equal(isPointBlockedInVillage(getVillageStreamCenterX(-14),-14),true);
 const [treeX,treeZ]=VILLAGE_TREE_LOCATIONS[0];
 assert.equal(isPointBlockedInVillage(treeX,treeZ),true);

 // Ascending the western bridge approach produces bounded forward slope tilt
 const approachX=VILLAGE_BRIDGE.centerX-1.1*VILLAGE_BRIDGE.dirX;
 const approachZ=VILLAGE_BRIDGE.centerZ-1.1*VILLAGE_BRIDGE.dirZ;
 const yawEast=-Math.PI/2;
 const tilt=getVillageTerrainTilt(approachX,approachZ,yawEast);
 assert.ok(Math.abs(tilt.pitch)>0.01&&Math.abs(tilt.pitch)<=0.22);
 assert.ok(Math.abs(tilt.roll)<=0.22);

 // Sliding resolution deflects along depot rear shed instead of penetrating
 const slid=resolveVillageMove(0,4.2,0.4,5.4,0.52);
 assert.equal(isPointBlockedInVillage(slid.x,slid.z,0.52),false);

 // Per-world sky dome switching keeps Level 18 sunlit while Level 17/13 stay atmospheric
 const worldSrc=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(worldSrc,/skyDomeVillage/);
 assert.match(worldSrc,/skyDomeCrater/);
 assert.match(worldSrc,/skyDomeCitadel/);
 assert.match(worldSrc,/getVillageTerrainTilt/);
 assert.match(worldSrc,/resolveVillageMove/);
});

test('both bridge centerlines support travel in both directions and retain stream barriers',()=>{
 assert.equal(VILLAGE_BRIDGES.length,2);
 for(const b of VILLAGE_BRIDGES){
  for(const direction of [1,-1]){
   const p=(u:number)=>({x:b.centerX+u*b.dirX,z:b.centerZ+u*b.dirZ});
   let from=p(-direction*b.halfSpan);
   for(let i=1;i<=40;i++){
    const to=p(direction*(-b.halfSpan+2*b.halfSpan*i/40));
    assert.equal(isPointBlockedInVillage(to.x,to.z),false,JSON.stringify(to));
    assert.deepEqual(resolveVillageMove(from.x,from.z,to.x,to.z),to);
    assert.ok(Number.isFinite(getVillageGroundY(to.x,to.z)));
    from=to;
   }
  }
  assert.equal(getVillageGroundY(b.centerX,b.centerZ),b.archHeight);
  const side=b.halfWidth+0.08;
  assert.equal(isPointBlockedInVillage(b.centerX-b.dirZ*side,b.centerZ+b.dirX*side),true);
 }
 for(const z of [-14,-20,3.5]) assert.equal(isPointBlockedInVillage(getVillageStreamCenterX(z),z),true);
});
test('garden route connects depot to workshop and supports delivery without shortcuts to victory',()=>{
 assert.equal(getVillageRoadBridge('garden_crossing_road'),VILLAGE_GARDEN_BRIDGE);
 const route=[SUPPLY_DEPOT,{x:0,z:-1},{x:9,z:-1},SUPPLY_VILLAGES.tools];
 let from=route[0];
 for(const end of route.slice(1)){
  const start=from;
  for(let i=1;i<=80;i++){
   const to={x:start.x+(end.x-start.x)*i/80,z:start.z+(end.z-start.z)*i/80};
   assert.equal(isPointBlockedInVillage(to.x,to.z),false,JSON.stringify(to));
   assert.deepEqual(resolveVillageMove(from.x,from.z,to.x,to.z),to);
   from=to;
  }
 }
 assert.equal(VILLAGE_EXPLORATION_ROADS.length,2);
 const loaded=interactSupply(startSupply(),depot,'tools');
 const delivered=interactSupply(loaded,village('tools'),'deliver');
 assert.deepEqual(delivered,{cargo:null,delivered:['tools']});
 assert.deepEqual(interactSupply(delivered,depot,'medicine').cargo,'medicine');
 const scene=fs.readFileSync('src/three/supplyScene.ts','utf8');
 assert.match(scene,/for \(const bridge of VILLAGE_BRIDGES\)/);
 assert.match(scene,/Garden Crossing/);
 assert.match(scene,/getVillageBridgeArchY\(uMid, bridge\)/);
});
