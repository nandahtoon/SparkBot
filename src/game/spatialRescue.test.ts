import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type {CodeBlock} from './types';
import {
  getRescueGroundY,
  getRescueTerrainTilt,
  interactRescue,
  isPointBlockedInRescue,
  RESCUE_COLLIDERS,
  RESCUE_PLATFORMS,
  RESCUE_RAMPS,
  RESCUE_SITES,
  rescueGuide,
  resolveRescueMove,
  type RescuePhase
} from './spatialRescue';
import {getLevelById} from './levels';
import {createEmptyChassis,simulateProgram,findShortestTrackPlan,computeChassisInfo} from './simulator';
import {
  createInitialPlanetMetrics,
  derivePlanetCapabilities,
  getPlanetGroundY,
  getPlanetTerrainTilt,
  PLANET_BOUNDS,
  PLANET_RAMPS
} from './planetAdventure';
import {requiresRescueExpedition,beginEnergyExpedition,canFinishEnergyExpedition} from './energyExpedition';
const point=(p:keyof typeof RESCUE_SITES)=>({...RESCUE_SITES[p],y:0});
test('rescue requires tool, relay repair, robot pickup and home delivery in order',()=>{
 let phase:RescuePhase='tool';
 assert.equal(interactRescue(phase,point('rescue')),'tool');
 assert.equal(interactRescue(phase,point('return')),'tool');
 assert.equal(interactRescue(phase,{...point('tool'),y:3}),'tool');
 phase=interactRescue(phase,point('tool'));assert.equal(phase,'repair');
 assert.equal(interactRescue(phase,point('rescue')),'repair');
 phase=interactRescue(phase,point('repair'));assert.equal(phase,'rescue');
 phase=interactRescue(phase,point('rescue'));assert.equal(phase,'return');
 assert.equal(interactRescue(phase,point('rescue')),'return');
 assert.equal(interactRescue(phase,point('return')),'complete');
 assert.equal(interactRescue('complete',point('return')),'complete');
});
test('all rescue targets lie on traversable ground and compass tracks next interaction',()=>{
 for(const [phase,p] of Object.entries(RESCUE_SITES)){
  assert.ok(p.x>=PLANET_BOUNDS.minX&&p.x<=PLANET_BOUNDS.maxX&&p.z>=PLANET_BOUNDS.minZ&&p.z<=PLANET_BOUNDS.maxZ);
  assert.equal(getPlanetGroundY(p.x,p.z),0);
  const guide=rescueGuide(phase as RescuePhase,{...p,y:0});assert.equal(guide.ready,true);assert.equal(guide.distance,0);
 }
 assert.equal(rescueGuide('tool',point('return')).ready,false);
});
test('Level 13 requires real route plus completed rescue, not energy-core completion',()=>{
 const l=getLevelById(13)!;
 assert.deepEqual(Array.from({length:24},(_,i)=>i+1).filter(i=>requiresRescueExpedition(getLevelById(i)!)),[13]);
 const plan=findShortestTrackPlan(l)!;assert.ok(plan);
 const c=createEmptyChassis();c[2][1]=plan.profile.treads?'treads':'wheels';c[1][2]='laser';
 if(plan.profile.thrusters)c[1][0]='thrusters';if(plan.profile.booster)c[0][1]='booster';
 const route=simulateProgram(l,c,plan.sequence.map((type,i)=>({id:'r'+i,type:type as CodeBlock['type']})));
 assert.equal(route.status,'win');
 assert.equal(beginEnergyExpedition(l,simulateProgram(l,c,[])),null);
 const session=beginEnergyExpedition(l,route)!;
 const metrics=createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(c)));
 const won={...metrics,status:'won' as const,gateUnlocked:true,coresCollected:5};
 assert.equal(canFinishEnergyExpedition(l,session,won),false);
 assert.equal(canFinishEnergyExpedition(l,session,{...won,rescuePhase:'return'}),false);
 assert.equal(canFinishEnergyExpedition(l,session,{...won,rescuePhase:'complete',status:'exited'}),false);
 assert.equal(canFinishEnergyExpedition(l,session,{...won,rescuePhase:'complete'}),true);
 assert.equal(canFinishEnergyExpedition(getLevelById(17)!,session,{...won,rescuePhase:'complete'}),false);
});
test('real world updates physical proximity and carries the rescued robot to base',()=>{
 const world=fs.readFileSync('src/three/worldScene.ts','utf8'),app=fs.readFileSync('src/App.tsx','utf8'),hud=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(world,/interactRescue\(m.rescuePhase,\{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ\}\)/);
 assert.match(world,/if\(next==='complete'\)\{m.status='won'/);
 assert.match(world,/core.active=false;core.group.visible=false/);
 assert.match(app,/requiresSpatialExpedition\(cur.currentLevel\)/);
 assert.match(hud,/disabled=\{!metrics.rescueReady\}/);
});

test('Level 13 Rescue uses distinct Citadel Outpost terrain, solid colliders, and isolates alien crater world',()=>{
 assert.ok(RESCUE_COLLIDERS.length >= 6);
 for(const pt of Object.values(RESCUE_SITES)){
  assert.equal(getRescueGroundY(pt.x,pt.z),0);
  assert.equal(isPointBlockedInRescue(pt.x,pt.z),false);
 }
 assert.equal(isPointBlockedInRescue(5,-8.95),true);
 assert.equal(isPointBlockedInRescue(-4,-21.15),true);

 const rescueSrc=fs.readFileSync('src/three/rescueScene.ts','utf8');
 assert.match(rescueSrc,/deckSlate/);
 assert.match(rescueSrc,/conduitTool/);
 assert.match(rescueSrc,/pylonCoords/);
 assert.match(rescueSrc,/dishPivot/);

 const worldSrc=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(worldSrc,/0x1a1230/);
 assert.match(worldSrc,/getRescueGroundY/);
 assert.match(worldSrc,/isPointBlockedInRescue/);
});

test('Level 13 terraces/ramps/sliding, Level 17 crater tilt/textures, and HUD ergonomic discipline',()=>{
 assert.ok(RESCUE_PLATFORMS.length >= 2);
 assert.ok(RESCUE_RAMPS.length >= 2);

 const westPlat = RESCUE_PLATFORMS[0];
 const platCenterX = (westPlat.minX + westPlat.maxX) * 0.5;
 const platCenterZ = (westPlat.minZ + westPlat.maxZ) * 0.5;
 assert.equal(getRescueGroundY(platCenterX, platCenterZ), westPlat.height);

 const westRamp = RESCUE_RAMPS[0];
 const rampMidX = (westRamp.minX + westRamp.maxX) * 0.5;
 const rampMidZ = (westRamp.minZ + westRamp.maxZ) * 0.5;
 const rampY = getRescueGroundY(rampMidX, rampMidZ);
 assert.ok(rampY > 0.1 && rampY < westRamp.height);

 const rescueTilt = getRescueTerrainTilt(rampMidX, rampMidZ, 0);
 assert.ok(Math.abs(rescueTilt.pitch) > 0.02 && Math.abs(rescueTilt.pitch) <= 0.24);

 const slid = resolveRescueMove(5, -7.2, 5.1, -8.8, 0, 0.52);
 assert.equal(isPointBlockedInRescue(slid.x, slid.z, 0.52), false);

 const craterRamp = PLANET_RAMPS[0];
 const crMidX = (craterRamp.minX + craterRamp.maxX) * 0.5;
 const crMidZ = (craterRamp.minZ + craterRamp.maxZ) * 0.5;
 const craterTilt = getPlanetTerrainTilt(crMidX, crMidZ, 0);
 assert.ok(Math.abs(craterTilt.pitch) > 0.02 && Math.abs(craterTilt.pitch) <= 0.28);

 const rescueSrc = fs.readFileSync('src/three/rescueScene.ts', 'utf8');
 assert.match(rescueSrc, /applyTextures/);
 assert.match(rescueSrc, /citadelDeck/);

 const planetSrc = fs.readFileSync('src/three/planetWorld.ts', 'utf8');
 assert.match(planetSrc, /applyTextures/);
 assert.match(planetSrc, /craterBasalt/);
 assert.match(planetSrc, /sporePool/);

 const worldSrc = fs.readFileSync('src/three/worldScene.ts', 'utf8');
 assert.match(worldSrc, /planetCamLeadX/);
 assert.match(worldSrc, /resolveRescueMove/);
 assert.match(worldSrc, /getPlanetTerrainTilt/);

  const hudSrc = fs.readFileSync('src/components/PlanetAdventureHud.tsx', 'utf8');
  assert.doesNotMatch(hudSrc, /backdrop-blur/);
});

test('Level 13 prevents platform wall clipping while preserving smooth ramp climbing and clean mobile HUD separation', () => {
  const westPlat = RESCUE_PLATFORMS[0];
  // Walking from courtyard (y = 0) into west_overlook's eastern wall stops outside botRadius + trim clearance
  const blockedApproach = resolveRescueMove(-6.95, -14, -7.45, -14, 0, 0.52);
  assert.ok(blockedApproach.x >= westPlat.maxX + 0.52, `Expected clearance outside west_overlook wall, got x=${blockedApproach.x}`);

  // Walking diagonally against the platform wall slides cleanly along Z without penetrating X
  const wallSlide = resolveRescueMove(-6.95, -14, -7.45, -14.25, 0, 0.52);
  assert.equal(wallSlide.x, -6.95);
  assert.ok(wallSlide.z < -14);

  // Walking straight up west_ramp onto west_overlook climbs seamlessly without snagging
  const westRamp = RESCUE_RAMPS[0];
  let bx = (westRamp.minX + westRamp.maxX) * 0.5;
  let bz = westRamp.lowCoord + 0.8;
  for (let i = 0; i < 40; i++) {
    const by = getRescueGroundY(bx, bz);
    const next = resolveRescueMove(bx, bz, bx, bz - 0.16, by, 0.52);
    bx = next.x;
    bz = next.z;
  }
  assert.ok(bz < westPlat.maxZ - 0.5, `Expected SparkBot to climb ramp onto west_overlook, got z=${bz}`);
  assert.equal(getRescueGroundY(bx, bz), westPlat.height);

  // Side of ramp near the top (where ramp height > 0.45m) also prevents courtyard clipping
  const rampSideApproach = resolveRescueMove(-7.55, -10.3, -7.95, -10.3, 0, 0.52);
  assert.ok(rampSideApproach.x >= westRamp.maxX + 0.52);

  // Mobile TopHud hides disabled 4-stage strip in free-roam Planet Adventure so it cannot overlap PlanetAdventureHud
  const topHudSrc = fs.readFileSync('src/components/TopHud.tsx', 'utf8');
  assert.match(topHudSrc, /showStageStrip = mode !== 'ACTION_RUN_3D' && mode !== 'PLANET_ADVENTURE_3D'/);
  const planetHudSrc = fs.readFileSync('src/components/PlanetAdventureHud.tsx', 'utf8');
  assert.match(planetHudSrc, /splitCompassRowOnMobile/);
});

