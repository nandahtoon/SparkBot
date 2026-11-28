import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {getLevelById} from './levels';
import {computeChassisInfo} from './simulator';
import {createInitialPlanetMetrics,derivePlanetCapabilities} from './planetAdventure';
import {createSpatialEntry,spatialStarterChassis,awardSpatialClear,canFinishEnergyExpedition} from './energyExpedition';
import type {SaveProfile} from './types';

test('only existing spatial campaign levels start directly with a budget-valid drive chassis',()=>{
 assert.deepEqual(Array.from({length:24},(_,i)=>i+1).filter(id=>createSpatialEntry(getLevelById(id)!)),[13,17,18]);
 for(const id of [13,17,18]){
  const l=getLevelById(id)!; const entry=createSpatialEntry(l)!;
  assert.equal(entry.route,null);
  const info=computeChassisInfo(spatialStarterChassis(l));
  assert.equal(info.hasDrive,true);assert.ok(info.cost<=l.budget);
  for(const flag of ['isDaily','isSandbox','isDebug','isClassCode','isPrototype'])assert.equal(createSpatialEntry({...l,[flag]:true}),null);
 }
});
test('direct delivery needs both real objectives, retains old stars and cannot farm first-clear reward',()=>{
 const l=getLevelById(18)!,entry=createSpatialEntry(l)!;
 const m=createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(spatialStarterChassis(l))));
 const save={bonusStars:{13:{stars:2,bonusStar:true}},totalBolts:10,passes:1,stars:{1:3},skillStats:{},learningTelemetry:{}} as unknown as SaveProfile;
 const half={...m,status:'won' as const,supply:{cargo:null,delivered:['medicine'] as const}};
 assert.equal(awardSpatialClear(save,l,entry,half),save);
 const full={...m,status:'won' as const,supply:{cargo:null,delivered:['medicine','tools'] as const}};
 assert.equal(canFinishEnergyExpedition(l,entry,full),true);
 assert.equal(awardSpatialClear(save,l,entry,{...full,status:'exited'}),save);
 const next=awardSpatialClear(save,l,entry,full);
 assert.equal(next.totalBolts,60);assert.equal(next.passes,2);
 assert.deepEqual(next.bonusStars[18],{stars:3,bonusStar:false});
 assert.deepEqual(next.bonusStars[13],save.bonusStars[13]);assert.equal(next.skillStats,save.skillStats);assert.equal(next.learningTelemetry,save.learningTelemetry);
 const repeat=awardSpatialClear(next,l,entry,full);assert.equal(repeat.totalBolts,60);assert.equal(repeat.passes,2);
});
test('main entry selects actual spatial renderer before legacy build/code; coding remains optional',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),hud=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(app,/const spatialEntry=!codingChallenge&&!junior&&worldRef.current\?createSpatialEntry\(lvl\):null/);
 assert.match(app,/const initialMode: WorldMode = spatialEntry\?'PLANET_ADVENTURE_3D'/);
 assert.match(app,/worldRef.current.startPlanetAdventure\(save.gentleSpeed,requiresRescueExpedition\(lvl\),requiresSupplyExpedition\(lvl\)\)/);
 assert.match(app,/onCodingChallenge=\{spatialVictory\?\(\)=>beginLevel\(currentLevel,false,false,true\)/);
 assert.match(app,/if\(energyExpeditionRef.current\)beginLevel\(currentLevel,false,juniorSession\);else handlePlayPlanetAdventure/);
 assert.match(hud,/directEntry\?'':' · 2\/2'/);
});
