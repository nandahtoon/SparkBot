import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {getLevelById} from './levels';
import {simulateProgram,createEmptyChassis,findShortestTrackPlan} from './simulator';
import {DIRECT_DRIVE_IDS, supportsDirectDrive, availableDriveActions, startDirectDrive, appendDriveAction, canContinueDrive,type DriveAction} from './directDrive';
import {isMissionComplete} from './missionObjectives';
function play(id:number,actions:DriveAction[]){
 const level=getLevelById(id)!;const chassis=level.starterChassis!;
 let s=startDirectDrive();
 for(const action of actions){const prev=s;const next=appendDriveAction(level,chassis,s,action);assert.ok(next);assert.equal(next.result!.events.length,prev.commands.length+1);assert.deepEqual(next.result!.events.slice(0,-1),prev.result?.events??[]);assert.equal(canContinueDrive(next),false);s={...next,busy:false};}
 return s;
}
test('direct play is scoped to seven route-only campaign IDs, not custom or optics missions',()=>{
 assert.deepEqual(Array.from({length:24},(_,i)=>i+1).filter(id=>supportsDirectDrive(getLevelById(id)!)),[...DIRECT_DRIVE_IDS]);
 for(const id of DIRECT_DRIVE_IDS)for(const flag of ['isDaily','isSandbox','isClassCode','isDebug','isPrototype'])assert.equal(supportsDirectDrive({...getLevelById(id)!,[flag]:true}),false);
});
test('sampling drive retains progress and requires all five crystals',()=>{
 const level=getLevelById(21)!;const ok=play(21,['MOVE','MOVE','JUMP','MOVE','JUMP','MOVE','MOVE']);
 assert.equal(ok.result!.status,'win');assert.equal(ok.result!.collectedCrystals,5);
 assert.deepEqual(ok.result,simulateProgram(level,level.starterChassis!,ok.commands));
 assert.ok(isMissionComplete(level,ok.result!));assert.equal(canContinueDrive(ok),false);
 const skipped=play(21,['JUMP','JUMP','MOVE','JUMP','MOVE','MOVE']);
 assert.equal(skipped.result!.failCode,'objective_unmet');
});
test('survey retains observation ticks and crystal totals; timing needs all three gates',()=>{
 const survey=play(22,['MOVE','WAIT','MOVE','JUMP','WAIT','MOVE','JUMP','WAIT','MOVE','MOVE','MOVE']);
 assert.equal(survey.result!.status,'win');assert.ok(isMissionComplete(getLevelById(22)!,survey.result!));
 const signal=play(23,['MOVE','WAIT','MOVE','MOVE','MOVE','WAIT','MOVE','MOVE','MOVE','WAIT','MOVE','MOVE']);
 assert.equal(signal.result!.status,'win');assert.equal(signal.result!.finalTick,12);
 const collision=play(23,['MOVE','MOVE']);assert.equal(collision.result!.failCode,'laser_gate');
 assert.equal(canContinueDrive(collision),false);
});
test('missing parts, unavailable actions, animation lock and restart',()=>{
 const level=getLevelById(21)!;const chassis=level.starterChassis!;
 assert.deepEqual(availableDriveActions(level,chassis),['MOVE','JUMP']);
 assert.deepEqual(availableDriveActions(level,createEmptyChassis()),[]);
 assert.equal(appendDriveAction(level,chassis,startDirectDrive(),'WAIT'),null);
 const next=appendDriveAction(level,chassis,startDirectDrive(),'MOVE')!;
 assert.equal(appendDriveAction(level,chassis,next,'MOVE'),null);
 assert.equal(startDirectDrive().commands.length,0);
});
test('all supported campaign missions have a legal direct drive sequence with original solver',()=>{
 for(const id of DIRECT_DRIVE_IDS){
  const level=getLevelById(id)!;const plan=findShortestTrackPlan(level)!;assert.ok(plan);
  const chassis=createEmptyChassis();chassis[2][1]=plan.profile.treads?'treads':'wheels';chassis[1][2]='laser';
  if(plan.profile.thrusters)chassis[1][0]='thrusters';if(plan.profile.booster)chassis[0][1]='booster';
  let s=startDirectDrive();
  for(const action of plan.sequence as DriveAction[]){const next=appendDriveAction(level,chassis,s,action);assert.ok(next,'mission '+id+' action '+action);s={...next,busy:false};}
  assert.ok(isMissionComplete(level,s.result!),String(id));
 }
});
test('App embeds the direct dock, animates suffix and uses actual commands for victory',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),renderer=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(app,/<DirectDriveDock level=\{currentLevel\}/);
 assert.match(app,/directFrom:session.result\?\.events.length\?\?0/);
 assert.match(app,/finalizeMissionVictory\(res,undefined,direct.commands\)/);
 assert.match(renderer,/if \(!this.directPlayback \|\| from === 0\) this.resetBotToTrackStart/);
 assert.match(renderer,/this.simIndex = from/);
 assert.match(renderer,/if \(this.directPlayback\) \{\s*this.directPlayback = false/);
});

