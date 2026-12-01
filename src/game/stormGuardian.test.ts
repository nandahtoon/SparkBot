import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { advanceStorm,startStorm,stormComplete,stormGuide,STORM_STABILIZERS,STORM_HOLD_SECONDS } from './stormGuardian';
import { getPlanetGroundY, PLANET_EXIT_GATE, PLANET_BOUNDS, PLANET_CRYSTAL_BARRIERS } from './planetAdventure';
import { buildAlienPlanetWorld } from '../three/planetWorld';
const hold=(s:ReturnType<typeof startStorm>,i:number,all=true)=>{
 const t=STORM_STABILIZERS[i],y=getPlanetGroundY(t.x,t.z);
 for(let n=0;n<12;n++)s=advanceStorm(s,t.x,y,t.z,y,.1,all);
 return s;
};
test('guardian requires all cores and ordered grounded holds at distinct sites',()=>{
 let s=startStorm();assert.equal(hold(s,0,false),s);assert.equal(hold(s,1),s);
 for(let i=0;i<3;i++){s=hold(s,i);assert.equal(s.stage,i+1);}
 assert.equal(stormComplete(s),true);assert.equal(hold(s,2),s);
});
test('leaving or jumping resets only current hold; time spikes cannot skip stages',()=>{
 const t=STORM_STABILIZERS[0],y=getPlanetGroundY(t.x,t.z);
 let s=advanceStorm(startStorm(),t.x,y,t.z,y,100,true);assert.equal(s.charge,.1);
 s=advanceStorm(s,t.x,y+1,t.z,y,.1,true);assert.equal(s.charge,0);
 s=hold(s,0);assert.equal(s.stage,1);
 const p=STORM_STABILIZERS[1],gy=getPlanetGroundY(p.x,p.z);
 s=advanceStorm(s,p.x,gy,p.z,gy,.1,true);
 s=advanceStorm(s,p.x+3,gy,p.z,gy,.1,true);assert.deepEqual(s,{stage:1,charge:0});
});
test('all pads are inside bounds on one accessible plateau, clear of barriers and gate',()=>{
 for(const p of STORM_STABILIZERS){
  assert.ok(p.x>PLANET_BOUNDS.minX&&p.x<PLANET_BOUNDS.maxX&&p.z>PLANET_BOUNDS.minZ&&p.z<PLANET_BOUNDS.maxZ);
  assert.equal(getPlanetGroundY(p.x,p.z),1.4);
  assert.ok(Math.hypot(p.x-PLANET_EXIT_GATE.x,p.z-PLANET_EXIT_GATE.z)>PLANET_EXIT_GATE.radius+1.05);
  assert.ok(PLANET_CRYSTAL_BARRIERS.every(b=>Math.hypot(b.x-p.x,b.z-p.z)>b.radius+1.05));
 }
 assert.equal(stormGuide(startStorm(),0,0)?.targetLabel,'West stabilizer');
 assert.equal(stormGuide({stage:3,charge:0},0,0),null);assert.equal(STORM_HOLD_SECONDS,1.2);
});
test('guardian marker lifecycle: hidden at reset, active beacon progresses, no arcade leakage',()=>{
 const scene=buildAlienPlanetWorld(true);
 try{
 const groups=STORM_STABILIZERS.map((_,i)=>scene.planetGroup.getObjectByName('storm-stabilizer-'+i)!);
 assert.ok(groups.every(g=>!g.visible));scene.setStormStage(0);
 assert.ok(groups.every(g=>g.visible));assert.ok(groups[0].children[1].visible);assert.equal(groups[1].children[1].visible,false);
 scene.setStormStage(1);assert.equal(groups[0].children[1].visible,false);assert.equal(groups[1].children[1].visible,true);
 scene.setStormStage(3);assert.ok(groups.every(g=>!g.visible));
 scene.setStormStage(0);scene.resetCollectibles();assert.ok(groups.every(g=>!g.visible));
 }finally{scene.dispose();}
});
test('real controller uses campaign-only storm, locks gate until guardian completed, exposes HUD',()=>{
 const world=fs.readFileSync('src/three/worldScene.ts','utf8'),hud=fs.readFileSync('src/components/PlanetAdventureHud.tsx','utf8');
 assert.match(world,/if\(mission === 'energy'\) this\.planetMetrics\.storm=startStorm\(\)/);
 assert.match(world,/m\.coresCollected >= m\.totalCores && !m\.gateUnlocked && !m\.storm/);
 assert.match(world,/stormComplete\(m\.storm\)&&!m\.gateUnlocked/);
 assert.match(world,/advanceStorm\(old,this\.planetBotX,this\.planetBotY,this\.planetBotZ/);
 assert.match(hud,/data-testid="storm-guardian-status"/);
});
