import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CURRENT_GATES,CURRENT_DOCK,CURRENT_HALF_WIDTH,startCurrent,currentSignal,currentMove,currentGuide,deliverCurrent,currentComplete,currentSpeed} from './spatialCurrent';
import {createCurrentChannelScene} from '../three/currentChannelScene';
import {getLevelById} from './levels';
import {createSpatialEntry,spatialStarterChassis,canFinishEnergyExpedition,awardSpatialClear} from './energyExpedition';
import {computeChassisInfo} from './simulator';
import {createInitialPlanetMetrics,derivePlanetCapabilities} from './planetAdventure';
import type {SaveProfile} from './types';
const openAt=(g:typeof CURRENT_GATES[number])=>(g.period-g.offset)%g.period;
test('three distinct repeating signals, exact transition and no closed-gate or side bypass',()=>{
 assert.equal(new Set(CURRENT_GATES.map(g=>g.period)).size,3);
 let s=startCurrent();
 for(const g of CURRENT_GATES){
  const t=openAt(g),from={x:0,z:g.z+.5},to={x:0,z:g.z-.5};
  assert.equal(currentSignal(g,t).open,true);
  assert.equal(currentSignal(g,t+g.period).open,true);
  assert.equal(currentSignal(g,t+g.openSeconds+.01).open,false);
  assert.equal(currentMove(s,from,to,t+g.openSeconds+.01),null);
  assert.equal(currentMove(s,from,{...to,x:CURRENT_HALF_WIDTH+1},t),null);
  if(g!==CURRENT_GATES[2])assert.equal(currentMove(s,from,{x:0,z:-33},t),null);
  assert.equal(currentGuide(s,from,t).open,true);
  s=currentMove(s,from,to,t)!;
  assert.ok(s.crossed.includes(g.id));
  assert.equal(currentMove(s,to,from,t),null);
 }
 assert.equal(currentComplete(s),false);
 assert.equal(deliverCurrent(s,{x:0,z:0}),s);
 assert.equal(currentGuide(s,CURRENT_DOCK,0).ready,true);
 assert.equal(currentComplete(deliverCurrent(s,CURRENT_DOCK)),true);
 assert.equal(deliverCurrent(startCurrent(),CURRENT_DOCK).delivered,false);
});
test('current assists and resists motion only in channel',()=>{
 for(let t=0;t<20;t+=.1){
  assert.ok(currentSpeed(-12,1,t)>=.72-1e-9&&currentSpeed(-12,1,t)<=1.28+1e-9);
  assert.ok(Math.abs(currentSpeed(-12,1,t)+currentSpeed(-12,-1,t)-2)<1e-9);
 }
 assert.equal(currentSpeed(3,1,2),1);
});
test('scene initializes three timed gate groups and can reset and dispose',()=>{
 const scene=createCurrentChannelScene();assert.equal(scene.group.visible,false);
 for(const g of CURRENT_GATES)assert.ok(scene.group.children.some(c=>c.position.z===g.z));
 scene.update(startCurrent(),0);scene.update(startCurrent(),4);scene.update({crossed:CURRENT_GATES.map(g=>g.id),delivered:true},20);scene.update(startCurrent(),0);scene.dispose();
});
test('Level 23 only rewards complete ordered physical gate crossing and delivery',()=>{
 const l=getLevelById(23)!,entry=createSpatialEntry(l)!;
 const m=createInitialPlanetMetrics(derivePlanetCapabilities(computeChassisInfo(spatialStarterChassis(l))));
 assert.ok(computeChassisInfo(spatialStarterChassis(l)).cost<=l.budget);
 const won={...m,status:'won' as const,gateUnlocked:true,coresCollected:5};
 assert.equal(canFinishEnergyExpedition(l,entry,won),false);
 const all={crossed:CURRENT_GATES.map(g=>g.id),delivered:false};
 assert.equal(canFinishEnergyExpedition(l,entry,{...won,current:all}),false);
 const full={...won,current:deliverCurrent(all,CURRENT_DOCK)};
 assert.equal(canFinishEnergyExpedition(l,entry,full),true);
 assert.equal(canFinishEnergyExpedition(l,entry,{...full,current:{crossed:['deep','blue','coral'],delivered:true}}),false);
 assert.equal(canFinishEnergyExpedition(l,entry,{...full,status:'exited'}),false);
 const save={bonusStars:{},totalBolts:0,passes:0} as unknown as SaveProfile;
 const next=awardSpatialClear(save,l,entry,full);
 assert.equal(next.totalBolts,50);assert.equal(awardSpatialClear(next,l,entry,full).totalBolts,50);
});
test('renderer validates actual movement, shares gate clock with scene and exits cleanly',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8'),a=fs.readFileSync('src/App.tsx','utf8'),h=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(w,/currentMove\(m.current,previous,\{x:tx,z:tz\},m.elapsedSeconds\)/);
 assert.match(w,/currentMove\(m.current,previous,\{x:this.planetBotX,z:this.planetBotZ\},m.elapsedSeconds\)/);
 assert.match(w,/currentScene\?\.update\(m.current,m.elapsedSeconds\)/);
 assert.match(w,/if\(this.currentScene\)this.currentScene.group.visible=false/);
 assert.match(a,/deliverPlanetCurrent\(\)/);
 assert.match(h,/WAIT · /);
});
