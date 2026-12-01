import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {getLevelById} from './levels';
import {createEmptyChassis,simulateProgram,computeChassisInfo} from './simulator';
import {createInitialPlanetMetrics,derivePlanetCapabilities,PLANET_CORES} from './planetAdventure';
import {requiresEnergyExpedition,beginEnergyExpedition,canFinishEnergyExpedition} from './energyExpedition';

const level=getLevelById(17)!;
const chassis=createEmptyChassis();chassis[2][1]='wheels';chassis[1][2]='laser';
const commands=Array.from({length:12},(_,i)=>({id:'m'+i,type:'MOVE' as const}));
const route=simulateProgram(level,chassis,commands);
const metrics=createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(chassis)));
test('Optional Level 17 coding route must be valid before its combined expedition',()=>{
 assert.deepEqual(Array.from({length:24},(_,i)=>i+1).filter(id=>requiresEnergyExpedition(getLevelById(id)!)),[17]);
 assert.equal(route.status,'win');assert.equal(route.collectedCrystals,5);
 assert.equal(beginEnergyExpedition(level,simulateProgram(level,chassis,commands.slice(0,1))),null);
 for(const flag of ['isDaily','isSandbox','isClassCode','isDebug','isPrototype'])assert.equal(beginEnergyExpedition({...level,[flag]:true},route),null);
 const session=beginEnergyExpedition(level,route,commands)!;
 assert.equal(session.route,route);assert.deepEqual(session.drivenCommands,commands);
});
test('no completion for partial collection, exit, locked gate or wrong mission',()=>{
 const session=beginEnergyExpedition(level,route)!;
 const complete={...metrics,status:'won' as const,gateUnlocked:true,coresCollected:PLANET_CORES.length,storm:{stage:3,charge:0}};
 assert.equal(canFinishEnergyExpedition(level,session,{...complete,storm:undefined}),false);
 assert.equal(canFinishEnergyExpedition(level,session,{...complete,storm:{stage:2,charge:0}}),false);
 assert.equal(canFinishEnergyExpedition(level,session,metrics),false);
 assert.equal(canFinishEnergyExpedition(level,session,{...complete,status:'exited'}),false);
 assert.equal(canFinishEnergyExpedition(level,session,{...complete,coresCollected:4}),false);
 assert.equal(canFinishEnergyExpedition(level,session,{...complete,totalCores:4}),false);
 assert.equal(canFinishEnergyExpedition(level,session,{...complete,gateUnlocked:false}),false);
 assert.equal(canFinishEnergyExpedition(getLevelById(18)!,session,complete),false);
 assert.equal(canFinishEnergyExpedition(level,session,complete),true);
});
test('campaign expedition starts before reward, uses real renderer and excludes arcade reward',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8');
 const start=app.indexOf('const finalizeMissionVictory');
 const gate=app.indexOf('beginEnergyExpedition(cur.currentLevel,sim,drivenCommands)',start);
 assert.ok(gate>start&&gate<app.indexOf('setSave((prev)',gate));
 assert.match(app,/world.startPlanetAdventure\(cur.save.gentleSpeed,getSpatialMissionKind\(cur.currentLevel\)\)/);
 assert.match(app,/finalizeMissionVictory\(campaign.route,undefined,campaign.drivenCommands,\{session:campaign,metrics\}\)/);
 assert.match(app,/return; \/\/ Never grant arcade rewards for the campaign phase/);
 assert.match(app,/planetCompletionConsumedRef.current=true/);
 assert.match(app,/campaignTitle=\{energyExpeditionRef.current/);
});