test('recover skipped research sample by reversing; revisits do not duplicate crystals',()=>{
 const result=play(21,['JUMP','BACK','MOVE','JUMP','BACK_JUMP','JUMP','MOVE','JUMP','MOVE','MOVE']);
 assert.equal(result.result!.status,'win');
 assert.equal(result.result!.collectedCrystals,5);
 assert.equal(result.commands[1].direction,'backward');
 assert.equal(result.commands[4].direction,'backward');
 assert.deepEqual(result.result!.events.filter(e=>e.toPos<e.fromPos).map(e=>[e.fromPos,e.toPos]),[[2,1],[4,2]]);
 const l=getLevelById(21)!;
 assert.deepEqual(simulateProgram(l,l.starterChassis!,result.commands),result.result);
 assert.ok(isMissionComplete(l,result.result!));
});
test('reverse actions obey terrain, start boundary, and campaign policy',()=>{
 const l=getLevelById(21)!,c=l.starterChassis!;
 assert.equal(appendDriveAction(l,c,startDirectDrive(),'BACK'),null);
 assert.equal(appendDriveAction(l,c,startDirectDrive(),'BACK_JUMP'),null);
 const moved=play(21,['MOVE']);
 assert.ok(availableDriveActions(l,c,1).includes('BACK'));
 assert.ok(!availableDriveActions(l,c,1).includes('BACK_JUMP'));
 assert.equal(play(21,['MOVE','BACK']).result!.finalPos,0);
 const gap=play(21,['MOVE','MOVE','JUMP','BACK']);
 assert.equal(gap.result!.failCode,'gap');
 assert.equal(appendDriveAction(l,c,gap,'BACK_JUMP'),null);
 const unsupported=getLevelById(24)!;
 const blocked=simulateProgram(unsupported,unsupported.starterChassis!,[{id:'r',type:'MOVE',direction:'backward'}]);
 assert.equal(blocked.status,'fail');assert.equal(blocked.finalPos,0);
 assert.equal(moved.result!.finalPos,1);
});
test('reverse movement consumes ticks and retains dynamic hazard validation',()=>{
 const s=play(23,['MOVE','BACK','MOVE','WAIT','MOVE']);
 assert.equal(s.result!.finalTick,5);
 assert.equal(s.result!.finalPos,2);
 assert.equal(s.result!.failCode,'short');
});
test('code and prediction display explicit reverse directions and renderer turns toward travel',()=>{
 const dock=fs.readFileSync('src/components/CodeDock.tsx','utf8'),prediction=fs.readFileSync('src/components/PredictBeforeRunCard.tsx','utf8'),renderer=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(dock,/blk.direction==='backward'/);
 assert.match(prediction,/block.direction==='backward'/);
 assert.match(renderer,/simTravelYaw=ev.toPos<ev.fromPos\?Math.PI:0/);
});

test('AI Studio voice and direct drive coexist in main App',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8');
 for(const token of ['import { DirectDriveDock }','const [drive, setDrive]','const handleStartDrive','const handleDriveAction','const handleExitDrive','onDirectDrive={','&& !drive && (','cancelDrive();','SFX.setActiveCharacter(activeCharacter)','SPEECH.setCharacter(activeCharacter)','SFX.victoryStars(starRes.stars)','pickIdleWorkshopResponse','handleToggleIdleChatter','chapterIntroVoice(chap.title,activeCharacter)'])assert.ok(app.includes(token),token);
 assert.ok(app.includes('if(drivenCommands) showVictory(); else if(expedition) showVictory(); else window.setTimeout(showVictory,650);'));
 assert.ok(app.includes('objectiveLabel={getMissionObjectiveLabel(currentLevel,true)}'));
 assert.ok(app.includes("currentLevel.objective?.kind === 'delivery' ? 'Supplies delivered safely!'"));
 assert.doesNotMatch(app,/^(<{7}|>{7})/m);
});
